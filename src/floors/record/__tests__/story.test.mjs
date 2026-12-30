import test from 'node:test';
import assert from 'node:assert/strict';
import { execute } from '../execute.js';
import { CHALLENGE_COUNT, LESSON_SAVED, LESSON_STEPS, LESSON_TABLE, ORDERS, lessonCategories, lessonClauses, lessonQuery } from '../lesson.js';
import { present } from '../present.js';
import { CHALLENGES, SAVED } from '../queries.js';
import { CONSOLE, consolePath, readRoute } from '../route.js';
import { STORY_IDS, readStory } from '../story.js';
import { DB } from '../tables.js';

// The story and its lesson: the nontechnical side of the floor. Its figures
// are not typed in. Each is read out of an answer of the engine, and these
// tests hold it to that.

const answer = (sql) => {
  const outcome = execute(sql);
  assert.ok(outcome.ok, `${sql}\n${outcome.ok ? '' : outcome.error.message}`);
  return outcome.result;
};
const one = (sql) => answer(sql).rows[0][0];

test('every chapter of the story is a saved query of the console, run by the same engine', () => {
  const story = readStory();
  assert.deepEqual(story.map((chapter) => chapter.id), STORY_IDS);
  assert.ok(story.length >= 5);
  for (const chapter of story) {
    const saved = SAVED.find((entry) => entry.id === chapter.id);
    assert.ok(saved, `${chapter.id} is not a saved query`);
    assert.equal(chapter.sql, saved.sql, chapter.id);
    // The chapter's answer is the engine's answer to that query, cell for cell.
    const again = answer(saved.sql);
    assert.deepEqual(chapter.outcome.result.rows, again.rows, chapter.id);
    assert.deepEqual(chapter.outcome.result.columns, again.columns, chapter.id);
    assert.equal(chapter.rows, again.rows.length, chapter.id);
    // And its plate is the one the console's Display view would draw.
    assert.deepEqual(chapter.plate, present(again), chapter.id);
    assert.notEqual(chapter.plate.kind, 'none', chapter.id);
    assert.ok(chapter.question.endsWith('?'), `${chapter.id}: ${chapter.question}`);
  }
});

test('the link under a chapter opens the console on the query that answered it', () => {
  for (const chapter of readStory()) {
    assert.deepEqual(readRoute(consolePath(chapter.id)), { site: CONSOLE, saved: chapter.id, display: false }, chapter.id);
  }
});

test('the figures beside the questions are read from the engine', () => {
  const story = Object.fromEntries(readStory().map((chapter) => [chapter.id, chapter]));
  const roles = one('SELECT COUNT(*) FROM roles');
  assert.equal(story.worked.rows, roles);
  assert.equal(one('SELECT MIN(start) FROM roles'), '2017-05');
  assert.equal(story.worked.preview, 'stops, the first in May 2017');

  assert.equal(story.skills.rows, one('SELECT COUNT(*) FROM skills'));
  assert.equal(story.skills.preview, `skills, the longest at ${one('SELECT MAX(years) FROM skills')} years`);

  assert.equal(story.vouch.rows, one('SELECT COUNT(*) FROM testimonials'));
  assert.equal(story.credentials.rows, one('SELECT COUNT(*) FROM credentials'));
  assert.equal(story.harness.rows, one("SELECT COUNT(*) FROM impact WHERE area = 'Agent harness'"));
  assert.equal(
    story.headline.rows,
    one("SELECT COUNT(*) FROM impact WHERE before IS NOT NULL OR unit IN ('USD/year', 'USD/month', 'hours/year', 'hours', 'percent')"),
  );
  // No preview carries a figure the answer does not hold.
  for (const chapter of Object.values(story)) {
    for (const figure of chapter.preview.match(/\d[\d,]*/g) ?? []) {
      const cells = chapter.outcome.result.rows.flat().map((value) => String(value));
      assert.ok(cells.some((cell) => cell.includes(figure.replace(/,/g, ''))), `${chapter.id}: ${figure}`);
    }
  }
});

test('the headline chapter holds the figures as the record holds them', () => {
  const chapter = readStory().find((entry) => entry.id === 'headline');
  const rows = chapter.plate.groups.flatMap((group) => group.rows);
  const impact = DB.tables.impact.rows;
  assert.equal(rows.length, chapter.rows);
  for (const row of rows) {
    const source = impact.find((entry) => entry.what === row.title);
    assert.ok(source, row.title);
    assert.equal(row.value, source.after, row.title);
    assert.equal(row.before, source.before, row.title);
    assert.equal(row.unit, source.unit, row.title);
    assert.equal(row.bodies[0].text, source.result, row.title);
  }
});

test('every state of the lesson is a real query, and its rows are the engine\'s', () => {
  const categories = lessonCategories();
  assert.deepEqual(categories, [...new Set(DB.tables[LESSON_TABLE].rows.map((row) => row.category))]);
  const skills = DB.tables[LESSON_TABLE].rows;
  assert.equal(answer(lessonQuery()).rows.length, skills.length);
  assert.equal(lessonQuery(), 'SELECT skill, category, years\nFROM skills;');
  for (const category of [null, ...categories]) {
    for (const order of [null, ...ORDERS.map((entry) => entry.id)]) {
      const sql = lessonQuery({ category, order });
      const result = answer(sql);
      const expected = skills.filter((row) => category === null || row.category === category);
      assert.equal(result.rows.length, expected.length, sql);
      assert.deepEqual(result.columns.map((column) => column.name), ['skill', 'category', 'years'], sql);
      // The rows the answer came from are rows of the table, which is how the
      // lesson knows which ones to light.
      const lit = new Set(result.origins.flat().map((origin) => origin.row));
      assert.deepEqual([...lit].sort((a, b) => skills.indexOf(a) - skills.indexOf(b)), expected, sql);
      const years = result.rows.map((row) => row[2]);
      if (order === 'desc') assert.deepEqual(years, [...years].sort((a, b) => b - a), sql);
      if (order === 'asc') assert.deepEqual(years, [...years].sort((a, b) => a - b), sql);
      // The words under the query are the query's own clauses.
      assert.equal(`${lessonClauses({ category, order }).map((clause) => clause.sql).join('\n')};`, sql);
    }
  }
  assert.equal(lessonQuery({ category: "O'Brien" }), "SELECT skill, category, years\nFROM skills\nWHERE category = 'O''Brien';");
  assert.equal(answer(lessonQuery({ category: "O'Brien" })).rows.length, 0);
});

test('the lesson is four short moves and ends by pointing at the console', () => {
  assert.equal(LESSON_STEPS.length, 4);
  for (const step of LESSON_STEPS) assert.ok(step.name && step.ask && step.term && step.means, step.id);
  assert.equal(CHALLENGE_COUNT, CHALLENGES.length);
  assert.ok(SAVED.some((entry) => entry.id === LESSON_SAVED));
  assert.equal(readRoute(consolePath(LESSON_SAVED)).saved, LESSON_SAVED);
});
