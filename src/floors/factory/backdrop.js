// The floor's backdrop: the ground a run descends, laid down the whole page.
//
// The ground is made up: a basin with lobed, twisting walls and a few
// terraces, drawn as a lattice of dots with contour lines (see basin.js).
// Three of its contours are gates: scoped, tests written, and the gate the
// supervisor runs. Twenty-four runs, as many as the Run one tab's backlog has
// tasks, each own one path from the rim to the minimum. A run glides from gate
// to gate; one in five is sent back from the last gate once, in amber, and
// passes at the second attempt; a run that has landed takes its seat by the
// minimum, and after a while the next one sets off.
//
// That one ground is laid down the page again and again (fields.js says
// where): turned, tilted, mirrored, nearer and further off, each overlapping
// the next. The page scrolls over them and they follow at their own speeds.
// The dots, the contours and the runs all step clear of the pointer.
//
// The canvas is stretched over the whole room, and the room changes shape as
// the camera walks in and out of it, so this figure never assumes a pixel is
// square: everything is placed in CSS pixels of the room and sized for
// whatever grain the canvas has under it at that moment (uGrain).
//
// update() is a pure function of time and of where the page is scrolled to, so
// any moment can be drawn on its own.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { GLOW_BLEND, TAU, clamp, lerp, random, smooth } from '../../shared/stage/kit.js';
import { FLOOR, GATES, RADIUS, RIM, RISE, SEATS, STEP, atRho, heightOf, rho, rhoOfHeight, slope, world } from './basin.js';
import { PERIOD, REACH, RIPPLE, RUNS, castOf, crossings, eyeAt, fieldAt, fieldsFor, glide, inView, runAt } from './fields.js';

// ---------- the ground, built once ----------

const rimFade = (u, v) => 1 - smooth(0.76, RIM, Math.hypot(u, v));

const SWIRL = 0.62; // radians the descent leans off the steepest slope
const SAMPLES = 200; // points kept along each path
const TURNS = 300; // segments round a contour

// From the rim, always losing height, leaning round the basin the way a run
// with momentum does, as far as the last gate. Returns [u, v, u, v, …].
function descend(angle) {
  let u = Math.cos(angle) * 0.9;
  let v = Math.sin(angle) * 0.9;
  const cos = Math.cos(SWIRL);
  const sin = Math.sin(SWIRL);
  const raw = [u, v];
  for (let i = 0; i < 8000 && rho(u, v) > GATES[2]; i += 1) {
    const [gu, gv] = slope(u, v);
    let du = -(cos * gu - sin * gv);
    let dv = -(cos * gv + sin * gu);
    const length = Math.hypot(du, dv) || 1;
    du /= length;
    dv /= length;
    u += du * 0.0025;
    v += dv * 0.0025;
    raw.push(u, v);
  }
  return raw;
}

const turnOf = (u, v) => Math.atan2(v - FLOOR.v, u - FLOOR.u);
const wrap = (angle) => angle - TAU * Math.round(angle / TAU);

// Even spacing along the path, so that one number, 0 to 1, says how far along
// it a run is.
function resample(raw) {
  const count = raw.length / 2;
  const along = new Float32Array(count);
  for (let i = 1; i < count; i += 1) {
    along[i] = along[i - 1] + Math.hypot(raw[i * 2] - raw[i * 2 - 2], raw[i * 2 + 1] - raw[i * 2 - 1]);
  }
  const total = along[count - 1];
  const points = new Float32Array(SAMPLES * 3);
  const depth = new Float32Array(SAMPLES);
  const fades = new Float32Array(SAMPLES);
  let cursor = 0;
  for (let k = 0; k < SAMPLES; k += 1) {
    const target = (k / (SAMPLES - 1)) * total;
    while (cursor < count - 2 && along[cursor + 1] < target) cursor += 1;
    const span = along[cursor + 1] - along[cursor] || 1;
    const t = clamp((target - along[cursor]) / span);
    const pu = lerp(raw[cursor * 2], raw[cursor * 2 + 2], t);
    const pv = lerp(raw[cursor * 2 + 1], raw[cursor * 2 + 3], t);
    points.set(world(pu, pv, 0.012), k * 3);
    depth[k] = rho(pu, pv);
    fades[k] = lerp(0.3, 1, 1 - smooth(0.62, 0.9, Math.hypot(pu, pv)));
  }
  // Where the path crosses each gate.
  const crossing = (level) => {
    for (let k = 1; k < SAMPLES; k += 1) {
      if (depth[k] <= level) {
        const t = (depth[k - 1] - level) / (depth[k - 1] - depth[k] || 1);
        return (k - 1 + clamp(t)) / (SAMPLES - 1);
      }
    }
    return 1;
  };
  // Stations: the rim, the three gates, the seat.
  const stations = [0, crossing(GATES[0]), crossing(GATES[1]), crossing(GATES[2]), 1];
  // How far into its last move a run is on the last gate itself.
  let through = 0.5;
  for (let step = 0; step <= 80; step += 1) {
    if (lerp(stations[2], stations[4], glide(step / 80)) >= stations[3] - 1e-5) {
      through = step / 80;
      break;
    }
  }
  return { points, fades, stations, through };
}

function buildPaths(pick) {
  const raws = [];
  for (let run = 0; run < RUNS; run += 1) {
    raws.push(descend(-2.2 + (run / RUNS) * TAU + (pick() - 0.5) * 0.07));
  }
  // Inside the last gate each run has its own seat. The seats are evenly
  // spaced and handed out in the order the paths arrive, so no two cross.
  const arrival = raws.map((raw) => turnOf(raw[raw.length - 2], raw[raw.length - 1]));
  const order = arrival.map((_, run) => run).sort((a, b) => arrival[a] - arrival[b]);
  let east = 0;
  let north = 0;
  order.forEach((run, seat) => {
    const offset = arrival[run] + SWIRL * 0.9 - (seat / RUNS) * TAU;
    east += Math.cos(offset);
    north += Math.sin(offset);
  });
  const first = Math.atan2(north, east);
  const seatOf = new Float32Array(RUNS);
  order.forEach((run, seat) => {
    seatOf[run] = first + (seat / RUNS) * TAU;
  });
  return raws.map((raw, run) => {
    const full = raw.slice();
    const from = arrival[run];
    const sweep = wrap(seatOf[run] - from);
    for (let k = 1; k <= 40; k += 1) {
      const t = k / 40;
      full.push(...atRho(lerp(GATES[2], SEATS, t), from + sweep * (1 - (1 - t) * (1 - t))));
    }
    return resample(full);
  });
}

function pointOn(path, s, target) {
  const at = clamp(s) * (SAMPLES - 1);
  const k = Math.min(SAMPLES - 2, Math.floor(at));
  const t = at - k;
  const p = path.points;
  target.set(lerp(p[k * 3], p[k * 3 + 3], t), lerp(p[k * 3 + 1], p[k * 3 + 4], t), lerp(p[k * 3 + 2], p[k * 3 + 5], t));
  return target;
}

// One quad a segment: four corners that the vertex shader places on screen.
function segmentGeometry({ a, b, s, fade, who, seed }) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(a), 3));
  geometry.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(b), 3));
  geometry.setAttribute('iS', new InstancedBufferAttribute(new Float32Array(s), 2));
  geometry.setAttribute('iFade', new InstancedBufferAttribute(new Float32Array(fade), 2));
  geometry.setAttribute('iWho', new InstancedBufferAttribute(new Float32Array(who), 1));
  if (seed) geometry.setAttribute('iSeed', new InstancedBufferAttribute(new Float32Array(seed), 1));
  geometry.instanceCount = who.length;
  return geometry;
}

// Everything about the ground that is the same for every field. `columns` is
// how fine the lattice is: finer on a wide stage, coarser on a phone, so the
// dots stay dots.
export function buildGround(columns) {
  const pick = random(0x2f6a);

  // The lattice. Rows are spaced further apart than columns, by about what the
  // tilt of the ground takes back, so that on screen it is a dot matrix.
  const rows = Math.round(columns * 0.62);
  const lattice = [];
  const shades = [];
  const normals = [];
  const sizes = [];
  const seeds = [];
  const light = new Vector3(-0.5, 0.62, 0.6).normalize();
  const tilt = RISE / RADIUS;
  const normal = new Vector3();
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= columns; i += 1) {
      const u = -1 + (2 * i) / columns;
      const v = -1 + (2 * j) / rows;
      const fade = rimFade(u, v);
      if (fade <= 0.01) continue;
      const [gu, gv] = slope(u, v);
      normal.set(-gu * tilt, 1, -gv * tilt).normalize();
      const lit = clamp(normal.dot(light));
      lattice.push(...world(u, v));
      normals.push(normal.x, normal.y, normal.z);
      // x: how brightly the slope is lit. y: what the rim leaves. z: rho.
      shades.push(0.24 + 0.76 * Math.pow(lit, 1.5), fade, rho(u, v));
      sizes.push(0.84 + 0.3 * lit);
      seeds.push(pick());
    }
  }
  const dots = new BufferGeometry();
  dots.setAttribute('position', new BufferAttribute(new Float32Array(lattice), 3));
  dots.setAttribute('aColor', new BufferAttribute(new Float32Array(shades), 3));
  dots.setAttribute('aNormal', new BufferAttribute(new Float32Array(normals), 3));
  dots.setAttribute('aSize', new BufferAttribute(new Float32Array(sizes), 1));
  dots.setAttribute('aSeed', new BufferAttribute(new Float32Array(seeds), 1));

  // Contours every fixed step of height, the way a map draws them: close
  // together where the ground is steep, far apart on a terrace.
  const contour = { a: [], b: [], s: [], fade: [], who: [] };
  for (let n = 1; n * STEP < heightOf(1.5); n += 1) {
    const level = rhoOfHeight(n * STEP);
    const strength = n % 4 === 0 ? 1 : 0.5;
    let before = atRho(level, 0);
    for (let k = 1; k <= TURNS; k += 1) {
      const next = atRho(level, (k / TURNS) * TAU);
      const from = rimFade(before[0], before[1]);
      const to = rimFade(next[0], next[1]);
      if (from > 0.01 || to > 0.01) {
        contour.a.push(...world(before[0], before[1], 0.004));
        contour.b.push(...world(next[0], next[1], 0.004));
        contour.s.push((k - 1) / TURNS, k / TURNS);
        contour.fade.push(strength * from, strength * to);
        contour.who.push(0);
      }
      before = next;
    }
  }

  // The three gates.
  const gate = { a: [], b: [], s: [], fade: [], who: [] };
  GATES.forEach((level, index) => {
    let before = atRho(level, 0);
    for (let k = 1; k <= TURNS; k += 1) {
      const next = atRho(level, (k / TURNS) * TAU);
      gate.a.push(...world(before[0], before[1], 0.02));
      gate.b.push(...world(next[0], next[1], 0.02));
      gate.s.push((k - 1) / TURNS, k / TURNS);
      gate.fade.push(1, 1);
      gate.who.push(index);
      before = next;
    }
  });

  // One path a run, in order round the rim.
  const paths = buildPaths(pick);
  const perPath = SAMPLES - 1;
  const trace = { a: [], b: [], s: [], fade: [], who: [], seed: [] };
  paths.forEach((path, run) => {
    const seed = pick();
    for (let k = 0; k < perPath; k += 1) {
      trace.a.push(path.points[k * 3], path.points[k * 3 + 1], path.points[k * 3 + 2]);
      trace.b.push(path.points[k * 3 + 3], path.points[k * 3 + 4], path.points[k * 3 + 5]);
      trace.s.push(k / perPath, (k + 1) / perPath);
      trace.fade.push(path.fades[k], path.fades[k + 1]);
      trace.who.push(run);
      trace.seed.push(seed);
    }
  });

  return {
    paths,
    dots,
    count: lattice.length / 3,
    contours: segmentGeometry(contour),
    gates: segmentGeometry(gate),
    traces: segmentGeometry(trace),
  };
}

// ---------- shaders ----------

const HOLES = 3;

// What every vertex shader here shares: where a point is on the stage in CSS
// pixels, and the step it takes to keep clear of the pointer. The step is
// parted() in fields.js, done once for each of the pointer's three followers.
const PLACE = /* glsl */ `
  uniform vec2 uBox;
  uniform vec2 uGrain;
  uniform vec3 uHole[${HOLES}];
  uniform vec4 uField;
  vec2 toPx(vec4 clip) {
    return (clip.xy / clip.w * vec2(0.5, -0.5) + 0.5) * uBox;
  }
  vec4 toClip(vec2 px, vec4 like) {
    return vec4((px / uBox - 0.5) * vec2(2.0, -2.0) * like.w, like.z, like.w);
  }
  vec2 part(vec2 px, out float shove) {
    shove = 0.0;
    for (int i = 0; i < ${HOLES}; i += 1) {
      float radius = uHole[i].z;
      if (radius > 0.5) {
        vec2 away = px - uHole[i].xy;
        float r = length(away);
        float reach = (sqrt(r * r + radius * radius) - r) * (1.0 - smoothstep(1.5 * radius, 4.0 * radius, r));
        px += (r > 0.001 ? away / r : vec2(0.0, -1.0)) * reach;
        shove = max(shove, reach / radius);
      }
    }
    return px;
  }
  // The far side of a field is a little fainter than the near side.
  float haze(float dist) {
    return 1.0 - smoothstep(uField.w + uField.z, uField.w + 13.0 * uField.z, dist);
  }
`;

// A round sprite on a canvas whose pixels may not be square. The vertex shader
// says how many CSS pixels across the disc is; the fragment shader asks where
// on the disc it is, 1 at the rim.
const SPRITE_VERTEX = /* glsl */ `
  varying vec2 vHalf;
  float sprite(float across) {
    vHalf = max(vec2(across) * uGrain * 0.5, vec2(0.5));
    return 2.0 * max(vHalf.x, vHalf.y) + 2.0;
  }
`;

const SPRITE_FRAGMENT = /* glsl */ `
  varying vec2 vHalf;
  vec2 onDisc() {
    float side = 2.0 * max(vHalf.x, vHalf.y) + 2.0;
    return (gl_PointCoord - 0.5) * side / vHalf;
  }
`;

// The lattice. Each dot is weighted by how squarely its patch of ground faces
// the eye, so ground seen edge-on does not pile up into a glare. A faint band
// of light walks down it: one level set after another, rim to minimum. A dot
// the pointer has moved takes a little of the accent.
const LATTICE_VERTEX = /* glsl */ `
  ${PLACE}
  ${SPRITE_VERTEX}
  uniform float uTime;
  uniform float uSize;
  uniform float uTwinkle;
  uniform float uBand;
  uniform vec3 uBase;
  uniform vec3 uTouch;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aNormal;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 clip = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float facing = dot(normalize(normalMatrix * aNormal), normalize(-mv.xyz));
    float weight = clamp(facing / 0.46, 0.2, 1.3);
    // The level set, drawn in from the rim to the minimum every nine seconds.
    float sweep = fract(uTime / 9.0 + uField.x);
    float level = 1.3 * (1.0 - sweep);
    float lift = smoothstep(0.0, 0.12, sweep) * (1.0 - smoothstep(0.7, 0.98, sweep));
    float band = exp(-pow((aColor.z - level) / uBand, 2.0)) * lift;
    float shove;
    vec2 px = part(toPx(clip), shove);
    gl_Position = toClip(px, clip);
    float moved = min(1.0, shove * 1.5);
    float across = uSize * aSize * (${REACH.toFixed(1)} / dist) * mix(1.0, uField.z, 0.35) * (1.0 + band * 0.16 + moved * 0.3);
    float twinkle = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (0.5 + aSeed * 1.3) + aSeed * 40.0));
    // A dot smaller than a pixel fades out; it must not shimmer.
    float grain = across * min(uGrain.x, uGrain.y);
    vAlpha = haze(dist) * twinkle * min(1.0, grain * grain) * aColor.y * weight * (aColor.x + band * 0.36 + moved * 0.3) * uField.y;
    gl_PointSize = sprite(across);
    vColor = mix(mix(uBase, vec3(1.0), band * 0.4), uTouch, moved * 0.6);
  }
`;

const LATTICE_FRAGMENT = /* glsl */ `
  ${SPRITE_FRAGMENT}
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(onDisc());
    float inner = max(0.0, 1.0 - 1.0 / min(vHalf.x, vHalf.y));
    float alpha = (1.0 - smoothstep(inner, 1.0, r)) * vAlpha;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor, alpha);
    #include <colorspace_fragment>
  }
`;

// A segment as a quad that many CSS pixels wide on screen, however far away it
// is and whatever the grain of the canvas.
const SEGMENT = /* glsl */ `
  ${PLACE}
  uniform float uWidth;
  attribute vec3 iA;
  attribute vec3 iB;
  attribute vec2 iS;
  attribute vec2 iFade;
  attribute float iWho;
  varying float vAcross;
  varying float vWide;
  varying float vS;
  varying float vFade;
  vec4 placeSegment(float width) {
    vec4 a = projectionMatrix * modelViewMatrix * vec4(iA, 1.0);
    vec4 b = projectionMatrix * modelViewMatrix * vec4(iB, 1.0);
    float shoveA;
    float shoveB;
    vec2 sa = part(toPx(a), shoveA);
    vec2 sb = part(toPx(b), shoveB);
    vec2 along = sb - sa;
    float span = length(along);
    along = span > 0.0001 ? along / span : vec2(1.0, 0.0);
    vec2 normal = vec2(-along.y, along.x);
    vWide = width * 0.5;
    // Room either side for the edge to soften in: one pixel of the canvas,
    // which is more than a CSS pixel where the canvas is stretched.
    float reach = vWide + max(1.0, 1.0 / min(uGrain.x, uGrain.y));
    vec4 here = mix(a, b, position.x);
    vec2 px = mix(sa, sb, position.x) + normal * position.y * reach;
    vAcross = position.y * reach;
    vS = mix(iS.x, iS.y, position.x);
    vFade = mix(iFade.x, iFade.y, position.x) * haze(here.w) * uField.y;
    return toClip(px, here);
  }
`;

// How much of this pixel the line covers, however thin the line.
const COVER = /* glsl */ `
  varying float vAcross;
  varying float vWide;
  float cover() {
    float w = max(fwidth(vAcross), 0.0001);
    return clamp((min(vWide, vAcross + 0.5 * w) - max(-vWide, vAcross - 0.5 * w)) / w, 0.0, 1.0);
  }
`;

const CONTOUR_VERTEX = /* glsl */ `
  ${SEGMENT}
  void main() {
    gl_Position = placeSegment(uWidth);
  }
`;

const CONTOUR_FRAGMENT = /* glsl */ `
  ${COVER}
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vFade;
  void main() {
    float alpha = uOpacity * cover() * vFade;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColor, alpha);
    #include <colorspace_fragment>
  }
`;

const TRACE_VERTEX = /* glsl */ `
  ${SEGMENT}
  uniform float uHead[RUNS];
  uniform float uReach[RUNS];
  uniform float uHeat[RUNS];
  uniform float uTone[RUNS];
  uniform float uLife[RUNS];
  attribute float iSeed;
  varying float vHead;
  varying float vReach;
  varying float vHeat;
  varying float vTone;
  varying float vLife;
  varying float vSeed;
  void main() {
    int who = int(iWho + 0.5);
    vHead = uHead[who];
    vReach = uReach[who];
    vHeat = uHeat[who];
    vTone = uTone[who];
    vLife = uLife[who];
    vSeed = iSeed;
    gl_Position = placeSegment(uWidth);
  }
`;

const TRACE_FRAGMENT = /* glsl */ `
  ${COVER}
  uniform vec3 uPlan;
  uniform vec3 uCool;
  uniform vec3 uHot;
  uniform vec3 uWarn;
  uniform float uTime;
  varying float vS;
  varying float vFade;
  varying float vHead;
  varying float vReach;
  varying float vHeat;
  varying float vTone;
  varying float vLife;
  varying float vSeed;
  void main() {
    // Travelled: a solid line. Still ahead: the plan, dotted.
    float travelled = (1.0 - smoothstep(vReach - 0.003, vReach + 0.003, vS)) * vLife;
    float plan = step(0.5, fract(vS * 110.0)) * 0.5 * (1.0 - travelled);
    // The comet behind a run that is moving.
    float behind = vHead - vS;
    float comet = behind >= 0.0 ? exp(-behind * 17.0) * vHeat * vLife : 0.0;
    // Beads of light that keep running down a finished stretch.
    float bead = pow(fract(vS * 3.0 - uTime * 0.14 + vSeed), 16.0) * travelled * 0.55;
    float lit = travelled * 0.34 + bead + comet;
    float alpha = (plan + lit) * cover() * vFade;
    if (alpha < 0.003) discard;
    vec3 colour = mix(uPlan, uCool, clamp(lit * 4.0, 0.0, 1.0));
    colour = mix(colour, mix(uHot, uWarn, vTone), clamp(comet, 0.0, 1.0));
    gl_FragColor = vec4(colour, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

const GATE_VERTEX = /* glsl */ `
  ${SEGMENT}
  uniform float uStrength[3];
  uniform float uThick[3];
  uniform float uFlash[3];
  varying float vStrength;
  varying float vFlash;
  void main() {
    int who = int(iWho + 0.5);
    vStrength = uStrength[who];
    vFlash = uFlash[who];
    gl_Position = placeSegment(uWidth * uThick[who]);
  }
`;

const GATE_FRAGMENT = /* glsl */ `
  ${COVER}
  uniform vec3 uColor;
  uniform float uTime;
  varying float vS;
  varying float vFade;
  varying float vStrength;
  varying float vFlash;
  void main() {
    // One highlight that walks slowly round each gate.
    float walk = pow(fract(vS - uTime * 0.05), 7.0);
    float alpha = (vStrength * (1.0 + walk * 1.8) + vFlash) * cover() * vFade;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColor, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// A run: a bright core with a little light round it.
const MARK_VERTEX = /* glsl */ `
  ${PLACE}
  ${SPRITE_VERTEX}
  uniform float uSize;
  attribute float aTone;
  attribute float aScale;
  attribute float aAlpha;
  varying float vTone;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 clip = projectionMatrix * mv;
    float shove;
    gl_Position = toClip(part(toPx(clip), shove), clip);
    gl_PointSize = aAlpha > 0.003 ? sprite(uSize * aScale * (${REACH.toFixed(1)} / max(0.0001, -mv.z)) * mix(1.0, uField.z, 0.5)) : 0.0;
    vTone = aTone;
    vAlpha = aAlpha * uField.y;
  }
`;

const MARK_FRAGMENT = /* glsl */ `
  ${SPRITE_FRAGMENT}
  uniform vec3 uAccent;
  uniform vec3 uWarn;
  varying float vTone;
  varying float vAlpha;
  void main() {
    float r = length(onDisc());
    float core = 1.0 - smoothstep(0.17, 0.27, r);
    float halo = exp(-r * r * 6.0) * 0.4;
    float alpha = (core + halo) * (1.0 - smoothstep(0.86, 1.0, r)) * vAlpha;
    if (alpha < 0.003) discard;
    vec3 colour = mix(mix(uAccent, uWarn, vTone), vec3(1.0), core * 0.45);
    gl_FragColor = vec4(colour, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// The ring a gate throws off when a run reaches it. It lies on the ground, so
// it is drawn as the ellipse a circle on the ground is from where the eye is.
const RIPPLE_VERTEX = /* glsl */ `
  ${PLACE}
  ${SPRITE_VERTEX}
  attribute float aAge;
  attribute float aTone;
  attribute float aScale;
  varying float vAge;
  varying float vTone;
  varying float vAcrossPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 clip = projectionMatrix * mv;
    float shove;
    gl_Position = toClip(part(toPx(clip), shove), clip);
    float grown = 1.0 - pow(1.0 - max(aAge, 0.0), 3.0);
    vAcrossPx = mix(8.0, 50.0, grown) * aScale * (${REACH.toFixed(1)} / max(0.0001, -mv.z)) * mix(1.0, uField.z, 0.5);
    gl_PointSize = aAge < 0.0 ? 0.0 : sprite(vAcrossPx);
    vAge = aAge;
    vTone = aTone;
  }
`;

const RIPPLE_FRAGMENT = /* glsl */ `
  ${SPRITE_FRAGMENT}
  uniform vec3 uAccent;
  uniform vec3 uWarn;
  uniform float uSquash;
  uniform vec4 uField;
  varying float vAge;
  varying float vTone;
  varying float vAcrossPx;
  void main() {
    vec2 p = onDisc();
    p.y /= uSquash;
    float r = length(p);
    // Distance from the ring in CSS pixels, measured on screen.
    float lean = mix(uSquash, 1.0, abs(p.x) / max(r, 0.0001));
    float off = abs(r - 0.92) * lean * vAcrossPx * 0.5;
    float line = 1.0 - smoothstep(0.35, 1.0, off);
    float alpha = line * pow(1.0 - vAge, 1.5) * 0.9 * uField.y;
    if (vAge < 0.0 || alpha < 0.003) discard;
    gl_FragColor = vec4(mix(uAccent, uWarn, vTone), alpha);
    #include <colorspace_fragment>
  }
`;

// Light added to the page behind the canvas (the kit's glow).
const GLOW = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  // A mirrored field turns its quads over: both faces are the front.
  side: DoubleSide,
  ...GLOW_BLEND,
};

const POOL = 8; // ripples a field can show at once

// ---------- the figure ----------

export default function figure(stage) {
  const { scene, camera, canvas, size, pointer, color } = stage;
  let scroller = stage.params ? stage.params.scroller : null;

  const accent = color('--fx-accent', '#c9f55e');
  const warn = color('--status-warning', '#fbb315');
  const ink = color('--fx-muted', '#a6b0bc');
  const faint = color('--fx-dim', '#8792a0');
  const hot = accent.clone().lerp(color('#ffffff'), 0.5);

  // Finer on a wide stage, coarser on a phone, so the dots stay dots: about
  // one every eight pixels across a field of the usual size.
  const columns = Math.round(clamp((6.8 * eyeAt({ width: size.width, frameHeight: size.height }).px) / 8, 50, 140));
  const ground = buildGround(columns);

  // What every material is told, held once.
  const shared = {
    uBox: { value: new Vector2(1, 1) },
    uGrain: { value: new Vector2(1, 1) },
    uHole: { value: Array.from({ length: HOLES }, () => new Vector3()) },
    uTime: { value: 0 },
  };
  const dotSize = { value: 2.4 };
  const lineWidth = { value: 1.15 };
  const contourWidth = { value: 0.6 };
  const contourOpacity = { value: 0.42 };
  const markSize = { value: 15 };

  // ---------- one field ----------

  const fields = [];
  const spot = new Vector3();

  function makeField(k) {
    const spec = fieldAt(k);
    const cast = castOf(spec);
    const scale = spec.radius / RADIUS;
    const group = new Group();
    group.scale.set(spec.mirror ? -scale : scale, scale, scale);
    group.rotation.set(spec.elevation, spec.spin, 0);
    group.visible = false;
    const uField = { value: new Vector4(spec.phase, spec.dim, scale, REACH - spec.z) };
    const common = { ...shared, uField };

    const dots = new Points(
      ground.dots,
      new ShaderMaterial({
        uniforms: {
          ...common,
          uSize: dotSize,
          uTwinkle: { value: 0.2 },
          uBand: { value: 0.042 },
          uBase: { value: ink },
          uTouch: { value: accent },
        },
        vertexShader: LATTICE_VERTEX,
        fragmentShader: LATTICE_FRAGMENT,
        ...GLOW,
      }),
    );

    const contours = new Mesh(
      ground.contours,
      new ShaderMaterial({
        uniforms: { ...common, uWidth: contourWidth, uColor: { value: faint }, uOpacity: contourOpacity },
        vertexShader: CONTOUR_VERTEX,
        fragmentShader: CONTOUR_FRAGMENT,
        ...GLOW,
      }),
    );

    const flash = new Float32Array(3);
    const gates = new Mesh(
      ground.gates,
      new ShaderMaterial({
        uniforms: {
          ...common,
          uWidth: lineWidth,
          uColor: { value: accent },
          // Outer to inner: scoped, tests written, the gate. The gate is the
          // one that decides, so it is drawn the heaviest.
          uStrength: { value: new Float32Array([0.25, 0.35, 0.75]) },
          uThick: { value: new Float32Array([1, 1, 1.4]) },
          uFlash: { value: flash },
        },
        vertexShader: GATE_VERTEX,
        fragmentShader: GATE_FRAGMENT,
        ...GLOW,
      }),
    );

    const head = new Float32Array(RUNS);
    const reach = new Float32Array(RUNS);
    const heat = new Float32Array(RUNS);
    const tone = new Float32Array(RUNS);
    const life = new Float32Array(RUNS);
    const traces = new Mesh(
      ground.traces,
      new ShaderMaterial({
        uniforms: {
          ...common,
          uWidth: lineWidth,
          uPlan: { value: ink },
          uCool: { value: accent },
          uHot: { value: hot },
          uWarn: { value: warn },
          uHead: { value: head },
          uReach: { value: reach },
          uHeat: { value: heat },
          uTone: { value: tone },
          uLife: { value: life },
        },
        defines: { RUNS },
        vertexShader: TRACE_VERTEX,
        fragmentShader: TRACE_FRAGMENT,
        ...GLOW,
      }),
    );

    const markGeometry = new BufferGeometry();
    const markPosition = new BufferAttribute(new Float32Array(RUNS * 3), 3);
    const markTone = new BufferAttribute(new Float32Array(RUNS), 1);
    const markScale = new BufferAttribute(new Float32Array(RUNS), 1);
    const markAlpha = new BufferAttribute(new Float32Array(RUNS), 1);
    markGeometry.setAttribute('position', markPosition);
    markGeometry.setAttribute('aTone', markTone);
    markGeometry.setAttribute('aScale', markScale);
    markGeometry.setAttribute('aAlpha', markAlpha);
    const marks = new Points(
      markGeometry,
      new ShaderMaterial({
        uniforms: { ...common, uSize: markSize, uAccent: { value: accent }, uWarn: { value: warn } },
        vertexShader: MARK_VERTEX,
        fragmentShader: MARK_FRAGMENT,
        ...GLOW,
      }),
    );

    const rippleGeometry = new BufferGeometry();
    const ripplePosition = new BufferAttribute(new Float32Array(POOL * 3), 3);
    const rippleAge = new BufferAttribute(new Float32Array(POOL).fill(-1), 1);
    const rippleTone = new BufferAttribute(new Float32Array(POOL), 1);
    const rippleScale = new BufferAttribute(new Float32Array(POOL), 1);
    rippleGeometry.setAttribute('position', ripplePosition);
    rippleGeometry.setAttribute('aAge', rippleAge);
    rippleGeometry.setAttribute('aTone', rippleTone);
    rippleGeometry.setAttribute('aScale', rippleScale);
    const ripples = new Points(
      rippleGeometry,
      new ShaderMaterial({
        uniforms: {
          ...common,
          uSquash: { value: Math.sin(spec.elevation) },
          uAccent: { value: accent },
          uWarn: { value: warn },
        },
        vertexShader: RIPPLE_VERTEX,
        fragmentShader: RIPPLE_FRAGMENT,
        ...GLOW,
      }),
    );

    for (const part of [dots, contours, gates, traces, marks, ripples]) {
      // The shaders move every point; three.js must not guess what is in view.
      part.frustumCulled = false;
      group.add(part);
    }
    scene.add(group);

    // When each of this field's runs crosses each gate.
    const events = ground.paths.map((path, run) => crossings(cast.again[run], path.through));

    function animate(time) {
      flash.fill(0);
      let used = 0;
      for (let run = 0; run < RUNS; run += 1) {
        const path = ground.paths[run];
        const seconds = time + cast.starts[run];
        const now = runAt(seconds, cast.again[run]);
        const from = path.stations[now.from];
        const s = lerp(from, path.stations[now.to], now.part);
        head[run] = s;
        // A run that is sent back leaves no line behind its lunge.
        reach[run] = now.lunging ? from : s;
        heat[run] = now.heat;
        tone[run] = now.tone;
        life[run] = now.life;
        pointOn(path, s, spot);
        markPosition.setXYZ(run, spot.x, spot.y + 0.02, spot.z);
        markTone.setX(run, now.tone);
        const resting = now.seated ? 0.8 : now.from === 0 ? 0.66 : 0.92;
        markScale.setX(run, now.moving ? lerp(resting, now.lunging ? 1.3 : 1.45, now.heat) : resting);
        // A seated run breathes a little, each on its own beat.
        const steady = now.seated ? 0.84 + 0.16 * Math.sin(time * 1.3 + run * 1.7) : now.from === 0 && !now.moving ? 0.55 : 0.9;
        markAlpha.setX(run, (now.moving ? 1 : steady) * now.life);

        const within = ((seconds % PERIOD) + PERIOD) % PERIOD;
        for (const event of events[run]) {
          const age = (within - event.at) / RIPPLE;
          if (age < 0 || age >= 1) continue;
          if (event.gate >= 0) {
            flash[event.gate] = Math.max(flash[event.gate], Math.pow(1 - age, 2.4) * (event.gate === 2 ? 0.6 : 0.34));
          }
          if (used >= POOL) continue;
          pointOn(path, path.stations[event.station], spot);
          ripplePosition.setXYZ(used, spot.x, spot.y + 0.03, spot.z);
          rippleAge.setX(used, age);
          rippleTone.setX(used, event.tone);
          rippleScale.setX(used, event.size);
          used += 1;
        }
      }
      for (let i = used; i < POOL; i += 1) rippleAge.setX(i, -1);
      markPosition.needsUpdate = true;
      markTone.needsUpdate = true;
      markScale.needsUpdate = true;
      markAlpha.needsUpdate = true;
      ripplePosition.needsUpdate = true;
      rippleAge.needsUpdate = true;
      rippleTone.needsUpdate = true;
      rippleScale.needsUpdate = true;
      // A slow turn, each field on its own beat.
      group.rotation.y = spec.spin + spec.sway * Math.sin(time * 0.09 + spec.phase * TAU);
    }

    return { spec, group, animate };
  }

  // ---------- the eye ----------

  let eye = eyeAt({ width: size.width, frameHeight: size.height });

  function frame(next) {
    const boxWidth = next.boxWidth || next.width;
    const boxHeight = next.boxHeight || next.height;
    eye = eyeAt({ width: next.width, frameHeight: next.height, viewHeight: boxHeight });
    camera.fov = eye.fov;
    camera.near = 1;
    camera.far = REACH + 60;
    // The canvas was made for the room as it is from inside. Seen through the
    // doorway the room is taller: the view is the same frustum cut lower, so
    // nothing moves as the room grows, and more of the ground comes into it.
    camera.setViewOffset(next.width, next.height, 0, 0, boxWidth, boxHeight);
    shared.uBox.value.set(boxWidth, boxHeight);
    shared.uGrain.value.set((next.width * next.dpr) / boxWidth, (next.height * next.dpr) / boxHeight);
    // One device pixel is a fat hairline and a thin dot on an ordinary screen,
    // and the other way round on a dense one. Keep the two in balance.
    coarse = next.dpr < 1.5;
    for (const field of fields) field.group.position.set(field.spec.x * eye.half, field.spec.y, field.spec.z);
  }
  let coarse = false;

  // Through the cab doors the whole room is shown at about a third of its
  // size, and a hairline a third as wide is no line at all. So the lines and
  // the runs are drawn heavier the smaller the stage is shown, and what
  // reaches the screen stays about the same weight.
  let shown = 1;
  let looked = -1;
  function weigh(time) {
    if (stage.reduced) return 1;
    if (Math.abs(time - looked) > 0.12) {
      looked = time;
      const seen = clamp(canvas.getBoundingClientRect().width / Math.max(1, shared.uBox.value.x), 0.25, 1);
      shown = Math.abs(seen - shown) < 0.004 ? seen : lerp(shown, seen, 0.5);
    }
    return 1 / shown;
  }

  // ---------- the pointer ----------

  // Three followers, each a little slower than the one before it, so the
  // ground opens at once under the pointer and closes behind it by degrees.
  const RADII = [56, 44, 30];
  const RATES = [22, 8, 4.5];
  const holes = RADII.map(() => ({ x: 0, y: 0 }));
  let presence = 0;

  function follow(delta, heavier) {
    const box = shared.uBox.value;
    const x = ((pointer.targetX + 1) / 2) * box.x;
    const y = ((pointer.targetY + 1) / 2) * box.y;
    const there = pointer.active && !stage.reduced;
    if (presence < 0.02 && there) {
      // The pointer has just come in: the ground opens where it is, and does
      // not sweep over from wherever it last was.
      for (const hole of holes) {
        hole.x = x;
        hole.y = y;
      }
    }
    presence += ((there ? 1 : 0) - presence) * (1 - Math.exp(-delta * (there ? 7 : 3.5)));
    let lead = { x, y };
    holes.forEach((hole, index) => {
      const ease = 1 - Math.exp(-delta * RATES[index]);
      hole.x += (lead.x - hole.x) * ease;
      hole.y += (lead.y - hole.y) * ease;
      lead = hole;
      const radius = presence < 0.01 ? 0 : RADII[index] * presence * Math.pow(heavier, 0.7);
      shared.uHole.value[index].set(hole.x, hole.y, radius);
    });
  }

  // ---------- one moment ----------

  function update(time, delta = 0) {
    const top = scroller ? scroller.scrollTop : 0;
    const pageHeight = scroller ? scroller.scrollHeight : size.height;
    const box = shared.uBox.value;
    eye = eyeAt({ width: size.width, frameHeight: size.height, viewHeight: box.y, scrollTop: top });
    camera.position.set(0, eye.axis, REACH);

    const wanted = fieldsFor({ width: size.width, frameHeight: size.height, viewHeight: box.y, pageHeight });
    while (fields.length < wanted) {
      const field = makeField(fields.length);
      field.group.position.set(field.spec.x * eye.half, field.spec.y, field.spec.z);
      fields.push(field);
    }
    for (const field of fields) {
      const visible = field.spec.k < wanted && inView(field.spec, eye);
      field.group.visible = visible;
      if (visible) field.animate(time);
    }

    const heavier = weigh(time);
    follow(delta, heavier);
    lineWidth.value = 1.15 * Math.pow(heavier, 0.85);
    contourWidth.value = (coarse ? 1 : 0.6) * Math.pow(heavier, 0.85);
    contourOpacity.value = coarse ? 0.3 : 0.42;
    markSize.value = 15 * Math.pow(heavier, 0.6);
    dotSize.value = (coarse ? 2.9 : 2.4) * Math.pow(heavier, 0.3);
    shared.uTime.value = time;
  }

  return {
    // A moment with a run on its way down in the field beside the headline.
    still: 12,
    resize: frame,
    update,
    setParams(next) {
      scroller = next ? next.scroller : null;
    },
  };
}
