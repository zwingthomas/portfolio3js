// node --test src/floors/machine/__tests__/metrics.test.mjs
//
// The machine room asks its own site for metrics.json and says what came
// back. These check that it only says "this build did not publish one" when
// that is what the answer means, that an answer which may be different next
// time is asked for again, and that a file in a shape the floor has not met
// is still laid out without two parts of it being taken for each other.

import test from 'node:test';
import assert from 'node:assert/strict';
import { label, layOut, readAnswer, shareRequest, show } from '../metrics.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const page = () => new Response('<!doctype html><title>The elevator</title>', { status: 200, headers: { 'content-type': 'text/html' } });

test('a file that is there and reads as JSON is ready', async () => {
  const answer = await readAnswer(json({ schema: 1, build: { commit: 'abc1234' } }));
  assert.equal(answer.status, 'ready');
  assert.deepEqual(answer.data, { schema: 1, build: { commit: 'abc1234' } });
});

test('only a 404 says the build did not publish one', async () => {
  assert.deepEqual(await readAnswer(new Response('Not found', { status: 404 })), { status: 'missing' });
  for (const status of [403, 429, 500, 502, 503]) {
    assert.deepEqual(await readAnswer(new Response('', { status })), { status: 'failed' }, `status ${status}`);
  }
});

test('an answer that is not the file is no file: a development server sends the page itself', async () => {
  assert.deepEqual(await readAnswer(page()), { status: 'missing' });
  assert.deepEqual(await readAnswer(json(null)), { status: 'missing' });
  assert.deepEqual(await readAnswer(json(12)), { status: 'missing' });
});

// A request that answers with whatever comes next in `answers`, and counts
// how often it was made. An Error in the list is a request that never got an
// answer at all.
function asking(answers) {
  const made = { count: 0 };
  const ask = () => {
    const next = answers[Math.min(made.count, answers.length - 1)];
    made.count += 1;
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next());
  };
  return { made, load: shareRequest(ask) };
}

test('one request serves everybody who asks while it is on its way, and afterwards', async () => {
  const { made, load } = asking([() => json({ schema: 1 })]);
  const [first, second] = await Promise.all([load(), load()]);
  assert.equal(first.status, 'ready');
  assert.equal(second, first);
  assert.equal((await load()).status, 'ready');
  assert.equal(made.count, 1);
});

test('a server having a bad moment is asked again the next time, and the file is then shown', async () => {
  const { made, load } = asking([() => new Response('', { status: 503 }), () => json({ schema: 1 })]);
  assert.deepEqual(await load(), { status: 'failed' });
  assert.equal((await load()).status, 'ready');
  assert.equal((await load()).status, 'ready');
  assert.equal(made.count, 2);
});

test('a request that never got through is asked again too', async () => {
  const { made, load } = asking([new Error('offline'), new Error('offline'), () => json({ schema: 1 })]);
  assert.deepEqual(await load(), { status: 'failed' });
  assert.deepEqual(await load(), { status: 'failed' });
  assert.equal((await load()).status, 'ready');
  assert.equal(made.count, 3);
});

test('a build that published no file is not asked twice', async () => {
  const { made, load } = asking([() => new Response('Not found', { status: 404 }), () => json({ schema: 1 })]);
  assert.deepEqual(await load(), { status: 'missing' });
  assert.deepEqual(await load(), { status: 'missing' });
  assert.equal(made.count, 1);
});

// The file as the build script writes it, cut down, and marked as a shape the
// floor has not met (schema 2), which is when it is laid out as it comes.
const UNMET = {
  schema: 2,
  site: { name: 'The elevator', url: 'https://example.test/' },
  build: { at: '2026-12-29T16:48:01Z', commit: 'abc1234', branch: 'main' },
  floors: [
    { key: 'B', slug: 'machine-room', name: 'Machine Room', js: { bytes: 1, gzip: 1 } },
    { key: 'L', slug: 'lobby', name: 'Lobby', js: null },
  ],
  bundle: { files: 191, bytes: 10605978, js: { bytes: 4737203, gzip: 1628105 } },
  tests: null,
  history: [{ at: '2026-12-29T16:48:01Z', commit: 'abc1234', files: 191, bytes: 10605978 }],
};

test('every part of a file in an unmet shape can be told from the others', () => {
  const groups = layOut(UNMET);
  // Two of them read "Build": the file's own plain values, and its `build`.
  assert.equal(groups.filter((group) => group.title === 'Build').length, 2);
  const ids = groups.map((group) => group.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, ['top', 'in site', 'in build', 'in floors', 'in bundle', 'in history']);
});

test('names that read the same in words stay apart', () => {
  // "builtAt" and "built_at" both read "Built at", as a group and as a column.
  const groups = layOut({ builtAt: { by: 'ci' }, built_at: { by: 'hand' }, rows: [{ builtAt: 1, built_at: 2 }] });
  assert.deepEqual(groups.map((group) => group.title), ['Built at', 'Built at', 'Rows']);
  assert.equal(new Set(groups.map((group) => group.id)).size, 3);
  const table = groups[2];
  assert.deepEqual(table.columns, ['builtAt', 'built_at']);
  assert.deepEqual(table.columns.map(label), ['Built at', 'Built at']);
});

test('plain values become rows, a list of objects a table, and what is neither is left out', () => {
  const groups = layOut(UNMET);
  assert.deepEqual(groups[0].rows, [{ key: 'schema', value: '2' }, { key: 'tests', value: 'none' }]);
  const floors = groups.find((group) => group.id === 'in floors');
  assert.deepEqual(floors.columns, ['key', 'slug', 'name', 'js']);
  // The lobby's `js` is a plain "none"; the machine room's is a group of its
  // own, which a cell cannot hold, so that cell is left empty.
  assert.deepEqual(floors.rows, [
    ['B', 'machine-room', 'Machine Room', ''],
    ['L', 'lobby', 'Lobby', 'none'],
  ]);
  assert.equal(floors.more, 0);
  assert.deepEqual(layOut(null), []);
  assert.deepEqual(layOut([1, 2]), []);
  assert.equal(show('gzip', 1536), '1.54 kB');
  assert.equal(show('ok', false), 'no');
});
