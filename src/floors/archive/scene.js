// Plate 1: eight years wound into a coil.
//
// Everything that carries a number is literal:
//   - every bead on the coil is one day, 1 January 2018 at the bottom to
//     1 January 2026 at the top, one turn a year (the larger beads are the
//     first of each month)
//   - a bar standing on the coil is a day with commits of mine in one of the
//     public repositories; its height grows with how many
//   - a ring is the day a project's repository was created
//   - a curve through the middle joins two projects, one after the other in
//     time, that share a tool (Python, Terraform, Docker, Google Cloud)
//   - the dial under the coil counts the same commits by calendar month, one
//     dot for every eight
// The light climbing the coil, and the slow turn, are only there to show that
// time goes up. The plate is drawn without perspective, the way an instrument
// is drawn in a notebook: every turn is the same ellipse and the scale beside
// it stands upright. The numbers and letters are HTML laid over the canvas by
// this module, so they stay sharp.
import { BufferAttribute, Group, Points, Vector3 } from 'three';
import { clamp, dotGeometry, dotMaterial, dots, lines, smooth } from '../../shared/stage/kit.js';
import { ACTIVITY, BY_MONTH, STRANDS, THREADS, dayOfYear, FIRST_YEAR } from './projects.js';
import { MARKS, OVERRUN, RADIUS, TAU, TURNS, angleOf, heightOf, place, turnsOfDay } from './coil.js';

const MONTH_STARTS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334].map((day) => day / 365);
const TILT = 0.3; // how far above the coil the eye sits, in radians
const DISTANCE = 16; // only sets how much nearer beads outgrow farther ones
const TURN_SPEED = 0.07; // radians a second
const STILL_SPIN = 2.15; // the view shown when nothing moves
const DIAL_DROP = 1.85; // how far under the coil the month dial lies
const DIAL_RADIUS = 2.1;
const DIAL_INNER = 0.38;
const COMMITS_PER_DOT = 8;
// How heavy a project's ring and the ring round the one in focus are drawn,
// in CSS pixels.
const RING_STROKE = 1.35;
const HALO_STROKE = 1.1;
const DIAL_STEP = (DIAL_RADIUS - DIAL_INNER - 0.12) / Math.ceil(Math.max(...BY_MONTH) / COMMITS_PER_DOT);
const END = TURNS + OVERRUN;
// What the drawing needs around the coil, in the coil's own units.
const ROOM = { above: 0.5, left: RADIUS + 1.85, right: RADIUS + 0.8, letters: DIAL_RADIUS + 0.42 };
// The lettering is HTML at a fixed size, so it also needs room in pixels: the
// years to the left of the scale, the numerals outside the rings on the right.
const SCALE_GAP = 0.82; // from the coil out to where a year's lettering ends
const YEAR_ROOM = 36;
const NUMERAL_ROOM = 46;
const NUMERAL_OUT = 15; // pixels from a ring out to its numeral
const NUMERAL_STEP = 13; // and one step further, for a numeral that has a neighbor

// ---------- shaders ----------

// Day beads: the stock dot, plus a wave of light that climbs the coil. Each
// bead swells and takes the pulse colour as the wave passes it.
const BEAD_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uRef;
  uniform float uNear;
  uniform float uFar;
  uniform float uFrequency;
  uniform float uSpeed;
  uniform float uSharp;
  uniform float uSwell;
  attribute float aSize;
  attribute float aSeed;
  attribute float aT;
  varying float vAlpha;
  varying float vPx;
  varying float vHead;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float head = pow(fract(aT * uFrequency - uTime * uSpeed), uSharp);
    float px = uSize * aSize * (1.0 + uSwell * head) * uPixelRatio * uRef / dist;
    float fade = 1.0 - smoothstep(uNear, uFar, dist);
    vAlpha = fade * aSeed * min(1.0, px * px);
    vPx = max(px, 1.0);
    vHead = head;
    gl_PointSize = vPx + 1.0;
  }
`;

const BEAD_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uPulseColor;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vPx;
  varying float vHead;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float disc = 1.0 - smoothstep(1.0 - 2.0 / vPx, 1.0, r);
    float alpha = disc * vAlpha * mix(uOpacity, 1.0, vHead);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(mix(uColor, uPulseColor, vHead), alpha);
    #include <colorspace_fragment>
  }
`;

// Project marks: a ring with a point in the middle, as if circled in pencil.
const RING_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uStroke;
  uniform float uCore;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float edge = 2.0 / vPx;
    float stroke = uStroke * 2.0 / vPx;
    float ring = (1.0 - smoothstep(1.0 - edge, 1.0, r)) * smoothstep(1.0 - stroke - edge, 1.0 - stroke, r);
    float core = 1.0 - smoothstep(uCore - edge, uCore, r);
    float alpha = max(ring, core) * vAlpha * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor * uColor, alpha);
    #include <colorspace_fragment>
  }
`;

// ---------- geometry ----------

function cage() {
  const positions = [];
  const alphas = [];
  const steps = 120;
  for (let turn = 0; turn <= TURNS; turn += 1) {
    const y = heightOf(turn);
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * TAU;
      const b = ((i + 1) / steps) * TAU;
      positions.push(Math.sin(a) * RADIUS, y, Math.cos(a) * RADIUS, Math.sin(b) * RADIUS, y, Math.cos(b) * RADIUS);
      alphas.push(0.8, 0.8);
    }
  }
  const pieces = 16;
  MONTH_STARTS.forEach((fraction, month) => {
    const angle = angleOf(fraction);
    const x = Math.sin(angle) * RADIUS;
    const z = Math.cos(angle) * RADIUS;
    const strength = month % 3 === 0 ? 1 : 0.5;
    for (let i = 0; i < pieces; i += 1) {
      const y0 = heightOf((i / pieces) * TURNS);
      const y1 = heightOf(((i + 1) / pieces) * TURNS);
      positions.push(x, y0, z, x, y1, z);
      alphas.push(strength, strength);
    }
  });
  // The upright axis, running on past the last turn.
  const top = heightOf(END + 0.35);
  for (let i = 0; i < pieces; i += 1) {
    const y0 = heightOf(0) + ((top - heightOf(0)) * i) / pieces;
    const y1 = heightOf(0) + ((top - heightOf(0)) * (i + 1)) / pieces;
    positions.push(0, y0, 0, 0, y1, 0);
    alphas.push(1.6, 1.6);
  }
  return { positions: new Float32Array(positions), alphas: new Float32Array(alphas) };
}

function beads() {
  const last = Math.round(dayOfYear(FIRST_YEAR + END));
  const positions = new Float32Array((last + 1) * 3);
  const sizes = new Float32Array(last + 1);
  const alphas = new Float32Array(last + 1);
  const t = new Float32Array(last + 1);
  const point = { x: 0, y: 0, z: 0 };
  const firsts = new Set();
  for (let year = FIRST_YEAR; year <= FIRST_YEAR + TURNS; year += 1) {
    for (let month = 0; month < 12; month += 1) {
      firsts.add(Math.round((Date.UTC(year, month, 1) - Date.UTC(FIRST_YEAR, 0, 1)) / 86400000));
    }
  }
  for (let day = 0; day <= last; day += 1) {
    const turns = turnsOfDay(day);
    place(turns, point);
    positions[day * 3] = point.x;
    positions[day * 3 + 1] = point.y;
    positions[day * 3 + 2] = point.z;
    sizes[day] = firsts.has(day) ? 1.75 : 1;
    // Past 1 January 2026 the coil thins out: those days are not on this floor.
    alphas[day] = 1 - clamp((turns - TURNS) / OVERRUN);
    t[day] = turns;
  }
  return { positions, sizes, alphas, t };
}

// A day with commits stands up from the coil: the more commits, the taller.
const spikeLength = (count) => 0.11 + 0.086 * Math.sqrt(count);

function spikes() {
  const positions = new Float32Array(ACTIVITY.length * 6);
  const tips = new Float32Array(ACTIVITY.length * 3);
  const sizes = new Float32Array(ACTIVITY.length);
  const foot = { x: 0, y: 0, z: 0 };
  const head = { x: 0, y: 0, z: 0 };
  ACTIVITY.forEach((entry, index) => {
    const turns = turnsOfDay(entry.day);
    place(turns, foot);
    place(turns, head);
    head.y += spikeLength(entry.count);
    positions.set([foot.x, foot.y, foot.z, head.x, head.y, head.z], index * 6);
    tips.set([head.x, head.y, head.z], index * 3);
    sizes[index] = 0.9 + Math.min(1, entry.count / 30) * 0.45;
  });
  return { positions, tips, sizes };
}

// Two projects that share a tool are joined through the middle of the coil by
// a curve that bends toward the axis, the way a chord diagram is drawn.
const BEND = 0.16; // how close to the axis the middle of a curve comes

function strands() {
  const positions = [];
  const t = [];
  const pieces = 28;
  let chord = 0;
  const a = { x: 0, y: 0, z: 0 };
  const b = { x: 0, y: 0, z: 0 };
  const at = (u, out) => {
    const k = 1 - u;
    const mid = 2 * k * u * BEND * 0.5;
    out.x = k * k * a.x + mid * (a.x + b.x) + u * u * b.x;
    out.y = a.y + (b.y - a.y) * u;
    out.z = k * k * a.z + mid * (a.z + b.z) + u * u * b.z;
    return out;
  };
  const from = { x: 0, y: 0, z: 0 };
  const to = { x: 0, y: 0, z: 0 };
  for (const key of STRANDS) {
    const thread = THREADS.find((entry) => entry.key === key);
    if (!thread) continue;
    for (let i = 1; i < thread.members.length; i += 1) {
      const first = thread.members[i - 1];
      const second = thread.members[i];
      if (first.start === second.start) continue;
      place(turnsOfDay(first.start), a);
      place(turnsOfDay(second.start), b);
      for (let piece = 0; piece < pieces; piece += 1) {
        const u = piece / pieces;
        const v = (piece + 1) / pieces;
        at(u, from);
        at(v, to);
        positions.push(from.x, from.y, from.z, to.x, to.y, to.z);
        t.push(chord * 0.37 + u, chord * 0.37 + v);
      }
      chord += 1;
    }
  }
  return { positions: new Float32Array(positions), t: new Float32Array(t) };
}

const monthAngle = (month) => angleOf(((MONTH_STARTS[month] + (MONTH_STARTS[month + 1] ?? 1)) / 2) % 1);

function dial() {
  const y = heightOf(0) - DIAL_DROP;
  const dotsAt = [];
  BY_MONTH.forEach((commits, month) => {
    const count = commits > 0 ? Math.max(1, Math.round(commits / COMMITS_PER_DOT)) : 0;
    const angle = monthAngle(month);
    for (let i = 0; i < count; i += 1) {
      const radius = DIAL_INNER + i * DIAL_STEP;
      dotsAt.push(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
    }
  });
  const positions = [];
  const alphas = [];
  const steps = 120;
  for (const [radius, strength] of [
    [DIAL_RADIUS, 1],
    [DIAL_INNER - DIAL_STEP, 0.7],
  ]) {
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * TAU;
      const b = ((i + 1) / steps) * TAU;
      positions.push(Math.sin(a) * radius, y, Math.cos(a) * radius, Math.sin(b) * radius, y, Math.cos(b) * radius);
      alphas.push(strength, strength);
    }
  }
  // A tick at the start of each month, longer at each quarter.
  MONTH_STARTS.forEach((fraction, month) => {
    const angle = angleOf(fraction);
    const inner = DIAL_RADIUS - (month % 3 === 0 ? 0.3 : 0.13);
    positions.push(
      Math.sin(angle) * inner,
      y,
      Math.cos(angle) * inner,
      Math.sin(angle) * DIAL_RADIUS,
      y,
      Math.cos(angle) * DIAL_RADIUS,
    );
    alphas.push(1.5, 1.5);
  });
  // A plumb line from the foot of the coil's axis down to the dial.
  positions.push(0, heightOf(0), 0, 0, y, 0);
  alphas.push(0.9, 0.9);
  return { dots: new Float32Array(dotsAt), positions: new Float32Array(positions), alphas: new Float32Array(alphas), y };
}

// ---------- the figure ----------

export default function figure({ scene, camera, host, size, pointer, color, params }) {
  const graphite = color('--ar-graphite', '#262b27');
  const ink = color('--ar-ink', '#1f3d8a');
  const red = color('--ar-red', '#c0432b');

  const tilt = new Group();
  const coil = new Group();
  tilt.add(coil);
  scene.add(tilt);

  const frame = cage();
  const grid = lines({ positions: frame.positions, alphas: frame.alphas, color: graphite, opacity: 0.12, mode: 'ink' });
  coil.add(grid);

  // A scale down the left side, one tick a year. It does not turn with the coil.
  const edge = -(RADIUS + 0.66);
  const ticks = [edge, heightOf(0), 0, edge, heightOf(TURNS), 0];
  for (let turn = 0; turn <= TURNS; turn += 1) ticks.push(edge, heightOf(turn), 0, edge + 0.22, heightOf(turn), 0);
  for (let turn = 0; turn < TURNS; turn += 1) ticks.push(edge, heightOf(turn + 0.5), 0, edge + 0.1, heightOf(turn + 0.5), 0);
  const ruler = lines({ positions: new Float32Array(ticks), color: graphite, opacity: 0.6, mode: 'ink' });
  tilt.add(ruler);

  const base = dial();
  const dialLines = lines({ positions: base.positions, alphas: base.alphas, color: graphite, opacity: 0.3, mode: 'ink' });
  const dialDots = dots({ positions: base.dots, color: ink, size: 2.1, opacity: 0.9, mode: 'ink' });
  coil.add(dialLines, dialDots);

  const chords = strands();
  const web = lines({
    positions: chords.positions,
    t: chords.t,
    color: graphite,
    pulseColor: ink,
    opacity: 0.3,
    pulse: 0.6,
    frequency: 1,
    speed: 0.14,
    sharp: 10,
    mode: 'ink',
  });
  coil.add(web);

  const days = beads();
  const beadGeometry = dotGeometry({ positions: days.positions, sizes: days.sizes, seeds: days.alphas });
  beadGeometry.setAttribute('aT', new BufferAttribute(days.t, 1));
  const beadMaterial = dotMaterial({
    color: graphite,
    size: 1.5,
    opacity: 0.56,
    mode: 'ink',
    vertexShader: BEAD_VERTEX,
    fragmentShader: BEAD_FRAGMENT,
    uniforms: {
      uPulseColor: { value: red },
      uFrequency: { value: 0.24 },
      uSpeed: { value: 0.036 },
      uSharp: { value: 90 },
      uSwell: { value: 1.3 },
    },
  });
  const string = new Points(beadGeometry, beadMaterial);
  string.frustumCulled = false;
  coil.add(string);

  const commits = spikes();
  const bristles = lines({ positions: commits.positions, color: ink, opacity: 0.8, mode: 'ink' });
  const tips = dots({ positions: commits.tips, sizes: commits.sizes, color: ink, size: 2.5, twinkle: 0.3, opacity: 0.95, mode: 'ink' });
  coil.add(bristles, tips);

  const starts = MARKS;
  const startPositions = new Float32Array(starts.length * 3);
  const startSizes = new Float32Array(starts.length).fill(1);
  const spot = { x: 0, y: 0, z: 0 };
  starts.forEach((mark, index) => {
    place(mark.turns, spot);
    startPositions.set([spot.x, spot.y, spot.z], index * 3);
  });
  const rings = dots({
    positions: startPositions,
    sizes: startSizes,
    color: red,
    size: 10.5,
    opacity: 1,
    mode: 'ink',
    fragmentShader: RING_FRAGMENT,
    uniforms: { uStroke: { value: RING_STROKE * (window.devicePixelRatio || 1) }, uCore: { value: 0.26 } },
  });
  coil.add(rings);

  // A second, larger ring that settles on whichever project is in focus.
  const haloSize = 24;
  const halo = dots({
    positions: new Float32Array(3),
    color: red,
    size: haloSize,
    opacity: 0,
    mode: 'ink',
    fragmentShader: RING_FRAGMENT,
    uniforms: { uStroke: { value: HALO_STROKE * (window.devicePixelRatio || 1) }, uCore: { value: 0 } },
  });
  coil.add(halo);

  const faded = [grid, dialLines, dialDots, web, string, bristles, tips, rings, halo];
  const scaled = [
    [dialDots, 2.1],
    [string, 1.5],
    [tips, 2.5],
    [rings, 10.5],
  ];

  // ---------- labels ----------

  const pick = (selector) => [...host.querySelectorAll(selector)];
  const yearLabels = pick('[data-year]').map((node) => ({
    node,
    at: new Vector3(edge - 0.16, heightOf(Number(node.dataset.year) - FIRST_YEAR), 0),
    last: '',
  }));
  const monthLabels = pick('[data-month]').map((node) => {
    const angle = monthAngle(Number(node.dataset.month));
    return {
      node,
      angle,
      at: new Vector3(Math.sin(angle) * ROOM.letters, base.y, Math.cos(angle) * ROOM.letters),
      last: '',
      shown: -1,
    };
  });
  const markLabels = pick('[data-mark]').map((node) => {
    const index = Number(node.dataset.mark);
    const at = place(starts[index].turns, new Vector3());
    return {
      node,
      index,
      at,
      angle: angleOf(starts[index].turns),
      axis: new Vector3(0, at.y, 0),
      last: '',
      shown: -1,
      tier: starts[index].tier,
    };
  });
  const world = new Vector3();
  const here = { x: 0, y: 0 };
  const core = { x: 0, y: 0 };

  // How much room the lettering needs, in pixels. The page sets it larger on
  // a narrow window than on a wide one, so it is read from the page whenever
  // the stage is sized, and again once the floor's own face has arrived. With
  // no lettering to measure (a browser that has not laid it out, a test), the
  // room is what the type at its usual size takes.
  const letters = { year: YEAR_ROOM, numeral: NUMERAL_ROOM, step: NUMERAL_STEP };
  function measureLetters() {
    const most = (labels, side) => labels.reduce((size, label) => Math.max(size, label.node[side] || 0), 0);
    letters.year = Math.max(YEAR_ROOM, most(yearLabels, 'offsetWidth') + 10);
    // A numeral a step further out must clear the one inside it.
    letters.step = Math.max(NUMERAL_STEP, most(markLabels, 'offsetHeight') - 3);
    letters.numeral = Math.max(NUMERAL_ROOM, NUMERAL_OUT + letters.step + most(markLabels, 'offsetWidth') / 2 + 3);
  }
  let sized = null; // what the stage was last sized to
  let stale = false; // the lettering may have changed size since
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      stale = true;
    });
  }

  function put(label, x, y, alpha) {
    const text = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (text !== label.last) {
      label.node.style.transform = text;
      label.last = text;
    }
    if (alpha !== undefined) {
      const rounded = Math.round(alpha * 50) / 50;
      if (rounded !== label.shown) {
        label.node.style.opacity = String(rounded);
        label.shown = rounded;
      }
    }
  }

  // Where a point of the coil lands on the stage, in CSS pixels.
  function project(at, frameOf, out) {
    world.copy(at).applyMatrix4(frameOf.matrixWorld);
    world.project(camera);
    out.x = (world.x * 0.5 + 0.5) * size.width;
    out.y = (-world.y * 0.5 + 0.5) * size.height;
    return out;
  }

  // ---------- motion ----------

  let spin = STILL_SPIN;
  let focus = null;
  let glow = 0;

  function setFocus(next) {
    const id = next && next.focus;
    const index = id ? starts.findIndex((mark) => mark.ids.includes(id)) : -1;
    focus = index >= 0 ? index : null;
    if (focus !== null) {
      halo.geometry.attributes.position.setXYZ(0, startPositions[focus * 3], startPositions[focus * 3 + 1], startPositions[focus * 3 + 2]);
      halo.geometry.attributes.position.needsUpdate = true;
    }
    const sizes = rings.geometry.attributes.aSize;
    for (let i = 0; i < starts.length; i += 1) sizes.setX(i, i === focus ? 1.3 : 1);
    sizes.needsUpdate = true;
    host.querySelectorAll('[data-mark]').forEach((node) => {
      if (Number(node.dataset.mark) === focus) node.dataset.on = 'true';
      else delete node.dataset.on;
    });
  }
  setFocus(params);

  // The turn that brings a mark round to the front, a little right of centre.
  function facing(index) {
    const wanted = 0.42 - angleOf(starts[index].turns);
    return spin + Math.atan2(Math.sin(wanted - spin), Math.cos(wanted - spin));
  }

  const plate = {
    still: 12,
    resize(next) {
      sized = next;
      stale = false;
      measureLetters();
      camera.position.set(0, Math.sin(TILT) * DISTANCE, Math.cos(TILT) * DISTANCE);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      // Seen from this eye, a point's height on the page is its own height
      // foreshortened, plus a little for how far back it is.
      const rise = Math.cos(TILT);
      const lean = Math.sin(TILT);
      const top = (heightOf(END) + ROOM.above) * rise + RADIUS * lean;
      const bottom = (heightOf(0) - DIAL_DROP) * rise - (ROOM.letters + 0.25) * lean;
      const tall = (top - bottom) / 2;
      // On a small stage a pixel is more of the coil's own units, so the room
      // beside it is found by fitting, then checking what the letters need.
      let left = ROOM.left;
      let right = ROOM.right;
      let half = Math.max(tall, (left + right) / 2 / next.aspect) * 1.03;
      for (let pass = 0; pass < 3; pass += 1) {
        const perUnit = next.height / (2 * half);
        left = Math.max(ROOM.left, RADIUS + SCALE_GAP + letters.year / perUnit);
        right = Math.max(ROOM.right, RADIUS + letters.numeral / perUnit);
        half = Math.max(tall, (left + right) / 2 / next.aspect) * 1.03;
      }
      const across = (right - left) / 2;
      const up = (top + bottom) / 2;
      // No perspective: the stage supplies a perspective camera, so the
      // projection is replaced here, after every change of size.
      camera.projectionMatrix.makeOrthographic(
        across - half * next.aspect,
        across + half * next.aspect,
        up + half,
        up - half,
        camera.near,
        camera.far,
      );
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      // The stage is sized again when the screen's pixel density changes: the
      // window dragged to another display, the page zoomed. A dot's size and a
      // ring's stroke are counted in device pixels, so both follow it, or the
      // beads and rings would be drawn at the old density on the new canvas.
      const density = next.dpr || window.devicePixelRatio || 1;
      for (const object of faded) {
        object.material.uniforms.uNear.value = DISTANCE - RADIUS * 0.4;
        object.material.uniforms.uFar.value = DISTANCE + RADIUS * 2.6;
        if (object.material.uniforms.uRef) object.material.uniforms.uRef.value = DISTANCE;
        if (object.material.uniforms.uPixelRatio) object.material.uniforms.uPixelRatio.value = density;
      }
      rings.material.uniforms.uStroke.value = RING_STROKE * density;
      halo.material.uniforms.uStroke.value = HALO_STROKE * density;
      // On a small stage the marks shrink a little, so they stay in proportion.
      const scale = clamp(next.height / 640, 0.74, 1.12);
      for (const [object, base0] of scaled) object.material.uniforms.uSize.value = base0 * scale;
    },
    update(time, delta) {
      // The lettering has changed size since the stage was fitted: fit it again.
      if (stale && sized) plate.resize(sized);
      if (focus !== null) {
        const target = facing(focus);
        spin = delta > 0 ? spin + (target - spin) * (1 - Math.exp(-delta * 3.2)) : target;
      } else if (delta > 0) {
        spin += delta * TURN_SPEED;
      }
      glow = delta > 0 ? glow + ((focus !== null ? 1 : 0) - glow) * (1 - Math.exp(-delta * 6)) : focus !== null ? 1 : 0;
      coil.rotation.y = spin + pointer.x * 0.3;
      tilt.rotation.x = pointer.y * 0.045;
      tilt.updateMatrixWorld(true);

      string.material.uniforms.uTime.value = time;
      web.material.uniforms.uTime.value = time;
      tips.material.uniforms.uTime.value = time;
      halo.material.uniforms.uOpacity.value = glow * 0.9;
      halo.material.uniforms.uSize.value = haloSize + Math.sin(time * 2.4) * 2.5 * glow;

      for (const label of yearLabels) {
        project(label.at, tilt, here);
        put(label, here.x, here.y);
      }
      // 1 where the coil faces the viewer, -1 at the back.
      const turned = coil.rotation.y;
      // A month's letter is either plain to read or gone: it leaves quickly as
      // it passes behind the coil, where the numeral of a ring on the first
      // turn can sit, and is never left half-faded.
      for (const label of monthLabels) {
        project(label.at, coil, here);
        put(label, here.x, here.y, smooth(-0.8, -0.45, Math.cos(label.angle + turned)));
      }
      // A numeral stands just outside its ring, on the line from the axis
      // through the ring, and is only shown while its ring faces the viewer.
      for (const label of markLabels) {
        project(label.at, coil, here);
        project(label.axis, coil, core);
        const dx = here.x - core.x;
        const dy = here.y - core.y;
        const length = Math.hypot(dx, dy) || 1;
        const out = NUMERAL_OUT + label.tier * letters.step;
        const facingUs = label.index === focus ? 1 : smooth(-0.2, 0.02, Math.cos(label.angle + turned));
        put(label, here.x + (dx / length) * out, here.y + (dy / length) * out, facingUs);
      }
    },
    setParams: setFocus,
  };
  return plate;
}
