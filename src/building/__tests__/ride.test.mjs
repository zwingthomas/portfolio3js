// node --test src/building/__tests__/ride.test.mjs
//
// The feel of a ride is laid over the lift and takes nothing from it. These
// hold it to that: it is small, it never jumps, it leans the right way, and
// it is still again soon after the car has stopped.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRide, reachFor } from '../ride.js';

test('a cab at rest does not move', () => {
  const ride = createRide();
  for (const now of [0, 16, 1000, 1e6]) assert.deepEqual(ride.at(now), { x: 0, y: 0, live: false });
});

test('how far the cab leans grows with its height, within limits a phone and a tall screen both suit', () => {
  assert.equal(reachFor(200), 3);
  assert.equal(reachFor(4000), 7);
  assert.ok(reachFor(900) > 3 && reachFor(900) < 7);
  assert.ok(reachFor(844) < reachFor(1080));
});

// The whole of a ride, a frame at a time.
function play({ heading = 1, length = 1500, floors = [], height = 900, step = 4 } = {}) {
  const ride = createRide();
  ride.size(height);
  ride.depart(1000, heading);
  const frames = [];
  let next = 0;
  for (let now = 1000; now <= 1000 + length + 1200; now += step) {
    if (next < floors.length && now >= 1000 + floors[next]) {
      ride.pass(now);
      next += 1;
    }
    if (now === 1000 + length) ride.arrive(now);
    frames.push({ now, ...ride.at(now) });
  }
  return frames;
}

test('setting off upward the cab rises first; downward it drops first', () => {
  const up = play({ heading: 1 });
  const down = play({ heading: -1 });
  const early = (frames) => frames.filter((frame) => frame.now > 1060 && frame.now < 1300);
  assert.ok(early(up).every((frame) => frame.y < -1), 'up the screen is a smaller y');
  assert.ok(early(down).every((frame) => frame.y > 1));
  // The peak comes early and is the reach, give or take the tremor.
  const reach = reachFor(900);
  const peak = Math.max(...up.map((frame) => -frame.y));
  assert.ok(peak > reach * 0.9 && peak < reach + 1, `peak ${peak} for a reach of ${reach}`);
});

test('it never moves far and never jumps', () => {
  for (const heading of [1, -1]) {
    for (const height of [568, 900, 1440]) {
      const frames = play({ heading, height, floors: [300, 620, 940, 1260] });
      const reach = reachFor(height);
      let before = { x: 0, y: 0 };
      for (const frame of frames) {
        assert.ok(Math.abs(frame.y) <= reach + 1.5, `y ${frame.y} at ${frame.now}`);
        assert.ok(Math.abs(frame.x) <= 0.5, `x ${frame.x} at ${frame.now}`);
        // Four milliseconds apart, a quarter of a frame. The quickest thing
        // here is a floor's tick, which moves about a pixel a frame.
        assert.ok(Math.abs(frame.y - before.y) < 0.6, `step of ${frame.y - before.y} at ${frame.now}`);
        assert.ok(Math.abs(frame.x - before.x) < 0.1);
        before = frame;
      }
    }
  }
});

test('landing, it runs on a little the other way, comes back, and is still', () => {
  const frames = play({ heading: 1, length: 1500 });
  const after = frames.filter((frame) => frame.now > 2500);
  // Going up it had been leaning up (negative): the overshoot is the other way.
  assert.ok(Math.max(...after.map((frame) => frame.y)) > 1.2, 'it runs on');
  const last = frames[frames.length - 1];
  assert.deepEqual({ x: last.x, y: last.y, live: last.live }, { x: 0, y: 0, live: false });
  const stillAt = frames.find((frame) => frame.now > 2500 && !frame.live);
  assert.ok(stillAt.now - 2500 <= 700, `still ${stillAt.now - 2500} ms after the car stops`);
  // Just before it is let go it has all but stopped: no snap to rest.
  const nearly = frames.filter((frame) => frame.live).pop();
  assert.ok(Math.abs(nearly.y) < 0.25 && Math.abs(nearly.x) < 0.05, `left at ${nearly.y}`);
});

test('a floor going by is a small tick, and only while the car is moving', () => {
  const plain = play({ floors: [] });
  const ticking = play({ floors: [700] });
  const gap = (now) => Math.abs(ticking.find((f) => f.now === now).y - plain.find((f) => f.now === now).y);
  assert.equal(gap(1696), 0);
  assert.equal(gap(1700), 0, 'it starts from nothing');
  assert.ok(gap(1716) > 0.6 && gap(1716) < 1.1, `tick of ${gap(1716)}`);
  assert.ok(gap(1900) < 0.02, 'gone a fifth of a second later');
  // After the car has landed a floor cannot go by.
  const ride = createRide();
  ride.depart(0, 1);
  ride.arrive(1000);
  const before = ride.at(1100).y;
  ride.pass(1090);
  assert.equal(ride.at(1100).y, before);
});

test('the doors meeting is a knock, with or without a ride, and it dies away', () => {
  const ride = createRide();
  ride.knock(500);
  assert.equal(ride.at(499).live, false);
  assert.ok(ride.at(500).live);
  assert.equal(ride.at(500).y, 0, 'it starts from nothing');
  assert.ok(ride.at(516).y > 0.6 && ride.at(516).y < 1, `knock of ${ride.at(516).y}`);
  assert.ok(Math.abs(ride.at(640).y) < 0.1);
  assert.deepEqual(ride.at(800), { x: 0, y: 0, live: false });
});

test('told to rest, the cab is at rest at once', () => {
  const ride = createRide();
  ride.depart(0, -1);
  assert.ok(ride.at(200).live);
  ride.rest();
  assert.deepEqual(ride.at(200), { x: 0, y: 0, live: false });
});

test('a second ride straight after the first starts from its own beginning', () => {
  const ride = createRide();
  ride.depart(0, 1);
  ride.arrive(900);
  ride.depart(1000, -1);
  assert.ok(ride.at(1100).y > 1, 'leaning the new way');
  assert.ok(ride.at(1100).live);
});
