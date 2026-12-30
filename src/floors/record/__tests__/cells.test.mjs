import test from 'node:test';
import assert from 'node:assert/strict';
import { MOST_SHOWN, count, firstRows, formatNumber } from '../cells.js';
import { run } from '../sql.js';
import { DB } from '../tables.js';

// How the results grid writes a number and how much of a long answer it
// draws. The grid itself is a page; what it decides is here.

const impact = DB.tables.impact.rows;

// Every number of one column of an answer, as the grid would write it.
const written = (sql, name) => {
  const result = run(sql, DB);
  const at = result.columns.findIndex((column) => column.name === name);
  assert.ok(at >= 0, `${sql} has no column ${name}`);
  return result.rows.map((row) => row[at]).filter((value) => typeof value === 'number').map((value) => formatNumber(value, result.columns[at]));
};

test('a year is written without a comma, and a count keeps its own', () => {
  const years = impact.filter((row) => row.year !== null).map((row) => String(row.year));
  assert.ok(years.length > 0, 'no row of impact has a year');
  // The whole table, which is what one press on "impact" in the schema asks for.
  assert.deepEqual(written('SELECT * FROM impact', 'year'), years);
  assert.ok(years.every((year) => /^\d{4}$/.test(year)), years.join(' '));
  // Renamed, joined, or worked out from the year, it is still a year.
  assert.deepEqual(written('SELECT year AS y FROM impact', 'y'), years);
  assert.deepEqual(written('SELECT i.year FROM impact i JOIN roles r ON i.role = r.id ORDER BY i.id', 'year'), years);
  assert.deepEqual(written('SELECT MAX(year) AS latest FROM impact', 'latest'), [String(Math.max(...years.map(Number)))]);
  assert.deepEqual(written("SELECT start + 0 AS began FROM roles WHERE id = 'zubie'", 'began'), ['2025']);

  // Counts of the same size keep the comma.
  const after = written('SELECT after FROM impact', 'after');
  assert.ok(after.includes('2,300') && after.includes('2,000') && after.includes('14,000'), after.join(' '));
  assert.deepEqual(written('SELECT after FROM impact WHERE after = 2000', 'after'), ['2,000']);
  // A count that the query happens to call a year is still a count.
  assert.deepEqual(written('SELECT after AS year FROM impact WHERE after = 2300', 'year'), ['2,300']);
  // Years added up are not a year.
  assert.deepEqual(written('SELECT SUM(year) AS total FROM impact', 'total'), [(years.reduce((sum, year) => sum + Number(year), 0)).toLocaleString('en-US')]);
  // `years` counts years: it is not a date.
  assert.equal(formatNumber(2500, { name: 'years', type: 'number' }), '2,500');
});

test('numbers are otherwise written as before', () => {
  assert.equal(formatNumber(8, { name: 'years' }), '8');
  assert.equal(formatNumber(500000, { name: 'after', column: 'after' }), '500,000');
  assert.equal(formatNumber(3.217391304347826, { name: 'AVG(years)', column: 'years' }), '3.2174');
  assert.equal(formatNumber(2024.5, { name: 'AVG(year)', column: 'year' }), '2,024.5');
  assert.equal(formatNumber(12026, { name: 'year', column: 'year' }), '12,026');
  assert.equal(formatNumber(2026, undefined), '2,026');
  assert.equal(formatNumber(2026, { name: 'year' }), '2026');
  assert.equal(formatNumber(2026, { name: 'MAX(year)' }), '2026');
});

test('a long answer is drawn as far as its first rows, and the rest is counted', () => {
  const short = run('SELECT * FROM impact', DB).rows;
  assert.ok(short.length <= MOST_SHOWN, 'the largest table no longer fits the grid whole');
  assert.deepEqual(firstRows(short), { rows: short, left: 0 });

  // Every pair of results: the answer that used to stop the page being drawn.
  const long = run('SELECT a.id, b.id FROM impact a JOIN impact b ON 1=1', DB).rows;
  assert.equal(long.length, impact.length ** 2);
  const page = firstRows(long);
  assert.equal(page.rows.length, MOST_SHOWN);
  assert.equal(page.left, long.length - MOST_SHOWN);
  assert.deepEqual(page.rows[0], long[0]);
  assert.deepEqual(page.rows[MOST_SHOWN - 1], long[MOST_SHOWN - 1]);
  // The answer itself is not cut: the count beside Run and Copy CSV read it whole.
  assert.equal(long.length, impact.length ** 2);

  assert.deepEqual(firstRows([1, 2, 3], 3), { rows: [1, 2, 3], left: 0 });
  assert.deepEqual(firstRows([1, 2, 3, 4], 3), { rows: [1, 2, 3], left: 1 });
  assert.equal(count(10201), '10,201');
});
