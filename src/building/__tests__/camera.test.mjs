import test from 'node:test';
import assert from 'node:assert/strict';
import { DOOR_FRAME, cameraAt, measureCab } from '../geometry.js';

const near = (a, b, tolerance = 0.5) => Math.abs(a - b) <= tolerance;

test('on a laptop the doorway shows the whole width of the page', () => {
  const cab = measureCab(1440, 900, 16);
  const { room } = cameraAt(cab, 1);
  assert.ok(near(room.scale * 1440, cab.doorWidth), 'the page spans the doorway exactly');
  assert.ok(near(room.x, cab.centerX - cab.doorWidth / 2), 'and starts at its left edge');
});

test('on a wide monitor the doorway frames the middle of the page', () => {
  const cab = measureCab(2560, 1440, 16);
  const { room } = cameraAt(cab, 1);
  assert.ok(near(room.scale * DOOR_FRAME.width, cab.doorWidth), 'the slice spans the doorway');
  const doorLeft = cab.centerX - cab.doorWidth / 2;
  const hidden = (doorLeft - room.x) / room.scale;
  assert.ok(near(hidden, (2560 - DOOR_FRAME.width) / 2, 1), 'with the same amount of page hidden on each side');
});

test('a floor can keep its left edge in the doorway instead', () => {
  const cab = measureCab(2560, 1440, 16);
  const { room } = cameraAt(cab, 1, { width: 1440, align: 'start' });
  assert.ok(near(room.x, cab.centerX - cab.doorWidth / 2), 'the page starts at the doorway');
});

test('a scrollbar track is left outside the doorway', () => {
  const cab = measureCab(1440, 900, 16);
  const doorLeft = cab.centerX - cab.doorWidth / 2;
  const { room } = cameraAt(cab, 1, { ...DOOR_FRAME, gutter: 15 });
  assert.ok(near(room.scale * (1440 - 15), cab.doorWidth), 'the page without its track spans the doorway');
  assert.ok(near(room.x, doorLeft), 'and starts at its left edge');
  assert.ok(room.x + 1440 * room.scale > doorLeft + cab.doorWidth + 3, 'so the track falls behind the jamb');
  const wide = measureCab(2560, 1440, 16);
  const framed = cameraAt(wide, 1, { ...DOOR_FRAME, gutter: 15 }).room;
  const hidden = (wide.centerX - wide.doorWidth / 2 - framed.x) / framed.scale;
  assert.ok(near(hidden, (2560 - 15 - DOOR_FRAME.width) / 2, 1), 'and a wide page is centred on what is laid out');
  const inside = cameraAt(cab, 0, { ...DOOR_FRAME, gutter: 15 }).room;
  assert.equal(inside.scale, 1);
  assert.ok(near(inside.x, 0), 'standing in the room, nothing changes');
});

test('standing in the room, the page is the window, whatever the frame', () => {
  for (const [width, height] of [[390, 844], [1440, 900], [2560, 1440], [3440, 1440]]) {
    const cab = measureCab(width, height, 16);
    if (cab.layout === 'native') continue;
    const { room } = cameraAt(cab, 0);
    assert.equal(room.scale, 1);
    assert.ok(near(room.x, 0) && near(room.y, 0), `${width}x${height}: the room sits at the corner`);
    assert.ok(near(room.height, height, 1), `${width}x${height}: and is as tall as the window`);
  }
});

test('the walk through the doorway never jumps', () => {
  const cab = measureCab(2560, 1440, 16);
  let last = cameraAt(cab, 0).room;
  for (let step = 1; step <= 200; step += 1) {
    const next = cameraAt(cab, step / 200).room;
    assert.ok(Math.abs(next.scale - last.scale) < 0.02, `scale jumps at ${step / 200}`);
    assert.ok(Math.abs(next.x - last.x) < 24, `the page jumps sideways at ${step / 200}`);
    assert.ok(next.scale <= last.scale + 1e-9, 'the page only ever gets smaller on the way out');
    last = next;
  }
});
