/**
 * Textschnitt: Marker am Zeilenanfang (Folge-PR zu #81).
 *
 * text_cut_markers.line_start – true = Marker zählt nur am Anfang einer Zeile.
 * Neuer Marker "Ähnliche " (Zeilenanfang) deckt alle Varianten der Portale ab:
 * "Ähnliche Jobs", "Ähnliche IT-Jobs", "Ähnliche Ingenieur-Jobs" (Jobs 485/509),
 * "Ähnliche Stellen suchen:". Wie bisher nur in der hinteren Texthälfte.
 */

const LINE_START_MARKER = 'Ähnliche ';

exports.up = async function (knex) {
  await knex.schema.table('text_cut_markers', (table) => {
    table.boolean('line_start').notNullable().defaultTo(false);
  });

  const { maxOrder } = await knex('text_cut_markers').max('sort_order as maxOrder').first();
  await knex('text_cut_markers').insert({
    marker: LINE_START_MARKER,
    line_start: true,
    sort_order: (maxOrder || 0) + 1
  });
};

exports.down = async function (knex) {
  await knex('text_cut_markers').where({ marker: LINE_START_MARKER }).del();
  await knex.schema.table('text_cut_markers', (table) => {
    table.dropColumn('line_start');
  });
};
