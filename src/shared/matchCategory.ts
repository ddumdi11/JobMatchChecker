/**
 * Kategorie eines Matching-Ergebnisses – eine Regel auf den Endscore
 * (Score-Qualität, Teil 2a). Vorher kam die Kategorie mal vom Modell, mal aus
 * dem Score-Deckel; das Modell nannte z. B. 68 % "good", der Deckel 50 % "poor".
 * Die Kategorie des Modells wird nur noch zum Vergleich gespeichert
 * (matching_results.model_category).
 */

export type MatchCategory = 'perfect' | 'good' | 'needs_work' | 'poor';

/**
 * Untergrenzen auf dem Endscore (jeweils einschließlich).
 * Vorläufig nach den Score-Bändern des Prompts (85–100 / 70–84 / 55–69 / darunter),
 * Entscheidung Thorsten + Architektur. Nach Teil 2c mit den neuen Endscores erneut prüfen.
 */
export const MATCH_CATEGORY_THRESHOLDS = {
  perfect: 85,
  good: 70,
  needs_work: 55
} as const;

export function categoryForScore(score: number): MatchCategory {
  if (score >= MATCH_CATEGORY_THRESHOLDS.perfect) return 'perfect';
  if (score >= MATCH_CATEGORY_THRESHOLDS.good) return 'good';
  if (score >= MATCH_CATEGORY_THRESHOLDS.needs_work) return 'needs_work';
  return 'poor';
}
