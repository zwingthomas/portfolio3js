import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_WINDOW, NONE, STEPS, current, latest, nextAct, observe, tally, wanted } from '../lesson.js';
import { WINDOW_MAX, advance, create, cut, finish, lead, retune } from '../window.js';
import { HABITS } from '../notebook.js';
import { byId } from '../projects.js';

// The cell as the floor opens it: twelve ticks in, with packets on the wire.
const opening = () => advance(create({ window: BASE_WINDOW, loss: 0.1, mode: 'gbn', seed: 11 }), 12);
const dropFrom = (state, kind = 'data') => cut(state, lead(state, kind).id);

test('nothing is ticked until the visitor does something', () => {
  const sim = opening();
  assert.equal(observe(NONE, sim, false), NONE, 'the same object back when nothing changed');
  assert.equal(current(NONE), 'run');
  assert.equal(tally(NONE), 0);
  // The cell opens part-way through a transfer; that is not the visitor's doing.
  assert.ok(sim.tick > 0 && lead(sim, 'data'));
});

test('each of the four is ticked by the cell’s own state, and stays ticked', () => {
  let sim = opening();
  let done = observe(NONE, sim, true);
  assert.deepEqual(done, { ...NONE, run: true });
  assert.equal(current(done), 'drop');

  // A segment taken off the wire by hand.
  sim = dropFrom(sim);
  done = observe(done, sim, false);
  assert.equal(done.drop, true);
  assert.equal(done.repair, false, 'go-back-N is not a change of repair');
  assert.equal(current(done), 'repair');

  // The next tick carries no "cut" event: the step stays done.
  sim = advance(sim, 3);
  assert.equal(observe(done, sim, false), done);

  // Selective repeat, and another one lost.
  sim = advance(create({ window: BASE_WINDOW, loss: 0, mode: 'sr', seed: 12 }), 6);
  assert.equal(observe(done, sim, false).repair, false, 'switching alone is half the step');
  done = observe(done, dropFrom(sim), false);
  assert.equal(done.repair, true);
  assert.equal(current(done), 'widen');

  // A wider window.
  done = observe(done, retune(sim, { window: BASE_WINDOW + 1 }), false);
  assert.deepEqual(done, { run: true, drop: true, repair: true, widen: true });
  assert.equal(current(done), null);
  assert.equal(tally(done), STEPS.length);
});

test('an acknowledgement taken off the wire is not the loss the lesson asks for', () => {
  let sim = opening();
  // Run on until an acknowledgement is in flight.
  for (let guard = 0; guard < 40 && !lead(sim, 'ack'); guard += 1) sim = advance(sim, 1);
  assert.ok(lead(sim, 'ack'), 'no acknowledgement ever flew');
  assert.equal(observe(NONE, dropFrom(sim, 'ack'), false).drop, false);
});

test('a loss under selective repeat ticks both the loss and the change of repair', () => {
  const sim = advance(create({ window: BASE_WINDOW, loss: 0, mode: 'sr', seed: 3 }), 6);
  const done = observe({ ...NONE, run: true }, dropFrom(sim), false);
  assert.equal(done.drop, true);
  assert.equal(done.repair, true);
});

test('a narrower window is not a wider one', () => {
  const sim = retune(opening(), { window: BASE_WINDOW - 1 });
  assert.equal(observe(NONE, sim, false).widen, false);
  assert.ok(BASE_WINDOW < WINDOW_MAX, 'there is no wider window to try');
});

test('the note on show is the one for the step ticked last', () => {
  const one = { ...NONE, run: true };
  assert.equal(latest(NONE, one), 'run');
  assert.equal(latest(one, one, 'run'), 'run', 'nothing new: the note stays');
  const both = { ...one, drop: true, repair: true };
  assert.equal(latest(one, both, 'run'), 'repair', 'two at once: the later step’s note');
  assert.equal(latest(NONE, NONE), null);
});

test('the card’s button always has something the cell can do', () => {
  const sim = opening();
  assert.deepEqual(nextAct(NONE, sim), { act: 'run', label: 'Run' });
  assert.deepEqual(nextAct(NONE, finish(sim)), { act: 'run', label: 'Run it again' });

  const ran = { ...NONE, run: true };
  assert.deepEqual(nextAct(ran, sim), { act: 'drop', label: 'Drop a segment' });
  // Nothing on the wire to lose: the button sets a transfer going instead.
  assert.equal(nextAct(ran, finish(sim)).act, 'run');
  assert.equal(nextAct(ran, create()).act, 'run');

  const dropped = { ...ran, drop: true };
  assert.deepEqual(nextAct(dropped, sim), { act: 'mode', label: 'Use selective repeat' });
  const selective = advance(create({ mode: 'sr', loss: 0 }), 6);
  assert.deepEqual(nextAct(dropped, selective), { act: 'drop', label: 'Drop a segment' });
  assert.equal(nextAct(dropped, create({ mode: 'sr' })).act, 'run');

  assert.deepEqual(nextAct({ ...dropped, repair: true }, sim), { act: 'widen', label: 'Window + 1' });
  assert.equal(nextAct({ run: true, drop: true, repair: true, widen: true }, sim), null);
});

test('while a transfer is under way the button does not change with every tick', () => {
  // With a window of four, every segment sent has landed before the first
  // acknowledgement is back: for a tick or two nothing is on the wire.
  const ran = { ...NONE, run: true };
  let sim = create({ window: BASE_WINDOW, loss: 0, mode: 'gbn', seed: 2 });
  let gaps = 0;
  for (let tick = 0; tick < 30; tick += 1) {
    sim = advance(sim, 1);
    if (!lead(sim, 'data')) {
      gaps += 1;
      // Playing: still "Drop a segment", and the cell waits for one to take.
      assert.deepEqual(nextAct(ran, sim, true), { act: 'drop', label: 'Drop a segment' });
      assert.equal(wanted(true, sim), false);
      // Paused at such a tick, there is nothing to lose until it runs again.
      assert.equal(nextAct(ran, sim, false).act, 'run');
    } else {
      assert.equal(wanted(true, sim), true);
      assert.equal(wanted(false, sim), false);
    }
  }
  assert.ok(gaps > 0, 'this run never had an empty wire, so the case is not tested');
  // Once it has ended there is nothing under way, whatever the page thinks.
  assert.equal(nextAct(ran, finish(sim), true).act, 'run');
});

test('every step says what to do and what to notice, in a sentence or two', () => {
  assert.deepEqual(
    STEPS.map((step) => step.id),
    Object.keys(NONE),
  );
  for (const step of STEPS) {
    for (const text of [step.ask, step.see]) {
      assert.ok(text.length > 20 && text.length <= 150, `${step.id}: ${text.length} characters`);
      // Nothing to read for more than a sentence or two before acting.
      assert.ok(text.split(/[.:] /).length <= 4, `${step.id}: ${text}`);
    }
  }
  // The two words of the trade are each explained where they first appear.
  assert.match(STEPS[0].ask, /called segments/);
  assert.match(STEPS[0].see, /called acknowledgements/);
});

test('what the lesson says will happen is what the simulation does', () => {
  // Go-back-N: after a loss by hand on a link that loses nothing else, the
  // segment that was taken and the ones sent after it all go again.
  let sim = advance(create({ window: BASE_WINDOW, loss: 0, mode: 'gbn', seed: 5 }), 4);
  const gone = lead(sim, 'data').seq;
  const inFlight = sim.flights.filter((flight) => flight.kind === 'data').length;
  assert.ok(inFlight > 1, 'only one segment was on the wire');
  sim = finish(cut(sim, lead(sim, 'data').id));
  assert.equal(sim.status, 'done');
  assert.ok(sim.stats.again > 1, `go-back-N sent only ${sim.stats.again} again`);
  assert.equal(sim.stats.lost, 0);
  assert.match(STEPS[1].see, /that segment, and the ones after it, again/);

  // Selective repeat, the same loss: only the one that was taken goes again.
  sim = advance(create({ window: BASE_WINDOW, loss: 0, mode: 'sr', seed: 5 }), 4);
  assert.equal(lead(sim, 'data').seq, gone);
  sim = finish(cut(sim, lead(sim, 'data').id));
  assert.equal(sim.status, 'done');
  assert.equal(sim.stats.again, 1);
  assert.match(STEPS[2].see, /only the missing segment goes again/);

  // A wider window, nothing lost: the same file in fewer ticks.
  const narrow = finish(create({ window: BASE_WINDOW, loss: 0, mode: 'sr' })).tick;
  const wide = finish(create({ window: BASE_WINDOW + 1, loss: 0, mode: 'sr' })).tick;
  assert.ok(wide < narrow, `window ${BASE_WINDOW + 1} took ${wide} ticks, window ${BASE_WINDOW} took ${narrow}`);
  assert.match(STEPS[3].see, /With nothing lost, a wider one needs fewer ticks/);
});

test('the three habits in the opening lines are the ones the last prose cell states', () => {
  assert.equal(HABITS.length, 3);
  const page = readFileSync(new URL('../Archive.jsx', import.meta.url), 'utf8');
  // Both places read them from notebook.js, so they cannot come to disagree.
  assert.ok(page.includes('HABITS.map('), 'the opening lines no longer list the habits from notebook.js');
  assert.ok(page.includes('{HABITS[0]} {HABITS[1]} And {lower(HABITS[2])}'), 'the last prose cell spells the habits out again');
  for (const habit of HABITS) assert.match(habit, /^[A-Z].*\.$/);
});

test('the lesson closes on the project it is a small version of, which the floor can open', () => {
  const tcp = byId('tcp');
  assert.ok(tcp && tcp.url, 'the 2018 project is no longer a public entry');
  assert.equal(tcp.number, 1, 'it is no longer the oldest of them');
  const lab = readFileSync(new URL('../WindowLab.jsx', import.meta.url), 'utf8');
  assert.match(lab, /onEntry/);
  // What the closing line says the 2018 project has, its own entry says too.
  const entry = tcp.detail.join(' ');
  for (const word of ['datagram sockets', 'handshake', 'checksum', 'round trips']) assert.ok(entry.includes(word), word);
});
