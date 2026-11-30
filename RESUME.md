# RESUME — JobMatchChecker

**Stand:** 2026-11-30
**Rollen:** Claude (Architekt) → Thorsten (Supervisor/Relay) → Kurt (Implementierung; seit 11/2026 Opus 5.5 in T3 Code, vorher Claude Code CLI)

## Repo-Zustand

- `main` sauber, CI grün (`test` + `nanobot-tool`). Keine offenen PRs, keine weiteren Remote-Branches, keine Worktrees.
- Zuletzt gemerged (seit Snapshot 07/2026):
  - **#66** Dual-URL-Rückkanal: `source_url` (roher Original-Link, nie bereinigt) + `message_id` für das nanobot-Matching; `url` bleibt Anzeige-/Dedup-URL.
  - **#67** Node 20 vereinheitlicht · **#68** Contract-Tests auf Handler-Schicht umklassifiziert (laufen jetzt in CI) · **#69** Task-Scheduler-tauglicher Export-Wrapper · **#70** `nanobot:install` auf `npm ci`.
  - **#73** Quelle als Pflicht-Dropdown mit URL-Autoerkennung (`job_sources.domain_patterns`, längste Domain gewinnt, nie raten) + Gestern-Default fürs Datum; neue Quelle stellenangebote.de.
  - **#74** Truncation-Fix: abgeschnittene Matching-Antworten erkennen (max_tokens 2000 → 8000, Listen im Prompt begrenzt, ehrliche Fehlermeldung statt „Bitte erneut versuchen“). Auslöser: Job 406 — Expert DevSecOps Process Automation.
  - **#75** Job-ID sichtbar: ID-Spalte (umschaltbar, pro Rechner gemerkt), `#ID · Titel` in Kopfzeilen und Bulk-Ergebnis (`formatJobRef`), alle Sortierköpfe tastaturbedienbar (`TableSortLabel`), Fehler-Normalisierung im Batch.
  - **#77** Archivierte Jobs vom Matching ausgeschlossen (Neue/Alle/Ausgewählte + Zähler, gemeinsame Bedingung in `matchingSelection.ts`). Zähler DB-weit statt aus der gefilterten Liste; Ladefehler wird als „unbekannt“ angezeigt (Hinweis + „Erneut versuchen“), nie als „Alle gematcht“. Listenfilter „Alle“ bewusst unverändert (→ #76).
  - **#79** Bulk-Aktion „Status setzen (N)“ in der Job-Liste (nur sichtbare Auswahl, eine Transaktion, kein Löschen) + neuer Status `outdated` („nie bearbeitet, veraltet“; vom Matching ausgeschlossen wie `archived`; Vorgriff auf #76). Status zentral in `src/shared/jobStatus.ts`, keine Migration. Altersfilter „Älter als (Tage)“. Statusfilter wirkt sofort und client-seitig, „Filter anwenden“ entfällt (schließt #78). Ctrl+N bei offenem Dialog gesperrt (in der App geprüft).
  - **#80** „n“ und Ctrl+N öffnen „Neuer Job“ auch bei fokussiertem Kästchen (`shortcutFocus.ts`); Entf/Backspace bleiben dort gesperrt. In der App geprüft.
  - **#81** Rauschen am Textende kappen (Werkstatt-Auftrag Score-Qualität, PR 3 von 3): Rohtext bleibt, gespeichert wird nur `job_offers.full_text_cut` (NULL = nie bewertet → Regel zur Lesezeit, 0 = bewusst kein Schnitt, >0 = Schnitt). Regel: frühester Marker aus Tabelle `text_cut_markers` in der hinteren Texthälfte (`src/shared/textCut.ts`). Matching und MD/PDF-Export bekommen den bereinigten Text; Formular zeigt Hinweis + „Schnitt anwenden“, Detailansicht den Schnitt. „Unternehmens-Details“ ist bewusst kein Marker (nur Fremdes kappen). Bestandsjobs nicht neu gematcht. Erster Merge-Stand: 116 von 323 Jobs mit Marker.
  - **#82** Zertifikate und Abschlüsse nur aus dem Profil (Score-Qualität, PR 1): Tabelle `qualifications` (Art Zertifikat/Abschluss, Stand vorhanden/in Vorbereitung), Profil-Tab „Zertifikate & Abschlüsse“. Prompt listet sie immer („keine“ bei leerer Liste), Regeln für Alternativen und Öffnungsklauseln; KI meldet `missing_qualifications` mit Pflicht-Kennzeichen und Wortlaut, ohne Einfluss auf den Score-Deckel. Code-Prüfung danach (`qualificationCheck.ts`): Stärken mit nicht vorhandenem Nachweis verwerfen (Hinweis in der Begründung), Öffnungsklausel/Kann-Formulierung nimmt Pflicht zurück, Abgleich nur bei gleicher Art. Chip „Pflicht fehlt“ in Detailansicht und Export. Datensparsamkeit: Name und E-Mail nicht mehr im Prompt. Backup-Wiederherstellung führt jetzt Migrationen aus.
  - **#83** Textschnitt-Folge: Marker mit `line_start` (nur am Zeilenanfang, neuer Marker „Ähnliche “ für „Ähnliche Ingenieur-Jobs“ u. Ä.), Label zeigt die ganze Zeile. Formular speichert nur noch die Entscheidung (NULL = Regel, 0 = kein Schnitt) statt die Position einzufrieren. 11 Bestandsjobs schneiden dadurch früher (u. a. Job 485). Job 509 hat Schnitt aus (0), Löschen entscheidet Thorsten.
  - **#85** Matching messbar (Score-Qualität, PR 2a): `matching_results` speichert `raw_score`, `model_category`, `temperature`, `prompt_hash`, `profile_hash`; `prompt_id` zeigt auf die automatisch registrierte Vorlage `tpl-<Fingerabdruck>` (`promptFingerprint.ts`). Temperatur 0 (`MATCHING_TEMPERATURE`). Kategorie nur noch aus der Regel auf den Endscore (`src/shared/matchCategory.ts`, vorläufig 85/70/55), die des Modells nur zum Vergleich (NULL, wenn das Modell keine gültige nennt). Migration hat den Altbestand nachgetragen (543 Ergebnisse, 179 gedeckelt). `buildProfileBlock` aus `buildMatchingPrompt` herausgelöst (Ausgabe byte-gleich).
  - **#86** Landing Page (GitHub Pages, `docs/`) auf Stand 11/2026 mit Open-Graph-Vorschau (`og-image.jpg` 1200×627). Alle Screenshots aus Mockdaten (Testi Testarossa, Testville): `npx electron-vite build && node scripts/screenshots/capture.cjs` (eigene Temp-DB und eigenes Benutzerverzeichnis, kein API-Key). Texte unterscheiden jetzt „lokal gespeichert“ von „an den KI-Anbieter gesendet“.
- Offenes Issue **#84** „Tägliche Nutzung von der Entwicklung trennen“ (Dev-App läuft aus dem Arbeitsordner, Migrationen greifen sofort): Umsetzung nach Score-Qualität Teil 2.

## Laufender Auftrag: Score-Qualität (Werkstatt, Reihenfolge PR 3 → 1 → 2)

- Messjob: Job 328 — IT-Spezialist DMS (Amadeus Fire), Vergleich Job 508 (dieselbe Anzeige ohne Rauschen). Messung 28.11. vor #81: Job 328 roh 52/52/48/52/52, Job 508 roh 6× 68, Endscore 65/50 schwankt allein durch den Score-Deckel. Abnahme #81: Job 328 roh ≥ 64.
- PR 3 = #81 gemergt. Abnahme verfehlt: Job 328 nach #81 roh 58/58/52/62/62 (Ø 58,4).
- PR 1 = #82 gemergt (29.11.), abgenommen (siehe unten).
- Messung Kontrolljob 510 (Text von 508 + Firmenblock) und Job 508, beide mit dem Prompt aus #82 und leerem Nachweis-Profil: 510 roh 62/58/52/52/52 (Ø 55,2), 508 roh 52/58/52/52/52/62/62/58/52/62/52 (Ø 55,8). Vorher 508 mit altem Prompt 6× 68. Der Firmenblock kostet also nichts; der Prompt aus #82 senkt bei leerem Profil um ~13 Punkte (Ausbildung Fachinformatiker als fehlend, korrekt nicht Pflicht). Auswertung: Werkstatt (FORTSCHRITT.md). Jobs 508/510 archiviert lassen.
- Nachweise seit 29.11. eingetragen (4 Einträge, alle als Zertifikat; die beiden IHK-Prüfungsabschlüsse gehören eher zur Art „Abschluss“, weil die KI Ausbildungen als `degree` meldet).
- Abnahme #82 (Werkstatt): Job 491 bestanden (CTFL als Pflicht-Lücke). Mit eingetragenen Nachweisen Job 508 roh Ø 68,6. Job 328 5× 68: Kopf-Rauschen irrelevant, nur beobachten.
- Folge-PR Textschnitt = #83 gemergt (29.11.).
- **PR 2 in drei Teilen** (Entscheidung Thorsten + Architektur):
  - **2a = #85 gemergt (30.11.)**, messbar machen. Messung 30.11., Profil eingefroren 06:40 MEZ (Gehalt 3.000–4.000 brutto/Monat): Job 508 fünfmal mit Temperatur 0 → roh 5× 68, Endscore 5× 50 (Deckel), Kategorie Modell „good“ → Regel „poor“; Prompt-Hash `7ee1ef4d27838af9` und Profil-Hash `6625e1b21638e2aa` in allen fünf Läufen gleich. Lücken-Listen schwanken weiter im Wortlaut (HTML/CSS mal eine, mal zwei Lücken, 4–6 Einträge). Vergleich am selben Morgen mit altem Code (Temperatur 1): roh 68/72/68/68/68, End 50/50/65/50/50.
  - **2b** (wartet auf Go): Profil-Fehler im Prompt beheben: Remote aus `remote_work_preference` + Prozent statt `remote_preference`; Kategorien aus `category_name` (Priorität über Kategorienamen „Future Skills“/„Soft Skills“, `skill_type` ist leer); `years_experience` statt `years_of_experience`; Gehalt mit Einheit „brutto/Monat“ und Jahreswert; `desired_locations` als Liste statt JSON. Danach messen.
  - **2c**: Score-Deckel Variante B. „Derselbe Skill“ vs. „verwandter Skill“ unterscheiden, Verwandtes sichtbar bewerten; bei Deckel Modell-Score und Obergrenze nebeneinander in der UI; Folge einer fehlenden Pflicht-Qualifikation für Score/Kategorie (Varianten vorlegen). Danach Kategorie-Grenzen 85/70/55 mit den neuen Endscores erneut prüfen (offener Punkt aus #85).
- n8n Level 4 ist gewollt.
- Abschluss: PR-Nummern an die Werkstatt melden (sie hakt FORTSCHRITT.md ab).
- Bekannte Lücke aus #81: Rauschen am **Textanfang** (z. B. ~400 Zeichen XING-Navigation bei Job 328) wird nicht gekappt.

## Merge-Hinweis (wichtig, spart Rätselraten)

Seit 23.11.2026 ist das Ruleset „Coderabbit-Reviews“ für Solo-PRs **ohne Bypass erfüllbar**, bewiesen mit #79 (Rule-Suite `pass`). Pflicht: Checks `test` + `CodeRabbit`, Branch auf dem Stand von `main`, lineare Historie. Die klassische Branch Protection ist gelöscht. Direkte Docs-Pushes auf `main` laufen weiter über den Admin-Bypass („Bypassed rule violations“ ist dort normal); bei offenem PR erst nach dessen Merge pushen, sonst muss er aktualisiert werden.
Ist der Merge-Button gesperrt: mit dem **Admin-Account** angemeldet? (Der Zweitaccount per Google-Login hat keine Admin-Rechte.) CodeRabbit-Ablauf: siehe CLAUDE.md, „Review-Konvention: CodeRabbit“.
Gestapelte PRs: Nach Squash-Merge des Basis-PRs den Folge-Branch mit `git rebase --onto origin/main <alter-Basis-Tip>` umsetzen (Ruleset verlangt lineare Historie).

## Geparkt (bewusst, keine Arbeit ohne Auftrag)

- **#76** Job-Lifecycle & Archivierungskonzept — Diskussion vertagt, kein Code, keine Migration. Job 137 (Hach) wurde bewusst gelöscht, Rätsel geschlossen.
- **#71** Einstellungen → Jobquellen verwalten (Name + Domains).
- **jsdom/Komponententests:** bewusst verneint (Architektur, 11/2026), Revision nur evidenzgetrieben. UI-Logik in reine Funktionen ziehen und dort testen.
- **stellenangebote.de:** Domain-Pattern ist geraten; sobald die echte Mail-Domain bekannt ist, nur den DB-Wert anpassen (keine Codeänderung).

## Thorsten-Zettel (manuell, klein)

1. Gelegentlich: alte DB-Kopien in `data/` prunen; Sprachen-Jahre (Deutsch 40/Englisch 25, geschätzt) prüfen.

## Kleinigkeiten-Liste, zweite Charge (offen)

1. **Gehalts-Einheiten-Mismatch:** Wunschgehalt monatlich (3.000–5.000) vs. Job-Jahresgehälter → verzerrt KI-Analysen. Profil-Feld umstellen oder normalisieren.
2. **Timestamp-Inkonsistenz:** created_at "YYYY-MM-DD HH:MM:SS" (lokal gelesen) vs. posted_date ISO+"Z" (UTC) → vereinheitlichen (Migration nötig, TZ-Verhalten aus PR #63 beachten).
3. **`tsc --noEmit` in CI** + vorbestehende TS-Fehler fixen (JobAdd.tsx:438/441, Contract-/Backup-Tests).
4. **Backup-Disk-Space-Check (Windows) reaktivieren** (diskSpace.ts:58, BackupManager.ts:21/81) — durch Platte-voll-Vorfall vom 19.07. aufgewertet.
5. Klein: `LIMIT 1000.0` Float-Kosmetik; leere Alt-Kategorien (Hard/Digital Skills, Frameworks) prüfen.
6. **Ctrl+F / findInPage** in Listen (Alt-Backlog FEAT-2, offen, mittel).
7. **Default-Kategorie „IT Infrastructure"** (Alt-Backlog FEAT-3, klein).
8. **PreferencesPanel: englische Labels → Deutsch** (alter CodeRabbit-Nitpick).
9. **CI-Status-Badge ins README** (neben License/Electron/React, wenn ohnehin am README gearbeitet wird).
10. **Formular-Alias `source_url` umbenennen** (JobAdd.tsx/jobStore.ts → z. B. `formUrl`): lokaler Feldname für `url`, kollidiert namentlich mit der DB-Spalte `source_url` aus #66 (roher Tracking-Link, andere Semantik).
11. **Taste „n“ bei fokussiertem Filter-Select** (Job-Liste) navigiert zu „Neuer Job“. Vorbestehend, harmlos; beim nächsten JobList-PR mitnehmen.

**Lehre aus #77:** Alles, was UI-Zustand anfasst, ist nie „mini“ — solche Fixes gleich als normalen kleinen Feature-PR einplanen.

## Separates Projekt: nanobot-Pipeline

- **Bug melden/fixen:** Digest-Mail-Extraktion hat im Dez. 2025 Titel↔Link falsch verheiratet (3 Links pro Job-Karte → 17 kaputte Einträge, inzwischen gelöscht). Prüfen, ob die Extraktion aktuell noch fehlerhaft ist.
- Konsumseite für `jobs_processed.csv` (inkl. `source_url`/`message_id` aus #66) prüfen.

## Später / Ideen

- Statistik-Cockpit (braucht vollständige Historie inkl. archivierter Jobs, siehe #76); dort auch Button „An nanobot melden“ als zweiter Aufrufweg des CLI-Tools.
- Falls Schnittstellentool je netzwerkfähig wird: dann Auth-Thema aus der Schublade holen.
- Spec Kit bleibt bewusst dormant.

## Erledigt-Archiv (Kurzform)

Dubletten-Feature + Härtung (#61/#62) inkl. Live-DB-Bereinigung. Skills-Re-Import mit Stable-ID (#60). CSV-Export (#63), Kleinigkeiten Charge 1 (#64), nanobot-Rückkanal (#65) inkl. Inbetriebnahme (Task Scheduler läuft täglich). Dual-URL (#66), Node 20 (#67), Contract-Tests (#68), Wrapper/`npm ci` (#69/#70), Quelle-Dropdown (#73), Truncation-Fix (#74), Job-ID sichtbar (#75), Archived-Ausschluss (#77), Bulk-Status + `outdated` (#79, #78), Ruleset aufgeräumt (11/2026), Kästchen-Tasten (#80), Textschnitt (#81, Merge ohne Bypass), Zertifikate (#82), Textschnitt-Folge (#83), Matching messbar (#85), Landing Page mit Mock-Screenshots (#86). Export-Task: Dublette gelöscht, Nachholen nach verpasstem Start aktiv, Cowork-Tasks gelöscht (11/2026). Export ist ein zustandsloser 90-Tage-Schnappschuss, ein verpasster Tag ist harmlos. Hach-Job 137 bewusst gelöscht.
