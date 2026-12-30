// node --test src/building/__tests__/spin.test.mjs
//
// The express service has to be earned by whirling the lever. These cases
// feed the meter the same streams of movement a trackpad, a mouse wheel, a
// dragging hand and a keyboard produce, and check which of them open it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPRESS, createSpinMeter } from '../spin.js';

const NOTCHES = 9;
// The cab turns wheel travel into notches like this (see Building.jsx).
const fromWheel = (pixels) => Math.max(-1.25, Math.min(1.25, pixels / 110));

function trips(events) {
  const meter = createSpinMeter(NOTCHES);
  return events.some(([time, notches]) => meter.turn(time, notches));
}

// A trackpad swipe: a burst that decays, sampled every frame.
function swipe(start, pixelsPerSecond, lastFor = 2600, sign = 1) {
  const events = [];
  for (let t = 0; t < lastFor; t += 1000 / 60) {
    const pixels = (pixelsPerSecond * Math.exp(-t / 500)) / 60;
    if (pixels < 0.5) break;
    events.push([start + t, sign * fromWheel(pixels)]);
  }
  return events;
}

// A hand winding the lever round at a steady rate.
function wind(turnsPerSecond, seconds, sign = 1) {
  const events = [];
  for (let t = 0; t < seconds * 1000; t += 1000 / 60) {
    events.push([t, (sign * turnsPerSecond * NOTCHES) / 60]);
  }
  return events;
}

// A notched mouse wheel: a quick run of clicks, a pause, and again.
function ratchet(clicks, flickMs, gapMs, totalMs) {
  const events = [];
  for (let t = 0; t < totalMs; t += flickMs + gapMs) {
    for (let i = 0; i < clicks; i += 1) events.push([t + (i * flickMs) / clicks, fromWheel(110)]);
  }
  return events;
}

test('the rule asks for four turns in two seconds', () => {
  assert.equal(EXPRESS.turns, 4);
  assert.equal(EXPRESS.window, 2000);
  assert.equal(EXPRESS.presses, 10);
});

test('an ordinary scroll does not call the express', () => {
  assert.equal(trips(swipe(0, 2500)), false);
  assert.equal(trips(swipe(0, 5000)), false);
});

test('one hard fling does not, however hard: it coasts and dies away', () => {
  assert.equal(trips(swipe(0, 9000)), false);
  assert.equal(trips(swipe(0, 20000)), false);
});

test('two firm swipes with a breath between them do not', () => {
  assert.equal(trips([...swipe(0, 5000, 700), ...swipe(700, 5000)]), false);
});

test('winding the lever at two turns a second and more does', () => {
  assert.equal(trips(wind(2.1, 3.5)), true);
  assert.equal(trips(wind(3, 3.5)), true);
  assert.equal(trips(wind(3, 3.5, -1)), true);
});

test('winding it slower than that does not, for as long as you like', () => {
  assert.equal(trips(wind(1.5, 8)), false);
  assert.equal(trips(wind(1.9, 8)), false);
});

test('it takes most of the two seconds, not an instant', () => {
  const meter = createSpinMeter(NOTCHES);
  const first = wind(3, 3.5).find(([time, notches]) => meter.turn(time, notches));
  assert.ok(first[0] > 1500, `tripped after ${first[0]} ms`);
});

test('wagging the lever back and forth never does', () => {
  const events = [];
  for (let t = 0; t < 6000; t += 1000 / 60) {
    events.push([t, (Math.floor(t / 250) % 2 ? -1 : 1) * 0.9]);
  }
  assert.equal(trips(events), false);
});

test('a change of direction starts the count again', () => {
  const meter = createSpinMeter(NOTCHES);
  const forward = wind(3, 1.6);
  for (const [time, notches] of forward) assert.equal(meter.turn(time, notches), false);
  assert.ok(meter.level(1600) > 0.9);
  meter.turn(1610, -0.4);
  assert.ok(meter.level(1610) < 0.1);
});

test('a mouse wheel spun in quick, full flicks does; lazier flicks do not', () => {
  assert.equal(trips(ratchet(6, 120, 180, 3200)), true);
  assert.equal(trips(ratchet(4, 120, 180, 3200)), false);
});

test('ten quick presses of one arrow key do', () => {
  const meter = createSpinMeter(NOTCHES);
  const results = Array.from({ length: 10 }, (_, i) => meter.press(i * 140, 1));
  assert.deepEqual(results.slice(0, 9), new Array(9).fill(false));
  assert.equal(results[9], true);
});

test('slow presses, or presses that swap direction, do not', () => {
  const slow = createSpinMeter(NOTCHES);
  assert.equal(Array.from({ length: 20 }, (_, i) => slow.press(i * 200, 1)).some(Boolean), false);
  const mixed = createSpinMeter(NOTCHES);
  assert.equal(
    Array.from({ length: 30 }, (_, i) => mixed.press(i * 100, i % 7 === 6 ? -1 : 1)).some(Boolean),
    false,
  );
});

test('reset forgets a spin in progress', () => {
  const meter = createSpinMeter(NOTCHES);
  for (const [time, notches] of wind(3, 1.5)) meter.turn(time, notches);
  meter.reset();
  assert.equal(meter.level(1500), 0);
});
