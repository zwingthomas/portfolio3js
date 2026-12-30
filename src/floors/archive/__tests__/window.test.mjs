import test from 'node:test';
import assert from 'node:assert/strict';
import { SEGMENTS, advance, create, cut, finish, lead, logged, result, retune, step } from '../window.js';

// The sliding-window lab's simulation, and what the lab decides from it. The
// lab itself is a page; its rules are plain functions of the state.

const ended = (state) => state.status === 'done' || state.status === 'failed';

test('a finished run is written into the log once, and a replay of it once more', () => {
  // The run the floor opens on, carried on to its end.
  const first = finish(advance(create({ window: 4, loss: 0.1, mode: 'gbn', seed: 11 }), 12));
  assert.ok(ended(first));
  let note = logged(null, first);
  assert.equal(note.write, true);

  // Looked at again, it is the same run: a packet taken off the wire after the
  // end makes a new state, not a new run.
  const packet = lead(first, 'ack') ?? lead(first, 'data');
  const touched = packet ? cut(first, packet.id) : first;
  note = logged(note.last, touched);
  assert.equal(note.write, false);

  // A setting changed and changed back on the finished run: a fresh run with
  // the same seed and the same settings. It ends on the very same tick, which
  // is what left the lab's button reading "Pause" and the run out of the log.
  const again = create({ window: first.window, loss: first.loss, mode: first.mode, seed: first.seed });
  note = logged(note.last, again);
  assert.deepEqual(note, { last: null, write: false });
  let replay = again;
  while (!ended(replay)) {
    replay = step(replay);
    if (!ended(replay)) assert.equal(logged(note.last, replay).write, false);
  }
  assert.equal(replay.tick, first.tick, 'the replay did not end on the same tick, so it no longer tests this');
  note = logged(note.last, replay);
  assert.equal(note.write, true);
  assert.equal(logged(note.last, replay).write, false);
});

test('with motion off a run is finished in one go, and each new one is still written', () => {
  const one = finish(create({ window: 4, loss: 0.1, mode: 'gbn', seed: 12 }));
  const two = finish(create({ window: 4, loss: 0.1, mode: 'gbn', seed: 13 }));
  let note = logged(null, one);
  assert.equal(note.write, true);
  // Straight from one finished run to the next, with no run in progress seen between.
  note = logged(note.last, two);
  assert.equal(note.write, true);
  note = logged(note.last, two);
  assert.equal(note.write, false);
});

test('a run in progress is never written, whatever is done to it', () => {
  let state = create({ window: 3, loss: 0.2, mode: 'sr', seed: 5 });
  let last = null;
  for (let tick = 0; tick < 40 && !ended(state); tick += 1) {
    if (tick === 10) state = retune(state, { window: 6 });
    if (tick === 15) {
      const packet = lead(state, 'data');
      if (packet) state = cut(state, packet.id);
    }
    state = step(state);
    const note = logged(last, state);
    last = note.last;
    if (!ended(state)) assert.deepEqual(note, { last: null, write: false });
  }
});

test('every run the controls allow ends, with all it delivered counted once', () => {
  for (const mode of ['gbn', 'sr']) {
    for (const window of [1, 4, 8]) {
      for (const loss of [0, 0.2, 0.4]) {
        for (let seed = 1; seed <= 12; seed += 1) {
          const state = finish(create({ window, loss, mode, seed }));
          const where = `${mode} window ${window} loss ${loss} seed ${seed}`;
          assert.ok(ended(state), where);
          assert.equal(state.curve.length, state.tick + 1, where);
          if (state.status === 'done') assert.equal(state.expected, SEGMENTS, where);
          assert.ok(state.base <= state.expected, where);
          const run = result(state);
          assert.ok(Number.isFinite(run.goodput) && run.goodput >= 0, where);
        }
      }
    }
  }
});
