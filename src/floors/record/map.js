import { DB, TABLE_NAMES } from './tables.js';

// The record as the figure in the header draws it: a dot for each row. `roles`
// and `impact` come first because the only reference in the schema runs
// between them: the roles stand in a line, and the results of each stand under
// it in columns MAP_DEPTH deep.
export const MAP_TABLES = ['roles', 'impact', ...TABLE_NAMES.filter((name) => name !== 'roles' && name !== 'impact')];
export const MAP_DEPTH = 4;

// The figure's measures when it has room for the table names, in rem: the
// distance from one dot down to the next, the gap under the roles that the
// hairlines cross, and the gap from one table's name to the next.
export const MAP_STEP = 0.375;
export const MAP_FAN = 0.75;
const MAP_LEAD = 0.6875;

// Where each table's name sits, in rem from the middle of the figure: `roles`
// on its line, `impact` beside the middle of its columns, the rest on lines
// below. The page sets the names at these heights and the scene the dots.
const UNDER = MAP_FAN + (MAP_DEPTH - 1) * MAP_STEP;
const DROPS = MAP_TABLES.map((table, line) => {
  if (line === 0) return 0;
  if (line === 1) return MAP_FAN + ((MAP_DEPTH - 1) * MAP_STEP) / 2;
  return UNDER + 0.75 + (line - 2) * MAP_LEAD;
});
export const MAP_LINES = DROPS.map((drop) => drop - DROPS[DROPS.length - 1] / 2);

// Every row of every table in one list, in that order.
export const MAP_ROWS = MAP_TABLES.flatMap((table, line) => DB.tables[table].rows.map((row) => ({ table, line, row })));

const PLACE = new Map(MAP_ROWS.map((entry, index) => [entry.row, index]));

// The figure in words, for a reader who cannot see it.
export const MAP_LABEL = `The record drawn as dots, one for each of its ${MAP_ROWS.length} rows: ${MAP_TABLES.map(
  (table) => `${table} ${DB.tables[table].rows.length}`,
).join(', ')}. The rows of impact stand in columns under the role each points at, joined to it by hairlines. The rows the last answer came from are lit.`;

// That reference: impact.role points at roles.id. Each link is [the impact row,
// the role it points at], as places in MAP_ROWS.
export const MAP_LINKS = DB.tables.impact.rows
  .map((row) => [PLACE.get(row), PLACE.get(DB.tables.roles.rows.find((role) => role.id === row.role))])
  .filter((link) => link[0] !== undefined && link[1] !== undefined);

// Which rows the last answer came from, and which tables the query read. A row
// counts once however many times a join or a total used it.
export function readAnswer(outcome) {
  if (!outcome.ok) return { ran: false, rows: [], tables: [] };
  const rows = new Set();
  for (const origin of outcome.result.origins) {
    for (const source of origin) {
      const place = PLACE.get(source.row);
      if (place !== undefined) rows.add(place);
    }
  }
  return { ran: true, rows: [...rows], tables: outcome.result.tables };
}
