/**
 * Rauschen am Textende kappen (fremde Anzeigen, Navigation, Fußzeile).
 *
 * Der Rohtext (full_text) bleibt unverändert; gespeichert wird nur eine
 * Entscheidung (job_offers.full_text_cut):
 *   null / undefined = Regel mit der aktuellen Markerliste (auch nach bestätigtem
 *                      Schnitt im Formular – so erreichen neue Marker jeden Job)
 *   0 (NO_TEXT_CUT)  = bewusst kein Schnitt
 *   > 0              = gespeicherter Schnitt (nur Altbestand, das Formular
 *                      schreibt keine Position mehr)
 *
 * Regel: Schnitt am frühesten Marker, der in der hinteren Texthälfte beginnt.
 * Zeilenanfang-Marker zählen nur am Anfang einer Zeile (Leerraum davor erlaubt).
 * Positionen sind JS-String-Indizes – nur hier anwenden, nie per SQL substr.
 */

import type { TextCutMarker, TextCutResolution } from './types';

export const NO_TEXT_CUT = 0;

/** Steht die Fundstelle am Zeilenanfang (nur Leerzeichen/Tabs davor)? */
function isAtLineStart(text: string, position: number): boolean {
  const lineBegin = text.lastIndexOf('\n', position - 1) + 1;
  return /^[ \t]*$/.test(text.slice(lineBegin, position));
}

/** Passt der Marker genau an dieser Stelle? */
function matchesAt(text: string, m: TextCutMarker, position: number): boolean {
  return text.startsWith(m.marker, position) && (!m.lineStart || isAtLineStart(text, position));
}

/** Erste Fundstelle ab `from`, Zeilenanfang-Marker nur am Zeilenanfang; sonst -1 */
function indexOfMarker(text: string, m: TextCutMarker, from: number): number {
  let i = text.indexOf(m.marker, from);
  while (i >= 0 && !matchesAt(text, m, i)) {
    i = text.indexOf(m.marker, i + 1);
  }
  return i;
}

/**
 * Bezeichnung des Schnitts: der Marker, bei Zeilenanfang-Markern die ganze gefundene
 * Zeile ("Ähnliche Ingenieur-Jobs"). Gekürzt wird erst in der Anzeige (TextCutNotice).
 */
function markerLabel(text: string, m: TextCutMarker, position: number): string {
  if (!m.lineStart) return m.marker;
  const lineEnd = text.indexOf('\n', position);
  return text.slice(position, lineEnd < 0 ? undefined : lineEnd).trim();
}

/**
 * Passen mehrere Marker an derselben Stelle ("Ähnliche Jobs" und "Ähnliche "),
 * gewinnt für die Bezeichnung der Zeilenanfang-Marker – er nennt die ganze Zeile.
 */
function preferLineStart(a: TextCutMarker, b: TextCutMarker): TextCutMarker {
  return b.lineStart && !a.lineStart ? b : a;
}

/** Frühester Marker ab der Texthälfte, sonst null. */
export function findTextCut(
  text: string,
  markers: readonly TextCutMarker[]
): { position: number; marker: string } | null {
  const half = Math.floor(text.length / 2);
  let best: { position: number; m: TextCutMarker } | null = null;
  for (const m of markers) {
    if (!m.marker) continue;
    const position = indexOfMarker(text, m, half);
    if (position <= 0) continue;
    if (best === null || position < best.position) {
      best = { position, m };
    } else if (position === best.position) {
      best = { position, m: preferLineStart(best.m, m) };
    }
  }
  return best ? { position: best.position, marker: markerLabel(text, best.m, best.position) } : null;
}

/** Ein gespeicherter Schnitt ist nur gültig, wenn er innerhalb des Textes liegt. */
function isValidStoredCut(text: string, storedCut: number): boolean {
  return Number.isInteger(storedCut) && storedCut > 0 && storedCut < text.length;
}

/**
 * Welcher Schnitt gilt für diesen Text?
 * Ein ungültiger gespeicherter Wert (z. B. nach Textänderung außerhalb der App)
 * wird wie "noch nie bewertet" behandelt.
 */
export function resolveTextCut(
  text: string | null | undefined,
  storedCut: number | null | undefined,
  markers: readonly TextCutMarker[]
): TextCutResolution {
  const t = text ?? '';
  if (storedCut === NO_TEXT_CUT) {
    return { position: null, marker: null, source: 'disabled' };
  }
  if (typeof storedCut === 'number' && isValidStoredCut(t, storedCut)) {
    const m = markers
      .filter(x => x.marker && matchesAt(t, x, storedCut))
      .reduce<TextCutMarker | undefined>((a, b) => (a ? preferLineStart(a, b) : b), undefined);
    return { position: storedCut, marker: m ? markerLabel(t, m, storedCut) : null, source: 'stored' };
  }
  const found = findTextCut(t, markers);
  return found
    ? { position: found.position, marker: found.marker, source: 'rule' }
    : { position: null, marker: null, source: 'none' };
}

/** Text, den Matching und Exporte bekommen. */
export function getEffectiveText(
  text: string | null | undefined,
  storedCut: number | null | undefined,
  markers: readonly TextCutMarker[]
): string {
  const t = text ?? '';
  const { position } = resolveTextCut(t, storedCut, markers);
  return position === null ? t : t.slice(0, position).trimEnd();
}

/**
 * Wert für full_text_cut beim Speichern aus dem Formular: nur die Entscheidung.
 * Abgewählt = 0, sonst null (die Regel gilt zur Lesezeit). Eine Schnittposition
 * wird bewusst nicht eingefroren, sonst kämen neue Marker bei diesem Job nie an.
 */
export function textCutToStore(cutDisabled: boolean): number | null {
  return cutDisabled ? NO_TEXT_CUT : null;
}
