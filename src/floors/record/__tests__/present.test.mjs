import test from 'node:test';
import assert from 'node:assert/strict';
import { formatNumber } from '../cells.js';
import { execute } from '../execute.js';
import { MOST_DRAWN, drawn, fold, present, questionOf } from '../present.js';
import { CHALLENGES, SAVED, VIEWS } from '../queries.js';
import { TABLE_NAMES } from '../tables.js';

// What the Display view decides to draw for an answer. The view itself is a
// page; what it chooses, and its promise that it adds nothing to the rows, is
// here.

const answer = (sql) => {
  const outcome = execute(sql);
  assert.ok(outcome.ok, `${sql}\n${outcome.ok ? '' : outcome.error.message}`);
  return outcome.result;
};
const plateOf = (sql) => present(answer(sql));
const saved = (id) => SAVED.find((entry) => entry.id === id).sql;

// Every cell of an answer as the grid writes it, its column names, and the
// items of a comma-separated cell.
function held(result) {
  const cells = new Set();
  for (const column of result.columns) cells.add(column.name);
  for (const row of result.rows) {
    row.forEach((value, at) => {
      if (value === null) return;
      const text = typeof value === 'number' ? formatNumber(value, result.columns[at]) : typeof value === 'boolean' ? String(value) : String(value);
      cells.add(text);
      for (const part of text.split(', ')) cells.add(part);
    });
  }
  return cells;
}

// Every word and figure a plate would put on the page.
function said(plate) {
  const out = [];
  const add = (text) => {
    if (text !== null && text !== undefined && text !== '') out.push(String(text));
  };
  const bodies = (list) => {
    for (const body of list) {
      if (body.parts) body.parts.forEach(add);
      else add(body.text);
    }
  };
  if (plate.kind === 'timeline') {
    for (const row of plate.rows) [row.org, row.title, row.kind, row.start, row.end].forEach(add);
    plate.undated.forEach(add);
  } else if (plate.kind === 'quotes') {
    for (const row of plate.rows) {
      add(row.name);
      row.tags.forEach(add);
      add(row.quote);
    }
  } else if (plate.kind === 'ledger') {
    add(plate.measure);
    for (const group of [...plate.groups, ...plate.rest]) {
      add(group.name);
      for (const row of group.rows) {
        [row.valueText, row.beforeText, row.unit, row.title, row.sub].forEach(add);
        row.tags.forEach(add);
        for (const extra of row.extras) {
          add(extra.name);
          add(extra.text);
        }
        bodies(row.bodies);
      }
    }
  } else if (plate.kind === 'entries') {
    for (const group of plate.groups) {
      add(group.name);
      for (const row of group.rows) {
        add(row.title);
        row.tags.forEach(add);
        bodies(row.bodies);
      }
    }
  }
  return out;
}

// The queries the floor ships, and a spread of what a visitor might type.
const SHIPPED = [
  ...SAVED.map((entry) => entry.sql),
  ...Object.values(VIEWS),
  ...CHALLENGES.map((entry) => entry.answer),
  ...answer('HELP;').rows.map((row) => row[1]),
  ...TABLE_NAMES.flatMap((name) => [`SELECT * FROM ${name};`, `DESCRIBE ${name};`]),
];
const TYPED = [
  'SELECT what, after FROM impact WHERE after IS NOT NULL',
  'SELECT what, before FROM impact WHERE before IS NOT NULL',
  'SELECT MIN(years), MAX(years), AVG(years) FROM skills',
  'SELECT MIN(years) AS least, MAX(years) AS most FROM skills GROUP BY category',
  'SELECT id FROM impact',
  'SELECT result FROM impact',
  'SELECT quote FROM testimonials',
  'SELECT year, what FROM impact WHERE year IS NOT NULL',
  'SELECT org, start FROM roles',
  'SELECT start, end FROM roles',
  "SELECT org, SUBSTR(start, 1, 2) AS start, end FROM roles",
  "SELECT org, start + 0 AS start, end FROM roles WHERE id = 'zubie'",
  'SELECT org, end AS start, start AS end FROM roles',
  'SELECT TRUE, FALSE, NULL',
  "SELECT 1 AS one, 'two' AS two",
  'SELECT what, COALESCE(before, \'none\') AS was, after FROM impact WHERE after IS NOT NULL',
  'SELECT r.kind, COUNT(*) AS results, MIN(i.id) AS first FROM impact i JOIN roles r ON i.role = r.id GROUP BY r.kind',
  'SELECT area, COUNT(*) - 10 AS over FROM impact GROUP BY area',
  'SELECT what, after / 0 AS nothing FROM impact',
  'SELECT what, after, year FROM impact',
  'SELECT r.org, i.what, i.result FROM impact i LEFT JOIN roles r ON i.role = r.id AND r.kind = \'role\'',
  'SELECT s.skill, r.org FROM skills s JOIN roles r ON s.years > 5',
  'SELECT i.id, r.id FROM impact i JOIN roles r ON i.id > 0',
  'SELECT DISTINCT area FROM impact',
  'SELECT LENGTH(quote) AS letters, name FROM testimonials ORDER BY letters DESC',
];

test('nothing is on a plate that is not in the answer', () => {
  for (const sql of [...SHIPPED, ...TYPED]) {
    const result = answer(sql);
    const plate = present(result);
    const cells = held(result);
    for (const text of said(plate)) assert.ok(cells.has(text), `${sql}\nthe plate says “${text}”, and the answer does not`);
  }
});

test('a plate draws each row once, in the order the query returned them', () => {
  for (const sql of [...SHIPPED, ...TYPED]) {
    const result = answer(sql);
    const plate = present(result);
    if (plate.kind === 'none') continue;
    assert.equal(plate.count, result.rows.length, sql);
    assert.equal(plate.left, Math.max(0, result.rows.length - MOST_DRAWN), sql);
    if (plate.kind === 'timeline') {
      assert.equal(plate.rows.length + plate.undated.length, Math.min(result.rows.length, MOST_DRAWN), sql);
      continue;
    }
    // One row of nothing but figures is set as a line to a figure.
    if (plate.kind === 'ledger' && result.rows.length === 1 && plate.groups[0].rows.length > 1) continue;
    const runs = plate.kind === 'quotes' ? [plate.rows] : [plate.groups.flatMap((group) => group.rows), (plate.rest ?? []).flatMap((group) => group.rows)];
    const seen = runs.flat().map((row) => row.at);
    assert.deepEqual([...seen].sort((a, b) => a - b), Array.from({ length: Math.min(result.rows.length, MOST_DRAWN) }, (_, at) => at), sql);
    for (const run of runs) assert.deepEqual(run.map((row) => row.at), run.map((row) => row.at).sort((a, b) => a - b), sql);
  }
});

test('an answer with nothing to add to gets no plate, and the reason is said', () => {
  assert.deepEqual(plateOf('SELECT * FROM impact WHERE id < 0'), { kind: 'none', why: 'empty' });
  assert.deepEqual(plateOf('SELECT COUNT(*) FROM impact'), { kind: 'none', why: 'single' });
  assert.deepEqual(plateOf('SELECT 1 + 1'), { kind: 'none', why: 'single' });
  assert.deepEqual(present(null), { kind: 'none', why: 'empty' });
  // One row of two cells is already something to set.
  assert.equal(plateOf("SELECT skill, years FROM skills ORDER BY years DESC LIMIT 1").kind, 'ledger');
});

test('results with a figure lead with it, each in its own unit', () => {
  const plate = plateOf(saved('headline'));
  assert.equal(plate.kind, 'ledger');
  assert.equal(plate.scale, 'own');
  assert.equal(plate.measure, null);
  assert.equal(drawn(plate), 8);
  assert.deepEqual(plate.groups.map((group) => group.name), ['Zubie', 'The Community: A Coding Cohort', "Kohl's", 'UTC Aerospace Systems']);
  const rows = plate.groups.flatMap((group) => group.rows);
  const redis = rows.find((row) => row.title === 'Redis right-sizing');
  assert.deepEqual(
    { value: redis.valueText, unit: redis.unit, sub: redis.sub, before: redis.beforeText, top: redis.top },
    { value: '36,000', unit: 'USD/month', sub: 'savings per month', before: null, top: false },
  );
  assert.ok(redis.bodies[0].text.includes('$36K+ a month saved'));
  // A measured change keeps both of its sides.
  const gate = rows.find((row) => row.title === 'Inner-loop test gate');
  assert.deepEqual({ before: gate.beforeText, value: gate.valueText, unit: gate.unit }, { before: '360', value: '30', unit: 'seconds' });
  // "engineers", counted in engineers, is said once.
  const cohort = rows.find((row) => row.title === 'Coding cohort');
  assert.deepEqual({ before: cohort.beforeText, value: cohort.valueText, unit: cohort.unit, sub: cohort.sub }, { before: '3', value: '20', unit: 'engineers', sub: null });
  // Figures in different units are never drawn against each other.
  assert.ok(rows.every((row) => row.share === undefined && row.top === false));

  // Without the unit column the figure is still a result's own.
  const bare = plateOf('SELECT what, after FROM impact WHERE after IS NOT NULL');
  assert.equal(bare.scale, 'own');
  assert.equal(bare.measure, 'after');
  // Renamed, it is still the figure of a result.
  assert.equal(plateOf('SELECT what, after AS saved FROM impact WHERE after IS NOT NULL').scale, 'own');
});

test('rows with no figure follow the ones that have one', () => {
  const plate = plateOf('SELECT * FROM impact');
  assert.equal(plate.kind, 'ledger');
  const figured = plate.groups.flatMap((group) => group.rows);
  const bare = plate.rest.flatMap((group) => group.rows);
  assert.equal(figured.length + bare.length, 101);
  assert.ok(figured.every((row) => row.valueText !== null));
  assert.ok(bare.every((row) => row.valueText === null));
  assert.deepEqual(plate.omitted, [{ name: 'id', why: 'key' }]);
  // A year is a date beside the row, not a figure, and is written as a year.
  const dated = figured.find((row) => row.title === 'Operations automations');
  assert.ok(dated.tags.includes('2024'), dated.tags.join(' '));
});

test('numbers on one scale get a bar, and the largest is marked', () => {
  const plate = plateOf(saved('areas'));
  assert.equal(plate.kind, 'ledger');
  assert.equal(plate.scale, 'shared');
  assert.equal(plate.measure, 'results');
  const rows = plate.groups.flatMap((group) => group.rows);
  const most = Math.max(...rows.map((row) => row.value));
  assert.deepEqual(rows.filter((row) => row.top).map((row) => row.value), [most]);
  for (const row of rows) {
    assert.ok(Math.abs(row.share - row.value / most) < 1e-9 && row.from === 0, row.title);
  }
  assert.equal(rows[0].title, 'Agent harness');

  // A second short column is a tag, unless its values come in unbroken runs:
  // then it heads them.
  const byYears = plateOf(saved('skills'));
  assert.equal(byYears.groups.length, 1);
  assert.deepEqual(byYears.groups[0].rows[0].tags, ['Languages']);
  const byCategory = plateOf(VIEWS.skills);
  assert.deepEqual(byCategory.groups.map((group) => group.name), ['AI engineering', 'Cloud and platform', 'Languages', 'Leadership', 'Reliability']);
  assert.ok(byCategory.groups.every((group) => group.rows.every((row) => row.tags.length === 0)));

  // Below zero the bar runs back from zero.
  const change = plateOf('SELECT what, after - before AS change FROM impact WHERE before IS NOT NULL');
  const [down, up] = change.groups[0].rows;
  assert.ok(down.value < 0 && up.value > 0);
  assert.ok(Math.abs(down.from) < 1e-9 && Math.abs(down.from + down.share - up.from) < 1e-9 && Math.abs(up.from + up.share - 1) < 1e-9);

  // One row has nothing to be drawn against.
  const one = plateOf('SELECT skill, years FROM skills ORDER BY years DESC LIMIT 1');
  assert.equal(one.scale, 'own');
  assert.equal(one.measure, 'years');
});

test('roles with their dates become a timeline, and a row with no start is named beside it', () => {
  const plate = plateOf(saved('worked'));
  assert.equal(plate.kind, 'timeline');
  assert.equal(plate.rows.length, 10);
  assert.deepEqual(plate.undated, ['Software factories']);
  assert.deepEqual(plate.rows[0], { id: 0, org: 'DSTBH', title: 'Creator', kind: 'project', start: '2026-11', end: null });
  assert.equal(plateOf('SELECT * FROM roles').kind, 'timeline');
  assert.deepEqual(plateOf('SELECT * FROM roles').omitted.map((entry) => entry.name), ['id', 'sector', 'summary', 'stack']);
  // Renamed, the dates are still dates.
  assert.equal(plateOf('SELECT org, start AS began, end AS finished FROM roles').kind, 'timeline');
  // A date that is no longer one is not put on an axis.
  assert.notEqual(plateOf('SELECT org, SUBSTR(start, 1, 2) AS start, end FROM roles').kind, 'timeline');
  assert.notEqual(plateOf('SELECT org, start FROM roles').kind, 'timeline');
});

test('recommendations are set as quotations, and other long text as something to read', () => {
  const plate = plateOf(saved('vouch'));
  assert.equal(plate.kind, 'quotes');
  assert.equal(plate.signed, true);
  assert.equal(plate.rows.length, 8);
  assert.deepEqual({ name: plate.rows[0].name, tags: plate.rows[0].tags }, { name: 'Dave Wallraff', tags: ['Product Leader for Platform', "Kohl's"] });
  assert.equal(plateOf('SELECT quote FROM testimonials').signed, false);

  const work = plateOf(saved('harness'));
  assert.equal(work.kind, 'entries');
  assert.deepEqual(work.groups.map((group) => group.name), ['Traxii', 'DSTBH', 'Software factories', 'Zubie']);
  assert.equal(work.groups[0].rows[0].title, 'Autonomous engineering loop');
  assert.equal(work.groups[0].rows[0].bodies[0].kind, 'text');

  // A comma-separated cell is a list, and a query is set as one.
  const stack = plateOf(saved('stack'));
  const first = stack.groups[0].rows[0];
  assert.equal(first.bodies[0].kind, 'list');
  assert.deepEqual(first.bodies[0].parts, first.bodies[0].text.split(', '));
  assert.equal(plateOf('HELP;').groups[0].rows[0].bodies[0].kind, 'code');
  // A sentence with commas in it is not a list.
  assert.ok(plateOf('SELECT what, result FROM impact').groups.every((group) => group.rows.every((row) => row.bodies.every((body) => body.kind === 'text'))));

  // One column of short values is a run of tokens.
  assert.equal(plateOf('SELECT DISTINCT area FROM impact').tokens, true);
  assert.equal(plateOf(saved('credentials')).tokens, false);
});

test('two rows are named by what they are, not by where they were', () => {
  const plate = plateOf(VIEWS.pairs);
  assert.deepEqual(plate.groups[0].rows.map((row) => row.title), ['Inner-loop test gate', 'Coding cohort']);
  assert.deepEqual(plate.groups[0].rows[0].tags, ['Zubie']);
});

test('a long answer is drawn as far as its first rows, and the rest is counted', () => {
  const plate = plateOf('SELECT i.id, r.id FROM impact i JOIN roles r ON i.id > 0');
  assert.equal(plate.count, 1111);
  assert.equal(plate.left, 1111 - MOST_DRAWN);
  assert.equal(drawn(plate), MOST_DRAWN);
});

test('a folded plate holds its first rows and says how many are behind the fold', () => {
  for (const sql of SHIPPED) {
    const plate = plateOf(sql);
    if (plate.kind === 'none') continue;
    for (const most of [1, 3, 6, 10, 500]) {
      const folded = fold(plate, most);
      if (plate.kind === 'timeline') {
        assert.equal(folded.folded, 0, sql);
        continue;
      }
      assert.equal(drawn(folded) + folded.folded, drawn(plate), `${sql} at ${most}`);
      assert.equal(drawn(folded), Math.min(most, drawn(plate)), `${sql} at ${most}`);
    }
  }
});

test('the first comment of a query is the question it asks', () => {
  assert.equal(questionOf(saved('worked')), 'Where have you worked, and when?');
  assert.equal(questionOf(saved('headline')), 'What changed because you were there?');
  assert.equal(questionOf('  --Tight\nSELECT 1'), 'Tight');
  assert.equal(questionOf('SELECT 1 -- after the query'), null);
  assert.equal(questionOf('--\nSELECT 1'), null);
  assert.equal(questionOf(''), null);
  assert.equal(questionOf(undefined), null);
  for (const entry of SAVED) assert.ok(questionOf(entry.sql), entry.id);
});
