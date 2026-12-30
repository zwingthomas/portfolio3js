// node --test src/floors/factory/__tests__/fields.test.mjs
//
// The backdrop's fields are laid out, and its runs timed, by plain functions
// (fields.js). These check the promises the drawing code leans on: there is
// ground under every part of every page, nothing moves when the room changes
// shape, a run never jumps, and the pointer parts the ground without folding it.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAP,
  MOST,
  MOVE,
  NARROW,
  PARALLAX,
  PERIOD,
  RUNS,
  SENT_BACK,
  SPAN,
  castOf,
  crossings,
  eyeAt,
  fieldAt,
  fieldsFor,
  inView,
  parted,
  placed,
  runAt,
  scaleAt,
  unit,
} from '../fields.js';

const SCREENS = [
  [390, 844],
  [600, 900],
  [908, 1080],
  [1440, 900],
  [2560, 1440],
];

test('the stage is ten units wide, and the world stops shrinking on a narrow page', () => {
  assert.equal(unit(1440), 1440 / SPAN);
  assert.equal(unit(2560), 2560 / SPAN);
  assert.equal(unit(NARROW), NARROW / SPAN);
  assert.equal(unit(390), NARROW / SPAN);
  assert.equal(unit(320), unit(390));
});

test('field k is the same field on every visit', () => {
  for (const k of [0, 1, 2, 7, 31]) assert.deepEqual(fieldAt(k), fieldAt(k));
});

test('the fields go down the page, a gap apart, on alternate sides, never two neighbours at one depth', () => {
  for (let k = 0; k < 40; k += 1) {
    const here = fieldAt(k);
    const next = fieldAt(k + 1);
    assert.ok(next.y < here.y, `field ${k + 1} is below field ${k}`);
    assert.ok(Math.abs(here.y - next.y - GAP) < 0.6, `about a gap apart at ${k}`);
    assert.ok(Math.sign(here.x) !== Math.sign(next.x), `sides alternate at ${k}`);
    assert.ok(Math.abs(here.z - next.z) > 1, `depths differ at ${k}`);
    assert.ok(Math.abs(here.x) <= 0.7, 'its middle is on the stage');
    assert.ok(here.dim > 0.4 && here.dim <= 1);
    assert.ok(here.radius >= 3 && here.radius <= 5.5);
  }
});

test('the first field lies right of the headline, tipped the way the sketch draws it', () => {
  const first = fieldAt(0);
  assert.ok(first.x > 0.3, 'right of the middle');
  assert.equal(first.elevation, 0.54);
  assert.equal(first.spin, 0);
  assert.equal(first.mirror, false);
  assert.equal(first.dim, 1);
});

test('the eye follows the scroll, slower than the page', () => {
  for (const [width, height] of SCREENS) {
    const top = eyeAt({ width, frameHeight: height });
    const down = eyeAt({ width, frameHeight: height, scrollTop: 1000 });
    assert.equal(top.top, 0);
    assert.ok(Math.abs(top.top - down.top - (PARALLAX * 1000) / unit(width)) < 1e-9);
    assert.ok(PARALLAX < 1);
    assert.ok(Math.abs(top.axis - down.axis - (top.top - down.top)) < 1e-9, 'the eye moves with the top edge');
  }
});

test('when the room grows taller (seen through the doorway) nothing moves: more is on show, that is all', () => {
  for (const [width, height] of SCREENS) {
    const inside = eyeAt({ width, frameHeight: height, scrollTop: 400 });
    const doorway = eyeAt({ width, frameHeight: height, viewHeight: height * 2.2, scrollTop: 400 });
    assert.equal(doorway.top, inside.top);
    assert.equal(doorway.axis, inside.axis);
    assert.equal(doorway.fov, inside.fov);
    assert.ok(doorway.tall > inside.tall);
    for (let k = 0; k < 6; k += 1) assert.deepEqual(placed(fieldAt(k), doorway), placed(fieldAt(k), inside));
  }
});

test('the first field is in view when a page opens, and gone once the page is far down', () => {
  for (const [width, height] of SCREENS) {
    assert.ok(inView(fieldAt(0), eyeAt({ width, frameHeight: height })), `${width}x${height} at the top`);
    assert.ok(!inView(fieldAt(0), eyeAt({ width, frameHeight: height, scrollTop: 9000 })), `${width}x${height} far down`);
    assert.ok(!inView(fieldAt(30), eyeAt({ width, frameHeight: height })), 'a field far below is not drawn at the top');
  }
});

test('there is ground under every part of every page, in the room and through the doorway', () => {
  for (const [width, height] of SCREENS) {
    for (const viewHeight of [height, Math.round(width * 1.25)]) {
      for (const pageHeight of [viewHeight, 3000, 6000, 12000]) {
        if (pageHeight < viewHeight) continue;
        const wanted = fieldsFor({ width, frameHeight: height, viewHeight, pageHeight });
        assert.ok(wanted >= 2 && wanted <= MOST);
        const last = Math.max(0, pageHeight - viewHeight);
        for (const scrollTop of [0, last / 3, (2 * last) / 3, last]) {
          const eye = eyeAt({ width, frameHeight: height, viewHeight, scrollTop });
          const seen = [];
          for (let k = 0; k < 200; k += 1) if (inView(fieldAt(k), eye)) seen.push(k);
          const where = `${width}x${height}, view ${viewHeight}, page ${pageHeight}, at ${Math.round(scrollTop)}`;
          assert.ok(seen.length >= 1, `something is in view: ${where}`);
          assert.ok(seen[seen.length - 1] < wanted, `every field in view exists (${seen[seen.length - 1]} < ${wanted}): ${where}`);
          // Fields overlap: wherever the page is, the ground reaches both the
          // top and the bottom of the view.
          const spans = seen.map((k) => placed(fieldAt(k), eye));
          assert.ok(Math.min(...spans.map((at) => at.down - at.reach)) < eye.tall * 0.5, `ground in the upper half: ${where}`);
          assert.ok(Math.max(...spans.map((at) => at.down + at.reach)) > eye.tall * 0.5, `ground in the lower half: ${where}`);
        }
      }
    }
  }
});

test('a very long page is given no more fields than the most allowed', () => {
  assert.equal(fieldsFor({ width: 390, frameHeight: 844, pageHeight: 400000 }), MOST);
});

test('things behind the plane are drawn smaller and things in front of it larger', () => {
  assert.equal(scaleAt(0), 1);
  assert.ok(scaleAt(-7) < 1);
  assert.ok(scaleAt(1) > 1);
});

// A run's place on a path whose stations are evenly spaced.
const STATIONS = [0, 0.25, 0.5, 0.75, 1];
const where = (run) => STATIONS[run.from] + (STATIONS[run.to] - STATIONS[run.from]) * run.part;

test('a run starts unseen at the rim, passes each gate in turn, sits, and is gone before the next one starts', () => {
  for (const again of [false, true]) {
    const start = runAt(0, again);
    assert.equal(where(start), 0);
    assert.equal(start.life, 0);
    let furthest = 0;
    let seated = false;
    for (let t = 0; t < PERIOD; t += 1 / 60) {
      const run = runAt(t, again);
      assert.ok(run.life >= 0 && run.life <= 1 && run.heat >= 0 && run.heat <= 1 && run.tone >= 0 && run.tone <= 1);
      if (!run.lunging) {
        assert.ok(where(run) >= furthest - 1e-9, `a run that is not sent back never goes backward (t=${t.toFixed(2)})`);
        furthest = Math.max(furthest, where(run));
      }
      if (run.seated) seated = true;
      if (seated) assert.equal(where(run), 1, 'once seated it stays seated');
    }
    assert.ok(seated);
    assert.equal(runAt(PERIOD - 0.01, again).life, 0, 'it has faded out before the period ends');
    assert.deepEqual(runAt(PERIOD + 3, again), runAt(3, again), 'and the next one is the same run again');
  }
});

test('a run never jumps: from one frame to the next it moves a little or not at all', () => {
  for (const again of [false, true]) {
    let before = where(runAt(0, again));
    for (let t = 1 / 120; t < PERIOD; t += 1 / 120) {
      const run = runAt(t, again);
      const now = where(run);
      // A glide eases away from its station. A lunge leaves it at once: that
      // is what makes it a lunge, and it is allowed a quicker first step.
      const most = run.lunging ? 0.03 : 0.012;
      assert.ok(Math.abs(now - before) < most, `step at ${t.toFixed(3)}: ${before} to ${now}`);
      before = now;
    }
  }
});

test('one run in five is sent back from the last gate once, in amber, and passes at the second attempt', () => {
  let lunged = false;
  let reached = 0;
  let passedAt = null;
  for (let t = 0; t < PERIOD; t += 1 / 120) {
    const run = runAt(t, true);
    if (run.lunging) {
      lunged = true;
      reached = Math.max(reached, run.part);
      assert.equal(run.from, 2);
      assert.equal(run.to, 3);
    }
    if (passedAt === null && run.to === 4 && run.moving) passedAt = t;
    assert.equal(runAt(t, false).lunging, false, 'a run that passes first time never lunges');
    assert.equal(runAt(t, false).tone, 0);
  }
  assert.ok(lunged);
  assert.ok(reached > 0.98, 'the lunge gets as far as the gate');
  const first = crossings(true).find((event) => event.gate === -1);
  assert.ok(first && passedAt > first.at + MOVE / 2, 'the pass comes after the refusal');
});

test('a gate answers each crossing once, in order, and a refusal is not a crossing of any gate', () => {
  const plain = crossings(false, 0.6);
  assert.deepEqual(plain.map((event) => event.gate), [0, 1, 2]);
  assert.ok(plain[0].at < plain[1].at && plain[1].at < plain[2].at);
  const again = crossings(true, 0.6);
  assert.deepEqual(again.map((event) => event.gate), [0, 1, 2, -1]);
  assert.equal(again[3].tone, 1);
  assert.ok(again[3].at < again[2].at, 'sent back first, then through');
  for (const event of [...plain, ...again]) assert.ok(event.at > 0 && event.at < PERIOD);
  // The moment a gate is crossed, the run is on that gate.
  for (const event of plain.slice(0, 2)) {
    const run = runAt(event.at, false);
    assert.ok(Math.abs(where(run) - STATIONS[event.station]) < 0.01);
  }
});

test('a field is never all moving or all still: its runs set off across the whole period', () => {
  for (const k of [0, 1, 5, 12]) {
    const field = fieldAt(k);
    const cast = castOf(field);
    assert.deepEqual(castOf(field), cast);
    assert.equal(cast.starts.length, RUNS);
    assert.equal(cast.again.length, RUNS);
    assert.equal(cast.again.filter(Boolean).length, SENT_BACK, 'one in five is sent back, in every field');
    assert.equal(SENT_BACK, 5);
    const phases = cast.starts.map((start) => ((start % PERIOD) + PERIOD) % PERIOD).sort((a, b) => a - b);
    for (let i = 1; i < RUNS; i += 1) {
      assert.ok(phases[i] - phases[i - 1] < (PERIOD / RUNS) * 2, 'no long gap between two starts');
    }
    for (const t of [0, 7.5, 19, 33]) {
      const moving = cast.starts.filter((start, run) => runAt(t + start, cast.again[run]).moving).length;
      assert.ok(moving <= 6, `only a few move at once (${moving} at ${t})`);
    }
  }
});

test('the ground keeps clear of the pointer, moves nothing far away, and never folds', () => {
  for (const radius of [30, 56, 80]) {
    assert.equal(parted(0, radius), radius);
    let before = parted(0, radius);
    for (let r = 0.5; r < radius * 6; r += 0.5) {
      const now = parted(r, radius);
      assert.ok(now >= radius - 1e-9, 'nothing ends up inside the hole');
      assert.ok(now >= r - 1e-9, 'nothing is pulled toward the pointer');
      assert.ok(now > before, `two points never change places (r=${r})`);
      if (r >= radius * 4) assert.equal(now, r);
      before = now;
    }
  }
  assert.equal(parted(40, 0), 40);
});
