import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, PerspectiveCamera, Scene } from 'three';
import figure from '../scene.js';

// Plate 1 without a canvas: the figure is built into a scene nothing draws,
// which is enough to read what it tells its shaders.

function build(density) {
  globalThis.window = { devicePixelRatio: density };
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 400);
  const size = { width: 640, height: 640, dpr: density, aspect: 1 };
  const host = { querySelectorAll: () => [] };
  const plate = figure({ scene, camera, host, size, pointer: { x: 0, y: 0 }, params: { focus: null }, color: () => new Color(1, 1, 1) });
  plate.resize(size);
  const read = (name) => {
    const values = [];
    scene.traverse((object) => {
      const uniforms = object.material && object.material.uniforms;
      if (uniforms && uniforms[name]) values.push(uniforms[name].value);
    });
    return values;
  };
  return { plate, size, read };
}

test('the plate follows the screen when its pixel density changes', () => {
  const { plate, size, read } = build(1);
  const dots = read('uPixelRatio');
  const strokes = read('uStroke');
  assert.ok(dots.length >= 4, 'the plate has lost its dots');
  assert.equal(strokes.length, 2, 'a ring for each project mark, and one for the mark in focus');
  assert.ok(dots.every((value) => value === 1));

  // The window is dragged to a denser display, or the page is zoomed: the
  // stage measures again and hands the figure the new density.
  globalThis.window.devicePixelRatio = 2;
  size.dpr = 2;
  plate.resize(size);
  assert.deepEqual(read('uPixelRatio'), dots.map(() => 2));
  assert.deepEqual(read('uStroke'), strokes.map((value) => value * 2));

  // And back, as when the window returns to the first display.
  globalThis.window.devicePixelRatio = 1;
  size.dpr = 1;
  plate.resize(size);
  assert.deepEqual(read('uPixelRatio'), dots);
  assert.deepEqual(read('uStroke'), strokes);
  assert.doesNotThrow(() => plate.update(1, 0.016));
});

test('a plate first drawn on a dense screen starts at that density', () => {
  const dense = build(2);
  const plain = build(1);
  assert.ok(dense.read('uPixelRatio').every((value) => value === 2));
  assert.deepEqual(dense.read('uStroke'), plain.read('uStroke').map((value) => value * 2));
});
