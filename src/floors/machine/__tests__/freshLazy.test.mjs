// node --test src/floors/machine/__tests__/freshLazy.test.mjs
//
// The arcade's code is downloaded when the visitor powers it on. If that
// download fails, the page says they can try again, and these check that
// trying again really asks again: React itself never does.

import test from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import { Suspense, createElement, lazy } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { freshLazy } from '../freshLazy.js';

const Arcade = () => createElement('p', null, 'the arcade');
const refused = () => Promise.reject(new Error('Failed to fetch dynamically imported module'));
const arrives = () => Promise.resolve({ default: Arcade });

// Draws a lazy component the way the exhibit does, inside a Suspense, and
// waits for it to settle: { html, error }.
function draw(Component) {
  return new Promise((resolve) => {
    let html = '';
    let error = null;
    const sink = new Writable({
      write(chunk, encoding, done) {
        html += chunk;
        done();
      },
      final(done) {
        resolve({ html, error });
        done();
      },
    });
    const stream = renderToPipeableStream(
      createElement(Suspense, { fallback: createElement('p', null, 'Powering on') }, createElement(Component)),
      {
        onAllReady: () => stream.pipe(sink),
        onError: (thrown) => {
          error = thrown;
        },
      },
    );
  });
}

test('React keeps a failed download for good, which is why the exhibit cannot use one lazy component', async () => {
  let asked = 0;
  const Once = lazy(() => {
    asked += 1;
    return asked === 1 ? refused() : arrives();
  });
  assert.match((await draw(Once)).error.message, /Failed to fetch/);
  // The download would arrive now, but it is never asked for again.
  assert.match((await draw(Once)).error.message, /Failed to fetch/);
  assert.equal(asked, 1);
});

test('after a download that failed, the next press asks again and gets the arcade', async () => {
  let asked = 0;
  const arcade = freshLazy(() => {
    asked += 1;
    return asked === 1 ? refused() : arrives();
  });
  const first = arcade();
  assert.match((await draw(first)).error.message, /Failed to fetch/);
  const second = arcade();
  assert.notEqual(second, first);
  const drawn = await draw(second);
  assert.equal(drawn.error, null);
  assert.match(drawn.html, /the arcade/);
  assert.equal(asked, 2);
});

test('a download that arrived is kept: powering on again fetches nothing', async () => {
  let asked = 0;
  const arcade = freshLazy(() => {
    asked += 1;
    return arrives();
  });
  const first = arcade();
  assert.match((await draw(first)).html, /the arcade/);
  assert.equal(arcade(), first);
  assert.match((await draw(arcade())).html, /the arcade/);
  assert.equal(asked, 1);
});

test('while a download is still under way, a second press does not start another', async () => {
  let asked = 0;
  let deliver;
  const arcade = freshLazy(() => {
    asked += 1;
    return new Promise((resolve) => {
      deliver = () => resolve({ default: Arcade });
    });
  });
  const first = arcade();
  const drawing = draw(first);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(arcade(), first);
  deliver();
  assert.match((await drawing).html, /the arcade/);
  assert.equal(asked, 1);
});

test('a loader that throws outright is a failed download like any other', async () => {
  let asked = 0;
  const arcade = freshLazy(() => {
    asked += 1;
    if (asked === 1) throw new Error('no network');
    return arrives();
  });
  assert.match((await draw(arcade())).error.message, /no network/);
  assert.match((await draw(arcade())).html, /the arcade/);
  assert.equal(asked, 2);
});
