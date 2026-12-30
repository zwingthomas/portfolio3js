// One cycle of the Runs stepper as a single pen line, for the cue in the
// card's header that leads to it.
//
// The stepper lays a cycle out in two lanes, the supervisor's and the agent's,
// one row to a step. Turned on its side and drawn small, that is a line that
// starts in the supervisor's lane, drops to the agent's for the work, and
// comes back up for the gate. The line then runs on a little way, as the
// loop's own drawing runs out along the cycle log.
//
// Pure: the steps come from loop.js, so the cue cannot draw a cycle the
// stepper would not play.
import { createRun, stepsFor } from './loop.js';

const LANES = { supervisor: 9, agent: 25 }; // where each lane is, down the drawing
const FIRST = 8; // where the first step is, across it
const STRIDE = 19; // from one step to the next
const TAIL = 17; // how far the line runs on past the last step
const MARGIN = 6; // room kept past the end of the line for the mark that rests there

// `steps` is a cycle as loop.js gives it: [{ id, lane }, …].
export function trace(steps) {
  let length = 0;
  const stations = steps.map((step, index) => {
    const x = FIRST + index * STRIDE;
    const y = LANES[step.lane];
    if (index > 0) {
      const before = steps[index - 1];
      length += Math.hypot(STRIDE, y - LANES[before.lane]);
    }
    return { id: step.id, lane: step.lane, x, y, reached: length };
  });
  const last = stations[stations.length - 1];
  const total = length + TAIL;
  const end = { x: last.x + TAIL, y: last.y };
  return {
    width: end.x + MARGIN,
    height: LANES.agent + LANES.supervisor,
    path: `${stations.map((station, index) => `${index ? 'L' : 'M'}${station.x} ${station.y}`).join(' ')} L${end.x} ${end.y}`,
    end,
    // `at` is how much of the line the pen has drawn when it reaches a step, 0 to 1.
    stations: stations.map(({ reached, ...station }) => ({ ...station, at: reached / total })),
  };
}

// A cycle nobody has broken: the one the stepper plays when it is left alone.
export const CYCLE = trace(stepsFor(createRun()));
