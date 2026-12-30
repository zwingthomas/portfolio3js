// "Run one": a toy software factory.
//
// Everything in this file is a simulation. The backlog is invented and the
// odds are made up; only the rules are real, and each control maps to one of
// them:
//
//   gate      who decides that tests pass: the agent, or the supervisor
//   context   a fresh context every cycle, or one long conversation
//   lanes     how many agents work at once
//   routing   the cheapest model able to do the task, or always the biggest
//   retries   how many times a stage may fail before the loop stops trying
//   queue     whether there is a human queue to park a question in
//
// A run is plain data and `tick` returns a new one, so the same configuration
// and seed always play out the same way.

export const CYCLES = 40;
export const LANE_RANGE = [1, 7];
export const RETRY_RANGE = [0, 5];

export const COLUMNS = [
  { id: 'scoping', label: 'Scoping' },
  { id: 'tests', label: 'Test engineering' },
  { id: 'impl', label: 'Implementation' },
  { id: 'done', label: 'Completed' },
  { id: 'blocked', label: 'Blocked' },
];

const ACTIVE = ['scoping', 'tests', 'impl'];

// The backlog: a small product, 24 tasks in six areas of the code. `band` is
// the effort band, 1 (small) to 3 (hard). Two tasks need a credential and one
// needs a decision; no agent can supply either.
export const BACKLOG = [
  { id: 'T01', title: 'Data model and migrations', area: 'schema', band: 2, deps: [] },
  { id: 'T02', title: 'Config and health check', area: 'ops', band: 1, deps: [] },
  { id: 'T03', title: 'List endpoint', area: 'api', band: 1, deps: ['T01'] },
  { id: 'T04', title: 'Create and edit endpoints', area: 'api', band: 2, deps: ['T01'] },
  { id: 'T05', title: 'Input validation', area: 'api', band: 1, deps: ['T04'] },
  {
    id: 'T06',
    title: 'Sign-in with a one-time code',
    area: 'auth',
    band: 2,
    deps: ['T01'],
    need: 'credential',
    ask: 'the SMS provider key',
  },
  { id: 'T07', title: 'Session tokens', area: 'auth', band: 2, deps: ['T06'] },
  { id: 'T08', title: 'Role checks on every route', area: 'auth', band: 3, deps: ['T07', 'T04'] },
  { id: 'T09', title: 'App shell and navigation', area: 'ui', band: 1, deps: [] },
  { id: 'T10', title: 'List screen', area: 'ui', band: 2, deps: ['T09', 'T03'] },
  { id: 'T11', title: 'Detail screen', area: 'ui', band: 2, deps: ['T10'] },
  { id: 'T12', title: 'Edit form', area: 'ui', band: 2, deps: ['T11', 'T05'] },
  { id: 'T13', title: 'Offline queue', area: 'sync', band: 3, deps: ['T04'] },
  {
    id: 'T14',
    title: 'Conflict resolution',
    area: 'sync',
    band: 3,
    deps: ['T13'],
    need: 'decision',
    ask: 'which write wins',
  },
  { id: 'T15', title: 'Background sync', area: 'sync', band: 2, deps: ['T13'] },
  {
    id: 'T16',
    title: 'Push notifications',
    area: 'sync',
    band: 2,
    deps: ['T07'],
    need: 'credential',
    ask: 'the push certificate',
  },
  { id: 'T17', title: 'Search', area: 'api', band: 2, deps: ['T03'] },
  { id: 'T18', title: 'Pagination', area: 'api', band: 1, deps: ['T03'] },
  { id: 'T19', title: 'Audit log', area: 'schema', band: 2, deps: ['T04'] },
  { id: 'T20', title: 'Export to CSV', area: 'api', band: 1, deps: ['T19'] },
  { id: 'T21', title: 'Rate limits', area: 'ops', band: 2, deps: ['T02', 'T04'] },
  { id: 'T22', title: 'Error reporting', area: 'ops', band: 1, deps: ['T02'] },
  { id: 'T23', title: 'Deploy pipeline', area: 'ops', band: 2, deps: ['T02'] },
  { id: 'T24', title: 'Release checklist', area: 'ops', band: 1, deps: ['T23', 'T12', 'T15'] },
];

export const TASK_COUNT = BACKLOG.length;

export const PRESETS = {
  vibes: { gate: 'agent', context: 'long', lanes: 6, routing: 'biggest', retries: 5, queue: false },
  factory: { gate: 'supervisor', context: 'fresh', lanes: 3, routing: 'cheapest', retries: 3, queue: true },
};

export const DEFAULT_SEED = 0x2f6a;

// ---- the made-up odds -------------------------------------------------------

const BASE_FAIL = { scoping: 0.05, tests: 0.1, impl: 0.2 };
const BAND_STEP = 0.07; // harder tasks fail implementation more often
const RETRY_HELP = 0.7; // a fresh context that reads the last attempt does better
const STALE_STEP = 0.022; // a long context gets worse with every attempt in it
const STALE_MAX = 0.6;
const BIG_HELP = 0.85; // the biggest model fails a little less often
const BROKEN_BASE = 0.25; // building on a dependency that is quietly broken
const CLAIM_RATE = 0.6; // how often a failed implementation says "tests pass"
export const QUOTA_MAX = 16; // the provider's allowance, in model units
const QUOTA_REFILL = 5;
const COOLDOWN = 2; // cycles lost when the allowance runs out
const HUMAN_PERIOD = 3; // a person answers one queued question every 3 cycles
const HALT = 6; // cycles a loop sits waiting when it has nowhere to park a question

const SPEC = new Map(BACKLOG.map((task) => [task.id, task]));

// How much work each task unblocks: the count of everything downstream of it.
const WEIGHT = (() => {
  const downstream = new Map(BACKLOG.map((task) => [task.id, new Set()]));
  for (const task of BACKLOG) {
    const stack = [...task.deps];
    while (stack.length) {
      const id = stack.pop();
      if (downstream.get(id).has(task.id)) continue;
      downstream.get(id).add(task.id);
      stack.push(...SPEC.get(id).deps);
    }
  }
  return new Map(BACKLOG.map((task) => [task.id, downstream.get(task.id).size]));
})();

const STAGE_RANK = { scoping: 0, tests: 1, impl: 2 };

function rand(run) {
  run.rng = (run.rng + 0x6d2b79f5) >>> 0;
  let t = run.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function normalize(config) {
  return {
    gate: config.gate === 'agent' ? 'agent' : 'supervisor',
    context: config.context === 'long' ? 'long' : 'fresh',
    lanes: clamp(Math.round(Number(config.lanes) || 1), LANE_RANGE[0], LANE_RANGE[1]),
    routing: config.routing === 'biggest' ? 'biggest' : 'cheapest',
    retries: clamp(Math.round(Number(config.retries) || 0), RETRY_RANGE[0], RETRY_RANGE[1]),
    queue: Boolean(config.queue),
  };
}

export function createRun(config, seed = DEFAULT_SEED) {
  const settings = normalize(config);
  return {
    config: settings,
    seed: seed >>> 0,
    rng: seed >>> 0,
    cycle: 0,
    finished: false,
    // True when the run ended because nothing left on the board could move.
    stuck: false,
    tasks: BACKLOG.map((task) => ({
      id: task.id,
      stage: 'scoping',
      fails: 0,
      broken: false,
      need: task.need ?? null,
      eased: false,
      parked: false,
      note: '',
    })),
    lanes: Array.from({ length: settings.lanes }, (_, index) => ({ id: index + 1, fill: 0, task: null })),
    quota: QUOTA_MAX,
    cooldown: 0,
    halt: 0,
    haltTask: null,
    queue: [],
    log: [],
    history: [[0, 0, 0, 'run']],
    stats: { attempts: 0, wasted: 0, caught: 0, shipped: 0, collisions: 0, quotaHits: 0, halted: 0, parked: 0 },
  };
}

const find = (run, id) => run.tasks.find((task) => task.id === id);

// A task works only if it is complete, not quietly broken, and everything it
// was built on works too. This is what a real gate on the final tree reports.
export function workingIds(run) {
  const memo = new Map();
  const works = (id) => {
    if (memo.has(id)) return memo.get(id);
    const task = find(run, id);
    const ok = task.stage === 'done' && !task.broken && SPEC.get(id).deps.every(works);
    memo.set(id, ok);
    return ok;
  };
  return new Set(run.tasks.filter((task) => works(task.id)).map((task) => task.id));
}

function attemptCost(run, task) {
  if (run.config.routing === 'biggest') return 3;
  return task.stage === 'impl' ? SPEC.get(task.id).band : 1;
}

function isReady(run, task) {
  if (!ACTIVE.includes(task.stage) || task.parked) return false;
  return SPEC.get(task.id).deps.every((id) => find(run, id).stage === 'done');
}

// Whether anything on the board can still change. A task only ever moves when
// a lane picks it up, when a person answers its question, or when the loop
// gives up waiting on it. With no task ready, nobody being asked and the loop
// not waiting, every task that is still open sits behind a blocked one, and
// no number of further cycles would change that.
function canMove(run) {
  return run.halt > 0 || run.queue.length > 0 || run.tasks.some((task) => isReady(run, task));
}

// One row per cycle: [cycle, marked complete, actually working, what the loop
// was doing: 'run', 'halt' (waiting on a question) or 'cool' (out of quota)].
// A run is over when its cycles are spent, when no task is left open, or when
// none of the open ones can ever move again.
function record(run, doing = 'run') {
  const marked = run.tasks.filter((task) => task.stage === 'done').length;
  run.history.push([run.cycle, marked, workingIds(run).size, doing]);
  const open = run.tasks.some((task) => ACTIVE.includes(task.stage));
  const stuck = open && !canMove(run);
  if (stuck) {
    run.log.push({
      cycle: run.cycle,
      kind: 'stuck',
      text: 'Every task still open is behind a blocked task. Nothing can run, so the loop stops here.',
    });
  }
  if (run.cycle >= CYCLES || !open || stuck) {
    run.finished = true;
    run.stuck = stuck;
    for (const lane of run.lanes) lane.task = null;
  }
}

// Advances the run by one cycle and returns the new state.
export function tick(previous) {
  if (previous.finished) return previous;
  const run = structuredClone(previous);
  run.cycle += 1;
  const { config } = run;
  const say = (kind, text, extra = {}) => run.log.push({ cycle: run.cycle, kind, text, ...extra });
  for (const lane of run.lanes) lane.task = null;

  // A person works the human queue, one answer at a time.
  if (config.queue && run.queue.length && run.cycle % HUMAN_PERIOD === 0) {
    const task = find(run, run.queue.shift());
    task.parked = false;
    task.need = null;
    task.fails = 0;
    task.eased = true;
    task.note = '';
    say('answer', `A person answered ${task.id}. It is back on the board.`, { task: task.id });
  }

  run.quota = Math.min(QUOTA_MAX, run.quota + QUOTA_REFILL);

  // No queue: the loop is stopped on a question nobody is there to answer.
  if (run.halt > 0) {
    run.halt -= 1;
    run.stats.halted += 1;
    run.stats.wasted += config.lanes;
    if (run.halt === 0) {
      const task = find(run, run.haltTask);
      task.stage = 'blocked';
      task.note = 'Nobody answered';
      run.haltTask = null;
      say('block', `${task.id} is marked Blocked and the loop restarts. Everything behind it stays shut.`, {
        task: task.id,
      });
    }
    record(run, 'halt');
    return run;
  }

  // The provider is cooling down.
  if (run.cooldown > 0) {
    run.cooldown -= 1;
    run.stats.wasted += config.lanes;
    record(run, 'cool');
    return run;
  }

  // Schedule: each lane takes the ready task that unblocks the most work.
  const ready = run.tasks
    .filter((task) => isReady(run, task))
    .sort(
      (a, b) =>
        WEIGHT.get(b.id) - WEIGHT.get(a.id) ||
        STAGE_RANK[b.stage] - STAGE_RANK[a.stage] ||
        a.id.localeCompare(b.id),
    );
  const picks = [];
  for (const lane of run.lanes) {
    const task = ready.shift();
    if (!task) break;
    picks.push({ lane, task });
  }

  // Pay for the attempts. If the allowance runs out, everyone waits.
  const paid = [];
  let quotaHit = false;
  for (const pick of picks) {
    const cost = attemptCost(run, pick.task);
    if (run.quota < cost) {
      quotaHit = true;
      run.cooldown = COOLDOWN;
      run.stats.quotaHits += 1;
      run.stats.wasted += picks.length - paid.length;
      break;
    }
    run.quota -= cost;
    paid.push(pick);
  }

  // Two lanes writing in the same area: only the first one integrates.
  const writing = new Set();
  for (const pick of paid) {
    const { lane, task } = pick;
    const spec = SPEC.get(task.id);
    lane.task = task.id;
    run.stats.attempts += 1;
    lane.fill += 1;
    // Both numbers are drawn every time, so a replay never depends on which
    // branch the attempt takes.
    const roll = rand(run);
    const claim = rand(run);
    const where = { lane: lane.id, task: task.id, stage: task.stage };

    if (task.stage !== 'scoping') {
      if (writing.has(spec.area)) {
        run.stats.collisions += 1;
        run.stats.wasted += 1;
        say('collide', `Lane ${lane.id} and another lane both wrote in ${spec.area}/. One integrates; ${task.id} is redone.`, where);
        continue;
      }
      writing.add(spec.area);
    }

    if (task.stage === 'impl' && task.need === 'credential') {
      run.stats.wasted += 1;
      if (config.queue) {
        task.parked = true;
        task.note = `Needs ${spec.ask}`;
        run.queue.push(task.id);
        run.stats.parked += 1;
        say('park', `${task.id} needs ${spec.ask}. Filed in the human queue; the loop moves on.`, where);
      } else {
        run.halt = HALT;
        run.haltTask = task.id;
        task.note = `Waiting for ${spec.ask}`;
        say('halt', `${task.id} needs ${spec.ask}. There is no queue to park it in, so the whole loop waits.`, where);
      }
      continue;
    }

    let odds;
    if (task.stage === 'impl' && task.need === 'decision') {
      odds = 1; // no amount of retrying settles a question only a person can answer
    } else {
      odds = BASE_FAIL[task.stage] + (task.stage === 'impl' ? BAND_STEP * (spec.band - 1) : 0);
      if (config.context === 'fresh') odds *= RETRY_HELP ** task.fails;
      else odds += Math.min(STALE_MAX, lane.fill * STALE_STEP);
      if (config.routing === 'biggest') odds *= BIG_HELP;
      if (task.eased) odds *= 0.5;
      if (task.stage === 'impl' && spec.deps.some((id) => find(run, id).broken)) odds += BROKEN_BASE;
      odds = clamp(odds, 0, 0.95);
    }

    if (roll >= odds) {
      const from = task.stage;
      task.stage = from === 'scoping' ? 'tests' : from === 'tests' ? 'impl' : 'done';
      task.fails = 0;
      if (task.stage === 'done') {
        // On the agent's word, a true claim and a false one read the same
        // until the run is audited. Only `kind` tells them apart.
        say(
          'pass',
          config.gate === 'supervisor'
            ? `${task.id} landed. The supervisor ran the gate: green.`
            : `${task.id}: the agent says tests pass. Nobody checked. Marked complete.`,
          where,
        );
      }
      continue;
    }

    const saysPass = task.stage === 'impl' && claim < CLAIM_RATE;
    if (saysPass && config.gate === 'agent') {
      task.stage = 'done';
      task.broken = true;
      task.fails = 0;
      run.stats.shipped += 1;
      say('shipped', `${task.id}: the agent says tests pass. Nobody checked. Marked complete.`, where);
      continue;
    }

    run.stats.wasted += 1;
    task.fails += 1;
    if (saysPass) {
      run.stats.caught += 1;
      say('caught', `${task.id}: the agent says tests pass. The supervisor ran the gate: failing.`, where);
    }
    if (task.fails > config.retries) {
      if (config.queue) {
        task.parked = true;
        task.note = spec.need === 'decision' && task.need ? `Needs a decision: ${spec.ask}` : 'Retry cap reached';
        run.queue.push(task.id);
        run.stats.parked += 1;
        say('park', `${task.id} hit the retry cap. Filed in the human queue with its attempts.`, where);
      } else {
        task.stage = 'blocked';
        task.note = 'Retry cap reached';
        say('block', `${task.id} hit the retry cap and there is nobody to ask. Blocked.`, where);
      }
    } else if (!saysPass && task.stage === 'impl') {
      const stale = config.context === 'long' && lane.fill * STALE_STEP > 0.25;
      say('fail', stale
        ? `${task.id} failed in lane ${lane.id}: its context is full of stale attempts.`
        : `${task.id} failed. Retry ${task.fails} of ${config.retries}.`, where);
    }
  }

  if (quotaHit) {
    say('quota', `The provider hit its quota. Every lane cools down for ${COOLDOWN} cycles.`);
  }
  record(run);
  return run;
}

export function runAll(config, seed = DEFAULT_SEED) {
  let run = createRun(config, seed);
  while (!run.finished) run = tick(run);
  return run;
}

// The result of a run, the way a real gate on the final tree would report it.
export function summarize(run) {
  const marked = run.tasks.filter((task) => task.stage === 'done').length;
  const landed = workingIds(run).size;
  const regressions = marked - landed;
  const blocked = run.tasks.filter((task) => task.stage === 'blocked' || task.parked).length;
  const wasted = run.stats.wasted;
  return {
    marked,
    landed,
    regressions,
    blocked,
    unfinished: TASK_COUNT - marked - blocked,
    wasted,
    caught: run.stats.caught,
    shipped: run.stats.shipped,
    collisions: run.stats.collisions,
    quotaHits: run.stats.quotaHits,
    halted: run.stats.halted,
    parked: run.stats.parked,
    attempts: run.stats.attempts,
    cycles: run.cycle,
    // Ended because none of the tasks still open could ever move again.
    stuck: Boolean(run.stuck),
    score: Math.max(0, landed * 100 - regressions * 150 - wasted * 3),
  };
}

export const PERFECT_SCORE = TASK_COUNT * 100;

// Where a task sits on the board.
export function columnOf(task) {
  if (task.parked) return 'blocked';
  return task.stage;
}

export function describeConfig(config) {
  return [
    config.gate === 'supervisor' ? 'supervisor gate' : "agent's word",
    config.context === 'fresh' ? 'fresh context' : 'long context',
    `${config.lanes} ${config.lanes === 1 ? 'lane' : 'lanes'}`,
    config.routing === 'cheapest' ? 'cheapest capable' : 'always biggest',
    `retry cap ${config.retries}`,
    config.queue ? 'human queue' : 'no queue',
  ].join(' · ');
}

export function sameConfig(a, b) {
  return ['gate', 'context', 'lanes', 'routing', 'retries', 'queue'].every((key) => a[key] === b[key]);
}
