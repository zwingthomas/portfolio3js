// The roof's figure: the sky over the building, turning.
//
// What is information and what is not:
//   - a lamp-coloured star is a note in the journal
//   - a cool star with four rays is a work the journal steers by
//   - a line joins a note to a work it steers by, and the light on it runs
//     from the note to the work
// Everything else is the night: the small stars and the glow round the
// brightest of them, the paler band across them, a shooting star now and
// then, and where anything sits. Positions are an arrangement (sky.js), and
// nothing on the figure is a measurement, so it carries no numbers at all.
//
// The whole sky is one flat sheet a fixed distance in front of the eye,
// turning about the point straight ahead, the way the sky turns about the
// pole. Seen like that every star keeps to a circle, and a straight line on
// the sheet is a straight line on the screen.
//
// Each small star has a short arc behind it, lying along the circle it
// travels. The arcs are drawn out from nothing over the first half minute, as
// they would be on a plate left exposed, and then stay. With motion turned
// off the figure is one frame of that: the plate after a full exposure.
//
// The names in the sky are HTML that this module moves (Sky.jsx writes them),
// so they are real links, stay sharp, and can be reached from the keyboard.
// Each stands beside its star on whichever side keeps it clear of the other
// names, the other stars and the lines. A name that no side keeps clear of a
// name already placed is taken down until there is room, and still comes up
// under the pointer or the keyboard.
//
// update() draws any moment from the time alone, apart from two things that
// are carried from frame to frame: how far the sky has turned (it stops while
// a star is being looked at) and how far each name has slid toward its place.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { GLOW_BLEND, GLSL_NOISE, TAU, clamp, dots, lerp, lines, random, smooth } from '../../shared/stage/kit.js';

const FOV = 50; // degrees, top of the stage to the bottom
const REACH = 2.05; // how far out the sheet of stars runs, as a tangent
const FIELD = 12500; // small stars on the whole sheet; a screen shows a part
const TRAILED = 0.66; // only the brighter third leaves an arc worth drawing
const BLOOMED = 0.982; // and the brightest few have a glow round them
const ARC = 0.27; // the longest arc, in radians of the sky's turn
const ARC_STEPS = 9;
const RIVER = 5200; // faint stars in the paler band
const TURN = TAU / (60 * 15); // radians a second: once round in a quarter hour
const EXPOSE = 32; // seconds for the arcs to draw out
const STILL_TURN = 0; // sky.js gives positions for this moment
const LOOK = 0.022; // how far the eye follows the pointer, in radians
const STREAK_EVERY = 19; // seconds from one chance of a shooting star to the next
const STREAK_LASTS = 0.85; // seconds one is in the air

// CSS pixels, when the figure is shown at its full size.
const NOTE_SIZE = 46;
const FIXED_SIZE = 78;
const LINE_WIDTH = 1.1;
const LINE_GAP = 13;
const LABEL_GAP = 15;
const EDGE = 10; // names keep this far inside the stage
const ROOM = 8; // a name taken down for want of room comes back once it has this much to spare

// The ways a name can stand beside its star: [0] is worked out, away from the
// middle of the chart; the others are right, left, below, above and between.
const D = Math.SQRT1_2;
const SIDES = [null, [1, 0], [-1, 0], [0, 1], [0, -1], [D, D], [-D, D], [D, -D], [-D, -D]];

const GLOW = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  side: DoubleSide,
  ...GLOW_BLEND,
};

// ---------- shaders ----------

// An arc fades toward its tail, and is only as long as the exposure so far.
const TRAIL_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uLength;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vT;
  void main() {
    if (vT > uLength) discard;
    float fade = 1.0 - vT / max(uLength, 0.0001);
    float alpha = uOpacity * vAlpha * fade * fade;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor * uColor, alpha);
    #include <colorspace_fragment>
  }
`;

// A named star: a square that always faces the eye, drawn as a point of
// light, the glow round it, four rays if it is a fixed star, and a thin ring
// when it is the one being looked at.
const STAR_VERTEX = /* glsl */ `
  uniform vec2 uViewport;
  uniform float uScale;
  uniform float uTime;
  attribute vec2 aCorner;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aKind;
  attribute float aOn;
  attribute float aSeed;
  varying vec2 vAt;
  varying vec3 vColor;
  varying float vKind;
  varying float vOn;
  varying float vPx;
  varying float vBreath;
  void main() {
    vec4 centre = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    float px = aSize * uScale * (1.0 + 0.14 * aOn);
    centre.xy += aCorner * px / uViewport * centre.w;
    gl_Position = centre;
    vAt = aCorner;
    vColor = aColor;
    vKind = aKind;
    vOn = aOn;
    vPx = px;
    vBreath = 0.5 + 0.5 * sin(uTime * (0.55 + aSeed * 0.5) + aSeed * 30.0);
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  uniform float uScale;
  varying vec2 vAt;
  varying vec3 vColor;
  varying float vKind;
  varying float vOn;
  varying float vPx;
  varying float vBreath;
  void main() {
    vec2 at = vAt * vPx * 0.5;            // pixels from the middle
    float r = length(at);
    float unit = uScale;                   // one design pixel
    float core = exp(-r * r / (7.5 * unit * unit));
    float glow = exp(-r / (vPx * 0.1)) * (0.62 + 0.12 * vBreath + 0.3 * vOn);
    float thin = 1.0 * unit * unit;
    float reach = vPx * 0.2;
    float rays = exp(-at.y * at.y / thin) * exp(-abs(at.x) / reach) + exp(-at.x * at.x / thin) * exp(-abs(at.y) / reach);
    rays *= vKind * (0.8 + 0.2 * vBreath + 0.3 * vOn);
    float ringAt = vPx * 0.21;
    float ring = (1.0 - smoothstep(0.0, 1.1 * unit, abs(r - ringAt))) * vOn * 0.75;
    float fade = 1.0 - smoothstep(0.8, 1.0, max(abs(vAt.x), abs(vAt.y)));
    float alpha = (core + glow + rays + ring) * fade;
    if (alpha < 0.003) discard;
    vec3 tint = mix(vColor, vec3(1.0), clamp(core * 0.85 + rays * 0.25, 0.0, 1.0));
    gl_FragColor = vec4(tint, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// A line from a note to a work: a ribbon a set number of pixels wide whatever
// the size of the stage, stopping short of the star at each end.
const LINE_VERTEX = /* glsl */ `
  uniform vec2 uViewport;
  uniform float uWidth;
  uniform float uGap;
  uniform float uFeather;
  attribute vec3 aOther;
  attribute float aSide;
  attribute float aEnd;
  attribute float aOn;
  attribute float aSeed;
  varying float vAcross;
  varying float vHalf;
  varying float vT;
  varying float vOn;
  varying float vSeed;
  void main() {
    vec4 here = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec4 there = projectionMatrix * modelViewMatrix * vec4(aOther, 1.0);
    vec2 a = here.xy / here.w * uViewport * 0.5;
    vec2 b = there.xy / there.w * uViewport * 0.5;
    vec2 toward = b - a;
    float span = max(length(toward), 0.0001);
    toward /= span;
    vec2 along = toward * (aEnd < 0.5 ? 1.0 : -1.0);
    vec2 normal = vec2(-along.y, along.x);
    float halfWidth = uWidth * (1.0 + 0.7 * aOn) * 0.5 + uFeather;
    a += toward * min(uGap, span * 0.4) + normal * aSide * halfWidth;
    gl_Position = vec4(a / (uViewport * 0.5) * here.w, here.z, here.w);
    vAcross = aSide * halfWidth;
    vHalf = halfWidth;
    vT = aEnd;
    vOn = aOn;
    vSeed = aSeed;
  }
`;

const LINE_FRAGMENT = /* glsl */ `
  uniform vec3 uFrom;
  uniform vec3 uTo;
  uniform float uOpacity;
  uniform float uPulse;
  uniform float uTime;
  uniform float uFeather;
  varying float vAcross;
  varying float vHalf;
  varying float vT;
  varying float vOn;
  varying float vSeed;
  void main() {
    float edge = 1.0 - smoothstep(vHalf - uFeather, vHalf, abs(vAcross));
    // A soft glint that travels from the note to the work, and fades at each end.
    float at = fract(uTime * 0.075 + vSeed);
    float along = vT - at;
    float head = exp(-along * along * 70.0) * smoothstep(0.0, 0.12, at) * (1.0 - smoothstep(0.88, 1.0, at));
    float alpha = edge * (uOpacity * (1.0 + 1.5 * vOn) + uPulse * head);
    if (alpha < 0.003) discard;
    vec3 tint = mix(mix(uFrom, uTo, smoothstep(0.05, 0.95, vT)), vec3(1.0), head * 0.35);
    gl_FragColor = vec4(tint, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// The glow of the paler band: brightest along its middle, uneven like cloud,
// and one sheet of it, so it costs the same however large the stage is.
const MIST_VERTEX = /* glsl */ `
  attribute vec2 aAt;
  varying vec2 vAt;
  void main() {
    vAt = aAt;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const MIST_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vAt;
  ${GLSL_NOISE}
  void main() {
    float width = 0.19 + 0.06 * sin(vAt.x * 2.3 + 1.1);
    float band = exp(-vAt.y * vAt.y / (2.0 * width * width));
    float cloud = 0.6 + 0.4 * snoise(vec3(vAt.x * 1.5, vAt.y * 3.6, 3.0));
    float lane = 0.72 + 0.28 * snoise(vec3(vAt.x * 4.1 + 9.0, vAt.y * 8.5, 7.0));
    // A grain finer than the screen's steps of brightness, so the glow does
    // not fall into bands.
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float alpha = band * cloud * lane * uOpacity + grain / 255.0;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
    #include <colorspace_fragment>
  }
`;

// A shooting star: the same ribbon, bright at its head and gone at its tail.
const STREAK_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uFeather;
  varying float vAcross;
  varying float vHalf;
  varying float vT;
  void main() {
    float edge = 1.0 - smoothstep(vHalf - uFeather, vHalf, abs(vAcross));
    float alpha = edge * vT * vT * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColor, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// ---------- the night ----------

function night() {
  const pick = random(2026);
  const positions = new Float32Array(FIELD * 3);
  const colors = new Float32Array(FIELD * 3);
  const sizes = new Float32Array(FIELD);
  const arcs = { positions: [], colors: [], alphas: [], t: [] };
  const bloom = [];
  const step = ARC / ARC_STEPS;
  for (let i = 0; i < FIELD; i += 1) {
    const radius = REACH * Math.sqrt(pick());
    const angle = pick() * TAU;
    const u = pick();
    const warmth = pick();
    // Most stars are faint and a few are not, as it is.
    const light = 0.4 + 0.6 * u ** 2.2;
    const tint = [lerp(0.7, 1, warmth), lerp(0.8, 0.97, warmth), lerp(1, 0.93, warmth)];
    positions.set([Math.cos(angle) * radius, Math.sin(angle) * radius, -1], i * 3);
    colors.set([tint[0] * light, tint[1] * light, tint[2] * light], i * 3);
    sizes[i] = 1.2 + 0.75 * u ** 3 + 2.1 * u ** 14;
    // The brightest few get a soft bloom round them.
    if (u > BLOOMED) bloom.push(Math.cos(angle) * radius, Math.sin(angle) * radius, -1, sizes[i] * 6.5);
    if (u < TRAILED) continue;
    // The arc lies behind the star, along the circle it turns on.
    for (let k = 0; k < ARC_STEPS; k += 1) {
      const a = angle - k * step;
      const b = angle - (k + 1) * step;
      arcs.positions.push(Math.cos(a) * radius, Math.sin(a) * radius, -1, Math.cos(b) * radius, Math.sin(b) * radius, -1);
      arcs.colors.push(...tint, ...tint);
      arcs.alphas.push(light, light);
      arcs.t.push(k / ARC_STEPS, (k + 1) / ARC_STEPS);
    }
  }
  const count = bloom.length / 4;
  const bloomPositions = new Float32Array(count * 3);
  const bloomSizes = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    bloomPositions.set(bloom.slice(i * 4, i * 4 + 3), i * 3);
    bloomSizes[i] = bloom[i * 4 + 3];
  }
  return { positions, colors, sizes, arcs, bloomPositions, bloomSizes };
}

// The paler band: a straight stripe across the sheet (a great circle, seen
// this way, is a straight line), thick with faint stars and a little glow.
function river() {
  const pick = random(77);
  const bell = () => Math.sqrt(-2 * Math.log(1 - pick() * 0.9999)) * Math.cos(TAU * pick());
  const lean = 0.62;
  const away = 0.74;
  const cos = Math.cos(lean);
  const sin = Math.sin(lean);
  const put = (out, index, along, across) => {
    out[index * 3] = cos * along - sin * (away + across);
    out[index * 3 + 1] = sin * along + cos * (away + across);
    out[index * 3 + 2] = -1;
  };
  const positions = new Float32Array(RIVER * 3);
  const colors = new Float32Array(RIVER * 3);
  const sizes = new Float32Array(RIVER);
  for (let i = 0; i < RIVER; i += 1) {
    const along = (pick() * 2 - 1) * REACH;
    const width = 0.2 + 0.07 * Math.sin(along * 2.3 + 1.1);
    put(positions, i, along, bell() * width);
    const light = 0.16 + 0.3 * pick() ** 2;
    colors.set([0.74 * light, 0.82 * light, light], i * 3);
    sizes[i] = 0.8 + 0.45 * pick();
  }
  // The glow under them is one sheet laid along the stripe: its corners, and
  // for each corner how far along and across the stripe it is.
  const half = 0.7;
  const glow = new Float32Array(12);
  const at = new Float32Array(8);
  [
    [-REACH, -half],
    [REACH, -half],
    [-REACH, half],
    [REACH, half],
  ].forEach(([along, across], corner) => {
    put(glow, corner, along, across);
    at.set([along, across], corner * 2);
  });
  return { positions, colors, sizes, glow, at };
}

// ---------- the named stars and their lines ----------

function quads(count, attributes) {
  const geometry = new BufferGeometry();
  for (const [name, itemSize] of attributes) {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(count * 4 * itemSize), itemSize));
  }
  const index = new Uint16Array(count * 6);
  for (let i = 0; i < count; i += 1) index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

export default function figure({ scene, camera, host, size, pointer, color, params, invalidate }) {
  const starlight = color('--rf-starlight', '#e4e9f6');
  const lamp = color('--rf-lamp', '#f0b566');
  const cool = color('--rf-cool', '#b9c9f2');
  const haze = color('--rf-haze', '#4d62a3');

  const hero = host.closest('.rf-hero') || host.parentElement;
  const frame = hero ? hero.querySelector('[data-sky-window]') : null;

  const sky = new Group();
  scene.add(sky);

  const far = night();
  const band = river();
  const mistGeometry = new BufferGeometry();
  mistGeometry.setAttribute('position', new BufferAttribute(band.glow, 3));
  mistGeometry.setAttribute('aAt', new BufferAttribute(band.at, 2));
  mistGeometry.setIndex([0, 1, 2, 2, 1, 3]);
  const mist = new Mesh(
    mistGeometry,
    new ShaderMaterial({
      uniforms: { uColor: { value: haze }, uOpacity: { value: 0.2 } },
      vertexShader: MIST_VERTEX,
      fragmentShader: MIST_FRAGMENT,
      ...GLOW,
    }),
  );
  mist.frustumCulled = false;
  const milk = dots({ positions: band.positions, colors: band.colors, sizes: band.sizes, color: starlight, size: 1, attenuate: 0, twinkle: 0.35, mode: 'glow' });
  const arcs = lines({
    positions: new Float32Array(far.arcs.positions),
    colors: new Float32Array(far.arcs.colors),
    alphas: new Float32Array(far.arcs.alphas),
    t: new Float32Array(far.arcs.t),
    color: starlight,
    opacity: 0.2,
    mode: 'glow',
    fragmentShader: TRAIL_FRAGMENT,
    uniforms: { uLength: { value: 0 } },
  });
  const field = dots({ positions: far.positions, colors: far.colors, sizes: far.sizes, color: starlight, size: 1, attenuate: 0, twinkle: 0.5, mode: 'glow' });
  const blooms = dots({ positions: far.bloomPositions, sizes: far.bloomSizes, color: starlight, size: 1, attenuate: 0, soft: 1, twinkle: 0.4, opacity: 0.2, mode: 'glow' });
  sky.add(mist, milk, arcs, blooms, field);

  // A shooting star, now and then. It belongs to the air, not to the sky, so
  // it does not turn with the rest.
  const streakGeometry = quads(1, [
    ['position', 3],
    ['aOther', 3],
    ['aSide', 1],
    ['aEnd', 1],
    ['aOn', 1],
    ['aSeed', 1],
  ]);
  for (let corner = 0; corner < 4; corner += 1) {
    streakGeometry.attributes.aSide.setX(corner, corner % 2 ? 1 : -1);
    streakGeometry.attributes.aEnd.setX(corner, corner < 2 ? 0 : 1);
  }
  const viewport = new Vector2(1, 1);
  const streakMaterial = new ShaderMaterial({
    uniforms: {
      uViewport: { value: viewport },
      uWidth: { value: 1.5 },
      uGap: { value: 0 },
      uFeather: { value: 1 },
      uColor: { value: starlight },
      uOpacity: { value: 0 },
    },
    vertexShader: LINE_VERTEX,
    fragmentShader: STREAK_FRAGMENT,
    ...GLOW,
  });
  const streak = new Mesh(streakGeometry, streakMaterial);
  streak.frustumCulled = false;
  streak.visible = false;
  scene.add(streak);

  const starMaterial = new ShaderMaterial({
    uniforms: { uViewport: { value: viewport }, uScale: { value: 1 }, uTime: { value: 0 } },
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
    ...GLOW,
  });
  const lineMaterial = new ShaderMaterial({
    uniforms: {
      uViewport: { value: viewport },
      uWidth: { value: LINE_WIDTH },
      uGap: { value: LINE_GAP },
      uFeather: { value: 1 },
      uFrom: { value: lamp },
      uTo: { value: cool },
      uOpacity: { value: 0.5 },
      uPulse: { value: 0.5 },
      uTime: { value: 0 },
    },
    vertexShader: LINE_VERTEX,
    fragmentShader: LINE_FRAGMENT,
    ...GLOW,
  });

  // ---------- the chart ----------

  let chart = null;
  let named = null; // the mesh of named stars
  let ties = null; // the mesh of lines
  let spots = []; // one per named star: where it is on the sheet, and how lit
  let links = []; // one per line: the two stars it joins
  let labels = [];
  let ordered = [];
  let tick = 0;
  const spare = { x: 0, y: 0, pushed: 0 };
  const bounds = { top: 0, bottom: 1 }; // names keep to the window, clear of the words under it
  let focus = null;
  let held = Boolean(params.held);
  let inside = Boolean(params.inside);
  const disc = { x: 0, y: 0, radius: 1, unit: 1 }; // where the chart sits on the stage, in CSS pixels

  function build(next) {
    if (named) {
      sky.remove(named, ties);
      named.geometry.dispose();
      ties.geometry.dispose();
    }
    // The names are about to be read off the page again: put back the ones
    // that were taken down, so each is found as Sky.jsx wrote it.
    restore();
    chart = next;
    const stars = chart ? chart.stars : [];
    const joins = chart ? chart.lines : [];
    const at = new Map(stars.map((star, index) => [star.id, index]));
    const pick = random(stars.length * 31 + 5);

    const starGeometry = quads(stars.length, [
      ['position', 3],
      ['aCorner', 2],
      ['aColor', 3],
      ['aSize', 1],
      ['aKind', 1],
      ['aOn', 1],
      ['aSeed', 1],
    ]);
    spots = stars.map((star, index) => {
      const fixed = star.kind === 'fixed';
      const tone = fixed ? cool : lamp;
      const seed = pick();
      for (let corner = 0; corner < 4; corner += 1) {
        const v = index * 4 + corner;
        starGeometry.attributes.aCorner.setXY(v, CORNERS[corner][0], CORNERS[corner][1]);
        starGeometry.attributes.aColor.setXYZ(v, tone.r, tone.g, tone.b);
        starGeometry.attributes.aSize.setX(v, fixed ? FIXED_SIZE : star.newest ? NOTE_SIZE * 1.12 : NOTE_SIZE);
        starGeometry.attributes.aKind.setX(v, fixed ? 1 : 0);
        starGeometry.attributes.aSeed.setX(v, seed);
      }
      return { star, local: new Vector3(), on: 0, wanted: 0, x: 0, y: 0 };
    });
    named = new Mesh(starGeometry, starMaterial);
    named.frustumCulled = false;

    links = joins.filter((join) => at.has(join.from) && at.has(join.to)).map((join) => ({ from: at.get(join.from), to: at.get(join.to), on: 0, wanted: 0 }));
    const lineGeometry = quads(links.length, [
      ['position', 3],
      ['aOther', 3],
      ['aSide', 1],
      ['aEnd', 1],
      ['aOn', 1],
      ['aSeed', 1],
    ]);
    links.forEach((link, index) => {
      const seed = pick();
      for (let corner = 0; corner < 4; corner += 1) {
        const v = index * 4 + corner;
        lineGeometry.attributes.aSide.setX(v, corner % 2 ? 1 : -1);
        lineGeometry.attributes.aEnd.setX(v, corner < 2 ? 0 : 1);
        lineGeometry.attributes.aSeed.setX(v, seed);
      }
    });
    ties = new Mesh(lineGeometry, lineMaterial);
    ties.frustumCulled = false;
    sky.add(ties, named);

    // The names: list items written by Sky.jsx, beside the stage.
    const list = host.parentElement ? host.parentElement.querySelectorAll('[data-star]') : [];
    labels = [];
    list.forEach((node) => {
      const index = at.get(node.dataset.star);
      if (index === undefined) return;
      labels.push({
        node,
        tag: node.querySelector('.rf-star-label'),
        index,
        width: 0,
        height: 0,
        last: '',
        lastTag: '',
        side: 0,
        dx: 0,
        dy: 0,
        placed: false,
        // Whether Sky.jsx marked this star's name as always up; whether the
        // last arrangement found no room for it; and whether the mark is off
        // the page because of that.
        named: node.hasAttribute('data-named'),
        crowded: false,
        lifted: false,
      });
    });
    // The works are given their sides first, then the notes, newest first.
    ordered = [...labels].sort((a, b) => Number(stars[b.index].kind === 'fixed') - Number(stars[a.index].kind === 'fixed'));
    place();
    measure();
    light(true);
  }

  // The names are HTML at their own size, so that size is read, not assumed.
  function measure() {
    for (const label of labels) {
      label.width = label.tag ? label.tag.offsetWidth : 0;
      label.height = label.tag ? label.tag.offsetHeight : 0;
    }
  }

  // Where the chart sits: in the window the page leaves clear for it.
  function place() {
    const focal = size.height / 2 / Math.tan((FOV * Math.PI) / 360);
    let left = 0;
    let top = 0;
    let width = size.width;
    let height = size.height;
    if (frame && frame.offsetWidth > 0 && frame.offsetHeight > 0) {
      width = frame.offsetWidth;
      height = frame.offsetHeight;
      for (let node = frame; node && node !== hero; node = node.offsetParent) {
        left += node.offsetLeft;
        top += node.offsetTop;
      }
    }
    disc.x = left + width / 2;
    disc.y = top + height / 2;
    bounds.top = Math.max(EDGE, top - 4);
    bounds.bottom = Math.min(size.height - EDGE, top + height + 14);
    disc.radius = Math.max(60, Math.min(width / 2 - 24, height / 2 - 20, 330));
    disc.unit = disc.radius / focal;
    // Aim straight at the turning point, then shift the picture so that point
    // lands in the middle of the window. Every circle about it stays a circle.
    camera.fov = FOV;
    camera.rotation.set(0, 0, 0);
    camera.setViewOffset(size.width, size.height, size.width / 2 - disc.x, size.height / 2 - disc.y, size.width, size.height);
    viewport.set(size.width, size.height);

    if (!named) return;
    const positions = named.geometry.attributes.position;
    spots.forEach((spot, index) => {
      spot.local.set(spot.star.x * disc.unit, spot.star.y * disc.unit, -1);
      for (let corner = 0; corner < 4; corner += 1) positions.setXYZ(index * 4 + corner, spot.local.x, spot.local.y, -1);
    });
    positions.needsUpdate = true;
    const ends = ties.geometry.attributes.position;
    const others = ties.geometry.attributes.aOther;
    links.forEach((link, index) => {
      const a = spots[link.from].local;
      const b = spots[link.to].local;
      for (let corner = 0; corner < 4; corner += 1) {
        const here = corner < 2 ? a : b;
        const there = corner < 2 ? b : a;
        ends.setXYZ(index * 4 + corner, here.x, here.y, -1);
        others.setXYZ(index * 4 + corner, there.x, there.y, -1);
      }
    });
    ends.needsUpdate = true;
    others.needsUpdate = true;
  }

  // Which stars and lines are lit: the one looked at, and what it is joined to.
  function light(now) {
    const index = focus === null ? -1 : spots.findIndex((spot) => spot.star.id === focus);
    spots.forEach((spot, at) => {
      spot.wanted = at === index ? 1 : 0;
    });
    links.forEach((link) => {
      link.wanted = link.from === index || link.to === index ? 1 : 0;
    });
    if (now) ease(0);
  }

  function ease(delta) {
    if (!named) return;
    const k = delta > 0 ? 1 - Math.exp(-delta * 9) : 1;
    let moved = false;
    spots.forEach((spot, index) => {
      if (spot.on === spot.wanted) return;
      spot.on += (spot.wanted - spot.on) * k;
      if (Math.abs(spot.wanted - spot.on) < 0.004) spot.on = spot.wanted;
      for (let corner = 0; corner < 4; corner += 1) named.geometry.attributes.aOn.setX(index * 4 + corner, spot.on);
      moved = true;
    });
    if (moved) named.geometry.attributes.aOn.needsUpdate = true;
    moved = false;
    links.forEach((link, index) => {
      if (link.on === link.wanted) return;
      link.on += (link.wanted - link.on) * k;
      if (Math.abs(link.wanted - link.on) < 0.004) link.on = link.wanted;
      for (let corner = 0; corner < 4; corner += 1) ties.geometry.attributes.aOn.setX(index * 4 + corner, link.on);
      moved = true;
    });
    if (moved) ties.geometry.attributes.aOn.needsUpdate = true;
  }

  // ---------- the names ----------

  // Where the middle of a name goes if it stands on one side of its star.
  // Side 0 is "away from the middle of the chart", which swings round as the
  // sky turns; the rest are the eight fixed ways.
  function stand(label, spot, side, grow, out) {
    let dx;
    let dy;
    if (side === 0) {
      dx = spot.x - disc.x;
      dy = spot.y - disc.y;
      const length = Math.hypot(dx, dy);
      if (length < 6) {
        dx = 1;
        dy = 0;
      } else {
        dx /= length;
        dy /= length;
      }
    } else {
      [dx, dy] = SIDES[side];
    }
    const halfWidth = (label.width / 2) * grow;
    const halfHeight = (label.height / 2) * grow;
    const gap = (LABEL_GAP + (spot.star.kind === 'fixed' ? 5 : 0)) * grow;
    // Far enough along that the name's box clears the star.
    const reach = gap + Math.min(halfWidth / Math.max(Math.abs(dx), 0.0001), halfHeight / Math.max(Math.abs(dy), 0.0001));
    out.x = clamp(spot.x + dx * reach, EDGE + halfWidth, Math.max(EDGE + halfWidth, size.width - EDGE - halfWidth));
    out.y = clamp(spot.y + dy * reach, EDGE + halfHeight, Math.max(EDGE + halfHeight, size.height - EDGE - halfHeight));
    out.pushed = Math.abs(out.x - (spot.x + dx * reach)) + Math.abs(out.y - (spot.y + dy * reach));
    return out;
  }

  // Whether two names, as boxes round their middles, lie over each other, or
  // come within `room` of doing so.
  const over = (a, b, room) =>
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x - a.w, b.x - b.w) > -room &&
    Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y - a.h, b.y - b.h) > -room;

  // Takes down the names there was no room for, and puts back the ones there
  // is room for again. Sky.jsx marks a star whose name is always up with
  // data-named, and the floor's stylesheet shows a name for that mark, for the
  // star being looked at, and under the pointer or the keyboard. Lifting the
  // mark leaves the name to the last three. The page is written to once, after
  // every name has been decided.
  function mark() {
    for (const label of labels) {
      if (!label.named || label.lifted === label.crowded) continue;
      label.lifted = label.crowded;
      if (label.crowded) label.node.removeAttribute('data-named');
      else label.node.setAttribute('data-named', 'true');
    }
  }

  // Every name back up, as Sky.jsx wrote it.
  function restore() {
    for (const label of labels) label.crowded = false;
    mark();
  }

  // Chooses a side for every name that is showing, so that no name lies over
  // another name, a named star or a line. A name keeps the side it has unless
  // another is clearly better, so names do not flicker from side to side.
  //
  // Where the best side still lies over a name already placed, there is no
  // room for both. The name being placed is the one taken down (the works are
  // placed first, then the notes, newest first), unless it belongs to the star
  // being looked at: then the names in its way go down instead.
  function arrange(grow) {
    const narrow = size.width < 640;
    const taken = [];
    const marks = [];
    for (const link of links) {
      const a = spots[link.from];
      const b = spots[link.to];
      for (let step = 1; step < 8; step += 1) marks.push(a.x + ((b.x - a.x) * step) / 8, a.y + ((b.y - a.y) * step) / 8);
    }
    for (const label of ordered) {
      const spot = spots[label.index];
      const star = spot.star;
      const showing = star.id === focus || (star.named && (star.kind === 'fixed' || !narrow || star.newest));
      if (!label.tag || !showing) {
        label.side = 0;
        label.crowded = false;
        continue;
      }
      const halfWidth = (label.width / 2) * grow;
      const halfHeight = (label.height / 2) * grow;
      let best = label.side;
      let least = Infinity;
      let held = Infinity;
      for (let side = 0; side < SIDES.length; side += 1) {
        stand(label, spot, side, grow, spare);
        // A little is charged for not standing away from the middle, and
        // rather more for a name the edge of the stage had to push back.
        let cost = (side === 0 ? 0 : 0.3) + spare.pushed * 0.08;
        if (spare.y - halfHeight < bounds.top) cost += (bounds.top - (spare.y - halfHeight)) * 0.06;
        if (spare.y + halfHeight > bounds.bottom) cost += (spare.y + halfHeight - bounds.bottom) * 0.06;
        for (const box of taken) {
          const overX = Math.min(spare.x + halfWidth, box.x + box.w) - Math.max(spare.x - halfWidth, box.x - box.w);
          const overY = Math.min(spare.y + halfHeight, box.y + box.h) - Math.max(spare.y - halfHeight, box.y - box.h);
          if (overX > 0 && overY > 0) cost += 3 + (overX * overY) / 600;
        }
        for (const other of spots) {
          const clear = (other === spot ? 9 : 12) * grow;
          if (Math.abs(other.x - spare.x) < halfWidth + clear && Math.abs(other.y - spare.y) < halfHeight + clear) cost += other === spot ? 4 : 1.5;
        }
        for (let i = 0; i < marks.length; i += 2) {
          if (Math.abs(marks[i] - spare.x) < halfWidth && Math.abs(marks[i + 1] - spare.y) < halfHeight) cost += 0.45;
        }
        if (side === label.side) held = cost;
        if (cost < least) {
          least = cost;
          best = side;
        }
      }
      if (best !== label.side && least < held - 0.5) label.side = best;
      stand(label, spot, label.side, grow, spare);
      const box = { x: spare.x, y: spare.y, w: halfWidth, h: halfHeight, label };
      const looked = star.id === focus;
      // A name that is down waits for a little room to spare before it comes
      // back, so one on the edge of fitting does not blink.
      const inTheWay = taken.filter((other) => over(box, other, label.lifted && !looked ? ROOM : 0));
      label.crowded = inTheWay.length > 0 && !looked;
      if (label.crowded) continue;
      for (const other of inTheWay) {
        other.label.crowded = true;
        taken.splice(taken.indexOf(other), 1);
      }
      taken.push(box);
    }
    mark();
  }

  build(params.chart || null);
  focus = params.focus ?? null;
  light(true);

  let gone = false;
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (gone) return;
      measure();
      invalidate();
    });
  }
  // The window can change shape without the stage doing so (the words under it
  // re-wrap), so it is watched on its own.
  const watcher = frame
    ? new ResizeObserver(() => {
        if (gone) return;
        place();
        measure();
        invalidate();
      })
    : null;
  if (watcher) watcher.observe(frame);

  let turn = STILL_TURN;
  let pace = 1;
  const world = new Vector3();

  return {
    still: 60,
    resize() {
      const ratio = size.dpr;
      for (const cloud of [milk, blooms, field]) cloud.material.uniforms.uPixelRatio.value = ratio;
      place();
      measure();
    },
    setParams(next) {
      inside = Boolean(next.inside);
      held = Boolean(next.held);
      if ((next.chart || null) !== chart) build(next.chart || null);
      const wanted = next.focus ?? null;
      if (wanted !== focus) {
        focus = wanted;
        light(false);
      }
    },
    update(time, delta) {
      // How small the page is being shown: about a third through the cab's
      // doors, 1 once the visitor is standing in the room. A star that fine
      // would vanish when the browser shrank it, so everything is drawn
      // larger there, by less than it is shrunk.
      const shown = inside || size.width < 2 ? 1 : clamp(host.getBoundingClientRect().width / size.width, 0.2, 1);
      const larger = shown ** -0.72;
      const coarse = size.dpr >= 2 ? 1 : 0.62; // a hairline is twice the ink on a coarse screen

      // The sky stops while a star is being looked at, so it can be picked.
      pace = delta > 0 ? pace + ((held ? 0 : 1) - pace) * (1 - Math.exp(-delta * 3.5)) : pace;
      turn += delta * TURN * pace;
      sky.rotation.z = turn;
      camera.rotation.set(-pointer.y * LOOK * 0.7, -pointer.x * LOOK, 0);
      camera.updateMatrixWorld();
      sky.updateMatrixWorld(true);
      ease(delta);

      field.material.uniforms.uTime.value = time;
      field.material.uniforms.uSize.value = larger;
      blooms.material.uniforms.uTime.value = time;
      blooms.material.uniforms.uSize.value = larger;
      milk.material.uniforms.uTime.value = time;
      milk.material.uniforms.uSize.value = larger;
      milk.material.uniforms.uOpacity.value = lerp(0.6, 1, smooth(0.4, 1, shown));
      arcs.material.uniforms.uLength.value = smooth(0.6, 0.6 + EXPOSE, time);
      arcs.material.uniforms.uOpacity.value = 0.27 * coarse * Math.min(2.4, shown ** -0.85);
      starMaterial.uniforms.uTime.value = time;
      starMaterial.uniforms.uScale.value = shown ** -0.6;
      lineMaterial.uniforms.uTime.value = time;
      lineMaterial.uniforms.uWidth.value = LINE_WIDTH * shown ** -0.85;
      lineMaterial.uniforms.uGap.value = LINE_GAP * shown ** -0.6;
      // The soft edge of a line is one pixel of the screen, however it is shown.
      lineMaterial.uniforms.uFeather.value = 1 / (size.dpr * shown);

      // A shooting star is worked out from the time alone: which stretch of
      // the timetable this is, and where in the sky that one falls. A frame
      // drawn on its own (motion off) never has one.
      const slot = Math.floor(time / STREAK_EVERY);
      const dice = random(slot * 7919 + 11);
      const starts = slot * STREAK_EVERY + 2 + dice() * (STREAK_EVERY - 4);
      const flown = (time - starts) / STREAK_LASTS;
      const falls = dice() > 0.3 && delta > 0 && flown > 0 && flown < 1;
      streak.visible = falls;
      if (falls) {
        const fromX = lerp(0.12, 0.88, dice()) * size.width;
        const fromY = lerp(0.06, 0.34, dice()) * size.height;
        const slope = lerp(0.3, 0.85, dice()) * (dice() > 0.5 ? 1 : -1);
        const run = lerp(150, 300, dice()) * Math.min(1, size.width / 900);
        const dirX = Math.cos(slope) * Math.sign(slope);
        const dirY = Math.abs(Math.sin(slope));
        const head = 1 - (1 - flown) ** 2;
        const tail = Math.max(0, head - 0.42);
        // Stage pixels to the sheet: the turning point is straight ahead.
        const focal = size.height / 2 / Math.tan((FOV * Math.PI) / 360);
        const toSheet = (px, py, attribute, index) => attribute.setXYZ(index, (px - disc.x) / focal, -(py - disc.y) / focal, -1);
        const ends = streak.geometry.attributes.position;
        const others = streak.geometry.attributes.aOther;
        for (let corner = 0; corner < 4; corner += 1) {
          const here = corner < 2 ? tail : head;
          const there = corner < 2 ? head : tail;
          toSheet(fromX + dirX * run * here, fromY + dirY * run * here, ends, corner);
          toSheet(fromX + dirX * run * there, fromY + dirY * run * there, others, corner);
        }
        ends.needsUpdate = true;
        others.needsUpdate = true;
        streakMaterial.uniforms.uOpacity.value = 0.85 * Math.sin(Math.PI * flown) ** 0.7;
        streakMaterial.uniforms.uWidth.value = 1.5 * shown ** -0.85;
        streakMaterial.uniforms.uFeather.value = 1 / (size.dpr * shown);
      }

      // Where each named star has got to, for the names laid over the canvas.
      for (const spot of spots) {
        world.copy(spot.local).applyMatrix4(sky.matrixWorld).project(camera);
        spot.x = (world.x * 0.5 + 0.5) * size.width;
        spot.y = (-world.y * 0.5 + 0.5) * size.height;
      }
      const grow = shown ** -0.55;
      // Which side of its star each name stands on is settled a few times a
      // second, and every time a single frame is drawn on its own.
      tick += 1;
      if (delta === 0 || tick % 6 === 1) arrange(grow);
      const settle = delta > 0 ? 1 - Math.exp(-delta * 9) : 1;
      for (const label of labels) {
        const spot = spots[label.index];
        const here = `translate3d(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px, 0) scale(${grow.toFixed(3)})`;
        if (here !== label.last) {
          label.node.style.transform = here;
          label.last = here;
        }
        if (!label.tag) continue;
        stand(label, spot, label.side, grow, spare);
        // In the name's own pixels, from its star to its top left corner.
        const wantX = (spare.x - spot.x) / grow - label.width / 2;
        const wantY = (spare.y - spot.y) / grow - label.height / 2;
        if (label.placed) {
          label.dx += (wantX - label.dx) * settle;
          label.dy += (wantY - label.dy) * settle;
        } else {
          label.dx = wantX;
          label.dy = wantY;
          label.placed = true;
        }
        const there = `translate(${label.dx.toFixed(1)}px, ${label.dy.toFixed(1)}px)`;
        if (there !== label.lastTag) {
          label.tag.style.transform = there;
          label.lastTag = there;
        }
      }
    },
    dispose() {
      gone = true;
      if (watcher) watcher.disconnect();
      restore();
      for (const label of labels) {
        label.node.style.transform = '';
        if (label.tag) label.tag.style.transform = '';
      }
    },
  };
}
