/**
 * Matching messbar machen (Score-Qualität, Teil 2a).
 *
 * matching_results:
 *   raw_score       – Score des Modells vor dem Deckel (match_score = Endscore)
 *   model_category  – Kategorie laut Modell, nur zum Vergleich; match_category
 *                     kommt jetzt aus einer Regel auf den Endscore
 *   temperature     – gesendete Temperatur (NULL = nicht gesetzt, Anbieter-Voreinstellung)
 *   prompt_hash     – Fingerabdruck des kompletten gesendeten Prompts
 *   profile_hash    – Fingerabdruck des Profilteils
 *
 * Altbestand: raw_score aus dem Begründungs-Zusatz "[Score angepasst von X% …]",
 * sonst gleich match_score. model_category nur, wo der Deckel nicht griff (dort
 * stammt match_category noch vom Modell). Hashes und Temperatur bleiben NULL.
 */

// Zahlen so, wie der Erzeuger sie schreibt – auch mit Nachkommastellen ("68.5%")
const ADJUSTED = /\[Score angepasst von (\d+(?:\.\d+)?)% auf \d+(?:\.\d+)?%/;

exports.up = async function (knex) {
  await knex.schema.table('matching_results', (table) => {
    table.integer('raw_score').nullable();
    table.text('model_category').nullable();
    table.float('temperature').nullable();
    table.text('prompt_hash').nullable();
    table.text('profile_hash').nullable();
  });

  const rows = await knex('matching_results').select('id', 'match_score', 'match_category', 'ai_reasoning');
  for (const row of rows) {
    const m = ADJUSTED.exec(row.ai_reasoning || '');
    await knex('matching_results').where({ id: row.id }).update({
      raw_score: m ? Number(m[1]) : row.match_score,
      model_category: m ? null : row.match_category
    });
  }
};

exports.down = async function (knex) {
  await knex.schema.table('matching_results', (table) => {
    table.dropColumn('raw_score');
    table.dropColumn('model_category');
    table.dropColumn('temperature');
    table.dropColumn('prompt_hash');
    table.dropColumn('profile_hash');
  });
};
