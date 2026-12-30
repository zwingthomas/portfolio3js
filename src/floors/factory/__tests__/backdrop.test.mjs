// node --test src/floors/factory/__tests__/backdrop.test.mjs
//
// The backdrop builds its ground and its fields without a graphics card:
// three.js makes its objects without one, so the figure can be handed a stage
// that only looks like one and asked what it has set up at each moment.

import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, CustomBlending, OneFactor, PerspectiveCamera, Scene, Vector3 } from 'three';
import figure, { buildGround } from '../backdrop.js';
import { PARALLAX, RUNS, unit } from '../fields.js';

// The figure reads the screen's pixel density when it is made.
globalThis.window = { devicePixelRatio: 2 };

// What the stage hands a figure (see shared/stage/runtime.js), as far as this
// figure uses it. The scroller is the page: how far down it is, how long it is.
function standIn({ width = 1440, height = 900, boxHeight = height, pageHeight = 3143, reduced = false } = {}) {
  const scroller = { scrollTop: 0, scrollHeight: pageHeight };
  const size = { width, height, dpr: 2, aspect: width / height, boxWidth: width, boxHeight };
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false };
  const stage = {
    scene: new Scene(),
    camera: new PerspectiveCamera(32, size.aspect, 0.1, 400),
    canvas: { getBoundingClientRect: () => ({ width, height: boxHeight }) },
    size,
    pointer,
    params: { scroller },
    reduced,
    color: () => new Color(0.5, 0.6, 0.7),
  };
  const drawn = figure(stage);
  drawn.resize(size);
  const fields = () => stage.scene.children;
  const shown = () => fields().map((group, k) => (group.visible ? k : -1)).filter((k) => k >= 0);
  const materials = () => {
    const found = [];
    stage.scene.traverse((object) => {
      if (object.material) found.push(object.material);
    });
    return found;
  };
  return { stage, drawn, scroller, size, pointer, fields, shown, materials };
}

test('the ground is built once: a lattice, contours, three gates and one path a run', () => {
  const ground = buildGround(80);
  assert.equal(ground.paths.length, RUNS);
  assert.ok(ground.count > 1500 && ground.count < 6000, `${ground.count} dots`);
  assert.ok(buildGround(120).count > ground.count, 'a wider stage gets a finer lattice');
  for (const path of ground.paths) {
    const [rim, first, second, last, seat] = path.stations;
    assert.equal(rim, 0);
    assert.equal(seat, 1);
    assert.ok(first > 0 && first < second && second < last && last < 1, 'the gates come in order down every path');
    assert.ok(path.through > 0 && path.through < 1);
  }
  assert.ok(ground.contours.instanceCount > 1000);
  assert.equal(ground.gates.instanceCount % 3, 0);
  assert.equal(ground.traces.instanceCount % RUNS, 0);
});

test('at the top of a page the first field is drawn, beside the headline', () => {
  const { drawn, fields, shown } = standIn();
  drawn.update(12, 0.016);
  assert.ok(fields().length >= 2);
  assert.ok(shown().includes(0));
  assert.ok(fields()[0].position.x > 0, 'right of the middle');
  // Every part of it is there: dots, contours, gates, paths, runs, ripples.
  assert.equal(fields()[0].children.length, 6);
});

test('a longer page is given more fields, and scrolling to its end draws the later ones and drops the first', () => {
  const short = standIn({ pageHeight: 1800 });
  short.drawn.update(1, 0.016);
  const long = standIn({ pageHeight: 14000 });
  long.drawn.update(1, 0.016);
  assert.ok(long.fields().length > short.fields().length);
  long.scroller.scrollTop = 14000 - 900;
  long.drawn.update(1.1, 0.016);
  assert.ok(!long.shown().includes(0));
  assert.ok(long.shown().length >= 1);
  assert.ok(Math.max(...long.shown()) > 10);
});

test('a page that grows while it is open (a log filling up) gets more ground as it grows', () => {
  const { drawn, scroller, fields } = standIn({ pageHeight: 2000 });
  drawn.update(1, 0.016);
  const before = fields().length;
  scroller.scrollHeight = 9000;
  drawn.update(1.1, 0.016);
  assert.ok(fields().length > before);
});

test('the eye follows the page, slower than the page', () => {
  const { drawn, scroller, stage } = standIn();
  drawn.update(1, 0.016);
  const top = stage.camera.position.y;
  scroller.scrollTop = 1000;
  drawn.update(1.1, 0.016);
  assert.ok(Math.abs(top - stage.camera.position.y - (PARALLAX * 1000) / unit(1440)) < 1e-6);
});

// Where a point of the world lands on the stage: 1 at the top edge, -1 at the bottom.
function onStage(stage, x, y, z) {
  stage.camera.updateMatrixWorld();
  return new Vector3(x, y, z).project(stage.camera);
}

test('through the doorway the room is taller: the same view is cut lower, and nothing at the top moves', () => {
  const inside = standIn({ width: 1440, height: 900 });
  inside.drawn.update(1, 0.016);
  const doorway = standIn({ width: 1440, height: 900, boxHeight: 1757 });
  doorway.drawn.update(1, 0.016);
  // The top edge of the view, on the plane the page scrolls against.
  assert.ok(Math.abs(onStage(inside.stage, 0, 0, 0).y - 1) < 1e-6);
  assert.ok(Math.abs(onStage(doorway.stage, 0, 0, 0).y - 1) < 1e-6);
  // A point 300 px down the room is 300 px down it in both.
  const down = -300 / unit(1440);
  const insidePx = ((1 - onStage(inside.stage, 0, down, 0).y) / 2) * 900;
  const doorwayPx = ((1 - onStage(doorway.stage, 0, down, 0).y) / 2) * 1757;
  assert.ok(Math.abs(insidePx - 300) < 1e-3, `inside: ${insidePx}`);
  assert.ok(Math.abs(doorwayPx - 300) < 1e-3, `doorway: ${doorwayPx}`);
  // And a point off the plane keeps its place too: the fields do not slide as the room grows.
  const a = onStage(inside.stage, 2, -3, -6);
  const b = onStage(doorway.stage, 2, -3, -6);
  assert.ok(Math.abs(((1 - a.y) / 2) * 900 - ((1 - b.y) / 2) * 1757) < 1e-3);
  assert.ok(Math.abs(a.x - b.x) < 1e-9);
  // More of the ground is on show in the taller room.
  assert.ok(doorway.shown().length >= inside.shown().length);
});

test('the canvas keeps its size while the room changes shape: the grain says how its pixels lie', () => {
  const { drawn, size, materials } = standIn({ width: 1440, height: 900 });
  drawn.update(1, 0.016);
  const grain = materials()[0].uniforms.uGrain.value;
  assert.deepEqual([grain.x, grain.y], [2, 2]);
  drawn.resize({ ...size, boxHeight: 1800 });
  assert.deepEqual([grain.x, grain.y], [2, 1], 'twice as tall a room: half as many pixels a CSS pixel, top to bottom');
  const box = materials()[0].uniforms.uBox.value;
  assert.deepEqual([box.x, box.y], [1440, 1800]);
});

test('the ground opens under the pointer, follows it, and closes when it leaves', () => {
  const { drawn, pointer, materials } = standIn();
  drawn.update(1, 0.016);
  const holes = materials()[0].uniforms.uHole.value;
  assert.ok(holes.every((hole) => hole.z === 0), 'no pointer, no opening');
  pointer.active = true;
  pointer.targetX = 0.2;
  pointer.targetY = -0.4;
  for (let frame = 0; frame < 90; frame += 1) drawn.update(1 + frame / 60, 1 / 60);
  for (const hole of holes) {
    assert.ok(hole.z > 20, `open: ${hole.z}`);
    assert.ok(Math.abs(hole.x - 0.6 * 1440) < 2 && Math.abs(hole.y - 0.3 * 900) < 2, 'where the pointer is');
  }
  // It moves: the first follower is there almost at once, the last trails.
  pointer.targetX = -0.5;
  for (let frame = 0; frame < 6; frame += 1) drawn.update(3 + frame / 60, 1 / 60);
  assert.ok(holes[0].x < holes[2].x, 'the first follower leads');
  pointer.active = false;
  for (let frame = 0; frame < 240; frame += 1) drawn.update(4 + frame / 60, 1 / 60);
  assert.ok(holes.every((hole) => hole.z === 0), 'closed again');
});

test('with motion reduced the ground does not open for the pointer', () => {
  const { drawn, pointer, materials } = standIn({ reduced: true });
  pointer.active = true;
  for (let frame = 0; frame < 60; frame += 1) drawn.update(drawn.still, 1 / 60);
  assert.ok(materials()[0].uniforms.uHole.value.every((hole) => hole.z === 0));
});

test('every run of a field in view is somewhere on its path, and what is drawn of it is between nothing and all', () => {
  const { drawn, fields } = standIn();
  for (const time of [0, 5.3, 12, 20.1, 33.9, 61]) {
    drawn.update(time, 0.016);
    const traces = fields()[0].children[3].material.uniforms;
    for (const name of ['uHead', 'uReach', 'uHeat', 'uTone', 'uLife']) {
      assert.equal(traces[name].value.length, RUNS);
      for (const value of traces[name].value) assert.ok(value >= 0 && value <= 1, `${name} at ${time}: ${value}`);
    }
    for (let run = 0; run < RUNS; run += 1) {
      assert.ok(traces.uReach.value[run] <= traces.uHead.value[run] + 1e-6, 'a line is never drawn past its run');
    }
    const marks = fields()[0].children[4].geometry.attributes;
    for (let run = 0; run < RUNS; run += 1) {
      assert.ok(Number.isFinite(marks.position.getX(run) + marks.position.getY(run) + marks.position.getZ(run)));
      assert.ok(marks.aAlpha.getX(run) >= 0 && marks.aAlpha.getX(run) <= 1);
    }
  }
});

test('everything it draws is light a browser can show: the kit blend, and the output step that goes with it', () => {
  const { drawn, materials } = standIn();
  drawn.update(1, 0.016);
  assert.ok(materials().length >= 12);
  for (const material of materials()) {
    assert.equal(material.blending, CustomBlending);
    assert.equal(material.blendSrc, OneFactor);
    assert.equal(material.blendDst, OneFactor);
    assert.equal(material.blendSrcAlpha, OneFactor);
    assert.equal(material.blendDstAlpha, OneFactor);
    const shader = { fragmentShader: material.fragmentShader };
    material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader, /gl_FragColor\.rgb \* gl_FragColor\.a/);
    assert.equal(material.depthTest, false);
  }
});
