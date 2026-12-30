import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRITERIA,
  POLICIES,
  RULES,
  aboard,
  baselines,
  createEpisode,
  enqueue,
  grade,
  keyAction,
  simulate,
  start,
  step,
} from '../dispatch.js';

const episode = createEpisode('2026-12-29');
const fresh = () => start(episode);
// A game some way in: the car has been sent up and the clock has run.
const under = (ticks = 12) => {
  let state = enqueue(fresh(), 3);
  for (let n = 0; n < ticks; n += 1) state = step(state, 'queue');
  return state;
};
const finished = () => simulate(episode, () => null);

test('with the clock stopped, the keys that scroll a page are left to the page', () => {
  // Paused (or not yet begun) with the focus on the board, as a click on Pause used to leave it.
  for (const state of [fresh(), under()]) {
    for (const key of ['ArrowDown', 'ArrowUp', ' ', 'PageDown', 'PageUp', 'Home', 'End']) {
      assert.equal(keyAction(state, key, { running: false, onBoard: true }), null, `${JSON.stringify(key)} must scroll, not play`);
    }
  }
  // The keys that are only the game's still work, and a number starts the clock by sending the car.
  assert.deepEqual(keyAction(under(), 'p', { running: false, onBoard: true }), { type: 'toggle' });
  assert.deepEqual(keyAction(under(), 'P', { running: false, onBoard: false }), { type: 'toggle' });
  assert.deepEqual(keyAction(under(), 'Enter', { running: false, onBoard: true }), { type: 'toggle' });
  assert.deepEqual(keyAction(fresh(), '4', { running: false, onBoard: true }), { type: 'send', floor: 3 });
});

test('while the clock runs, the keys are the building’s', () => {
  const state = under();
  const playing = { running: true, onBoard: true };
  assert.deepEqual(keyAction(state, ' ', playing), { type: 'toggle' });
  assert.deepEqual(keyAction(state, 'Enter', playing), { type: 'toggle' });
  assert.deepEqual(keyAction(state, 'p', playing), { type: 'toggle' });
  assert.deepEqual(keyAction(state, 'Backspace', playing), { type: 'drop' });
  assert.deepEqual(keyAction(state, 'Delete', playing), { type: 'drop' });
  for (let floor = 0; floor < RULES.floors; floor += 1) {
    assert.deepEqual(keyAction(state, String(floor + 1), playing), { type: 'send', floor });
  }
  for (const key of ['7', '8', '9', '0', 'a', 'Tab', 'Escape', 'PageDown']) assert.equal(keyAction(state, key, playing), null, key);
});

test('the arrows go one floor on from the last stop, and never off the building', () => {
  const playing = { running: true, onBoard: true };
  // From where the car is heading, when nothing is lined up behind it.
  const heading = step(enqueue(fresh(), 3), 'queue');
  assert.equal(heading.target, 3);
  assert.deepEqual(keyAction(heading, 'ArrowUp', playing), { type: 'send', floor: 4 });
  assert.deepEqual(keyAction(heading, 'ArrowDown', playing), { type: 'send', floor: 2 });
  // From the last stop lined up.
  const lined = enqueue(heading, 5);
  assert.deepEqual(keyAction(lined, 'ArrowUp', playing), { type: 'send', floor: 5 });
  assert.deepEqual(keyAction(lined, 'ArrowDown', playing), { type: 'send', floor: 4 });
  // From where the car stands, when it has nowhere to go.
  assert.deepEqual(keyAction(fresh(), 'ArrowDown', playing), { type: 'send', floor: 0 });
  assert.deepEqual(keyAction(fresh(), 'ArrowUp', playing), { type: 'send', floor: 1 });
});

test('Space and Enter on a floor button are the button’s own', () => {
  const state = under();
  for (const running of [true, false]) {
    assert.equal(keyAction(state, ' ', { running, onBoard: false }), null);
    assert.equal(keyAction(state, 'Enter', { running, onBoard: false }), null);
  }
});

test('once the episode is over, only the keys that play it again mean anything', () => {
  const state = finished();
  assert.equal(state.over, true);
  for (const running of [true, false]) {
    for (const key of ['ArrowDown', 'ArrowUp', ' ', '1', '6', 'Backspace', 'Delete']) {
      assert.equal(keyAction(state, key, { running, onBoard: true }), null, `${JSON.stringify(key)} after the end`);
    }
    assert.deepEqual(keyAction(state, 'p', { running, onBoard: true }), { type: 'toggle' });
    assert.deepEqual(keyAction(state, 'Enter', { running, onBoard: true }), { type: 'toggle' });
  }
});

test('an episode nobody dispatches scores nothing, and every score stays between 0 and 100', () => {
  const idle = grade(finished());
  assert.equal(idle.score, 0);
  assert.equal(idle.facts.travel, null);
  assert.equal(CRITERIA.reduce((sum, criterion) => sum + criterion.weight, 0), 100);
  for (let n = 0; n < 60; n += 1) {
    const other = createEpisode(String(10000 + n * 37));
    assert.equal(other.passengers.length, RULES.passengers);
    for (const mark of baselines(other)) {
      assert.ok(Number.isInteger(mark.score) && mark.score >= 0 && mark.score <= 100, `${mark.name} on seed ${other.seed}: ${mark.score}`);
      for (const part of mark.parts) assert.ok(part.points >= 0 && part.points <= part.weight);
    }
    for (const policy of POLICIES) {
      let state = start(other);
      while (!state.over) {
        state = step(state, policy.run);
        assert.ok(aboard(state).length <= RULES.capacity);
      }
      assert.equal(state.tick, RULES.ticks);
    }
  }
});
