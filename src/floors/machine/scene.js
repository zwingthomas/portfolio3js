// The hoist, drawn in light: a traction wheel with the car hanging from one
// side and the counterweight from the other, on a shaft with one stop a floor.
//
// It is a working model, not the car you rode. What is real in it: every ride
// runs on the lift's own phase timings and easing curves (hoistPlan.js plans
// each leg with the same branches the lift takes). Left alone the model tours
// the building; `params.call` sends it to a stop, and it answers the way the
// real lift does, by finishing the step in hand first. With reduced motion a
// call is a cut. The wheel's size is chosen so that one floor of
// rope turns it by exactly one notch of the cab's lever, which makes a full
// turn one trip up the building. Each row of lamps is that floor's code from
// the directory.
//
// The two wings are strip charts receding into the past. The left one is the
// car: its height, a line that splits in two while the doors are open, and a
// white trace while the visitor is out in the room. The right one is the
// counterweight, which is the same ride upside down.
import {
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector2,
} from 'three';
import { FLOORS } from '../../building/floors.js';
import { GLOW_BLEND, TAU, clamp, dots, lerp } from '../../shared/stage/kit.js';
import {
  AXLE,
  CAR,
  CAR_X,
  DOOR,
  EDGE,
  FRAME,
  LEFT,
  MID,
  NOTCH,
  PIT,
  R,
  RAIL,
  RIGHT,
  SLAB,
  SLAB_TOP,
  STOPS,
  TOP,
  WEIGHT,
  WEIGHT_RAIL,
  WEIGHT_X,
  WING_GAP,
  stageHalf,
  weightAt,
  wingsFor,
} from './hoistGeometry.js';
import { createTimeline, stillMoment } from './hoistPlan.js';

// ---------- the drawing ----------

const ROPES = [-0.09, 0, 0.09];
const ARC = 44;
// Where the visitor stands when they are out of the cab.
const LANDING = { x: -1.2, y: 0.03, z: 0.55 };

// The wings: how fast the past recedes at most (floors a second) and how much
// of it is kept.
const SPEED = 1.25;
const HISTORY = 20;
const LINE_MS = 1000 / 30;
const LINE_COUNT = Math.round((HISTORY * 1000) / LINE_MS);
const DOT_MS = 1000 / 12;
const DOT_COUNT = Math.round((HISTORY * 1000) / DOT_MS);
const DOOR_GAP = 0.1;
const VISIT_LIFT = 0.24;

// Line weights, in CSS pixels, as a draughtsman keeps them: thin for
// construction, firm for what is there, bold for what moves.
const HAIR = 0.55;
const FINE = 0.8;
const FIRM = 1.15;
const BOLD = 1.5;

// ---------- strokes ----------

// A WebGL line is one device pixel wide whatever the screen, which is a fine
// hairline on a laptop and nearly nothing on a phone. So every stroke here is
// a thin rectangle instead: one instance a segment, widened in the vertex
// shader to a width given in CSS pixels, with its edges and ends smoothed in
// the fragment shader. Segments of one path meet without a seam or a bead.
// On top of that: an optional dash pattern, and round beads of light that sit
// still on the stroke unless told to move.
const STROKE_VERTEX = /* glsl */ `
  uniform vec2 uResolution;
  uniform float uWidth;
  uniform float uNear;
  uniform float uFar;
  attribute vec3 aA;
  attribute vec3 aB;
  attribute vec2 aFade;
  attribute vec2 aAlong;
  flat varying vec2 vA;
  flat varying vec2 vB;
  flat varying vec2 vFade;
  flat varying vec2 vAlong;
  void main() {
    vec4 viewA = modelViewMatrix * vec4(aA, 1.0);
    vec4 viewB = modelViewMatrix * vec4(aB, 1.0);
    vec4 clipA = projectionMatrix * viewA;
    vec4 clipB = projectionMatrix * viewB;
    vec2 a = (clipA.xy / clipA.w * 0.5 + 0.5) * uResolution;
    vec2 b = (clipB.xy / clipB.w * 0.5 + 0.5) * uResolution;
    vec2 along = b - a;
    float len = length(along);
    if (len < 0.02) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    along /= len;
    vec2 across = vec2(-along.y, along.x);
    vec2 corner = mix(a, b, position.x) + along * (position.x * 2.0 - 1.0) + across * position.y * (uWidth * 0.5 + 1.0);
    vec4 clip = mix(clipA, clipB, position.x);
    gl_Position = vec4((corner / uResolution * 2.0 - 1.0) * clip.w, clip.z, clip.w);
    vA = a;
    vB = b;
    vFade = aFade * (1.0 - smoothstep(vec2(uNear), vec2(uFar), vec2(-viewA.z, -viewB.z)));
    vAlong = aAlong;
  }
`;

const STROKE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uPulseColor;
  uniform float uTime;
  uniform float uWidth;
  uniform float uOpacity;
  uniform float uPulse;
  uniform float uFrequency;
  uniform float uSpeed;
  uniform float uSharp;
  uniform float uDash;
  uniform float uDuty;
  uniform float uDot;
  flat varying vec2 vA;
  flat varying vec2 vB;
  flat varying vec2 vFade;
  flat varying vec2 vAlong;
  void main() {
    vec2 span = vB - vA;
    float len = length(span);
    vec2 dir = span / len;
    vec2 p = gl_FragCoord.xy - vA;
    float s = dot(p, dir);
    float d = abs(dot(p, vec2(-dir.y, dir.x)));
    // How much of this pixel the stroke covers, across it and at its ends.
    float cover = clamp(uWidth * 0.5 + 0.5 - d, 0.0, 1.0) * clamp(min(s, len - s) + 0.5, 0.0, 1.0);
    float h = clamp(s / len, 0.0, 1.0);
    float x = mix(vAlong.x, vAlong.y, h);
    float lit = 1.0;
    if (uDash > 0.0) {
      float q = fract(x * uDash);
      float w = max(0.0005, abs(vAlong.y - vAlong.x) / len * uDash);
      lit = smoothstep(0.0, w, q) * (1.0 - smoothstep(uDuty, uDuty + w, q));
      lit = max(lit, uDot * (1.0 - smoothstep(0.03, 0.03 + w, abs(q - (uDuty + 1.0) * 0.5))));
    }
    float bead = 0.0;
    if (uPulse > 0.0) {
      float q = fract(x * uFrequency - uTime * uSpeed) - 0.5;
      bead = exp(-q * q * uSharp * uSharp);
    }
    float rest = uOpacity * lit;
    float alpha = (rest + uPulse * bead) * mix(vFade.x, vFade.y, h) * cover;
    if (alpha < 0.003) discard;
    vec3 tint = mix(uColor, uPulseColor, clamp(uPulse * bead / max(0.0001, rest + uPulse * bead), 0.0, 1.0));
    gl_FragColor = vec4(tint, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// `positions` holds two points a segment, `alphas` and `t` two numbers a
// segment (one for each end). All three can be written to afterwards; call
// touch() when they have been.
function strokes({
  positions,
  alphas,
  t,
  color,
  pulseColor,
  width = HAIR,
  opacity = 0.5,
  pulse = 0,
  frequency = 1,
  speed = 0,
  sharp = 8,
  dash = 0,
  duty = 0.5,
  dot = 0,
}) {
  const count = positions.length / 6;
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  const ends = new InstancedInterleavedBuffer(positions, 6, 1);
  geometry.setAttribute('aA', new InterleavedBufferAttribute(ends, 3, 0));
  geometry.setAttribute('aB', new InterleavedBufferAttribute(ends, 3, 3));
  const fade = new InstancedBufferAttribute(alphas || new Float32Array(count * 2).fill(1), 2);
  const along = new InstancedBufferAttribute(t || new Float32Array(count * 2), 2);
  geometry.setAttribute('aFade', fade);
  geometry.setAttribute('aAlong', along);
  geometry.instanceCount = count;
  const material = new ShaderMaterial({
    uniforms: {
      uResolution: { value: new Vector2(1, 1) },
      uWidth: { value: width },
      uNear: { value: 1e5 },
      uFar: { value: 1e5 + 1 },
      uTime: { value: 0 },
      uColor: { value: color },
      uPulseColor: { value: pulseColor || color },
      uOpacity: { value: opacity },
      uPulse: { value: pulse },
      uFrequency: { value: frequency },
      uSpeed: { value: speed },
      uSharp: { value: sharp },
      uDash: { value: dash },
      uDuty: { value: duty },
      uDot: { value: dot },
    },
    vertexShader: STROKE_VERTEX,
    fragmentShader: STROKE_FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
    // Light added to the floor behind the canvas: the kit's 'glow'.
    ...GLOW_BLEND,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.userData.weight = width;
  mesh.userData.touch = () => {
    ends.needsUpdate = true;
    fade.needsUpdate = true;
    along.needsUpdate = true;
  };
  return mesh;
}

// Collects straight segments. `t` runs along each stroke in floors, so a dash
// pattern keeps its length whatever the stroke's.
function sketch() {
  const positions = [];
  const alphas = [];
  const t = [];
  const api = {
    line(ax, ay, az, bx, by, bz, alpha = 1, from = 0) {
      const length = Math.hypot(bx - ax, by - ay, bz - az);
      positions.push(ax, ay, az, bx, by, bz);
      alphas.push(alpha, alpha);
      t.push(from, from + length);
      return from + length;
    },
    path(points, { closed = false, alpha = 1 } = {}) {
      let along = 0;
      const count = closed ? points.length : points.length - 1;
      for (let i = 0; i < count; i += 1) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        along = api.line(a[0], a[1], a[2], b[0], b[1], b[2], alpha, along);
      }
      return api;
    },
    ring(cx, cy, z, radius, { steps = 120, alpha = 1, from = 0, to = TAU } = {}) {
      const points = [];
      for (let i = 0; i <= steps; i += 1) {
        const angle = from + ((to - from) * i) / steps;
        points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, z]);
      }
      return api.path(points, { alpha });
    },
    rect(x0, y0, x1, y1, z, alpha = 1) {
      return api.path(
        [
          [x0, y0, z],
          [x1, y0, z],
          [x1, y1, z],
          [x0, y1, z],
        ],
        { closed: true, alpha },
      );
    },
    // A box drawn the way a draughtsman would: the near face firm, the far
    // face faint, the edges between them in between.
    box(x0, y0, z0, x1, y1, z1, alpha = 1) {
      api.rect(x0, y0, x1, y1, z1, alpha);
      api.rect(x0, y0, x1, y1, z0, alpha * 0.4);
      for (const [x, y] of [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ]) {
        api.line(x, y, z0, x, y, z1, alpha * 0.6);
      }
      return api;
    },
    make(options) {
      return strokes({
        positions: new Float32Array(positions),
        alphas: new Float32Array(alphas),
        t: new Float32Array(t),
        ...options,
      });
    },
  };
  return api;
}

// Collects dots of several colours and sizes for one cloud.
function scatter() {
  const positions = [];
  const colors = [];
  const sizes = [];
  return {
    get count() {
      return sizes.length;
    },
    add(x, y, z, tint, size = 1, strength = 1) {
      positions.push(x, y, z);
      colors.push(tint.r * strength, tint.g * strength, tint.b * strength);
      sizes.push(size);
    },
    make(options) {
      return dots({
        positions: new Float32Array(positions),
        colors: new Float32Array(colors),
        sizes: new Float32Array(sizes),
        mode: 'glow',
        ...options,
      });
    },
  };
}

export default function figure(context) {
  const { scene, camera, renderer, pointer, color, params } = context;
  const blue = color('--mr-accent', '#7ab8ff');
  const amber = color('--mr-warn', '#f2c661');
  const ink = color('--mr-ink', '#e7ecf3');
  const pale = color('--mr-ink-2', '#c5cedb');
  const grey = color('--mr-muted', '#8f9cad');

  // The model's past is kept for as long as a wing can still draw it, and a
  // little longer.
  const timeline = createTimeline({ past: (HISTORY + 2) * 1000 });
  const still = stillMoment(timeline.tour) / 1000;

  // Everything hangs off a pivot at the middle of the drawing, so the whole
  // thing can turn a few degrees and show that it has depth.
  const pivot = new Group();
  const world = new Group();
  world.position.set(-FRAME.x, -FRAME.y, 0);
  pivot.add(world);
  scene.add(pivot);

  // What has to be told about the stage when it changes size: every stroke
  // (its width is in pixels), every cloud of dots (so is its size), and the
  // parts of the wings, which fade with distance.
  const pens = [];
  const clouds = [];
  const fading = [];
  const timed = [];
  const stroke = (mesh) => {
    pens.push(mesh);
    return mesh;
  };
  const cloud = (object, base) => {
    clouds.push([object.material, base]);
    return object;
  };

  // ---------- the shaft ----------

  {
    const rails = sketch();
    for (const x of [CAR_X - RAIL, CAR_X + RAIL]) rails.line(x, PIT, 0, x, SLAB, 0, 1);
    for (const x of [WEIGHT_X - WEIGHT_RAIL, WEIGHT_X + WEIGHT_RAIL]) rails.line(x, PIT, 0, x, SLAB, 0, 0.72);
    // The machine room floor, with a hole for each set of ropes.
    const gaps = [LEFT - 0.24, CAR_X - 0.17, CAR_X + 0.17, WEIGHT_X - 0.17, WEIGHT_X + 0.17, RIGHT + 0.24];
    for (let i = 0; i < gaps.length; i += 2) rails.rect(gaps[i], SLAB, gaps[i + 1], SLAB_TOP, 0, 1);
    rails.line(LEFT - 0.24, PIT, 0, RIGHT + 0.24, PIT, 0, 1);
    world.add(stroke(rails.make({ color: grey, opacity: 0.62, width: FINE })));

    const detail = sketch();
    for (let i = 0; i < STOPS; i += 1) {
      // Sills, where the car's floor has to stop, and a tick at each row of lamps.
      detail.line(CAR_X - RAIL, i, 0, CAR_X - RAIL + 0.13, i, 0, 1);
      detail.line(CAR_X + RAIL, i, 0, CAR_X + RAIL - 0.13, i, 0, 1);
      detail.line(CAR_X + RAIL, i + MID, 0, CAR_X + RAIL + 0.17, i + MID, 0, 0.8);
      detail.line(WEIGHT_X - WEIGHT_RAIL, i + MID, 0, WEIGHT_X - WEIGHT_RAIL - 0.17, i + MID, 0, 0.8);
      // The landing a visitor steps out onto.
      detail.path(
        [
          [LEFT - 0.05, i, 0.14],
          [LANDING.x - 0.42, i, 0.14],
          [LANDING.x - 0.42, i, 0.96],
          [LEFT - 0.05, i, 0.96],
        ],
        { closed: true, alpha: 0.4 },
      );
    }
    // The pit, hatched the way a drawing marks solid ground.
    for (let x = LEFT - 0.1; x < RIGHT + 0.22; x += 0.22) detail.line(x, PIT, 0, x - 0.13, PIT - 0.13, 0, 0.8);
    // What the wheel stands on.
    detail.path(
      [
        [R - 0.66, SLAB_TOP, -0.3],
        [R, AXLE, -0.3],
        [R + 0.66, SLAB_TOP, -0.3],
      ],
      { alpha: 0.6 },
    );
    world.add(stroke(detail.make({ color: grey, opacity: 0.5, width: HAIR })));

    const d = scatter();
    for (let i = 0; i < STOPS; i += 1) {
      d.add(CAR_X - RAIL, i + MID, 0, pale, 2, 0.9);
      d.add(CAR_X + RAIL, i + MID, 0, grey, 1.6, 0.8);
      d.add(WEIGHT_X - WEIGHT_RAIL, i + MID, 0, grey, 1.6, 0.8);
      d.add(WEIGHT_X + WEIGHT_RAIL, i + MID, 0, pale, 2, 0.9);
    }
    world.add(cloud(d.make({ size: 1 }), 1));
  }

  // ---------- floor codes: the cab's lamps, one row a floor ----------

  const lamps = scatter();
  const lampBits = [];
  const lampWidth = FLOORS[0].code.length;
  for (let i = 0; i < STOPS; i += 1) {
    const code = FLOORS[i].code;
    for (let b = 0; b < lampWidth; b += 1) {
      const on = code[b] === '1';
      lampBits.push(on);
      lamps.add(R + (b - (lampWidth - 1) / 2) * 0.27, i + MID, 0, grey, on ? 3.3 : 1.7, 1);
    }
  }
  const lampCloud = cloud(lamps.make({ size: 1 }), 1);
  world.add(lampCloud);
  const lampColors = lampCloud.geometry.attributes.aColor;

  // ---------- the wheel ----------

  {
    // The part that does not turn: a detent for every notch, finer marks
    // between them, centre lines and the pointer at the top.
    const ticks = sketch();
    for (let i = 0; i < STOPS * 4; i += 1) {
      const angle = TAU / 4 + (i / 4) * NOTCH;
      const long = i % 4 === 0;
      const from = R + 0.16;
      const to = R + (long ? 0.36 : 0.22);
      const y = AXLE + Math.sin(angle) * to;
      if (y < SLAB_TOP + 0.08) continue;
      ticks.line(R + Math.cos(angle) * from, AXLE + Math.sin(angle) * from, 0.14, R + Math.cos(angle) * to, y, 0.14, long ? 1 : 0.6);
    }
    ticks.path(
      [
        [R - 0.1, AXLE + R + 0.58, 0.14],
        [R, AXLE + R + 0.42, 0.14],
        [R + 0.1, AXLE + R + 0.58, 0.14],
      ],
      { closed: true, alpha: 1 },
    );
    world.add(stroke(ticks.make({ color: pale, opacity: 0.6, width: HAIR })));

    const centre = sketch();
    centre.line(-0.66, AXLE, 0.14, 2 * R + 0.66, AXLE, 0.14, 1);
    centre.line(R, SLAB_TOP + 0.02, 0.14, R, AXLE + R + 0.36, 0.14, 1);
    world.add(stroke(centre.make({ color: grey, opacity: 0.36, width: HAIR, dash: 2.4, duty: 0.6, dot: 1 })));
  }

  const rotor = new Group();
  rotor.position.set(R, AXLE, 0);
  world.add(rotor);
  let hub;
  {
    const inner = R - 0.1;
    const mark = (k, radius = inner) => {
      const angle = TAU / 4 + k * NOTCH;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    };
    // Flange and groove, on both faces of the wheel.
    const rim = sketch();
    rim.ring(0, 0, 0.14, R + 0.085, { alpha: 1 });
    rim.ring(0, 0, 0.14, R * 0.2, { steps: 48, alpha: 1 });
    rotor.add(stroke(rim.make({ color: pale, opacity: 0.7, width: FIRM })));
    const back = sketch();
    back.ring(0, 0, 0.14, inner, { alpha: 0.9 });
    back.ring(0, 0, -0.14, R + 0.085, { alpha: 0.55 });
    rotor.add(stroke(back.make({ color: pale, opacity: 0.42, width: HAIR })));

    // Inside it, the stops joined three ways: neighbours (the many-sided
    // drum), every second stop, and every fourth, which crosses near the hub
    // and does the work of spokes.
    const drum = sketch();
    const web = sketch();
    for (let k = 0; k < STOPS; k += 1) {
      const [ax, ay] = mark(k);
      const [bx, by] = mark(k + 1);
      const [cx, cy] = mark(k + 2);
      const [dx, dy] = mark(k + 4);
      drum.line(ax, ay, 0.14, bx, by, 0.14, 1);
      web.line(ax, ay, 0.14, cx, cy, 0.14, 0.62);
      web.line(ax, ay, 0.14, dx, dy, 0.14, 1);
      // The wheel has thickness: tie the two faces together at each stop.
      const [ex, ey] = mark(k, R + 0.085);
      web.line(ex, ey, -0.14, ex, ey, 0.14, 1);
    }
    rotor.add(stroke(drum.make({ color: blue, opacity: 0.72, width: FINE })));
    rotor.add(stroke(web.make({ color: blue, opacity: 0.4, width: HAIR })));

    const d = scatter();
    const fine = STOPS * 8;
    for (let i = 0; i < fine; i += 1) {
      if (i % 8 === 0) continue;
      const angle = TAU / 4 + (i * TAU) / fine;
      d.add(Math.cos(angle) * inner, Math.sin(angle) * inner, 0.14, pale, i % 4 === 0 ? 1.9 : 1.4, 0.85);
    }
    for (let k = 0; k < STOPS; k += 1) {
      const [x, y] = mark(k);
      d.add(x, y, 0.14, k === 0 ? amber : ink, k === 0 ? 4.4 : 3.5, 1);
      const [hx, hy] = mark(k + 0.5, R * 0.2);
      d.add(hx, hy, 0.14, pale, 1.6, 0.9);
    }
    d.add(0, 0, 0.14, ink, 3.2, 1);
    rotor.add(cloud(d.make({ size: 1 }), 1));

    // A little light at the axle.
    const glow = scatter();
    glow.add(0, 0, 0.14, blue, 1, 1);
    hub = cloud(glow.make({ size: 46, soft: 1, opacity: 0.16 }), 46);
    rotor.add(hub);
  }

  // ---------- the ropes ----------

  const ropeSegments = ROPES.length * (ARC + 2);
  const ropePositions = new Float32Array(ropeSegments * 6);
  const ropeT = new Float32Array(ropeSegments * 2);
  const ropeAlphas = new Float32Array(ropeSegments * 2);
  ROPES.forEach((z, r) => {
    const base = r * (ARC + 2) * 2;
    for (let i = 0; i < (ARC + 2) * 2; i += 1) ropeAlphas[base + i] = z === 0 ? 1 : 0.6;
  });
  const ropes = stroke(
    strokes({
      positions: ropePositions,
      alphas: ropeAlphas,
      t: ropeT,
      color: pale,
      pulseColor: blue,
      width: FINE,
      opacity: 0.42,
      pulse: 0.9,
      frequency: 0.5,
      speed: 0.04,
      sharp: 8,
    }),
  );
  timed.push(ropes.material);
  world.add(ropes);

  function layRopes(carTop, weightTop) {
    const lift = AXLE - carTop;
    let p = 0;
    let q = 0;
    const put = (ax, ay, bx, by, z, ta, tb) => {
      ropePositions[p] = ax;
      ropePositions[p + 1] = ay;
      ropePositions[p + 2] = z;
      ropePositions[p + 3] = bx;
      ropePositions[p + 4] = by;
      ropePositions[p + 5] = z;
      ropeT[q] = ta;
      ropeT[q + 1] = tb;
      p += 6;
      q += 2;
    };
    for (const z of ROPES) {
      put(CAR_X + z * 0.7, carTop, CAR_X, AXLE, z, 0, lift);
      for (let i = 0; i < ARC; i += 1) {
        const a = (i / ARC) * Math.PI;
        const b = ((i + 1) / ARC) * Math.PI;
        put(R - Math.cos(a) * R, AXLE + Math.sin(a) * R, R - Math.cos(b) * R, AXLE + Math.sin(b) * R, z, lift + a * R, lift + b * R);
      }
      const end = lift + Math.PI * R;
      put(WEIGHT_X, AXLE, WEIGHT_X + z * 0.7, weightTop, z, end, end + AXLE - weightTop);
    }
    ropes.userData.touch();
  }

  // ---------- the car ----------

  const car = new Group();
  world.add(car);
  const leaves = [new Group(), new Group()];
  let cabin;
  let visitor;
  {
    const hw = CAR.w / 2;
    const hd = CAR.d / 2;
    // The face you look at, drawn bold; the rest of the box behind it.
    const face = sketch();
    face.rect(-hw, 0, hw, CAR.h, hd, 1);
    face.line(-hw, MID, 0, -RAIL, MID, 0, 1);
    car.add(stroke(face.make({ color: blue, opacity: 1, width: BOLD })));

    const body = sketch();
    body.rect(-hw, 0, hw, CAR.h, -hd, 0.5);
    for (const x of [-hw, hw]) {
      for (const y of [0, CAR.h]) body.line(x, y, -hd, x, y, hd, 0.72);
    }
    // Door frame, crosshead and guide shoes.
    body.line(-DOOR.half, 0, hd, -DOOR.half, DOOR.h, hd, 0.9);
    body.line(DOOR.half, 0, hd, DOOR.half, DOOR.h, hd, 0.9);
    body.line(-DOOR.half, DOOR.h, hd, DOOR.half, DOOR.h, hd, 0.9);
    body.line(-hw, CAR.h, 0, hw, CAR.h, 0, 0.8);
    for (const y of [0.07, CAR.h - 0.07]) {
      body.line(-hw, y, 0, -RAIL, y, 0, 1);
      body.line(hw, y, 0, RAIL, y, 0, 1);
    }
    car.add(stroke(body.make({ color: blue, opacity: 0.8, width: FINE })));

    leaves.forEach((leaf, index) => {
      const side = index === 0 ? -1 : 1;
      const l = sketch();
      l.rect(side * 0.012, 0.012, side * DOOR.half, DOOR.h - 0.012, hd + 0.012, 1);
      l.line(side * DOOR.half * 0.5, 0.012, hd + 0.012, side * DOOR.half * 0.5, DOOR.h - 0.012, hd + 0.012, 0.55);
      leaf.add(stroke(l.make({ color: pale, opacity: 0.78, width: FINE })));
      car.add(leaf);
    });

    const d = scatter();
    for (const x of [-hw, hw]) {
      for (const y of [0, CAR.h]) {
        d.add(x, y, hd, ink, 2.9, 1);
        d.add(x, y, -hd, blue, 1.9, 0.85);
      }
    }
    car.add(cloud(d.make({ size: 1 }), 1));

    // The room's light, let in when the doors part.
    const light = scatter();
    light.add(0, DOOR.h * 0.52, hd * 0.6, ink, 1, 1);
    cabin = cloud(light.make({ size: 24, soft: 1, opacity: 0 }), 24);
    car.add(cabin);

    // The nib on the rail, a faint light around the car, and the visitor.
    const nib = scatter();
    nib.add(-RAIL, MID, 0, blue, 1, 1);
    car.add(cloud(nib.make({ size: 6, soft: 0.6 }), 6));
    const aura = scatter();
    aura.add(0, MID, 0, blue, 1, 1);
    car.add(cloud(aura.make({ size: 84, soft: 1, opacity: 0.085 }), 84));

    const person = scatter();
    person.add(0, 0, 0, ink, 1, 1);
    visitor = cloud(person.make({ size: 4.8, soft: 0.5 }), 4.8);
    car.add(visitor);
  }

  // ---------- the counterweight ----------

  const weight = new Group();
  weight.position.x = WEIGHT_X;
  world.add(weight);
  {
    const hw = WEIGHT.w / 2;
    const hd = WEIGHT.d / 2;
    const face = sketch();
    face.rect(-hw, 0, hw, WEIGHT.h, hd, 1);
    face.line(hw, WEIGHT.h / 2, 0, WEIGHT_RAIL, WEIGHT.h / 2, 0, 1);
    weight.add(stroke(face.make({ color: amber, opacity: 0.9, width: FIRM })));

    const body = sketch();
    body.rect(-hw, 0, hw, WEIGHT.h, -hd, 0.5);
    for (const x of [-hw, hw]) {
      for (const y of [0, WEIGHT.h]) body.line(x, y, -hd, x, y, hd, 0.72);
    }
    for (let y = 0.13; y < WEIGHT.h - 0.05; y += 0.13) body.line(-hw, y, hd, hw, y, hd, 0.7);
    for (const y of [0.07, WEIGHT.h - 0.07]) {
      body.line(-hw, y, 0, -WEIGHT_RAIL, y, 0, 1);
      body.line(hw, y, 0, WEIGHT_RAIL, y, 0, 1);
    }
    weight.add(stroke(body.make({ color: amber, opacity: 0.6, width: HAIR })));

    const d = scatter();
    for (const x of [-hw, hw]) {
      for (const y of [0, WEIGHT.h]) d.add(x, y, hd, amber, 2.5, 1);
    }
    weight.add(cloud(d.make({ size: 1 }), 1));

    const nib = scatter();
    nib.add(WEIGHT_RAIL, WEIGHT.h / 2, 0, amber, 1, 1);
    weight.add(cloud(nib.make({ size: 5.4, soft: 0.6 }), 5.4));
  }

  // ---------- the wings ----------

  // How fast the past recedes on this stage: slower where there is less room.
  let flow = SPEED;

  function wing({ side, tint, strength, split }) {
    const group = new Group();
    group.position.x = side < 0 ? LEFT : RIGHT;
    world.add(group);
    const reach = SPEED * HISTORY;
    const fades = (object) => {
      fading.push(object.material);
      return object;
    };

    // The staff: one line a floor.
    const staff = sketch();
    const pieces = 16;
    for (let i = 0; i < STOPS; i += 1) {
      for (let j = 0; j < pieces; j += 1) {
        staff.line((side * reach * j) / pieces, i + MID, 0, (side * reach * (j + 1)) / pieces, i + MID, 0, 1);
      }
    }
    group.add(fades(stroke(staff.make({ color: grey, opacity: 0.34, width: HAIR }))));

    // A bar across it for every second, and a dot where the two meet.
    const seconds = HISTORY + 1;
    const bars = fades(stroke(strokes({ positions: new Float32Array(seconds * 6), color: grey, opacity: 0.17, width: HAIR })));
    group.add(bars);
    const beat = fades(
      dots({
        positions: new Float32Array(seconds * STOPS * 3),
        color: pale,
        size: 1.9,
        opacity: 0.9,
        twinkle: 0.4,
        mode: 'glow',
      }),
    );
    cloud(beat, 1.9);
    timed.push(beat.material);
    group.add(beat);

    // The strobe: a dot left where the car was, twelve times a second, so
    // their spacing is its speed.
    const strobe = fades(
      dots({ positions: new Float32Array(DOT_COUNT * 3), color: tint, size: 2.1, opacity: strength, mode: 'glow' }),
    );
    cloud(strobe, 2.1);
    group.add(strobe);

    const lanes = split ? 2 : 1;
    const trace = fades(
      stroke(strokes({ positions: new Float32Array(LINE_COUNT * lanes * 6), color: tint, opacity: 0.62 * strength, width: FIRM })),
    );
    group.add(trace);

    let visit = null;
    if (split) {
      visit = fades(
        stroke(
          strokes({
            positions: new Float32Array(LINE_COUNT * 6),
            alphas: new Float32Array(LINE_COUNT * 2),
            color: ink,
            opacity: 0.8,
            width: FINE,
          }),
        ),
      );
      group.add(visit);
    }

    const height = (ms) => (side < 0 ? timeline.car(ms) : TOP - timeline.car(ms)) + MID;
    const barEnds = bars.geometry.attributes.aA.data.array;
    const beats = beat.geometry.attributes.position;
    const marks = strobe.geometry.attributes.position;
    const path = trace.geometry.attributes.aA.data.array;
    const lifted = visit ? visit.geometry.attributes.aA.data.array : null;
    const shown = visit ? visit.geometry.attributes.aFade.array : null;

    return {
      group,
      update(now) {
        const drift = (side * flow) / 1000;

        const second = Math.floor(now / 1000);
        let p = 0;
        for (let j = 0; j < seconds; j += 1) {
          const x = drift * (now - (second - j) * 1000);
          barEnds[j * 6] = x;
          barEnds[j * 6 + 1] = MID;
          barEnds[j * 6 + 2] = 0;
          barEnds[j * 6 + 3] = x;
          barEnds[j * 6 + 4] = TOP + MID;
          barEnds[j * 6 + 5] = 0;
          for (let i = 0; i < STOPS; i += 1) {
            beats.array[p] = x;
            beats.array[p + 1] = i + MID;
            beats.array[p + 2] = 0;
            p += 3;
          }
        }
        bars.userData.touch();
        beats.needsUpdate = true;

        const newest = Math.floor(now / DOT_MS);
        for (let k = 0; k < DOT_COUNT; k += 1) {
          const at = (newest - k) * DOT_MS;
          marks.array[k * 3] = drift * (now - at);
          marks.array[k * 3 + 1] = height(at);
          marks.array[k * 3 + 2] = 0;
        }
        marks.needsUpdate = true;

        // The trace itself. It starts at this instant and then steps back
        // through moments fixed in time, so it flows instead of shimmering.
        const first = Math.floor(now / LINE_MS);
        let x0 = 0;
        let y0 = height(now);
        let g0 = split ? timeline.door(now) * DOOR_GAP : 0;
        let v0 = split ? 1 - timeline.cam(now) : 0;
        for (let k = 0; k < LINE_COUNT; k += 1) {
          const at = (first - k) * LINE_MS;
          const x1 = drift * (now - at);
          const y1 = height(at);
          const g1 = split ? timeline.door(at) * DOOR_GAP : 0;
          const o = k * lanes * 6;
          path[o] = x0;
          path[o + 1] = y0 + g0;
          path[o + 2] = 0;
          path[o + 3] = x1;
          path[o + 4] = y1 + g1;
          path[o + 5] = 0;
          if (split) {
            path[o + 6] = x0;
            path[o + 7] = y0 - g0;
            path[o + 8] = 0;
            path[o + 9] = x1;
            path[o + 10] = y1 - g1;
            path[o + 11] = 0;
            const v1 = 1 - timeline.cam(at);
            const q = k * 6;
            lifted[q] = x0;
            lifted[q + 1] = y0 + g0 + v0 * VISIT_LIFT;
            lifted[q + 2] = 0;
            lifted[q + 3] = x1;
            lifted[q + 4] = y1 + g1 + v1 * VISIT_LIFT;
            lifted[q + 5] = 0;
            shown[k * 2] = Math.min(1, v0 * 3);
            shown[k * 2 + 1] = Math.min(1, v1 * 3);
            v0 = v1;
          }
          x0 = x1;
          y0 = y1;
          g0 = g1;
        }
        trace.userData.touch();
        if (visit) visit.userData.touch();
      },
    };
  }

  const carWing = wing({ side: -1, tint: blue, strength: 1, split: true });
  const weightWing = wing({ side: 1, tint: amber, strength: 0.82, split: false });

  // ---------- the camera, and what the floor is told ----------

  camera.fov = 30;
  const buffer = new Vector2();
  let listen = params && params.onStep;
  let told = null;
  // A call from the floor: { id, floor }. A new id is a new call. One that is
  // already here when the drawing is made was asked for while the drawing was
  // still loading, and is answered like any other.
  let answered = 0;
  let pending = null;
  if (params && params.call) {
    answered = params.call.id;
    pending = params.call.floor;
  }
  // With reduced motion: the moment of the tour the drawing is held at.
  let held = null;

  function describe(segment) {
    const name = (index) => FLOORS[index].key;
    return {
      phase: segment.phase,
      moving: segment.moving,
      ms: segment.ms,
      floor: name(segment.car[1]),
      from: segment.phase === 'travel' ? name(segment.from) : null,
      to: segment.phase === 'travel' ? name(segment.car[1]) : null,
    };
  }

  return {
    still,

    resize(next) {
      const tan = Math.tan((camera.fov * Math.PI) / 360);
      const tall = FRAME.h / 2 / tan;
      const wide = (FRAME.half + FRAME.side) / (tan * next.aspect);
      const distance = Math.max(tall, wide) * FRAME.margin;
      camera.position.set(0, 0, distance);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      // A narrow stage has room for one wing. The hoist then stands at the
      // right and the car's past takes the rest.
      const half = stageHalf(next.aspect);
      const single = wingsFor(next.aspect, next.width) === 1;
      const shift = single ? half - FRAME.half - EDGE : 0;
      world.position.x = shift - FRAME.x;
      weightWing.group.visible = !single;

      // How much room a wing has, how much of the past to show in it, how
      // fast it should recede, and the angle that makes that much of it reach
      // the edge of the stage.
      const room = Math.max(0.5, half + shift - FRAME.half - WING_GAP);
      const shown = clamp(room * 1.7, 9, HISTORY - 2);
      flow = clamp(room / 4.2, 0.62, SPEED);
      const reach = flow * shown;
      const lands = (angle) => (Math.cos(angle) * reach * distance) / (distance + Math.sin(angle) * reach);
      let low = 0.3;
      let high = 1.4;
      for (let i = 0; i < 28; i += 1) {
        const middle = (low + high) / 2;
        if (lands(middle) > room) low = middle;
        else high = middle;
      }
      const angle = lands(0.3) < room ? 0.3 : (low + high) / 2;
      carWing.group.rotation.y = -angle;
      weightWing.group.rotation.y = angle;
      const depth = Math.sin(angle) * reach;
      for (const material of fading) {
        material.uniforms.uNear.value = distance + depth * 0.05;
        material.uniforms.uFar.value = distance + depth;
      }

      // Strokes and dots are sized in pixels; keep them in proportion on a
      // small stage, and tell the strokes how big the canvas really is.
      const unit = next.height / (2 * distance * tan);
      const scale = clamp(unit / 37, 0.8, 1.2);
      renderer.getDrawingBufferSize(buffer);
      for (const mesh of pens) {
        mesh.material.uniforms.uResolution.value.copy(buffer);
        mesh.material.uniforms.uWidth.value = mesh.userData.weight * scale * next.dpr;
      }
      // A dot's size is in CSS pixels too, and the screen's pixel density can
      // change after the drawing is made: the page is zoomed, or the window
      // is moved to another screen.
      for (const [material, base] of clouds) {
        material.uniforms.uSize.value = base * scale;
        material.uniforms.uPixelRatio.value = next.dpr;
        material.uniforms.uRef.value = distance;
      }
    },

    setParams(next) {
      const listener = next && next.onStep;
      if (listener !== listen) {
        listen = listener;
        told = null;
      }
      if (next && next.call && next.call.id !== answered) {
        answered = next.call.id;
        pending = next.call.floor;
      }
    },

    update(time) {
      let now = time * 1000;
      if (pending !== null) {
        // Nothing rides when motion is reduced: the model is shown arrived.
        if (context.reduced) held = stillMoment(timeline.tour, pending);
        else timeline.call(now, pending);
        pending = null;
      }
      if (context.reduced && held !== null) now = held;
      const here = timeline.sample(now);
      const carFloor = here.car;
      const weightFloor = weightAt(carFloor);
      const out = 1 - here.cam;

      car.position.y = carFloor;
      weight.position.y = weightFloor;
      rotor.rotation.z = -carFloor * NOTCH;
      leaves[0].position.x = -here.door * (DOOR.half - 0.02);
      leaves[1].position.x = here.door * (DOOR.half - 0.02);
      cabin.material.uniforms.uOpacity.value = 0.36 * here.door;
      visitor.position.set(lerp(0, LANDING.x, out), lerp(0.16, LANDING.y + 0.1, out), lerp(0, LANDING.z, out));

      layRopes(carFloor + CAR.h, weightFloor + WEIGHT.h);
      carWing.update(now);
      if (weightWing.group.visible) weightWing.update(now);

      // The lamps: every row shows its floor's code, the car's own floor
      // brightest, and the floor it is making for in blue.
      const goal = here.segment.moving ? here.segment.goal : -1;
      for (let i = 0; i < STOPS; i += 1) {
        const near = clamp(1 - Math.abs(carFloor - i) * 1.35);
        const aim = i === goal ? 1 - near : 0;
        for (let b = 0; b < lampWidth; b += 1) {
          const index = i * lampWidth + b;
          const lit = lampBits[index] ? 1 : 0.5;
          const rest = lampBits[index] ? 0.55 : 0.36;
          lampColors.array[index * 3] = lerp(lerp(grey.r * rest, blue.r * lit, aim), ink.r * lit, near);
          lampColors.array[index * 3 + 1] = lerp(lerp(grey.g * rest, blue.g * lit, aim), ink.g * lit, near);
          lampColors.array[index * 3 + 2] = lerp(lerp(grey.b * rest, blue.b * lit, aim), ink.b * lit, near);
        }
      }
      lampColors.needsUpdate = true;

      for (const material of timed) material.uniforms.uTime.value = time;
      hub.material.uniforms.uOpacity.value = 0.13 + 0.05 * Math.sin(time * 0.9);

      pivot.rotation.y = Math.sin(time * 0.19) * 0.07 + pointer.x * 0.09;
      pivot.rotation.x = Math.sin(time * 0.13 + 1.3) * 0.018 + pointer.y * 0.035;

      if (listen && here.segment !== told) {
        told = here.segment;
        listen(describe(here.segment));
      }
    },
  };
}
