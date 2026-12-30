// node --test src/floors/factory/__tests__/lesson.test.mjs
//
// The guided first run says, after each run, what that run showed. These play
// the lesson from many seeds and read every figure in every sentence back out
// of the text, then count the same thing again from the run itself: the board,
// the log and the history, not the summary the sentence was built from. They
// also check that a claim is only made when the run bears it out, that the
// lesson points at one control at a time, and that what it quotes and counts
// from the rest of the floor is really there.

import test from 'node:test';
import assert from 'node:assert/strict';
import { BACKLOG, CYCLES, DEFAULT_SEED, PRESETS, TASK_COUNT, createRun, runAll, sameConfig, tick } from '../sim.js';
import {
  CLOSING,
  INVITE,
  LESSON,
  advance,
  baseOf,
  createLesson,
  diffKeys,
  findingOf,
  follow,
  note,
  phaseOf,
  recapOf,
  recordOf,
  viewOf,
} from '../lesson.js';
import { HEADLINES, PACKAGE, PRINCIPLES, STEPS, SYSTEMS } from '../data.js';

const SPEC = new Map(BACKLOG.map((task) => [task.id, task]));

// What a run did, counted from the run and not from its summary.
function facts(run) {
  const stage = new Map(run.tasks.map((task) => [task.id, task]));
  const works = (id) => {
    const task = stage.get(id);
    return task.stage === 'done' && !task.broken && SPEC.get(id).deps.every(works);
  };
  const logged = (kind) => run.log.filter((entry) => entry.kind === kind).length;
  const marked = run.tasks.filter((task) => task.stage === 'done').length;
  const landed = run.tasks.filter((task) => works(task.id)).length;
  const falseClaims = run.tasks.filter((task) => task.broken).length;
  return {
    marked,
    landed,
    falseClaims,
    // Complete, not broken itself, and failing because of what it stands on.
    dragged: marked - landed - falseClaims,
    caught: logged('caught'),
    parked: logged('park'),
    quota: logged('quota'),
    stopped: run.history.filter((row) => row[3] === 'halt').length,
    cycles: run.history.length - 1,
    deepest: Math.max(...run.lanes.map((lane) => lane.fill)),
  };
}

// The lesson taken from start to finish on one seed (or one seed a step).
function take(seeds) {
  let lesson = { ...createLesson(), on: true };
  const runs = [];
  LESSON.forEach((step, index) => {
    const run = runAll(step.config, Array.isArray(seeds) ? seeds[index] : seeds);
    runs.push(run);
    lesson = note(lesson, run);
    assert.ok(lesson.records[index], `step ${index + 1} took its run`);
    lesson = advance(lesson);
  });
  return { lesson, runs, sentences: LESSON.map((_, index) => findingOf(index, lesson.records)) };
}

const SEEDS = [DEFAULT_SEED, ...Array.from({ length: 400 }, (_, index) => 1 + ((index * 163) % 0xfffe))];
const TAKEN = SEEDS.map((seed) => ({ seed, ...take(seed) }));
const number = (text) => (text === undefined ? undefined : Number(text));

test('each step is one move on from the step before it', () => {
  assert.equal(LESSON.length, 4);
  // The invitation counts the runs the lesson really has.
  assert.equal(INVITE, 'Four short runs, one change each time.');
  assert.ok(sameConfig(LESSON[0].config, PRESETS.vibes));
  assert.deepEqual(diffKeys(LESSON[0].config, LESSON[1].config), ['gate']);
  assert.deepEqual(diffKeys(LESSON[1].config, LESSON[2].config), ['context']);
  assert.ok(sameConfig(LESSON[3].config, PRESETS.factory));
  assert.deepEqual(
    LESSON.map((step) => step.control),
    ['vibes', 'gate', 'context', 'factory'],
  );
  assert.equal(LESSON[1].config.gate, 'supervisor');
  assert.equal(LESSON[2].config.context, 'fresh');
  // A step starts from the settings of the one before it.
  LESSON.forEach((step, index) => assert.ok(sameConfig(baseOf(index), LESSON[Math.max(0, index - 1)].config)));
});

test('step 1: the board, the real gate and the false claims are the run’s own', () => {
  const told = /^The board says (\d+) tasks? (?:is|are) complete, but (?:only (\d+) pass(?:es)?|none of them passes) the real gate: nobody checked the agents’ word, so (\d+) false “tests pass” claims? went through(?: and took (\d+) tasks? built on (?:it|them) down too)?\.$/;
  const lucky = /^The board says (\d+) tasks? (?:is|are) complete and this time (?:it passes|all (\d+) pass) the real gate: nobody checked, so that was luck, not a gate\.$/;
  let gaps = 0;
  let held = 0;
  for (const { runs, sentences } of TAKEN) {
    const run = runs[0];
    const fact = facts(run);
    assert.equal(run.config.gate, 'agent');
    if (fact.marked > fact.landed) {
      gaps += 1;
      const match = told.exec(sentences[0]);
      assert.ok(match, sentences[0]);
      assert.equal(number(match[1]), fact.marked);
      assert.equal(number(match[2]) ?? 0, fact.landed);
      assert.equal(number(match[3]), fact.falseClaims);
      // Work built on a false claim is mentioned exactly when there is some.
      assert.equal(number(match[4]) ?? 0, fact.dragged);
    } else {
      held += 1;
      const match = lucky.exec(sentences[0]);
      assert.ok(match, sentences[0]);
      assert.equal(number(match[1]), fact.marked);
      assert.equal(fact.falseClaims, 0);
    }
  }
  // Both kinds of run are among those played.
  assert.ok(gaps > 0 && held > 0);
});

test('step 2: what the supervisor caught, and that everything marked complete passes', () => {
  const told = /^This time the supervisor ran the tests itself(?: and caught (\d+) false “tests pass” claims?, so|; no agent made a false claim for it to catch, and) (?:all (\d+) tasks marked complete really pass|the 1 task marked complete really passes|nothing broken was marked complete)\.(?: Last run, (\d+) of (\d+) did not\.)?$/;
  let quiet = 0;
  for (const { runs, sentences } of TAKEN) {
    const fact = facts(runs[1]);
    const before = facts(runs[0]);
    const match = told.exec(sentences[1]);
    assert.ok(match, sentences[1]);
    assert.equal(runs[1].config.gate, 'supervisor');
    assert.equal(number(match[1]) ?? 0, fact.caught);
    if (fact.caught === 0) quiet += 1;
    // "Really pass" has to be true of every one of them.
    assert.equal(fact.marked, fact.landed);
    if (match[2] !== undefined) assert.equal(number(match[2]), fact.marked);
    // The run before is brought up only when it had something to answer for.
    assert.equal(match[3] !== undefined, before.marked > before.landed);
    if (match[3] !== undefined) {
      assert.equal(number(match[3]), before.marked - before.landed);
      assert.equal(number(match[4]), before.marked);
    }
  }
  assert.ok(quiet > 0, 'a run with nothing to catch is among those played');
});

test('step 3: the count, the direction it moved in and the pile of old attempts', () => {
  const told = /^(\d+) tasks? pass(?:es)? the real gate now, (?:up from (\d+): every attempt started clean, where last run as many as (\d+) attempts piled up in one long context\.|the same as last run: on this seed the long contexts did not cost a task, though as many as (\d+) attempts piled up in one long context\.|down from (\d+): on this seed the clean start did not pay off\. The odds are the game’s, so try a new seed\.)$/;
  const seen = { up: 0, same: 0, down: 0 };
  for (const { runs, sentences } of TAKEN) {
    const fact = facts(runs[2]);
    const before = facts(runs[1]);
    const match = told.exec(sentences[2]);
    assert.ok(match, sentences[2]);
    assert.equal(runs[1].config.context, 'long');
    assert.equal(runs[2].config.context, 'fresh');
    assert.equal(number(match[1]), fact.landed);
    if (fact.landed > before.landed) {
      seen.up += 1;
      assert.equal(number(match[2]), before.landed);
      assert.equal(number(match[3]), before.deepest);
    } else if (fact.landed === before.landed) {
      seen.same += 1;
      assert.equal(number(match[4]), before.deepest);
    } else {
      seen.down += 1;
      assert.equal(number(match[5]), before.landed);
    }
  }
  // All three outcomes happen, and each got its own sentence.
  assert.ok(seen.up > 0 && seen.same > 0 && seen.down > 0, JSON.stringify(seen));
});

test('step 4: how far the Factory preset got, its queue and its quota, against the run before', () => {
  const told = /^(?:All (\d+) tasks pass the real gate, in (\d+) cycles?|(\d+) of (\d+) tasks pass the real gate): (?:(\d+) questions? waited in the human queue while the loop carried on|no question stopped the loop), and the provider’s quota (?:never ran out|ran out (\d+) times?)\. Last run got (\d+) tasks? through, (?:sat stopped on a question for (\d+) cycles?|never stopped on a question) and (?:ran out of quota (\d+) times?|never ran out of quota)\.$/;
  let short = 0;
  for (const { runs, sentences } of TAKEN) {
    const fact = facts(runs[3]);
    const before = facts(runs[2]);
    const match = told.exec(sentences[3]);
    assert.ok(match, sentences[3]);
    if (fact.landed === TASK_COUNT) {
      assert.equal(number(match[1]), TASK_COUNT);
      assert.equal(number(match[2]), fact.cycles);
    } else {
      short += 1;
      assert.equal(number(match[3]), fact.landed);
      assert.equal(number(match[4]), TASK_COUNT);
    }
    // "The loop carried on": with a queue it never once sat stopped on a question.
    assert.equal(fact.stopped, 0);
    assert.equal(number(match[5]) ?? 0, fact.parked);
    assert.equal(number(match[6]) ?? 0, fact.quota);
    assert.equal(number(match[7]), before.landed);
    assert.equal(number(match[8]) ?? 0, before.stopped);
    assert.equal(number(match[9]) ?? 0, before.quota);
  }
  assert.ok(short > 0, 'a run that falls short of every task is among those played');
});

test('with the seed the page starts on, the lesson tells the story it sets out to tell', () => {
  const { runs } = take(DEFAULT_SEED);
  const [word, gate, context, factory] = runs.map(facts);
  assert.ok(word.marked > word.landed && word.falseClaims > 0);
  assert.ok(gate.caught > 0 && gate.marked === gate.landed);
  assert.ok(context.landed > gate.landed);
  assert.equal(factory.landed, TASK_COUNT);
  assert.ok(factory.cycles < CYCLES);
});

test('two runs are compared only when they were played from the same seed', () => {
  const { sentences } = take([DEFAULT_SEED, 7, 11, 13]);
  for (const sentence of sentences.slice(1)) assert.doesNotMatch(sentence, /[Ll]ast run|up from|down from/);
  assert.match(sentences[2], /^\d+ tasks? pass(?:es)? the real gate now, out of 24, with every attempt starting from a clean context\.$/);
  // The same four runs on one seed are compared.
  const sameSeed = take(DEFAULT_SEED).sentences;
  assert.match(sameSeed[1], /Last run/);
  assert.match(sameSeed[3], /Last run/);
});

test('a sentence is only ever about the run that answered its step', () => {
  const lesson = { ...createLesson(), on: true };
  // A finished run with other settings is the visitor's own business.
  assert.equal(note(lesson, runAll(PRESETS.factory, 5)), lesson);
  // So is an unfinished one, and any run while the lesson is off.
  assert.equal(note(lesson, tick(createRun(PRESETS.vibes, 5))), lesson);
  const off = createLesson();
  assert.equal(note(off, runAll(PRESETS.vibes, 5)), off);
  assert.deepEqual(off.records, []);
  const run = runAll(PRESETS.vibes, 5);
  const noted = note(lesson, run);
  assert.deepEqual(noted.records[0], recordOf(run));
  assert.equal(findingOf(1, noted.records), '');
  // Playing the step again replaces what it showed.
  const again = runAll(PRESETS.vibes, 6);
  assert.deepEqual(note(noted, again).records[0], recordOf(again));
  // A run already on the board when the lesson is turned on answers its step
  // as it stands, so nobody is asked to play the same run twice.
  const started = note({ ...createLesson(), on: true }, run);
  assert.deepEqual(phaseOf(started, PRESETS.vibes, run), { name: 'seen', target: 'next' });
  assert.equal(findingOf(0, started.records), findingOf(0, noted.records));
});

test('the lesson points at one control at a time', () => {
  const fresh = createRun(PRESETS.vibes, DEFAULT_SEED);
  assert.deepEqual(phaseOf(createLesson(), PRESETS.vibes, fresh), { name: 'off', target: null });

  // Step 1 from the page's own start: nothing to set, so it points at Run.
  let lesson = { ...createLesson(), on: true };
  assert.deepEqual(phaseOf(lesson, PRESETS.vibes, fresh), { name: 'run', target: 'run' });
  // From any other settings it points at the Vibes preset, which is one button.
  assert.deepEqual(phaseOf(lesson, PRESETS.factory, createRun(PRESETS.factory)), { name: 'set', target: 'vibes' });
  assert.deepEqual(phaseOf(lesson, { ...PRESETS.vibes, lanes: 2 }, createRun({ ...PRESETS.vibes, lanes: 2 })), { name: 'set', target: 'vibes' });

  // While the run plays it points at nothing; paused, at Run again.
  const under = tick(fresh);
  assert.deepEqual(phaseOf(lesson, PRESETS.vibes, under, true), { name: 'running', target: null });
  assert.deepEqual(phaseOf(lesson, PRESETS.vibes, under, false), { name: 'running', target: 'run' });

  // Advancing before the run is over does nothing.
  assert.equal(advance(lesson), lesson);
  const done = runAll(PRESETS.vibes, DEFAULT_SEED);
  lesson = note(lesson, done);
  assert.deepEqual(phaseOf(lesson, PRESETS.vibes, done), { name: 'seen', target: 'next' });

  // Step 2: the one change, then Run.
  lesson = advance(lesson);
  assert.equal(lesson.step, 1);
  assert.deepEqual(phaseOf(lesson, PRESETS.vibes, done), { name: 'set', target: 'gate' });
  const supervised = { ...PRESETS.vibes, gate: 'supervisor' };
  assert.deepEqual(phaseOf(lesson, supervised, createRun(supervised)), { name: 'run', target: 'run' });
  // Another setting moved as well: no single control gets there, and the lesson says so.
  const wandered = { ...PRESETS.vibes, lanes: 3 };
  assert.deepEqual(phaseOf(lesson, wandered, createRun(wandered)), { name: 'astray', target: 'reset' });
  const view = viewOf(lesson, wandered, createRun(wandered));
  assert.ok(sameConfig(view.base, PRESETS.vibes));

  // Step 3 the same way.
  lesson = advance(note(lesson, runAll(supervised, DEFAULT_SEED)));
  assert.deepEqual(phaseOf(lesson, supervised, createRun(supervised)), { name: 'set', target: 'context' });
  const freshContext = { ...supervised, context: 'fresh' };
  assert.deepEqual(phaseOf(lesson, freshContext, createRun(freshContext)), { name: 'run', target: 'run' });

  // Step 4 is a preset: one button from anywhere.
  lesson = advance(note(lesson, runAll(freshContext, DEFAULT_SEED)));
  assert.deepEqual(phaseOf(lesson, freshContext, createRun(freshContext)), { name: 'set', target: 'factory' });
  assert.deepEqual(phaseOf(lesson, wandered, createRun(wandered)), { name: 'set', target: 'factory' });
  assert.deepEqual(phaseOf(lesson, PRESETS.factory, createRun(PRESETS.factory)), { name: 'run', target: 'run' });

  lesson = advance(note(lesson, runAll(PRESETS.factory, DEFAULT_SEED)));
  assert.equal(lesson.step, LESSON.length);
  assert.deepEqual(phaseOf(lesson, PRESETS.factory, createRun(PRESETS.factory)), { name: 'done', target: null });
  assert.equal(advance(lesson), lesson);
});

test('a visitor who makes the next change without pressing Next takes the lesson with them', () => {
  let lesson = { ...createLesson(), on: true };
  const supervised = { ...PRESETS.vibes, gate: 'supervisor' };
  // Not before the step has been seen.
  assert.equal(follow(lesson, supervised), lesson);
  lesson = note(lesson, runAll(PRESETS.vibes, DEFAULT_SEED));
  assert.equal(follow(lesson, { ...PRESETS.vibes, lanes: 4 }), lesson);
  assert.equal(follow(lesson, supervised).step, 1);
  assert.equal(follow(createLesson(), supervised).step, 0);
});

test('what the card shows follows the phase', () => {
  const start = createRun(PRESETS.vibes, DEFAULT_SEED);
  assert.equal(viewOf(createLesson(), PRESETS.vibes, start).phase, 'off');
  let lesson = { ...createLesson(), on: true };
  let view = viewOf(lesson, PRESETS.vibes, start);
  assert.equal(view.instruction, 'Press Run.');
  assert.equal(view.watch, LESSON[0].watch);
  assert.equal(view.title, LESSON[0].title);
  assert.equal(view.terms, LESSON[0].terms);
  // The one change still to make: no run yet, so nothing to watch.
  view = viewOf(lesson, PRESETS.factory, createRun(PRESETS.factory));
  assert.equal(view.instruction, LESSON[0].change);
  assert.equal(view.watch, undefined);
  // While the run plays the card says so and keeps what to watch; paused, how to go on.
  view = viewOf(lesson, PRESETS.vibes, tick(start), true);
  assert.equal(view.instruction, 'Running.');
  assert.equal(view.watch, LESSON[0].watch);
  assert.equal(view.lead, LESSON[0].lead);
  assert.equal(view.terms, LESSON[0].terms);
  assert.equal(view.target, null);
  view = viewOf(lesson, PRESETS.vibes, tick(start), false);
  assert.equal(view.instruction, 'Paused. Press Resume.');
  assert.equal(view.watch, LESSON[0].watch);
  assert.equal(view.target, 'run');

  const done = runAll(PRESETS.vibes, DEFAULT_SEED);
  lesson = note(lesson, done);
  view = viewOf(lesson, PRESETS.vibes, done);
  assert.equal(view.phase, 'seen');
  assert.equal(view.finding, findingOf(0, lesson.records));
  assert.equal(view.rule, LESSON[0].rule);
  assert.equal(view.next, 'Next: let a supervisor check');

  lesson = advance(lesson);
  view = viewOf(lesson, PRESETS.vibes, done);
  assert.equal(view.instruction, LESSON[1].change);
  const supervised = { ...PRESETS.vibes, gate: 'supervisor' };
  assert.equal(viewOf(lesson, supervised, createRun(supervised)).instruction, 'Now press Run.');
  // Pressing Run must not move the button that was pressed: before the run and
  // during it the card shows the same lines, bar one short one that fits on a
  // single line of the narrowest screen whatever it says.
  for (const [index, step] of LESSON.entries()) {
    const at = { ...createLesson(), on: true, step: index };
    const ready = viewOf(at, step.config, createRun(step.config));
    const going = viewOf(at, step.config, tick(createRun(step.config)), true);
    const held = viewOf(at, step.config, tick(createRun(step.config)), false);
    for (const during of [going, held]) {
      assert.equal(during.phase, 'running');
      assert.deepEqual([during.lead, during.watch, during.terms], [ready.lead, ready.watch, ready.terms]);
    }
    for (const line of [ready.instruction, going.instruction, held.instruction]) assert.ok(line.length <= 22, line);
    assert.match(step.watch, /^Watch /);
  }
  // What each step says to watch is a part of the game that is on the page.
  assert.deepEqual(
    LESSON.map((step) => step.look),
    ['completed', 'log', 'lanes', 'blocked'],
  );
  assert.match(LESSON[0].watch, /Completed column/);
  assert.match(LESSON[1].watch, /run log/);
  assert.match(LESSON[2].watch, /lanes/);
  assert.match(LESSON[3].watch, /Blocked column/);

  const whole = take(DEFAULT_SEED);
  const last = { ...whole.lesson, step: LESSON.length - 1 };
  assert.equal(viewOf(last, PRESETS.factory, whole.runs[3]).next, 'Finish the lesson');
  view = viewOf(whole.lesson, PRESETS.factory, whole.runs[3]);
  assert.equal(view.phase, 'done');
  assert.deepEqual(view.recap, recapOf(whole.lesson.records));
});

test('the recap charts what passed the real gate after each run', () => {
  const { lesson, runs } = take(DEFAULT_SEED);
  assert.deepEqual(
    recapOf(lesson.records),
    LESSON.map((step, index) => ({ label: step.short, value: facts(runs[index]).landed })),
  );
  // Only the steps that have been run are charted.
  assert.equal(recapOf(lesson.records.slice(0, 2)).length, 2);
});

test('every term is explained in one line, at the step where it first appears', () => {
  const where = new Map();
  LESSON.forEach((step, index) => {
    for (const [term, line] of step.terms) {
      if (!where.has(term)) where.set(term, index);
      assert.ok(line.length <= 110, `${term}: ${line.length} characters`);
      assert.ok(line.split(/[.?!] /).length <= 2, `${term} runs to more than two sentences`);
    }
  });
  assert.equal(where.get('Cycle'), 0);
  assert.equal(where.get('Lane'), 0);
  assert.equal(where.get('Gate'), 0);
  assert.equal(where.get('Supervisor'), 1);
  assert.equal(where.get('Context'), 2);
  assert.equal(where.get('Human queue'), 3);
  // The figures in them are the game's own.
  assert.match(LESSON[0].lead, new RegExp(`^Six AI agents work through ${TASK_COUNT} small coding tasks\\.`));
  assert.equal(PRESETS.vibes.lanes, 6);
  assert.match(LESSON[0].terms[0][1], new RegExp(`A run gets ${CYCLES} at most\\.$`));
});

test('the last step lists exactly what the Factory preset changes', () => {
  const changed = diffKeys(LESSON[2].config, LESSON[3].config);
  const named = { 'Human queue': 'queue', Lanes: 'lanes', 'Model routing': 'routing', 'Retry cap': 'retries' };
  assert.deepEqual(LESSON[3].terms.map(([term]) => named[term]).sort(), [...changed].sort());
  const line = Object.fromEntries(LESSON[3].terms);
  assert.equal(PRESETS.factory.queue, true);
  assert.match(line['Human queue'], /^On\./);
  assert.deepEqual([LESSON[2].config.lanes, PRESETS.factory.lanes], [6, 3]);
  assert.match(line.Lanes, /^Three instead of six: half as many agents/);
  assert.equal(PRESETS.factory.routing, 'cheapest');
  assert.match(line['Model routing'], /^The cheapest model able to do each task/);
  assert.deepEqual([LESSON[2].config.retries, PRESETS.factory.retries], [5, 3]);
  assert.match(line['Retry cap'], /^Three instead of five:/);
});

test('the rule under each result is on this floor, to the letter', () => {
  assert.deepEqual(
    LESSON.map((step) => step.rule),
    [
      'A gate that has gone soft passes everything.',
      'An agent cannot move its own goalposts.',
      'One task per iteration, each in a fresh context, until the plan is done.',
      'A credential/decision gap blocks ONE task, not the loop.',
    ],
  );
  const gate = PACKAGE.find((entry) => entry.path === 'tools/gate.sh');
  assert.ok(gate.why.startsWith(LESSON[0].rule));
  assert.ok(PRINCIPLES.some((rule) => rule.quote === LESSON[1].rule));
  assert.ok(STEPS.some((step) => step.line === LESSON[2].rule));
  assert.ok(PRINCIPLES.some((rule) => rule.quote === LESSON[3].rule));
});

test('the closing line counts only what the floor already states', () => {
  assert.match(CLOSING.line, new RegExp(`^You ran a toy: ${TASK_COUNT} invented tasks`));
  assert.equal(SYSTEMS.length, 10);
  assert.match(CLOSING.line, /the Registry lists ten systems with their own figures/);
  assert.match(CLOSING.line, /the Method tab shows how I build a factory/);
  // Traxii's cycles, in the words the floor uses for them.
  const cycles = HEADLINES.find((item) => item.metric === 'Agent cycles' && item.system === 'traxii');
  assert.deepEqual([cycles.value, cycles.unit], ['14,000', '+']);
  assert.equal(SYSTEMS.find((system) => system.id === 'traxii').scale, '14,000+ cycles');
  assert.match(CLOSING.line, /Traxii, which has run more than 14,000 cycles\.$/);
  // It points on, and claims nothing the registry does not hold.
  assert.equal(CLOSING.method, 'Read the method');
  assert.equal(CLOSING.registry, 'Open the registry');
});
