import { DB } from './tables.js';

// Saved queries: the questions a hiring manager tends to ask, already written.
// The first one runs when the console opens. Each has its own address:
// #/record/console/<id> (and #/record/<id>, which is where they lived before
// the floor had two sites). The story on the other side of the floor answers
// its questions with these same queries, so the two can never disagree.
export const SAVED = [
  {
    id: 'worked',
    label: 'Where have you worked?',
    sql: `-- Where have you worked, and when?
SELECT org, title, kind, start, end
FROM roles
ORDER BY start DESC;`,
  },
  {
    id: 'headline',
    label: 'What changed because you were there?',
    sql: `-- What changed because you were there?
-- The results counted in money, hours or percent, or measured before and after.
SELECT i.what, i.before, i.after, i.unit, i.metric, r.org, i.result
FROM impact i
JOIN roles r ON i.role = r.id
WHERE i.before IS NOT NULL
   OR i.unit IN ('USD/year', 'USD/month', 'hours/year', 'hours', 'percent')
ORDER BY r.start DESC, i.id;`,
  },
  {
    id: 'changed',
    label: 'What can you put a number on?',
    sql: `-- Which results come with a figure?
SELECT r.org, i.what, i.metric, i.before, i.after, i.unit
FROM impact i
JOIN roles r ON i.role = r.id
WHERE i.after IS NOT NULL
ORDER BY r.start DESC, i.id;`,
  },
  {
    id: 'harness',
    label: 'The agent-harness work',
    sql: `-- What is the agent-harness work?
SELECT r.org, i.what, i.result
FROM impact i
JOIN roles r ON i.role = r.id
WHERE i.area = 'Agent harness'
ORDER BY i.id;`,
  },
  {
    id: 'enablement',
    label: 'AI enablement',
    sql: `-- How do you bring AI into a team, and keep it safe?
SELECT r.org, i.what, i.result
FROM impact i
JOIN roles r ON i.role = r.id
WHERE i.area IN ('AI enablement', 'AI')
ORDER BY i.id;`,
  },
  {
    id: 'reliability',
    label: 'The reliability work',
    sql: `-- Show me the reliability work.
SELECT r.org, i.what, i.result
FROM impact i
JOIN roles r ON i.role = r.id
WHERE i.area = 'Reliability'
ORDER BY r.start DESC, i.id;`,
  },
  {
    id: 'platform',
    label: 'Platform and cost',
    sql: `-- And the platform work, and what it saved?
SELECT r.org, i.area, i.what, i.result
FROM impact i
JOIN roles r ON i.role = r.id
WHERE i.area IN ('Platform', 'FinOps')
ORDER BY r.start DESC, i.id;`,
  },
  {
    id: 'areas',
    label: 'Results by area',
    sql: `-- Where do the results fall?
SELECT area, COUNT(*) AS results
FROM impact
GROUP BY area
ORDER BY results DESC, area;`,
  },
  {
    id: 'skills',
    label: 'Skills, by years',
    sql: `-- Which skills, and for how many years?
SELECT skill, category, years
FROM skills
ORDER BY years DESC, skill;`,
  },
  {
    id: 'stack',
    label: 'Stack at each stop',
    sql: `-- What did you build with at each stop?
SELECT org, stack
FROM roles
ORDER BY start DESC;`,
  },
  {
    id: 'credentials',
    label: 'Degree and certification',
    sql: `-- What is on paper?
SELECT name, issuer, detail
FROM credentials;`,
  },
  {
    id: 'vouch',
    label: 'Who vouches for you?',
    sql: `-- Who vouches for you?
SELECT name, title, org, quote
FROM testimonials;`,
  },
  {
    id: 'help',
    label: 'What can I type?',
    sql: `-- What does this console understand?
HELP;`,
  },
];

// The saved views under the console. Each is drawn from the rows its query
// returns, so the query shown above a chart is the one that made it.
export const VIEWS = {
  // The factories for other companies have no dates on record, so they are not
  // on the timeline.
  timeline: 'SELECT id, org, title, kind, start, end FROM roles WHERE start IS NOT NULL ORDER BY start;',
  skills: 'SELECT category, skill, years FROM skills ORDER BY category, years DESC, skill;',
  pairs:
    'SELECT r.org, i.what, i.metric, i.before, i.after, i.unit FROM impact i JOIN roles r ON i.role = r.id WHERE i.before IS NOT NULL AND i.after IS NOT NULL ORDER BY i.id;',
  stops:
    'SELECT r.org, COUNT(*) AS results FROM impact i JOIN roles r ON i.role = r.id GROUP BY r.org ORDER BY results DESC, r.org;',
  credentials: 'SELECT name, issuer, detail FROM credentials;',
  testimonials: 'SELECT name, title, org, quote FROM testimonials;',
};

// Breaks a one-line query at its clauses, for loading a view into the editor.
export function pretty(sql) {
  return sql.replace(/\s+(FROM|JOIN|LEFT JOIN|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT)\s/g, '\n$1 ');
}

// A value written as SQL text: quotes around it, and any quote inside doubled.
export const quoted = (value) => `'${String(value).replace(/'/g, "''")}'`;

// The conditions the filters of "Every result on file" add: an area, a stop,
// both or neither.
const narrowed = (area, org) => {
  const conditions = [];
  if (area) conditions.push(`i.area = ${quoted(area)}`);
  if (org) conditions.push(`r.org = ${quoted(org)}`);
  return conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
};

export function resultsQuery(area, org) {
  return `SELECT i.area, i.what, i.result, r.org FROM impact i JOIN roles r ON i.role = r.id${narrowed(area, org)} ORDER BY i.id;`;
}

// How many results each value of one filter holds, given the other. `by` is
// 'area' or 'org'.
export function tallyQuery(by, area, org) {
  const column = by === 'org' ? 'r.org' : 'i.area';
  const where = by === 'org' ? narrowed(area, null) : narrowed(null, org);
  return `SELECT ${column}, COUNT(*) AS results FROM impact i JOIN roles r ON i.role = r.id${where} GROUP BY ${column} ORDER BY results DESC, ${column};`;
}

// ---- challenges -------------------------------------------------------------
//
// A challenge is solved when the rows a visitor's query returns are the right
// ones, however the query was written. Each check reads the answer out of the
// data, so nothing here repeats a fact.

const impact = DB.tables.impact.rows;
const roles = DB.tables.roles.rows;
const skills = DB.tables.skills.rows;
const testimonials = DB.tables.testimonials.rows;

const from = (result, index, table) =>
  result.origins[index].filter((origin) => origin.table === table).map((origin) => origin.row);

const holds = (row, value) =>
  row.some((cell) => cell !== null && String(cell).toLowerCase() === String(value).toLowerCase());

const sameSet = (left, right) => left.length === right.length && left.every((entry) => right.includes(entry));

const paired = impact.filter((row) => row.before !== null && row.after !== null);
const mostYears = Math.max(...skills.map((row) => row.years));
const longest = skills.filter((row) => row.years === mostYears);
const hiring = testimonials.filter((row) => /\bhired\b/i.test(row.quote));
const perRole = new Map();
for (const row of impact) perRole.set(row.role, (perRole.get(row.role) ?? 0) + 1);

export const CHALLENGES = [
  {
    id: 'gate',
    ask: 'Find the one result that turned six minutes into thirty seconds.',
    hint: 'impact keeps both sides of a measured change in before and after. This one is counted in seconds.',
    answer: `SELECT what, result
FROM impact
WHERE before = 360 AND after = 30;`,
    check: (result) => {
      if (result.rows.length !== 1) return false;
      const rows = from(result, 0, 'impact');
      return rows.length === 1 && rows[0].before === 360 && rows[0].after === 30;
    },
  },
  {
    id: 'pairs',
    ask: 'List only the results that have both a before and an after.',
    hint: 'A figure that was never recorded is NULL, and NULL is tested with IS NOT NULL.',
    answer: `SELECT what, before, after, unit
FROM impact
WHERE before IS NOT NULL AND after IS NOT NULL;`,
    check: (result) => {
      if (result.rows.length !== paired.length) return false;
      const ids = [];
      for (let index = 0; index < result.rows.length; index += 1) {
        const rows = from(result, index, 'impact');
        if (rows.length !== 1) return false;
        ids.push(rows[0].id);
      }
      return sameSet(ids, paired.map((row) => row.id));
    },
  },
  {
    id: 'per-org',
    ask: 'Count the results for each organization.',
    hint: 'impact.role points at roles.id. JOIN the two, then GROUP BY the organization.',
    answer: `SELECT r.org, COUNT(*) AS results
FROM impact i
JOIN roles r ON i.role = r.id
GROUP BY r.org
ORDER BY results DESC, r.org;`,
    check: (result) => {
      if (result.rows.length !== perRole.size) return false;
      return [...perRole].every(([id, total]) => {
        const org = roles.find((row) => row.id === id).org;
        return result.rows.some((row) => (holds(row, org) || holds(row, id)) && row.includes(total));
      });
    },
  },
  {
    id: 'longest',
    ask: 'Return the single skill with the most years behind it.',
    hint: 'ORDER BY … DESC puts the largest first, and LIMIT 1 keeps one row.',
    answer: `SELECT skill, years
FROM skills
ORDER BY years DESC
LIMIT 1;`,
    check: (result) => result.rows.length === 1 && longest.some((row) => holds(result.rows[0], row.skill)),
  },
  {
    id: 'hired',
    ask: 'One recommendation was written by the person who hired me. Return that one row.',
    hint: "LIKE searches inside text, and % stands for anything: quote LIKE '%hired%'.",
    answer: `SELECT name, title, org
FROM testimonials
WHERE quote LIKE '%hired%';`,
    check: (result) => {
      if (result.rows.length !== 1 || hiring.length !== 1) return false;
      const rows = from(result, 0, 'testimonials');
      return rows.length === 1 && rows[0] === hiring[0];
    },
  },
];
