// A sliding-window sender and receiver, one tick at a time.
//
// This is a small simulation written for this page. It follows the same rules
// as the 2018 project it stands beside (a fixed window of segments in flight,
// cumulative acknowledgements, a timeout that is recomputed from measured
// round trips, a limit of sixteen tries), but none of that Java is in here.
//
// The link carries one new packet a tick in each direction and takes DELAY
// ticks to cross. In go-back-N the receiver keeps only what arrives in order
// and one timeout sends everything after it again; in selective repeat the
// receiver keeps what it gets, says which segment it got, and only the missing
// one goes again. Everything is a pure function of the state it is given:
// step(state) returns the next state, so a run can be replayed, tested, or
// finished in one go when motion is turned off.

export const SEGMENTS = 16;
export const DELAY = 4;
export const MAX_TRIES = 16;
export const WINDOW_MIN = 1;
export const WINDOW_MAX = 8;
export const LOSS_MAX = 0.4;
export const LOSS_STEP = 0.05;
export const FIRST_TIMEOUT = 20;
export const MODES = [
  { id: 'gbn', label: 'go-back-N', code: 'go-back-n' },
  { id: 'sr', label: 'selective repeat', code: 'selective-repeat' },
];

// mulberry32, kept as a number in the state so a run is repeatable.
function roll(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function create({ window = 4, loss = 0.1, mode = 'gbn', seed = 11 } = {}) {
  return {
    window,
    loss,
    mode,
    seed,
    rng: seed >>> 0,
    tick: 0,
    base: 0, // the lowest segment not yet acknowledged
    expected: 0, // receiver: the next segment it can deliver in order
    // sender's view of each segment: waiting | flying | acked
    segments: Array.from({ length: SEGMENTS }, () => ({ state: 'waiting', sentAt: -1, tries: 0, late: false })),
    held: new Array(SEGMENTS).fill(false), // receiver has this segment
    flights: [], // { id, kind: 'data' | 'ack', seq, column, at, again, lostAt }
    ghosts: [], // packets that have just vanished, kept for two ticks so the eye can see them go
    serial: 0,
    timeout: FIRST_TIMEOUT,
    roundTrip: null,
    deviation: 0,
    stats: { sent: 0, again: 0, timeouts: 0, lost: 0, cut: 0, repeats: 0, wasted: 0 },
    curve: [0], // segments delivered in order after each tick
    events: [],
    status: 'ready', // ready | running | done | failed
    touched: false, // the visitor changed a setting or cut a packet part-way
  };
}

function copy(state) {
  return {
    ...state,
    segments: state.segments.map((segment) => ({ ...segment })),
    held: state.held.slice(),
    flights: state.flights.map((flight) => ({ ...flight })),
    ghosts: state.ghosts.map((ghost) => ({ ...ghost })),
    stats: { ...state.stats },
    curve: state.curve.slice(),
    events: [],
  };
}

function launch(state, packet) {
  state.serial += 1;
  const lost = roll(state) < state.loss;
  const where = 1 + Math.floor(roll(state) * (DELAY - 1));
  state.flights.push({ id: state.serial, at: 0, again: false, ...packet, lostAt: lost ? where : null });
}

function measure(state, sample) {
  if (state.roundTrip === null) {
    state.roundTrip = sample;
    state.deviation = 0;
    state.timeout = sample * 2;
    return;
  }
  state.deviation = 0.75 * state.deviation + 0.25 * Math.abs(sample - state.roundTrip);
  state.roundTrip = 0.875 * state.roundTrip + 0.125 * sample;
  state.timeout = Math.ceil(state.roundTrip + Math.max(2, 4 * state.deviation));
}

export function step(previous) {
  if (previous.status === 'done' || previous.status === 'failed') return previous;
  const state = copy(previous);
  state.status = 'running';
  state.tick += 1;
  state.ghosts = state.ghosts.map((ghost) => ({ ...ghost, age: ghost.age + 1 })).filter((ghost) => ghost.age <= 2);

  // 1. Every packet moves one step. Some are lost on the way.
  const arrived = [];
  const flying = [];
  for (const flight of state.flights) {
    flight.at += 1;
    if (flight.lostAt !== null && flight.at >= flight.lostAt) {
      state.stats.lost += 1;
      state.ghosts.push({ ...flight, by: 'loss', age: 0 });
      state.events.push({ type: 'lost', kind: flight.kind, seq: flight.seq });
    } else if (flight.at >= DELAY) {
      arrived.push(flight);
    } else {
      flying.push(flight);
    }
  }
  state.flights = flying;

  // 2. The receiver takes what arrived and answers each one.
  for (const flight of arrived) {
    if (flight.kind !== 'data') continue;
    const seq = flight.seq;
    if (seq === state.expected) {
      state.held[seq] = true;
      while (state.expected < SEGMENTS && state.held[state.expected]) state.expected += 1;
    } else if (seq > state.expected) {
      if (state.mode === 'sr') {
        state.held[seq] = true;
      } else {
        state.stats.wasted += 1;
        state.events.push({ type: 'discarded', seq });
      }
    } else {
      state.stats.wasted += 1;
    }
    launch(state, { kind: 'ack', seq: state.expected, column: seq, has: state.held[seq] });
  }

  // 3. The sender reads the acknowledgements that made it back.
  for (const flight of arrived) {
    if (flight.kind !== 'ack') continue;
    let news = false;
    const answered = state.segments[flight.column];
    if (answered.tries === 1 && answered.state === 'flying' && flight.has) measure(state, state.tick - answered.sentAt);
    // Selective repeat: the acknowledgement names the segment it is for.
    if (state.mode === 'sr' && flight.has && answered.state !== 'acked') {
      answered.state = 'acked';
      news = true;
    }
    // Both: it also says how far the receiver has got without a gap.
    for (let i = state.base; i < flight.seq; i += 1) {
      if (state.segments[i].state !== 'acked') news = true;
      state.segments[i].state = 'acked';
    }
    while (state.base < SEGMENTS && state.segments[state.base].state === 'acked') state.base += 1;
    if (!news) state.stats.repeats += 1;
  }

  // 4. Timers. A segment still unacknowledged after the timeout goes again.
  const edge = Math.min(SEGMENTS, state.base + state.window);
  for (let i = state.base; i < SEGMENTS; i += 1) {
    const segment = state.segments[i];
    if (segment.state !== 'flying' || state.tick - segment.sentAt < state.timeout) continue;
    state.stats.timeouts += 1;
    state.events.push({ type: 'timeout', seq: i });
    if (segment.tries >= MAX_TRIES) {
      state.status = 'failed';
      break;
    }
    if (state.mode === 'sr') {
      segment.state = 'waiting';
      segment.late = true;
    } else {
      // Go back N: everything sent after it goes again too.
      for (let j = i; j < SEGMENTS; j += 1) {
        if (state.segments[j].state === 'flying') {
          state.segments[j].state = 'waiting';
          state.segments[j].late = true;
        }
      }
      break;
    }
  }

  // 5. One packet leaves, if the window has room for one.
  if (state.status !== 'failed') {
    for (let i = state.base; i < edge; i += 1) {
      const segment = state.segments[i];
      if (segment.state !== 'waiting') continue;
      segment.tries += 1;
      segment.state = 'flying';
      segment.sentAt = state.tick;
      segment.late = false;
      state.stats.sent += 1;
      if (segment.tries > 1) state.stats.again += 1;
      launch(state, { kind: 'data', seq: i, column: i, again: segment.tries > 1 });
      state.events.push({ type: segment.tries > 1 ? 'resent' : 'sent', seq: i, tries: segment.tries });
      break;
    }
  }

  if (state.base >= SEGMENTS && state.status !== 'failed') state.status = 'done';
  state.curve.push(state.expected);
  return state;
}

// The visitor reaches in and takes a packet off the wire.
export function cut(previous, id) {
  const target = previous.flights.find((flight) => flight.id === id);
  if (!target) return previous;
  const state = copy(previous);
  state.flights = state.flights.filter((flight) => flight.id !== id);
  state.ghosts.push({ ...target, by: 'hand', age: 0 });
  state.stats.cut += 1;
  state.touched = true;
  state.events = [{ type: 'cut', kind: target.kind, seq: target.seq }];
  return state;
}

// The packet a "drop one" button takes: the data packet furthest along.
export function lead(state, kind = 'data') {
  let best = null;
  for (const flight of state.flights) {
    if (flight.kind === kind && (!best || flight.at > best.at)) best = flight;
  }
  return best;
}

export function retune(previous, changes) {
  const state = copy(previous);
  Object.assign(state, changes);
  state.events = previous.events;
  if (previous.tick > 0 && previous.status !== 'done' && previous.status !== 'failed') state.touched = true;
  return state;
}

export function advance(state, ticks) {
  let next = state;
  for (let i = 0; i < ticks; i += 1) next = step(next);
  return next;
}

// Runs to the end. The cap is far beyond any run the controls allow.
export function finish(state, cap = 6000) {
  let next = state;
  let guard = 0;
  while (next.status !== 'done' && next.status !== 'failed' && guard < cap) {
    next = step(next);
    guard += 1;
  }
  return next;
}

export const goodput = (state) => (state.tick > 0 ? state.expected / state.tick : 0);

// Whether a finished run has still to be written into the run log. `last` is
// what this handed back the time before (null to begin with): the run the log
// wrote down last, so that one run is written once however often the page
// looks at it. A run in progress clears it. Whatever ends after that is a new
// run, even one replayed with the seed and settings of the run before, which
// ends on the very same tick.
export function logged(last, state) {
  if (state.status !== 'done' && state.status !== 'failed') return { last: null, write: false };
  const key = `${state.seed}:${state.tick}`;
  return { last: key, write: key !== last };
}

export function result(state) {
  return {
    window: state.window,
    loss: state.loss,
    mode: state.mode,
    ticks: state.tick,
    delivered: state.expected,
    again: state.stats.again,
    timeouts: state.stats.timeouts,
    lost: state.stats.lost,
    cut: state.stats.cut,
    repeats: state.stats.repeats,
    goodput: goodput(state),
    touched: state.touched,
    failed: state.status === 'failed',
    curve: state.curve,
  };
}

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// The outcome in a sentence or two, for the page and for a screen reader.
export function describe(run) {
  const mode = MODES.find((entry) => entry.id === run.mode).label;
  const head = run.failed
    ? `The transfer gave up after ${MAX_TRIES} tries at one segment, with ${run.delivered} of ${SEGMENTS} delivered in ${plural(run.ticks, 'tick', 'ticks')}.`
    : `All ${SEGMENTS} segments were delivered in ${plural(run.ticks, 'tick', 'ticks')}: ${run.goodput.toFixed(2)} a tick.`;
  const setup = `Window ${run.window}, ${Math.round(run.loss * 100)}% loss, ${mode}.`;
  const cost =
    run.again === 0
      ? 'Nothing had to be sent twice.'
      : `${plural(run.again, 'segment was', 'segments were')} sent again after ${plural(run.timeouts, 'timeout', 'timeouts')}.`;
  const hand = run.cut > 0 ? ` You took ${plural(run.cut, 'packet', 'packets')} off the wire yourself.` : '';
  return `${head} ${setup} ${cost}${hand}`;
}

// One line for the latest tick.
export function narrate(state) {
  if (state.status === 'ready') return 'Ready. Nothing has been sent yet.';
  const parts = [];
  for (const event of state.events) {
    const n = event.seq + 1;
    if (event.type === 'timeout') parts.push(`segment ${n} timed out`);
    else if (event.type === 'resent') parts.push(`segment ${n} sent again (try ${event.tries})`);
    else if (event.type === 'sent') parts.push(`segment ${n} sent`);
    else if (event.type === 'lost') parts.push(event.kind === 'data' ? `segment ${n} lost on the way` : 'an acknowledgement lost on the way');
    else if (event.type === 'discarded') parts.push(`segment ${n} arrived out of order and was thrown away`);
    else if (event.type === 'cut') parts.push(event.kind === 'data' ? `you dropped segment ${n}` : 'you dropped an acknowledgement');
  }
  if (state.status === 'done') parts.push('transfer complete');
  if (state.status === 'failed') parts.push('transfer abandoned');
  if (!parts.length) parts.push('waiting on the wire');
  const text = parts.join(', ');
  return `Tick ${state.tick}: ${text}.`;
}
