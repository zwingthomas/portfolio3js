// The hoist drawing's measurements, in floors. The live drawing (scene.js) and
// the plain plan that stands in for it (Hoist.jsx) are both built from these,
// so the one lies exactly over the other.
import { FLOOR_COUNT } from '../../building/floors.js';

export const STOPS = FLOOR_COUNT;
export const TOP = STOPS - 1;
export const NOTCH = (Math.PI * 2) / STOPS;
// One floor of rope turns the wheel by one notch of the cab's lever, so a
// full turn of the wheel is one trip up the building.
export const R = STOPS / (Math.PI * 2);

export const CAR = { w: 1.3, h: 0.8, d: 1.1 };
export const WEIGHT = { w: 0.56, h: 1.04, d: 0.7 };
// Everything that marks a floor passes through the middle of a parked car.
export const MID = CAR.h / 2;
export const CAR_X = 0;
export const WEIGHT_X = 2 * R;
export const RAIL = CAR.w / 2 + 0.13;
export const WEIGHT_RAIL = WEIGHT.w / 2 + 0.08;
export const PIT = -0.85;
// The machine room floor: its underside, its top, and the wheel's axle above.
export const SLAB = TOP + CAR.h + 0.2;
export const SLAB_TOP = SLAB + 0.1;
export const AXLE = SLAB_TOP + 0.12 + R;
export const LEFT = CAR_X - RAIL;
export const RIGHT = WEIGHT_X + WEIGHT_RAIL;
export const DOOR = { half: 0.3, h: 0.62 };

// What the stage has to show whole: the middle of the hoist, its height, and
// half its width. `margin` is the air left around it.
export const FRAME = {
  x: (LEFT + RIGHT) / 2,
  y: (PIT - 0.15 + AXLE + R + 0.6) / 2,
  h: AXLE + R + 0.6 - (PIT - 0.15),
  half: (RIGHT - LEFT) / 2,
  side: 1.1,
  margin: 1.03,
};

// Half the width of a stage of this shape, measured in floors at the hoist.
// The hoist is fitted to the stage's height, unless the stage is so narrow
// that it would not fit across.
export const stageHalf = (aspect) => Math.max(FRAME.h / 2, (FRAME.half + FRAME.side) / aspect) * FRAME.margin * aspect;

// A wing needs this many CSS pixels to read as a chart and not a stub.
const WING_ROOM = 170;
// What is kept clear between the hoist and a wing's first bar, in floors.
export const WING_GAP = 0.2;

// How many wings a stage of this shape and width (in CSS pixels) has room for.
// With two, the hoist is in the middle. With one, it stands at the right and
// the car's past gets the rest: the counterweight's past is the same curve
// upside down.
export function wingsFor(aspect, width) {
  const half = stageHalf(aspect);
  const pixelsAFloor = width / (2 * half);
  return (half - FRAME.half - WING_GAP) * pixelsAFloor < WING_ROOM ? 1 : 2;
}

// With one wing: how far the hoist's right-hand rail stays from the edge.
export const EDGE = (FRAME.half + FRAME.side) * FRAME.margin - FRAME.half;

// Where the counterweight's underside is when the car's floor is at `car`.
export const weightAt = (car) => TOP - car + MID - WEIGHT.h / 2;
