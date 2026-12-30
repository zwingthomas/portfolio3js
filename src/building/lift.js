// The lift: a small state machine that owns the doors, the camera and travel.
//
// It keeps four continuous values and animates them one step at a time:
//
//   door   0 closed .. 1 open
//   cam    1 standing back in the cab .. 0 standing in the room
//   lever  the selector position in notches. It is unbounded: the wheel has one
//          notch per floor all the way round, so floor = lever mod floorCount.
//   car    where the car is in the shaft, in floors (2.5 is between 2 and 3)
//
// A visitor's request is only ever a goal ("be inside floor 4", "be in the cab
// with the doors open"). After each step the lift looks at the latest goal and
// takes the next step towards it, so changing your mind mid-ride never needs
// special handling: the doors finish what they were doing and the plan changes.
//
// Discrete state (phase, floor) is published for React; the continuous values
// are pushed to frame listeners so they can be written straight to the DOM.
//
// One move is not a tween: `pull`. A visitor who keeps scrolling past the end
// of a floor drags the camera back towards the cab by hand (phase `pull`), and
// `pullEnd` hands the move to the lift to finish, forwards or back, at the
// speed the hand was moving. Finished forwards it becomes a `pullback`, like
// any other step into the cab. Finished back into the room it stays a `pull`
// until the visitor is standing there again: to the room they never left.

// A ride between neighbouring floors, door to door, is a little under three
// seconds; the longest is a little under four. A click or tap finishes a ride
// at once (see `hurry`).
const DURATION = {
  open: 560,
  advance: 680,
  pullback: 560,
  close: 460,
  travelBase: 520,
  travelPerFloor: 200,
  travelMax: 1700,
  // The lever's one turn of the wheel when the cab is first seen (`greet`).
  greet: 1350,
};

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeDoor = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
// A wheel let go: quick away, a long glide in, and no bounce at the end.
const easeSpin = (t) => 1 - Math.pow(1 - t, 4);

export function createLift({ floorCount, initialFloor, initialInside, preload, reducedMotion }) {
  const wrap = (value) => ((value % floorCount) + floorCount) % floorCount;

  const state = {
    phase: initialInside ? 'floor' : 'parked',
    // The floor whose room is behind the doors.
    floor: initialFloor,
    door: initialInside ? 1 : 0,
    cam: initialInside ? 0 : 1,
    lever: initialFloor,
    car: initialFloor,
    // Travel direction while moving: 1 up, -1 down, 0 at rest.
    heading: 0,
  };
  let goal = { floor: initialFloor, inside: initialInside, open: initialInside };
  // True while a hand is on the lever: the doors stay shut and nothing commits.
  let holding = false;
  let busy = false;
  let fast = false;
  // Camera speed (per millisecond) of a hand-led pull, carried into the tween
  // that finishes it so the move does not stall where the hand lets go.
  let carry = 0;
  // The lever has been wound back for its turn of the wheel (see `greet`).
  let greeting = false;
  let still = Boolean(reducedMotion && reducedMotion());
  let snapshot = publish();
  const listeners = new Set();
  const frameListeners = new Set();

  function publish() {
    return {
      phase: state.phase,
      floor: state.floor,
      heading: state.heading,
      goal: goal.floor,
      inside: goal.inside,
    };
  }

  function emit() {
    snapshot = publish();
    listeners.forEach((listener) => listener());
  }

  function frame() {
    frameListeners.forEach((listener) => listener(state));
  }

  function setPhase(phase) {
    if (state.phase === phase) return;
    state.phase = phase;
    emit();
  }

  // The lever position for a floor, taking the short way round the wheel.
  function leverFor(floor) {
    let delta = wrap(floor - state.lever);
    if (delta > floorCount / 2) delta -= floorCount;
    return state.lever + delta;
  }

  // `dropped`, if given, is asked on every frame whether to leave the move
  // where it stands: the value keeps whatever it had reached.
  function tween(key, to, duration, ease = easeInOut, dropped = null) {
    return new Promise((resolve) => {
      const from = state[key];
      if (from === to) {
        resolve();
        return;
      }
      const finish = () => {
        state[key] = to;
        frame();
        resolve();
      };
      if (still || fast || duration <= 0 || typeof requestAnimationFrame !== 'function') {
        finish();
        return;
      }
      let start;
      const step = (now) => {
        if (dropped && dropped()) {
          resolve();
          return;
        }
        if (start === undefined) start = now;
        const t = fast || still ? 1 : Math.min(1, (now - start) / duration);
        if (t >= 1) {
          finish();
          return;
        }
        state[key] = from + (to - from) * ease(t);
        frame();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  const wait = (ms) =>
    new Promise((resolve) => {
      if (still || fast || ms <= 0) resolve();
      else setTimeout(resolve, ms);
    });

  const ready = (floor) => Promise.resolve(preload ? preload(floor) : null).catch(() => null);
  // A floor's page is given `ms` to arrive and no longer: one that never
  // comes must not hold the lift. (The room shows that it is still loading.)
  const readyWithin = (floor, ms) =>
    new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      ready(floor).then(() => {
        clearTimeout(timer);
        resolve();
      });
    });

  // How to finish a camera move of `distance` that normally takes `base` ms.
  // easeOut starts at three times its average speed, so a move that inherits a
  // speed runs for 3 * distance / speed and simply coasts to a stop.
  function finishing(distance, base, speed) {
    if (!(speed > 0) || distance <= 0) return [base, easeInOut];
    const coast = (3 * distance) / speed;
    return [Math.max(140, Math.min(base * 1.4, coast)), easeOut];
  }

  // One step towards the goal. Returns false once there is nothing left to do.
  async function step() {
    const want = goal;
    const sameFloor = want.floor === state.floor;

    if (state.cam < 1) {
      // Standing in a room, or part-way through the doorway.
      const speed = carry;
      carry = 0;
      if (sameFloor && want.inside && !holding) {
        if (state.cam > 0) {
          // A pull that was let go short of the cab is carried back the same
          // way, but it is still the pull: the visitor never left the room, so
          // nothing is told that they did and came back. Any other walk
          // through the doorway is an `advance`.
          if (state.phase !== 'pull') setPhase('advance');
          const [duration, ease] = finishing(state.cam, DURATION.advance * state.cam, -speed);
          await tween('cam', 0, duration, ease);
        }
        setPhase('floor');
        return false;
      }
      setPhase('pullback');
      const [duration, ease] = finishing(1 - state.cam, DURATION.pullback * (1 - state.cam), speed);
      await tween('cam', 1, duration, ease);
      setPhase('open');
      return true;
    }

    if (state.door > 0) {
      // Back in the cab with the doors at least part open.
      if (sameFloor && !holding && (want.inside || want.open)) {
        if (state.door < 1) {
          setPhase('opening');
          await tween('door', 1, DURATION.open * (1 - state.door), easeDoor);
        }
        if (!want.inside) {
          setPhase('open');
          return false;
        }
        setPhase('advance');
        await tween('cam', 0, DURATION.advance);
        setPhase('floor');
        return false;
      }
      setPhase('closing');
      await tween('door', 0, DURATION.close * state.door, easeDoor);
      setPhase('parked');
      return true;
    }

    // Doors closed.
    if (holding) {
      greeting = false;
      setPhase('parked');
      return false;
    }

    if (greeting) {
      // One turn of the wheel, and the lever comes to rest where it stood. A
      // hand on the lever, or a floor chosen, takes it from wherever it has
      // got to: the turn is a flourish and never in the way.
      greeting = false;
      if (sameFloor) {
        await tween('lever', state.lever + floorCount, DURATION.greet, easeSpin, () => holding || goal.floor !== state.floor);
        return true;
      }
    }

    if (!sameFloor) {
      const to = want.floor;
      const distance = Math.abs(to - state.car);
      state.heading = to > state.car ? 1 : -1;
      // The room behind the doors is swapped the moment the cab leaves, so the
      // destination has the whole ride to load and lay itself out.
      state.floor = to;
      state.phase = 'travel';
      emit();
      const duration = Math.min(
        DURATION.travelMax,
        DURATION.travelBase + DURATION.travelPerFloor * Math.max(0, distance - 1),
      );
      const loaded = readyWithin(to, 6000);
      await Promise.all([
        tween('lever', leverFor(to), duration, easeInOut),
        tween('car', to, duration, easeInOut),
        loaded,
      ]);
      // A beat for the cab to settle before the doors move.
      await wait(110);
      state.heading = 0;
      state.phase = 'parked';
      emit();
      return true;
    }

    // Seat the lever on its notch before anything else happens here.
    const seat = leverFor(state.floor);
    if (Math.abs(seat - state.lever) > 1e-4) await tween('lever', seat, 240, easeOut);
    // A hand may have taken the lever, or the visitor asked for somewhere
    // else, while it was seating: plan again.
    if (holding || goal !== want) return true;

    if (want.inside || want.open) {
      await readyWithin(state.floor, 6000);
      if (holding || goal !== want) return true;
      setPhase('opening');
      await tween('door', 1, DURATION.open, easeDoor);
      setPhase('open');
      return true;
    }

    setPhase('parked');
    return false;
  }

  async function drain() {
    if (busy) return;
    busy = true;
    try {
      for (;;) {
        const seen = goal;
        const held = holding;
        const more = await step();
        // Stop once a step reports nothing left to do, unless the goal or the
        // grip on the lever changed while that step was running.
        if (!more && seen === goal && held === holding) break;
      }
    } finally {
      busy = false;
      fast = false;
    }
  }

  function request(next) {
    const floor = next.floor === undefined ? goal.floor : wrap(Math.round(next.floor));
    const inside = next.inside ?? goal.inside;
    const open = inside ? true : (next.open ?? goal.open);
    if (floor !== goal.floor || inside !== goal.inside || open !== goal.open) {
      goal = { floor, inside, open };
      emit();
    }
    drain();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    // Called with the live state on every animated frame, and once on subscribe.
    onFrame(listener) {
      frameListeners.add(listener);
      listener(state);
      return () => frameListeners.delete(listener);
    },
    get values() {
      return state;
    },
    get goal() {
      return goal;
    },
    get holding() {
      return holding;
    },
    // Ride to a floor and walk in.
    visit: (floor) => request({ floor, inside: true }),
    // Ride to a floor and open the doors, but stay in the cab.
    select: (floor) => request({ floor, inside: false, open: true }),
    enter: () => request({ inside: true }),
    // Step back into the cab; the doors stay open on the room you just left.
    recall: () => request({ inside: false, open: true }),
    // A hand takes the lever: close the doors and let it turn freely.
    hold() {
      if (holding) return;
      holding = true;
      drain();
    },
    // Turn the held lever (and the roller with it) without committing to a floor.
    aim(lever) {
      if (!holding || state.cam < 1 || state.phase === 'travel') return;
      state.lever = lever;
      frame();
    },
    // Let go of the lever on the nearest notch and ride there.
    release() {
      if (!holding) return;
      holding = false;
      request({ floor: wrap(Math.round(state.lever)), inside: false, open: true });
    },
    // Let go without choosing: the lever swings back to the floor the car is
    // on, by the short way round, however far it was wound.
    settle() {
      if (!holding) return;
      holding = false;
      request({ floor: state.floor, inside: false, open: true });
    },
    // The visitor is scrolling past the end of the page: put the camera where
    // their scroll says, 0 in the room to 1 in the cab. Refused (false) while
    // the lift is doing something else or the visitor is not in a room.
    pull(cam, speed = 0) {
      if (busy || !goal.inside || still) return false;
      if (state.phase !== 'floor' && state.phase !== 'pull') return false;
      const next = Math.max(0, Math.min(1, cam));
      // Back in the room by hand, nothing is left to carry into a later move.
      carry = next > 0 ? speed : 0;
      if (next === state.cam && (next > 0) === (state.phase === 'pull')) return true;
      state.cam = next;
      state.phase = next > 0 ? 'pull' : 'floor';
      if (snapshot.phase !== state.phase) emit();
      frame();
      return true;
    },
    // They let go: step back into the cab (`commit`) or return to the room.
    pullEnd(commit) {
      if (state.phase !== 'pull') return;
      if (commit) request({ inside: false, open: true });
      else drain();
    },
    // The cab has just been seen for the first time: give the lever one turn
    // of the wheel. It is wound back a whole turn, which leaves it pointing
    // where it points, and let go; the roller under it reads through every
    // floor on the way round. Only from rest in the cab with the doors shut,
    // and never when motion is off. Says whether it will.
    greet() {
      if (still || busy || holding || greeting) return false;
      if (state.phase !== 'parked' || state.cam < 1 || state.door > 0) return false;
      if (typeof requestAnimationFrame !== 'function') return false;
      state.lever -= floorCount;
      greeting = true;
      drain();
      return true;
    },
    // Finish whatever is moving on the next frame.
    hurry() {
      if (busy) fast = true;
    },
    setStill(value) {
      still = Boolean(value);
    },
    refresh: frame,
  };
}
