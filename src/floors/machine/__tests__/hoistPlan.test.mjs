// node --test src/floors/machine/__tests__/hoistPlan.test.mjs
//
// The hoist drawing plays a tour of the building, and a visitor can call the
// model to a stop at any moment. Its two wings draw where the car has been
// for the last twenty seconds, read back out of the same timeline. These
// check the tour, that a call is answered without anything jumping, and that
// no number of calls rewrites a past that is still on show.

import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOOR_COUNT, LOBBY_INDEX } from '../../../building/floors.js';
import { buildTour, createTimeline, sampleTour, stillMoment } from '../hoistPlan.js';

const tour = buildTour();
// One frame at sixty a second, in milliseconds.
const FRAME = 1000 / 60;
// What the wings ask the timeline for, and a little more.
const SHOWN = 20000;

// A source of numbers that is the same on every run.
function dice(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

test('the tour calls at every floor, and ends where it began', () => {
  const paused = new Set(tour.segments.filter((segment) => !segment.moving).map((segment) => segment.car[0]));
  assert.equal(paused.size, FLOOR_COUNT);
  const first = tour.segments[0];
  const last = tour.segments[tour.segments.length - 1];
  assert.deepEqual([first.car[0], first.door[0], first.cam[0]], [LOBBY_INDEX, 1, 1]);
  assert.deepEqual([last.car[1], last.door[1], last.cam[1]], [LOBBY_INDEX, 1, 1]);
  // Each step begins where the one before it left the car, the doors and the visitor.
  tour.segments.slice(1).forEach((segment, index) => {
    const before = tour.segments[index];
    assert.deepEqual([segment.car[0], segment.door[0], segment.cam[0]], [before.car[1], before.door[1], before.cam[1]]);
    assert.equal(segment.start, before.start + before.ms);
  });
});

test('the moment held still for a floor is a pause at that floor', () => {
  for (let floor = 0; floor < FLOOR_COUNT; floor += 1) {
    const at = sampleTour(tour, stillMoment(tour, floor));
    assert.equal(at.segment.moving, false);
    assert.equal(at.car, floor);
  }
  // With no floor named: a pause with the visitor out in the room.
  const still = sampleTour(tour, stillMoment(tour));
  assert.deepEqual([still.segment.phase, still.cam, still.door], ['floor', 0, 1]);
});

test('a call is answered within a ride, and nothing jumps on the way', () => {
  const roll = dice(41);
  for (let trial = 0; trial < 40; trial += 1) {
    const timeline = createTimeline();
    let now = roll() * tour.total;
    let last = timeline.sample(now);
    const floor = Math.floor(roll() * FLOOR_COUNT);
    timeline.call(now, floor);
    let arrived = null;
    for (const end = now + 9000; now < end; now += FRAME) {
      const here = timeline.sample(now);
      // The longest ride moves the car less than a third of a floor a frame.
      assert.ok(Math.abs(here.car - last.car) < 0.33, `car jumped from ${last.car} to ${here.car}`);
      assert.ok(Math.abs(here.door - last.door) < 0.12 && Math.abs(here.cam - last.cam) < 0.12);
      // The car only moves with its doors shut and the visitor aboard.
      if (here.car !== last.car) assert.deepEqual([here.door, here.cam], [0, 1]);
      if (arrived === null && !here.segment.moving && here.car === floor) arrived = now;
      last = here;
    }
    assert.notEqual(arrived, null, `the model never reached floor ${floor}`);
  }
});

test('the model waits where it was sent, then takes up the tour from that floor', () => {
  const timeline = createTimeline();
  timeline.call(1000, 9);
  let now = 1000;
  while (timeline.sample(now).segment.moving || timeline.sample(now).car !== 9) now += FRAME;
  const arrived = now;
  // Six and a half seconds on, it is still there.
  assert.equal(timeline.sample(arrived + 6000).car, 9);
  assert.equal(timeline.sample(arrived + 6000).segment.moving, false);
  // And before long it has left, the way the tour leaves that floor.
  let left = null;
  for (now = arrived + 6000; now < arrived + 16000 && left === null; now += FRAME) {
    if (timeline.sample(now).car !== 9) left = now;
  }
  assert.notEqual(left, null);
});

// Presses a key every `gap` milliseconds and, after each press, reads back
// every moment of the last twenty seconds that was read before. Returns how
// many of them now read differently.
function rewritten(gap, presses) {
  const timeline = createTimeline({ past: SHOWN + 2000 });
  const seen = [];
  let now = 7000;
  let changed = 0;
  for (let press = 1; press <= presses; press += 1) {
    timeline.call(now, (press * 5) % FLOOR_COUNT);
    for (let ahead = 0; ahead < gap; ahead += 50) {
      seen.push([now + ahead, timeline.car(now + ahead), timeline.door(now + ahead), timeline.cam(now + ahead)]);
    }
    now += gap;
    for (const [moment, car, door, cam] of seen) {
      if (now - moment > SHOWN) continue;
      if (timeline.car(moment) !== car || timeline.door(moment) !== door || timeline.cam(moment) !== cam) changed += 1;
    }
  }
  return changed;
}

test('however fast the keys are pressed, the past that is still on show stays as it was drawn', () => {
  // A visitor running a finger along the row of keys, and one mashing a single key.
  for (const gap of [150, 400, 800, 1200, 1500, 3000]) {
    assert.equal(rewritten(gap, Math.ceil(45000 / gap)), 0, `a key every ${gap} ms`);
  }
});

test('a model left to tour for a long time between calls still answers, and still remembers', () => {
  const timeline = createTimeline({ past: SHOWN + 2000 });
  const roll = dice(7);
  let now = 0;
  for (let call = 0; call < 60; call += 1) {
    // Up to two minutes apart: long enough for every earlier ride to be let go of.
    now += 20000 + roll() * 100000;
    const before = [];
    for (let back = 0; back <= SHOWN; back += 500) before.push([now - back, timeline.car(now - back)]);
    const floor = Math.floor(roll() * FLOOR_COUNT);
    timeline.call(now, floor);
    for (const [moment, car] of before) assert.equal(timeline.car(moment), car);
    let arrived = false;
    for (let ahead = 0; ahead < 9000 && !arrived; ahead += FRAME) {
      const here = timeline.sample(now + ahead);
      arrived = !here.segment.moving && here.car === floor;
    }
    assert.ok(arrived);
  }
});
