import test from 'node:test';
import assert from 'node:assert/strict';
import { chartOf, fixedId, noteId } from '../sky.js';

const shelf = [{ id: 'one' }, { id: 'two' }];
// Newest first, as the journal lists them.
const notes = (count, steers = []) =>
  Array.from({ length: count }, (unused, index) => ({ slug: `note-${count - index}`, steers: index === 0 ? steers : [] }));

const where = (chart, id) => {
  const star = chart.stars.find((entry) => entry.id === id);
  return [star.x, star.y];
};

test('an empty journal still has its fixed stars, and no lines', () => {
  const chart = chartOf([], shelf);
  assert.deepEqual(
    chart.stars.map((star) => [star.id, star.kind]),
    [
      [fixedId('one'), 'fixed'],
      [fixedId('two'), 'fixed'],
    ],
  );
  assert.deepEqual(chart.lines, []);
});

test('every star has its own place, inside the rim', () => {
  const chart = chartOf(notes(40), shelf);
  const seen = new Set();
  for (const star of chart.stars) {
    assert.ok(Math.hypot(star.x, star.y) <= 1, `${star.id} is inside the rim`);
    const key = `${star.x.toFixed(3)},${star.y.toFixed(3)}`;
    assert.ok(!seen.has(key), `${star.id} shares a place with another star`);
    seen.add(key);
  }
  assert.equal(new Set(chart.stars.map((star) => star.id)).size, chart.stars.length);
});

test('a new note does not move the ones already there', () => {
  const before = chartOf(notes(3), shelf);
  const after = chartOf(notes(4), shelf);
  for (const slug of ['note-1', 'note-2', 'note-3']) {
    assert.deepEqual(where(after, noteId(slug)), where(before, noteId(slug)));
  }
  for (const id of ['one', 'two']) assert.deepEqual(where(after, fixedId(id)), where(before, fixedId(id)));
});

test('only the newest few notes carry their names, and one is the newest', () => {
  const chart = chartOf(notes(6), shelf);
  const named = chart.stars.filter((star) => star.kind === 'note' && star.named).map((star) => star.key);
  assert.deepEqual(named, ['note-6', 'note-5', 'note-4']);
  assert.deepEqual(
    chart.stars.filter((star) => star.newest).map((star) => star.key),
    ['note-6'],
  );
});

test('a line is drawn for each work a note steers by, and none for a work that is not on the shelf', () => {
  const chart = chartOf(notes(2, ['two', 'missing', 'one']), shelf);
  assert.deepEqual(chart.lines, [
    { from: noteId('note-2'), to: fixedId('two') },
    { from: noteId('note-2'), to: fixedId('one') },
  ]);
});
