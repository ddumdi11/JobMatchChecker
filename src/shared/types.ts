/**
 * Shared type definitions for Job Match Checker
 */

// Constants
export const MAX_SKILLS_PER_PROFILE = 500;

// Skill level range (0-10 scale)
export type SkillLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

// Skill type classification (Future Skills Framework 2030 alignment)
export type SkillType = 'technical' | 'transformative' | 'foundational' | 'digital' | 'community';

// Future Skills categories based on Stifterverband Future Skills Framework 2030
export type FutureSkillCategory =
  | 'grundlegend'        // Foundational (critical thinking, communication, cooperation, etc.)
  | 'transformativ'      // Transformative (innovation, sustainability competencies)
  | 'gemeinschaft'       // Community-oriented (dialogue, democracy, participation, diversity)
  | 'digital'            // Digital (AI literacy, data literacy, media competence)
  | 'technologisch'      // Technological (AI expertise, cybersecurity, specialized tech)
  | 'traditional';       // Traditional technical/domain skills (pre-Framework)

// Assessment method for skill validation
export type AssessmentMethod = 'self' | 'verified' | 'tested' | 'certified';

// Confidence from Multi-LLM analysis (Skills Hub)
export type SkillConfidence = 'very_likely' | 'possible';

// Market relevance of the skill
export type MarketRelevance = 'high' | 'medium' | 'low';

// Remote work preference types
export type RemoteWorkPreference = 'remote_only' | 'hybrid' | 'on_site' | 'flexible';

export interface UserProfile {
  id: number;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  location?: string;
  hardSkills: HardSkill[];
  preferences: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
}

export interface HardSkill {
  id: number;
  name: string;
  category: string;
  level: SkillLevel; // 0-10 scale
  yearsOfExperience?: number;

  // Future Skills Framework 2030 extensions
  skillType?: SkillType;                    // Classification: technical/transformative/foundational/digital/community
  futureSkillCategory?: FutureSkillCategory; // Specific Future Skills 2030 category
  assessmentMethod?: AssessmentMethod;       // How the skill level was determined
  certifications?: string;                   // JSON array or comma-separated certifications
  lastAssessed?: Date;                       // When the skill was last evaluated
  notes?: string;                            // Additional context, learning goals, etc.

  // Skills Hub Multi-LLM analysis fields
  confidence?: SkillConfidence;             // How certain the LLM analysis is (very_likely, possible)
  marketRelevance?: MarketRelevance;        // Job market relevance (high, medium, low)
}

export interface UserPreferences {
  minSalary?: number;
  maxSalary?: number;
  preferredLocations: string[];
  willingToRelocate: boolean;

  // Remote work preferences (new fields from migration 20251002000001)
  remoteWorkPreference?: RemoteWorkPreference;
  remoteWorkUpdatedAt?: Date;
  preferredRemotePercentage?: number; // 0-100
  acceptableRemoteMin?: number; // 0-100
  acceptableRemoteMax?: number; // 0-100

  // Job type preferences
  jobTypes?: {
    fullTime: boolean;
    partTime: boolean;
    contract: boolean;
  };
}

// Validation helper type for remote work range
export interface RemoteWorkRange {
  min: number; // 0-100
  preferred: number; // 0-100
  max: number; // 0-100
}

/**
 * Validates that a remote-work percentage range is well-formed.
 *
 * @param range - Partial object that may contain `min`, `preferred`, and `max` percentage values
 * @returns `true` if `min`, `preferred`, and `max` are present, each is between 0 and 100 inclusive, and `min <= preferred <= max`; `false` otherwise. When `true`, narrows `range` to `RemoteWorkRange`.
 */
export function isValidRemoteWorkRange(range: Partial<RemoteWorkRange>): range is RemoteWorkRange {
  if (range.min === undefined || range.preferred === undefined || range.max === undefined) {
    return false;
  }
  // Reject non-finite numbers (NaN, Infinity, -Infinity)
  if (!Number.isFinite(range.min) || !Number.isFinite(range.preferred) || !Number.isFinite(range.max)) {
    return false;
  }
  // Check bounds: 0 <= all values <= 100
  if (range.min < 0 || range.min > 100) return false;
  if (range.preferred < 0 || range.preferred > 100) return false;
  if (range.max < 0 || range.max > 100) return false;
  // Check constraint: min <= preferred <= max
  return range.min <= range.preferred && range.preferred <= range.max;
}

// Job Management Types (Feature 005)

/** Kategorie eines Matching-Ergebnisses; Regel auf den Endscore: src/shared/matchCategory.ts */
export type MatchCategory = 'perfect' | 'good' | 'needs_work' | 'poor';

// Werte, Labels und Farben: src/shared/jobStatus.ts
export type JobStatus = 'new' | 'interesting' | 'applied' | 'rejected' | 'outdated' | 'archived';

export interface JobStatusDefinition {
  value: JobStatus;
  /** UI-Label (Detailansicht, Bulk-Status-Dialog) */
  label: string;
  /** Deutsches Label (Listenfilter, Exporte) */
  labelDe: string;
  /** MUI-Chip-Farbe */
  color: 'default' | 'error' | 'info' | 'success' | 'warning';
}

/** Eintrag der Markerliste (Tabelle text_cut_markers) */
export interface TextCutMarker {
  marker: string;
  /** true = zählt nur am Zeilenanfang ("Ähnliche " → "Ähnliche Ingenieur-Jobs") */
  lineStart: boolean;
}

/** Welcher Textschnitt gilt (src/shared/textCut.ts) */
export interface TextCutResolution {
  position: number | null;
  /** Anzeige: Marker bzw. bei Zeilenanfang-Markern die gefundene Zeile */
  marker: string | null;
  // stored = gespeichert, rule = nach Markerliste, disabled = bewusst kein Schnitt, none = kein Marker
  source: 'stored' | 'rule' | 'disabled' | 'none';
}

// ============================================================================
// Zertifikate und formale Abschlüsse (Profil) – einzige Quelle für Nachweise
// im Matching; nie aus Skills ableiten.
// ============================================================================

export type QualificationKind = 'certificate' | 'degree';
/** present = vorhanden, in_progress = in Vorbereitung (zählt als nicht vorhanden) */
export type QualificationStatus = 'present' | 'in_progress';

export interface Qualification {
  id: number;
  kind: QualificationKind;
  name: string;
  status: QualificationStatus;
}

export interface QualificationInput {
  kind: QualificationKind;
  name: string;
  status: QualificationStatus;
}

/** Von der Stelle gefordertes Zertifikat/Abschluss, das im Profil nicht vorhanden ist */
export interface MissingQualification {
  name: string;
  kind: QualificationKind;
  /** Pflicht laut Anzeige (keine Alternative, keine Öffnungsklausel) */
  mandatory: boolean;
  /** Im Profil als "in Vorbereitung" eingetragen (vom Code gesetzt, nicht von der KI) */
  inPreparation: boolean;
  /** Wortlaut der Anforderung aus der Anzeige (für die Prüfung auf Öffnungsklauseln und zur Anzeige) */
  requirement?: string;
}

/** Ergebnis der Bulk-Status-Änderung */
export interface BulkStatusUpdateResult {
  updated: number;
  /** hatten den Ziel-Status bereits */
  unchanged: number;
  notFound: number;
}

export type ImportMethod = 'manual' | 'ai_paste' | 'bulk' | 'copy_paste';

export interface JobOffer {
  id: number;
  sourceId: number;
  sourceName?: string;        // Joined from job_sources (read-only)
  title: string;
  company: string;
  url?: string | null;
  // Roher Original-Tracking-Link aus jobs_with_links.csv (Spalte "Link"),
  // NIEMALS durch cleanJobUrl — dient dem nanobot-Rückkanal als Match-Key.
  // ⚠️ Nicht verwechseln mit dem Formular-Alias `source_url` in JobAdd/jobStore:
  // der ist nur ein lokaler Feldname für `url` (siehe dort). Dieses Feld hier
  // (camelCase `sourceUrl`) ist eine EIGENE Spalte mit anderer Semantik.
  sourceUrl?: string | null;
  // Mail-Message-ID aus jobs_with_links.csv (Rückkanal-Zuordnung).
  messageId?: string | null;
  postedDate: Date;
  deadline?: Date | null;
  location?: string | null;
  remoteOption?: string | null;
  salaryRange?: string | null;
  contractType?: string | null;
  fullText?: string | null;
  // Schnittposition im fullText (src/shared/textCut.ts): null = Regel, 0 = bewusst kein Schnitt
  fullTextCut?: number | null;
  rawImportData?: string | null;
  importMethod?: ImportMethod | null;
  notes?: string | null;
  status: JobStatus;
  matchScore?: number | null;
  createdAt: Date;
  updatedAt: Date;
}

// Input type for creating/updating jobs (omits system-generated fields)
export type JobOfferInput = Omit<JobOffer, 'id' | 'createdAt' | 'updatedAt' | 'sourceName'>;

// Partial input for updates (all fields optional except id)
export type JobOfferUpdate = Partial<JobOfferInput> & { id: number };

export interface JobSource {
  id: number;
  name: string;
  url?: string;
  apiConfig?: string;
  createdAt: Date;
}

// Auswahl-Option für das Quelle-Dropdown (inkl. Domains für die Autoerkennung)
export interface JobSourceOption {
  id: number;
  name: string;
  domainPatterns: string | null; // job_sources.domain_patterns (kommagetrennt)
}

// AI Extraction types
export interface AIExtractionResult {
  success: boolean;
  fields: Partial<JobOffer>;
  confidence: 'high' | 'medium' | 'low';
  missingRequired: string[];
  warnings?: string[];
  error?: string;
}

// Filter types
/**
 * Dreifach-Auswahl für den Match-Score-Filter (client-seitig in JobList
 * angewandt): alle Jobs, nur mit Score, oder nur ohne Score.
 */
export type ScoreFilter = 'all' | 'with' | 'without';

/** Client-seitiger "Älter als N Tage"-Filter der Job-Liste */
export interface AgeFilter {
  days: number;
  basis: 'postedDate' | 'createdAt';
}

/** Auswahl der Job-Liste, aufgeteilt nach Sichtbarkeit unter den aktuellen Filtern */
export interface VisibleSelection {
  visibleIds: number[];
  hiddenCount: number;
}

export interface JobFilters {
  status?: JobStatus | null;
  sourceId?: number | null;
  postedDateFrom?: Date | null;
  postedDateTo?: Date | null;
  matchScoreMin?: number | null;
  matchScoreMax?: number | null;
  scoreFilter?: ScoreFilter;
}

// Sort types
export interface JobSortConfig {
  sortBy: 'postedDate' | 'company' | 'status' | 'matchScore' | 'title' | 'id';
  sortOrder: 'asc' | 'desc';
}

// Bulk-/Auswahl-Matching: Ergebnis mit Job-Bezug (ID + Titel)
export interface BulkMatchedJob {
  id: number;
  title: string;
  matchScore: number;
}

export interface BulkFailedJob {
  id: number;
  title: string;
  error: string;
}

export interface BulkMatchResult {
  matched: number;
  failed: number;
  skipped: number;
  /** Fehlertexte im Format "#ID · Titel: Meldung" (Kompatibilität) */
  errors: string[];
  matchedJobs: BulkMatchedJob[];
  failedJobs: BulkFailedJob[];
}

/** DB-weite Zähler für die Bulk-Matching-Buttons (renderer/utils/bulkMatchButtons.ts) */
export interface BulkMatchCounts {
  /** Matchbare Jobs ohne Score ("Neue matchen") */
  unmatchedCount: number;
  /** Alle matchbaren Jobs ("Alle neu matchen") */
  rematchableCount: number;
  /** Zähler konnten nicht geladen werden – unbekannt, NICHT 0 */
  countsUnavailable?: boolean;
}

/** Abgeleiteter Zustand der Bulk-Matching-Buttons */
export interface BulkMatchButtonsState {
  matchNew: { disabled: boolean; label: string };
  rematchAll: { disabled: boolean };
}

/** Job-Kandidat für Bulk-/Auswahl-Matching (main/services/matchingSelection.ts) */
export interface MatchCandidate {
  id: number;
  title: string;
}

// Pagination types
export interface PaginationParams {
  page: number;      // 1-based
  limit: number;     // Items per page
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedJobsResponse {
  jobs: JobOffer[];
  pagination: PaginationMeta;
}

export interface MatchingResult {
  id: number;
  jobId: number;
  profileId: number;
  matchScore: number; // 0-100
  gapAnalysis: Gap[];
  reasoning: string;
  promptVersion: string;
  createdAt: Date;
}

export interface Gap {
  category: string;
  missingSkill: string;
  requiredLevel: number;
  currentLevel: number;
  priority: 'high' | 'medium' | 'low';
}

export interface MatchingPrompt {
  id: number;
  version: string;
  promptText: string;
  isActive: boolean;
  createdAt: Date;
}

export interface AppSettings {
  key: string;
  value: string;
  updatedAt: Date;
}

// Merge Feature types (Issue #28)
export type MergeFieldSource = 'db' | 'csv';

export interface MergeFieldComparison {
  field: keyof JobOffer;
  dbValue: any;
  csvValue: any;
  selectedSource: MergeFieldSource;
  isDifferent: boolean;
}

export interface MergePreview {
  existingJob: JobOffer;
  newData: Partial<JobOffer>;
  fields: MergeFieldComparison[];
}

// Duplicate detection & cleanup types (feat/job-duplicate-handling)

/** Ein konkreter Dublettentreffer gegen den Bestand. */
export interface JobDuplicateMatch {
  job: JobOffer;
  reason: string; // menschenlesbarer Grund (z. B. "Identische URL")
}

/** Ergebnis der Bestandsprüfung beim Hinzufügen eines Jobs. */
export interface JobDuplicateCheckResult {
  safe: JobDuplicateMatch | null;   // SICHER: identischer URL-Key UND gleicher normalisierter Titel
  conflicting: JobDuplicateMatch[]; // WIDERSPRÜCHLICH: identischer URL-Key, aber abweichender Titel (evtl. fehlerhafte Importdaten)
  possible: JobDuplicateMatch[];    // MÖGLICH: Titel + Firma gleich, URL-Key abweichend
}

/** Eingabe für die Bestandsprüfung. */
export interface JobDuplicateCandidate {
  title?: string | null;
  company?: string | null;
  url?: string | null;
  urls?: string[] | null;          // zusätzliche URLs aus Rohtext (Pre-AI-Scan)
  excludeJobId?: number | null;    // beim Bearbeiten sich selbst ausschließen
}

export type DuplicateGroupKind = 'safe' | 'conflicting' | 'possible';

/** Ein Job innerhalb einer Dublettengruppe des Bereinigungs-Scans. */
export interface DuplicateGroupJob {
  job: JobOffer;
  isNewest: boolean;      // neuester nach created_at → bleibt erhalten
  suggestDelete: boolean; // Vorauswahl zum Löschen (nur sichere Gruppen)
}

/** Eine Gruppe zusammengehöriger (mutmaßlicher) Dubletten. */
export interface DuplicateGroup {
  kind: DuplicateGroupKind;
  key: string;    // URL-Key (safe) bzw. normTitle||normCompany (possible)
  reason: string;
  jobs: DuplicateGroupJob[]; // sortiert, neuester zuerst
}

/** Gesamtergebnis des Bereinigungs-Scans. */
export interface DuplicateScanResult {
  groups: DuplicateGroup[];
  safeGroupCount: number;
  conflictingGroupCount: number;
  possibleGroupCount: number;
}

// CSV-Export types (feat/jobs-csv-export)
/**
 * Spaltenprofil für den Job-CSV-Export: bestimmt Spaltenauswahl UND
 * Serialisierung. "standard" = deutsche Labels für den Nutzer, "nanobot"
 * (später) = Rohwerte für jobs_processed.csv (Rückkanal zur Pipeline).
 */
export type CsvColumnProfile = 'standard' | 'nanobot';

// Skills Import types
export interface SkillImportResult {
  success: boolean;
  imported: number;
  updated: number;
  skipped: number;
  errors: Array<{ row: number; skill: string; error: string }>;
}

// A single parsed skill row from a CSV/JSON import.
export interface SkillImportRow {
  id?: number | string; // Stable skill id (from export). Used for duplicate-free re-import.
  name: string;
  category: string;
  level?: number | string; // Numeric or string like "5" or "Beginner/Intermediate/Advanced/Expert"
  yearsOfExperience?: number | string;
  skillType?: SkillType;
  futureSkillCategory?: FutureSkillCategory;
  assessmentMethod?: AssessmentMethod;
  certifications?: string | string[]; // Comma-separated string or array
  notes?: string;
  // Skills Hub Multi-LLM analysis fields
  confidence?: SkillConfidence;
  marketRelevance?: MarketRelevance;
}

// Conflict information for a skill that already exists (name+category match with differences).
export interface SkillConflict {
  existingSkill: HardSkill;
  newSkill: SkillImportRow;
  categoryId: number;
}

// Result of conflict detection before importing.
export interface ConflictDetectionResult {
  newSkills: SkillImportRow[];   // Skills that don't exist yet
  conflicts: SkillConflict[];    // Existing skills with different data (name+category matches)
  identical: number;             // Count of skills identical to existing ones
  autoUpdates: SkillImportRow[]; // Skills matched by stable id → applied automatically (update-or-skip)
}

// AI Provider types (OpenRouter Integration)
export type AIProvider = 'anthropic' | 'openrouter';

export interface AIProviderConfig {
  provider: AIProvider;
  model: string;
  hasAnthropicKey: boolean;
  hasOpenRouterKey: boolean;
}

export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIResponse {
  content: string;
  model: string;
  provider: AIProvider;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
  /** true, wenn der Provider die Antwort wegen des Token-Limits abgebrochen hat. */
  truncated?: boolean;
}

export interface OpenRouterModel {
  id: string;
  name: string;
  contextLength: number;
  pricing: {
    prompt: string;
    completion: string;
  };
  isFree: boolean;
}
