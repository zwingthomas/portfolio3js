// What the hoist drawing plays.
//
// Left alone, it is a tour of the building that repeats. Every leg is planned
// by planRide(), the same branches the real lift takes, so the phases and
// their lengths are the real ones; only the pauses between legs are chosen
// here. A visitor can also call the model to a stop: createTimeline() lays that
// ride over the tour and hands the tour back when it is over.
import { FLOOR_COUNT, LOBBY_INDEX } from '../../building/floors.js';
import { DURATION, EASE, planRide } from './liftPlan.js';

// The tour's stops, worked out from however many floors the building has: it
// leaves the lobby, calls at every other floor once, and comes home. The order
// mixes one-floor hops with rides the length of the building, and every third
// stop is looked at from the cab instead of walked into.
function tourStops() {
  const left = new Set(Array.from({ length: FLOOR_COUNT }, (_, index) => index));
  left.delete(LOBBY_INDEX);
  const middle = (FLOOR_COUNT - 1) / 2;
  const stops = [];
  let at = LOBBY_INDEX;
  for (let turn = 0; left.size > 0; turn += 1) {
    const candidates = [...left];
    const rule = turn % 3;
    // Nearest floor, then the farthest, then whichever is nearest the middle.
    const score = (floor) => (rule === 0 ? Math.abs(floor - at) : rule === 1 ? -Math.abs(floor - at) : Math.abs(floor - middle));
    const pick = candidates.reduce((best, floor) => (score(floor) < score(best) || (score(floor) === score(best) && floor > best) ? floor : best));
    stops.push([pick, turn % 3 === 2 ? 'select' : 'visit']);
    left.delete(pick);
    at = pick;
  }
  // Home: walk into the lobby, then step back into the cab with the doors
  // open, which is where the tour began.
  stops.push([LOBBY_INDEX, 'visit'], [LOBBY_INDEX, 'select']);
  return stops;
}

const START = { floor: LOBBY_INDEX, position: 'open' };

// How long the visitor stays put after each leg, by where it left them.
const PAUSE = { floor: 2100, open: 1400, parked: 1200 };
// How long the model waits where a visitor sent it before it tours again.
const HOLD = 6500;

const POSITION_AFTER = { floor: 'room', open: 'open', parked: 'parked' };

// Turns one planned ride into segments: what the car, the doors and the
// visitor each do, and for how long. `clock` is when the first one starts.
function lay(plan, { floor, door, cam, toFloor, clock }) {
  const segments = [];
  const push = (segment) => {
    segments.push({ ...segment, start: clock });
    clock += segment.ms;
  };
  for (const step of plan.steps) {
    const base = { phase: step.phase, ms: step.ms, goal: toFloor, moving: true };
    if (step.phase === 'pullback') {
      push({ ...base, car: [floor, floor], door: [door, door], cam: [cam, 1] });
      cam = 1;
    } else if (step.phase === 'advance') {
      push({ ...base, car: [floor, floor], door: [door, door], cam: [cam, 0] });
      cam = 0;
    } else if (step.phase === 'closing') {
      push({ ...base, car: [floor, floor], door: [door, 0], cam: [cam, cam] });
      door = 0;
    } else if (step.phase === 'opening') {
      push({ ...base, car: [floor, floor], door: [door, 1], cam: [cam, cam] });
      door = 1;
    } else {
      // travel: the car moves, then takes its beat to settle.
      push({
        ...base,
        car: [floor, toFloor],
        door: [door, door],
        cam: [cam, cam],
        ride: step.ms - DURATION.settle,
        distance: step.distance,
        heading: step.heading,
        from: floor,
      });
      floor = toFloor;
    }
  }
  return { segments, floor, door, cam, clock };
}

const rest = (phase, ms, state, start) => ({
  phase,
  ms,
  goal: state.floor,
  moving: false,
  car: [state.floor, state.floor],
  door: [state.door, state.door],
  cam: [state.cam, state.cam],
  start,
});

export function buildTour() {
  const segments = [];
  let state = { floor: START.floor, door: START.position === 'parked' ? 0 : 1, cam: START.position === 'room' ? 0 : 1, clock: 0 };
  let position = START.position;
  for (const [toFloor, request] of tourStops()) {
    const plan = planRide({ fromFloor: state.floor, position, toFloor, request });
    state = lay(plan, { ...state, toFloor });
    segments.push(...state.segments, rest(plan.rest, PAUSE[plan.rest], state, state.clock));
    state.clock += PAUSE[plan.rest];
    position = POSITION_AFTER[plan.rest];
  }
  return { segments, total: state.clock };
}

const mix = (pair, t) => pair[0] + (pair[1] - pair[0]) * t;

// Where the car, the doors and the visitor are, `elapsed` ms into a segment.
function within(segment, elapsed) {
  const t = Math.min(1, Math.max(0, elapsed / segment.ms));
  let car = segment.car[0];
  let door = segment.door[0];
  let cam = segment.cam[0];
  if (segment.phase === 'travel') {
    car = mix(segment.car, EASE.travel(Math.min(1, Math.max(0, elapsed / segment.ride))));
  } else if (segment.phase === 'closing' || segment.phase === 'opening') {
    door = mix(segment.door, EASE.door(t));
  } else if (segment.phase === 'advance' || segment.phase === 'pullback') {
    cam = mix(segment.cam, EASE.camera(t));
  }
  return { segment, elapsed, car, door, cam };
}

// The state of the machine `ms` into the tour (it wraps).
export function sampleTour(tour, ms) {
  const at = ((ms % tour.total) + tour.total) % tour.total;
  let low = 0;
  let high = tour.segments.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (tour.segments[middle].start <= at) low = middle;
    else high = middle - 1;
  }
  return within(tour.segments[low], at - tour.segments[low].start);
}

// The same answers from a table, for a figure that asks hundreds of times a
// frame. `step` is the table's grain in milliseconds.
export function tabulate(tour, step = 8) {
  const count = Math.ceil(tour.total / step) + 1;
  const car = new Float32Array(count);
  const door = new Float32Array(count);
  const cam = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const at = sampleTour(tour, Math.min(i * step, tour.total - 0.001));
    car[i] = at.car;
    door[i] = at.door;
    cam[i] = at.cam;
  }
  const read = (table) => (ms) => {
    const at = (((ms % tour.total) + tour.total) % tour.total) / step;
    const low = Math.floor(at);
    const high = Math.min(count - 1, low + 1);
    return table[low] + (table[high] - table[low]) * (at - low);
  };
  return { car: read(car), door: read(door), cam: read(cam) };
}

// The tour's own pause at a floor: the visitor in the room if the tour walks
// in there, in the cab with the doors open if it only looks.
const pauseAt = (tour, floor) =>
  tour.segments.find((segment) => !segment.moving && segment.car[0] === floor && segment.phase === 'floor') ||
  tour.segments.find((segment) => !segment.moving && segment.car[0] === floor);

// A moment worth holding still on: the middle of the tour's pause at a floor.
// With no floor given, it is the pause nearest the middle of the building in
// which the visitor is out in the room.
export function stillMoment(tour, floor) {
  const middle = (FLOOR_COUNT - 1) / 2;
  const pause =
    floor === undefined
      ? tour.segments
          .filter((segment) => segment.phase === 'floor')
          .reduce((best, segment) => (!best || Math.abs(segment.car[0] - middle) < Math.abs(best.car[0] - middle) ? segment : best), null)
      : pauseAt(tour, floor);
  return pause ? pause.start + pause.ms / 2 : 0;
}

// The tour, with whatever a visitor asks of the model laid over it.
//
//   sample(ms)              the machine at that moment: { segment, car, door, cam }
//   car(ms) door(ms) cam(ms) the same, one value at a time, for moments already past
//   call(ms, floor)         send the model to a floor, starting at that moment
//
// A call is answered the way the real lift answers one: the step in hand is
// finished, then the ride is planned from wherever that leaves the car. The
// model waits where it was sent, then takes up the tour from that floor.
//
// `past` is how far back, in milliseconds, a moment may still be asked about.
// Rides that ended before that are let go of, however many calls came since.
export function createTimeline({ tour = buildTour(), past = 30000 } = {}) {
  const table = tabulate(tour);
  // Oldest first. { start, shift } plays the tour at (ms - shift);
  // { start, segments } plays a ride that was asked for.
  let eras = [{ start: -Infinity, shift: 0 }];

  const eraAt = (ms) => {
    for (let i = eras.length - 1; i > 0; i -= 1) if (ms >= eras[i].start) return eras[i];
    return eras[0];
  };

  const sampleList = (segments, ms) => {
    let at = segments.length - 1;
    while (at > 0 && segments[at].start > ms) at -= 1;
    return within(segments[at], ms - segments[at].start);
  };

  const sample = (ms) => {
    const era = eraAt(ms);
    return era.segments ? sampleList(era.segments, ms) : sampleTour(tour, ms - era.shift);
  };

  const read = (key) => (ms) => {
    const era = eraAt(ms);
    return era.segments ? sampleList(era.segments, ms)[key] : table[key](ms - era.shift);
  };

  function call(ms, toFloor) {
    if (!(toFloor >= 0 && toFloor < FLOOR_COUNT)) return;
    const now = sample(ms);
    // A step that is moving something is finished first. A pause is cut short.
    const cut = now.segment.moving ? ms + (now.segment.ms - now.elapsed) : ms;
    const state = { floor: now.segment.car[1], door: now.segment.door[1], cam: now.segment.cam[1] };
    const position = state.cam < 1 ? 'room' : state.door > 0 ? 'open' : 'parked';
    // Arrive the way the tour itself arrives there, so the tour can carry on
    // from this floor afterwards without a jump.
    const home = pauseAt(tour, toFloor);
    const request = home && home.phase === 'open' ? 'select' : 'visit';
    const plan = planRide({ fromFloor: state.floor, position, toFloor, request });
    const laid = lay(plan, { ...state, toFloor, clock: cut });
    const segments = [...laid.segments, rest(plan.rest, HOLD, laid, laid.clock)];
    const rejoin = laid.clock + HOLD;

    // Whatever was planned for after this moment is dropped.
    const current = eraAt(ms);
    eras = eras.filter((era) => era.start <= ms);
    if (current.segments) {
      const kept = current.segments.filter((segment) => segment.start <= ms);
      eras[eras.length - 1] = { start: current.start, segments: kept };
    }
    eras.push({ start: cut, segments });
    if (home) eras.push({ start: rejoin, shift: rejoin - (home.start + home.ms) });
    // An era is needed only while a moment inside it can still be asked
    // about: once the era after it began longer ago than that, it goes. They
    // are let go of by age and not by number, or a run of quick calls would
    // rewrite a past that is still on show. The first era, the tour as it
    // would have run untouched, always stays.
    while (eras.length > 2 && eras[2].start < ms - past) eras.splice(1, 1);
  }

  return { tour, sample, call, car: read('car'), door: read('door'), cam: read('cam') };
}
