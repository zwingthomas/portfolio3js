// Elevator Dispatch: the rules, the grader, and the baseline policies.
//
// Everything here is a pure function of its arguments. The same seed always
// gives the same passengers, the same policy always makes the same moves, and
// the grader is the same code for the visitor and for the baselines. Nothing
// in this file is company data: it is a game that makes the brief's point,
// which is that a grader should be something you can read before you start.

export const RULES = {
  floors: 6,
  tickMs: 200, // one tick of the clock
  ticks: 375, // a 75 second episode
  travel: 5, // ticks to move one floor: one second
  dwell: 5, // ticks with the doors open at a stop: one second
  capacity: 4, // passengers the car holds
  passengers: 24,
  lastArrival: 290, // nobody new turns up in the last 17 seconds
  queue: 3, // stops a dispatcher can line up ahead
};

export const seconds = (ticks) => (ticks * RULES.tickMs) / 1000;

// ---- seeded episode ---------------------------------------------------------

function hashSeed(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function generator(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The passengers of one episode: when each appears, where, and where to.
// About a third start at the ground floor, a quarter are headed there, and
// the rest travel between upper floors.
export function createEpisode(seed) {
  const label = String(seed);
  const random = generator(hashSeed(label));
  const { floors, passengers: count, lastArrival } = RULES;
  const pick = (range) => Math.floor(random() * range);
  const list = [];
  for (let index = 0; index < count; index += 1) {
    const at = Math.max(5, Math.round(((index + random() * 0.9) * lastArrival) / count));
    const kind = random();
    let from = 0;
    let to = 0;
    if (kind < 0.35) {
      to = 1 + pick(floors - 1);
    } else if (kind < 0.6) {
      from = 1 + pick(floors - 1);
    } else {
      from = pick(floors);
      to = (from + 1 + pick(floors - 1)) % floors;
    }
    list.push({ at, from, to });
  }
  list.sort((a, b) => a.at - b.at);
  return { seed: label, passengers: list.map((passenger, id) => ({ id, ...passenger })) };
}

// ---- the simulation ---------------------------------------------------------

export function start(episode) {
  return {
    tick: 0,
    pos: 0, // car position in ticks of travel: floor × RULES.travel
    target: null, // the floor the car is heading for
    dwell: 0, // ticks left with the doors open
    dir: 1, // the last direction of travel
    moved: 0, // ticks spent moving
    empty: 0, // of those, ticks spent moving with nobody aboard
    queue: [], // stops lined up by a human dispatcher
    riders: episode.passengers.map((passenger) => ({ ...passenger, board: null, done: null })),
    over: false,
  };
}

export const carFloor = (state) => state.pos / RULES.travel;
export const waiting = (state) => state.riders.filter((rider) => rider.at <= state.tick && rider.board === null);
export const aboard = (state) => state.riders.filter((rider) => rider.board !== null && rider.done === null);
export const delivered = (state) => state.riders.filter((rider) => rider.done !== null);

// A stop: everyone aboard for this floor gets off, then whoever is waiting
// here gets on, longest wait first, until the car is full.
function exchange(riders, floor, tick) {
  let load = riders.filter((rider) => rider.board !== null && rider.done === null && rider.to !== floor).length;
  return riders.map((rider) => {
    if (rider.board !== null && rider.done === null && rider.to === floor) return { ...rider, done: tick };
    if (rider.board === null && rider.at <= tick && rider.from === floor && load < RULES.capacity) {
      load += 1;
      return { ...rider, board: tick };
    }
    return rider;
  });
}

// Advances the clock by one tick. `controller` decides where the car goes
// next, and it is only asked when the car is standing with its doors closed:
// either the string 'queue' (take the next stop a person lined up) or a
// policy function (state) => floor | null.
export function step(state, controller) {
  if (state.over) return state;
  const now = state.tick;
  let { pos, target, dwell, dir, moved, empty, queue, riders } = state;

  if (dwell > 0) {
    riders = exchange(riders, pos / RULES.travel, now);
    dwell -= 1;
  } else {
    if (target === null) {
      const choice = controller === 'queue' ? (queue.length ? queue[0] : null) : controller(state);
      if (Number.isInteger(choice) && choice >= 0 && choice < RULES.floors) {
        target = choice;
        if (controller === 'queue') queue = queue.slice(1);
      }
    }
    if (target !== null) {
      const goal = target * RULES.travel;
      if (pos !== goal) {
        dir = goal > pos ? 1 : -1;
        pos += dir;
        moved += 1;
        if (!riders.some((rider) => rider.board !== null && rider.done === null)) empty += 1;
      }
      if (pos === goal) {
        riders = exchange(riders, target, now + 1);
        dwell = RULES.dwell;
        target = null;
      }
    }
  }

  const tick = now + 1;
  return { tick, pos, target, dwell, dir, moved, empty, queue, riders, over: tick >= RULES.ticks };
}

// A person lines up a stop. Lining up the same floor twice in a row is ignored.
export function enqueue(state, floor) {
  if (state.over || state.queue.length >= RULES.queue) return state;
  const last = state.queue.length ? state.queue[state.queue.length - 1] : state.target;
  if (last === floor) return state;
  return { ...state, queue: [...state.queue, floor] };
}

export function dequeue(state) {
  return state.queue.length ? { ...state, queue: state.queue.slice(0, -1) } : state;
}

// What a key means on the board: { type: 'toggle' } to start, pause or resume,
// { type: 'send', floor } to line up a stop, { type: 'drop' } to take the last
// one back. Null means the key is the page's own and must be left alone, so
// that it still scrolls.
//
// `onBoard` says the key was pressed on the board itself and not on one of its
// floor buttons, which Space and Enter already press. `running` says the clock
// is. While it is stopped, the arrow keys and Space are the page's: a visitor
// who has paused to read on down the page must not start the episode again by
// scrolling. A number still sends the car, and that starts it.
export function keyAction(state, key, { running = false, onBoard = false } = {}) {
  if (key === 'p' || key === 'P') return { type: 'toggle' };
  if (onBoard && key === 'Enter') return { type: 'toggle' };
  const playing = running && !state.over;
  if (onBoard && key === ' ') return playing ? { type: 'toggle' } : null;
  // Nothing left to dispatch: every other key is the page's.
  if (state.over) return null;
  if (/^[1-9]$/.test(key)) {
    const floor = Number(key) - 1;
    return floor < RULES.floors ? { type: 'send', floor } : null;
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    if (!playing) return null;
    const from = state.queue.length ? state.queue[state.queue.length - 1] : (state.target ?? Math.round(carFloor(state)));
    const floor = Math.max(0, Math.min(RULES.floors - 1, from + (key === 'ArrowUp' ? 1 : -1)));
    return { type: 'send', floor };
  }
  if (key === 'Backspace' || key === 'Delete') return { type: 'drop' };
  return null;
}

export function simulate(episode, policy) {
  let state = start(episode);
  while (!state.over) state = step(state, policy);
  return state;
}

// ---- baseline policies ------------------------------------------------------

const hasRoom = (state) => aboard(state).length < RULES.capacity;

// Serves whoever has been in the system longest: first the people already in
// the car, then the oldest call.
function firstCome(state) {
  const riding = aboard(state);
  if (riding.length) return riding[0].to;
  const calls = waiting(state);
  return calls.length ? calls[0].from : null;
}

// Goes to the closest floor where someone wants to get off, or get on if
// there is room. Ties go to the lower floor.
function nearestRequest(state) {
  const here = carFloor(state);
  const stops = aboard(state).map((rider) => rider.to);
  if (hasRoom(state)) stops.push(...waiting(state).map((rider) => rider.from));
  if (!stops.length) return null;
  return stops.reduce((best, floor) => {
    const distance = Math.abs(floor - here);
    const bestDistance = Math.abs(best - here);
    return distance < bestDistance || (distance === bestDistance && floor < best) ? floor : best;
  });
}

// Keeps going the way it is going, stopping wherever someone wants on or off,
// and turns around only when nothing is left ahead.
function sweep(state) {
  const here = carFloor(state);
  const stops = new Set(aboard(state).map((rider) => rider.to));
  if (hasRoom(state)) for (const rider of waiting(state)) stops.add(rider.from);
  if (!stops.size) return null;
  if (stops.has(here)) return here;
  const ahead = [...stops].filter((floor) => (state.dir > 0 ? floor > here : floor < here));
  const pool = ahead.length ? ahead : [...stops];
  return pool.reduce((best, floor) => (Math.abs(floor - here) < Math.abs(best - here) ? floor : best));
}

export const POLICIES = [
  {
    id: 'sweep',
    name: 'Sweep',
    rule: 'Keeps going the way it is going, stops wherever someone wants on or off, and turns around only when nothing is left ahead.',
    run: sweep,
  },
  {
    id: 'nearest',
    name: 'Nearest request',
    rule: 'Always goes to the closest floor where someone wants to get off, or to get on if there is room.',
    run: nearestRequest,
  },
  {
    id: 'first-come',
    name: 'First come, first served',
    rule: 'Serves whoever has been in the system longest: the people in the car first, then the oldest call.',
    run: firstCome,
  },
];

// ---- the grader -------------------------------------------------------------

// Each criterion is worth `weight` points, falling in a straight line from
// full points at `full` to nothing at `zero`.
export const CRITERIA = [
  {
    id: 'delivered',
    label: 'Passengers delivered',
    weight: 30,
    full: RULES.passengers,
    zero: 0,
    unit: '',
    fullText: `all ${RULES.passengers}`,
    zeroText: 'none',
    note: 'Counted when a passenger steps out at the floor they asked for.',
  },
  {
    id: 'wait',
    label: 'Average wait',
    weight: 30,
    full: 2,
    zero: 12,
    unit: ' s',
    fullText: '2 s or less',
    zeroText: '12 s or more',
    note: 'From appearing on a floor to boarding. Anyone never picked up waits until the end.',
  },
  {
    id: 'longest',
    label: 'Longest wait',
    weight: 20,
    full: 6,
    zero: 25,
    unit: ' s',
    fullText: '6 s or less',
    zeroText: '25 s or more',
    note: 'The one passenger who waited longest.',
  },
  {
    id: 'travel',
    label: 'Wasted travel',
    weight: 20,
    full: 20,
    zero: 55,
    unit: '%',
    fullText: '20% or less',
    zeroText: '55% or more',
    note: 'The share of the car\u2019s travel made with nobody aboard. Scaled by the share of passengers delivered, so a car that never moves earns nothing.',
  },
];

const share = (value, full, zero) => Math.max(0, Math.min(1, (value - zero) / (full - zero)));

// Measures a finished (or unfinished) episode. Nothing here is a judgment:
// it is four numbers read off the state.
export function measure(state) {
  const end = state.tick;
  const waits = state.riders
    .filter((rider) => rider.at <= end)
    .map((rider) => seconds((rider.board === null ? end : rider.board) - rider.at));
  return {
    delivered: delivered(state).length,
    wait: waits.length ? waits.reduce((sum, value) => sum + value, 0) / waits.length : 0,
    longest: waits.length ? Math.max(...waits) : 0,
    travel: state.moved > 0 ? (100 * state.empty) / state.moved : null,
    travelled: state.moved / RULES.travel,
  };
}

// Scores an episode out of 100 from the four stated criteria.
export function grade(state) {
  const facts = measure(state);
  const deliveredShare = facts.delivered / RULES.passengers;
  const parts = CRITERIA.map((criterion) => {
    let earned = 0;
    if (criterion.id === 'delivered') {
      earned = deliveredShare;
    } else if (criterion.id === 'travel') {
      earned = facts.travel === null ? 0 : share(facts.travel, criterion.full, criterion.zero) * deliveredShare;
    } else {
      earned = share(facts[criterion.id], criterion.full, criterion.zero);
    }
    return { id: criterion.id, label: criterion.label, weight: criterion.weight, points: earned * criterion.weight };
  });
  const score = Math.round(parts.reduce((sum, part) => sum + part.points, 0));
  return { score, parts, facts };
}

// The same episode, played by every baseline policy and graded by the same
// grader the visitor gets.
export function baselines(episode) {
  return POLICIES.map((policy) => {
    const result = grade(simulate(episode, policy.run));
    return { id: policy.id, name: policy.name, rule: policy.rule, ...result };
  });
}

// ---- seeds ------------------------------------------------------------------

export function dailySeed(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function randomSeed() {
  return String(10000 + Math.floor(Math.random() * 90000));
}
