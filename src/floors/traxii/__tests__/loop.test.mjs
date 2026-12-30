import test from 'node:test';
import assert from 'node:assert/strict';
import { FAULTS, LIMITS, createRun, currentCycle, faultTarget, faultView, reduce, rowsFor } from '../loop.js';

// A small seeded source, so a failing run can be played again.
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const step = (run, times = 1) => {
  let next = run;
  for (let n = 0; n < times; n += 1) next = reduce(next, { type: 'step' });
  return next;
};
const press = (run, kind) => reduce(run, { type: 'fault', kind });
// What a visitor can see of the two buttons and the line under them.
const shown = (run) => {
  const view = faultView(run);
  return JSON.stringify([view.pressed, view.struck, view.note, Boolean(view.slot)]);
};

test('left alone, the task is completed in three cycles and the gate runs three times', () => {
  const run = reduce(createRun(), { type: 'finish' });
  assert.equal(run.status, 'Completed');
  assert.equal(run.history.length, 3);
  assert.equal(run.gateRuns, 3);
  assert.equal(run.attempts.length, 0);
});

test('the third failed attempt blocks the task', () => {
  let run = createRun();
  for (let cycle = 0; cycle < LIMITS.retryLimit; cycle += 1) {
    assert.equal(run.done, false);
    run = step(press(step(run), cycle % 2 ? 'kill' : 'lie'), 6);
  }
  assert.equal(run.status, 'Blocked');
  assert.equal(run.attempts.length, LIMITS.retryLimit);
  assert.equal(faultView(run).slot, null);
  assert.equal(faultView(run).note, 'This ride is over. Reset to go again.');
});

test('a fault armed before the agent reports lands in this cycle and shows as pressed', () => {
  let run = press(step(createRun(), 2), 'lie');
  assert.equal(faultTarget(run), 'fault');
  assert.deepEqual(
    { pressed: faultView(run).pressed, struck: faultView(run).struck },
    { pressed: 'lie', struck: null },
  );
  assert.match(faultView(run).note, /^Armed for this cycle: the agent will say its tests pass/);
  // Pressed means a second press takes it back.
  assert.equal(press(run, 'lie').fault, null);
  assert.equal(faultView(press(run, 'lie')).pressed, null);
  run = step(run, 5);
  assert.equal(currentCycle(run).outcome, 'failure');
});

test('once the agent has reported, a press arms the next cycle, and it shows', () => {
  // The lie is armed in time, and the agent has now said it.
  let run = step(press(createRun(), 'lie'), 5);
  assert.equal(faultTarget(run), 'queued');
  let view = faultView(run);
  // It has happened: the button is not held down any more, and the line says so.
  assert.deepEqual({ pressed: view.pressed, struck: view.struck }, { pressed: null, struck: 'lie' });
  assert.match(view.note, /^This cycle is already broken: the agent has said its tests pass when they do not\./);
  assert.match(view.note, /A press now arms the next cycle\.$/);

  // The same button again. Before, this armed the next cycle with nothing on
  // the page changing: the button was already down and the line named only this cycle.
  const before = shown(run);
  run = press(run, 'lie');
  assert.equal(run.queued, 'lie');
  assert.notEqual(shown(run), before, 'the press changes what is shown');
  view = faultView(run);
  assert.deepEqual({ pressed: view.pressed, struck: view.struck }, { pressed: 'lie', struck: 'lie' });
  assert.match(view.note, /Armed for the next cycle too: the agent will say its tests pass when they do not\.$/);

  // And once more takes exactly that back.
  run = press(run, 'lie');
  assert.equal(run.queued, null);
  assert.equal(shown(run), before);

  // The other button names both faults, each with its cycle.
  view = faultView(press(run, 'kill'));
  assert.deepEqual({ pressed: view.pressed, struck: view.struck }, { pressed: 'kill', struck: 'lie' });
  assert.match(view.note, /^This cycle is already broken: the agent has said its tests pass.*Armed for the next cycle too: the agent will die mid-cycle/);
});

test('between cycles the buttons are about the next one only', () => {
  let run = step(press(createRun(), 'kill'), 7);
  assert.equal(run.over, true);
  let view = faultView(run);
  assert.deepEqual({ slot: view.slot, pressed: view.pressed, struck: view.struck }, { slot: 'queued', pressed: null, struck: null });
  run = press(run, 'kill');
  view = faultView(run);
  assert.equal(view.pressed, 'kill');
  assert.equal(view.note, 'Armed for the next cycle: the agent will die mid-cycle and never report.');
  // The next cycle starts with it armed, and it can still be taken back in time.
  run = step(run);
  assert.equal(run.fault, 'kill');
  assert.equal(faultView(run).pressed, 'kill');
  assert.equal(faultView(run).note, 'Armed for this cycle: the agent will die mid-cycle and never report.');
});

test('a clean cycle whose agent has reported says what a press will do', () => {
  const run = step(createRun(), 5);
  const view = faultView(run);
  assert.deepEqual({ slot: view.slot, pressed: view.pressed, struck: view.struck }, { slot: 'queued', pressed: null, struck: null });
  assert.equal(view.note, 'This agent has already reported. A press now arms the next cycle.');
  assert.equal(faultView(press(run, 'lie')).note, 'This agent has already reported. Armed for the next cycle: the agent will say its tests pass when they do not.');
});

test('nothing is ever armed out of sight, and a pressed button always takes something back', () => {
  for (let seed = 1; seed <= 3000; seed += 1) {
    const pick = random(seed);
    let run = createRun();
    for (let guard = 0; guard < 400 && !run.done; guard += 1) {
      const roll = pick();
      if (roll < 0.55) {
        run = step(run);
        continue;
      }
      const kind = FAULTS[roll < 0.78 ? 0 : 1].kind;
      const view = faultView(run);
      const next = press(run, kind);
      // Every press that changes the run changes what the visitor sees.
      assert.notEqual(next, run);
      assert.notEqual(shown(next), shown(run), `seed ${seed}: a press on ${kind} changed nothing on the page`);
      // A pressed button is released by pressing it; an unpressed one becomes pressed.
      assert.equal(faultView(next).pressed, view.pressed === kind ? null : kind, `seed ${seed}`);
      // What is shown as pressed is exactly what the next press of it would clear.
      const slot = faultTarget(next);
      assert.equal(next[slot], faultView(next).pressed);
      // Steps that have happened are never rewritten by a press.
      next.log.forEach((entry, index) => assert.equal(rowsFor(next)[index].text, entry.text));
      run = next;
    }
    assert.equal(run.done, true, `seed ${seed}: the run never ends`);
    assert.ok(run.history.length <= 5 && run.attempts.length <= LIMITS.retryLimit);
  }
});

test('a press that names no fault changes nothing', () => {
  const run = step(createRun(), 2);
  assert.equal(press(run, 'nope'), run);
  assert.equal(press(run, undefined), run);
});
