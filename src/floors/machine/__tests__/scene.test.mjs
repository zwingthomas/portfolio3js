// node --test src/floors/machine/__tests__/scene.test.mjs
//
// The hoist drawing answers the keys under it and has to stay in proportion
// on any screen. three.js builds its objects without a graphics card, so the
// drawing can be made here, handed a stage that only looks like one, and
// played a frame at a time.

import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, PerspectiveCamera, Scene } from 'three';
import figure from '../scene.js';
import { FLOORS } from '../../../building/floors.js';

// The drawing reads the screen's pixel density when it makes its dots.
globalThis.window = { devicePixelRatio: 2 };

const FRAME = 1 / 60;
const keyOf = (index) => FLOORS[index].key;

// What the stage hands a figure (see shared/stage/kit.js), as far as this
// drawing uses it. `steps` collects what the drawing tells the floor.
function standIn({ call = null, reduced = false, dpr = 2 } = {}) {
  const steps = [];
  const onStep = (step) => steps.push(step);
  const size = { width: 900, height: 420, dpr, aspect: 900 / 420 };
  const stage = {
    scene: new Scene(),
    camera: new PerspectiveCamera(32, size.aspect, 0.1, 400),
    renderer: { getDrawingBufferSize: (target) => target.set(size.width * size.dpr, size.height * size.dpr) },
    size,
    pointer: { x: 0, y: 0 },
    params: { onStep, call },
    reduced,
    color: () => new Color(0.5, 0.6, 0.7),
  };
  const drawn = figure(stage);
  drawn.resize(size);
  return { drawn, stage, size, steps, onStep };
}

// Plays the drawing from `from` for `seconds`, and says when it first stood
// still at `floor`, in seconds from the start, or null.
function firstStopAt(played, floor, seconds, from = 0) {
  for (let time = from; time < from + seconds; time += FRAME) {
    played.drawn.update(time, FRAME);
    const last = played.steps[played.steps.length - 1];
    if (last && !last.moving && last.floor === keyOf(floor)) return time - from;
  }
  return null;
}

test('left alone, the model does not reach the top floor in the first ten seconds of its tour', () => {
  // What the next two cases are measured against.
  assert.equal(firstStopAt(standIn(), 9, 10), null);
});

test('a key pressed once the drawing is up sends the model there', () => {
  const played = standIn();
  played.drawn.update(0, 0);
  played.drawn.setParams({ onStep: played.onStep, call: { id: 1, floor: 9 } });
  const took = firstStopAt(played, 9, 10);
  assert.notEqual(took, null);
  assert.ok(took < 6);
});

test('a key pressed while the drawing was still loading is answered when it arrives', () => {
  // The call is already in what the drawing is made with.
  const played = standIn({ call: { id: 1, floor: 9 } });
  const took = firstStopAt(played, 9, 10);
  assert.notEqual(took, null);
  assert.ok(took < 6);
  // And it is answered once: the same call handed over again changes nothing.
  const before = played.steps.length;
  played.drawn.setParams({ onStep: played.onStep, call: { id: 1, floor: 9 } });
  played.drawn.update(10, FRAME);
  assert.equal(played.steps.length, before);
});

test('with motion reduced, a call made while loading is shown already arrived', () => {
  const played = standIn({ call: { id: 1, floor: 3 }, reduced: true });
  played.drawn.update(played.drawn.still, 0);
  const last = played.steps[played.steps.length - 1];
  assert.deepEqual([last.floor, last.moving], [keyOf(3), false]);
});

// Every dot cloud and every stroke in the drawing, by the uniform that sizes it.
function sized(stage) {
  const dots = [];
  const strokes = [];
  stage.scene.traverse((object) => {
    const uniforms = object.material && object.material.uniforms;
    if (!uniforms) return;
    if (uniforms.uPixelRatio) dots.push(uniforms.uPixelRatio.value);
    if (uniforms.uWidth) strokes.push(uniforms.uWidth.value);
  });
  return { dots, strokes };
}

test('when the screen’s pixel density changes, the dots follow it as the strokes do', () => {
  const played = standIn({ dpr: 2 });
  const before = sized(played.stage);
  assert.ok(before.dots.length > 0 && before.strokes.length > 0);
  assert.ok(before.dots.every((ratio) => ratio === 2));
  // The page is zoomed to twice the size: the stage tells the drawing.
  played.size.dpr = 4;
  played.drawn.resize(played.size);
  const after = sized(played.stage);
  assert.ok(after.dots.every((ratio) => ratio === 4));
  after.strokes.forEach((width, index) => assert.equal(width, before.strokes[index] * 2));
});

test('the drawing is made and played on a stage of no size at all without a number going astray', () => {
  // A stage that has not been laid out yet is handed over as one pixel square.
  const steps = [];
  const size = { width: 1, height: 1, dpr: 1, aspect: 1 };
  const stage = {
    scene: new Scene(),
    camera: new PerspectiveCamera(32, 1, 0.1, 400),
    renderer: { getDrawingBufferSize: (target) => target.set(1, 1) },
    size,
    pointer: { x: 0, y: 0 },
    params: { onStep: (step) => steps.push(step), call: null },
    reduced: false,
    color: () => new Color(1, 1, 1),
  };
  const drawn = figure(stage);
  drawn.resize(size);
  for (let time = 0; time < 2; time += 0.25) drawn.update(time, 0.25);
  assert.ok(steps.length > 0);
  stage.scene.traverse((object) => {
    for (const part of [object.position, object.rotation, object.scale]) {
      assert.ok(Number.isFinite(part.x) && Number.isFinite(part.y) && Number.isFinite(part.z));
    }
    for (const uniform of Object.values((object.material && object.material.uniforms) || {})) {
      if (typeof uniform.value === 'number') assert.ok(Number.isFinite(uniform.value));
    }
  });
  assert.ok(Number.isFinite(stage.camera.position.z));
});
