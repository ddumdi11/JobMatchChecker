/**
 * Score-Qualität, Teil 2a: Matching messbar machen.
 * Rohscore, Modell-Kategorie, Temperatur, Fingerabdrücke und prompt_id werden
 * gespeichert; die Kategorie kommt aus einer Regel auf den Endscore.
 * Läuft gegen die pro Datei migrierte Test-DB (tests/setup.ts).
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRequire } from 'module';
import Knex from 'knex';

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
import { matchJob, getMatchingHistory } from '../../src/main/services/matchingService';
import { matchingTemplateFingerprint } from '../../src/main/services/promptFingerprint';
import { MATCHING_TEMPERATURE } from '../../src/shared/constants';

const require = createRequire(import.meta.url);

function createProfile() {
  getDatabase()
    .prepare("INSERT OR IGNORE INTO user_profile (id, first_name, last_name, location) VALUES (1, 'Erika', 'Mustermann', 'Düsseldorf')")
    .run();
}

function createJob(text = 'IT-Spezialist DMS. PowerShell, HTML/CSS, DMS.'): number {
  const db = getDatabase();
  const sourceId = (db.prepare('SELECT id FROM job_sources ORDER BY id LIMIT 1').get() as { id: number }).id;
  return Number(db.prepare(`
    INSERT INTO job_offers (source_id, title, company, posted_date, status, full_text)
    VALUES (?, 'IT-Spezialist DMS', 'Amadeus Fire AG', '2026-11-20', 'new', ?)
  `).run(sourceId, text).lastInsertRowid);
}

/** Antwort wie bei Job 508: Modell sagt 68 "good", drei Lücken auf 0 → Deckel 50 */
function mockAnswer508() {
  sendPrompt.mockResolvedValue({
    content: JSON.stringify({
      match_score: 68,
      match_category: 'good',
      strengths: ['Solide Testbasis'],
      gaps: {
        missing_skills: [
          { skill: 'PowerShell', required_level: 6, current_level: 0, gap: 6 },
          { skill: 'HTML/CSS', required_level: 6, current_level: 0, gap: 6 },
          { skill: 'DMS', required_level: 6, current_level: 0, gap: 6 },
          { skill: 'Digitale Workflows', required_level: 5, current_level: 4, gap: 1 }
        ],
        experience_gaps: [],
        missing_qualifications: []
      },
      recommendations: [],
      reasoning: 'Begründung.'
    }),
    model: 'test-model',
    truncated: false
  });
}

type Row = Record<string, any>;
const lastRow = (jobId: number) =>
  getDatabase().prepare('SELECT * FROM matching_results WHERE job_id = ? ORDER BY id DESC LIMIT 1').get(jobId) as Row;

beforeEach(() => {
  const db = getDatabase();
  db.prepare('DELETE FROM matching_results').run();
  db.prepare('DELETE FROM job_offers').run();
  db.prepare('DELETE FROM skills').run();
  db.prepare('DELETE FROM user_profile').run();
  sendPrompt.mockReset();
});

describe('matchJob speichert die Messgrößen', () => {
  it('Rohscore, Modell-Kategorie, Temperatur, Hashes; Kategorie aus der Regel', async () => {
    createProfile();
    const jobId = createJob();
    mockAnswer508();

    const result = await matchJob(jobId);

    // Temperatur wird gesendet
    expect(sendPrompt.mock.calls[0][1]).toMatchObject({ temperature: MATCHING_TEMPERATURE });
    expect(MATCHING_TEMPERATURE).toBe(0);

    const row = lastRow(jobId);
    expect(row.match_score).toBe(50);            // Deckel wie bisher
    expect(row.raw_score).toBe(68);              // Modell-Score
    expect(row.model_category).toBe('good');     // nur zum Vergleich
    expect(row.match_category).toBe('poor');     // Regel auf den Endscore
    expect(result.matchCategory).toBe('poor');
    expect(row.temperature).toBe(0);
    expect(row.prompt_hash).toMatch(/^[0-9a-f]{16}$/);
    expect(row.profile_hash).toMatch(/^[0-9a-f]{16}$/);
  });

  it('Kategorie folgt der Regel auch ohne Deckel', async () => {
    createProfile();
    const jobId = createJob();
    sendPrompt.mockResolvedValue({
      content: JSON.stringify({
        match_score: 68, match_category: 'good', strengths: [],
        gaps: { missing_skills: [], experience_gaps: [] }, recommendations: [], reasoning: 'ok'
      }),
      model: 'test-model', truncated: false
    });
    await matchJob(jobId);
    const row = lastRow(jobId);
    expect(row.raw_score).toBe(68);
    expect(row.match_score).toBe(68);
    expect(row.model_category).toBe('good');
    expect(row.match_category).toBe('needs_work'); // Grenzen 85/70/55: 68 ist noch nicht good
  });

  it('fehlt die Kategorie in der Antwort, bleibt model_category leer (Review #85)', async () => {
    createProfile();
    const jobId = createJob();
    sendPrompt.mockResolvedValue({
      content: JSON.stringify({
        match_score: 72, strengths: [],
        gaps: { missing_skills: [], experience_gaps: [] }, recommendations: [], reasoning: 'ok'
      }),
      model: 'test-model', truncated: false
    });
    await matchJob(jobId);
    const row = lastRow(jobId);
    expect(row.model_category).toBeNull();
    expect(row.match_category).toBe('good');
  });

  it('gleiche Eingabe → gleiche Hashes; Profiländerung ändert Profil- und Prompt-Hash', async () => {
    createProfile();
    const jobId = createJob();
    mockAnswer508();
    await matchJob(jobId);
    await matchJob(jobId);
    const [second, first] = getDatabase()
      .prepare('SELECT prompt_hash, profile_hash FROM matching_results WHERE job_id = ? ORDER BY id DESC').all(jobId) as Row[];
    expect(second).toEqual(first);

    getDatabase().prepare("INSERT INTO skills (name, level) VALUES ('n8n Workflow-Automation', 4)").run();
    await matchJob(jobId);
    const third = lastRow(jobId);
    expect(third.profile_hash).not.toBe(first.profile_hash);
    expect(third.prompt_hash).not.toBe(first.prompt_hash);
  });

  it('prompt_id: Vorlage wird einmal registriert und wiederverwendet', async () => {
    createProfile();
    const jobId = createJob();
    mockAnswer508();
    await matchJob(jobId);
    await matchJob(jobId);

    const db = getDatabase();
    const version = `tpl-${matchingTemplateFingerprint()}`;
    const prompts = db.prepare('SELECT id, version, is_active, prompt_text FROM matching_prompts WHERE version = ?').all(version) as Row[];
    expect(prompts).toHaveLength(1);
    expect(prompts[0].is_active).toBe(1);
    expect(prompts[0].prompt_text).toContain('Kandidaten-Profil');
    expect((db.prepare('SELECT COUNT(*) n FROM matching_prompts WHERE is_active = 1').get() as Row).n).toBe(1);

    const ids = db.prepare('SELECT DISTINCT prompt_id FROM matching_results WHERE job_id = ?').all(jobId) as Row[];
    expect(ids).toEqual([{ prompt_id: prompts[0].id }]);
    expect(prompts[0].id).not.toBe(1); // nicht mehr fest 1
  });

  it('Historie liefert die Messgrößen', async () => {
    createProfile();
    const jobId = createJob();
    mockAnswer508();
    await matchJob(jobId);
    const [h] = getMatchingHistory(jobId);
    expect(h).toMatchObject({ matchScore: 50, rawScore: 68, modelCategory: 'good', matchCategory: 'poor', temperature: 0 });
    expect(h.promptHash).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('Migration: Altbestand', () => {
  it('trägt raw_score und model_category aus vorhandenen Ergebnissen nach', async () => {
    createProfile();
    const jobId = createJob();
    const knex = Knex({ client: 'better-sqlite3', connection: { filename: process.env.DB_PATH! }, useNullAsDefault: true });
    const migration = require('../../src/main/database/migrations/20261130000001_add_matching_measurement.js');
    try {
      await migration.down(knex);
      const insert = getDatabase().prepare(`
        INSERT INTO matching_results (job_id, prompt_id, match_score, match_category, gap_analysis, strengths, ai_reasoning, api_model)
        VALUES (?, 1, ?, ?, '{}', '[]', ?, 'x')
      `);
      insert.run(jobId, 50, 'poor', 'Text. [Score angepasst von 68% auf 50% basierend auf Level-Gap-Analyse]');
      insert.run(jobId, 72, 'good', 'Text ohne Deckel.');
      // Der Parser lässt Nachkommastellen durch, der Zusatz schreibt sie mit (Review #85)
      insert.run(jobId, 50, 'poor', 'Text. [Score angepasst von 68.5% auf 50% basierend auf Level-Gap-Analyse]');
      await migration.up(knex);
    } finally {
      await knex.destroy();
    }

    const rows = getDatabase()
      .prepare('SELECT match_score, raw_score, match_category, model_category, temperature, prompt_hash FROM matching_results WHERE job_id = ? ORDER BY id')
      .all(jobId) as Row[];
    expect(rows).toEqual([
      { match_score: 50, raw_score: 68, match_category: 'poor', model_category: null, temperature: null, prompt_hash: null },
      { match_score: 72, raw_score: 72, match_category: 'good', model_category: 'good', temperature: null, prompt_hash: null },
      { match_score: 50, raw_score: 68.5, match_category: 'poor', model_category: null, temperature: null, prompt_hash: null }
    ]);
  });
});
