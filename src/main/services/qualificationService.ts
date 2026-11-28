/**
 * Zertifikate und formale Abschlüsse im Profil (Tabelle qualifications).
 * Einzige Quelle für Nachweise im Matching – nie aus Skills ableiten.
 */

import { getDatabase } from '../database/db';
import type {
  Qualification,
  QualificationInput,
  QualificationKind,
  QualificationStatus
} from '../../shared/types';

const KINDS: readonly QualificationKind[] = ['certificate', 'degree'];
const STATUSES: readonly QualificationStatus[] = ['present', 'in_progress'];
const MAX_NAME_LENGTH = 200;

function rowToQualification(row: any): Qualification {
  return { id: row.id, kind: row.kind, name: row.name, status: row.status };
}

function validate(input: QualificationInput): QualificationInput {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  if (!name) {
    throw new Error('Bitte einen Namen angeben.');
  }
  if (name.length > MAX_NAME_LENGTH) {
    throw new Error(`Der Name darf höchstens ${MAX_NAME_LENGTH} Zeichen lang sein.`);
  }
  if (!KINDS.includes(input.kind)) {
    throw new Error('Ungültige Art (erlaubt: Zertifikat, Abschluss).');
  }
  if (!STATUSES.includes(input.status)) {
    throw new Error('Ungültiger Stand (erlaubt: vorhanden, in Vorbereitung).');
  }
  return { kind: input.kind, name, status: input.status };
}

function assertProfileExists(): void {
  const profile = getDatabase().prepare('SELECT id FROM user_profile WHERE id = 1').get();
  if (!profile) {
    throw new Error('Kein Profil gefunden. Bitte zuerst die persönlichen Daten speichern.');
  }
}

function assertNoDuplicate(data: QualificationInput, exceptId?: number): void {
  const existing = getDatabase()
    .prepare('SELECT id FROM qualifications WHERE kind = ? AND lower(name) = lower(?) AND id != ?')
    .get(data.kind, data.name, exceptId ?? -1);
  if (existing) {
    throw new Error(`„${data.name}“ ist bereits eingetragen.`);
  }
}

/** Alle Einträge: erst Zertifikate, dann Abschlüsse, jeweils alphabetisch */
export function getQualifications(): Qualification[] {
  const rows = getDatabase()
    .prepare(`
      SELECT id, kind, name, status FROM qualifications
      ORDER BY CASE kind WHEN 'certificate' THEN 0 ELSE 1 END, name COLLATE NOCASE
    `)
    .all();
  return rows.map(rowToQualification);
}

export function createQualification(input: QualificationInput): Qualification {
  const data = validate(input);
  assertProfileExists();
  assertNoDuplicate(data);
  const result = getDatabase()
    .prepare('INSERT INTO qualifications (user_profile_id, kind, name, status) VALUES (1, ?, ?, ?)')
    .run(data.kind, data.name, data.status);
  return { id: Number(result.lastInsertRowid), ...data };
}

export function updateQualification(id: number, input: QualificationInput): Qualification {
  const data = validate(input);
  const db = getDatabase();
  if (!db.prepare('SELECT id FROM qualifications WHERE id = ?').get(id)) {
    throw new Error('Eintrag nicht gefunden.');
  }
  assertNoDuplicate(data, id);
  db.prepare(`
    UPDATE qualifications SET kind = ?, name = ?, status = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(data.kind, data.name, data.status, id);
  return { id, ...data };
}

/** Entfernen – die UI fragt vorher nach (Entscheidung PR 1) */
export function deleteQualification(id: number): void {
  const result = getDatabase().prepare('DELETE FROM qualifications WHERE id = ?').run(id);
  if (result.changes === 0) {
    throw new Error('Eintrag nicht gefunden.');
  }
}
