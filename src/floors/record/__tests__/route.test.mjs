import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVED } from '../queries.js';
import { CONSOLE, DISPLAY, RESERVED, STORY, consolePath, readRoute, storyPath } from '../route.js';

// Where an address on this floor leads: the choice, the story, or the console
// on one of its saved queries.

const FIRST = SAVED[0].id;

test('the bare floor is the choice between the two sites', () => {
  assert.deepEqual(readRoute([]), { site: null, saved: FIRST, display: false });
  assert.deepEqual(readRoute(undefined), { site: null, saved: FIRST, display: false });
  assert.deepEqual(readRoute(null), { site: null, saved: FIRST, display: false });
});

test('each site has an address of its own', () => {
  assert.deepEqual(readRoute(['story']), { site: STORY, saved: FIRST, display: false });
  assert.deepEqual(readRoute(['console']), { site: CONSOLE, saved: FIRST, display: false });
  // Whatever follows the story's name, it is still the story.
  assert.equal(readRoute(['story', 'worked']).site, STORY);
  assert.equal(readRoute(['story', 'display']).display, false);
});

test('the console opens on the saved query its address names', () => {
  for (const saved of SAVED) {
    assert.deepEqual(readRoute(['console', saved.id]), { site: CONSOLE, saved: saved.id, display: false }, saved.id);
    assert.deepEqual(readRoute(['console', saved.id, 'display']), { site: CONSOLE, saved: saved.id, display: true }, saved.id);
  }
  assert.deepEqual(readRoute(['console', 'display']), { site: CONSOLE, saved: FIRST, display: true });
  // A name it does not know is the first saved query, as it always was.
  assert.deepEqual(readRoute(['console', 'no-such-query']), { site: CONSOLE, saved: FIRST, display: false });
});

test('every address a saved query had before the floor was two sites still opens the console on it', () => {
  // These are the ids the floor shipped with: an old link to any of them must
  // go on working.
  const shipped = ['worked', 'changed', 'harness', 'enablement', 'reliability', 'platform', 'areas', 'skills', 'stack', 'vouch', 'help'];
  for (const id of shipped) {
    assert.ok(SAVED.some((entry) => entry.id === id), `the saved query ${id} is gone`);
    assert.deepEqual(readRoute([id]), { site: CONSOLE, saved: id, display: false }, id);
  }
  for (const saved of SAVED) assert.equal(readRoute([saved.id]).site, CONSOLE, saved.id);
});

test('an address the floor does not know is the choice, and capitals do not matter', () => {
  assert.equal(readRoute(['nothing-here']).site, null);
  assert.equal(readRoute(['']).site, null);
  assert.equal(readRoute(['Console', 'Skills']).saved, 'skills');
  assert.equal(readRoute(['CONSOLE', 'SKILLS', 'DISPLAY']).display, true);
  assert.equal(readRoute(['Story']).site, STORY);
  assert.equal(readRoute(['Skills']).saved, 'skills');
});

test('no saved query is called by a word the address keeps for itself', () => {
  for (const saved of SAVED) assert.ok(!RESERVED.includes(saved.id.toLowerCase()), saved.id);
  assert.deepEqual(RESERVED, [STORY, CONSOLE, DISPLAY]);
});

test('the parts handed to open() lead back to the same place', () => {
  assert.deepEqual(storyPath(), ['story']);
  assert.deepEqual(consolePath(), ['console']);
  assert.deepEqual(consolePath(FIRST), ['console']);
  assert.deepEqual(consolePath(FIRST, true), ['console', 'display']);
  assert.deepEqual(consolePath('no-such-query'), ['console']);
  for (const saved of SAVED) {
    for (const display of [false, true]) {
      assert.deepEqual(readRoute(consolePath(saved.id, display)), { site: CONSOLE, saved: saved.id, display }, saved.id);
    }
  }
  assert.equal(readRoute(storyPath()).site, STORY);
});
