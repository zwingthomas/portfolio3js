import { execute } from './execute.js';
import { CHALLENGES, SAVED, quoted } from './queries.js';

// The lesson: how a question becomes a query, and a query an answer.
//
// Four moves on one small table, each of them a press of a button. Nothing in
// it is acted out: every state of the lesson is a real query, written here and
// run by the same engine as the console (execute.js), and the rows on screen
// are the rows that query returns. The visitor never types; what changes is
// which clauses the query has and one word in each.

export const LESSON_TABLE = 'skills';

// The saved query the lesson hands over to the console: the same table, in
// the console's own words.
export const LESSON_SAVED = SAVED.some((entry) => entry.id === 'skills') ? 'skills' : SAVED[0].id;

// How the answer can be sorted, and the word of SQL that does each.
export const ORDERS = [
  { id: 'desc', word: 'DESC', label: 'Longest first', gloss: 'the most years first' },
  { id: 'asc', word: 'ASC', label: 'Shortest first', gloss: 'the fewest years first' },
];

const orderOf = (id) => ORDERS.find((entry) => entry.id === id) ?? null;

// The query for one state of the lesson, clause by clause. Each clause has the
// SQL as it is written and the same thing in plain words; `word` is the one
// word the visitor has chosen in it.
export function lessonClauses({ category = null, order = null } = {}) {
  const clauses = [
    { id: 'select', sql: 'SELECT skill, category, years', gloss: 'show these three columns' },
    { id: 'from', sql: `FROM ${LESSON_TABLE}`, gloss: `of the rows in the table called ${LESSON_TABLE}` },
  ];
  if (category) {
    clauses.push({
      id: 'where',
      sql: `WHERE category = ${quoted(category)}`,
      word: quoted(category),
      gloss: 'keep only the rows that pass this test',
    });
  }
  const sort = orderOf(order);
  if (sort) clauses.push({ id: 'order', sql: `ORDER BY years ${sort.word}`, word: sort.word, gloss: `put ${sort.gloss}` });
  return clauses;
}

export function lessonQuery(state) {
  return `${lessonClauses(state).map((clause) => clause.sql).join('\n')};`;
}

// The values the WHERE of the lesson can test for, read from the table.
export function lessonCategories() {
  const outcome = execute(`SELECT DISTINCT category FROM ${LESSON_TABLE};`);
  return outcome.ok ? outcome.result.rows.map((row) => row[0]).filter((value) => value !== null) : [];
}

// The four moves. `term` is the piece of SQL a move adds or changes, and
// `means` says what it is in one line.
export const LESSON_STEPS = [
  {
    id: 'read',
    name: 'Read the table',
    ask: 'This query asks for three columns of every row in one table. Press Run and the table answers.',
    term: 'SELECT … FROM',
    means: 'SELECT names the columns to show, and FROM names the table to read them from.',
  },
  {
    id: 'filter',
    name: 'Keep some rows',
    ask: 'Most questions are about part of a table. Pick a category, and the query gains a test that every row has to pass.',
    term: 'WHERE',
    means: 'WHERE is that test. A row that fails it is left out of the answer.',
  },
  {
    id: 'swap',
    name: 'Change one word',
    ask: 'Now pick a different category. One word of the query changes, and the answer changes with it.',
    term: 'the word in quotes',
    means: 'Text in single quotes is a value to look for, exactly as it is written in the table.',
  },
  {
    id: 'sort',
    name: 'Put it in order',
    ask: 'An answer comes back in the order the table happens to be in, unless the query says otherwise. Choose an order.',
    term: 'ORDER BY',
    means: 'ORDER BY sorts the answer by a column. DESC is largest first, ASC is smallest first.',
  },
];

// How many challenges the console has waiting, for the line that ends the
// lesson: it points at them, so it counts them.
export const CHALLENGE_COUNT = CHALLENGES.length;
