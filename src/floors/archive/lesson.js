// The procedure written beside the sliding-window cell: four things to try,
// in the order a first look at it wants, and what to notice after each.
//
// It teaches one idea: over a link that loses things, nothing counts as
// delivered until the other side says so, and whatever is not answered for is
// sent again. The simulation is the cell's own (window.js); this file only
// reads its state and says which of the four have been done, so the same
// press on the cell's own controls ticks a step off as well as the card's.
//
// Everything here is a pure function of what it is given.

// The window the cell opens with. A wider one than this is step four.
export const BASE_WINDOW = 4;

// `ask` is what to do, `see` what to notice once it is done. A segment and an
// acknowledgement are each said once in plain words, where they first appear.
export const STEPS = [
  {
    id: 'run',
    name: 'Run it',
    ask: 'Start the transfer: sixteen pieces of a file, called segments, to get across.',
    see: 'Squares are segments going down. Round ones are the receiver’s receipts, called acknowledgements: each says how many it has in order.',
  },
  {
    id: 'drop',
    name: 'Lose one',
    ask: 'Take a square off the wire while it is on its way.',
    see: 'The receiver stops counting at the gap. After a timeout the sender sends that segment, and the ones after it, again: the hollow squares.',
  },
  {
    id: 'repair',
    name: 'Change the repair',
    ask: 'Switch to selective repeat on a link that loses nothing by itself, then lose one yourself.',
    see: 'Now the receiver keeps what arrives after the gap, hatched until the gap is filled, and only the missing segment goes again.',
  },
  {
    id: 'widen',
    name: 'Widen the window',
    ask: 'Let more segments be on their way at once.',
    see: 'The frame on the sender’s row is the window: how many segments may be unanswered at once. With nothing lost, a wider one needs fewer ticks.',
  },
];

export const NONE = { run: false, drop: false, repair: false, widen: false };

const lostByHand = (sim) => sim.events.some((event) => event.type === 'cut' && event.kind === 'data');

// Which steps are done, given the ones done already, the cell as it stands,
// and whether the visitor has set a transfer going. A step once done stays
// done. Steps can be done in any order: a segment taken off the wire under
// selective repeat is both a loss and a change of repair.
export function observe(done, sim, started = false) {
  const lost = lostByHand(sim);
  const next = {
    run: done.run || started,
    drop: done.drop || lost,
    repair: done.repair || (lost && sim.mode === 'sr'),
    widen: done.widen || sim.window > BASE_WINDOW,
  };
  return STEPS.every((step) => next[step.id] === done[step.id]) ? done : next;
}

// The step to do next: the first one not yet done, or null when all are.
export function current(done) {
  const step = STEPS.find((entry) => !done[entry.id]);
  return step ? step.id : null;
}

export const tally = (done) => STEPS.filter((step) => done[step.id]).length;

// The step whose note is on show: the one done most recently. `last` is the
// id the card was showing; a step that has just been ticked takes its place.
export function latest(before, after, last = null) {
  const fresh = STEPS.filter((step) => after[step.id] && !before[step.id]);
  return fresh.length ? fresh[fresh.length - 1].id : last;
}

const over = (sim) => sim.status === 'done' || sim.status === 'failed';
const onTheWire = (sim) => sim.flights.some((flight) => flight.kind === 'data');

// What the card's one button does for the step in hand, read off the cell as
// it stands: { act, label }. The acts are the cell's own:
//   run    set a transfer going (a new one if the last has ended)
//   drop   take the leading segment off the wire
//   mode   switch to selective repeat on a link that loses nothing by itself
//          (so the one loss on show is the visitor's) and set a transfer going
//   widen  one more segment in the window
// A segment can only be lost while one is on the wire, so where a transfer is
// neither under way (`playing`) nor paused with a segment in flight, the
// button sets one going first. While one is under way the button stays what
// it is through the ticks when every segment sent has landed and the next has
// not left: the cell takes the next one to leave (see `wanted`).
export function nextAct(done, sim, playing = false) {
  const step = current(done);
  if (step === null) return null;
  if (step === 'run') return { act: 'run', label: over(sim) ? 'Run it again' : 'Run' };
  const losable = onTheWire(sim) || (playing && !over(sim));
  if (step === 'drop') {
    return losable ? { act: 'drop', label: 'Drop a segment' } : { act: 'run', label: 'Run, then drop one' };
  }
  if (step === 'repair') {
    if (sim.mode !== 'sr') return { act: 'mode', label: 'Use selective repeat' };
    return losable ? { act: 'drop', label: 'Drop a segment' } : { act: 'run', label: 'Run, then drop one' };
  }
  return { act: 'widen', label: 'Window + 1' };
}

// Asked to lose a segment at a tick when none is on the wire, the cell
// remembers, and takes the next one to leave. True when there is one to take.
export const wanted = (asked, sim) => asked && onTheWire(sim);
