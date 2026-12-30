// Plate 1 of the brief: value iteration on a toy grid, drawn as an ink relief.
//
// The numbers come from gridworld.js and are worked out here, in the browser.
// This file only draws them: a dot for every state, lifted by its value and
// trailing a short stroke, so that it heads the way its moves lean; level
// curves; a hatched band for each wall; red where the sweep in progress is
// changing values; and one episode traced from the start to whichever reward
// it reaches. The dots are sized the way a halftone is: larger on slopes that
// face away from the light.
//
// Left alone, the plate plays two answers in a loop: the grid as given, then
// the same grid with the smaller reward cut. Once the reader sets that reward
// (params.reward), the loop stops and the plate works out their grid instead,
// carrying on from whatever it was showing.
//
// The surface hides what is behind it, as an engraved block diagram would. A
// mesh that writes depth and no colour does that, so the paper shows through.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { TAU, clamp, dotMaterial, lerp, lines, smooth } from '../../shared/stage/kit.js';
import { WORLD, contour, createStudy } from './gridworld.js';

const RISE = 17; // how high a value of 1 stands, in lattice spacings
const LIFT = 0.06; // ink sits just above the surface it is drawn on
const PACE = 5.5; // sweeps a second
const STRIDE = 10; // moves a second while the episode is traced
const QUICK = 3.2; // how much faster both go when the reader is waiting for an answer
const ROOM = 720; // pieces of line the episode has room for
const REACH = 0.8; // length of a stroke, in lattice spacings
const AZIMUTH = -0.42;
const ELEVATION = 0.58;
const FIELD_OF_VIEW = 17;
// Where the light comes from: the viewer's upper left.
const LIGHT = [-0.665, 0.717, -0.211];

// Level curves at equal ratios: each is the value four moves further from a
// reward than the one inside it, so they are evenly spaced on the lattice.
const LEVELS = Array.from({ length: 15 }, (_, n) => WORLD.discount ** (4 * (n + 1)));

const DOT_VERTEX = /* glsl */ `
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uRef;
  uniform float uNear;
  uniform float uFar;
  uniform float uFloor;
  uniform vec3 uInk;
  uniform vec3 uAccent;
  attribute float aHeat;
  attribute float aScale;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float heat = clamp(aHeat, 0.0, 1.0);
    float px = uSize * mix(aScale, 1.8, heat * heat) * uPixelRatio * uRef / dist;
    float fade = mix(1.0, uFloor, smoothstep(uNear, uFar, dist));
    vAlpha = mix(fade, 1.0, heat) * min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = mix(uInk, uAccent, smoothstep(0.06, 0.55, heat));
  }
`;

// Markers: a filled disc, or a ring when aRing (the hole's share of the radius) is set.
const MARK_VERTEX = /* glsl */ `
  uniform float uPixelRatio;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aRing;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vPx;
  varying float vRing;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vPx = max(aSize * uPixelRatio, 1.0);
    gl_PointSize = vPx + 2.0;
    vColor = aColor;
    vRing = aRing;
    vAlpha = aAlpha;
  }
`;

const MARK_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vPx;
  varying float vRing;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 2.0) / vPx;
    float edge = 2.0 / vPx;
    float alpha = 1.0 - smoothstep(1.0 - edge, 1.0, r);
    if (vRing > 0.0) alpha *= smoothstep(vRing - edge, vRing, r);
    alpha *= vAlpha;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor, alpha);
    #include <colorspace_fragment>
  }
`;

// The order of play. Each span is a stretch of the loop, in seconds.
function schedule(acts) {
  const spans = [];
  let at = 0;
  const add = (name, length, act) => {
    spans.push({ name, start: at, length, act });
    at += length;
  };
  acts.forEach((act, index) => {
    if (index === 0) add('lead', 0.9, 0);
    add('sweep', act.run.steps / PACE, index);
    add('rest', 0.5, index);
    add('trace', (act.trip.path.length - 1) / STRIDE, index);
    add('hold', index === 0 ? 2.8 : 3.8, index);
    add(index === 0 ? 'cut' : 'reset', index === 0 ? 1.4 : 1.8, index);
  });
  return { spans, total: at };
}

const signed = (value) => `+${Number(value.toFixed(2))}`;
const settled = (steps) => `Settled after ${steps} ${steps === 1 ? 'sweep' : 'sweeps'}`;

export default function figure(context) {
  const { scene, camera, host, pointer, color } = context;
  const study = createStudy();
  const { world, acts } = study;
  const { cols, rows, count, wall, states } = world;
  const ox = (cols - 1) / 2;
  const oz = (rows - 1) / 2;
  const plan = schedule(acts);

  const ink = color('--ink', '#1c1915');
  const accent = color('--accent', '#9a2d1e');
  const paper = color('--plate', '#faf6ec');
  const white = new Color(1, 1, 1);

  // ---- the field being shown: one number a cell, rebuilt whenever it moves ----

  const value = new Float32Array(count); // each state's value now
  const surface = new Float32Array(count); // the same, with the walls bridged
  const glow = new Float32Array(count); // how hard the sweep in progress is moving it
  const angle = new Float32Array(count); // the way its moves lean
  const shown = new Float32Array(count); // 0 to 1: whether it leans any way yet

  // A wall cell has no value. Its height is the mean of the states beside it,
  // so the surface runs unbroken underneath the hatching.
  const bridges = [];
  for (let cell = 0; cell < count; cell += 1) {
    if (!wall[cell]) continue;
    const x = cell % cols;
    const z = (cell - x) / cols;
    const beside = [];
    if (x > 0 && !wall[cell - 1]) beside.push(cell - 1);
    if (x < cols - 1 && !wall[cell + 1]) beside.push(cell + 1);
    if (z > 0 && !wall[cell - cols]) beside.push(cell - cols);
    if (z < rows - 1 && !wall[cell + cols]) beside.push(cell + cols);
    const alongZ = (z > 0 && wall[cell - cols]) || (z < rows - 1 && wall[cell + cols]);
    const alongX = (x > 0 && wall[cell - 1]) || (x < cols - 1 && wall[cell + 1]);
    bridges.push({ cell, x, z, beside, alongZ: alongZ || !alongX, alongX: alongX || !alongZ });
  }

  function compose(run, position) {
    const last = run.steps;
    const at = clamp(position, 0, last);
    const k = Math.min(last - 1, Math.floor(at));
    const f = at - k;
    const ease = lerp(f, smooth(0, 1, f), 0.4);
    const turn = smooth(0, 1, f);
    const before = run.sweeps[k];
    const after = run.sweeps[k + 1];
    const leanBefore = run.lean[k];
    const leanAfter = run.lean[k + 1];
    // A sweep's heat belongs to the middle of that sweep.
    const early = f < 0.5;
    const heatBefore = at >= last ? null : early ? run.heat[k - 1] : run.heat[k];
    const heatAfter = at >= last ? null : early ? run.heat[k] : run.heat[k + 1];
    const mix = early ? f + 0.5 : f - 0.5;
    for (let n = 0; n < states.length; n += 1) {
      const cell = states[n];
      value[cell] = before[cell] + (after[cell] - before[cell]) * ease;
      glow[cell] = lerp(heatBefore ? heatBefore[cell] : 0, heatAfter ? heatAfter[cell] : 0, mix);
      const from = leanBefore[cell];
      const to = leanAfter[cell];
      if (Number.isNaN(to)) {
        angle[cell] = Number.isNaN(from) ? 0 : from;
        shown[cell] = Number.isNaN(from) ? 0 : 1 - f;
      } else if (Number.isNaN(from)) {
        angle[cell] = to;
        shown[cell] = f;
      } else {
        let delta = to - from;
        if (delta > Math.PI) delta -= TAU;
        else if (delta < -Math.PI) delta += TAU;
        angle[cell] = from + delta * turn;
        shown[cell] = 1;
      }
    }
  }

  // Height of the bridged surface anywhere on the lattice, between the cells too.
  function heightAt(x, z) {
    const cx = clamp(x, 0, cols - 1);
    const cz = clamp(z, 0, rows - 1);
    const x0 = Math.min(cols - 2, Math.floor(cx));
    const z0 = Math.min(rows - 2, Math.floor(cz));
    const fx = cx - x0;
    const fz = cz - z0;
    const i = z0 * cols + x0;
    const north = surface[i] + (surface[i + 1] - surface[i]) * fx;
    const south = surface[i + cols] + (surface[i + cols + 1] - surface[i + cols]) * fx;
    return (north + (south - north) * fz) * RISE;
  }

  // ---- what is drawn ----

  // The surface itself: depth only.
  const sheetPositions = new Float32Array(count * 3);
  const sheetIndex = [];
  for (let z = 0; z < rows; z += 1) {
    for (let x = 0; x < cols; x += 1) {
      const cell = z * cols + x;
      sheetPositions[cell * 3] = x - ox;
      sheetPositions[cell * 3 + 2] = z - oz;
      if (x < cols - 1 && z < rows - 1) {
        sheetIndex.push(cell, cell + cols, cell + 1, cell + 1, cell + cols, cell + cols + 1);
      }
    }
  }
  const sheetGeometry = new BufferGeometry();
  sheetGeometry.setAttribute('position', new BufferAttribute(sheetPositions, 3));
  sheetGeometry.setIndex(sheetIndex);
  const sheet = new Mesh(
    sheetGeometry,
    new MeshBasicMaterial({
      colorWrite: false,
      side: DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    }),
  );
  sheet.frustumCulled = false;
  scene.add(sheet);

  const hidden = (object, order) => {
    object.material.depthTest = true;
    object.renderOrder = order;
    object.frustumCulled = false;
    scene.add(object);
    return object;
  };

  // The block the surface stands on: its footprint, and a line dropped from
  // every state on the rim.
  const rim = [];
  for (let x = 0; x < cols; x += 1) rim.push(world.cell(x, 0), world.cell(x, rows - 1));
  for (let z = 0; z < rows; z += 1) rim.push(world.cell(0, z), world.cell(cols - 1, z));
  const edge = [...new Set(rim)].filter((cell) => !wall[cell]);
  const corners = [
    [-ox, -oz],
    [ox, -oz],
    [ox, oz],
    [-ox, oz],
  ];
  const blockPositions = new Float32Array((edge.length + corners.length) * 6);
  const blockAlphas = new Float32Array((edge.length + corners.length) * 2);
  corners.forEach(([x, z], index) => {
    const [nx, nz] = corners[(index + 1) % corners.length];
    blockPositions.set([x, 0, z, nx, 0, nz], (edge.length + index) * 6);
    blockAlphas.fill(1, (edge.length + index) * 2, (edge.length + index) * 2 + 2);
  });
  edge.forEach((cell, index) => {
    const x = cell % cols;
    const z = (cell - x) / cols;
    blockPositions.set([x - ox, 0, z - oz, x - ox, 0, z - oz], index * 6);
    blockAlphas[index * 2] = 0.34;
    blockAlphas[index * 2 + 1] = 0.5;
  });
  const block = hidden(lines({ positions: blockPositions, alphas: blockAlphas, color: ink, opacity: 0.62 }), 1);

  // The rim of the surface itself, so the block has a top edge.
  const brim = [];
  for (let x = 0; x < cols - 1; x += 1) brim.push([x, 0, x + 1, 0], [x, rows - 1, x + 1, rows - 1]);
  for (let z = 0; z < rows - 1; z += 1) brim.push([0, z, 0, z + 1], [cols - 1, z, cols - 1, z + 1]);
  const brimPositions = new Float32Array(brim.length * 6);
  brim.forEach(([x0, z0, x1, z1], index) => {
    brimPositions.set([x0 - ox, 0, z0 - oz, x1 - ox, 0, z1 - oz], index * 6);
  });
  const lip = hidden(lines({ positions: brimPositions, color: ink, opacity: 0.55 }), 1);

  // A scale for height, standing on the far-left corner: a tick every quarter.
  const scalePositions = [-ox, 0, -oz, -ox, RISE, -oz];
  for (let tick = 0; tick <= 4; tick += 1) {
    const y = (tick / 4) * RISE;
    scalePositions.push(-ox, y, -oz, -ox - (tick % 2 ? 0.7 : 1.3), y, -oz);
  }
  const scale = hidden(lines({ positions: new Float32Array(scalePositions), color: ink, opacity: 0.7 }), 1);

  // Level curves. Their number changes as the surface moves.
  const CURVE_ROOM = 9000;
  const curvePositions = new Float32Array(CURVE_ROOM * 6);
  const curves = hidden(lines({ positions: curvePositions, color: ink, opacity: 0.4 }), 1);

  // Walls: two rails and a few rungs across every blocked cell.
  const RUNGS = [-1 / 3, 0, 1 / 3];
  const rails = [];
  for (const bridge of bridges) {
    const { x, z } = bridge;
    if (bridge.alongZ) {
      rails.push([x - 0.5, z - 0.5, x - 0.5, z + 0.5], [x + 0.5, z - 0.5, x + 0.5, z + 0.5]);
      for (const offset of RUNGS) rails.push([x - 0.5, z + offset, x + 0.5, z + offset]);
    }
    if (bridge.alongX) {
      rails.push([x - 0.5, z - 0.5, x + 0.5, z - 0.5], [x - 0.5, z + 0.5, x + 0.5, z + 0.5]);
      for (const offset of RUNGS) rails.push([x + offset, z - 0.5, x + offset, z + 0.5]);
    }
  }
  const railPositions = new Float32Array(rails.length * 6);
  rails.forEach(([x0, z0, x1, z1], index) => {
    railPositions.set([x0 - ox, 0, z0 - oz, x1 - ox, 0, z1 - oz], index * 6);
  });
  const fence = hidden(lines({ positions: railPositions, color: ink, opacity: 0.78 }), 2);

  // A stroke for every state: the way its moves lean.
  const strokePositions = new Float32Array(states.length * 6);
  const strokeColors = new Float32Array(states.length * 6);
  const strokeAlphas = new Float32Array(states.length * 2);
  const strokes = hidden(
    lines({ positions: strokePositions, colors: strokeColors, alphas: strokeAlphas, color: white, opacity: 1 }),
    3,
  );

  // A dot for every state.
  const dotPositions = new Float32Array(states.length * 3);
  const dotHeat = new Float32Array(states.length);
  const dotScale = new Float32Array(states.length).fill(1);
  for (let n = 0; n < states.length; n += 1) {
    const cell = states[n];
    const x = cell % cols;
    dotPositions[n * 3] = x - ox;
    dotPositions[n * 3 + 2] = (cell - x) / cols - oz;
    strokePositions[n * 6] = x - ox;
    strokePositions[n * 6 + 2] = (cell - x) / cols - oz;
  }
  const dotGeometry = new BufferGeometry();
  dotGeometry.setAttribute('position', new BufferAttribute(dotPositions, 3));
  dotGeometry.setAttribute('aHeat', new BufferAttribute(dotHeat, 1));
  dotGeometry.setAttribute('aScale', new BufferAttribute(dotScale, 1));
  const dots = hidden(
    new Points(
      dotGeometry,
      dotMaterial({
        color: white,
        vertexShader: DOT_VERTEX,
        uniforms: { uInk: { value: ink }, uAccent: { value: accent }, uFloor: { value: 0.46 } },
      }),
    ),
    4,
  );

  // The episode: a red line along the states the agent stood on. A walk on a
  // lattice is a staircase, and an agent that slips does best by zigzagging,
  // so the line is the course made good: each point is averaged with its two
  // neighbours, then the corners are cut twice (Chaikin's rule). It stays
  // within half a cell of where the agent really stood.
  const route = (trip) => {
    const { path } = trip;
    const stood = path.map((cell) => [cell % cols, Math.floor(cell / cols)]);
    let course = stood.map(([x, z], i) => {
      if (i === 0 || i === stood.length - 1) return [x, z];
      return [(stood[i - 1][0] + 2 * x + stood[i + 1][0]) / 4, (stood[i - 1][1] + 2 * z + stood[i + 1][1]) / 4];
    });
    for (let round = 0; round < 2; round += 1) {
      const next = [course[0]];
      for (let i = 0; i < course.length - 1; i += 1) {
        const [ax, az] = course[i];
        const [bx, bz] = course[i + 1];
        next.push([lerp(ax, bx, 0.25), lerp(az, bz, 0.25)], [lerp(ax, bx, 0.75), lerp(az, bz, 0.75)]);
      }
      next.push(course[course.length - 1]);
      course = next;
    }
    return {
      course,
      points: new Float32Array(course.length * 3),
      moves: path.length - 1,
      pieces: Math.min(ROOM, course.length - 1),
      reward: trip.reward,
    };
  };
  const trips = acts.map((act) => route(act.trip));
  const strandGeometry = new LineGeometry();
  strandGeometry.setPositions(new Float32Array((ROOM + 1) * 3));
  const strand = new Line2(
    strandGeometry,
    new LineMaterial({ color: accent, linewidth: 1.6, transparent: true, depthWrite: false, alphaToCoverage: true }),
  );
  strand.frustumCulled = false;
  strand.renderOrder = 5;
  scene.add(strand);

  // Markers: the two rewards, the start, and the agent.
  const MARKS = [
    { color: accent, size: 12, ring: 0.74 }, // larger reward
    { color: accent, size: 5, ring: 0 },
    { color: accent, size: 10, ring: 0.7 }, // smaller reward
    { color: accent, size: 4.4, ring: 0 },
    { color: paper, size: 9.5, ring: 0 }, // start: a ring of ink on a spot of paper
    { color: ink, size: 9.5, ring: 0.68 },
    { color: paper, size: 10, ring: 0 }, // agent: a red spot with a paper rim
    { color: accent, size: 6.4, ring: 0 },
  ];
  const markPositions = new Float32Array(MARKS.length * 3);
  const markAlphas = new Float32Array(MARKS.length).fill(1);
  const markGeometry = new BufferGeometry();
  markGeometry.setAttribute('position', new BufferAttribute(markPositions, 3));
  markGeometry.setAttribute('aColor', new BufferAttribute(new Float32Array(MARKS.flatMap((mark) => mark.color.toArray())), 3));
  markGeometry.setAttribute('aSize', new BufferAttribute(new Float32Array(MARKS.map((mark) => mark.size)), 1));
  markGeometry.setAttribute('aRing', new BufferAttribute(new Float32Array(MARKS.map((mark) => mark.ring)), 1));
  markGeometry.setAttribute('aAlpha', new BufferAttribute(markAlphas, 1));
  const marks = new Points(
    markGeometry,
    new ShaderMaterial({
      uniforms: { uPixelRatio: { value: window.devicePixelRatio || 1 } },
      vertexShader: MARK_VERTEX,
      fragmentShader: MARK_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: NormalBlending,
    }),
  );
  marks.frustumCulled = false;
  marks.renderOrder = 6;
  scene.add(marks);

  // Where a state stands now, written into `out` at `at`.
  const place = (cell, lift, out, at) => {
    const x = cell % cols;
    out[at] = x - ox;
    out[at + 1] = value[cell] * RISE + lift;
    out[at + 2] = (cell - x) / cols - oz;
    return out;
  };

  // ---- writing the field into the buffers ----

  function draw() {
    surface.set(value);
    for (const bridge of bridges) {
      let sum = 0;
      for (const cell of bridge.beside) sum += value[cell];
      surface[bridge.cell] = bridge.beside.length ? sum / bridge.beside.length : 0;
    }
    for (let cell = 0; cell < count; cell += 1) sheetPositions[cell * 3 + 1] = surface[cell] * RISE;
    sheetGeometry.attributes.position.needsUpdate = true;

    for (let n = 0; n < states.length; n += 1) {
      const cell = states[n];
      const x = cell % cols;
      const z = (cell - x) / cols;
      const y = value[cell] * RISE + LIFT;
      const heat = glow[cell];
      dotPositions[n * 3 + 1] = y;
      dotHeat[n] = heat;

      // Halftone: the steeper a slope turns from the light, the larger its dot.
      const west = surface[x > 0 ? cell - 1 : cell];
      const east = surface[x < cols - 1 ? cell + 1 : cell];
      const north = surface[z > 0 ? cell - cols : cell];
      const south = surface[z < rows - 1 ? cell + cols : cell];
      const slopeX = ((east - west) * RISE) / (x > 0 && x < cols - 1 ? 2 : 1);
      const slopeZ = ((south - north) * RISE) / (z > 0 && z < rows - 1 ? 2 : 1);
      const lit = (LIGHT[1] - slopeX * LIGHT[0] - slopeZ * LIGHT[2]) / Math.hypot(slopeX, 1, slopeZ);
      dotScale[n] = 0.66 + 0.95 * clamp(1 - lit) ** 1.15;

      // The stroke trails behind the dot, so the dot heads the way its moves lean.
      const length = REACH * shown[cell];
      const tipX = x - Math.cos(angle[cell]) * length;
      const tipZ = z - Math.sin(angle[cell]) * length;
      strokePositions[n * 6 + 1] = y;
      strokePositions[n * 6 + 3] = tipX - ox;
      strokePositions[n * 6 + 4] = heightAt(tipX, tipZ) + LIFT;
      strokePositions[n * 6 + 5] = tipZ - oz;
      const warm = smooth(0.06, 0.55, heat);
      const r = ink.r + (accent.r - ink.r) * warm;
      const g = ink.g + (accent.g - ink.g) * warm;
      const b = ink.b + (accent.b - ink.b) * warm;
      strokeColors[n * 6] = r;
      strokeColors[n * 6 + 1] = g;
      strokeColors[n * 6 + 2] = b;
      strokeColors[n * 6 + 3] = r;
      strokeColors[n * 6 + 4] = g;
      strokeColors[n * 6 + 5] = b;
      strokeAlphas[n * 2] = shown[cell] * (0.66 + 0.34 * warm);
      strokeAlphas[n * 2 + 1] = shown[cell] * 0.6 * warm;
    }
    dotGeometry.attributes.position.needsUpdate = true;
    dotGeometry.attributes.aHeat.needsUpdate = true;
    dotGeometry.attributes.aScale.needsUpdate = true;
    strokes.geometry.attributes.position.needsUpdate = true;
    strokes.geometry.attributes.aColor.needsUpdate = true;
    strokes.geometry.attributes.aAlpha.needsUpdate = true;

    edge.forEach((cell, index) => {
      blockPositions[index * 6 + 4] = Math.max(0, value[cell] * RISE - LIFT);
    });
    block.geometry.attributes.position.needsUpdate = true;

    brim.forEach(([x0, z0, x1, z1], index) => {
      brimPositions[index * 6 + 1] = surface[z0 * cols + x0] * RISE;
      brimPositions[index * 6 + 4] = surface[z1 * cols + x1] * RISE;
    });
    lip.geometry.attributes.position.needsUpdate = true;

    rails.forEach(([x0, z0, x1, z1], index) => {
      railPositions[index * 6 + 1] = heightAt(x0, z0) + LIFT;
      railPositions[index * 6 + 4] = heightAt(x1, z1) + LIFT;
    });
    fence.geometry.attributes.position.needsUpdate = true;

    let pieces = 0;
    for (const level of LEVELS) {
      const y = level * RISE + LIFT;
      contour(value, cols, rows, wall, level, (x0, z0, x1, z1) => {
        if (pieces >= CURVE_ROOM) return;
        const at = pieces * 6;
        curvePositions[at] = x0 - ox;
        curvePositions[at + 1] = y;
        curvePositions[at + 2] = z0 - oz;
        curvePositions[at + 3] = x1 - ox;
        curvePositions[at + 4] = y;
        curvePositions[at + 5] = z1 - oz;
        pieces += 1;
      });
    }
    curves.geometry.setDrawRange(0, pieces * 2);
    curves.geometry.attributes.position.needsUpdate = true;
  }

  // ---- the words that ride on the plate ----

  const readout = host.querySelector('[data-relief="readout"]');
  const tags = {
    large: host.querySelector('[data-relief="large"]'),
    small: host.querySelector('[data-relief="small"]'),
    start: host.querySelector('[data-relief="start"]'),
    one: host.querySelector('[data-relief="one"]'),
    half: host.querySelector('[data-relief="half"]'),
  };
  // The control beside the plate, when the page has one: the slider, the
  // figure next to it, and the line that says what is happening. While the
  // loop plays by itself the plate moves the slider. Once the reader has taken
  // hold of it (dial.held) the plate only ever reads it.
  let dial = (context.params && context.params.dial) || null;
  const said = { readout: null, small: null, verdict: null, dial: null };
  const say = (key, element, text) => {
    if (!element || said[key] === text) return;
    said[key] = text;
    element.textContent = text;
  };
  // How one episode ended, in a sentence. The larger reward is always worth
  // more than the smaller one can be set to.
  const outcome = (small, trip) => {
    if (trip.reward === null) return `At ${signed(small)} the episode ran out before it reached a reward.`;
    return trip.reward > small
      ? `At ${signed(small)} the agent walks past it to ${signed(trip.reward)}: ${trip.moves} moves.`
      : `At ${signed(small)} the agent takes the smaller reward: ${trip.moves} moves.`;
  };
  const pin = new Vector3();
  const spot = [0, 0, 0];
  const stage = { width: 1, height: 1 };
  const label = (element, point, dx, dy) => {
    if (!element) return;
    pin.set(point[0], point[1], point[2]).project(camera);
    const x = (pin.x * 0.5 + 0.5) * stage.width + dx;
    const y = (-pin.y * 0.5 + 0.5) * stage.height + dy;
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  };
  const scaleTop = [-ox - 1.3, RISE, -oz];
  const scaleMiddle = [-ox - 1.3, RISE / 2, -oz];

  // ---- the camera ----

  const target = new Vector3(0, RISE * 0.2, 0);
  const right = new Vector3();
  const up = new Vector3();
  const probe = new Vector3();
  let distance = 140;
  const aim = (azimuth, elevation) => {
    camera.position.set(
      target.x + distance * Math.cos(elevation) * Math.sin(azimuth),
      target.y + distance * Math.sin(elevation),
      target.z + distance * Math.cos(elevation) * Math.cos(azimuth),
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  // Everything that has to stay inside the frame: the block, the tallest the
  // rim ever stands, and the two peaks with room for their labels.
  const bounds = [];
  for (const [x, z] of corners) bounds.push([x, 0, z], [x, RISE * 0.2, z]);
  bounds.push([-ox - 4.5, RISE * 1.04, -oz]);
  bounds.push([(study.large % cols) - ox, RISE * 1.1, Math.floor(study.large / cols) - oz]);
  bounds.push([(study.small % cols) - ox, RISE * 0.6, Math.floor(study.small / cols) - oz]);

  function frame(aspect) {
    camera.fov = FIELD_OF_VIEW;
    camera.near = 1;
    camera.far = 2000;
    camera.updateProjectionMatrix();
    target.set(0, RISE * 0.2, 0);
    distance = 140;
    const halfHeight = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
    for (let pass = 0; pass < 8; pass += 1) {
      aim(AZIMUTH, ELEVATION);
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const point of bounds) {
        probe.set(point[0], point[1], point[2]).project(camera);
        minX = Math.min(minX, probe.x);
        maxX = Math.max(maxX, probe.x);
        minY = Math.min(minY, probe.y);
        maxY = Math.max(maxY, probe.y);
      }
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      // The picture is centred a little low, to leave the top line for the readout.
      target.addScaledVector(right, ((minX + maxX) / 2) * distance * halfHeight * aspect);
      target.addScaledVector(up, ((minY + maxY) / 2 + 0.05) * distance * halfHeight);
      distance *= Math.max((maxX - minX) / 2 / 0.9, (maxY - minY) / 2 / 0.86);
    }
    camera.near = Math.max(1, distance - 70);
    camera.far = distance + 70;
    camera.updateProjectionMatrix();
  }

  // ---- what to show ----

  // The loop opens a few sweeps in, so the first thing on the plate is a wave.
  const HEAD_START = plan.spans[1].start + 14 / PACE;
  const lastHold = plan.spans[plan.spans.length - 2];

  // The plate playing by itself: where the loop has got to at `clock`.
  function loop(clock) {
    const t = ((clock % plan.total) + plan.total) % plan.total;
    const index = Math.max(0, plan.spans.findIndex((span) => t < span.start + span.length));
    const span = plan.spans[index];
    const into = t - span.start;
    const u = clamp(into / span.length);
    const act = acts[span.act];
    const trip = trips[span.act];
    const moving = span.name === 'sweep' || span.name === 'trace' || span.name === 'cut' || span.name === 'reset';
    const state = {
      key: moving ? `${index}:${t}` : `${index}`,
      run: act.run,
      at: act.run.steps,
      trip,
      moved: 0,
      strength: 0,
      small: act.small,
      words: settled(act.run.steps),
      verdict: 'One episode from the start.',
      adjust: null,
    };
    if (span.name === 'lead') {
      state.at = 0;
      state.words = 'Sweep 0';
      state.verdict = 'Two rewards on an empty grid.';
    } else if (span.name === 'sweep') {
      state.at = into * PACE;
      state.words = `Sweep ${clamp(Math.ceil(into * PACE), 1, act.run.steps)}`;
      state.verdict = 'Each sweep hands value one move further out.';
    } else if (span.name === 'trace' || span.name === 'hold') {
      state.moved = span.name === 'trace' ? into * STRIDE : trip.moves;
      state.strength = 1;
      if (span.name === 'hold') state.verdict = outcome(act.small, trip);
    } else if (span.name === 'cut') {
      state.moved = trip.moves;
      state.strength = 1 - smooth(0, 0.45, u);
      state.small = lerp(acts[0].small, acts[1].small, smooth(0.3, 0.95, u));
      state.words = 'Reward cut';
      state.verdict = `The smaller reward is cut to ${signed(acts[1].small)}.`;
      state.adjust = () => {
        value[study.small] = state.small;
      };
    } else if (span.name === 'reset') {
      state.moved = trip.moves;
      state.strength = 1 - smooth(0, 0.3, u);
      state.small = lerp(acts[1].small, acts[0].small, smooth(0.25, 1, u));
      state.words = 'Values reset';
      state.verdict = 'Back to an empty grid.';
      state.adjust = () => {
        const fall = smooth(0.2, 1, u);
        const zero = acts[0].run.sweeps[0];
        for (let n = 0; n < states.length; n += 1) {
          const cell = states[n];
          value[cell] = lerp(value[cell], zero[cell], fall);
          shown[cell] *= 1 - smooth(0.1, 0.7, u);
        }
        value[study.small] = state.small;
      };
    }
    return state;
  }

  // The reader's own grid: sweep to its answer from whatever the plate was
  // showing, then one episode through it, then hold. With motion off it is
  // drawn settled at once.
  let mine = null;
  let serial = 0;
  let now = 0;
  function own(clock) {
    const { run, trip, small } = mine;
    const pace = PACE * QUICK;
    const stride = STRIDE * QUICK;
    const sweeping = run.steps / pace;
    const resting = 0.3;
    const into = context.reduced ? Infinity : Math.max(0, clock - mine.began);
    const state = {
      key: `own:${mine.serial}:rest`,
      run,
      at: run.steps,
      trip,
      moved: 0,
      strength: 0,
      small,
      words: settled(run.steps),
      verdict: 'One episode from the start.',
      adjust: null,
    };
    if (into < sweeping) {
      state.key = `own:${mine.serial}:${into}`;
      state.at = into * pace;
      state.words = `Sweep ${clamp(Math.ceil(into * pace), 1, run.steps)}`;
      state.verdict = `Working out the grid again at ${signed(small)}.`;
    } else if (into >= sweeping + resting) {
      state.moved = Math.min(trip.moves, (into - sweeping - resting) * stride);
      state.strength = 1;
      if (state.moved >= trip.moves) {
        state.key = `own:${mine.serial}:done`;
        state.verdict = outcome(small, trip);
      } else {
        state.key = `own:${mine.serial}:${into}`;
      }
    }
    return state;
  }

  // The episode's line, laid on the surface as it stands: whole pieces, and
  // the part of the piece under way. Then the markers.
  function lay(trip, moved, strength) {
    const points = trip.points;
    if (strength > 0) {
      for (let step = 0; step < trip.course.length; step += 1) {
        const x = trip.course[step][0];
        const z = trip.course[step][1];
        points[step * 3] = x - ox;
        points[step * 3 + 1] = heightAt(x, z) + LIFT * 2;
        points[step * 3 + 2] = z - oz;
      }
    }
    const reached = (clamp(moved, 0, trip.moves) / Math.max(1, trip.moves)) * trip.pieces;
    const whole = Math.floor(reached);
    const part = reached - whole;
    const data = strandGeometry.attributes.instanceStart.data;
    const live = Math.min(trip.pieces, part > 0 ? whole + 1 : whole);
    for (let step = 0; step < live; step += 1) {
      const a = step * 3;
      const share = step < whole ? 1 : part;
      for (let axis = 0; axis < 3; axis += 1) {
        data.array[step * 6 + axis] = points[a + axis];
        data.array[step * 6 + 3 + axis] = lerp(points[a + axis], points[a + 3 + axis], share);
      }
    }
    data.needsUpdate = true;
    strandGeometry.instanceCount = strength > 0 ? live : 0;
    strand.material.opacity = strength;
    const headAt = Math.max(0, Math.min(trip.pieces - 1, whole)) * 3;
    const headShare = whole >= trip.pieces ? 1 : part;

    place(study.large, LIFT, markPositions, 0);
    place(study.large, LIFT, markPositions, 3);
    place(study.small, LIFT, markPositions, 6);
    place(study.small, LIFT, markPositions, 9);
    place(study.start, LIFT * 2, markPositions, 12);
    place(study.start, LIFT * 2, markPositions, 15);
    for (let axis = 0; axis < 3; axis += 1) {
      const at = lerp(points[headAt + axis], points[headAt + 3 + axis], headShare);
      markPositions[18 + axis] = at;
      markPositions[21 + axis] = at;
    }
    // The agent's spot gives way to the reward's own mark as it arrives.
    const arriving = strength * (1 - smooth(trip.moves - 1, trip.moves, moved));
    markAlphas[6] = arriving;
    markAlphas[7] = arriving;
    markGeometry.attributes.position.needsUpdate = true;
    markGeometry.attributes.aAlpha.needsUpdate = true;
  }

  let drawn = null;
  function show(state) {
    if (state.key !== drawn) {
      drawn = state.key;
      compose(state.run, state.at);
      if (state.adjust) state.adjust();
      draw();
      lay(state.trip, state.moved, state.strength);
    }
    say('readout', readout, state.words);
    say('small', tags.small, signed(state.small));
    if (!dial) return;
    say('verdict', dial.verdict, state.verdict);
    if (dial.held) return;
    const figure = state.small.toFixed(2);
    if (said.dial === figure) return;
    said.dial = figure;
    if (dial.input) dial.input.value = figure;
    if (dial.output) dial.output.textContent = `+${figure}`;
  }

  return {
    // With motion off: the second answer, settled, with its episode drawn.
    still: lastHold.start + lastHold.length * 0.5 - HEAD_START,
    resize(next) {
      stage.width = next.width;
      stage.height = next.height;
      frame(next.aspect);
      const fine = next.dpr >= 1.5 ? 1 : 0.72;
      const reach = Math.hypot(ox, oz);
      for (const object of [block, lip, scale, curves, fence, strokes, dots]) {
        object.material.uniforms.uNear.value = distance - reach;
        object.material.uniforms.uFar.value = distance + reach * 2.75;
      }
      block.material.uniforms.uOpacity.value = 0.62 * fine;
      lip.material.uniforms.uOpacity.value = 0.55 * fine;
      curves.material.uniforms.uOpacity.value = 0.4 * fine;
      fence.material.uniforms.uOpacity.value = 0.78 * fine;
      strokes.material.uniforms.uOpacity.value = fine * fine;
      dots.material.uniforms.uSize.value = clamp(next.width / 245, 1.4, 2.2);
      dots.material.uniforms.uRef.value = distance;
      dots.material.uniforms.uPixelRatio.value = next.dpr;
      marks.material.uniforms.uPixelRatio.value = next.dpr;
    },
    // params.reward: a number once the reader has set the smaller reward, and
    // nothing while the plate is left to play. params.dial: the control.
    setParams(next) {
      dial = (next && next.dial) || null;
      said.verdict = null;
      said.dial = null;
      const reward = next ? next.reward : null;
      if (typeof reward !== 'number') {
        if (mine) drawn = null;
        mine = null;
        return;
      }
      if (mine && mine.small === reward) return;
      const answer = study.answer(reward, Float64Array.from(value));
      serial += 1;
      mine = { run: answer.run, small: answer.small, trip: route(answer.trip), serial, began: now };
    },
    update(time) {
      now = time;
      show(mine ? own(time) : loop(time + HEAD_START));
      aim(
        AZIMUTH + Math.sin(time * 0.16) * 0.085 + pointer.x * 0.05,
        ELEVATION + Math.sin(time * 0.11 + 1) * 0.018 - pointer.y * 0.035,
      );
      // The stylesheet hangs each label off its point by the nearest edge
      // (above, to the left, to the right), so these are gaps, not centres.
      label(tags.large, place(study.large, LIFT, spot, 0), 0, -17);
      label(tags.small, place(study.small, LIFT, spot, 0), -10, -2);
      label(tags.start, place(study.start, LIFT, spot, 0), 6, 1);
      label(tags.one, scaleTop, -4, 0);
      label(tags.half, scaleMiddle, -4, 0);
    },
  };
}
