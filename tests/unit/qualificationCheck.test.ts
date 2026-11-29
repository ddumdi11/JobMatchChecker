/**
 * Zertifikate/Abschlüsse: Code-Prüfung der Matching-Antwort gegen das Profil.
 * Anlass: Job 491 — Senior Softwaretester:in (BMS Consulting), CTFL aus Skills abgeleitet.
 * Feature: feat/qualifications (Werkstatt-Auftrag Score-Qualität, PR 1)
 */
import { describe, it, expect } from 'vitest';
import {
  applyQualificationCheck,
  isOptionalRequirement,
  isUnbackedQualificationClaim,
  sameQualification
} from '../../src/main/services/qualificationCheck';
import type { MatchingResult } from '../../src/main/services/matchingPrompt';
import type { MissingQualification, Qualification } from '../../src/shared/types';

const CTFL_STRENGTH_491 =
  'ISTQB CTFL-Zertifizierung vorhanden (erkennbar durch Testfalldesign, TDD, BDD-Testing, Unit Testing Skills)';

/** Echte Stärken aus dem Bestand, die keinen Nachweis behaupten (Rückschau 3.138 Stärken) */
const HARMLESS_REAL_STRENGTHS = [
  'Fundierte Kenntnisse in Softwaretesting und Quality Assurance (Level 6/10) mit praktischer Erfahrung in Testfalldesign',
  'Bewerbung auf Ausbildungsposition erfordert keine umfangreiche Berufserfahrung',
  'Werkstudenten-Position bietet flexible Arbeitszeiten passend zum Studium',
  'Werkstudentenstelle bietet Flexibilität für Studium',
  'Wunschstandort Düsseldorf stimmt exakt mit dem Ausbildungsort überein',
  'Basiskenntnisse in ITSM/IT Service Management (Level 4/10) - wesentlich für IT-Assetmanagement nach ITIL',
  'Solide Erfahrung in Agile Methoden (7/10) - direkt relevant für Scrum Master Aufgaben',
  'Solide Kenntnisse in agilen Methoden (Level 7/10) - eine Kernkompetenz für die Scrum Master Rolle'
];

const q = (id: number, kind: Qualification['kind'], name: string, status: Qualification['status']): Qualification =>
  ({ id, kind, name, status });

const gap = (name: string, mandatory: boolean, requirement?: string, kind: MissingQualification['kind'] = 'certificate'): MissingQualification =>
  ({ name, kind, mandatory, inPreparation: false, ...(requirement ? { requirement } : {}) });

function result(strengths: string[], missingQualifications: MissingQualification[] = []): MatchingResult {
  return {
    matchScore: 65,
    matchCategory: 'needs_work',
    strengths,
    gaps: { missingSkills: [], experienceGaps: [], missingQualifications },
    recommendations: [],
    reasoning: 'Begründung.'
  };
}

describe('isUnbackedQualificationClaim', () => {
  it('Job 491: CTFL-Stärke ohne Profileintrag wird erkannt', () => {
    expect(isUnbackedQualificationClaim(CTFL_STRENGTH_491, [], [])).toBe(true);
  });

  it('"in Vorbereitung" zählt als nicht vorhanden', () => {
    const quals = [q(1, 'certificate', 'ISTQB CTFL', 'in_progress')];
    expect(isUnbackedQualificationClaim(CTFL_STRENGTH_491, quals, [])).toBe(true);
    expect(isUnbackedQualificationClaim('Bereitet sich auf ISTQB CTFL vor', quals, [])).toBe(true);
  });

  it('vorhandenes Zertifikat darf als Stärke stehen', () => {
    const quals = [q(1, 'certificate', 'ISTQB CTFL', 'present')];
    expect(isUnbackedQualificationClaim(CTFL_STRENGTH_491, quals, [])).toBe(false);
  });

  it('echte harmlose Stärken bleiben (Werkstudent, Scrum Master, ITIL-Bezug)', () => {
    for (const s of HARMLESS_REAL_STRENGTHS) {
      expect(isUnbackedQualificationClaim(s, [], []), s).toBe(false);
    }
  });

  it('Abschluss-Behauptung nur mit vorhandenem Abschluss', () => {
    const claim = 'Abgeschlossenes Studium der Informatik erfüllt die Anforderung';
    expect(isUnbackedQualificationClaim(claim, [], [])).toBe(true);
    expect(isUnbackedQualificationClaim(claim, [q(1, 'degree', 'Diplom Informatik', 'present')], [])).toBe(false);
    expect(isUnbackedQualificationClaim(claim, [q(1, 'degree', 'Diplom Informatik', 'in_progress')], [])).toBe(true);
  });

  it('Stärke, die eine gemeldete Lücke als vorhanden nennt', () => {
    expect(isUnbackedQualificationClaim('PRINCE2 Practitioner vorhanden', [], [gap('PRINCE2 Practitioner', true)])).toBe(true);
  });
});

describe('sameQualification', () => {
  it('Kurz- und Langform', () => {
    expect(sameQualification('ISTQB CTFL', 'ISTQB Certified Tester Foundation Level (CTFL)')).toBe(true);
    expect(sameQualification('istqb-ctfl', 'ISTQB CTFL')).toBe(true);
    expect(sameQualification('ISTQB CTFL', 'ISTQB CTAL-TA')).toBe(false);
    expect(sameQualification('Master BWL', 'Master Informatik')).toBe(false);
  });

  it('nur Art/Stufe belegt kein Fach (Review #82)', () => {
    expect(sameQualification('Master', 'Master Informatik')).toBe(false);
    expect(sameQualification('Master', 'Master')).toBe(true);
    expect(sameQualification('Fachinformatiker Anwendungsentwicklung (IHK)', 'IHK-Ausbilderschein')).toBe(false);
    expect(sameQualification('Master Informatik', 'Informatik')).toBe(true);
  });

  it('Klammer-Kurzform zählt in beide Richtungen', () => {
    expect(sameQualification('ISTQB Certified Tester Foundation Level (CTFL)', 'ISTQB CTFL')).toBe(true);
    expect(sameQualification('ISTQB Certified Tester Foundation Level (CTFL)', 'CTFL')).toBe(true);
  });
});

describe('Review #82: gleiche Identität für Lücken und Stärken, Art muss passen', () => {
  const LONG = 'ISTQB Certified Tester Foundation Level (CTFL)';

  it('Langform im Profil: Kurzform-Stärke bleibt, Kurzform-Lücke entfällt', () => {
    const quals = [q(1, 'certificate', LONG, 'present')];
    expect(isUnbackedQualificationClaim('ISTQB CTFL-Zertifizierung vorhanden', quals, [])).toBe(false);
    const out = applyQualificationCheck(result([], [gap('ISTQB CTFL', true)]), quals);
    expect(out.result.gaps.missingQualifications).toEqual([]);
  });

  it('Langform in Vorbereitung: Kurzform-Stärke wird verworfen', () => {
    const quals = [q(1, 'certificate', LONG, 'in_progress')];
    expect(isUnbackedQualificationClaim('ISTQB CTFL-Zertifizierung vorhanden', quals, [])).toBe(true);
  });

  it('Zertifikat belegt keinen Abschluss gleichen Namens', () => {
    const quals = [q(1, 'certificate', 'Data Science', 'present')];
    const out = applyQualificationCheck(
      result([], [gap('Data Science', true, 'Abgeschlossenes Studium Data Science', 'degree')]),
      quals
    );
    expect(out.result.gaps.missingQualifications).toHaveLength(1);
    expect(out.droppedGaps).toEqual([]);
  });

  it('"in Vorbereitung" nur bei gleicher Art', () => {
    const out = applyQualificationCheck(
      result([], [gap('Data Science', true, undefined, 'degree')]),
      [q(1, 'certificate', 'Data Science', 'in_progress')]
    );
    expect(out.result.gaps.missingQualifications[0].inPreparation).toBe(false);
  });

  it('vorhandenes Zertifikat deckt seine Stärke, auch wenn der gleichnamige Abschluss fehlt', () => {
    const quals = [q(1, 'certificate', 'Data Science', 'present')];
    const missing = [gap('Data Science', true, 'Abgeschlossenes Studium Data Science', 'degree')];
    expect(isUnbackedQualificationClaim('Data Science-Zertifikat vorhanden', quals, missing)).toBe(false);
    expect(isUnbackedQualificationClaim('Abgeschlossenes Studium Data Science', quals, missing)).toBe(true);
  });

  it('vorhanden schlägt gleichnamigen Eintrag in Vorbereitung', () => {
    const both = [q(1, 'certificate', 'CTFL', 'present'), q(2, 'certificate', LONG, 'in_progress')];
    expect(isUnbackedQualificationClaim('ISTQB CTFL-Zertifizierung vorhanden', both, [])).toBe(false);
    expect(isUnbackedQualificationClaim('ISTQB CTFL-Zertifizierung vorhanden', [both[1]], [])).toBe(true);
  });

  it('Lücke "Master" lässt die Stärke "Scrum Master" stehen', () => {
    expect(isUnbackedQualificationClaim('Erfahrung als Scrum Master', [], [gap('Master', true, undefined, 'degree')])).toBe(false);
  });
});

describe('isOptionalRequirement – echte Formulierungen aus dem Bestand', () => {
  it('Öffnungsklauseln → keine Pflicht', () => {
    const open = [
      'Abgeschlossenes Studium im Bereich Informatik o.ä.',
      'Abgeschlossenes Studium der Informatik oder vergleichbare Ausbildung',
      'Abgeschlossenes Studium, Ausbildung oder eine vergleichbare Qualifikation mit IT-Hintergrund',
      'Du verfügst über ein erfolgreich abgeschlossenes technisches oder naturwissenschaftliches Studium oder eine vergleichbare Qualifikation',
      'Du hast eine technische Ausbildung oder vergleichbare Qualifikation.',
      'Du hast ein Studium der Informatik, Wirtschaftsinformatik oder einer vergleichbaren Fachrichtung abgeschlossen oder verfügst über eine entsprechende Ausbildung mit einschlägiger Berufserfahrung.',
      'Abgeschlossenes Studium/Berufsausbildung oder eine vergleichbare Qualifikation',
      'Abgeschlossenes Studium in Informatik, Versicherungswesen oder einem ähnlichen Studiengang oder vergleichbare mehrjährige Berufserfahrung',
      'Studium der Informatik, Ausbildung zum Fachinformatiker (m/w/d) Anwendungsentwicklung oder vergleichbares Know-how als Quereinsteiger (m/w/d)',
      'Alternativ zum Studium: Abschluss als Operative Professional oder langjährige einschlägige Berufserfahrung in der IT',
      'Studium der Informatik oder alternativ zu einem Studienabschluss: Praktische Erfahrungen im Testen von Software',
      'Sie bringen ein abgeschlossenes Studium oder fundierte, mehrjährige Berufserfahrung im IT-Bereich mit.',
      'Abgeschlossene IT-Ausbildung oder mindestens 1–2 Jahre Praxiserfahrung im IT-Support-, Rollout- oder Onsite-Umfeld',
      'IT-Ausbildung oder Berufserfahrung im IT-Service',
      'Du besitzt Azure-Zertifizierungen oder möchtest diese erwerben'
    ];
    for (const text of open) expect(isOptionalRequirement(text), text).toBe(true);
  });

  it('Kann-Formulierungen → keine Pflicht', () => {
    const optional = [
      'idealerweise ergänzt durch eine ISTQB®-CTFL-Zertifizierung oder vergleichbares Zertifikat',
      'Wünschenswert sind eine ISTQB®-CTFL-Zertifizierung oder ein vergleichbares Zertifikat',
      'Nice-to-Have: Zertifizierung nach ISTQB® oder CAT®',
      'eine IREB-Zertifizierung ist ein Plus'
    ];
    for (const text of optional) expect(isOptionalRequirement(text), text).toBe(true);
  });

  it('echte Pflicht-Formulierungen bleiben Pflicht (auch Alternativen ohne Öffnungsklausel)', () => {
    const strict = [
      'Du verfügst über die ISTQB-Zertifizierung CTFL und wendest Testmethoden sicher an', // Job 491
      'Du hast eine abgeschlossene Ausbildung oder ein Studium sowie mindestens drei Jahre Berufserfahrung im fachlichen Softwaretesting', // Job 491
      'Erfolgreich abgeschlossene ISTQB-Zertifizierung',
      'Abgeschlossenes Studium in Informatik oder Wirtschaftsinformatik sowie mindestens 5 Jahre Erfahrung im Testbereich',
      'Ein erfolgreich abgeschlossen Studium in einem einschlägigen Fach sowie mehrjährige Berufserfahrungen in der Softwareentwicklung',
      'Verfügst über eine abgeschlossene IT-Ausbildung oder ein Studium in verwandter Fachrichtung',
      'Ausbildung oder Studium und Berufserfahrung im Testumfeld',
      'Du musst die ISTQB CTFL-Zertifizierung vor Stellenantritt erwerben' // Review #82: Erwerb als Pflicht
    ];
    for (const text of strict) expect(isOptionalRequirement(text), text).toBe(false);
  });
});

describe('applyQualificationCheck', () => {
  it('Job 491, leeres Profil: Stärke verworfen, CTFL bleibt Pflicht-Lücke, Hinweis in der Begründung', () => {
    const r = result(
      ['Solide Kenntnisse in Softwaretesting (Level 6/10)', CTFL_STRENGTH_491],
      [gap('ISTQB CTFL', true, 'Du verfügst über die ISTQB-Zertifizierung CTFL')]
    );
    const out = applyQualificationCheck(r, []);
    expect(out.result.strengths).toEqual(['Solide Kenntnisse in Softwaretesting (Level 6/10)']);
    expect(out.discardedStrengths).toEqual([CTFL_STRENGTH_491]);
    expect(out.result.gaps.missingQualifications).toEqual([
      { name: 'ISTQB CTFL', kind: 'certificate', mandatory: true, inPreparation: false, requirement: 'Du verfügst über die ISTQB-Zertifizierung CTFL' }
    ]);
    expect(out.result.reasoning).toMatch(/^Begründung\. \[1 Stärke verworfen: .*„ISTQB CTFL-Zertifizierung vorhanden/);
  });

  it('in Vorbereitung: Lücke bleibt und wird gekennzeichnet', () => {
    const out = applyQualificationCheck(result([], [gap('ISTQB CTFL', true)]), [q(1, 'certificate', 'ISTQB CTFL', 'in_progress')]);
    expect(out.result.gaps.missingQualifications[0]).toMatchObject({ mandatory: true, inPreparation: true });
  });

  it('vorhanden: von der KI gemeldete Lücke entfällt', () => {
    const out = applyQualificationCheck(
      result([], [gap('ISTQB Certified Tester Foundation Level', true)]),
      [q(1, 'certificate', 'ISTQB Certified Tester Foundation Level', 'present')]
    );
    expect(out.result.gaps.missingQualifications).toEqual([]);
    expect(out.droppedGaps).toEqual(['ISTQB Certified Tester Foundation Level']);
  });

  it('Öffnungsklausel im Wortlaut: KI-Pflicht wird zurückgenommen', () => {
    const out = applyQualificationCheck(
      result([], [gap('Studium Informatik', true, 'Abgeschlossenes Studium der Informatik oder vergleichbare Ausbildung', 'degree')]),
      []
    );
    expect(out.result.gaps.missingQualifications[0].mandatory).toBe(false);
    expect(out.relaxedGaps).toEqual(['Studium Informatik']);
  });

  it('ohne Funde bleibt alles unverändert', () => {
    const r = result(['Solide Kenntnisse in Python']);
    const out = applyQualificationCheck(r, []);
    expect(out.result).toEqual(r);
    expect(out.discardedStrengths).toEqual([]);
  });
});
