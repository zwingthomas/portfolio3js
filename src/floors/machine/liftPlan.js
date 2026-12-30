// A timing-only replay of step() in src/building/lift.js: the same branches in
// the same order, with the tweens replaced by their durations. The numbers are
// copied from DURATION in that file; if they change there, change them here.

export const DURATION = {
  open: 560,
  advance: 680,
  pullback: 560,
  close: 460,
  travelBase: 520,
  travelPerFloor: 200,
  travelMax: 1700,
  // The beat the cab takes to settle before the doors move.
  settle: 110,
};

// The curves those tweens follow, copied from the same file: the car and the
// camera ease in and out on a cubic, the door leaves on a quadratic.
export const EASE = {
  travel: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  camera: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  door: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
};

// Where the visitor can be standing when a request arrives.
export const POSITIONS = [
  { id: 'room', label: 'standing in the room', phase: 'floor' },
  { id: 'open', label: 'in the cab, doors open', phase: 'open' },
  { id: 'parked', label: 'in the cab, doors shut', phase: 'parked' },
];

// The two things a visitor can ask for, and the lift method that asks.
export const REQUESTS = [
  { id: 'visit', label: 'walk in', call: 'visit' },
  { id: 'select', label: 'look in from the cab', call: 'select' },
];

// The phases in which something moves, in a fixed order so that each keeps its
// colour whichever of them a ride happens to use.
export const MOVING_PHASES = ['pullback', 'closing', 'travel', 'opening', 'advance'];

export const PHASE_NOTES = {
  pullback: 'The camera steps back through the doorway into the cab.',
  closing: 'The door leaves slide shut.',
  travel: 'The car moves; the lever and the roller turn with it, and the next floor loads.',
  opening: 'The leaves slide open on the room.',
  advance: 'The cab scales up through the doorway until the room fills the screen.',
};

// One more phase is not part of any ride: the visitor is scrolling past the end
// of a floor, and the camera follows their scroll back toward the cab.
export const SCROLL_PHASE = 'pull';

export const REST_NOTES = {
  floor: 'Standing in the room. The cab is hidden.',
  open: 'In the cab with the doors open. The room is live behind them.',
  parked: 'In the cab with the doors closed.',
};

function travelTime(distance) {
  const ride = Math.min(
    DURATION.travelMax,
    DURATION.travelBase + DURATION.travelPerFloor * Math.max(0, distance - 1),
  );
  return ride + DURATION.settle;
}

// planRide({ fromFloor, position, toFloor, request })
//   -> { steps: [{ phase, ms, distance?, heading? }], rest, total }
export function planRide({ fromFloor, position, toFloor, request }) {
  const inside = request === 'visit';
  const steps = [];
  let cam = position === 'room' ? 0 : 1;
  let door = position === 'parked' ? 0 : 1;
  let floor = fromFloor;
  let rest = POSITIONS.find((entry) => entry.id === position).phase;

  for (let guard = 0; guard < 12; guard += 1) {
    const same = floor === toFloor;

    if (cam < 1) {
      // Standing in a room.
      if (same && inside) {
        rest = 'floor';
        break;
      }
      steps.push({ phase: 'pullback', ms: DURATION.pullback });
      cam = 1;
      continue;
    }

    if (door > 0) {
      // In the cab with the doors open.
      if (same) {
        if (inside) {
          steps.push({ phase: 'advance', ms: DURATION.advance });
          cam = 0;
          rest = 'floor';
        } else {
          rest = 'open';
        }
        break;
      }
      steps.push({ phase: 'closing', ms: DURATION.close });
      door = 0;
      continue;
    }

    // Doors closed.
    if (!same) {
      const distance = Math.abs(toFloor - floor);
      steps.push({
        phase: 'travel',
        ms: travelTime(distance),
        distance,
        heading: toFloor > floor ? 'up' : 'down',
      });
      floor = toFloor;
      continue;
    }
    steps.push({ phase: 'opening', ms: DURATION.open });
    door = 1;
  }

  return { steps, rest, total: steps.reduce((sum, step) => sum + step.ms, 0) };
}
