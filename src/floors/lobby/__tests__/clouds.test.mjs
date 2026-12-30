// node --test src/floors/lobby/__tests__/clouds.test.mjs
//
// The two clouds in the lobby's figure are named only while one is pointed at
// or touched, never at rest. Where the figure cannot be drawn there is no
// cloud to point at, and the style sheet names the two while the picture is
// pointed at instead. A stage lets the pointer through to the page, so a rule
// that waits for the stage itself to be hovered never comes true: that is how
// the names were once left with no way to be shown at all. Nothing here can
// point at anything, so these read the style sheet and the page for the rules
// that have to agree.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
// [selector, declarations] for every rule, whatever it is nested in.
const rulesOf = (css) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap((match) =>
    match[1].split(',').map((selector) => [selector.trim().replace(/\s+/g, ' '), match[2]]),
  );

const lobby = rulesOf(read('../lobby.css'));
const stage = rulesOf(read('../../../shared/stage/stage.css'));
const page = read('../Lobby.jsx');

const CLOUD_TAG = '.lobby-stage-tag[data-cloud]';
const UNDRAWN = '.lobby-stage:not([data-placed])';
const visibility = (declarations) => (/visibility:\s*(\w+)/.exec(declarations) || [])[1];

test('a stage lets the pointer through, so it is never the thing hovered', () => {
  const own = stage.find(([selector]) => selector === '.stage');
  assert.ok(own);
  assert.match(own[1], /pointer-events:\s*none/);
});

test('no rule waits for the stage, or anything inside it, to be hovered', () => {
  // :hover written on the stage or to the right of it is on something the pointer cannot reach.
  const waiting = lobby.map(([selector]) => selector).filter((selector) => /\.lobby-stage(?![\w-]).*:hover/.test(selector));
  assert.deepEqual(waiting, []);
});

test('with no figure drawn, the clouds are not named at rest', () => {
  const atRest = lobby.filter(([selector]) => selector === `${UNDRAWN} ${CLOUD_TAG}`);
  assert.equal(atRest.length, 1);
  assert.equal(visibility(atRest[0][1]), 'hidden');
});

test('they are named only while the frame round the picture is marked as pointed at', () => {
  const shown = lobby.filter(([selector, declarations]) => selector.includes(UNDRAWN) && selector.endsWith(CLOUD_TAG) && visibility(declarations) === 'visible');
  assert.deepEqual(
    shown.map(([selector]) => selector),
    [`.lobby-wheels-view[data-named] ${UNDRAWN} ${CLOUD_TAG}`],
  );
});

test('the page draws that frame round the stage, marks it, and listens on it', () => {
  const frame = /<div\s+className="lobby-wheels-view"[\s\S]*?>/.exec(page);
  assert.ok(frame);
  for (const wired of ['data-named={named || undefined}', 'onPointerEnter=', 'onPointerLeave=', 'onPointerDown=']) {
    assert.ok(frame[0].includes(wired), `the frame has no ${wired}`);
  }
  // Nothing marks it before a pointer does.
  assert.match(page, /const \[named, setNamed\] = useState\(false\);/);
  assert.match(page, /<WheelsFrame>\s*<Stage className="lobby-stage"/);
});
