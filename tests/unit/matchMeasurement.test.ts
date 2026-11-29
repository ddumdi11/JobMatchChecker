/**
 * Score-Qualität, Teil 2a: Kategorie-Regel und Fingerabdrücke (ohne DB).
 */
import { describe, it, expect } from 'vitest';
import { categoryForScore, MATCH_CATEGORY_THRESHOLDS } from '../../src/shared/matchCategory';
import {
  fingerprint,
  matchingTemplateFingerprint,
  matchingTemplateSample
} from '../../src/main/services/promptFingerprint';
import { buildMatchingPrompt, buildProfileBlock } from '../../src/main/services/matchingPrompt';

describe('categoryForScore', () => {
  it('eine Regel auf den Endscore, Grenzen einschließlich', () => {
    const { perfect, good, needs_work } = MATCH_CATEGORY_THRESHOLDS;
    expect(categoryForScore(100)).toBe('perfect');
    expect(categoryForScore(perfect)).toBe('perfect');
    expect(categoryForScore(perfect - 1)).toBe('good');
    expect(categoryForScore(good)).toBe('good');
    expect(categoryForScore(good - 1)).toBe('needs_work');
    expect(categoryForScore(needs_work)).toBe('needs_work');
    expect(categoryForScore(needs_work - 1)).toBe('poor');
    expect(categoryForScore(0)).toBe('poor');
  });

  it('Grenzen sind aufsteigend', () => {
    const { perfect, good, needs_work } = MATCH_CATEGORY_THRESHOLDS;
    expect(perfect).toBeGreaterThan(good);
    expect(good).toBeGreaterThan(needs_work);
  });
});

describe('Fingerabdrücke', () => {
  const profile = { location: 'Düsseldorf' };
  const skills = [{ name: 'Python', level: 6, category_name: 'Programmierung & Entwicklung' }];
  const prefs = { desired_salary_min: 3000, desired_salary_max: 4000 };
  const job = { title: 'Tester', company: 'Firma', full_text: 'Anzeige' };

  it('16 Hex-Zeichen, gleiche Eingabe → gleicher Hash', () => {
    expect(fingerprint('abc')).toMatch(/^[0-9a-f]{16}$/);
    expect(fingerprint('abc')).toBe(fingerprint('abc'));
    expect(fingerprint('abc')).not.toBe(fingerprint('abd'));
  });

  it('Profilteil steht wörtlich im Prompt', () => {
    const block = buildProfileBlock(profile, skills, prefs, []);
    expect(buildMatchingPrompt(profile, skills, prefs, job, [])).toContain(block);
  });

  it('Profil-Hash ändert sich mit dem Profil, nicht mit dem Job', () => {
    const base = fingerprint(buildProfileBlock(profile, skills, prefs, []));
    const otherLevel = fingerprint(buildProfileBlock(profile, [{ ...skills[0], level: 7 }], prefs, []));
    const withQualification = fingerprint(buildProfileBlock(profile, skills, prefs, [
      { id: 1, kind: 'degree', name: 'Fachinformatiker', status: 'present' }
    ]));
    expect(otherLevel).not.toBe(base);
    expect(withQualification).not.toBe(base);
    // Job steckt nur im Prompt-Hash
    expect(fingerprint(buildMatchingPrompt(profile, skills, prefs, job, [])))
      .not.toBe(fingerprint(buildMatchingPrompt(profile, skills, prefs, { ...job, full_text: 'Andere Anzeige' }, [])));
  });

  it('Vorlagen-Fingerabdruck ist stabil und hängt nicht an echten Daten', () => {
    expect(matchingTemplateFingerprint()).toBe(matchingTemplateFingerprint());
    expect(matchingTemplateFingerprint()).toBe(fingerprint(matchingTemplateSample()));
    expect(matchingTemplateSample()).toContain('Titel: Titel');
  });
});
