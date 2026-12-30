// node --test src/floors/factory/__tests__/sim.test.mjs
//
// "Run one" is a toy, but the page states its rules and scores it, so the toy
// has to keep them. These play every combination of the settings and check
// what must hold of any run: it ends, its counts stay inside their limits, and
// its summary adds up. They also check how a run ends when nothing on the
// board can move any more: at once, and without that changing its outcome.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKLOG,
  CYCLES,
  DEFAULT_SEED,
  LANE_RANGE,
  PERFECT_SCORE,
  PRESETS,
  QUOTA_MAX,
  RETRY_RANGE,
  TASK_COUNT,
  createRun,
  runAll,
  summarize,
  tick,
  workingIds,
} from '../sim.js';

const SPEC = new Map(BACKLOG.map((task) => [task.id, task]));
const OPEN = ['scoping', 'tests', 'impl'];
const SEEDS = [DEFAULT_SEED, 7];

function everyConfig() {
  const configs = [];
  for (const gate of ['agent', 'supervisor'])
    for (const context of ['long', 'fresh'])
      for (const routing of ['biggest', 'cheapest'])
        for (const queue of [false, true])
          for (let lanes = LANE_RANGE[0]; lanes <= LANE_RANGE[1]; lanes += 1)
            for (let retries = RETRY_RANGE[0]; retries <= RETRY_RANGE[1]; retries += 1)
              configs.push({ gate, context, routing, queue, lanes, retries });
  return configs;
}

const stageOf = (run, id) => run.tasks.find((task) => task.id === id).stage;
const isOpen = (task) => OPEN.includes(task.stage);
// Ready as the simulation means it: open, not waiting on a person, and built
// on nothing that is unfinished.
const isReady = (run, task) => isOpen(task) && !task.parked && SPEC.get(task.id).deps.every((id) => stageOf(run, id) === 'done');
// Whether a task has a blocked task somewhere underneath it.
function behindBlocked(run, id, seen = new Set()) {
  if (seen.has(id)) return false;
  seen.add(id);
  return SPEC.get(id).deps.some((dep) => stageOf(run, dep) === 'blocked' || behindBlocked(run, dep, seen));
}

// Every run the tests look at, played once.
const RUNS = everyConfig().flatMap((config) => SEEDS.map((seed) => ({ config, seed, run: runAll(config, seed) })));
const STUCK = RUNS.filter(({ run }) => run.stuck);

test('the same settings and seed always play out the same way', () => {
  for (const config of [PRESETS.vibes, PRESETS.factory, { ...PRESETS.vibes, retries: 0 }]) {
    for (const seed of SEEDS) assert.deepEqual(runAll(config, seed), runAll(config, seed));
  }
});

test('every run ends within its cycles, one row of history a cycle', () => {
  for (const { config, seed } of RUNS.filter((entry, index) => index % 7 === 0)) {
    let run = createRun(config, seed);
    while (!run.finished) {
      const next = tick(run);
      assert.equal(next.cycle, run.cycle + 1);
      assert.ok(next.cycle <= CYCLES);
      assert.equal(next.history.length, next.cycle + 1);
      assert.ok(next.quota >= 0 && next.quota <= QUOTA_MAX);
      // A task waits on a person exactly when it is in the queue.
      for (const task of next.tasks) assert.equal(task.parked, next.queue.includes(task.id));
      run = next;
    }
    // Once it is over, another cycle changes nothing.
    assert.equal(tick(run), run);
    assert.ok(run.lanes.every((lane) => lane.task === null));
  }
});

test('the summary of a run adds up, and its score stays on the scale', () => {
  for (const { run } of RUNS) {
    const result = summarize(run);
    assert.equal(result.landed, workingIds(run).size);
    assert.equal(result.marked - result.landed, result.regressions);
    assert.equal(result.landed + result.regressions + result.blocked + result.unfinished, TASK_COUNT);
    assert.ok(result.unfinished >= 0);
    assert.ok(result.score >= 0 && result.score <= PERFECT_SCORE);
    for (const value of Object.values(run.stats)) assert.ok(Number.isInteger(value) && value >= 0);
    // What is marked complete and fails the gate was waved through on the agent's word.
    if (result.regressions > 0) assert.ok(result.shipped > 0 && run.config.gate === 'agent');
    assert.equal(result.stuck, run.stuck);
  }
});

test('a run that still has cycles and open tasks left only ends when nothing can move', () => {
  for (const { run } of RUNS) {
    const open = run.tasks.filter(isOpen);
    if (run.cycle < CYCLES && open.length > 0) assert.equal(run.stuck, true);
    if (open.length === 0) assert.equal(run.stuck, false);
  }
});

test('a stuck run has nothing ready, nobody to wait for, and every open task behind a blocked one', () => {
  // The settings that strand work are among those played, and they end early.
  assert.ok(STUCK.length > 0);
  assert.ok(STUCK.some(({ run }) => run.cycle < CYCLES));
  for (const { run } of STUCK) {
    const open = run.tasks.filter(isOpen);
    assert.ok(open.length > 0);
    assert.equal(open.filter((task) => isReady(run, task)).length, 0);
    assert.equal(run.queue.length, 0);
    assert.equal(run.halt, 0);
    assert.equal(run.cooldown, 0);
    for (const task of open) assert.ok(behindBlocked(run, task.id), `${task.id} is open with nothing blocked under it`);
    // The page's verdict counts these as the tasks still open.
    assert.equal(summarize(run).unfinished, open.length);
    // The log says why it stopped, once, as its last line.
    assert.equal(run.log.filter((entry) => entry.kind === 'stuck').length, 1);
    assert.equal(run.log[run.log.length - 1].kind, 'stuck');
    assert.equal(run.log[run.log.length - 1].cycle, run.cycle);
  }
});

test('a run that is not stuck says so nowhere', () => {
  for (const { run } of RUNS.filter((entry) => !entry.run.stuck)) {
    assert.equal(run.log.some((entry) => entry.kind === 'stuck'), false);
  }
});

test('ending a stuck run at once loses nothing: carried on to the last cycle, the board would not change', () => {
  for (const { run } of STUCK) {
    let later = run;
    while (later.cycle < CYCLES) {
      // Start the loop again from where it stopped, as if it had not noticed.
      later = tick({ ...structuredClone(later), finished: false, stuck: false });
      assert.equal(later.stuck, true);
    }
    assert.deepEqual(later.tasks, run.tasks);
    assert.deepEqual(later.stats, run.stats);
    assert.deepEqual(later.queue, run.queue);
    const before = summarize(run);
    const after = summarize(later);
    assert.deepEqual({ ...after, cycles: before.cycles }, before);
  }
});

test('with a human queue a run is never stuck: a question waits for a person, and the loop goes on', () => {
  for (const { config, run } of RUNS.filter((entry) => entry.config.queue)) {
    assert.equal(run.stuck, false, JSON.stringify(config));
    assert.equal(run.tasks.some((task) => task.stage === 'blocked'), false);
  }
});

test('the Factory preset, with the seed the page starts on, lands every task before its cycles are spent', () => {
  const run = runAll(PRESETS.factory, DEFAULT_SEED);
  const result = summarize(run);
  assert.equal(result.landed, TASK_COUNT);
  assert.equal(result.regressions, 0);
  assert.equal(result.stuck, false);
  assert.ok(result.cycles < CYCLES);
});
