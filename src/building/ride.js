// What a ride feels like from inside the cab.
//
// The lift says where the car is; this says how the cab sits round the visitor
// while it gets there, as a few pixels of movement of the whole view:
//
//   setting off   the cab leaves a little before the visitor does. Going up it
//                 lifts and comes back; going down it drops and comes back.
//   on the way    it carries a trace of that lean, and the faint tremor of
//                 something on rails.
//   each floor    a tick as it goes by, in time with the lamps over the door.
//   landing       it runs on a touch past level, comes back, and is still.
//   the doors     a small knock when they meet.
//
// Nothing here takes time from a ride or adds any: the lift moves exactly as
// it did, and this is laid over it. Everything is a pure function of the
// moments it was told about and the moment it is asked for, so a ride can be
// drawn, and tested, at any instant.

const TAU = Math.PI * 2;

// How far the cab leans setting off, as a share of its height, and the limits
// on that in pixels: enough to feel on a phone, not a lurch on a tall screen.
const REACH = 0.0058;
const LEAST = 3;
const MOST = 7;
// What is left of the lean while the car is under way, as a share of it.
const CRUISE = 0.2;
// The tremor, in pixels.
const TREMOR = 0.42;
// How long after the car has stopped, or a knock has landed, before the cab is
// taken to be at rest again, in milliseconds.
const SETTLE = 620;
const KNOCK = 240;

export const reachFor = (height) => Math.max(LEAST, Math.min(MOST, height * REACH));

// Rises from nothing to 1 at `peak` milliseconds and dies away after it.
const swell = (t, peak) => (t <= 0 ? 0 : (t / peak) * Math.exp(1 - t / peak));
const eased = (t, span) => (t <= 0 ? 0 : 1 - Math.exp(-t / span));
// How far the cab leans `going` milliseconds into a ride, as a share of its
// reach: a swell as it sets off, and what is left of it on the way.
const lean = (going) => CRUISE * eased(going, 180) + (1 - CRUISE) * swell(going, 150);
// The tremor of something on rails, up and down and a little side to side.
const tremorY = (going) =>
  TREMOR * eased(going, 220) * (0.6 * Math.sin((TAU * going) / 108) + 0.4 * Math.sin((TAU * going) / 67 + 1.3));
const tremorX = (going) => TREMOR * 0.55 * eased(going, 220) * Math.sin((TAU * going) / 161 + 0.5);

export function createRide() {
  let reach = 5;
  // The ride in hand: when it set off, which way (1 up, -1 down), and when it
  // landed (Infinity while it is still going).
  let set = -Infinity;
  let way = 0;
  let landed = -Infinity;
  // The last floor to go by, and the last knock of the doors.
  let passed = -Infinity;
  let knocked = -Infinity;
  let knock = 0;

  return {
    // The cab's height, in CSS pixels: how far it leans depends on it.
    size(height) {
      reach = reachFor(height);
    },
    depart(now, heading) {
      set = now;
      way = heading >= 0 ? 1 : -1;
      landed = Infinity;
      passed = -Infinity;
    },
    pass(now) {
      if (landed === Infinity) passed = now;
    },
    arrive(now) {
      if (landed === Infinity) landed = now;
    },
    // The doors have met (or anything else the cab should answer once).
    knock(now, strength = 1) {
      knocked = now;
      knock = strength;
    },
    // Forget everything: the cab is at rest.
    rest() {
      set = -Infinity;
      landed = -Infinity;
      passed = -Infinity;
      knocked = -Infinity;
    },
    // Where the cab sits at `now`: x and y in CSS pixels from where it rests,
    // y downward, and whether anything is still moving.
    at(now) {
      let x = 0;
      let y = 0;
      let live = false;
      const going = now - set;
      if (going >= 0 && set > -Infinity) {
        const since = now - landed;
        if (since < 0) {
          // Under way. Going up the cab rises before the visitor does: up the
          // screen is a smaller y.
          y += tremorY(going) - way * reach * lean(going);
          x += tremorX(going);
          live = true;
        } else if (since < SETTLE) {
          // Landed. What was left of the lean lets go, the tremor dies, and
          // the cab runs on a little the other way before it is still.
          const fade = Math.exp(-since / 85);
          y += (tremorY(going) - way * reach * lean(landed - set)) * fade;
          x += tremorX(going) * fade;
          y += way * reach * 0.62 * Math.exp(-since / 150) * Math.sin((TAU * since) / 330);
          live = true;
        }
        const by = now - passed;
        if (by >= 0 && by < KNOCK && since < 0) {
          // It starts from nothing, like everything here: a tick, not a jump.
          y += way * 1.4 * Math.exp(-by / 42) * Math.sin((TAU * by) / 72);
        }
      }
      const hit = now - knocked;
      if (hit >= 0 && hit < KNOCK) {
        y += 1.25 * knock * Math.exp(-hit / 46) * Math.sin((TAU * hit) / 84);
        live = true;
      }
      return { x, y, live };
    },
  };
}
