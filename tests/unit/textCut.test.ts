/**
 * Rauschen am Textende kappen – reine Regel (src/shared/textCut.ts).
 * Feature: feat/text-cut-noise
 */
import { describe, it, expect } from 'vitest';
import {
  NO_TEXT_CUT,
  findTextCut,
  getEffectiveText,
  resolveTextCut,
  textCutToStore
} from '../../src/shared/textCut';
import type { TextCutMarker } from '../../src/shared/types';

const sub = (marker: string): TextCutMarker => ({ marker, lineStart: false });
const lineStart = (marker: string): TextCutMarker => ({ marker, lineStart: true });

const MARKERS = ['Interesse geweckt?', 'Ähnliche Jobs', 'Ähnliche Stellenanzeigen', 'Gehalts-Prognose', 'JOBSUCHENDE', 'Impressum'].map(sub);

// Anzeige (lang genug, damit die Marker in der hinteren Hälfte liegen) + Rauschen
const AD = 'IT-Spezialist DMS (m/w/d)\n' + 'Aufgaben und Profil. '.repeat(20) + '\nUnternehmens-Details\nAmadeus Fire AG\n';
const NOISE = 'Ähnliche Jobs\n\nIT-Administrator*in (w/m/d)\nNeuss\n42.000 € – 57.000 €\n';
const TEXT = AD + NOISE;

describe('findTextCut', () => {
  it('schneidet am Marker in der hinteren Hälfte', () => {
    expect(findTextCut(TEXT, MARKERS)).toEqual({ position: AD.length, marker: 'Ähnliche Jobs' });
  });

  it('nimmt den frühesten Marker, unabhängig von der Reihenfolge der Liste', () => {
    const text = AD + 'Gehalts-Prognose\n61.500 €\n' + NOISE;
    expect(findTextCut(text, MARKERS)?.marker).toBe('Gehalts-Prognose');
    expect(findTextCut(text, [...MARKERS].reverse())?.marker).toBe('Gehalts-Prognose');
  });

  it('ignoriert Marker in der vorderen Hälfte', () => {
    const text = 'Impressum der Firma\n' + 'Text der Anzeige. '.repeat(30);
    expect(findTextCut(text, MARKERS)).toBeNull();
  });

  it('sucht nach einem Treffer vorne weiter in der hinteren Hälfte', () => {
    const text = 'Interesse geweckt? Wir suchen dich.\n' + 'Text der Anzeige. '.repeat(30) + 'Interesse geweckt?\nfremde Stellen';
    expect(findTextCut(text, MARKERS)?.position).toBe(text.lastIndexOf('Interesse geweckt?'));
  });

  it('behält Firmenangaben ("Unternehmens-Details" ist kein Marker)', () => {
    expect(TEXT.slice(0, findTextCut(TEXT, MARKERS)!.position)).toContain('Unternehmens-Details');
  });

  it('liefert null ohne Treffer, ohne Marker oder bei leerem Text', () => {
    expect(findTextCut(AD, MARKERS)).toBeNull();
    expect(findTextCut(TEXT, [])).toBeNull();
    expect(findTextCut(TEXT, [sub('')])).toBeNull();
    expect(findTextCut('', MARKERS)).toBeNull();
  });

  it('unterscheidet Groß- und Kleinschreibung', () => {
    expect(findTextCut(AD + 'jobsuchende\nx', MARKERS)).toBeNull();
  });
});

describe('resolveTextCut', () => {
  it('null/undefined = noch nie bewertet → Regel', () => {
    expect(resolveTextCut(TEXT, null, MARKERS)).toEqual({ position: AD.length, marker: 'Ähnliche Jobs', source: 'rule' });
    expect(resolveTextCut(TEXT, undefined, MARKERS).source).toBe('rule');
  });

  it('0 = bewusst kein Schnitt, auch wenn ein Marker passt', () => {
    expect(resolveTextCut(TEXT, NO_TEXT_CUT, MARKERS)).toEqual({ position: null, marker: null, source: 'disabled' });
  });

  it('gespeicherter Schnitt gilt und nennt seinen Marker', () => {
    expect(resolveTextCut(TEXT, AD.length, MARKERS)).toEqual({ position: AD.length, marker: 'Ähnliche Jobs', source: 'stored' });
  });

  it('ungültiger gespeicherter Wert fällt auf die Regel zurück', () => {
    expect(resolveTextCut(TEXT, TEXT.length + 5, MARKERS).source).toBe('rule');
    expect(resolveTextCut(TEXT, 2.5, MARKERS).source).toBe('rule');
    expect(resolveTextCut(TEXT, -3, MARKERS).source).toBe('rule');
  });

  it('kein Marker → none', () => {
    expect(resolveTextCut(AD, null, MARKERS)).toEqual({ position: null, marker: null, source: 'none' });
    expect(resolveTextCut(null, null, MARKERS).source).toBe('none');
  });
});

describe('getEffectiveText', () => {
  it('liefert die Anzeige ohne Rauschen und ohne Leerraum am Ende', () => {
    expect(getEffectiveText(TEXT, null, MARKERS)).toBe(AD.trimEnd());
  });

  it('bei bewusst keinem Schnitt oder ohne Marker den ganzen Text', () => {
    expect(getEffectiveText(TEXT, NO_TEXT_CUT, MARKERS)).toBe(TEXT);
    expect(getEffectiveText(AD, null, MARKERS)).toBe(AD);
    expect(getEffectiveText(null, null, MARKERS)).toBe('');
  });
});

describe('textCutToStore (Formular): nur die Entscheidung', () => {
  it('Haken gesetzt → null (Regel gilt zur Lesezeit), keine eingefrorene Position', () => {
    expect(textCutToStore(false)).toBeNull();
  });

  it('abgewählt → 0', () => {
    expect(textCutToStore(true)).toBe(NO_TEXT_CUT);
  });
});

describe('Marker am Zeilenanfang ("Ähnliche ")', () => {
  const ALL = [...MARKERS, lineStart('Ähnliche ')];
  const tail = (line: string) => AD + line + '\nProjektingenieur (m/w/d)\nJena\n';

  it('Job 485/509: "Ähnliche Ingenieur-Jobs" wird gekappt, Anzeige zeigt die Zeile', () => {
    expect(findTextCut(tail('Ähnliche Ingenieur-Jobs'), ALL)).toEqual({ position: AD.length, marker: 'Ähnliche Ingenieur-Jobs' });
    expect(findTextCut(tail('Ähnliche Ingenieur-Jobs'), MARKERS)).toBeNull(); // ohne neuen Marker kein Schnitt
  });

  it('weitere Portal-Varianten, auch mit Leerraum davor', () => {
    for (const line of ['Ähnliche IT-Jobs', 'Ähnliche Stellen suchen:', '  Ähnliche Jobs in Düsseldorf']) {
      expect(findTextCut(tail(line), ALL)?.position, line).toBe(AD.length + line.indexOf('Ähnliche'));
    }
  });

  it('nicht mitten in der Zeile', () => {
    const text = AD + 'Sie übernehmen Ähnliche Aufgaben im Team.\nKontakt: Frau Muster\n';
    expect(findTextCut(text, ALL)).toBeNull();
  });

  it('sucht nach einem Treffer mitten in der Zeile weiter bis zum Zeilenanfang', () => {
    const text = AD + 'Wir bieten Ähnliche Projekte.\nÄhnliche IT-Jobs\nfremd\n';
    expect(findTextCut(text, ALL)).toEqual({ position: text.indexOf('\nÄhnliche IT-Jobs') + 1, marker: 'Ähnliche IT-Jobs' });
  });

  it('nicht in der vorderen Hälfte (XING-Navigation am Textanfang)', () => {
    const text = 'Ähnliche Jobs\nStartseite\n' + 'Text der Anzeige. '.repeat(30);
    expect(findTextCut(text, ALL)).toBeNull();
  });

  it('früherer Marker gewinnt, egal welcher Art', () => {
    const text = AD + 'Gehalts-Prognose\n61.500 €\nÄhnliche IT-Jobs\nfremd\n';
    expect(findTextCut(text, ALL)?.marker).toBe('Gehalts-Prognose');
  });

  it('gespeicherter Schnitt nennt die Zeile; Zeilenumbrüche CRLF', () => {
    const text = AD.replace(/\n/g, '\r\n') + 'Ähnliche Ingenieur-Jobs\r\nfremd\r\n';
    const position = text.indexOf('Ähnliche Ingenieur');
    expect(resolveTextCut(text, null, ALL)).toEqual({ position, marker: 'Ähnliche Ingenieur-Jobs', source: 'rule' });
    expect(resolveTextCut(text, position, ALL)).toEqual({ position, marker: 'Ähnliche Ingenieur-Jobs', source: 'stored' });
    expect(getEffectiveText(text, null, ALL)).toBe(text.slice(0, position).trimEnd());
  });

  it('nennt die ganze Zeile, auch wenn sie lang ist (gekürzt wird erst in der Anzeige)', () => {
    const line = 'Ähnliche Stellenanzeigen um Hamburg im Bundesland Hamburg und Umgebung';
    expect(findTextCut(tail(line), [lineStart('Ähnliche ')])?.marker).toBe(line);
  });

  it('gleiche Stelle: Zeilenanfang-Marker gewinnt die Bezeichnung, der Schnitt bleibt', () => {
    const line = 'Ähnliche Jobs in Düsseldorf';
    // "Ähnliche Jobs" steht in der Liste vor "Ähnliche " und passt an derselben Stelle
    expect(findTextCut(tail(line), ALL)).toEqual({ position: AD.length, marker: line });
    expect(resolveTextCut(tail(line), AD.length, ALL)).toEqual({ position: AD.length, marker: line, source: 'stored' });
    // ohne Zeilenanfang-Marker bleibt es beim Teilstring
    expect(findTextCut(tail(line), MARKERS)?.marker).toBe('Ähnliche Jobs');
  });
});
