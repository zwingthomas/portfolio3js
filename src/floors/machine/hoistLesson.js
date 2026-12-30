// Three things to try on the model of the hoist, and what to notice about
// each: the floor's short lesson in how the lift behaves.
//
// Whether a visitor has tried one is worked out from two things the hoist is
// already told: which key was pressed, and each step the drawing reports as it
// plays (see `describe` in scene.js). Nothing here moves the model or reads
// the clock. It is plain data in and plain data out, so the same presses and
// the same steps always tick the same things.

// What to try, and what to notice. Every sentence is one the floor can stand
// behind: the wheel is sized so that a floor of rope is one notch of the cab's
// lever (hoistGeometry.js), a call is answered by finishing the step in hand
// first (hoistPlan.js), and the model waits where it was sent before it takes
// up its tour again (HOLD, in the same file).
export const TRIES = [
  {
    id: 'send',
    say: 'Send it to a stop, such as R at the top.',
    notice: 'The wheel turns one notch for every floor, the same as the lever in the cab, and the counterweight goes the other way.',
  },
  {
    id: 'change',
    say: 'While it is on its way, send it somewhere else.',
    notice: 'It finishes the step it is on, then turns around. A request only ever sets a goal.',
  },
  {
    id: 'leave',
    say: 'Now leave it alone.',
    notice: 'It waits where you sent it, then takes up its tour of every stop again.',
  },
];

// With motion turned down the model does not ride: a call is drawn already
// arrived. There is then one thing to try, and something else to notice.
export const STILL_TRIES = [
  {
    id: 'send',
    say: 'Send it to a stop, such as R at the top.',
    notice: 'With motion reduced the ride is not played. The model is drawn already there: the wheel turned one notch for every floor, and the counterweight at the other end of its rope.',
  },
];

export const triesFor = (reduced) => (reduced ? STILL_TRIES : TRIES);

const NOTHING = Object.freeze({ send: false, change: false, leave: false });

// `call` is the stop the model was last sent to and has not yet moved on
// from: { key, interrupts, arrived }. `tried` is what has been ticked.
export const START = Object.freeze({ call: null, tried: NOTHING });

// A key was pressed: the model is sent to the stop with this key. It counts
// as a change of mind when the model was still on its way somewhere else.
export function called(state, key) {
  const before = state.call;
  const interrupts = Boolean(before && !before.arrived && before.key !== key);
  // The same key again, on the way there or once there, changes nothing.
  if (before && before.key === key) return state;
  return { call: { key, interrupts, arrived: false }, tried: state.tried };
}

const tick = (tried, id) => (tried[id] ? tried : { ...tried, [id]: true });

// The drawing reports a step: { phase, moving, floor } where `floor` is the
// key of the stop that step ends at.
export function stepped(state, step) {
  const { call } = state;
  if (!call || !step) return state;
  if (!call.arrived) {
    // Not there yet: still moving, or resting somewhere else on the way.
    if (step.moving || step.floor !== call.key) return state;
    let tried = tick(state.tried, 'send');
    if (call.interrupts) tried = tick(tried, 'change');
    return { call: { ...call, arrived: true }, tried };
  }
  // It was where it was sent, and it has set off again by itself: the tour.
  if (step.phase === 'travel') return { call: null, tried: tick(state.tried, 'leave') };
  return state;
}

export const count = (tried, tries) => tries.filter((entry) => tried[entry.id]).length;
