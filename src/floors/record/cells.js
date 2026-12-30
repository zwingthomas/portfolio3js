// How the results grid shows what the engine hands it: how a number is
// written, and how many rows of an answer are drawn. Plain functions with no
// page in them, so they can be tested as they are.

const NUMBER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });

// The columns that hold dates. `years` is a count, and is not one of them.
const DATED = /\b(year|start|end)\b/i;

// Thousands take a comma, as in 14,000 cycles. A year does not: 2026, never
// 2,026. A number is read as a year when it is a whole number of four digits
// in a column that holds dates. The engine says which table column an output
// was read or worked out from (`column.column`), so `year AS y` and MAX(year)
// are still years and `after AS year` is still a count; where it cannot say,
// the column's own name decides.
export function isYear(value, column) {
  const dated = Boolean(column) && DATED.test(column.column ?? column.name ?? '');
  return dated && Number.isInteger(value) && value >= 1000 && value <= 2999;
}

export function formatNumber(value, column) {
  if (isYear(value, column)) return String(value);
  return NUMBER.format(value);
}

// The grid draws this many rows of an answer and says how many it left out.
// A join can return tens of thousands, and a table that long stops the page
// while it is laid out. Every row is still in the answer: the count beside
// Run is the true one, and Copy CSV takes them all.
export const MOST_SHOWN = 300;

export function firstRows(rows, most = MOST_SHOWN) {
  if (rows.length <= most) return { rows, left: 0 };
  return { rows: rows.slice(0, most), left: rows.length - most };
}

export const count = (number) => number.toLocaleString('en-US');
