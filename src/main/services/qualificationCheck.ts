/**
 * Code-Prüfung der Matching-Antwort gegen die Zertifikate/Abschlüsse im Profil.
 *
 * Anlass: Job 491 — Senior Softwaretester:in (BMS Consulting). Die KI schrieb
 * "ISTQB CTFL-Zertifizierung vorhanden (erkennbar durch … Skills)", obwohl das
 * Zertifikat fehlt und Pflicht war. Der Prompt verbietet das; diese Prüfung ist
 * das Sicherheitsnetz dahinter:
 *   - Stärken, die einen Nachweis behaupten, der im Profil nicht "vorhanden" ist,
 *     werden verworfen (Entscheidung PR 1: verwerfen, nicht markieren).
 *   - Gemeldete Lücken, die im Profil vorhanden sind, entfallen.
 *   - "in Vorbereitung" setzt der Code aus dem Profil, nicht die KI.
 *
 * Bewusst eng gefasst: Rückschau über 3.138 gespeicherte Stärken – breite Wörter
 * wie "Studium" (Werkstudent), "Scrum Master" oder "ITIL" behaupten fast nie
 * einen Nachweis. Ohne Electron-/DB-Abhängigkeiten, damit in CI testbar.
 */

import type { MissingQualification, Qualification } from '../../shared/types';
import type { MatchingResult } from './matchingPrompt';

/** Behauptet ein Zertifikat */
const CERTIFICATE_CLAIM = /zertifi|certifi/i;

/** Behauptet einen formalen Abschluss ("Studium" allein ist zu breit: Werkstudent) */
const DEGREE_CLAIM =
  /abgeschlossene[nrs]?\s+(berufs)?(ausbildung|studium)|hochschulabschluss|studienabschluss|berufsabschluss|(bachelor|master|diplom)-?(abschluss|grad)/i;

/**
 * Öffnungsklausel oder Kann-Formulierung im Wortlaut → keine Pflicht.
 * Abgeleitet aus echten Formulierungen im Bestand (130 von 302 Sätzen zu
 * Studium/Ausbildung/Zertifikat enthalten eine Öffnungsklausel), z. B.
 * "Abgeschlossenes Studium der Informatik oder vergleichbare Ausbildung",
 * "Abgeschlossenes Studium im Bereich Informatik o.ä.",
 * "Abgeschlossene IT-Ausbildung oder mindestens 1–2 Jahre Praxiserfahrung",
 * "Wünschenswert sind eine ISTQB®-CTFL-Zertifizierung oder …".
 */
const OPENING_CLAUSE = new RegExp(
  [
    'vergleichbar',                                    // oder vergleichbare Ausbildung/Qualifikation/Fachrichtung
    'gleichwertig',
    'o\\.\\s?ä\\.',                                    // o.ä. / o. Ä.
    'oder\\s+(ein(e[mnrs]?)?\\s+)?ähnlich',            // oder einem ähnlichen Studiengang
    'oder\\s+(ein(e[mnrs]?)?\\s+)?entsprechend',       // oder eine entsprechende Ausbildung
    // oder (fundierte, mehrjährige) Berufserfahrung – nicht über "sowie/und/plus/mit" hinweg (Zusatz, keine Alternative)
    'oder\\s+((?!(sowie|und|plus|mit)\\s)\\S+\\s+){0,4}?\\S*erfahrung',
    'alternativ',
    'quereinste',
    // "oder möchtest diese erwerben" – nicht das Verb allein ("vor Stellenantritt erwerben" bleibt Pflicht)
    'oder\\s+((?!(sowie|und|plus|mit)\\s)\\S+\\s+){0,5}?\\S*erwerben',
    'or\\s+(equivalent|comparable|similar)'
  ].join('|'),
  'i'
);

/** Kann-Formulierungen: keine Pflicht */
const OPTIONAL_WORDING =
  /wünschenswert|von\s+vorteil|idealerweise|vorzugsweise|wäre\s+schön|\bgerne\b|ein\s+plus|nice[\s-]to[\s-]have|optional/i;

/** Lässt der Wortlaut einen Ausweg zu (Öffnungsklausel) oder ist er nur eine Kann-Anforderung? */
export function isOptionalRequirement(wording: string): boolean {
  return OPENING_CLAUSE.test(wording) || OPTIONAL_WORDING.test(wording);
}

function tokens(text: string): string[] {
  return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(t => t.length >= 2);
}

/**
 * Wörter, die nur Art, Stufe oder Stelle nennen, nicht den Nachweis selbst.
 * "Master" allein belegt keinen "Master Informatik", "(IHK)" keinen "IHK-Ausbilderschein".
 */
const GENERIC_TOKENS = new Set([
  'bachelor', 'master', 'diplom', 'diploma', 'magister', 'msc', 'bsc', 'meng', 'beng',
  'of', 'science', 'arts', 'engineering', 'studium', 'abschluss', 'ausbildung',
  'zertifikat', 'zertifizierung', 'certificate', 'certification', 'certified',
  'ihk', 'hwk', 'in', 'im', 'der', 'des', 'und', 'and'
]);

/** Hat der Name ein Wort, das den Nachweis selbst bezeichnet (Fach, Kürzel)? */
function distinctiveTokens(name: string): string[] {
  return tokens(name).filter(t => t.length >= 3 && !GENERIC_TOKENS.has(t));
}

/** Alle Wörter von `name` kommen in `text` vor – nur bei Namen mit eigenem Kennwort */
function mentions(text: string, name: string): boolean {
  if (distinctiveTokens(name).length === 0) return false;
  const textTokens = new Set(tokens(text));
  return tokens(name).every(t => textTokens.has(t));
}

/** Name und Klammer-Kurzform: "ISTQB Certified Tester Foundation Level (CTFL)" → [voll, ohne Klammer, "CTFL"] */
function aliases(name: string): string[] {
  const inner = [...name.matchAll(/\(([^)]+)\)/g)].map(m => m[1].trim());
  const outer = name.replace(/\([^)]*\)/g, ' ').trim();
  return [...new Set([name, outer, ...inner].filter(n => n.length > 0))];
}

function sameName(a: string, b: string): boolean {
  const [shorter, longer] = tokens(a).length <= tokens(b).length ? [a, b] : [b, a];
  if (distinctiveTokens(shorter).length === 0) {
    // Nur Art/Stufe ("Master"): nur bei gleichem Wortlaut dieselbe Qualifikation
    const s = [...new Set(tokens(a))].sort().join(' ');
    return s.length > 0 && s === [...new Set(tokens(b))].sort().join(' ');
  }
  return mentions(longer, shorter);
}

/** Gleiche Qualifikation, auch bei Lang-/Kurzform ("ISTQB CTFL" ↔ "ISTQB Certified Tester … (CTFL)") */
export function sameQualification(a: string, b: string): boolean {
  return aliases(a).some(x => aliases(b).some(y => sameName(x, y)));
}

/** Nennt der Text diese Qualifikation (Lang- oder Kurzform)? Gleiche Identität wie sameQualification */
function mentionsQualification(text: string, name: string): boolean {
  return aliases(name).some(alias => mentions(text, alias));
}

/** Behauptet diese Stärke einen Nachweis, den das Profil nicht als vorhanden führt? */
export function isUnbackedQualificationClaim(
  strength: string,
  qualifications: readonly Qualification[],
  missing: readonly MissingQualification[]
): boolean {
  const present = qualifications.filter(q => q.status === 'present');
  const presentCertificates = present.filter(q => q.kind === 'certificate');
  const hasPresentDegree = present.some(q => q.kind === 'degree');
  const notPresent: { name: string; kind: Qualification['kind'] }[] = [
    ...missing.map(m => ({ name: m.name, kind: m.kind })),
    ...qualifications.filter(q => q.status !== 'present').map(q => ({ name: q.name, kind: q.kind }))
  ];

  // Ein vorhandener Eintrag gleicher Identität deckt die Stärke trotzdem, wenn sie ihn nennt und
  // gleiche Art hat (vorhandenes "CTFL" neben "… (CTFL)" in Vorbereitung) oder ausdrücklich seine
  // Art behauptet (Zertifikat "Data Science" vorhanden, Abschluss "Data Science" fehlt).
  const backedByPresent = (name: string, kind: Qualification['kind']) => present.some(p =>
    sameQualification(p.name, name)
    && mentionsQualification(strength, p.name)
    && (p.kind === kind || (p.kind === 'certificate' ? CERTIFICATE_CLAIM : DEGREE_CLAIM).test(strength))
  );

  if (notPresent.some(n => mentionsQualification(strength, n.name) && !backedByPresent(n.name, n.kind))) return true;
  if (CERTIFICATE_CLAIM.test(strength) && !presentCertificates.some(q => mentionsQualification(strength, q.name))) return true;
  if (DEGREE_CLAIM.test(strength) && !hasPresentDegree) return true;
  return false;
}

export interface QualificationCheckOutcome {
  result: MatchingResult;
  discardedStrengths: string[];
  /** Von der KI gemeldete Lücken, die laut Profil vorhanden sind */
  droppedGaps: string[];
  /** Von der KI als Pflicht gemeldet, laut Wortlaut aber mit Öffnungsklausel/Kann-Formulierung */
  relaxedGaps: string[];
}

export function applyQualificationCheck(
  result: MatchingResult,
  qualifications: readonly Qualification[]
): QualificationCheckOutcome {
  const present = qualifications.filter(q => q.status === 'present');
  const inPreparation = qualifications.filter(q => q.status === 'in_progress');

  const droppedGaps: string[] = [];
  const relaxedGaps: string[] = [];
  const missingQualifications: MissingQualification[] = [];
  for (const gap of result.gaps.missingQualifications) {
    // Nur gleiche Art: ein Zertifikat "Data Science" belegt keinen Abschluss "Data Science"
    if (present.some(q => q.kind === gap.kind && sameQualification(gap.name, q.name))) {
      droppedGaps.push(gap.name);
      continue;
    }
    const relaxed = gap.mandatory && isOptionalRequirement(`${gap.name} ${gap.requirement ?? ''}`);
    if (relaxed) relaxedGaps.push(gap.name);
    missingQualifications.push({
      ...gap,
      mandatory: gap.mandatory && !relaxed,
      inPreparation: inPreparation.some(q => q.kind === gap.kind && sameQualification(gap.name, q.name))
    });
  }

  const discardedStrengths: string[] = [];
  const strengths = result.strengths.filter(strength => {
    const unbacked = typeof strength === 'string'
      && isUnbackedQualificationClaim(strength, qualifications, missingQualifications);
    if (unbacked) discardedStrengths.push(strength);
    return !unbacked;
  });

  const note = discardedStrengths.length === 0
    ? ''
    : ` [${discardedStrengths.length === 1 ? '1 Stärke' : `${discardedStrengths.length} Stärken`} verworfen: ` +
      'nennt ein Zertifikat oder einen Abschluss, das im Profil nicht als vorhanden steht – ' +
      discardedStrengths.map(s => `„${s.length > 80 ? s.slice(0, 79) + '…' : s}“`).join(', ') + ']';

  return {
    result: {
      ...result,
      strengths,
      gaps: { ...result.gaps, missingQualifications },
      reasoning: result.reasoning + note
    },
    discardedStrengths,
    droppedGaps,
    relaxedGaps
  };
}
