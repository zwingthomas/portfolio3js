import test from 'node:test';
import assert from 'node:assert/strict';
import { execute, records, toCsv, elapsed } from '../execute.js';
import { CHALLENGES, SAVED, VIEWS, resultsQuery, tallyQuery } from '../queries.js';
import { DB } from '../tables.js';
import { layoutTimeline, markLabel } from '../timeline.js';

// The queries the floor itself writes: the saved ones, the ones behind the
// views and their filters, and the answers to the challenges.

const rowsOf = (sql) => {
  const outcome = execute(sql);
  assert.ok(outcome.ok, `${sql}\n${outcome.ok ? '' : outcome.error.message}`);
  return outcome.result;
};
const impact = DB.tables.impact.rows;
const orgOf = Object.fromEntries(DB.tables.roles.rows.map((row) => [row.id, row.org]));

test('every saved query runs and returns rows', () => {
  const ids = new Set();
  for (const saved of SAVED) {
    assert.ok(!ids.has(saved.id), `two saved queries are called ${saved.id}`);
    ids.add(saved.id);
    assert.ok(rowsOf(saved.sql).rows.length > 0, saved.id);
  }
});

test('every view query runs', () => {
  for (const [id, sql] of Object.entries(VIEWS)) assert.ok(rowsOf(sql).rows.length > 0, id);
});

test('the timeline leaves out a role with no start date', () => {
  const rows = records(rowsOf(VIEWS.timeline));
  assert.ok(rows.every((row) => row.start !== null));
  assert.equal(rows.length, DB.tables.roles.rows.filter((row) => row.start !== null).length);
  const model = layoutTimeline(rows, new Date(2026, 11, 28));
  assert.deepEqual(model.years, [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  for (const span of model.spans) {
    assert.ok(span.left >= 0 && span.left <= 100 && span.width > 0 && span.left + span.width <= 100.01, span.id);
  }
  assert.equal(markLabel('2022-03'), 'Mar 2022');
  assert.equal(markLabel('2025'), '2025 (year only)');
  assert.equal(markLabel(null), 'present');
});

test('the results view filters by area, by organisation, and by both', () => {
  assert.equal(rowsOf(resultsQuery(null, null)).rows.length, impact.length);
  assert.equal(rowsOf(resultsQuery(null)).rows.length, impact.length);
  for (const area of new Set(impact.map((row) => row.area))) {
    assert.equal(rowsOf(resultsQuery(area, null)).rows.length, impact.filter((row) => row.area === area).length, area);
  }
  for (const [role, org] of Object.entries(orgOf)) {
    assert.equal(rowsOf(resultsQuery(null, org)).rows.length, impact.filter((row) => row.role === role).length, org);
  }
  assert.equal(
    rowsOf(resultsQuery('Reliability', "Kohl's")).rows.length,
    impact.filter((row) => row.area === 'Reliability' && row.role === 'kohls').length,
  );
  // A value with a quote in it is text, not SQL.
  assert.equal(rowsOf(resultsQuery("O'Brien", "x'; DROP TABLE roles")).rows.length, 0);
});

test('the counts on the filter chips are the counts of the rows they lead to', () => {
  const areas = records(rowsOf(tallyQuery('area', null, null)));
  assert.equal(areas.reduce((sum, entry) => sum + entry.results, 0), impact.length);
  const orgs = records(rowsOf(tallyQuery('org', null, null)));
  assert.equal(orgs.length, DB.tables.roles.rows.length);
  for (const { org } of orgs) {
    for (const entry of records(rowsOf(tallyQuery('area', null, org)))) {
      assert.equal(entry.results, rowsOf(resultsQuery(entry.area, org)).rows.length, `${entry.area} at ${org}`);
    }
  }
  for (const { area } of areas) {
    for (const entry of records(rowsOf(tallyQuery('org', area, null)))) {
      assert.equal(entry.results, rowsOf(resultsQuery(area, entry.org)).rows.length, `${area} at ${entry.org}`);
    }
  }
});

test('each challenge is solved by its own answer and by no other', () => {
  for (const challenge of CHALLENGES) {
    const result = rowsOf(challenge.answer);
    const solved = CHALLENGES.filter((other) => other.check(result)).map((other) => other.id);
    assert.deepEqual(solved, [challenge.id]);
  }
});

test('no saved query and no view solves a challenge for the visitor', () => {
  for (const saved of SAVED) {
    const result = rowsOf(saved.sql);
    assert.deepEqual(CHALLENGES.filter((challenge) => challenge.check(result)).map((challenge) => challenge.id), [], saved.id);
  }
});

test('a challenge accepts other ways of writing the right query, and refuses a near miss', () => {
  const also = {
    gate: ["SELECT * FROM impact WHERE result LIKE '%six minutes%'", "select i.what from impact i join roles r on i.role = r.id where i.unit = 'seconds'"],
    pairs: ['SELECT id FROM impact WHERE before IS NOT NULL', 'SELECT * FROM impact WHERE NOT before IS NULL ORDER BY after'],
    'per-org': ['SELECT role, COUNT(*) FROM impact GROUP BY role', 'SELECT COUNT(i.id) n, r.org FROM roles r JOIN impact i ON i.role = r.id GROUP BY r.org'],
    longest: ['SELECT * FROM skills ORDER BY years DESC LIMIT 1', 'SELECT skill FROM skills WHERE years = 8'],
    hired: ["SELECT * FROM testimonials WHERE quote LIKE 'I hired%'", "SELECT name FROM testimonials WHERE name = 'Dave Wallraff'"],
  };
  const miss = {
    gate: 'SELECT * FROM impact',
    pairs: 'SELECT * FROM impact WHERE after IS NOT NULL',
    'per-org': 'SELECT area, COUNT(*) FROM impact GROUP BY area',
    longest: 'SELECT * FROM skills',
    hired: 'SELECT * FROM testimonials',
  };
  for (const challenge of CHALLENGES) {
    for (const sql of also[challenge.id]) assert.equal(challenge.check(rowsOf(sql)), true, `${challenge.id}: ${sql}`);
    assert.equal(challenge.check(rowsOf(miss[challenge.id])), false, `${challenge.id}: ${miss[challenge.id]}`);
  }
});

test('a result copies out as CSV, and a time reads as a time', () => {
  assert.equal(
    toCsv(rowsOf("SELECT org, title FROM roles WHERE id IN ('kohls','community') ORDER BY id DESC")),
    "org,title\nKohl's,Site Reliability Engineer II\nThe Community: A Coding Cohort,Founder & Engineer",
  );
  assert.equal(elapsed(0.01), 'under 0.1 ms');
  assert.equal(elapsed(0.42), '0.4 ms');
  assert.equal(elapsed(12.6), '13 ms');
});

test('a query that cannot run comes back as a message, a hint and a place', () => {
  const outcome = execute('SELECT company\nFROM roles');
  assert.equal(outcome.ok, false);
  assert.deepEqual(outcome.error, {
    kind: 'error',
    message: 'There is no column "company" in the roles table.',
    hint: 'That is the "org" column here.',
    where: { line: 1, column: 8, text: 'SELECT company' },
  });
});
