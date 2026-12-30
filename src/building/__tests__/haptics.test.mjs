// node --test src/building/__tests__/haptics.test.mjs
//
// Vibration is a courtesy: only some browsers have it, a browser allows it
// only after the visitor has touched the page, and nothing may be thrown or
// logged where it is missing or refused.

import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL, createHaptics } from '../haptics.js';

// A window as far as haptics.js looks at one.
function phone({ vibrate = true, coarse = true, activation, hidden = false, throws = false } = {}) {
  const calls = [];
  const listeners = new Map();
  const host = {
    navigator: {},
    document: { hidden },
    matchMedia: (query) => ({ matches: query === '(pointer: coarse)' ? coarse : false }),
    addEventListener: (type, handler) => listeners.set(type, handler),
    removeEventListener: (type) => listeners.delete(type),
  };
  if (vibrate) {
    host.navigator.vibrate = (pattern) => {
      if (throws) throw new Error('refused');
      calls.push(pattern);
      return true;
    };
  }
  if (activation !== undefined) host.navigator.userActivation = { hasBeenActive: activation };
  const touch = () => listeners.get('pointerdown')?.();
  return { host, calls, listeners, touch };
}

test('a browser with no vibration is never asked, and nothing is thrown', () => {
  const { host, calls, listeners } = phone({ vibrate: false });
  const haptics = createHaptics(host);
  assert.equal(haptics.able, false);
  for (const feel of [haptics.depart, haptics.pass, haptics.arrive, haptics.doors]) assert.equal(feel(), false);
  assert.equal(haptics.notch(0), false);
  assert.equal(calls.length, 0);
  assert.equal(listeners.size, 0, 'and it listens for nothing');
  assert.doesNotThrow(() => createHaptics(null).depart());
  assert.doesNotThrow(() => createHaptics({}).arrive());
});

test('nothing is asked of the browser until the visitor has touched the page', () => {
  const { host, calls, touch } = phone();
  const haptics = createHaptics(host);
  assert.equal(haptics.depart(), false);
  assert.equal(calls.length, 0);
  touch();
  assert.equal(haptics.depart(), true);
  assert.deepEqual(calls, [FEEL.depart]);
});

test("where the browser keeps count of that itself, its word is taken", () => {
  const untouched = phone({ activation: false });
  const waiting = createHaptics(untouched.host);
  untouched.touch();
  assert.equal(waiting.arrive(), false, 'the browser says not yet');
  const touched = phone({ activation: true });
  assert.equal(createHaptics(touched.host).arrive(), true);
  assert.deepEqual(touched.calls, [FEEL.arrive]);
});

test('only something held in the hand is asked: a laptop with a touchscreen has nothing to shake', () => {
  const { host, calls, touch } = phone({ coarse: false });
  const haptics = createHaptics(host);
  touch();
  assert.equal(haptics.depart(), false);
  assert.equal(calls.length, 0);
});

test('not while the page is hidden, and not when the visitor has asked for less motion', () => {
  const hidden = phone({ hidden: true });
  const away = createHaptics(hidden.host);
  hidden.touch();
  assert.equal(away.depart(), false);
  const { host, calls, touch } = phone();
  const haptics = createHaptics(host);
  touch();
  haptics.setQuiet(true);
  assert.equal(haptics.arrive(), false);
  haptics.setQuiet(false);
  assert.equal(haptics.arrive(), true);
  assert.equal(calls.length, 1);
});

test('a browser that refuses by throwing is taken to have said no', () => {
  const { host, touch } = phone({ throws: true });
  const haptics = createHaptics(host);
  touch();
  assert.doesNotThrow(() => haptics.depart());
  assert.equal(haptics.depart(), false);
});

test('a lever spun fast is a purr, not one long buzz', () => {
  const { host, calls, touch } = phone();
  const haptics = createHaptics(host);
  touch();
  let felt = 0;
  // A notch every 10 ms for a second.
  for (let now = 0; now < 1000; now += 10) if (haptics.notch(now)) felt += 1;
  assert.ok(felt >= 20 && felt <= 27, `${felt} ticks in a second`);
  assert.ok(calls.every((pattern) => pattern === FEEL.notch));
});

test('everything it asks for is short: a tick under a fingertip, not an alarm', () => {
  for (const [name, pattern] of Object.entries(FEEL)) {
    const parts = Array.isArray(pattern) ? pattern : [pattern];
    assert.ok(parts.every((ms) => Number.isInteger(ms) && ms > 0 && ms <= 40), name);
    assert.ok(parts.reduce((sum, ms) => sum + ms, 0) <= 70, `${name} is over in a blink`);
  }
});

test('let go of, it stops listening', () => {
  const { host, listeners } = phone();
  const haptics = createHaptics(host);
  assert.equal(listeners.size, 3);
  haptics.dispose();
  assert.equal(listeners.size, 0);
});
