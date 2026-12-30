import test from 'node:test';
import assert from 'node:assert/strict';
import { createLift } from '../lift.js';
import { attachPullback } from '../pullback.js';

// pullback.js listens to the shaft and, for keys, to the window. Node has
// neither, so these stand in: each remembers its listeners and lets a test
// fire them.
function listening() {
  const handlers = new Map();
  return {
    addEventListener: (type, handler) => handlers.set(type, handler),
    removeEventListener: (type) => handlers.delete(type),
    fire: (type, event = {}) => handlers.get(type)?.(event),
    has: (type) => handlers.has(type),
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function room() {
  const frame = listening();
  globalThis.window = frame;
  const shaft = { ...listening(), scrollTop: 0, scrollHeight: 1636, clientHeight: 900 };
  const lift = createLift({ floorCount: 11, initialFloor: 1, initialInside: true });
  const detach = attachPullback({ shaft, lift });
  // The runway is scrolled to `top`, as the browser would report it.
  const scrollTo = (top) => {
    shaft.scrollTop = top;
    shaft.fire('scroll');
  };
  return { shaft, lift, frame, detach, scrollTo };
}

test('a scroll of the runway with no hand behind it is undone and pulls nothing', () => {
  // This is what a jump to a section near the end of a page does: the page
  // cannot bring the target to its top, and the rest lands on the runway.
  const { shaft, lift, scrollTo, detach } = room();
  scrollTo(420);
  assert.equal(lift.values.phase, 'floor');
  assert.equal(lift.values.cam, 0);
  assert.equal(shaft.scrollTop, 0, 'the runway is put back');
  detach();
});

test('the wheel pulls', () => {
  const { shaft, lift, scrollTo, detach } = room();
  shaft.fire('wheel', {});
  scrollTo(120);
  assert.equal(lift.values.phase, 'pull');
  assert.ok(lift.values.cam > 0);
  detach();
});

test('a wheel with Control held is a zoom, not a scroll', () => {
  const { shaft, lift, scrollTo, detach } = room();
  shaft.fire('wheel', { ctrlKey: true });
  scrollTo(120);
  assert.equal(lift.values.phase, 'floor');
  detach();
});

test('a tap is not a scroll, a dragging finger is', () => {
  const { shaft, lift, scrollTo, detach } = room();
  shaft.fire('touchstart', { touches: [{ clientY: 700 }] });
  shaft.fire('touchend', { touches: [] });
  // The tap pressed a link that jumps down the page.
  scrollTo(300);
  assert.equal(lift.values.phase, 'floor', 'a tap followed by a jump pulls nothing');

  shaft.fire('touchstart', { touches: [{ clientY: 700 }] });
  shaft.fire('touchmove', { touches: [{ clientY: 640 }] });
  scrollTo(60);
  assert.equal(lift.values.phase, 'pull', 'a finger dragging up the page pulls');
  detach();
});

test('a key that scrolls pulls; a key that works a control does not', () => {
  const { lift, frame, scrollTo, detach } = room();
  const button = { closest: (selector) => (selector.includes('button') ? {} : null) };
  const page = { closest: () => null };
  frame.fire('keydown', { key: 'Enter', target: page });
  scrollTo(200);
  assert.equal(lift.values.phase, 'floor', 'Enter does not scroll');
  frame.fire('keydown', { key: ' ', target: button });
  scrollTo(200);
  assert.equal(lift.values.phase, 'floor', 'Space on a button presses the button');
  frame.fire('keydown', { key: 'PageDown', target: page });
  scrollTo(200);
  assert.equal(lift.values.phase, 'pull', 'Page Down on the page scrolls it');
  detach();
});

test('once a pull is under way, the scroll that carries it on needs no fresh input', () => {
  const { shaft, lift, scrollTo, detach } = room();
  shaft.fire('wheel', {});
  scrollTo(80);
  const first = lift.values.cam;
  // The browser glides on after the last wheel event.
  scrollTo(140);
  assert.ok(lift.values.cam > first);
  detach();
});

test('taken off in the middle of a pull, the visitor is put back in the room', async () => {
  const { shaft, lift, frame, scrollTo, detach } = room();
  shaft.fire('wheel', {});
  scrollTo(90);
  assert.equal(lift.values.phase, 'pull');
  detach();
  await settle();
  assert.equal(lift.values.phase, 'floor');
  assert.equal(lift.values.cam, 0);
  assert.equal(shaft.scrollTop, 0);
  assert.ok(!frame.has('keydown') && !shaft.has('scroll') && !shaft.has('wheel'), 'and nothing is left listening');
});
