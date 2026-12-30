import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// floors.js imports each floor's page lazily, which Node cannot resolve
// (JSX), so the directory is read as text and the lazy imports are dropped.
const source = readFileSync(new URL('../floors.js', import.meta.url), 'utf8').replace(
  /load: \(\) => import\([^)]*\),/g,
  'load: () => Promise.resolve(),',
);
const { FLOORS, CROSSINGS, floorIndexBySlug, schemeOf } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);

test('every floor names a sideways ride to a floor that exists', () => {
  for (const floor of FLOORS) {
    const to = floorIndexBySlug(floor.across.slug);
    assert.ok(to >= 0, `${floor.slug} goes across to ${floor.across.slug}, which is not a floor`);
    assert.ok(floor.across.why.length > 10, `${floor.slug} says why`);
  }
});

test('a sideways ride never repeats up or down', () => {
  FLOORS.forEach((floor, index) => {
    const to = floorIndexBySlug(floor.across.slug);
    assert.ok(Math.abs(to - index) > 1, `${floor.slug} goes across to a floor that is not next door`);
  });
});

test('the map lists each crossing once', () => {
  const ids = CROSSINGS.map(([a, b]) => [Math.min(a, b), Math.max(a, b)].join('-'));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(CROSSINGS.length >= 6, 'enough crossings to read as a map');
});

test('four-bit codes still count up from the machine room', () => {
  FLOORS.forEach((floor, index) => {
    assert.equal(parseInt(floor.code, 2), index);
  });
});

test('an address finds its floor however it is capitalized', () => {
  assert.equal(floorIndexBySlug('lobby'), 1);
  assert.equal(floorIndexBySlug('Lobby'), 1);
  assert.equal(floorIndexBySlug('MACHINE-ROOM'), 0);
  assert.equal(floorIndexBySlug('nope'), -1);
  assert.equal(floorIndexBySlug(''), -1);
  assert.equal(floorIndexBySlug(undefined), -1);
  for (const floor of FLOORS) assert.equal(floor.slug, floor.slug.toLowerCase(), `${floor.slug} is lower case`);
});

test('each room is told whether its page is light or dark', () => {
  const dark = FLOORS.filter((floor) => schemeOf(floor.theme) === 'dark').map((floor) => floor.slug);
  assert.deepEqual(dark, ['machine-room', 'factory', 'contact', 'roof']);
  for (const floor of FLOORS) {
    assert.match(floor.theme, /^#[0-9a-f]{6}$/, `${floor.slug}: the theme is a six-digit color, which schemeOf reads`);
    assert.ok(['light', 'dark'].includes(schemeOf(floor.theme)));
  }
});
