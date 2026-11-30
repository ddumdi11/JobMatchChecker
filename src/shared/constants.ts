/**
 * Shared constants for Job Match Checker
 */

export const APP_NAME = 'Job Match Checker';
export const APP_VERSION = '0.1.0';

export const DB_VERSION = '1.0.0';

export const SKILL_LEVELS = {
  MIN: 0,
  MAX: 10
} as const;

export const MATCH_SCORE = {
  MIN: 0,
  MAX: 100,
  EXCELLENT: 90,
  GOOD: 75,
  FAIR: 60,
  POOR: 40
} as const;

export const SKILL_CATEGORIES = [
  'Programming Languages',
  'Frameworks & Libraries',
  'Databases',
  'DevOps & Cloud',
  'Tools & IDEs',
  'Soft Skills',
  'Domain Knowledge'
] as const;

export const GAP_PRIORITY = {
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low'
} as const;

export const IPC_CHANNELS = {
  // Job operations
  JOB_CREATE: 'job:create',
  JOB_UPDATE: 'job:update',
  JOB_DELETE: 'job:delete',
  JOB_GET_ALL: 'job:getAll',
  JOB_GET_BY_ID: 'job:getById',

  // Profile operations
  PROFILE_CREATE: 'profile:create',
  PROFILE_UPDATE: 'profile:update',
  PROFILE_DELETE: 'profile:delete',
  PROFILE_GET: 'profile:get',

  // Skills operations
  SKILLS_GET_ALL: 'skills:getAll',
  SKILLS_UPSERT: 'skills:upsert',
  SKILLS_DELETE: 'skills:delete',

  // Preferences operations
  PREFERENCES_GET: 'preferences:get',
  PREFERENCES_UPDATE: 'preferences:update',

  // Matching operations
  MATCH_RUN: 'match:run',
  MATCH_GET_RESULTS: 'match:getResults',

  // Parser operations
  PARSE_LATEX_CV: 'parse:latexCv',
  PARSE_JOB_TEXT: 'parse:jobText',
  PARSE_PDF: 'parse:pdf',

  // Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',

  // Database
  DB_BACKUP: 'db:backup',
  DB_RESTORE: 'db:restore',
  DB_MIGRATE: 'db:migrate',

  // Testing
  TEST_MIGRATION: 'test-migration',

  // AI Provider operations
  AI_GET_PROVIDER_CONFIG: 'ai:getProviderConfig',
  AI_SET_PROVIDER_CONFIG: 'ai:setProviderConfig',
  AI_GET_MODELS: 'ai:getModels',
  AI_TEST_CONNECTION: 'ai:testConnection'
} as const;

export const AI_PROVIDER_DEFAULTS = {
  defaultProvider: 'anthropic' as const,
  defaultAnthropicModel: 'claude-sonnet-4-5-20250929',
  defaultOpenRouterModel: 'deepseek/deepseek-chat-v3-0324:free',
  openRouterBaseUrl: 'https://openrouter.ai/api/v1',
  openRouterModelsUrl: 'https://openrouter.ai/api/v1/models',
  anthropicTimeout: 30_000,
  openRouterTimeout: 60_000,
  modelCacheTtl: 3_600_000, // 1 hour
} as const;

/**
 * Per-use-case timeouts for AI requests (ms).
 * Matching produces large JSON answers from a big prompt and needs more
 * headroom than the smaller extraction call.
 */
export const TIMEOUT_MATCHING_MS = 120_000;
export const TIMEOUT_EXTRACTION_MS = 30_000;

/**
 * Output-Token-Limit fürs Matching. Mit den Listen-Grenzen im Prompt
 * (MATCHING_LIMITS) liegen Antworten bei ~1.5k Tokens – 8000 ist reichlich
 * Luft. Bewusst nicht höher: Eine Antwort, die das Limit wirklich ausschöpft,
 * käme bei ~50 Tokens/s schon in die Nähe von TIMEOUT_MATCHING_MS (120 s).
 * Vorher 2000 → gap-reiche Jobs (z. B. Job 406) wurden mitten im JSON abgeschnitten.
 */
export const MATCHING_MAX_TOKENS = 8000;

/**
 * Temperatur fürs Matching. 0 = möglichst gleiche Antwort bei gleichem Prompt
 * (Score-Qualität, Teil 2a). Vorher nicht gesetzt → Voreinstellung des Anbieters (1,0).
 * Wird je Ergebnis gespeichert (matching_results.temperature).
 */
export const MATCHING_TEMPERATURE = 0;

export const DEFAULT_MATCHING_PROMPT = `You are an expert career advisor and job matching assistant.

Analyze the following job offer and user profile to determine compatibility.

USER PROFILE:
{profile}

JOB OFFER:
{job}

Provide a detailed analysis in JSON format with the following structure:
{
  "matchScore": <number between 0-100>,
  "gapAnalysis": [
    {
      "category": "<skill category>",
      "missingSkill": "<specific skill name>",
      "requiredLevel": <number 0-10>,
      "currentLevel": <number 0-10>,
      "priority": "<high|medium|low>"
    }
  ],
  "reasoning": "<detailed explanation of the score and gaps>"
}

Be objective and consider:
1. Technical skill alignment (40%)
2. Experience level match (30%)
3. Location/remote preferences (15%)
4. Salary expectations (15%)`;
