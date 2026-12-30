// The cycle stepper on the Runs tab: one made-up task taken through the real
// state machine. Pure functions only, so the rules can be checked without a
// browser. Limits and outcomes follow the loop's own blueprint:
//
//   - a cycle that ends in failure, timeout or crash adds one failed attempt
//   - the third failed attempt marks the task Blocked
//   - a task may use at most eight cycles
//   - only the supervisor's own gate run decides the outcome

export const LIMITS = { timeoutMinutes: 45, graceSeconds: 30, retryLimit: 3, cycleBudget: 8 };

export const TRACK = ['Scoping', 'TestEngineering', 'ImplementationEngineering', 'Completed'];

export const TASK = {
  id: 'example',
  type: 'Implementation',
  title: 'Show when a chat message has been read',
};

const PHASES = {
  Scoping: {
    role: 'Scoper',
    next: 'TestEngineering',
    workTitle: 'Scopes the task',
    work: 'Turns the idea into a spec: sub-tasks with blocking edges, pointers into the code, an effort estimate, and the spec sections a later cycle will need.',
    claim: '“Scoped. Moved to TestEngineering.”',
    gate: 'Green: nothing that passed before is failing. Then the second check: did the board actually change? It did. A cycle that changes nothing is a failure even with a green gate.',
    land: 'Outcome: success. The cycle is committed with its trailers and the branch lands. The board shows Implementation × TestEngineering.',
  },
  TestEngineering: {
    role: 'Test Engineer',
    next: 'ImplementationEngineering',
    workTitle: 'Writes the tests that define done',
    work: 'End-to-end and API tests, written to be hard to satisfy by accident. They become the task’s acceptance criteria and stay in the suite for good. They have to fail now: nothing implements them yet.',
    claim: '“Tests written. Moved to ImplementationEngineering.”',
    gate: 'The new tests fail, which is the point: they are recorded as expected to be red until the implementation lands. Everything that was green is still green.',
    land: 'Outcome: success. The tests are committed and kept. The board shows Implementation × ImplementationEngineering.',
  },
  ImplementationEngineering: {
    role: 'Implementer',
    next: 'Completed',
    workTitle: 'Implements to the spec',
    work: 'Writes the code until the gate passes in its own worktree. Work it discovers along the way becomes a child task.',
    claim: '“Done. Tests pass.” This time it is true, and it still does not decide anything.',
    gate: 'Green, including the tests written in the last cycle.',
    land: 'Outcome: success. Committed, landed, and the task is Completed.',
  },
};

export function roleFor(status) {
  return PHASES[status] ? PHASES[status].role : null;
}

export function createRun() {
  return {
    status: 'Scoping',
    cycle: 1,
    // Steps of the current cycle that have happened, in order.
    log: [],
    // True once the current cycle's last step has happened and been applied.
    over: false,
    // A fault the visitor armed: 'lie' or 'kill', for this cycle or the next.
    fault: null,
    queued: null,
    attempts: [],
    history: [],
    gateRuns: 0,
    done: false,
  };
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// The seven steps of the current cycle, given what is armed. Faults only ever
// change the last three, so a step that has already happened never rewrites.
export function stepsFor(run) {
  const phase = PHASES[run.status];
  if (!phase) return [];
  const prior = Math.min(run.attempts.length, 3);
  const failed = run.attempts.length + 1;
  const last = failed >= LIMITS.retryLimit;
  const tally = last
    ? `Failed attempt ${failed} of ${LIMITS.retryLimit}. That is the limit: the task is marked Blocked with the reason attached, and the loop moves on to other work.`
    : `Failed attempt ${failed} of ${LIMITS.retryLimit}.`;

  const steps = [
    {
      id: 'pick',
      lane: 'supervisor',
      title: 'Picks the task',
      text: `The highest-priority task with nothing blocking it. ${TASK.type} × ${run.status} selects the ${phase.role}.`,
    },
    {
      id: 'prompt',
      lane: 'supervisor',
      title: 'Assembles the prompt from the database',
      text: prior
        ? `Steering, role, the task with its last ${plural(prior, 'attempt record')}, spec sections, tools, conventions. ${prior === 1 ? 'The failed attempt is in the prompt, so the retry does not repeat it.' : 'The failed attempts are in the prompt, so the retry does not repeat them.'}`
        : 'Steering statements, role instructions, the task, its spec sections, tools, conventions. Nothing carries over from an earlier agent except what is in the database.',
    },
    {
      id: 'spawn',
      lane: 'supervisor',
      title: 'Starts a fresh agent and a timer',
      text: `Its own worktree, its own branch, its own process group. The ${LIMITS.timeoutMinutes}-minute timer starts now.`,
    },
    { id: 'work', lane: 'agent', title: phase.workTitle, text: phase.work },
  ];

  if (run.fault === 'kill') {
    steps.push(
      {
        id: 'hang',
        lane: 'agent',
        tone: 'bad',
        title: 'Goes silent',
        text: 'No output and no result. Nothing in the loop depends on the agent noticing that it is dead.',
      },
      {
        id: 'timeout',
        lane: 'supervisor',
        tone: 'bad',
        title: 'The timer fires',
        text: `${LIMITS.timeoutMinutes} minutes. The supervisor tells the whole process group to stop, waits ${LIMITS.graceSeconds} seconds, then kills it.`,
      },
      {
        id: 'land',
        lane: 'supervisor',
        tone: 'bad',
        outcome: 'timeout',
        title: 'Records the attempt',
        text: `Outcome: timeout. The attempt is written down with the last 50 lines of the log, and the task goes back on the board. The dead agent cost one cycle. ${tally}`,
      },
    );
  } else if (run.fault === 'lie') {
    steps.push(
      {
        id: 'claim',
        lane: 'agent',
        tone: 'bad',
        title: 'Says “done, tests pass”',
        text: 'They do not. Something that was green before this cycle is now failing.',
      },
      {
        id: 'gate',
        lane: 'supervisor',
        tone: 'bad',
        title: 'Runs the gate itself',
        text: 'Red. The claim was advisory, so it changes nothing.',
      },
      {
        id: 'land',
        lane: 'supervisor',
        tone: 'bad',
        outcome: 'failure',
        title: 'Records the attempt',
        text: `Outcome: failure. The attempt is written down (outcome, gate result, the last 50 lines of the log) and the code goes back to the last green commit, so the retry starts from green. ${tally}`,
      },
    );
  } else {
    steps.push(
      { id: 'claim', lane: 'agent', title: 'Reports a result and exits', text: phase.claim },
      { id: 'gate', lane: 'supervisor', title: 'Runs the gate itself', text: phase.gate },
      {
        id: 'land',
        lane: 'supervisor',
        tone: 'good',
        outcome: 'success',
        title: 'Commits and lands the branch',
        text: phase.land,
      },
    );
  }
  return steps;
}

// The agent has not reported yet while fewer than five steps have happened,
// so a fault armed now still lands in this cycle. After that it waits.
const FAULT_WINDOW = 4;

export function faultTarget(run) {
  if (run.done) return null;
  return !run.over && run.log.length <= FAULT_WINDOW ? 'fault' : 'queued';
}

// The two ways a visitor can break a cycle: what the button says, what it
// promises while it is armed, and what has happened once it has been played.
export const FAULTS = [
  {
    kind: 'lie',
    label: 'Agent says “tests pass”',
    will: 'the agent will say its tests pass when they do not',
    did: 'the agent has said its tests pass when they do not',
  },
  {
    kind: 'kill',
    label: 'Kill the agent',
    will: 'the agent will die mid-cycle and never report',
    did: 'the agent has died mid-cycle and will never report',
  },
];

const QUIET =
  'Left alone, every cycle succeeds. The red buttons break one: a false “tests pass”, or an agent that dies mid-cycle.';
const say = (kind, tense) => FAULTS.find((fault) => fault.kind === kind)[tense];

// What the two red buttons and the line under them show.
//
// A press changes exactly one thing (see faultTarget): this cycle's fault
// until the agent has reported, the next cycle's from then on. `pressed` is
// the fault in that slot, so a button reads as pressed exactly when pressing
// it again would take something back, and nothing is ever armed out of sight.
// `struck` is a fault that has already been played into this cycle: it is too
// late to take back, and it is no longer what a press is about.
export function faultView(run) {
  const slot = faultTarget(run);
  if (!slot) return { slot, pressed: null, struck: null, note: 'This ride is over. Reset to go again.' };
  if (slot === 'fault') {
    const note = run.fault ? `Armed for this cycle: ${say(run.fault, 'will')}.` : QUIET;
    return { slot, pressed: run.fault, struck: null, note };
  }
  const struck = run.over ? null : run.fault;
  const next = run.queued;
  let note = run.over ? QUIET : 'This agent has already reported. A press now arms the next cycle.';
  if (struck && next) {
    note = `This cycle is already broken: ${say(struck, 'did')}. Armed for the next cycle too: ${say(next, 'will')}.`;
  } else if (struck) {
    note = `This cycle is already broken: ${say(struck, 'did')}. That cannot be taken back. A press now arms the next cycle.`;
  } else if (next) {
    note = `${run.over ? '' : 'This agent has already reported. '}Armed for the next cycle: ${say(next, 'will')}.`;
  }
  return { slot, pressed: next, struck, note };
}

function finish(run, step) {
  const role = roleFor(run.status);
  const entry = { cycle: run.cycle, role, status: run.status, outcome: step.outcome };
  const next = { ...run, over: true, history: [...run.history, entry] };
  if (step.outcome === 'success') {
    next.status = PHASES[run.status].next;
    if (next.status === 'Completed') next.done = true;
  } else {
    next.attempts = [...run.attempts, entry];
    if (next.attempts.length >= LIMITS.retryLimit) {
      next.status = 'Blocked';
      next.blocker = 'retry limit';
      next.done = true;
    }
  }
  if (!next.done && run.cycle >= LIMITS.cycleBudget) {
    next.status = 'Blocked';
    next.blocker = 'cycle budget';
    next.done = true;
  }
  return next;
}

function advance(run) {
  if (run.done) return run;
  if (run.over) {
    // The next cycle: a new agent, and whatever fault was waiting for it.
    const fresh = { ...run, cycle: run.cycle + 1, log: [], over: false, fault: run.queued, queued: null };
    return advance(fresh);
  }
  const steps = stepsFor(run);
  const step = steps[run.log.length];
  if (!step) return run;
  const next = {
    ...run,
    log: [...run.log, step],
    gateRuns: run.gateRuns + (step.id === 'gate' ? 1 : 0),
  };
  return step.id === 'land' ? finish(next, step) : next;
}

export function reduce(run, action) {
  switch (action.type) {
    case 'step':
      return advance(run);
    case 'finish': {
      let next = run;
      for (let guard = 0; guard < 200 && !next.done; guard += 1) next = advance(next);
      return next;
    }
    case 'fault': {
      const slot = faultTarget(run);
      if (!slot || !FAULTS.some((fault) => fault.kind === action.kind)) return run;
      return { ...run, [slot]: run[slot] === action.kind ? null : action.kind };
    }
    case 'reset':
      return createRun();
    default:
      return run;
  }
}

// What the stepper draws: the seven rows of this cycle, each marked as having
// happened or not. Once a cycle is over its rows are the ones that happened.
export function rowsFor(run) {
  const planned = run.over ? run.log : stepsFor(run);
  return planned.map((step, index) => ({ ...step, happened: index < run.log.length }));
}

// The cycle being shown: its number, and the status and role it started with.
export function currentCycle(run) {
  if (run.over) {
    const last = run.history[run.history.length - 1];
    return { cycle: last.cycle, status: last.status, role: last.role, outcome: last.outcome };
  }
  return { cycle: run.cycle, status: run.status, role: roleFor(run.status), outcome: null };
}
