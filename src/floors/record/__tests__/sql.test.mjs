import test from 'node:test';
import assert from 'node:assert/strict';
import { run, SqlError, locate, scan } from '../sql.js';
import { DB } from '../tables.js';

// The console's SQL engine, run against the real tables. Where an answer
// depends on what is in `roles` or `impact`, or on the totals of `skills`, the
// expected rows are worked out here from the same data in plain JavaScript, so
// adding a row does not break a test that is about the engine.

const roles = DB.tables.roles.rows;
const impact = DB.tables.impact.rows;
const skills = DB.tables.skills.rows;
const orgOf = Object.fromEntries(roles.map((row) => [row.id, row.org]));
const count = (list, pick) => {
  const tally = new Map();
  for (const entry of list) tally.set(pick(entry), (tally.get(pick(entry)) ?? 0) + 1);
  return tally;
};
const col = (result, name) => {
  const at = result.columns.findIndex((column) => column.name === name);
  return result.rows.map((row) => row[at]);
};
const eq = (got, wanted) => JSON.stringify(got) === JSON.stringify(wanted) || `got ${JSON.stringify(got)}, wanted ${JSON.stringify(wanted)}`;
// The same rows in any order.
const same = (got, wanted) => {
  const sorted = (list) => list.map((entry) => JSON.stringify(entry)).sort();
  return eq(sorted(got), sorted(wanted));
};

const failures = [];
const ok = (name, sql, check) => {
  try {
    const result = run(sql, DB);
    const verdict = check ? check(result) : true;
    if (verdict !== true) failures.push(`${name}: ${verdict}`);
  } catch (error) {
    failures.push(`${name}: threw ${error.name}: ${error.message}`);
  }
};
const bad = (name, sql, pattern, hintPattern) => {
  try {
    run(sql, DB);
    failures.push(`${name}: expected an error`);
  } catch (error) {
    if (!(error instanceof SqlError)) {
      failures.push(`${name}: crashed with ${error.name}: ${error.message}`);
      return;
    }
    if (error.pos !== null) locate(sql, error.pos);
    if (!pattern.test(error.message)) failures.push(`${name}: message was "${error.message}"`);
    else if (hintPattern && !hintPattern.test(error.hint || '')) failures.push(`${name}: hint was "${error.hint}"`);
  }
};
const settle = () => {
  const found = failures.splice(0);
  assert.deepEqual(found, []);
};

test('SELECT, WHERE and the operators', () => {
  const jobs = roles.filter((row) => row.kind === 'role');
  ok('star', 'SELECT * FROM roles', (r) => (eq(r.columns.map((c) => c.name), ['id', 'kind', 'org', 'title', 'start', 'end', 'sector', 'summary', 'stack']) === true && r.rows.length === roles.length) || 'shape');
  ok('lowercase + semicolon', 'select org from roles;', (r) => r.rows.length === roles.length || 'rows');
  ok('where =', "SELECT org FROM roles WHERE kind = 'role' ORDER BY start DESC", (r) =>
    eq(col(r, 'org'), [...jobs].sort((a, b) => (a.start < b.start ? 1 : -1)).map((row) => row.org)));
  ok('case-insensitive text', "SELECT org FROM roles WHERE org = 'zubie'", (r) => eq(col(r, 'org'), ['Zubie']));
  ok('escaped quote', "SELECT org FROM roles WHERE org = 'Kohl''s'", (r) => eq(col(r, 'org'), ["Kohl's"]));
  ok('double-quoted value', 'SELECT org FROM roles WHERE org = "Zubie"', (r) => eq(col(r, 'org'), ['Zubie']));
  ok('!= and <>', "SELECT COUNT(*) AS n FROM roles WHERE kind != 'role' AND kind <> 'community'", (r) =>
    eq(col(r, 'n'), [roles.filter((row) => row.kind !== 'role' && row.kind !== 'community').length]));
  ok('is null', 'SELECT org FROM roles WHERE end IS NULL ORDER BY org', (r) =>
    same(col(r, 'org'), roles.filter((row) => row.end === null).map((row) => row.org)));
  ok('is not null', 'SELECT COUNT(*) FROM roles WHERE end IS NOT NULL', (r) => eq(r.rows[0], [roles.filter((row) => row.end !== null).length]));
  ok('like', "SELECT what FROM impact WHERE result LIKE '%terraform%'", (r) =>
    eq(col(r, 'what'), impact.filter((row) => /terraform/i.test(row.result)).map((row) => row.what)));
  ok('like underscore', "SELECT id FROM roles WHERE id LIKE 't_'", (r) => eq(col(r, 'id'), roles.filter((row) => /^t.$/.test(row.id)).map((row) => row.id)));
  ok('not like', "SELECT COUNT(*) FROM impact WHERE result NOT LIKE '%a%'", (r) => typeof r.rows[0][0] === 'number' || 'num');
  const inTwo = impact.filter((row) => ['Reliability', 'Platform'].includes(row.area)).length;
  ok('in', "SELECT COUNT(*) FROM impact WHERE area IN ('Reliability', 'Platform')", (r) => eq(r.rows[0], [inTwo]));
  ok('not in', "SELECT COUNT(*) FROM impact WHERE area NOT IN ('Reliability', 'Platform')", (r) => eq(r.rows[0], [impact.length - inTwo]));
  ok('between', 'SELECT skill FROM skills WHERE years BETWEEN 5 AND 6 ORDER BY skill', (r) => eq(col(r, 'skill'), ['CI/CD', 'Cloud modernization', 'Kubernetes / OpenShift']));
  ok('comparisons', 'SELECT skill FROM skills WHERE years >= 6 ORDER BY years DESC, skill', (r) => eq(col(r, 'skill'), ['Python', 'CI/CD', 'Cloud modernization']));
  ok('and/or/not/parens', "SELECT id FROM impact WHERE (area = 'Reliability' OR area = 'FinOps') AND NOT role = 'zubie' ORDER BY id", (r) =>
    eq(col(r, 'id'), impact.filter((row) => (row.area === 'Reliability' || row.area === 'FinOps') && row.role !== 'zubie').map((row) => row.id)));
  ok('or precedence', "SELECT id FROM impact WHERE area = 'FinOps' OR area = 'Reliability' AND role = 'zubie' ORDER BY id", (r) =>
    eq(col(r, 'id'), impact.filter((row) => row.area === 'FinOps' || (row.area === 'Reliability' && row.role === 'zubie')).map((row) => row.id)));
  const since = roles.filter((row) => row.start !== null && row.start >= '2022').sort((a, b) => (a.start < b.start ? -1 : 1)).map((row) => row.org);
  ok('date text compare', "SELECT org FROM roles WHERE start >= '2022' ORDER BY start", (r) => eq(col(r, 'org'), since));
  ok('date vs number', 'SELECT org FROM roles WHERE start >= 2022 ORDER BY start', (r) => eq(col(r, 'org'), since));
  ok('a withheld date is not after anything', 'SELECT COUNT(*) FROM roles WHERE start IS NULL', (r) => eq(r.rows[0], [roles.filter((row) => row.start === null).length]));
  ok('where on boolean column expr', 'SELECT COUNT(*) FROM roles WHERE end', (r) => eq(r.rows[0], [roles.filter((row) => row.end).length]));
  settle();
});

test('JOIN', () => {
  ok('join', 'SELECT r.org, i.what FROM impact i JOIN roles r ON i.role = r.id WHERE i.before IS NOT NULL ORDER BY i.id', (r) =>
    eq(r.rows, impact.filter((row) => row.before !== null).map((row) => [orgOf[row.role], row.what])));
  ok('join by table name', 'SELECT roles.org, impact.what FROM impact JOIN roles ON impact.role = roles.id LIMIT 2', (r) => r.rows.length === 2 || 'rows');
  ok('inner join + as alias', 'SELECT r.org FROM impact AS i INNER JOIN roles AS r ON i.role = r.id LIMIT 1', (r) => r.rows.length === 1 || 'rows');
  const perRole = count(impact, (row) => row.role);
  ok('left join', 'SELECT r.id, COUNT(i.id) AS results FROM roles r LEFT JOIN impact i ON i.role = r.id GROUP BY r.id ORDER BY results DESC, r.id', (r) => {
    const all = same(r.rows, roles.map((row) => [row.id, perRole.get(row.id) ?? 0]));
    if (all !== true) return all;
    return r.rows.every((row, at) => at === 0 || r.rows[at - 1][1] >= row[1]) || 'not ordered by the count';
  });
  ok('star with join prefixes shared names', 'SELECT * FROM impact i JOIN roles r ON i.role = r.id LIMIT 1', (r) =>
    (r.columns.some((c) => c.name === 'i.id') && r.columns.some((c) => c.name === 'r.id') && r.columns.some((c) => c.name === 'what')) || r.columns.map((c) => c.name).join(','));
  ok('table.star', 'SELECT r.* FROM impact i JOIN roles r ON i.role = r.id LIMIT 1', (r) => eq(r.columns.length, DB.tables.roles.columns.length));
  ok('every result joins to a role', 'SELECT COUNT(*) FROM impact i JOIN roles r ON i.role = r.id', (r) => eq(r.rows[0], [impact.length]));
  settle();
});

test('GROUP BY, the totals and HAVING', () => {
  const perArea = count(impact, (row) => row.area);
  const perOrg = count(impact, (row) => orgOf[row.role]);
  ok('group by count', 'SELECT area, COUNT(*) AS results FROM impact GROUP BY area ORDER BY results DESC, area', (r) => {
    const all = same(r.rows, [...perArea]);
    if (all !== true) return all;
    return r.rows.every((row, at) => at === 0 || r.rows[at - 1][1] >= row[1]) || 'not ordered by the count';
  });
  ok('group by join', 'SELECT r.org, COUNT(*) AS results FROM impact i JOIN roles r ON i.role = r.id GROUP BY r.org ORDER BY results DESC, r.org', (r) =>
    eq(r.rows[0][1], Math.max(...perOrg.values())) === true ? same(r.rows, [...perOrg]) : 'the largest is not first');
  const perCategory = [...count(skills, (row) => row.category).keys()].map((category) => {
    const years = skills.filter((row) => row.category === category).map((row) => row.years);
    const total = years.reduce((sum, value) => sum + value, 0);
    return { category, total, mean: total / years.length, low: Math.min(...years), high: Math.max(...years) };
  });
  const byTotal = [...perCategory].sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
  ok('sum avg min max', 'SELECT category, SUM(years) AS total, AVG(years) AS mean, MIN(years), MAX(years) FROM skills GROUP BY category ORDER BY total DESC, category', (r) =>
    eq(r.rows, byTotal.map((entry) => [entry.category, entry.total, entry.mean, entry.low, entry.high])));
  const steady = perCategory.filter((entry) => entry.mean >= 3).sort((a, b) => b.mean - a.mean || a.category.localeCompare(b.category));
  ok('having', 'SELECT category, AVG(years) AS mean FROM skills GROUP BY category HAVING AVG(years) >= 3 ORDER BY mean DESC, category', (r) =>
    steady.length >= 2 && steady.length < perCategory.length ? eq(col(r, 'category'), steady.map((entry) => entry.category)) : 'the threshold no longer splits the categories');
  ok('having alias', 'SELECT area, COUNT(*) AS n FROM impact GROUP BY area HAVING n > 2 ORDER BY area', (r) =>
    same(col(r, 'area'), [...perArea].filter(([, n]) => n > 2).map(([area]) => area)));
  ok('count col ignores null', 'SELECT COUNT(before), COUNT(*) , COUNT(DISTINCT area) FROM impact', (r) =>
    eq(r.rows[0], [impact.filter((row) => row.before !== null).length, impact.length, perArea.size]));
  ok('aggregate no rows', "SELECT COUNT(*), SUM(years), MAX(years) FROM skills WHERE category = 'none'", (r) => eq(r.rows, [[0, null, null]]));
  const starts = roles.map((row) => row.start).filter((start) => start !== null).sort();
  ok('min max text', 'SELECT MIN(start), MAX(start) FROM roles', (r) => eq(r.rows[0], [starts[0], starts[starts.length - 1]]));
  ok('distinct', 'SELECT DISTINCT category FROM skills ORDER BY category', (r) => eq(col(r, 'category'), ['AI engineering', 'Cloud and platform', 'Languages', 'Leadership', 'Reliability']));
  ok('group origins', 'SELECT role, COUNT(*) FROM impact GROUP BY role', (r) => r.origins.every((origin) => origin.length > 0) || 'origin');
  settle();
});

test('ORDER BY, LIMIT and expressions', () => {
  const measured = impact.filter((row) => row.before !== null);
  ok('order by position + desc', 'SELECT skill, years FROM skills ORDER BY 2 DESC, 1 LIMIT 3', (r) => eq(col(r, 'skill'), ['Python', 'CI/CD', 'Cloud modernization']));
  ok('order nulls first', 'SELECT id, before FROM impact ORDER BY before, id LIMIT 2', (r) =>
    eq(r.rows, impact.filter((row) => row.before === null).slice(0, 2).map((row) => [row.id, null])));
  ok('order nulls last desc', `SELECT id FROM impact ORDER BY before DESC LIMIT ${measured.length}`, (r) =>
    eq(col(r, 'id'), [...measured].sort((a, b) => b.before - a.before).map((row) => row.id)));
  ok('limit offset', 'SELECT id FROM impact ORDER BY id LIMIT 3 OFFSET 2', (r) => eq(col(r, 'id'), [3, 4, 5]));
  ok('limit a, b', 'SELECT id FROM impact ORDER BY id LIMIT 2, 3', (r) => eq(col(r, 'id'), [3, 4, 5]));
  ok('limit 0', 'SELECT id FROM impact LIMIT 0', (r) => (r.rows.length === 0 && r.columns.length === 1) || 'shape');
  ok('arithmetic', 'SELECT what, before / after AS times, before - after AS fewer FROM impact WHERE before IS NOT NULL ORDER BY id', (r) =>
    eq(r.rows, measured.map((row) => [row.what, row.after === 0 ? null : row.before / row.after, row.before - row.after])));
  ok('unary minus, precedence', 'SELECT 2 + 3 * 4 AS a, -(2 + 3) AS b, 7 % 4 AS c, ROUND(10 / 4, 1) AS d', (r) => eq(r.rows, [[14, -5, 3, 2.5]]));
  ok('concat', "SELECT org || ' (' || kind || ')' AS label FROM roles WHERE id = 'tr'", (r) => eq(r.rows, [['Thomson Reuters (role)']]));
  ok('functions', "SELECT UPPER(id), LOWER(org), LENGTH(id), SUBSTR(start, 1, 4), COALESCE(end, 'present') FROM roles WHERE id = 'zubie'", (r) => eq(r.rows, [['ZUBIE', 'zubie', 5, '2025', 'present']]));
  ok('comments', "-- where has he worked\nSELECT org /* inline */ FROM roles -- trailing\nWHERE kind = 'role';", (r) => r.rows.length === roles.filter((row) => row.kind === 'role').length || 'rows');
  ok('alias without AS', 'SELECT org employer FROM roles LIMIT 1', (r) => eq(r.columns[0].name, 'employer'));
  ok('column label of expression', 'SELECT COUNT(*), years * 2 FROM skills GROUP BY years ORDER BY years LIMIT 1', (r) => eq(r.columns.map((c) => c.name), ['COUNT(*)', 'years * 2']));
  ok('number type inference', 'SELECT skill, years FROM skills LIMIT 1', (r) => eq(r.columns.map((c) => c.type), ['text', 'number']));
  ok('null column keeps declared type', 'SELECT before FROM impact WHERE id = 1', (r) => eq(r.columns[0].type, 'number'));
  ok('a year column compares as a number', 'SELECT COUNT(*) FROM impact WHERE year >= 2024', (r) => eq(r.rows[0], [impact.filter((row) => row.year !== null && row.year >= 2024).length]));
  ok('no from', "SELECT 1 + 1 AS two, 'a' || 'b' AS ab", (r) => eq(r.rows, [[2, 'ab']]));
  ok('origins', 'SELECT what FROM impact WHERE before = 360', (r) => (r.origins[0][0].table === 'impact' && r.origins[0][0].row === impact.find((row) => row.before === 360)) || 'origin');
  ok('testimonials hired', "SELECT name FROM testimonials WHERE quote LIKE '%hired%'", (r) => eq(col(r, 'name'), ['Dave Wallraff']));
  settle();
});

test('SHOW TABLES, DESCRIBE and HELP', () => {
  ok('show tables', 'SHOW TABLES;', (r) => eq(col(r, 'table'), ['roles', 'impact', 'skills', 'credentials', 'testimonials']));
  ok('describe', 'DESCRIBE impact', (r) => r.rows.length === DB.tables.impact.columns.length || 'rows');
  ok('desc shorthand', 'desc skills;', (r) => r.rows.length === 3 || 'rows');
  ok('help', 'help', (r) => r.rows.length > 10 || 'rows');
  // Every example HELP prints must run.
  for (const [clause, example] of run('HELP', DB).rows) ok(`help: ${clause}`, example, (r) => r.columns.length > 0 || 'cols');
  settle();
});

test('a query that cannot run says why, and where', () => {
  bad('empty', '   ', /no query/);
  bad('only comment', '-- nothing', /no query/);
  bad('insert', "INSERT INTO roles VALUES ('x')", /read-only/);
  bad('update', "update roles set org = 'x'", /read-only/);
  bad('delete', 'DELETE FROM impact', /read-only/);
  bad('drop', 'DROP TABLE roles;', /read-only/);
  bad('bobby tables', 'SELECT * FROM roles; DROP TABLE roles;', /Nice try.*read-only/);
  bad('two statements', 'SELECT 1; SELECT 2', /One statement/);
  bad('typo select', 'SELCT * FROM roles', /starts with SELECT/, /SELECT/);
  bad('garbage start', 'hello there', /starts with SELECT/);
  bad('unknown table', 'SELECT * FROM role', /no table called "role"/, /roles/);
  bad('unknown table far', 'SELECT * FROM jobs', /no table called "jobs"/, /tables are/);
  bad('unknown column', 'SELECT orgg FROM roles', /no column "orgg"/, /org/);
  bad('synonym column', 'SELECT company FROM roles', /no column "company"/, /"org"/);
  bad('column of another table', 'SELECT years FROM roles', /no column "years"/, /skills/);
  bad('unknown qualified column', 'SELECT r.nope FROM roles r', /roles table has no column "nope"/);
  bad('unknown qualifier', 'SELECT x.org FROM roles r', /no table or short name "x"/, /roles \(as r\)/);
  bad('ambiguous', 'SELECT id FROM impact i JOIN roles r ON i.role = r.id', /column of both i and r/, /i\.id/);
  bad('missing from table', 'SELECT * FROM', /FROM needs a table name/, /roles/);
  bad('nothing selected', 'SELECT FROM roles', /needs to know what to return/);
  bad('trailing comma', 'SELECT org, FROM roles', /before FROM/);
  bad('missing comma', 'SELECT org title sector FROM roles', /did not expect "sector"/, /comma/);
  bad('unterminated string', "SELECT * FROM roles WHERE org = 'Zubie", /never closes/);
  bad('equals null', 'SELECT * FROM roles WHERE end = NULL', /Nothing equals NULL/, /IS NULL/);
  bad('is something', "SELECT * FROM roles WHERE org IS 'Zubie'", /IS checks for NULL/);
  bad('aggregate in where', 'SELECT area FROM impact WHERE COUNT(*) > 1', /cannot be used in WHERE/, /HAVING/);
  bad('nested aggregate', 'SELECT SUM(COUNT(*)) FROM impact', /cannot sit inside/);
  bad('sum of text', 'SELECT SUM(org) FROM roles', /needs numbers/);
  bad('math on text', 'SELECT org + 1 FROM roles', /needs numbers/);
  bad('unknown function', 'SELECT CONCAT(org, title) FROM roles', /no function called CONCAT/);
  bad('function typo', 'SELECT COUNTT(*) FROM roles', /no function called COUNTT/, /COUNT/);
  bad('arity', 'SELECT LOWER(org, title) FROM roles', /takes 1 argument/);
  bad('sum star', 'SELECT SUM(*) FROM skills', /nothing to work on/);
  bad('join without on', 'SELECT * FROM impact JOIN roles', /needs an ON/);
  bad('comma join', 'SELECT * FROM impact, roles', /not a comma/);
  bad('where out of order', "SELECT area, COUNT(*) FROM impact GROUP BY area WHERE area = 'x'", /WHERE is out of place/, /order is SELECT/);
  bad('limit text', "SELECT * FROM roles LIMIT 'five'", /LIMIT needs a whole number/);
  bad('limit fraction', 'SELECT * FROM roles LIMIT 2.5', /LIMIT needs a whole number/);
  bad('order by position out of range', 'SELECT org FROM roles ORDER BY 3', /points at column 3/);
  bad('open paren', 'SELECT (1 + 2 FROM roles', /still open/);
  bad('in empty', 'SELECT * FROM roles WHERE id IN ()', /list after IN is empty/);
  bad('in no paren', "SELECT * FROM roles WHERE id IN 'x'", /IN needs a list/);
  bad('between half', 'SELECT * FROM skills WHERE years BETWEEN 3', /BETWEEN needs two ends/);
  bad('stray star', 'SELECT org FROM roles WHERE * = 1', /every column/);
  bad('subquery', 'SELECT * FROM roles WHERE id IN (SELECT role FROM impact)', /expected a column or a value before SELECT|inside a query/);
  bad('weird char', 'SELECT org FROM roles WHERE id = #1', /cannot read the character/);
  bad('group by total', 'SELECT area, COUNT(*) AS n FROM impact GROUP BY n', /cannot use a total/);
  bad('duplicate alias', 'SELECT * FROM roles a JOIN impact a ON a.id = a.role', /Two tables answer to "a"/);
  bad('star no from', 'SELECT *', /no table to take them from/);
  bad('column no from', 'SELECT org', /needs a table to come from/);
  bad('dangling where', 'SELECT * FROM roles WHERE', /stops where I expected/);
  bad('describe nothing', 'DESCRIBE', /needs a table name/);
  bad('describe unknown', 'DESCRIBE skill', /no table called "skill"/, /skills/);
  bad('show other', 'SHOW DATABASES', /SHOW TABLES is the one SHOW/);
  bad('open comment', 'SELECT 1 /* never', /comment never closes/);
  settle();
});

test('a join that ties nothing together is refused before it is built', () => {
  // Each of these multiplied its tables into millions of rows and stopped the
  // page, or ran it out of memory. Now each is turned back at once.
  const runaway = [
    'SELECT COUNT(*) FROM impact a JOIN impact b ON 1=1 JOIN impact c ON 1=1 JOIN roles d ON 1=1',
    'SELECT COUNT(*) FROM impact a JOIN impact b ON 1=1 JOIN impact c ON 1=1',
    'SELECT * FROM impact a JOIN impact b ON 1=1 JOIN impact c ON 1=1 LIMIT 1',
    'SELECT COUNT(*) FROM impact a JOIN impact b ON 1=1 JOIN roles r ON 1=1 JOIN skills s ON 1=1',
    'SELECT COUNT(*) FROM impact a LEFT JOIN impact b ON 1=1 LEFT JOIN impact c ON 1=0 LEFT JOIN impact d ON 1=0',
  ];
  for (const sql of runaway) {
    const started = performance.now();
    bad(`runaway: ${sql}`, sql, /pairs of rows|still growing/, /Tie the tables together in ON/);
    const took = performance.now() - started;
    if (took > 2000) failures.push(`runaway: ${sql} took ${Math.round(took)} ms to be refused`);
  }
  bad('too many pairs says how many', 'SELECT 1 FROM impact a JOIN impact b ON 1=1 JOIN impact c ON 1=1', new RegExp(`${(impact.length ** 2 + impact.length ** 3).toLocaleString('en-US')} pairs of rows`));
  // A join the tables can carry still runs, whole.
  ok('two tables, every pair', 'SELECT COUNT(*) FROM impact a JOIN impact b ON 1=1', (r) => eq(r.rows[0], [impact.length ** 2]));
  ok('two tables, every pair, as rows', 'SELECT a.id, b.id FROM impact a JOIN impact b ON 1=1', (r) => r.rows.length === impact.length ** 2 || 'rows');
  const vouched = count(DB.tables.testimonials.rows, (row) => row.org);
  ok('three tables, tied together', 'SELECT COUNT(*) FROM impact i JOIN roles r ON i.role = r.id JOIN testimonials t ON t.org = r.org', (r) =>
    eq(r.rows[0], [impact.reduce((sum, row) => sum + (vouched.get(orgOf[row.role]) ?? 0), 0)]));
  ok('a table joined to itself, tied together', 'SELECT COUNT(*) FROM skills a JOIN skills b ON a.category = b.category JOIN skills c ON b.category = c.category', (r) =>
    eq(r.rows[0], [[...count(skills, (row) => row.category).values()].reduce((sum, n) => sum + n ** 3, 0)]));
  ok('every table at once, tied together', 'SELECT COUNT(*) FROM impact i JOIN roles r ON i.role = r.id LEFT JOIN testimonials t ON t.org = r.org LEFT JOIN skills s ON s.skill = i.area LEFT JOIN credentials c ON c.issuer = r.org', (r) =>
    r.rows[0][0] >= impact.length || 'rows');
  settle();
});

test('a column beside a total has to be one the rows were grouped by', () => {
  // Challenge 3 with its GROUP BY forgotten used to answer "Traxii, 101".
  bad('forgotten group by', 'SELECT r.org, COUNT(*) FROM impact i JOIN roles r ON i.role = r.id', /"r\.org" stands beside a total of every row/, /GROUP BY r\.org/);
  bad('min beside a column', 'SELECT skill, MIN(years) FROM skills', /"skill" stands beside a total/, /GROUP BY skill/);
  bad('max beside a column', 'SELECT org, MAX(start) FROM roles', /"org" stands beside a total/, /GROUP BY org/);
  bad('star beside a total', 'SELECT *, COUNT(*) FROM skills', /stands beside a total/, /GROUP BY/);
  bad('total in order by only', 'SELECT org FROM roles ORDER BY COUNT(*)', /"org" stands beside a total/);
  bad('not in the group by', 'SELECT area, what, COUNT(*) FROM impact GROUP BY area', /"what" is not in the GROUP BY/, /MIN\(what\) or MAX\(what\)/);
  bad('star with group by', 'SELECT * FROM impact GROUP BY role', /"id" is not in the GROUP BY/);
  bad('having on an ungrouped column', 'SELECT role, COUNT(*) FROM impact GROUP BY role HAVING id > 50', /"id" is not in the GROUP BY/, /use WHERE/);
  bad('order by an ungrouped column', 'SELECT kind, COUNT(*) FROM roles GROUP BY kind ORDER BY start', /"start" is not in the GROUP BY/);
  bad('grouped by something else', 'SELECT kind FROM roles GROUP BY LOWER(org)', /"kind" is not in the GROUP BY/);
  bad('having used as where', "SELECT org FROM roles HAVING org = 'Zubie'", /HAVING filters groups/, /use WHERE/);
  // What was grouped by may be shown, however it was written.
  ok('grouped column inside an expression', 'SELECT UPPER(kind), COUNT(*) FROM roles GROUP BY kind ORDER BY kind', (r) => eq(col(r, 'UPPER(kind)'), ['COMMUNITY', 'FACTORY', 'PROJECT', 'ROLE']));
  ok('grouped expression', 'SELECT LOWER(kind), COUNT(*) FROM roles GROUP BY LOWER(kind) ORDER BY 1', (r) => eq(col(r, 'LOWER(kind)'), ['community', 'factory', 'project', 'role']));
  ok('grouped expression, typed another way', 'SELECT years % 2 AS odd, COUNT(*) FROM skills s GROUP BY s.years % 2 ORDER BY odd', (r) =>
    eq(r.rows, [0, 1].map((odd) => [odd, skills.filter((row) => row.years % 2 === odd).length])));
  ok('grouped by alias', 'SELECT SUBSTR(start, 1, 4) AS began, COUNT(*) FROM roles WHERE start IS NOT NULL GROUP BY began ORDER BY began', (r) =>
    eq(col(r, 'began'), [...new Set(roles.filter((row) => row.start !== null).map((row) => row.start.slice(0, 4)))].sort()));
  ok('grouped by position', 'SELECT kind, COUNT(*) FROM roles GROUP BY 1 ORDER BY 1', (r) => eq(col(r, 'kind'), ['community', 'factory', 'project', 'role']));
  ok('qualified one way, bare the other', 'SELECT org, COUNT(*) FROM impact i JOIN roles r ON i.role = r.id GROUP BY r.org ORDER BY r.org', (r) =>
    r.rows.length === roles.length || 'rows');
  // Grouping by a table's key settles the rest of that table's columns.
  ok('grouped by the key', 'SELECT r.org, r.title, COUNT(i.id) AS results FROM roles r LEFT JOIN impact i ON i.role = r.id GROUP BY r.id ORDER BY r.id', (r) =>
    eq(r.rows, [...roles].sort((a, b) => (a.id < b.id ? -1 : 1)).map((row) => [row.org, row.title, impact.filter((entry) => entry.role === row.id).length])));
  bad('the key of one table does not settle another', 'SELECT r.org, i.what FROM roles r JOIN impact i ON i.role = r.id GROUP BY r.id', /"i\.what" is not in the GROUP BY/);
  // No column outside a total, nothing to refuse.
  ok('totals alone', 'SELECT COUNT(*), MAX(years), 1 + 1 FROM skills', (r) => eq(r.rows, [[skills.length, Math.max(...skills.map((row) => row.years)), 2]]));
  ok('a total over no rows', 'SELECT COUNT(*) FROM roles WHERE 1 = 0', (r) => eq(r.rows, [[0]]));
  bad('group by position on a total', 'SELECT category, COUNT(*) FROM skills GROUP BY 2', /GROUP BY 2 points at a total/, /Group by a column/);
  bad('group by position on a total, alone', 'SELECT COUNT(*) FROM roles GROUP BY 1', /GROUP BY 1 points at a total/);
  settle();
});

test('joins and set operations this console does not do are refused by name', () => {
  const skillsOnFile = skills.length;
  // RIGHT used to be read as a short name for the table before it, and the
  // query ran as an inner join.
  bad('right join', 'SELECT skills.skill, impact.what FROM impact RIGHT JOIN skills ON impact.area = skills.skill', /RIGHT JOIN is not one of the joins/, /LEFT JOIN/);
  bad('right outer join, with short names', 'SELECT s.skill FROM impact i RIGHT OUTER JOIN skills s ON i.area = s.skill', /RIGHT JOIN is not one of the joins/);
  bad('full join', 'SELECT COUNT(*) FROM impact FULL JOIN skills ON impact.area = skills.skill', /FULL JOIN is not one of the joins/, /LEFT JOIN/);
  bad('full outer join', 'SELECT COUNT(*) FROM impact i FULL OUTER JOIN skills s ON i.area = s.skill', /FULL JOIN is not one of the joins/);
  bad('cross join', 'SELECT COUNT(*) FROM roles CROSS JOIN impact', /CROSS JOIN pairs every row with every row/, /JOIN roles ON/);
  bad('cross join with on', 'SELECT COUNT(*) FROM roles CROSS JOIN impact ON 1 = 1', /CROSS JOIN pairs every row with every row/);
  bad('natural join', 'SELECT COUNT(*) FROM roles NATURAL JOIN impact', /NATURAL JOIN leaves the matching columns unsaid/, /JOIN roles ON/);
  bad('using', 'SELECT COUNT(*) FROM roles JOIN impact USING (id)', /USING is not read here/, /with ON/);
  bad('using, with short names', 'SELECT COUNT(*) FROM roles r JOIN impact i USING (id)', /USING is not read here/);
  bad('union', "SELECT org FROM roles WHERE id = 'zubie' UNION SELECT org FROM roles", /UNION puts two queries together/, /on its own/);
  bad('union straight after a table', 'SELECT org FROM roles UNION SELECT name FROM testimonials', /UNION puts two queries together/);
  bad('union with no table', 'SELECT 1 UNION SELECT 2', /UNION puts two queries together/);
  bad('except', 'SELECT org FROM roles EXCEPT SELECT org FROM testimonials', /EXCEPT puts two queries together/);
  bad('intersect', 'SELECT org FROM roles INTERSECT SELECT org FROM testimonials', /INTERSECT puts two queries together/);
  // The join that was meant is one swap away, and returns every skill.
  ok('the left join it points to', 'SELECT skills.skill, impact.what FROM skills LEFT JOIN impact ON impact.area = skills.skill', (r) =>
    (new Set(col(r, 'skill')).size === skillsOnFile && r.rows.some((row) => row[1] === null)) || 'not every skill');
  // A short name is still any other word, and these words too when AS says so.
  ok('short name without AS', 'SELECT r.org FROM roles r LIMIT 1', (r) => r.rows.length === 1 || 'rows');
  ok('one of the words, given with AS', 'SELECT full.org FROM roles AS full LIMIT 1', (r) => r.rows.length === 1 || 'rows');
  ok('one of the words, as a column name', 'SELECT org right FROM roles LIMIT 1', (r) => eq(r.columns[0].name, 'right'));
  settle();
});

test('BETWEEN with a NULL end, DISTINCT without regard to case, and numbers that are numbers', () => {
  // value BETWEEN low AND high is value >= low AND value <= high, and one half
  // that is plainly false settles it whatever the other half is.
  const outside = impact.filter((row) => row.after !== null && ((row.before !== null && row.after < row.before) || row.after > 100));
  ok('not between, one end NULL', 'SELECT id FROM impact WHERE after NOT BETWEEN before AND 100 ORDER BY id', (r) =>
    outside.length > 1 ? eq(col(r, 'id'), outside.map((row) => row.id)) : 'the data no longer tests this');
  ok('the same, spelled out', 'SELECT id FROM impact WHERE NOT (after >= before AND after <= 100) ORDER BY id', (r) => eq(col(r, 'id'), outside.map((row) => row.id)));
  ok('between, one end NULL', 'SELECT COUNT(*) FROM impact WHERE after BETWEEN before AND 100', (r) =>
    eq(r.rows[0], [impact.filter((row) => row.before !== null && row.after !== null && row.after >= row.before && row.after <= 100).length]));
  ok('three-valued, value by value', 'SELECT 5 BETWEEN NULL AND 3, 5 NOT BETWEEN NULL AND 3, 5 BETWEEN 9 AND NULL, 5 NOT BETWEEN 9 AND NULL, 5 BETWEEN 1 AND NULL, 5 NOT BETWEEN 1 AND NULL, NULL BETWEEN 1 AND 2, 5 BETWEEN 1 AND 9, 5 NOT BETWEEN 1 AND 9', (r) =>
    eq(r.rows, [[false, true, false, true, null, null, null, true, false]]));

  const seconds = new Set(skills.map((row) => row.skill.slice(1, 2).toLowerCase()));
  const bothCases = new Set(skills.map((row) => row.skill.slice(1, 2))).size > seconds.size;
  ok('distinct ignores case', 'SELECT DISTINCT SUBSTR(skill, 2, 1) FROM skills', (r) =>
    bothCases ? eq(r.rows.length, seconds.size) : 'the data no longer has a letter in both cases');
  ok('and agrees with count distinct', 'SELECT COUNT(DISTINCT SUBSTR(skill, 2, 1)) FROM skills', (r) => eq(r.rows[0], [seconds.size]));
  ok('distinct keeps what differs', 'SELECT DISTINCT category FROM skills', (r) => eq(r.rows.length, new Set(skills.map((row) => row.category)).size));

  // 1e3 used to come back as the number 1 in a column called e3.
  bad('exponent', 'SELECT 1e3', /cannot read 1e3 as a number/, /plain digits/);
  bad('exponent with a fraction', 'SELECT 2.5e1 FROM skills', /cannot read 2\.5e1 as a number/);
  bad('hexadecimal', 'SELECT 0x10', /cannot read 0x10 as a number/);
  bad('exponent in a condition', 'SELECT * FROM impact WHERE after > 1e4', /cannot read 1e4 as a number/);
  bad('a name run into a number', 'SELECT 5years FROM skills', /cannot read 5years as a number/, /leave a space/);
  ok('a number, then a name', 'SELECT 5 years FROM skills LIMIT 1', (r) => (eq(r.columns[0].name, 'years') === true && eq(r.rows, [[5]])) || 'alias');
  ok('names with digits in them', 'SELECT years AS y2, years * 2 AS x10 FROM skills LIMIT 1', (r) => eq(r.columns.map((c) => c.name), ['y2', 'x10']));
  // The editor paints a half-typed query with the forgiving scanner, which still never throws.
  for (const text of ['SELECT 1e3', 'SELECT 0x10 FROM', '5years']) scan(text, { lenient: true });
  settle();
});

test('each column of an answer says which table column it was read from', () => {
  const from = (sql) => run(sql, DB).columns.map((column) => column.column ?? null);
  assert.deepEqual(from('SELECT year, year AS y, MAX(year), year + 1, after AS year, after - before, COUNT(*), 2026 FROM impact GROUP BY year, after, before'), [
    'year', 'year', 'year', 'year', 'after', null, null, null,
  ]);
  assert.deepEqual(from('SELECT * FROM skills'), ['skill', 'category', 'years']);
  assert.deepEqual(from('SHOW TABLES'), [null, null, null, null]);
});

test('nothing a visitor types can crash the engine', () => {
  const words = ['SELECT', 'FROM', 'WHERE', 'roles', 'impact', 'org', 'id', '*', ',', '(', ')', "'x'", '1', '=', 'AND', 'OR', 'NOT', 'LIKE', 'IN', 'GROUP', 'BY', 'ORDER', 'LIMIT', 'JOIN', 'ON', 'COUNT', 'IS', 'NULL', '.', ';', '-', '/', 'AS', 'DISTINCT', 'HAVING', 'BETWEEN', 'DESC', '||', '%', 'r', 'i', 'years', 'year', 'skills', '"', "'"];
  let seed = 12345;
  const random = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const crashes = [];
  for (let n = 0; n < 20000; n += 1) {
    const length = 1 + Math.floor(random() * 14);
    const sql = `SELECT ${Array.from({ length }, () => words[Math.floor(random() * words.length)]).join(' ')}`;
    try {
      run(sql, DB);
    } catch (error) {
      if (!(error instanceof SqlError) && crashes.length < 5) crashes.push(`${sql} -> ${error.message}`);
    }
  }
  assert.deepEqual(crashes, []);
  // The forgiving scanner behind the editor's colours never throws either.
  for (const text of ["SELECT 'open", 'SELECT "open', 'SELECT /* open', 'SELECT # ? @', '']) scan(text, { lenient: true });
});
