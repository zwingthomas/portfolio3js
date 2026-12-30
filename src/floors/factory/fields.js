// Where the backdrop's fields lie, and what moves on them, as plain numbers.
//
// The floor's backdrop is one ground, a basin a run descends, laid down the
// page again and again: turned, tilted, mirrored, nearer and further off, each
// one overlapping the next. Nothing here draws. backdrop.js asks this file
// where field k is, which fields the page is over right now, and what each of
// a field's 24 runs is doing at a given second, and draws what it is told.
//
// Everything is a pure function of its arguments, so any moment of any scroll
// position can be drawn on its own. That is what makes the still frame for
// reduced motion a complete picture, and what lets all of this be tested
// without a graphics card.

const TAU = Math.PI * 2;
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const smooth = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

// ---------- the world the fields lie in ----------

// The stage is SPAN units wide on the plane the page scrolls against. Below
// NARROW pixels the world stops shrinking with the page: a phone looks at the
// middle of the same fields instead of at tiny ones.
export const SPAN = 10;
export const NARROW = 720;
// How far back the eye stands from that plane. Fields nearer than the plane
// pass faster than the page, fields behind it slower.
export const REACH = 22;
// How much of the page's scroll the plane itself follows. Less than one, so
// the ground is plainly behind the page and not printed on it.
export const PARALLAX = 0.6;
// From one field to the next, down the page, in world units.
export const GAP = 2.7;
// Where the first field sits: beside the headline, under the bar.
export const FIRST = -2.9;
// Never more fields than this, however long a page gets.
export const MOST = 80;

// CSS pixels to one world unit.
export const unit = (width) => Math.max(width, NARROW) / SPAN;

// A small generator: the same k is the same field on every visit.
function picker(seed) {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

// Three depths, taken in turn, so neighbours are never on one plane and slide
// over each other as the page moves.
const DEPTHS = [-1.6, -7.2, 0.9];
const DIMS = [0.9, 0.56, 1];

// Field k. `x` is in half-widths of the stage, -1 at the left edge and 1 at
// the right, so the same field keeps its side at any width; `y` and `z` are in
// world units; `radius` is the size of the ground, `elevation` how far it is
// tipped toward the eye, `spin` which way round it lies.
export function fieldAt(k) {
  const pick = picker(k + 11);
  const tier = k % 3;
  // Right, left, right: the headline is on the left, so the first is right.
  const side = k % 2 === 0 ? 1 : -1;
  const field = {
    k,
    x: side * (0.3 + 0.34 * pick()),
    y: FIRST - k * GAP + (pick() - 0.5) * 0.5,
    z: DEPTHS[tier] + (pick() - 0.5) * 1.4,
    radius: 3.1 + 1.1 * pick() + (tier === 1 ? 1.2 : 0),
    elevation: 0.46 + 0.22 * pick(),
    spin: pick() * TAU,
    mirror: pick() < 0.5,
    dim: DIMS[tier] * (0.9 + 0.1 * pick()),
    phase: pick(),
    sway: 0.05 + 0.05 * pick(),
  };
  if (k === 0) {
    // The one beside the headline is set by hand: it is what the doors open on.
    field.x = 0.5;
    field.y = FIRST;
    field.z = -1.2;
    field.radius = 3.4;
    field.elevation = 0.54;
    field.spin = 0;
    field.mirror = false;
    field.dim = 1;
  }
  return field;
}

// How much bigger or smaller a thing at depth z is drawn than one on the plane.
export const scaleAt = (z) => REACH / (REACH - z);

// Where the eye is for a page scrolled to `scrollTop`.
//
//   width, frameHeight   the size the canvas was made for, in CSS pixels
//   viewHeight           how much of it is on show (taller than the frame when
//                        the whole room is seen through the cab's doorway)
//
// `top` is the world y at the top edge of the view on the page's plane, `axis`
// the y the eye is level with, `fov` its vertical field of view for the frame
// in degrees, and `tall` what is on show, top to bottom, in world units.
export function eyeAt({ width, frameHeight, viewHeight = frameHeight, scrollTop = 0 }) {
  const px = unit(width);
  const frame = frameHeight / px;
  const top = 0 - (PARALLAX * scrollTop) / px;
  return {
    px,
    top,
    axis: top - frame / 2,
    fov: (2 * Math.atan(frame / (2 * REACH)) * 180) / Math.PI,
    frame,
    tall: viewHeight / px,
    half: width / px / 2,
  };
}

// How far below the top edge of the view the middle of a field is drawn, in
// world units on the page's plane, and how far it reaches above and below that.
export function placed(field, eye) {
  const scale = scaleAt(field.z);
  return {
    down: eye.frame / 2 - (field.y - eye.axis) * scale,
    // A ground lying down is about half as tall as it is wide; its far wall
    // rises a little above that.
    reach: field.radius * scale * 0.9,
  };
}

export function inView(field, eye, margin = 0.4) {
  const at = placed(field, eye);
  return at.down + at.reach > -margin && at.down - at.reach < eye.tall + margin;
}

// How many fields a page of this length needs, so there is ground under its
// last line as well as its first.
export function fieldsFor({ width, frameHeight, viewHeight = frameHeight, pageHeight = viewHeight }) {
  const px = unit(width);
  const travel = (PARALLAX * Math.max(0, pageHeight - Math.min(viewHeight, frameHeight))) / px;
  const deepest = travel + Math.max(viewHeight, frameHeight) / px + 1.5;
  // Fields behind the plane hang back, so a little more of them is needed.
  return clamp(Math.ceil((deepest + FIRST) / (GAP * scaleAt(DEPTHS[1]))) + 2, 2, MOST);
}

// ---------- what moves ----------

// Every field carries the same number of runs as the Run one tab's backlog.
export const RUNS = 24;
// One run, rim to seat and gone again, in seconds. Long, so that only two or
// three of a field's runs are moving at any moment: this is a backdrop.
export const PERIOD = 34;
export const MOVE = 0.9; // a move from one station to the next
export const RIPPLE = 0.85; // how long a gate answers a crossing

// The beats of a run, in seconds from its start.
const BEAT = { first: 1.2, second: 8.6, third: 16, again: 20.4, leave: 28.5, gone: 30.5 };

// A move eases at both ends.
export const glide = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// What one run is doing `seconds` into the backdrop's time.
//
// A run stands at a station: 0 the rim, 1 and 2 the first two gates (scoped,
// tests written), 3 the gate the supervisor runs, 4 its seat by the minimum.
// It is somewhere between `from` and `to`, `part` of the way (0 to 1). Most
// runs pass the last gate at the first attempt. One in five is sent back from
// it once, in amber (`tone` 1), and passes at the second.
//
//   heat     0 to 1, how brightly its head burns: it is moving
//   life     0 to 1, how much of it is drawn: it fades in at the rim and out
//            of its seat before the next run starts
//   lunging  it is on its way to the last gate and will be sent back
export function runAt(seconds, again = false) {
  const t = ((seconds % PERIOD) + PERIOD) % PERIOD;
  const run = {
    from: 0,
    to: 0,
    part: 0,
    heat: 0,
    tone: 0,
    life: smooth(0, 1, t) * (1 - smooth(BEAT.leave, BEAT.gone, t)),
    moving: false,
    lunging: false,
    seated: false,
  };
  const rest = (station) => {
    run.from = station;
    run.to = station;
    return run;
  };
  const move = (start, from, to) => {
    const local = (t - start) / MOVE;
    if (local < 0 || local >= 1) return false;
    run.from = from;
    run.to = to;
    run.part = glide(local);
    run.heat = smooth(0, 0.16, local) * (1 - smooth(0.78, 1, local));
    run.moving = true;
    return true;
  };
  const last = again ? BEAT.again : BEAT.third;
  if (t < BEAT.first) return rest(0);
  if (move(BEAT.first, 0, 1)) return run;
  if (t < BEAT.second) return rest(1);
  if (move(BEAT.second, 1, 2)) return run;
  if (again) {
    const local = (t - BEAT.third) / MOVE;
    if (local >= 0 && local < 1) {
      // As far as the gate, and back.
      const lunge = Math.pow(Math.sin(Math.PI * local), 0.8);
      run.from = 2;
      run.to = 3;
      run.part = lunge;
      run.heat = lunge;
      run.tone = smooth(0.05, 0.3, lunge);
      run.moving = true;
      run.lunging = true;
      return run;
    }
  }
  if (t < last) return rest(2);
  if (move(last, 2, 4)) return run;
  run.seated = true;
  return rest(4);
}

// The moments in one run that a gate answers: when it is crossed, which gate
// (-1 for a run sent back, which no gate lets through), and how big the ripple.
// `through` is how far into the last move the run is on the last gate itself,
// 0 to 1: that depends on the path, so the caller says.
export function crossings(again = false, through = 0.5) {
  const last = again ? BEAT.again : BEAT.third;
  const list = [
    { at: BEAT.first + 0.92 * MOVE, gate: 0, station: 1, tone: 0, size: 0.7 },
    { at: BEAT.second + 0.92 * MOVE, gate: 1, station: 2, tone: 0, size: 0.7 },
    { at: last + clamp(through) * MOVE, gate: 2, station: 3, tone: 0, size: 1 },
  ];
  if (again) list.push({ at: BEAT.third + 0.5 * MOVE, gate: -1, station: 3, tone: 1, size: 0.95 });
  return list;
}

// How many of a field's runs are sent back once: about one in five.
export const SENT_BACK = Math.round(RUNS / 5);

// Which of a field's runs are sent back once, and when each one starts: spread
// over the whole period, so a field is never all moving or all still.
export function castOf(field) {
  const pick = picker(field.k * 131 + 7);
  const shuffled = (list) => {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const other = Math.floor(pick() * (i + 1));
      [list[i], list[other]] = [list[other], list[i]];
    }
    return list;
  };
  // The order the runs set off in has nothing to do with where they stand on
  // the rim, and neither has which of them are sent back.
  const starts = shuffled(
    Array.from({ length: RUNS }, (_, run) => ((run + pick() * 0.8) / RUNS + field.phase) * PERIOD),
  );
  const again = new Array(RUNS).fill(false);
  for (const run of shuffled(Array.from({ length: RUNS }, (_, run) => run)).slice(0, SENT_BACK)) again[run] = true;
  return { starts, again };
}

// ---------- the pointer ----------

// The dots keep clear of the pointer: a point `r` pixels from it is drawn
// `parted(r, radius)` pixels from it instead. Nothing ends up nearer than
// `radius`, nothing further than four radii moves at all, and no two points
// change places, so lines bend round the pointer and never cross.
// (The shader in backdrop.js does the same sum; this copy is the one tested.)
export function parted(r, radius) {
  if (radius <= 0) return r;
  const reach = Math.sqrt(r * r + radius * radius) - r;
  return r + reach * (1 - smooth(1.5 * radius, 4 * radius, r));
}
