import { SqlError, locate, run } from './sql.js';
import { DB } from './tables.js';

let serial = 0;

// Runs one query against the record and always comes back with something the
// console can show: rows and a time, or a message that says what went wrong
// and where. Nothing a visitor types can crash the floor.
export function execute(text) {
  const started = performance.now();
  serial += 1;
  try {
    const result = run(text, DB);
    return { ok: true, serial, text, result, ms: performance.now() - started };
  } catch (error) {
    const ms = performance.now() - started;
    if (error instanceof SqlError) {
      return {
        ok: false,
        serial,
        text,
        ms,
        error: {
          kind: error.kind,
          message: error.message,
          hint: error.hint,
          where: error.pos === null ? null : locate(text, error.pos),
        },
      };
    }
    return {
      ok: false,
      serial,
      text,
      ms,
      error: {
        kind: 'error',
        message: 'The console tripped over that query. That is a fault in the console, not in your SQL.',
        hint: 'A simpler form of the same question will usually get through.',
        where: null,
      },
    };
  }
}

// Result rows as objects keyed by column name, for the saved views.
export function records(result) {
  return result.rows.map((row) => Object.fromEntries(result.columns.map((column, index) => [column.name, row[index]])));
}

const csvCell = (value) => {
  if (value === null) return '';
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function toCsv(result) {
  const lines = [result.columns.map((column) => csvCell(column.name)).join(',')];
  for (const row of result.rows) lines.push(row.map(csvCell).join(','));
  return lines.join('\n');
}

export function elapsed(ms) {
  if (ms < 0.05) return 'under 0.1 ms';
  if (ms < 10) return `${ms.toFixed(1)} ms`;
  return `${Math.round(ms)} ms`;
}
