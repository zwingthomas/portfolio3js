// node --test src/floors/lobby/__tests__/takeaway.test.mjs
//
// The top of the lobby in three parts: the line under the headline that says
// what the figure counts, the cue under it that leads down to the
// introduction's table, and the sizes a narrow window sets its small print
// in. The cue is a picture of the table, so the rule that turns a row into a
// dot is checked against the table's own rows. Nothing here can open a
// browser, so the rest reads the page and the style sheet for what has to be
// true of them.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lineDots, turning } from '../dots.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const catalog = read('../catalog.js');
const page = read('../Lobby.jsx');
const css = read('../lobby.css');
const scene = read('../scene.js');

// The table's rows, read out of the catalog's source. The catalog itself asks
// the bundler for things a plain test cannot give it, so it is not imported.
function tableRows() {
  const body = /export const LINE = \[([\s\S]*?)\n\]\.map\(/.exec(catalog);
  assert.ok(body, 'the table is still written as a list of rows');
  return new Function(`return [${body[1]}];`)();
}

// One block of the style sheet, by the line that opens it.
function block(opening) {
  const from = css.indexOf(opening);
  assert.ok(from >= 0, `the style sheet has no ${opening}`);
  let depth = 0;
  for (let at = css.indexOf('{', from); at < css.length; at += 1) {
    if (css[at] === '{') depth += 1;
    if (css[at] === '}') depth -= 1;
    if (depth === 0) return css.slice(from, at + 1);
  }
  return css.slice(from);
}

test('a dash is an empty dot, words alone are part of one, a tick is a whole one', () => {
  const dots = lineDots([
    { what: 'a', then: false, now: false },
    { what: 'b', then: false, now: 'A few words' },
    { what: 'c', then: 'A few words', now: 'More words' },
    { what: 'd', then: true, now: true },
  ]);
  assert.deepEqual(dots, [
    { what: 'a', then: 'none', now: 'none' },
    { what: 'b', then: 'none', now: 'full' },
    { what: 'c', then: 'some', now: 'full' },
    { what: 'd', then: 'full', now: 'full' },
  ]);
});

test('the cue draws the table as the table stands', () => {
  const rows = tableRows();
  const dots = lineDots(rows);
  assert.equal(dots.length, rows.length, 'one dot to a row');
  rows.forEach((row, index) => {
    assert.equal(dots[index].what, row.what);
    // Empty exactly where the table shows a dash.
    assert.equal(dots[index].then === 'none', row.then === false, `${row.what}, before a harness`);
    assert.equal(dots[index].now === 'none', row.now === false, `${row.what}, with one`);
  });
  // What the table ends on: a harness does not supply the last row.
  const last = rows[rows.length - 1];
  assert.equal(last.still, 'Still the difference');
  assert.deepEqual([dots[dots.length - 1].then, dots[dots.length - 1].now], ['none', 'none']);
  // And everything above it, it does.
  assert.ok(dots.slice(0, -1).every((dot) => dot.now === 'full'));
});

test('the switch moves only the dots that change, in the order of the table', () => {
  const dots = lineDots(tableRows());
  const order = turning(dots);
  assert.equal(order.length, dots.length);
  const moved = order.filter((place) => place !== null);
  assert.deepEqual(moved, moved.map((_, index) => index), 'counted off from nought with no gaps');
  dots.forEach((dot, index) => assert.equal(order[index] === null, dot.then === dot.now, dot.what));
  assert.deepEqual(turning([{ then: 'full', now: 'full' }]), [null]);
});

test('the line under the headline says only what the floor already says', () => {
  const hero = /<div className="lobby-hero-text">([\s\S]*?)<figure className="lobby-wheels">/.exec(page);
  assert.ok(hero);
  const proof = /<p className="lobby-proof">([\s\S]*?)<\/p>/.exec(hero[1]);
  assert.ok(proof, 'the headline has its line of evidence');
  // The count is the catalog's own total, never a number typed here.
  assert.match(proof[1], /\{COUNT\.format\(COMMIT_TOTAL\)\} commits/);
  assert.equal(/\d{2}/.test(proof[1].replace(/\{[^}]*\}/g, '')), false, 'no figure is written out by hand');
  // Its two claims are made elsewhere on the floor in the same words.
  assert.match(proof[1], /harness-built repositories/);
  assert.match(page, /title="Commits landed in harness-built repositories"/);
  assert.match(proof[1].replace(/\s+/g, ' '), /in production at other companies/);
  assert.match(page.replace(/\s+/g, ' '), /software factories running in production at other companies/);
});

test('the clouds still keep their names to themselves', () => {
  assert.match(catalog, /export const CLOUDS = \['Fortune 500s', 'Startups'\];/);
  const hero = /<div className="lobby-hero-text">([\s\S]*?)<figure className="lobby-wheels">/.exec(page)[1];
  const legend = /<figcaption className="lobby-stage-caption">([\s\S]*?)<\/figcaption>/.exec(page)[1];
  for (const [where, text] of [
    ['the words beside the figure', hero],
    ['the legend under it', legend],
  ]) {
    assert.equal(/fortune|start-?ups?/i.test(text), false, `${where} name a cloud`);
  }
});

test('the cue is a real button: it goes to the table and puts the keyboard on its switch', () => {
  assert.match(page, /<button type="button" className="lobby-deeper" onClick=\{onGo\}/);
  assert.match(page, /<Deeper active=\{active\} onGo=\{seeTheTable\} \/>/);
  const go = /const seeTheTable = \(\) => \{([\s\S]*?)\n {2}\};/.exec(page);
  assert.ok(go);
  assert.match(go[1], /scrollTo\(essay\)/);
  assert.match(go[1], /\.lobby-line-switch \[aria-pressed="false"\]/);
  assert.match(go[1], /focus\(\{ preventScroll: true \}\)/);
  // It plays when the visitor walks in, and again when pointed at or focused.
  assert.match(page, /onPointerEnter=\{pointed\} onFocus=\{again\}/);
});

test('with motion turned off the cue holds still, drawn as the table stands', () => {
  const reduced = block('@media (prefers-reduced-motion: reduce)');
  assert.match(reduced, /\.lobby-deeper-thumb,\s*\.lobby-deeper-dot\[data-from\] \{\s*animation: none;/);
  // At rest the switch is turned: its thumb sits at the far end without any animation running.
  assert.match(css, /\.lobby-deeper-thumb \{\s*fill: var\(--accent\);\s*transform: translateX\(13px\);/);
  // The animations start from the other state and are not held at their end.
  for (const name of ['lobby-deeper-cross', 'lobby-deeper-fill', 'lobby-deeper-grow']) {
    assert.match(block(`@keyframes ${name}`), /from \{/);
    assert.equal(/\bto \{|100%/.test(block(`@keyframes ${name}`)), false);
  }
  assert.equal(/lobby-deeper[^;{]*infinite/.test(css), false, 'nothing about the cue repeats for ever');
  // Nor does it play while the page is only seen through the cab's doors.
  assert.match(page, /className="lobby-deeper-art"\s+data-still=\{active \? undefined : ''\}/);
  assert.match(css, /\.lobby-deeper \.lobby-deeper-art\[data-still\] \* \{\s*animation: none;/);
});

test('a narrow window sets the small print one step up, and the figure makes room for its tags', () => {
  const narrow = block('@media (max-width: 60rem)');
  assert.match(narrow, /--text-micro: 0\.8125rem;/);
  assert.match(narrow, /--text-meta: 0\.875rem;/);
  assert.match(narrow, /\.lobby-stage-tag \{\s*font-size: var\(--text-ui\);\s*\}/);
  assert.match(narrow, /\.lobby-stage-caption \{\s*font-size: var\(--text-body\);\s*\}/);
  // A wide window keeps the sizes it had.
  assert.match(css, /--text-micro: 0\.75rem;/);
  assert.match(css, /--text-meta: 0\.8125rem;/);
  // The scene measures the tags as the page has set them, each time it frames the figure round them.
  assert.match(scene, /resize\(\) \{[\s\S]*?measureTags\(\);\s*frame\(\);\s*\},/);
});
