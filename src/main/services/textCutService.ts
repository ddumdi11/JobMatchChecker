/**
 * Markerliste aus der DB und bereinigter Volltext für Matching und Exporte.
 * Die Regel selbst liegt in src/shared/textCut.ts.
 */

import { getDatabase } from '../database/db';
import { getEffectiveText } from '../../shared/textCut';
import type { TextCutMarker } from '../../shared/types';

export function getTextCutMarkers(): TextCutMarker[] {
  const db = getDatabase();
  const rows = db
    .prepare('SELECT marker, line_start FROM text_cut_markers ORDER BY sort_order, id')
    .all() as Array<{ marker: string; line_start: number | null }>;
  return rows
    .filter(r => Boolean(r.marker))
    .map(r => ({ marker: r.marker, lineStart: r.line_start === 1 }));
}

/** Bereinigter Text einer job_offers-Zeile (snake_case, wie aus SELECT *). */
export function getEffectiveFullText(
  row: { full_text?: string | null; full_text_cut?: number | null },
  markers: readonly TextCutMarker[] = getTextCutMarkers()
): string {
  return getEffectiveText(row.full_text, row.full_text_cut, markers);
}
