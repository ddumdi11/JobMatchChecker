/**
 * Zertifikate und Abschlüsse – Tabelle, Pflege, Matching und Export.
 * Läuft gegen die pro Datei migrierte Test-DB (tests/setup.ts).
 * Feature: feat/qualifications (Werkstatt-Auftrag Score-Qualität, PR 1)
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('electron', () => ({
  dialog: { showSaveDialog: vi.fn() },
  shell: { showItemInFolder: vi.fn() },
  app: { getPath: vi.fn(() => '') }
}));
vi.mock('electron-log', () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn()
}));
const sendPrompt = vi.fn();
vi.mock('../../src/main/services/aiProviderService', () => ({
  sendPrompt: (...args: unknown[]) => sendPrompt(...args)
}));

import { getDatabase } from '../../src/main/database/db';
import * as qualificationService from '../../src/main/services/qualificationService';
import { matchJob, getMatchingHistory } from '../../src/main/services/matchingService';
import { getJobExportData, generateMarkdown, generateHtml } from '../../src/main/services/exportService';

const CTFL_STRENGTH =
  'ISTQB CTFL-Zertifizierung vorhanden (erkennbar durch Testfalldesign, TDD, BDD-Testing, Unit Testing Skills)';

function createProfile() {
  getDatabase()
    .prepare("INSERT OR IGNORE INTO user_profile (id, first_name, last_name, email, location) VALUES (1, 'Erika', 'Mustermann', 'erika@example.org', 'Düsseldorf')")
    .run();
}

function createJob(): number {
  const db = getDatabase();
  const sourceId = (db.prepare('SELECT id FROM job_sources ORDER BY id LIMIT 1').get() as { id: number }).id;
  return Number(db.prepare(`
    INSERT INTO job_offers (source_id, title, company, posted_date, status, full_text)
    VALUES (?, 'Senior Softwaretester:in', 'BMS Consulting GmbH', '2026-11-20', 'new', ?)
  `).run(sourceId, 'Du verfügst über die ISTQB-Zertifizierung CTFL und wendest Testmethoden sicher an.').lastInsertRowid);
}

/** KI-Antwort wie bei Job 491: CTFL als Stärke behauptet und zusätzlich als Lücke gemeldet */
function mockAnswer491() {
  sendPrompt.mockResolvedValue({
    content: JSON.stringify({
      match_score: 65,
      match_category: 'needs_work',
      strengths: ['Fundierte Kenntnisse in Softwaretesting (Level 6/10)', CTFL_STRENGTH],
      gaps: {
        missing_skills: [],
        experience_gaps: [],
        missing_qualifications: [
          { name: 'ISTQB CTFL', kind: 'certificate', mandatory: true, requirement: 'Du verfügst über die ISTQB-Zertifizierung CTFL' }
        ]
      },
      recommendations: [],
      reasoning: 'Gute Testbasis.'
    }),
    model: 'test-model',
    truncated: false
  });
}

beforeEach(() => {
  const db = getDatabase();
  db.prepare('DELETE FROM matching_results').run();
  db.prepare('DELETE FROM job_offers').run();
  db.prepare('DELETE FROM qualifications').run();
  db.prepare('DELETE FROM user_profile').run();
  sendPrompt.mockReset();
});

describe('qualificationService', () => {
  it('ohne Profil: verständlicher Fehler statt Fremdschlüssel-Fehler', () => {
    expect(() => qualificationService.createQualification({ kind: 'certificate', name: 'ISTQB CTFL', status: 'present' }))
      .toThrow('Kein Profil gefunden');
  });

  it('anlegen, sortiert lesen, ändern, entfernen', () => {
    createProfile();
    const degree = qualificationService.createQualification({ kind: 'degree', name: 'Diplom Informatik', status: 'present' });
    const cert = qualificationService.createQualification({ kind: 'certificate', name: '  ISTQB CTFL ', status: 'in_progress' });
    expect(cert.name).toBe('ISTQB CTFL');
    expect(qualificationService.getQualifications().map(q => q.name)).toEqual(['ISTQB CTFL', 'Diplom Informatik']);

    qualificationService.updateQualification(cert.id, { kind: 'certificate', name: 'ISTQB CTFL', status: 'present' });
    expect(qualificationService.getQualifications()[0].status).toBe('present');

    qualificationService.deleteQualification(degree.id);
    expect(qualificationService.getQualifications()).toHaveLength(1);
    expect(() => qualificationService.deleteQualification(degree.id)).toThrow('nicht gefunden');
  });

  it('prüft Eingaben und Dubletten', () => {
    createProfile();
    expect(() => qualificationService.createQualification({ kind: 'certificate', name: '   ', status: 'present' })).toThrow('Namen');
    expect(() => qualificationService.createQualification({ kind: 'skill' as any, name: 'X', status: 'present' })).toThrow('Art');
    expect(() => qualificationService.createQualification({ kind: 'degree', name: 'X', status: 'maybe' as any })).toThrow('Stand');
    qualificationService.createQualification({ kind: 'certificate', name: 'ISTQB CTFL', status: 'present' });
    expect(() => qualificationService.createQualification({ kind: 'certificate', name: 'istqb ctfl', status: 'present' })).toThrow('bereits');
  });

  it('wird mit dem Profil entfernt (CASCADE)', () => {
    createProfile();
    qualificationService.createQualification({ kind: 'certificate', name: 'ISTQB CTFL', status: 'present' });
    getDatabase().prepare('DELETE FROM user_profile WHERE id = 1').run();
    expect(qualificationService.getQualifications()).toEqual([]);
  });
});

describe('matchJob mit Zertifikaten (Abnahme-Fall Job 491)', () => {
  it('leeres Profil: "keine" im Prompt, CTFL-Stärke verworfen, Pflicht-Lücke gespeichert', async () => {
    createProfile();
    const jobId = createJob();
    mockAnswer491();

    const result = await matchJob(jobId);

    const prompt: string = sendPrompt.mock.calls[0][0][0].content;
    expect(prompt).toContain('Zertifikate: keine\nAbschlüsse: keine');
    expect(prompt).not.toContain('erika@example.org');
    expect(prompt).not.toContain('Mustermann');

    expect(result.strengths).toEqual(['Fundierte Kenntnisse in Softwaretesting (Level 6/10)']);
    expect(result.gaps.missingQualifications).toMatchObject([{ name: 'ISTQB CTFL', mandatory: true, inPreparation: false }]);
    expect(result.reasoning).toContain('1 Stärke verworfen');

    const [stored] = getMatchingHistory(jobId);
    expect(stored.strengths).not.toContain(CTFL_STRENGTH);
    expect(stored.gaps.missingQualifications).toMatchObject([{ name: 'ISTQB CTFL', mandatory: true }]);
  });

  it('CTFL in Vorbereitung: steht im Prompt, Lücke gekennzeichnet', async () => {
    createProfile();
    qualificationService.createQualification({ kind: 'certificate', name: 'ISTQB CTFL', status: 'in_progress' });
    const jobId = createJob();
    mockAnswer491();

    const result = await matchJob(jobId);

    expect(sendPrompt.mock.calls[0][0][0].content).toContain('ISTQB CTFL: in Vorbereitung (zählt als NICHT vorhanden)');
    expect(result.gaps.missingQualifications[0]).toMatchObject({ mandatory: true, inPreparation: true });
    expect(result.strengths).not.toContain(CTFL_STRENGTH);
  });

  it('CTFL vorhanden: Stärke bleibt, Lücke entfällt', async () => {
    createProfile();
    qualificationService.createQualification({ kind: 'certificate', name: 'ISTQB CTFL', status: 'present' });
    const jobId = createJob();
    mockAnswer491();

    const result = await matchJob(jobId);

    expect(result.strengths).toContain(CTFL_STRENGTH);
    expect(result.gaps.missingQualifications).toEqual([]);
  });

  it('ältere Ergebnisse ohne Feld: leere Liste in der Historie', () => {
    createProfile();
    const jobId = createJob();
    getDatabase().prepare(`
      INSERT INTO matching_results (job_id, prompt_id, match_score, match_category, gap_analysis, strengths, ai_reasoning, api_model)
      VALUES (?, 1, 50, 'poor', '{"missingSkills":[],"experienceGaps":[]}', '[]', 'alt', 'x')
    `).run(jobId);
    expect(getMatchingHistory(jobId)[0].gaps.missingQualifications).toEqual([]);
  });
});

describe('Export', () => {
  it('Markdown zeigt die fehlende Pflicht am Score und im eigenen Abschnitt', async () => {
    createProfile();
    const jobId = createJob();
    mockAnswer491();
    await matchJob(jobId);

    const md = generateMarkdown(getJobExportData(jobId));
    expect(md).toContain('**⚠ Pflicht fehlt:** ISTQB CTFL');
    expect(md).toContain('## Fehlende Zertifikate/Abschlüsse');
    expect(md).toContain('| ISTQB CTFL | Zertifikat | Pflicht | Du verfügst über die ISTQB-Zertifizierung CTFL |');
    expect(md).not.toContain(CTFL_STRENGTH);
  });

  it('Einzel-PDF (HTML) zeigt den Wortlaut maskiert', async () => {
    createProfile();
    const jobId = createJob();
    sendPrompt.mockResolvedValue({
      content: JSON.stringify({
        match_score: 60, match_category: 'needs_work', strengths: [],
        gaps: { missing_skills: [], experience_gaps: [], missing_qualifications: [
          { name: 'ISTQB CTFL', kind: 'certificate', mandatory: true, requirement: 'CTFL <Pflicht> | ab Tag 1' }
        ] },
        recommendations: [], reasoning: 'x'
      }),
      model: 'test-model', truncated: false
    });
    await matchJob(jobId);

    const data = getJobExportData(jobId);
    expect(generateMarkdown(data)).toContain('| CTFL <Pflicht> \\| ab Tag 1 |');
    expect(generateHtml(data)).toContain('<td>CTFL &lt;Pflicht&gt; | ab Tag 1</td>');
  });
});
