// The Lobby's figure: every dot is one commit.
//
// One wheel for each repository a harness built. Seen from above, commit
// number i sits at the angle i × the golden angle and √i steps out from the
// hub, which is how a sunflower packs its seeds: every commit gets the same
// room, so a wheel's footprint is its count. The first commit is at the hub
// and the newest is on the rim. Each wheel is a shallow dome that climbs by
// the same amount for every thousand commits, and tone alternates with those
// thousands, so the bands are its contour lines and can be counted.
//
// When the figure first appears the history is replayed, every wheel at the
// same number of commits a second; after that a ripple repeats the replay
// now and then. The arcs join each wheel's newest commits in the order they
// landed, and a light runs along them in that order. Consecutive commits are
// a golden angle apart, which is why the arcs weave a star.
//
// One belt runs round all three wheels and turns them, a small wheel faster
// than a large one, as a belt would. The belt and its beads are not data:
// they stand for the method the three repositories share.
//
// Two more things are drawn another way, because neither is a count. Inside
// the first wheel a sunflower of small loops, each with a light going round
// it, stands for the harnesses that wheel's project makes: an illustration,
// with no number meant by how many there are. And on two straight runs of the
// belt hang two clouds, for the factories built for other companies: haze that
// turns and is drawn out into arms, with hairlines drifting through it. They
// have no edge, no dots and no total.
//
// Through the cab's open doors the whole page is shown small. Dots that fine,
// turning, would shimmer once the browser had shrunk them, so while the figure
// is displayed small each commit is drawn as a soft patch wide enough to meet
// its neighbours, and the wheels read as smooth shaded domes. They come into
// focus as the visitor steps in.
//
// update() is a pure function of time (and of where the pointer is), so any
// moment can be drawn on its own. That is what makes the still frame for
// reduced motion a complete picture.
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { GLSL_NOISE, TAU, dotMaterial, dots, lines, pathSegments, smooth } from '../../shared/stage/kit.js';

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

// One step of the spiral in world units: commit i is √i steps from its hub.
const STEP = 0.1;
// Neighbouring commits end up about this many steps apart.
const PITCH = 1.9;

// A very long lens. Every commit has the same room on its wheel, so a wheel's
// size is its count, and that only reads truly if the wheel standing further
// back is not drawn much smaller for being there.
const FOV = 3;
const DEPTH = 80; // world units kept in view in front of and behind the table
const TILT = 0.8; // how far the table leans back from facing the camera, radians
const LEAN = 0.92; // direction from the first wheel to the second, across the table
const BELT_GAP = 6; // steps between a wheel's newest commit and the belt
const WHEEL_GAP = 12; // steps between two stretches of belt where wheels pass
const BAND = 1000; // commits to a band of tone
const LIVE = 34; // newest commits that the arcs join
const ARC_STEPS = 24; // segments to an arc
const ARC_INK = 0.17; // how strongly an arc is drawn when the light is elsewhere
const RISE = 2.4; // steps a dome climbs for every band, from the rim in
const SPEED = 9; // the belt, in steps a second
const HOPS = 2.6; // commits a second that the light on the arcs passes
const REPLAY = 5000; // commits a second when the history is replayed
const REPLAY_EVERY = 11; // seconds from one replay to the next
const RIPPLE = 650; // commits a replay's front stays lit for
const BEAD_EVERY = 32; // steps of belt to a bead
const DOT_FILL = 0.56; // a dot's width as a share of the room it has
const PATCH = 2.6; // and when the figure is seen small: wide enough to overlap
const VEIL = 0.2; // how much ink one such patch lays down

// The small loops inside the first wheel. How many is a matter of drawing, not
// of record: they stand on a sunflower of their own, a few steps apart.
const LOOPS = 55;
const LOOP_STEP = 13.6; // loop k is √k of these from the hub
const LOOP_RADIUS = 10.4; // steps
const LOOP_SEGMENTS = 40;
const LOOP_INK = 0.5; // how strongly a loop is drawn when its light is elsewhere
const LOOP_LAPS = 0.3; // times a second the light goes round one

// The two clouds. Each hangs on one straight run of the belt, between the two
// wheels named, `along` of the way from the first to the second.
const CLOUDS = [
  { between: [1, 0], along: 0.5 },
  { between: [0, 2], along: 0.35 },
];
const CLOUD = 64; // steps from a cloud's middle to where it has mostly thinned out
const CLOUD_REACH = 1.8; // how many of those its haze is drawn over
const CLOUD_OUT = 36; // steps its middle stands outside the belt that runs through it
const CLOUD_INK = 0.66; // the most ink its haze lays down
const CLOUD_TURN = 0.11; // radians a second its middle turns
const CLOUD_BREATH = 26; // seconds from one winding-up of the haze to the next
const CLOUD_POINT = 1.05; // how far from its middle, in CLOUDs, still counts as pointing at it
const CLOUD_LIT = 0.24; // how much more ink the one being pointed at lays down
const CLOUD_HOLD = 6000; // milliseconds a touched cloud keeps its name up
const WISPS = 34; // hairlines drifting through each
const WISP_SEGMENTS = 14;

// The figure breathes a little and leans toward the pointer. The camera is
// placed so that nothing leaves the stage at either end of these.
const SWAY_TILT = 0.014;
const SWAY_TURN = 0.022;
const LOOK_TILT = 0.028;
const LOOK_TURN = 0.04;
const LOOK_MAX = 1.4; // the stage's pointer never reads further out than this

const PAD = 6; // CSS pixels kept clear inside the stage's edge
const TAG_GAP = 9; // steps between the belt and a wheel's tag
// Where round its wheel each tag may stand, in degrees. The figure is framed
// with each of these plans and keeps whichever lets it be drawn largest.
// A plan that leaves two tags on top of one another is passed over.
const TAG_PLANS = [
  [236, 58, 292, 100, 335],
  [252, 74, 282, 100, 205],
  [270, 90, 270, 124, 335],
  [252, 74, 282, 124, 205],
  [236, 58, 292, 124, 300],
  [252, 74, 300, 100, 270],
  [236, 74, 20, 100, 335],
].map((plan) => plan.map((degrees) => (degrees * Math.PI) / 180));

const DOT_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uRef;
  uniform float uReach;
  uniform float uCount;
  uniform float uBand;
  uniform float uLive;
  uniform float uLap;
  uniform float uPhase;
  uniform float uPlayed;
  uniform float uEvery;
  uniform float uRipple;
  uniform float uFar;
  uniform float uPatch;
  uniform float uVeil;
  attribute float aRank;
  varying float vTone;
  varying float vHot;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);

    // A commit is drawn once the first replay has reached it, and is lit for
    // a moment each time a replay's front passes.
    float behind = uPlayed - aRank;
    float born = smoothstep(0.0, 90.0, behind);
    float front = step(0.0, behind) * exp(-mod(behind, uEvery) / uRipple);

    // Older at the hub, paler and finer; every other thousand a shade deeper;
    // the last few hundred, on the rim, deepest of all.
    float age = aRank / uCount;
    float band = mod(floor(aRank / uBand), 2.0);
    float rim = smoothstep(uCount - 420.0, uCount, aRank);
    vTone = clamp(0.2 + 0.36 * age + 0.34 * band + 0.3 * rim + 0.5 * front, 0.0, 1.0);

    // The newest commits stand out, and flare as the light on the arcs lands.
    float live = aRank - (uCount - uLive);
    float isLive = step(0.0, live);
    float flare = isLive * pow(fract(live / max(1.0, uLive - 1.0) + uPhase - uTime * uLap), 7.0);
    vHot = max(max(flare, 0.55 * isLive), 0.3 * front);

    // Seen at full size a commit is a crisp dot. Seen small it is a soft patch.
    float crisp = uSize * (0.76 + 0.3 * age + 0.2 * band + 0.2 * rim + 0.45 * isLive + 1.5 * flare + 0.7 * front);
    float wide = uPatch * (0.92 + 0.3 * rim + 0.4 * front);
    float px = mix(crisp, wide, uFar) * uPixelRatio * (uRef / dist);
    float depth = clamp((dist - uRef) / uReach, -1.0, 1.0);
    // A dot smaller than a pixel fades out; it must not shimmer.
    vAlpha = born * (1.0 - 0.16 * smoothstep(-1.0, 1.0, depth)) * min(1.0, px * px) * mix(1.0, uVeil, uFar);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
  }
`;

const DOT_FRAGMENT = /* glsl */ `
  uniform vec3 uPale;
  uniform vec3 uDeep;
  uniform vec3 uInk;
  uniform float uOpacity;
  uniform float uFar;
  varying float vTone;
  varying float vHot;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float disc = 1.0 - smoothstep(1.0 - 2.0 / vPx, 1.0, r);
    float alpha = mix(disc, exp(-r * r * 3.2), uFar) * vAlpha * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(mix(mix(uPale, uDeep, vTone), uInk, vHot), alpha);
    #include <colorspace_fragment>
  }
`;

// A cloud's haze, drawn on a flat square of the table. vAt runs from -1 to 1.
const FOG_VERTEX = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FOG_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uReach;
  uniform float uTurn;
  uniform float uBreath;
  uniform vec3 uPale;
  uniform vec3 uDeep;
  varying vec2 vAt;
  ${GLSL_NOISE}

  // How thick the haze is at p, after its middle has turned 'wound' radians
  // further than its edge. That drawing-out is what makes the arms.
  float haze(vec2 p, vec2 pull, float wound, float seed) {
    float a = wound / (0.45 + length(p));
    float c = cos(a);
    float s = sin(a);
    vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x);
    float soft = 0.62 * snoise(vec3(q * 1.3 + pull * 0.6, seed + 3.0)) + 0.3 * snoise(vec3(q * 2.9 + pull, seed + 7.0));
    float arms = pow(1.0 - abs(snoise(vec3(q * 2.0 + pull * 0.9, seed + 5.0))), 3.0);
    return 0.42 + 0.5 * soft + 0.42 * arms;
  }

  void main() {
    vec2 p = vAt * uReach;
    float out2 = dot(p, p);
    // No edge: the haze thins out for ever. Where it is too thin to see, the
    // sum is not done.
    float body = exp(-out2 * 1.5);
    if (body < 0.01) discard;

    // The whole cloud turns.
    float turned = uTime * uTurn * 0.4;
    float c = cos(turned);
    float s = sin(turned);
    p = vec2(c * p.x + s * p.y, c * p.y - s * p.x);

    // Two copies of the haze, each wound up for a while and then let go, faded
    // across one another. It keeps turning without ever winding into rings.
    float beat = uTime / uBreath;
    float one = fract(beat);
    float two = fract(beat + 0.5);
    float drift = uSeed + uTime * 0.012;
    vec2 pull = vec2(snoise(vec3(p * 1.1, drift)), snoise(vec3(p * 1.1 + 19.0, drift)));
    float thick = mix(
      haze(p, pull, (two - 0.5) * uBreath * uTurn, drift + 41.0),
      haze(p, pull, (one - 0.5) * uBreath * uTurn, drift),
      1.0 - abs(2.0 * one - 1.0)
    );

    // A round breath of haze under everything, so that it reads as a body,
    // and the arms on top of that.
    float density = body * (0.2 + max(0.0, thick));
    float alpha = smoothstep(0.015, 0.72, density) * uOpacity;
    gl_FragColor = vec4(mix(uPale, uDeep, smoothstep(0.3, 1.0, density)), alpha);
    #include <colorspace_fragment>
  }
`;

// Where the three hubs stand on the table, in steps, measured from the middle
// of the figure. The first wheel is the nearest; the second stands behind it
// and to the right; the third fills the notch on their right. Each pair is as
// close as its belts allow.
function arrange(reach) {
  const between = (a, b) => reach[a] + reach[b] + WHEEL_GAP;
  const d01 = between(0, 1);
  const d02 = between(0, 2);
  const d12 = between(1, 2);
  const along = (d02 * d02 - d12 * d12 + d01 * d01) / (2 * d01);
  const across = Math.sqrt(Math.max(0, d02 * d02 - along * along));
  const ux = Math.cos(LEAN);
  const uy = Math.sin(LEAN);
  const hubs = [
    [0, 0],
    [ux * d01, uy * d01],
    [ux * along + uy * across, uy * along - ux * across],
  ];
  const edge = (axis, side) => side * Math.max(...hubs.map((hub, k) => side * hub[axis] + reach[k]));
  const midX = (edge(0, -1) + edge(0, 1)) / 2;
  const midY = (edge(1, -1) + edge(1, 1)) / 2;
  return hubs.map(([x, y]) => [x - midX, y - midY]);
}

// The belt: the shortest loop round all three wheels, as a list of points a
// step or so apart, with the distance travelled to reach each one.
function loopRound(centres, reach) {
  const midX = (centres[0][0] + centres[1][0] + centres[2][0]) / 3;
  const midY = (centres[0][1] + centres[1][1] + centres[2][1]) / 3;
  const bearing = (k) => Math.atan2(centres[k][1] - midY, centres[k][0] - midX);
  const order = [0, 1, 2].sort((a, b) => bearing(a) - bearing(b)); // counter-clockwise

  // The belt leaves wheel a and meets wheel b at the same angle round each:
  // the direction that is square to the straight stretch between them.
  const square = order.map((a, i) => {
    const b = order[(i + 1) % 3];
    const dx = centres[b][0] - centres[a][0];
    const dy = centres[b][1] - centres[a][1];
    const distance = Math.hypot(dx, dy);
    const ux = dx / distance;
    const uy = dy / distance;
    const lean = (reach[a] - reach[b]) / distance;
    const out = Math.sqrt(Math.max(0, 1 - lean * lean));
    return Math.atan2(lean * uy - out * ux, lean * ux + out * uy);
  });

  const flat = [];
  // The straight stretches, each with the direction that points away from
  // the wheels it joins.
  const runs = [];
  order.forEach((k, i) => {
    const from = square[(i + 2) % 3];
    let to = square[i];
    while (to < from) to += TAU;
    const [cx, cy] = centres[k];
    const turns = Math.max(8, Math.ceil(((to - from) * reach[k]) / 1.2));
    for (let s = 0; s <= turns; s += 1) {
      const angle = from + ((to - from) * s) / turns;
      flat.push(cx + Math.cos(angle) * reach[k], cy + Math.sin(angle) * reach[k]);
    }
    const next = order[(i + 1) % 3];
    const startX = flat[flat.length - 2];
    const startY = flat[flat.length - 1];
    const endX = centres[next][0] + Math.cos(to) * reach[next];
    const endY = centres[next][1] + Math.sin(to) * reach[next];
    runs.push({ from: k, to: next, start: [startX, startY], end: [endX, endY], out: [Math.cos(to), Math.sin(to)] });
    const strides = Math.max(1, Math.ceil(Math.hypot(endX - startX, endY - startY) / 1.2));
    for (let s = 1; s < strides; s += 1) {
      flat.push(startX + ((endX - startX) * s) / strides, startY + ((endY - startY) * s) / strides);
    }
  });

  const count = flat.length / 2;
  const lengths = new Float32Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    lengths[i + 1] = lengths[i] + Math.hypot(flat[j * 2] - flat[i * 2], flat[j * 2 + 1] - flat[i * 2 + 1]);
  }
  return { points: flat, count, lengths, total: lengths[count], runs };
}

export default function figure(stage) {
  const { scene, camera, size, pointer, color, params, host, invalidate } = stage;
  const counts = params.counts;
  const radii = counts.map((count) => Math.sqrt(count));
  const reach = radii.map((radius) => radius + BELT_GAP);
  const centres = arrange(reach);
  const belt = loopRound(centres, reach);

  const page = color('--page', '#f6f8fb');
  const accent = color('--accent', '#2357d6');
  const deep = color('--accent-ink', '#1c47b2');
  const ink = color('--ink', '#14181d');
  const pale = page.clone().lerp(accent, 0.62);

  const root = new Group();
  scene.add(root);

  // ---- the wheels ----

  const wheels = counts.map((count, k) => {
    const positions = new Float32Array(count * 3);
    const ranks = new Float32Array(count);
    // The dome: a commit stands RISE steps higher for every band between it
    // and the rim. `spread` is how far out a point is, squared, in steps.
    const height = (spread) => (Math.max(0, count - spread) / BAND) * RISE * STEP;
    for (let i = 0; i < count; i += 1) {
      const out = Math.sqrt(i + 0.5) * STEP;
      positions[i * 3] = Math.cos(i * GOLDEN) * out;
      positions[i * 3 + 1] = Math.sin(i * GOLDEN) * out;
      positions[i * 3 + 2] = height(i + 0.5);
      ranks[i] = i;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('aRank', new BufferAttribute(ranks, 1));

    const live = Math.min(LIVE, count);
    const lap = HOPS / live;
    const phase = k * 0.37;
    const cloud = new Points(
      geometry,
      dotMaterial({
        vertexShader: DOT_VERTEX,
        fragmentShader: DOT_FRAGMENT,
        uniforms: {
          uReach: { value: 10 },
          uCount: { value: count },
          uBand: { value: BAND },
          uLive: { value: live },
          uLap: { value: lap },
          uPhase: { value: phase },
          uPlayed: { value: 0 },
          uEvery: { value: REPLAY * REPLAY_EVERY },
          uRipple: { value: RIPPLE },
          uFar: { value: 0 },
          uPatch: { value: 8 },
          uVeil: { value: VEIL },
          uPale: { value: pale },
          uDeep: { value: deep },
          uInk: { value: ink },
        },
      }),
    );
    cloud.frustumCulled = false;
    cloud.renderOrder = 1;

    const spin = new Group();
    spin.position.set(centres[k][0] * STEP, centres[k][1] * STEP, 0);
    spin.add(cloud);
    root.add(spin);

    // The arcs: from each of the newest commits to the one that landed next,
    // straight across as seen from above, and so over the dome's shoulder.
    let arcs = null;
    if (live > 1) {
      const first = count - live;
      const path = [];
      for (let j = 0; j < live - 1; j += 1) {
        const a = (first + j) * 3;
        const b = a + 3;
        for (let s = 0; s < ARC_STEPS; s += 1) {
          const u = s / ARC_STEPS;
          const x = positions[a] + (positions[b] - positions[a]) * u;
          const y = positions[a + 1] + (positions[b + 1] - positions[a + 1]) * u;
          path.push(x, y, height((x * x + y * y) / (STEP * STEP)));
        }
      }
      const last = (count - 1) * 3;
      path.push(positions[last], positions[last + 1], positions[last + 2]);
      const segments = pathSegments(path);
      const alphas = new Float32Array(segments.t.length);
      for (let i = 0; i < alphas.length; i += 1) {
        // Fainter where an arc meets the rim.
        const along = segments.t[i] * (live - 1);
        alphas[i] = 0.35 + 0.65 * Math.sin(Math.PI * (along - Math.floor(along)));
        segments.t[i] += phase;
      }
      arcs = lines({
        positions: segments.positions,
        t: segments.t,
        alphas,
        color: accent,
        pulseColor: ink,
        opacity: ARC_INK,
        pulse: 1 - ARC_INK,
        frequency: 1,
        speed: lap,
        sharp: 7,
      });
      arcs.renderOrder = 2;
      spin.add(arcs);
    }

    // The first wheel's project makes harnesses, so it carries small loops:
    // a sunflower of them lying on its dome, each with a light going round.
    let loops = null;
    if (k === 0) {
      const positionsOut = new Float32Array(LOOPS * LOOP_SEGMENTS * 6);
      const along = new Float32Array(LOOPS * LOOP_SEGMENTS * 2);
      const on = (x, y, at) => {
        positionsOut[at] = x * STEP;
        positionsOut[at + 1] = y * STEP;
        positionsOut[at + 2] = height(x * x + y * y) + 0.02;
      };
      for (let j = 0; j < LOOPS; j += 1) {
        const out = Math.sqrt(j + 0.5) * LOOP_STEP;
        const cx = Math.cos(j * GOLDEN) * out;
        const cy = Math.sin(j * GOLDEN) * out;
        for (let s = 0; s < LOOP_SEGMENTS; s += 1) {
          const from = (s / LOOP_SEGMENTS) * TAU;
          const to = ((s + 1) / LOOP_SEGMENTS) * TAU;
          const at = (j * LOOP_SEGMENTS + s) * 6;
          on(cx + Math.cos(from) * LOOP_RADIUS, cy + Math.sin(from) * LOOP_RADIUS, at);
          on(cx + Math.cos(to) * LOOP_RADIUS, cy + Math.sin(to) * LOOP_RADIUS, at + 3);
          // Each loop's light starts somewhere else round it.
          along[(j * LOOP_SEGMENTS + s) * 2] = s / LOOP_SEGMENTS + j * 0.618;
          along[(j * LOOP_SEGMENTS + s) * 2 + 1] = (s + 1) / LOOP_SEGMENTS + j * 0.618;
        }
      }
      loops = lines({
        positions: positionsOut,
        t: along,
        color: deep,
        pulseColor: ink,
        opacity: LOOP_INK,
        pulse: 1 - LOOP_INK,
        frequency: 1,
        speed: LOOP_LAPS,
        sharp: 5,
      });
      loops.renderOrder = 2;
      spin.add(loops);
    }

    return { spin, cloud, arcs, loops, count, reach: reach[k] };
  });

  // ---- the two clouds ----

  const clouds = CLOUDS.map((spec, k) => {
    const run = belt.runs.find((entry) => entry.from === spec.between[0] && entry.to === spec.between[1]);
    const cx = run.start[0] + (run.end[0] - run.start[0]) * spec.along + run.out[0] * CLOUD_OUT;
    const cy = run.start[1] + (run.end[1] - run.start[1]) * spec.along + run.out[1] * CLOUD_OUT;

    const fog = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: 3.7 + k * 17.3 },
          uOpacity: { value: 0 },
          uReach: { value: CLOUD_REACH },
          uTurn: { value: CLOUD_TURN },
          uBreath: { value: CLOUD_BREATH },
          uPale: { value: pale },
          uDeep: { value: deep },
        },
        vertexShader: FOG_VERTEX,
        fragmentShader: FOG_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    fog.position.set(cx * STEP, cy * STEP, 0);
    fog.scale.setScalar(CLOUD * CLOUD_REACH * STEP);
    fog.frustumCulled = false;
    fog.renderOrder = -2;
    root.add(fog);

    // Hairlines that drift through the haze: short arcs, each a little further
    // out at one end than the other, with a light sliding along it.
    const next = (() => {
      let state = 97 + k * 131;
      return () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
      };
    })();
    const strokes = new Float32Array(WISPS * WISP_SEGMENTS * 6);
    const along = new Float32Array(WISPS * WISP_SEGMENTS * 2);
    const strength = new Float32Array(WISPS * WISP_SEGMENTS * 2);
    for (let j = 0; j < WISPS; j += 1) {
      const inner = CLOUD * (0.18 + 0.86 * Math.sqrt((j + 0.5) / WISPS));
      const start = next() * TAU;
      const sweep = 0.5 + next() * 0.9;
      const grow = 1 + 0.08 + next() * 0.14;
      const weight = (0.45 + 0.55 * next()) * Math.exp(-((inner / CLOUD) ** 2) * 0.7);
      const phase = next();
      const at = (u) => {
        const angle = start + sweep * u;
        const out = inner * (1 + (grow - 1) * u);
        return [Math.cos(angle) * out * STEP, Math.sin(angle) * out * STEP];
      };
      for (let s = 0; s < WISP_SEGMENTS; s += 1) {
        const u0 = s / WISP_SEGMENTS;
        const u1 = (s + 1) / WISP_SEGMENTS;
        const a = at(u0);
        const b = at(u1);
        const index = j * WISP_SEGMENTS + s;
        strokes.set([a[0], a[1], 0, b[0], b[1], 0], index * 6);
        along[index * 2] = u0 + phase;
        along[index * 2 + 1] = u1 + phase;
        strength[index * 2] = weight * Math.sin(Math.PI * u0);
        strength[index * 2 + 1] = weight * Math.sin(Math.PI * u1);
      }
    }
    const wisps = lines({
      positions: strokes,
      t: along,
      alphas: strength,
      color: accent,
      pulseColor: deep,
      opacity: 0,
      pulse: 0,
      frequency: 1,
      speed: 0.085 + k * 0.02,
      sharp: 2.4,
    });
    wisps.position.set(cx * STEP, cy * STEP, 0.01);
    wisps.renderOrder = -1;
    root.add(wisps);

    return { fog, wisps, centre: [cx, cy], lit: 0 };
  });

  // ---- the belt and its beads ----

  const loop = [];
  for (let i = 0; i <= belt.count; i += 1) {
    const j = (i % belt.count) * 2;
    loop.push(belt.points[j] * STEP, belt.points[j + 1] * STEP, 0);
  }
  const strapGeometry = new LineGeometry();
  strapGeometry.setPositions(loop);
  const strap = new Line2(
    strapGeometry,
    new LineMaterial({
      // Mixed until it stands 3:1 against the page, the least a line that
      // carries meaning should.
      color: page.clone().lerp(deep, 0.62),
      linewidth: 1.4,
      depthTest: false,
      depthWrite: false,
    }),
  );
  strap.frustumCulled = false;
  strap.renderOrder = 0;
  root.add(strap);

  const beadCount = Math.max(6, Math.round(belt.total / BEAD_EVERY));
  const beadPositions = new Float32Array(beadCount * 3);
  const beads = dots({ positions: beadPositions, color: deep, size: 3.2 });
  beads.renderOrder = 3;
  root.add(beads);

  function moveBeads(time) {
    for (let i = 0; i < beadCount; i += 1) {
      const at = ((i / beadCount) * belt.total + SPEED * time) % belt.total;
      let low = 0;
      let high = belt.count;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (belt.lengths[middle] <= at) low = middle;
        else high = middle;
      }
      const next = (low + 1) % belt.count;
      const span = belt.lengths[low + 1] - belt.lengths[low] || 1;
      const share = (at - belt.lengths[low]) / span;
      beadPositions[i * 3] = (belt.points[low * 2] + (belt.points[next * 2] - belt.points[low * 2]) * share) * STEP;
      beadPositions[i * 3 + 1] =
        (belt.points[low * 2 + 1] + (belt.points[next * 2 + 1] - belt.points[low * 2 + 1]) * share) * STEP;
    }
    beads.geometry.attributes.position.needsUpdate = true;
  }

  // ---- tags: the page's own text, moved to stand beside each wheel ----

  // What a tag stands beside: a wheel's belt, or a cloud's thick middle.
  const anchors = [
    ...centres.map((centre, k) => ({ centre, out: reach[k] + TAG_GAP })),
    ...clouds.map((cloud) => ({ centre: cloud.centre, out: CLOUD * 0.78 + TAG_GAP })),
  ];
  const tags = anchors.map((_, k) => host.querySelector(`.lobby-stage-tag[data-wheel="${k}"]`));
  const tagBoxes = anchors.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  // Where each tag was last put, in device pixels.
  const tagSpots = anchors.map(() => ({ x: NaN, y: NaN }));
  let tagAt = TAG_PLANS[0];
  const probe = new Vector3();
  const hub = { x: 0, y: 0 };
  const spot = { x: 0, y: 0 };

  function measureTags() {
    tags.forEach((tag, k) => {
      tagBoxes[k].width = tag ? tag.offsetWidth : 0;
      tagBoxes[k].height = tag ? tag.offsetHeight : 0;
    });
  }

  // A point on the table, in steps, to CSS pixels inside the stage.
  function toScreen(x, y, out) {
    probe.set(x * STEP, y * STEP, 0).applyMatrix4(root.matrixWorld).project(camera);
    out.x = (probe.x * 0.5 + 0.5) * size.width;
    out.y = (0.5 - probe.y * 0.5) * size.height;
    return out;
  }

  // Each tag touches a point just outside its wheel's belt, or its cloud's
  // middle, and lies away from the hub, wherever that is drawn at this moment.
  function placeTags() {
    tagBoxes.forEach((box, k) => {
      if (!box.width) return;
      const [cx, cy] = anchors[k].centre;
      const { out } = anchors[k];
      toScreen(cx, cy, hub);
      toScreen(cx + Math.cos(tagAt[k]) * out, cy + Math.sin(tagAt[k]) * out, spot);
      let dx = spot.x - hub.x;
      let dy = spot.y - hub.y;
      const length = Math.hypot(dx, dy) || 1;
      dx /= length;
      dy /= length;
      const travel = Math.min(
        box.width / 2 / Math.max(0.001, Math.abs(dx)),
        box.height / 2 / Math.max(0.001, Math.abs(dy)),
      );
      box.x = spot.x + dx * travel - box.width / 2;
      box.y = spot.y + dy * travel - box.height / 2;
    });
  }

  // ---- a cloud keeps its name to itself until it is pointed at ----

  const inverse = new Matrix4();
  const nearEnd = new Vector3();
  const farEnd = new Vector3();
  const table = { x: 0, y: 0 };
  // The cloud whose name is showing, or -1.
  let named = -1;
  let hold = 0;

  // Where on the table, in steps, the pointer is.
  function toTable(event) {
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = 1 - ((event.clientY - box.top) / box.height) * 2;
    inverse.copy(root.matrixWorld).invert();
    nearEnd.set(x, y, -1).unproject(camera).applyMatrix4(inverse);
    farEnd.set(x, y, 1).unproject(camera).applyMatrix4(inverse);
    const share = nearEnd.z / (nearEnd.z - farEnd.z || 1);
    table.x = (nearEnd.x + (farEnd.x - nearEnd.x) * share) / STEP;
    table.y = (nearEnd.y + (farEnd.y - nearEnd.y) * share) / STEP;
    return table;
  }

  function cloudAt(event) {
    const at = toTable(event);
    let found = -1;
    let least = CLOUD * CLOUD_POINT;
    if (at) {
      clouds.forEach((cloud, k) => {
        const away = Math.hypot(at.x - cloud.centre[0], at.y - cloud.centre[1]);
        if (away < least) {
          least = away;
          found = k;
        }
      });
    }
    return found;
  }

  function name(k) {
    if (k === named) return;
    named = k;
    clouds.forEach((_, index) => {
      const tag = tags[centres.length + index];
      if (tag) tag.toggleAttribute('data-shown', index === k);
    });
    invalidate();
  }

  // The stage lets the pointer through to the page beneath it, so the window
  // is listened to, and a pointer counts only while the visitor is standing in
  // the room and nothing of the page lies over the figure where it points.
  function over(event) {
    const target = event.target;
    return inside && target instanceof Node && (target.contains(host) || host.contains(target));
  }

  function onPoint(event) {
    if (event.pointerType !== 'touch') name(over(event) ? cloudAt(event) : -1);
  }

  // A lifted finger also "leaves", and that must not put its name away.
  function onLeave(event) {
    if (event.pointerType !== 'touch') name(-1);
  }

  // A finger cannot hover. A touch on a cloud names it for a while; a touch
  // anywhere else puts the name away.
  function onTouch(event) {
    if (event.pointerType !== 'touch') return;
    window.clearTimeout(hold);
    const k = over(event) ? cloudAt(event) : -1;
    name(k);
    if (k >= 0) hold = window.setTimeout(() => name(-1), CLOUD_HOLD);
  }

  window.addEventListener('pointermove', onPoint, { passive: true });
  window.addEventListener('pointerdown', onTouch, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave, { passive: true });

  function pose(time, lookX, lookY) {
    root.rotation.set(
      -TILT + Math.sin(time * 0.17) * SWAY_TILT + lookY * LOOK_TILT,
      lookX * LOOK_TURN,
      Math.sin(time * 0.12) * SWAY_TURN,
    );
    root.updateMatrixWorld(true);
  }

  // ---- framing ----

  // Every pose the figure can be seen in: the two ends of each sway and the
  // pointer at each corner.
  const extremes = [[-TILT, 0, 0]];
  [-1, 1].forEach((tilt) =>
    [-1, 1].forEach((turn) =>
      [-1, 1].forEach((look) => {
        extremes.push([
          -TILT + tilt * (SWAY_TILT + LOOK_TILT * LOOK_MAX),
          look * LOOK_TURN * LOOK_MAX,
          turn * SWAY_TURN,
        ]);
      }),
    ),
  );

  // The box the whole figure, tags included, is drawn inside from `distance`.
  function bounds(distance) {
    camera.position.set(0, 0, distance);
    camera.updateMatrixWorld(true);
    const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    extremes.forEach(([x, y, z]) => {
      root.rotation.set(x, y, z);
      root.updateMatrixWorld(true);
      const take = () => {
        box.left = Math.min(box.left, spot.x);
        box.right = Math.max(box.right, spot.x);
        box.top = Math.min(box.top, spot.y);
        box.bottom = Math.max(box.bottom, spot.y);
      };
      for (let i = 0; i < belt.count; i += 6) {
        toScreen(belt.points[i * 2], belt.points[i * 2 + 1], spot);
        take();
      }
      // A cloud has no edge. Room is kept for the part of it that reads.
      clouds.forEach((cloud) => {
        for (let i = 0; i < 16; i += 1) {
          const angle = (i / 16) * TAU;
          toScreen(cloud.centre[0] + Math.cos(angle) * CLOUD, cloud.centre[1] + Math.sin(angle) * CLOUD, spot);
          take();
        }
      });
      placeTags();
      tagBoxes.forEach((tag) => {
        if (!tag.width) return;
        box.left = Math.min(box.left, tag.x);
        box.right = Math.max(box.right, tag.x + tag.width);
        box.top = Math.min(box.top, tag.y);
        box.bottom = Math.max(box.bottom, tag.y + tag.height);
      });
    });
    return box;
  }

  // CSS pixels between neighbouring commits, once the figure is framed.
  let room = 3;
  // Whether the visitor is standing in the room or looking in from the cab.
  let inside = Boolean(params.inside);

  // How small the figure is being shown: 0 when neighbouring commits are
  // displayed about three device pixels apart or more, 1 when they are two
  // apart or less. A still frame is drawn once and kept, so the one drawn
  // while the visitor stands in the room is crisp whatever size the room was
  // at that moment.
  function distant() {
    if (size.width < 2 || (stage.reduced && inside)) return 0;
    const shown = host.getBoundingClientRect().width / size.width;
    return 1 - smooth(2.1, 2.9, room * size.dpr * shown);
  }

  // Pull the camera back until the figure fits, then slide the figure to the
  // middle; a few rounds, because each changes the other a little.
  function fit(plan) {
    const half = (FOV * Math.PI) / 360;
    tagAt = plan;
    root.position.set(0, 0, 0);
    let distance = 120;
    for (let round = 0; round < 3; round += 1) {
      let near = 20;
      let far = 120 / Math.tan(half);
      for (let i = 0; i < 18; i += 1) {
        const middle = (near + far) / 2;
        const box = bounds(middle);
        const fits = box.right - box.left <= size.width - PAD * 2 && box.bottom - box.top <= size.height - PAD * 2;
        if (fits) far = middle;
        else near = middle;
      }
      distance = far;
      const box = bounds(distance);
      const perPixel = (2 * distance * Math.tan(half)) / size.height;
      root.position.x += (size.width / 2 - (box.left + box.right) / 2) * perPixel;
      root.position.y -= (size.height / 2 - (box.top + box.bottom) / 2) * perPixel;
    }
    return distance;
  }

  // How much the tags sit on one another with the figure at rest, in square
  // pixels, counting a little air round each as part of it.
  function crowding() {
    pose(0, 0, 0);
    placeTags();
    let over = 0;
    for (let a = 0; a < tagBoxes.length; a += 1) {
      for (let b = a + 1; b < tagBoxes.length; b += 1) {
        const one = tagBoxes[a];
        const two = tagBoxes[b];
        if (!one.width || !two.width) continue;
        const wide = Math.min(one.x + one.width, two.x + two.width) - Math.max(one.x, two.x) + 6;
        const high = Math.min(one.y + one.height, two.y + two.height) - Math.max(one.y, two.y) + 6;
        if (wide > 0 && high > 0) over += wide * high;
      }
    }
    return over;
  }

  function frame() {
    const half = (FOV * Math.PI) / 360;
    let best = TAG_PLANS[0];
    let least = Infinity;
    TAG_PLANS.forEach((plan) => {
      const reached = fit(plan);
      // Tags that collide cost far more than a figure drawn a little smaller.
      const cost = reached + crowding() * 1000;
      if (cost < least - 0.01) {
        least = cost;
        best = plan;
      }
    });
    const distance = fit(best);
    camera.position.set(0, 0, distance);
    camera.near = Math.max(0.1, distance - DEPTH);
    camera.far = distance + DEPTH;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    // Dots sized to the room each commit has on this stage.
    const perPixel = (2 * distance * Math.tan(half)) / size.height;
    room = (PITCH * STEP) / perPixel;
    // On a screen with one device pixel to the CSS pixel a dot that fine would
    // be a grey smudge, so there it is never less than two pixels wide.
    const dot = Math.max(room * DOT_FILL, 2 / size.dpr);
    const depth = Math.sin(TILT) * STEP * Math.max(...centres.map(([, y], k) => Math.abs(y) + reach[k]));
    wheels.forEach((wheel) => {
      const uniforms = wheel.cloud.material.uniforms;
      uniforms.uSize.value = dot;
      uniforms.uPatch.value = room * PATCH;
      uniforms.uPixelRatio.value = size.dpr;
      uniforms.uRef.value = distance;
      uniforms.uReach.value = depth;
    });
    beads.material.uniforms.uSize.value = Math.max(2.6, dot * 2.3);
    beads.material.uniforms.uPixelRatio.value = size.dpr;
    beads.material.uniforms.uRef.value = distance;
    strap.material.linewidth = Math.max(1, Math.min(1.6, dot * 0.8));
    tagSpots.forEach((spot) => {
      spot.x = NaN;
    });
  }

  let gone = false;
  measureTags();
  if (document.fonts && document.fonts.ready) {
    // The tags are measured again once the page's own typeface has arrived.
    document.fonts.ready.then(() => {
      if (gone) return;
      measureTags();
      frame();
      invalidate();
    });
  }

  return {
    still: 16,
    setParams(next) {
      inside = Boolean(next.inside);
      // Seen from the cab, a cloud is not pointed at.
      if (!inside) name(-1);
    },
    resize() {
      camera.fov = FOV;
      camera.updateProjectionMatrix();
      // The tags are the page's own text, and the page sets them larger in a
      // narrow window: they are measured as they are now, before the figure
      // is framed round them.
      measureTags();
      frame();
    },
    update(time, delta = 0) {
      pose(time, pointer.x, pointer.y);
      // How much history has been replayed. After the first replay the number
      // is wrapped, so it stays small enough to be exact on the graphics card.
      const every = REPLAY * REPLAY_EVERY;
      const played = time * REPLAY < every ? time * REPLAY : every + ((time * REPLAY) % every);
      const far = distant();
      // A hairline is one device pixel wide, which on a coarse screen is twice
      // the ink, so there it is drawn half as strong.
      const fine = Math.min(1, size.dpr / 2);
      wheels.forEach((wheel) => {
        wheel.spin.rotation.z = (SPEED * time) / wheel.reach;
        wheel.cloud.material.uniforms.uTime.value = time;
        wheel.cloud.material.uniforms.uPlayed.value = played;
        wheel.cloud.material.uniforms.uFar.value = far;
        // The arcs and the loops are drawn in once their wheel is whole.
        const shown = Math.min(1, Math.max(0, (time * REPLAY - wheel.count) / 2500));
        if (wheel.arcs) {
          wheel.arcs.material.uniforms.uTime.value = time;
          wheel.arcs.material.uniforms.uOpacity.value = ARC_INK * fine * shown;
          wheel.arcs.material.uniforms.uPulse.value = (1 - ARC_INK) * (0.6 + 0.4 * fine) * shown;
        }
        if (wheel.loops) {
          wheel.loops.material.uniforms.uTime.value = time;
          wheel.loops.material.uniforms.uOpacity.value = LOOP_INK * fine * shown;
          wheel.loops.material.uniforms.uPulse.value = (1 - LOOP_INK) * (0.6 + 0.4 * fine) * shown;
        }
      });
      // The clouds gather while the wheels are being drawn, one after the other.
      clouds.forEach((cloud, k) => {
        const gathered = smooth(0.4 + k * 0.7, 3.4 + k * 0.7, time);
        // The one being pointed at thickens a little, so it answers the hand.
        const wanted = k === named ? 1 : 0;
        cloud.lit = stage.reduced ? wanted : cloud.lit + (wanted - cloud.lit) * (1 - Math.exp(-delta * 9));
        cloud.fog.material.uniforms.uTime.value = time;
        cloud.fog.material.uniforms.uOpacity.value = Math.min(1, CLOUD_INK * gathered * (1 + CLOUD_LIT * cloud.lit));
        cloud.wisps.rotation.z = time * 0.04 + k * 2;
        cloud.wisps.material.uniforms.uTime.value = time;
        cloud.wisps.material.uniforms.uOpacity.value = 0.07 * fine * gathered;
        cloud.wisps.material.uniforms.uPulse.value = 0.6 * (0.6 + 0.4 * fine) * gathered;
      });
      moveBeads(time);
      root.updateMatrixWorld(true);
      placeTags();
      // A tag is on whole device pixels, and is only touched when it has
      // moved by one: most frames leave the page's own layout alone.
      tags.forEach((tag, k) => {
        if (!tag) return;
        const spot = tagSpots[k];
        const x = Math.round(tagBoxes[k].x * size.dpr);
        const y = Math.round(tagBoxes[k].y * size.dpr);
        if (x === spot.x && y === spot.y) return;
        spot.x = x;
        spot.y = y;
        tag.style.transform = `translate(${x / size.dpr}px, ${y / size.dpr}px)`;
      });
      if (!('placed' in host.dataset)) host.dataset.placed = '';
    },
    dispose() {
      gone = true;
      window.clearTimeout(hold);
      window.removeEventListener('pointermove', onPoint);
      window.removeEventListener('pointerdown', onTouch);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      delete host.dataset.placed;
      tags.forEach((tag) => {
        if (!tag) return;
        tag.style.transform = '';
        tag.removeAttribute('data-shown');
      });
    },
  };
}
