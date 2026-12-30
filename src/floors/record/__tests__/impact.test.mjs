import test from 'node:test';
import assert from 'node:assert/strict';
import { IMPACT, ROLES } from '../../../content/record.js';

// The shape every row of impact has to keep, so the console, the views and the
// figure in the header can rely on it, and so a row can be checked against the
// résumé it was read from.

const AREAS = [
  'Agent harness',
  'AI enablement',
  'AI',
  'Developer experience',
  'Platform',
  'Reliability',
  'Architecture',
  'Product',
  'Automation',
  'FinOps',
  'Security and compliance',
  'Leadership',
];
const KEYS = ['id', 'role', 'area', 'what', 'result', 'metric', 'before', 'after', 'unit', 'year'];
const roleById = new Map(ROLES.map((role) => [role.id, role]));
const yearOf = (mark) => (mark === null ? null : Number(String(mark).slice(0, 4)));

test('every row has the same ten fields, in the same order', () => {
  for (const row of IMPACT) assert.deepEqual(Object.keys(row), KEYS, `row ${row.id}`);
});

test('ids count up from 1 in table order', () => {
  IMPACT.forEach((row, index) => assert.equal(row.id, index + 1));
});

test('every result points at a role that exists', () => {
  for (const row of IMPACT) assert.ok(roleById.has(row.role), `row ${row.id} points at "${row.role}"`);
});

test('results stand together under their role, in the order of the roles', () => {
  // The figure draws each role's results as one block: they must be one run.
  const runs = IMPACT.map((row) => row.role).filter((role, index, all) => index === 0 || all[index - 1] !== role);
  assert.equal(new Set(runs).size, runs.length, 'a role’s results are split into two runs');
  const order = ROLES.map((role) => role.id).filter((id) => runs.includes(id));
  assert.deepEqual(runs, order);
});

test('every role has at least one result', () => {
  for (const role of ROLES) assert.ok(IMPACT.some((row) => row.role === role.id), role.id);
});

test('every row has an area from the list, a name of its own and a finished sentence', () => {
  const names = new Set();
  for (const row of IMPACT) {
    assert.ok(AREAS.includes(row.area), `row ${row.id}: area "${row.area}"`);
    assert.ok(row.what.length >= 3 && row.what.length <= 40, `row ${row.id}: what "${row.what}"`);
    assert.ok(!names.has(row.what), `row ${row.id}: "${row.what}" is used twice`);
    names.add(row.what);
    assert.equal(row.result, row.result.trim(), `row ${row.id}: stray space`);
    assert.ok(row.result.length >= 20, `row ${row.id}: result is too short to check`);
    assert.match(row.result, /[.”]$/, `row ${row.id}: result does not end a sentence`);
    assert.doesNotMatch(row.result, / {2}|\n|\t/, `row ${row.id}: stray whitespace`);
  }
});

test('every area in the list is used', () => {
  for (const area of AREAS) assert.ok(IMPACT.some((row) => row.area === area), area);
});

test('a figure always says what it counts, and a pair has both sides', () => {
  for (const row of IMPACT) {
    const where = `row ${row.id} (${row.what})`;
    if (row.after === null) {
      assert.equal(row.before, null, `${where}: a before with no after`);
      assert.equal(row.metric, null, `${where}: a metric with no figure`);
      assert.equal(row.unit, null, `${where}: a unit with no figure`);
    } else {
      assert.ok(Number.isInteger(row.after) && row.after >= 0, `${where}: after`);
      assert.ok(row.metric && row.metric.length > 2, `${where}: no metric`);
      assert.ok(row.unit && row.unit.length > 1, `${where}: no unit`);
      if (row.before !== null) assert.ok(Number.isInteger(row.before) && row.before >= 0, `${where}: before`);
    }
  }
});

test('a year is set only inside the dates of its role', () => {
  const thisYear = new Date().getFullYear();
  for (const row of IMPACT) {
    if (row.year === null) continue;
    const role = roleById.get(row.role);
    assert.ok(Number.isInteger(row.year), `row ${row.id}: year`);
    assert.ok(row.year >= yearOf(role.start) && row.year <= (yearOf(role.end) ?? thisYear), `row ${row.id}: ${row.year} is outside ${role.id}`);
    assert.ok(row.result.includes(String(row.year)), `row ${row.id}: the year is not in the sentence`);
  }
});

test('the figures are the ones the résumés give, to the digit', () => {
  // [what, before, after, a phrase the sentence must keep]
  const written = [
    ['Team-wide Claude Code harness', null, 81, '19 lifecycle hooks'],
    ['Status-bar HUD', null, 1100, '1,100-line'],
    ['Inner-loop test gate', 360, 30, 'about six minutes to about 30 seconds'],
    ['CI and quality stack', null, 3605, '3,605 tests'],
    ['GCP estate survey', null, 150, 'about 196 Firestore composite indexes'],
    ['Platform proposals', null, 4, 'four platform proposals'],
    ['OEM partner integration', null, 62, '9,700-line'],
    ['Silent task loop', null, 4700, 'about 4,700 no-op tasks a day'],
    ['API performance', null, 60000, 'about 60,000 vehicles'],
    ['Company-wide AI hackathon', null, 9, 'team of nine'],
    ['Parcel pricing workflow', null, 2000, 'about 20 minutes'],
    ['Query generation time', null, 80, 'by more than 80%'],
    ['Redis right-sizing', null, 36000, '$36K+ a month'],
    ['FinOps program', null, 500000, 'about $500K a year'],
    ['Operations automations', null, 15, '15+ automations in 2024'],
    ['On-call and post-mortems', null, 30, 'MTTR down 30%'],
    ['Kubernetes fleet', null, 100, 'about 100 microservices'],
    ['Part scanner analytics', null, 1000, 'over a thousand hours'],
    ['Coding cohort', 3, 20, 'three people to 20+'],
    ['Director', null, 10, 'every ten cycles'],
    ['Blueprint and bootstrap', null, 5, 'five independent agents'],
    ['API tests', null, 13000, '13,000+'],
    ['End-to-end tests', null, 2300, '2,300+'],
  ];
  for (const [what, before, after, phrase] of written) {
    const row = IMPACT.find((entry) => entry.what === what);
    assert.ok(row, `no row called "${what}"`);
    assert.equal(row.before, before, `${what}: before`);
    assert.equal(row.after, after, `${what}: after`);
    assert.ok(row.result.includes(phrase), `${what}: the sentence lost "${phrase}"`);
  }
});

// Two Traxii figures in an older résumé (how many agents at once, how many
// provider accounts) could not be confirmed against the project as it stands,
// so those rows state what the harness does and give no number.
test('rows whose figure could not be confirmed carry none', () => {
  for (const what of ['Parallel agents', 'Provider routing']) {
    const row = IMPACT.find((entry) => entry.what === what);
    assert.ok(row, `no row called "${what}"`);
    assert.equal(row.after, null, `${what}: a figure crept back in`);
    assert.doesNotMatch(row.result, /\b(five|seven|5|7)\b/i, `${what}: a number crept back in`);
  }
});

// Where two résumés disagree about the same thing, the row keeps the more
// conservative reading. These are the ones that disagree.
test('where the résumés disagree, the row keeps the more conservative reading', () => {
  const row = (what) => {
    const found = IMPACT.find((entry) => entry.what === what);
    assert.ok(found, `no row called "${what}"`);
    return found;
  };
  // "$36K+ a month" in one, "about $40K a month" in the others.
  assert.equal(row('Redis right-sizing').after, 36000);
  assert.doesNotMatch(row('Redis right-sizing').result, /\$40K/);
  // "Me and my best friend" in one, "three people" in the others: the larger
  // start is the smaller claim of growth.
  assert.equal(row('Coding cohort').before, 3);
  // "Ran and debugged", "built and debugged" and "automated, improving release
  // velocity by 40%" for the same pipelines.
  assert.match(row('Jenkins pipelines').result, /^Ran and debugged/);
  assert.equal(row('Jenkins pipelines').after, null);
  assert.doesNotMatch(row('Jenkins pipelines').result, /%|automated/i);
  // "Supported" and "aided in" against "significant contributor".
  assert.match(row('Splunk to Dynatrace').result, /^Supported/);
  // One résumé puts the same result as "95% less toil": it is already on file
  // as a full day cut to about 20 minutes, and is not counted twice.
  assert.equal(row('Self-serve platform').after, null);
});

// The previous site told the Black Friday incident with a sentence about what
// would have happened to warehouse staff. The row says what he did and that he
// was not on call, and leaves that sentence out.
test('the Black Friday row is put plainly', () => {
  const row = IMPACT.find((entry) => entry.what === 'Black Friday incident');
  assert.ok(row, 'no row called "Black Friday incident"');
  assert.match(row.result, /resolved/i);
  assert.match(row.result, /off-call/);
  assert.doesNotMatch(row.result, /warehouse|\bVTO\b|sent home/i);
});

test('nothing private is in a row, and nobody is named who should not be', () => {
  for (const row of IMPACT) {
    const text = `${row.what} ${row.result} ${row.metric ?? ''}`;
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, `row ${row.id}: an email address`);
    assert.doesNotMatch(text, /\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/, `row ${row.id}: a phone number`);
    assert.doesNotMatch(text, /https?:\/\/|\.internal\b|localhost/i, `row ${row.id}: an address`);
    // The employer's partner is "the OEM partner", never its name.
    assert.doesNotMatch(text, /bosch/i, `row ${row.id}: names the OEM partner`);
    assert.doesNotMatch(text, /r[ée]sum[ée]/i, `row ${row.id}: mentions a résumé`);
  }
});

test('the work for other companies names no company and carries no dates', () => {
  const factories = roleById.get('factories');
  assert.equal(factories.start, null);
  assert.deepEqual(factories.stack, []);
  const named = ROLES.filter((role) => role.kind !== 'factory').map((role) => role.org.split(/[ :]/)[0]);
  for (const row of IMPACT.filter((entry) => entry.role === 'factories')) {
    for (const name of named) assert.ok(!row.result.includes(name), `row ${row.id} names ${name}`);
    assert.equal(row.year, null, `row ${row.id}: a year`);
    assert.equal(row.after, null, `row ${row.id}: a count`);
  }
});

test('the logistics employer is an ordinary past employer: no harness work is attached to it', () => {
  for (const row of IMPACT.filter((entry) => entry.role === 'chr')) {
    assert.notEqual(row.area, 'Agent harness', `row ${row.id}`);
    assert.notEqual(row.area, 'AI enablement', `row ${row.id}`);
    assert.doesNotMatch(`${row.what} ${row.result}`, /harness|agent|claude|\bllm\b|\bai\b|factory/i, `row ${row.id}`);
  }
});
