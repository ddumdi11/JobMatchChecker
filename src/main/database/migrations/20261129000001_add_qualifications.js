/**
 * Zertifikate und formale Abschlüsse im Profil (Werkstatt-Auftrag Score-Qualität, PR 1).
 *
 * Anlass: Job 491 — Senior Softwaretester:in (BMS Consulting). Das Matching hat
 * "ISTQB CTFL vorhanden" aus Test-Skills abgeleitet. Nachweise kommen künftig
 * nur aus dieser Tabelle; skills.certifications bleibt ungenutzt.
 *
 *   kind:   'certificate' | 'degree'
 *   status: 'present' (vorhanden) | 'in_progress' (in Vorbereitung, zählt als nicht vorhanden)
 */

exports.up = function(knex) {
  return knex.schema.createTable('qualifications', (table) => {
    table.increments('id').primary();
    table.integer('user_profile_id')
      .notNullable()
      .defaultTo(1)
      .references('id')
      .inTable('user_profile')
      .onDelete('CASCADE');
    table.text('kind').notNullable().checkIn(['certificate', 'degree']);
    table.text('name').notNullable();
    table.text('status').notNullable().defaultTo('present').checkIn(['present', 'in_progress']);
    table.datetime('created_at').notNullable().defaultTo(knex.fn.now());
    table.datetime('updated_at').notNullable().defaultTo(knex.fn.now());
  });
};

exports.down = function(knex) {
  return knex.schema.dropTableIfExists('qualifications');
};
