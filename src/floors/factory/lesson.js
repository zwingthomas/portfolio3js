// The guided first run: four runs of "Run one", one change each time.
//
// The lesson never drives the game. It reads what the visitor has set and what
// their run produced, says which one control to use next, and says in one
// sentence what the run they just watched showed. Every figure in a sentence
// is read from that run's own summary, so a different seed gets a different,
// equally true sentence, and a claim is only made when the run bears it out.
//
// Nothing here touches React or the page: it is plain data and plain functions,
// tested in __tests__/lesson.test.mjs.

import { CYCLES, PRESETS, TASK_COUNT, describeConfig, sameConfig, summarize } from './sim.js';
import { HEADLINES, PACKAGE, PRINCIPLES, STEPS as METHOD, SYSTEMS } from './data.js';

const KEYS = ['gate', 'context', 'lanes', 'routing', 'retries', 'queue'];
const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

const word = (count) => NUMBER[count] ?? String(count);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// Which settings differ between two configurations.
export function diffKeys(a, b) {
  return KEYS.filter((key) => a[key] !== b[key]);
}

const SUPERVISED = { ...PRESETS.vibes, gate: 'supervisor' };
const FRESH = { ...SUPERVISED, context: 'fresh' };

// A sentence that is already on this floor, quoted to the letter. The lesson
// shows it under what the run showed: the toy's point, as the real work
// states it.
const gateFile = PACKAGE.find((entry) => entry.path === 'tools/gate.sh');
const RULES = {
  word: gateFile.why.slice(0, gateFile.why.indexOf('.') + 1),
  gate: PRINCIPLES[1].quote,
  context: METHOD[3].line,
  factory: PRINCIPLES[4].quote,
};

// The four steps. `control` is the one control that puts the step's settings
// in place, `config` the settings the step is run with, and each step's
// `config` differs from the one before it only by what that control does.
// `watch` says what to look at while the run plays. It is shown from the
// moment Run is the thing to press until the run is over, so the card keeps
// its shape when Run is pressed and the button under it stays where it was.
// `look` names that part of the game, so the page can bring it into view.
export const LESSON = [
  {
    id: 'word',
    title: 'Take the agent’s word',
    short: 'Agent’s word',
    control: 'vibes',
    config: PRESETS.vibes,
    change: 'Choose the Vibes preset.',
    lead: `${capital(word(PRESETS.vibes.lanes))} AI agents work through ${TASK_COUNT} small coding tasks. Each says when its own work is done, and nobody checks.`,
    terms: [
      ['Cycle', `One turn of the loop: every agent tries one task. A run gets ${CYCLES} at most.`],
      ['Lane', `One agent’s place on the line. ${capital(word(PRESETS.vibes.lanes))} lanes: ${word(PRESETS.vibes.lanes)} agents at once.`],
      ['Gate', 'The check that decides a task is done. Here the agent answers it itself.'],
    ],
    watch: 'Watch the Completed column fill.',
    look: 'completed',
    rule: RULES.word,
  },
  {
    id: 'gate',
    title: 'Let a supervisor check',
    short: 'Supervisor',
    control: 'gate',
    config: SUPERVISED,
    change: 'Switch Gate to “Supervisor runs it”.',
    lead: 'Same agents, same tasks. One thing changes: who decides that the tests pass.',
    terms: [['Supervisor', 'A plain program that starts each agent and runs the tests itself. It takes nobody’s word.']],
    watch: 'Watch the run log for lines marked “Caught”.',
    look: 'log',
    rule: RULES.gate,
  },
  {
    id: 'context',
    title: 'Start every cycle fresh',
    short: 'Fresh context',
    control: 'context',
    config: FRESH,
    change: 'Switch Context to “Fresh every cycle”.',
    lead: 'So far each agent has worked in one long conversation, failed attempts and all.',
    terms: [['Context', 'Everything an agent has in front of it as it works. A long one fills with old attempts.']],
    watch: 'Watch the lanes: the “ctx” counters are gone.',
    look: 'lanes',
    rule: RULES.context,
  },
  {
    id: 'factory',
    title: 'Add the rest of the rails',
    short: 'Factory preset',
    control: 'factory',
    config: PRESETS.factory,
    change: 'Choose the Factory preset.',
    lead: 'The preset keeps your two changes and adds the rest at once.',
    terms: presetTerms(FRESH, PRESETS.factory),
    watch: 'Watch the Blocked column for a question mark.',
    look: 'blocked',
    rule: RULES.factory,
  },
];

// How the invitation describes the lesson: by the number of runs it really has.
export const INVITE = `${capital(word(LESSON.length))} short runs, one change each time.`;

// What the Factory preset changes on top of the step before it, one line a
// setting. Built from the two configurations, so it cannot drift from them.
function presetTerms(from, to) {
  const lines = {
    queue: () => ['Human queue', 'On. A question only a person can answer waits there: one task stops, not the loop.'],
    lanes: () => [
      'Lanes',
      `${capital(word(to.lanes))} instead of ${word(from.lanes)}: ${
        to.lanes * 2 === from.lanes ? 'half as many' : 'fewer'
      } agents spending the provider’s quota, the run’s allowance of model time.`,
    ],
    routing: () => ['Model routing', 'The cheapest model able to do each task, so the quota lasts.'],
    retries: () => [
      'Retry cap',
      `${capital(word(to.retries))} instead of ${word(from.retries)}: a failing task reaches a person sooner.`,
    ],
  };
  // The order a reader meets them in: the new idea first.
  return ['queue', 'lanes', 'routing', 'retries'].filter((key) => from[key] !== to[key]).map((key) => lines[key]());
}

// ---- the lesson's state ---------------------------------------------------------

// `records[i]` is what the run that answered step i produced.
export function createLesson() {
  return { on: false, step: 0, records: [] };
}

export function recordOf(run) {
  return {
    seed: run.seed,
    config: run.config,
    result: summarize(run),
    // The most attempts any one lane had made by the end. With one long
    // context, that is how many attempts its context was holding.
    deepest: Math.max(...run.lanes.map((lane) => lane.fill)),
  };
}

// A finished run answers the step the lesson is on when it was played with
// that step's settings. Any other run is the visitor's own business.
export function note(lesson, run) {
  if (!lesson.on || lesson.step >= LESSON.length || !run.finished) return lesson;
  if (!sameConfig(run.config, LESSON[lesson.step].config)) return lesson;
  const records = lesson.records.slice();
  records[lesson.step] = recordOf(run);
  return { ...lesson, records };
}

// On to the next step, once this one has been seen.
export function advance(lesson) {
  if (!lesson.on || lesson.step >= LESSON.length || !lesson.records[lesson.step]) return lesson;
  return { ...lesson, step: lesson.step + 1 };
}

// A visitor who has read a step's result and makes the next step's change
// without pressing Next has gone on by themselves, and the lesson goes too.
export function follow(lesson, config) {
  const next = LESSON[lesson.step + 1];
  if (!lesson.on || !next || !lesson.records[lesson.step]) return lesson;
  return sameConfig(config, next.config) ? advance(lesson) : lesson;
}

// Where a step stands, and the one control it points at:
//
//   set       the step's one change is still to make        its control
//   astray    more than that one change separates the two   the reset button
//   run       the settings are in place                     Run
//   running   the run is under way                          Run, if it is paused
//   seen      the run is over and its result is shown       Next
//   done      all four steps are behind the visitor         nothing
export function phaseOf(lesson, config, run, playing = false) {
  if (!lesson.on) return { name: 'off', target: null };
  if (lesson.step >= LESSON.length) return { name: 'done', target: null };
  if (lesson.records[lesson.step]) return { name: 'seen', target: 'next' };
  const step = LESSON[lesson.step];
  const off = diffKeys(config, step.config);
  if (off.length === 0) {
    if (run.cycle > 0 && !run.finished) return { name: 'running', target: playing ? null : 'run' };
    return { name: 'run', target: 'run' };
  }
  // A preset is one button whatever the settings were before it.
  const oneMove = step.control === 'vibes' || step.control === 'factory' || (off.length === 1 && off[0] === step.control);
  return oneMove ? { name: 'set', target: step.control } : { name: 'astray', target: 'reset' };
}

// The settings a step starts from: those of the step before it.
export function baseOf(index) {
  return index > 0 ? LESSON[index - 1].config : LESSON[0].config;
}

// ---- what a run showed ------------------------------------------------------------

const claims = (count) => plural(count, 'false “tests pass” claim', 'false “tests pass” claims');

// Two runs can be set side by side when they were played from the same seed:
// then the step's one change is the only thing that differs between them.
const comparable = (record, previous) => Boolean(previous) && previous.seed === record.seed;

function passing(marked) {
  if (marked === 0) return 'nothing broken was marked complete';
  if (marked === 1) return 'the 1 task marked complete really passes';
  return `all ${marked} tasks marked complete really pass`;
}

// The run before, in the three figures the Factory preset is there to change.
function lastRun(result) {
  const stopped = result.halted > 0 ? `sat stopped on a question for ${plural(result.halted, 'cycle', 'cycles')}` : 'never stopped on a question';
  const quota = result.quotaHits > 0 ? `ran out of quota ${plural(result.quotaHits, 'time', 'times')}` : 'never ran out of quota';
  return `Last run got ${plural(result.landed, 'task', 'tasks')} through, ${stopped} and ${quota}.`;
}

const FINDINGS = {
  // Nobody checks: what the board says against what the real gate passes.
  word({ result }) {
    const board = `The board says ${plural(result.marked, 'task is', 'tasks are')} complete`;
    if (result.marked === 0) return 'No task was marked complete this time, so there was nothing to check. Run it again.';
    if (result.regressions === 0) {
      return `${board} and this time ${
        result.marked === 1 ? 'it passes' : `all ${result.marked} pass`
      } the real gate: nobody checked, so that was luck, not a gate.`;
    }
    const real =
      result.landed === 0
        ? 'none of them passes the real gate'
        : `only ${result.landed} ${result.landed === 1 ? 'passes' : 'pass'} the real gate`;
    const built = result.regressions - result.shipped;
    return `${board}, but ${real}: nobody checked the agents’ word, so ${claims(result.shipped)} went through${
      built > 0 ? ` and took ${plural(built, 'task', 'tasks')} built on ${result.shipped === 1 ? 'it' : 'them'} down too` : ''
    }.`;
  },

  // The supervisor runs the gate: what it caught, and that the board now holds.
  gate({ result }, previous) {
    const before =
      previous && previous.result.regressions > 0
        ? ` Last run, ${previous.result.regressions} of ${previous.result.marked} did not.`
        : '';
    if (result.caught === 0) {
      return `This time the supervisor ran the tests itself; no agent made a false claim for it to catch, and ${passing(
        result.marked,
      )}.${before}`;
    }
    return `This time the supervisor ran the tests itself and caught ${claims(result.caught)}, so ${passing(
      result.marked,
    )}.${before}`;
  },

  // A fresh context every cycle: how many tasks pass now, against the run before.
  context({ result }, previous) {
    const now = `${plural(result.landed, 'task passes', 'tasks pass')} the real gate now`;
    if (!previous) return `${now}, out of ${TASK_COUNT}, with every attempt starting from a clean context.`;
    const was = previous.result.landed;
    const pile = `as many as ${previous.deepest} attempts piled up in one long context`;
    if (result.landed > was) return `${capital(now)}, up from ${was}: every attempt started clean, where last run ${pile}.`;
    if (result.landed === was) {
      return `${capital(now)}, the same as last run: on this seed the long contexts did not cost a task, though ${pile}.`;
    }
    return `${capital(now)}, down from ${was}: on this seed the clean start did not pay off. The odds are the game’s, so try a new seed.`;
  },

  // The Factory preset: how far the run got, and what no longer stopped it.
  factory({ result }, previous) {
    const got =
      result.landed === TASK_COUNT
        ? `All ${TASK_COUNT} tasks pass the real gate, in ${plural(result.cycles, 'cycle', 'cycles')}`
        : `${result.landed} of ${TASK_COUNT} tasks pass the real gate`;
    const queue =
      result.halted > 0
        ? `the loop sat stopped on a question for ${plural(result.halted, 'cycle', 'cycles')}`
        : result.parked > 0
          ? `${plural(result.parked, 'question', 'questions')} waited in the human queue while the loop carried on`
          : 'no question stopped the loop';
    const quota =
      result.quotaHits === 0
        ? 'the provider’s quota never ran out'
        : `the provider’s quota ran out ${plural(result.quotaHits, 'time', 'times')}`;
    return `${got}: ${queue}, and ${quota}.${previous ? ` ${lastRun(previous.result)}` : ''}`;
  },
};

// One sentence on what the run for step `index` showed. It compares with the
// step before only when the two runs can be set side by side.
export function findingOf(index, records) {
  const record = records[index];
  if (!record) return '';
  const previous = index > 0 && comparable(record, records[index - 1]) ? records[index - 1] : null;
  return FINDINGS[LESSON[index].id](record, previous);
}

// ---- the end of the lesson --------------------------------------------------------

// The four runs side by side: tasks that pass the real gate after each.
export function recapOf(records) {
  return LESSON.map((step, index) => ({ step, record: records[index] }))
    .filter((entry) => entry.record)
    .map(({ step, record }) => ({ label: step.short, value: record.result.landed }));
}

// The pointer to the real work. Every figure in it is this floor's own.
export const CLOSING = {
  title: 'That was the first rung',
  line: `You ran a toy: ${TASK_COUNT} invented tasks, made-up odds, one screen. The real work goes a good deal further: the Method tab shows how I build a factory before it is allowed to run, and the Registry lists ${word(
    SYSTEMS.length,
  )} systems with their own figures, among them Traxii, which has run more than ${HEADLINES[0].value} cycles.`,
  method: 'Read the method',
  registry: 'Open the registry',
};

// ---- everything the card shows ----------------------------------------------------

// What the lesson says right now, as plain data for the page to lay out.
export function viewOf(lesson, config, run, playing = false) {
  const phase = phaseOf(lesson, config, run, playing);
  const total = LESSON.length;
  if (phase.name === 'off') return { phase: 'off', target: null, total };
  if (phase.name === 'done') {
    return { phase: 'done', target: null, total, index: total, title: CLOSING.title, recap: recapOf(lesson.records), closing: CLOSING };
  }
  const index = lesson.step;
  const step = LESSON[index];
  const view = { phase: phase.name, target: phase.target, total, index, step, title: step.title };
  if (phase.name === 'seen') {
    const next = LESSON[index + 1];
    return {
      ...view,
      finding: findingOf(index, lesson.records),
      rule: step.rule,
      next: next ? `Next: ${next.title.charAt(0).toLowerCase()}${next.title.slice(1)}` : 'Finish the lesson',
    };
  }
  if (phase.name === 'astray') {
    return {
      ...view,
      instruction: 'Your settings have left the lesson’s path.',
      lead: `Step ${index + 1} starts from: ${describeConfig(baseOf(index))}.`,
      reset: 'Use the lesson’s settings',
      base: baseOf(index),
    };
  }
  if (phase.name === 'set') return { ...view, instruction: step.change, lead: step.lead, terms: step.terms };
  // Run is the thing to press, or has been pressed. The line that says so is
  // short enough to stay one line on any screen, and what to watch stays put
  // under it.
  const instruction =
    phase.name === 'run' ? (index === 0 ? 'Press Run.' : 'Now press Run.') : playing ? 'Running.' : 'Paused. Press Resume.';
  return { ...view, instruction, watch: step.watch, lead: step.lead, terms: step.terms };
}
