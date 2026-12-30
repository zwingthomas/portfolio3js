import test from 'node:test';
import assert from 'node:assert/strict';
import { START, STILL_TRIES, TRIES, called, count, stepped, triesFor } from '../hoistLesson.js';
import { createTimeline } from '../hoistPlan.js';
import { FLOORS } from '../../../building/floors.js';

// The model's short lesson: three things to try, ticked off from the keys a
// visitor presses and the steps the drawing reports. These tests feed it the
// steps a real ride is made of, laid by the same timeline the drawing plays.

const key = (index) => FLOORS[index].key;
const TOP = FLOORS.length - 1;

// The steps the drawing would report between two moments, as scene.js words them.
function report(timeline, from, to) {
  const steps = [];
  let last = null;
  for (let ms = from; ms <= to; ms += 20) {
    const { segment } = timeline.sample(ms);
    if (segment === last) continue;
    last = segment;
    steps.push({ phase: segment.phase, moving: segment.moving, ms: segment.ms, floor: key(segment.car[1]) });
  }
  return steps;
}

const feed = (state, steps) => steps.reduce(stepped, state);

test('three things to try with motion, one without, each with something to notice', () => {
  assert.deepEqual(
    TRIES.map((entry) => entry.id),
    ['send', 'change', 'leave'],
  );
  assert.deepEqual(
    STILL_TRIES.map((entry) => entry.id),
    ['send'],
  );
  for (const entry of [...TRIES, ...STILL_TRIES]) {
    assert.ok(entry.say.endsWith('.') && entry.notice.endsWith('.'), entry.id);
    assert.ok(entry.say.length < 60, `${entry.id} is one short line to act on`);
  }
  assert.equal(triesFor(false), TRIES);
  assert.equal(triesFor(true), STILL_TRIES);
  assert.deepEqual(START.tried, { send: false, change: false, leave: false });
  assert.equal(START.call, null);
  assert.equal(count(START.tried, TRIES), 0);
});

test('nothing is ticked until a key has been pressed, however far the tour runs', () => {
  const timeline = createTimeline();
  const state = feed(START, report(timeline, 0, timeline.tour.total));
  assert.equal(state, START);
});

test('sending the model to a stop is ticked when it gets there, not when the key is pressed', () => {
  const timeline = createTimeline();
  let state = called(START, key(TOP));
  assert.deepEqual(state.tried, { send: false, change: false, leave: false });
  assert.deepEqual(state.call, { key: key(TOP), interrupts: false, arrived: false });

  timeline.call(1000, TOP);
  const steps = report(timeline, 1000, 9000);
  const there = steps.findIndex((step) => !step.moving && step.floor === key(TOP));
  assert.ok(there > 0, 'the ride reaches the top stop');
  // On the way: nothing yet.
  state = feed(state, steps.slice(0, there));
  assert.equal(state.tried.send, false);
  state = stepped(state, steps[there]);
  assert.deepEqual(state.tried, { send: true, change: false, leave: false });
  assert.equal(state.call.arrived, true);
  assert.equal(count(state.tried, TRIES), 1);
});

test('a second key pressed while it is on its way is a change of mind, ticked when the new stop is reached', () => {
  const timeline = createTimeline();
  timeline.call(1000, TOP);
  let state = called(START, key(TOP));
  // Part of the way up.
  state = feed(state, report(timeline, 1000, 2200));
  assert.equal(state.call.arrived, false);

  timeline.call(2200, 0);
  state = called(state, key(0));
  assert.deepEqual(state.call, { key: key(0), interrupts: true, arrived: false });
  assert.equal(state.tried.change, false, 'not until it gets there');

  const steps = report(timeline, 2200, 14000);
  // The step in hand is finished first: it does reach the top before it turns round.
  assert.ok(
    steps.some((step) => step.phase === 'travel' && step.floor === key(TOP)),
    'the ride to the top is finished',
  );
  const there = steps.findIndex((step) => !step.moving && step.floor === key(0));
  assert.ok(there > 0);
  state = feed(state, steps.slice(0, there + 1));
  assert.deepEqual(state.tried, { send: true, change: true, leave: false });
});

test('a key pressed while the tour itself is moving is not a change of mind', () => {
  const timeline = createTimeline();
  // The tour is on the move at this moment, and nobody has asked for anything.
  const moving = timeline.sample(600);
  assert.equal(moving.segment.moving, true);
  let state = feed(START, report(timeline, 0, 600));
  timeline.call(600, 4);
  state = called(state, key(4));
  assert.equal(state.call.interrupts, false);
  state = feed(state, report(timeline, 600, 9000));
  assert.deepEqual(state.tried, { send: true, change: false, leave: false });
});

test('the same key pressed again changes nothing', () => {
  let state = called(START, key(TOP));
  assert.equal(called(state, key(TOP)), state);
  state = stepped(state, { phase: 'floor', moving: false, floor: key(TOP) });
  assert.equal(state.call.arrived, true);
  assert.equal(called(state, key(TOP)), state);
});

test('left alone at the stop it was sent to, it takes up the tour: ticked when it sets off', () => {
  const timeline = createTimeline();
  timeline.call(1000, TOP);
  let state = called(START, key(TOP));
  const steps = report(timeline, 1000, 30000);
  const there = steps.findIndex((step) => !step.moving && step.floor === key(TOP));
  state = feed(state, steps.slice(0, there + 1));
  assert.equal(state.tried.leave, false, 'waiting there is not yet leaving');

  const off = steps.findIndex((step, index) => index > there && step.phase === 'travel');
  assert.ok(off > there, 'the tour sets off again');
  state = feed(state, steps.slice(there + 1, off));
  assert.equal(state.tried.leave, false);
  state = stepped(state, steps[off]);
  assert.deepEqual(state.tried, { send: true, change: false, leave: true });
  assert.equal(state.call, null);

  // Sent somewhere else before it sets off: that is not leaving it alone.
  let busy = called(START, key(TOP));
  busy = stepped(busy, { phase: 'floor', moving: false, floor: key(TOP) });
  busy = called(busy, key(2));
  busy = stepped(busy, { phase: 'travel', moving: true, floor: key(2) });
  assert.equal(busy.tried.leave, false);
  assert.equal(busy.tried.change, false, 'it had arrived, so this was a new request and not a change of mind');
});

test('a tick, once made, stays, and the state object is kept when nothing changed', () => {
  let state = called(START, key(3));
  const same = stepped(state, { phase: 'closing', moving: true, floor: key(1) });
  assert.equal(same, state);
  state = stepped(state, { phase: 'floor', moving: false, floor: key(3) });
  const tried = state.tried;
  state = called(state, key(5));
  state = stepped(state, { phase: 'floor', moving: false, floor: key(5) });
  assert.equal(state.tried, tried, 'no new tick, so the same record');
  assert.equal(stepped(START, { phase: 'travel', moving: true, floor: key(2) }), START);
  assert.equal(stepped(state, null), state);
});

test('with motion reduced the call is drawn arrived, and the one thing to try is ticked at once', () => {
  // scene.js then reports the rest at that stop and nothing else.
  let state = called(START, key(TOP));
  state = stepped(state, { phase: 'floor', moving: false, floor: key(TOP) });
  assert.equal(state.tried.send, true);
  assert.equal(count(state.tried, STILL_TRIES), STILL_TRIES.length);
});
