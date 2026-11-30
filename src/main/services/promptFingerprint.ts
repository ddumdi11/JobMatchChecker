/**
 * Fingerabdrücke fürs Matching (Score-Qualität, Teil 2a): Gleicher Hash = gleiche
 * Eingabe. Damit lassen sich Messreihen trennen, ohne Prompts zu speichern.
 *
 *   prompt_hash   – der komplette gesendete Prompt (Vorlage + Profil + Job)
 *   profile_hash  – nur der Profilteil (buildProfileBlock)
 *   Vorlage       – Prompt mit festen Beispieldaten; ändert sich nur, wenn der
 *                   Vorlagentext im Code geändert wird → eigene prompt_id
 *
 * Ohne Electron-/DB-Abhängigkeiten, damit in CI testbar.
 */

import { createHash } from 'crypto';
import { buildMatchingPrompt } from './matchingPrompt';

export function fingerprint(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

/**
 * Feste Beispieldaten: jeder Platzhalter der Vorlage ist belegt – auch Felder, die
 * die Vorlage (noch) nicht liest, damit eine spätere Vorlage, die sie liest, einen
 * neuen Fingerabdruck bekommt.
 */
const SAMPLE = {
  profile: { location: 'Ort' },
  skills: [{
    name: 'Skill', level: 5, years_of_experience: 2, years_experience: 2, category: 'Kategorie', category_name: 'Kategorie',
    skill_type: 'hard', confidence: 'possible', market_relevance: 'medium'
  }],
  preferences: {
    desired_salary_min: 1, desired_salary_max: 2, remote_preference: 'Remote', remote_work_preference: 'flexible',
    preferred_remote_percentage: 25, acceptable_remote_min: 10, acceptable_remote_max: 50,
    desired_locations: '["Ort"]', contract_types: 'Art', max_commute_minutes: 30
  },
  job: { title: 'Titel', company: 'Firma', location: 'Ort', remote_option: 'Remote', salary_range: 'Gehalt', contract_type: 'Art', full_text: 'Text' },
  qualifications: [
    { id: 1, kind: 'certificate' as const, name: 'Zertifikat', status: 'present' as const },
    { id: 2, kind: 'degree' as const, name: 'Abschluss', status: 'in_progress' as const }
  ]
};

/** Die Vorlage mit den festen Beispieldaten – wird je Fassung in matching_prompts abgelegt */
export function matchingTemplateSample(): string {
  return buildMatchingPrompt(SAMPLE.profile, SAMPLE.skills, SAMPLE.preferences, SAMPLE.job, SAMPLE.qualifications);
}

/** Fingerabdruck der Prompt-Vorlage (ohne echte Daten) */
export function matchingTemplateFingerprint(): string {
  return fingerprint(matchingTemplateSample());
}
