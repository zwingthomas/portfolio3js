// The card's figure: the loop, drawn the way a pen plotter would draw it.
//
// One closed curve, a torus knot that goes round the loop many times before it
// meets its own tail. It spreads out over the far side, where the work is
// done, and is drawn together to go through the gate at the front. The figure
// opens by drawing that curve, pass after pass, faster and faster. Then dots
// ride it, one for each cycle: on at the pick, off where the lap ends, each
// one inking the pass it is on. At the gate a dot shows how its cycle ended,
// green if it carried a landed commit and hollow if it did not, in the
// proportion the floor's own figures give: WINDOW.landed in WINDOW.total. From
// the end of the lap it runs out along a straight line, the cycle log.
//
// Everything is a function of the clock alone, so any moment can be drawn on
// its own: the still frame under reduced motion is simply one of them, and a
// pause holds the clock where it is.
//
// The room is drawn small behind the elevator doors before the visitor steps
// in. A hairline drawn at a third of its size is no line at all, so the ink
// is laid on heavier the smaller the room is shown.
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  LineSegments,
  NormalBlending,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { TAU, clamp, dots, lineMaterial, lines, random, smooth } from '../../shared/stage/kit.js';
import { GATE_SUITES, WINDOW } from './data.js';

// ---------- the curve ----------

const PASSES = 55; // times the curve goes round the loop
const TURNS = 21; // times it winds round the tube on the way. 21 in 55 is the golden angle a pass
const SEGMENTS = 160; // straight pieces in one pass
const TUBE_MAX = 0.35; // tube radius at its widest, the loop's own radius being 1
const TUBE_MIN = 0.062; // and where it goes through the gate
const FLAT = 0.84; // the tube is a little wider than it is tall
const STRAND = TAU * (TURNS / PASSES); // how far round the tube one pass carries the curve
const TWIST = 0.045; // how fast the braid rolls about its own centre line, in radians a second

// Places on the loop, as fractions of a lap from where a lap ends, in the direction of travel.
const PICK = 50 / 360;
const ASSEMBLE = 104 / 360;
const WORK = 200 / 360;
const GATE = 328 / 360;
const SECTIONS = [PICK, ASSEMBLE, WORK, GATE]; // where the braid is cut to show its passes

// Tube radius at a place on the loop: closed from the gate to the end of the
// lap, open widest on the far side.
function tube(lap) {
  const open = Math.sin(Math.PI * clamp(lap / GATE)) ** 1.5;
  return TUBE_MIN + (TUBE_MAX - TUBE_MIN) * open;
}

// The point at `lap` round the loop and `theta` round the tube, `out` from the tube's surface.
function place(target, lap, theta, out = 0) {
  const phi = lap * TAU;
  const radius = tube(lap) + out;
  const ring = 1 + radius * Math.cos(theta);
  return target.set(ring * Math.sin(phi), FLAT * radius * Math.sin(theta), ring * Math.cos(phi));
}

// The same point, worked out on the graphics card. A vertex carries its angle
// round the loop, its angle round the tube and the tube's radius there.
const ON_CURVE = /* glsl */ `
  uniform float uTwist;
  vec3 onCurve(vec3 at) {
    float theta = at.y + uTwist;
    float ring = 1.0 + at.z * cos(theta);
    return vec3(ring * sin(at.x), ${FLAT.toFixed(3)} * at.z * sin(theta), ring * cos(at.x));
  }
`;

const BRAID_VERTEX = /* glsl */ `
  uniform float uNear;
  uniform float uFar;
  uniform float uFloor;
  uniform vec2 uNudge;
  attribute float aAlpha;
  attribute float aT;
  varying float vWeight;
  varying float vDepth;
  varying float vT;
  varying float vLap;
  ${ON_CURVE}
  void main() {
    vec4 mv = modelViewMatrix * vec4(onCurve(position), 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.xy += uNudge * gl_Position.w;
    vDepth = mix(1.0, uFloor, smoothstep(uNear, uFar, -mv.z));
    vWeight = aAlpha;
    vT = aT;
    vLap = position.x / ${TAU.toFixed(6)};
  }
`;

// A hairline with wet ink on it in two places: just behind the pen while the
// curve is first being drawn, and just behind each dot once the cycles ride.
// uDrawn is how much of the curve exists yet; uCore picks the short, dark end
// of a trail over its long tail, so a second pass can thicken only the tip.
const BRAID_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;
  uniform float uFrequency;
  uniform float uSpeed;
  uniform float uDrawn;
  uniform float uRide;
  uniform float uCore;
  varying float vWeight;
  varying float vDepth;
  varying float vT;
  varying float vLap;
  void main() {
    float there = 1.0 - smoothstep(uDrawn - 0.0004, uDrawn, vT);
    float pen = smoothstep(uDrawn - 0.03, uDrawn, vT) * step(uDrawn, 1.5);
    float behind = fract(vT * uFrequency - uTime * uSpeed);
    float trail = mix(pow(behind, 13.0), pow(behind, 80.0), uCore);
    trail *= uRide * smoothstep(${(PICK - 0.02).toFixed(4)}, ${(PICK + 0.02).toFixed(4)}, vLap);
    float fresh = max(trail, pow(pen, 1.0 + 5.0 * uCore));
    float alpha = (uOpacity * vWeight + uPulse * fresh) * vDepth * there;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColor, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

const SECTION_VERTEX = /* glsl */ `
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uNear;
  uniform float uFar;
  uniform float uFloor;
  attribute vec3 aColor;
  attribute float aSize;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  ${ON_CURVE}
  void main() {
    vec4 mv = modelViewMatrix * vec4(onCurve(position), 1.0);
    gl_Position = projectionMatrix * mv;
    float px = uSize * aSize * uPixelRatio;
    vAlpha = mix(1.0, uFloor, smoothstep(uNear, uFar, -mv.z)) * min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = aColor;
  }
`;

// ---------- the cycles ----------

// DOTS and PASSES share no factor, so dots spaced evenly along the whole curve
// are also spaced evenly round the loop, each on a pass of its own.
const DOTS = 12; // cycles on the loop at once
const LAP = 16; // seconds a lap takes
const SWING = 0.4; // how much quicker a dot is at the front than at the back
const SETTLE = 0.9; // seconds a mark takes to slow to the log's pace
const PITCH = 10.5; // CSS pixels from one mark on the log to the next
const LOG_MARKS = 72; // most the log can hold at once
const SHOWN = 0.014; // how far past the gate, in laps, a dot takes to show how its cycle ended

// Round the loop, as a fraction, after `clock` of a lap's time: quick past the
// front, slow across the far side. `clockAt` is the same thing read backwards.
const along = (clock) => clock + (SWING * Math.sin(TAU * clock)) / TAU;
function clockAt(lap) {
  let clock = lap;
  for (let step = 0; step < 24; step += 1) clock -= (along(clock) - lap) / (1 + SWING * Math.cos(TAU * clock));
  return clock;
}

// A fixed order for one window of cycles, with exactly WINDOW.landed of them
// carrying a landed commit. The log does not say which ones did: the order is drawn.
function windowOrder() {
  const pick = random(7);
  const order = Array.from({ length: WINDOW.total }, (_, index) => index < WINDOW.landed);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(pick() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const CYCLE_VERTEX = /* glsl */ `
  uniform float uPixelRatio;
  uniform float uHalo;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aOpen;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vOpen;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vPx = aSize * uPixelRatio;
    vAlpha = aAlpha * step(0.01, aSize);
    vOpen = aOpen;
    vColor = aColor;
    gl_PointSize = vPx + 2.0 * uHalo * uPixelRatio + 2.0;
  }
`;

// A dot with a ring of bare paper round it, so it reads on top of the line
// work. An open dot keeps only its outline.
const CYCLE_FRAGMENT = /* glsl */ `
  uniform vec3 uPaper;
  uniform float uPixelRatio;
  uniform float uHalo;
  uniform float uStroke;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vOpen;
  varying float vPx;
  void main() {
    float halo = uHalo * uPixelRatio;
    float d = length(gl_PointCoord - 0.5) * (vPx + 2.0 * halo + 2.0);
    float edge = vPx * 0.5;
    float disc = 1.0 - smoothstep(edge - 0.6, edge + 0.6, d);
    float stroke = uStroke * uPixelRatio;
    float ring = disc * smoothstep(edge - stroke - 0.6, edge - stroke + 0.6, d);
    float inked = mix(disc, ring, vOpen);
    float cleared = 1.0 - smoothstep(edge + halo - 1.2, edge + halo, d);
    float alpha = max(inked, cleared * 0.92) * vAlpha;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uPaper, vColor, inked), alpha);
    #include <colorspace_fragment>
  }
`;

// ---------- the opening ----------

// The plotter draws the curve first. The pen is slow enough on its first pass
// to be followed, then quickens until the last passes are a blur.
const INK_AT = 0.35; // seconds before the pen comes down
const INK_FOR = 2.9; // seconds it takes to draw every pass
const INK_EASE = 2.2;
const RIDING = INK_AT + INK_FOR; // the clock time at which the cycles set off

// ---------- the view ----------

const FOV = 17;
const TILT = (27 * Math.PI) / 180; // how far above the loop's plane the eye sits
const STROKE = 24; // points in the green stroke from the gate to the end of the lap
const DRY = 0.9; // seconds that stroke stays after the dot has left

const flat = (points) => points.flatMap((point) => [point.x, point.y, point.z]);

export default function figure(stage) {
  const { scene, camera, host, size, pointer, color } = stage;
  const ink = color('--tx-ink', '#1e1a13');
  const pencil = color('--tx-rest', '#8f8674');
  const paper = color('--tx-page', '#fffdf7');
  const landed = color('--tx-orbit-landed', '#1c6b2a');

  let options = stage.params || {};

  const group = new Group();
  scene.add(group);
  const spot = new Vector3();
  const probe = new Vector3();

  // The braid: every pass of the one curve, as hairlines. `when` is the time
  // at which a dot is at each vertex, which is what the wet ink follows.
  const count = PASSES * SEGMENTS * 2;
  const positions = new Float32Array(count * 3);
  const when = new Float32Array(count);
  const weights = new Float32Array(count);
  const weigh = random(7);
  const clocks = Array.from({ length: SEGMENTS + 1 }, (_, piece) => clockAt(piece / SEGMENTS));
  for (let pass = 0, v = 0; pass < PASSES; pass += 1) {
    const weight = 0.6 + 0.4 * weigh();
    for (let piece = 0; piece < SEGMENTS; piece += 1) {
      for (let end = 0; end < 2; end += 1, v += 1) {
        const lap = (piece + end) / SEGMENTS;
        positions.set([lap * TAU, STRAND * (pass + lap), tube(lap)], v * 3);
        when[v] = (pass + clocks[piece + end]) / PASSES;
        weights[v] = weight;
      }
    }
  }
  const drawn = {
    color: ink,
    frequency: DOTS,
    speed: DOTS / (LAP * PASSES),
    mode: 'ink',
    vertexShader: BRAID_VERTEX,
    fragmentShader: BRAID_FRAGMENT,
  };
  const inkUniforms = (core) => ({
    uTwist: { value: 0 },
    uFloor: { value: 0.36 },
    uNudge: { value: new Vector2() },
    uDrawn: { value: 0 },
    uRide: { value: 0 },
    uCore: { value: core },
  });
  const braid = lines({ positions, t: when, alphas: weights, ...drawn, opacity: 0.36, pulse: 0.62, uniforms: inkUniforms(0) });
  braid.renderOrder = 1;
  group.add(braid);
  // The same lines twice more, a pixel to either side. The first thickens a
  // whole trail (and, in the doorway, the whole curve); the second only the
  // tip of one, so a fresh stroke tapers the way a wet one does.
  const again = (core, pulse) => {
    const copy = new LineSegments(braid.geometry, lineMaterial({ ...drawn, opacity: 0, pulse, uniforms: inkUniforms(core) }));
    copy.frustumCulled = false;
    copy.renderOrder = 1;
    group.add(copy);
    return copy;
  };
  const wet = again(0, 0.5);
  const tip = again(1, 0.7);
  const inked = [braid, wet, tip];

  // A section through the braid at each station: where every pass crosses it.
  const cuts = new Float32Array(SECTIONS.length * PASSES * 3);
  SECTIONS.forEach((lap, station) => {
    for (let pass = 0; pass < PASSES; pass += 1) {
      cuts.set([lap * TAU, STRAND * (pass + lap), tube(lap)], (station * PASSES + pass) * 3);
    }
  });
  const sections = dots({
    positions: cuts,
    color: ink,
    size: 1.7,
    opacity: 0,
    mode: 'ink',
    vertexShader: SECTION_VERTEX,
    uniforms: { uTwist: { value: 0 }, uFloor: { value: 0.36 } },
  });
  sections.renderOrder = 2;
  group.add(sections);

  // Construction lines, in pencil: the loop's centre line, dashed, and a cross at its middle.
  const guide = [];
  const DASHES = 120;
  for (let dash = 0; dash < DASHES; dash += 2) {
    const a = (dash / DASHES) * TAU;
    const b = ((dash + 1) / DASHES) * TAU;
    guide.push(Math.sin(a), 0, Math.cos(a), Math.sin(b), 0, Math.cos(b));
  }
  guide.push(-0.07, 0, 0, 0.07, 0, 0, 0, 0, -0.07, 0, 0, 0.07);
  const guides = lines({ positions: new Float32Array(guide), color: pencil, opacity: 0.55, mode: 'ink' });
  guides.renderOrder = 0;
  group.add(guides);

  // Heavier strokes, for the parts that are not the curve. `width` is in CSS
  // pixels at full size; `press()` lays every one of them on heavier.
  const heavies = [];
  const heavy = (Line, geometry, points, width, tint = ink, order = 3) => {
    geometry.setPositions(points);
    const line = new Line(
      geometry,
      new LineMaterial({ color: tint, linewidth: width, transparent: true, opacity: 1, depthTest: false, depthWrite: false }),
    );
    line.frustumCulled = false;
    line.renderOrder = order;
    group.add(line);
    heavies.push({ line, width });
    return line;
  };
  // A stroke whose points are rewritten in place: no new buffers once it exists.
  const rewritable = (line) => {
    const data = line.geometry.attributes.instanceStart.data;
    const segments = data.array.length / 6;
    const write = (offset, point) => {
      data.array[offset] = point.x;
      data.array[offset + 1] = point.y;
      data.array[offset + 2] = point.z;
    };
    return {
      // A point ends one piece of the stroke and begins the next.
      set(index, point) {
        if (index < segments) write(index * 6, point);
        if (index > 0) write((index - 1) * 6 + 3, point);
      },
      show(howMany) {
        line.geometry.instanceCount = Math.max(0, Math.min(segments, howMany));
        line.visible = howMany > 0;
        data.needsUpdate = true;
      },
    };
  };

  // The cycle log: the tangent to the loop where a lap ends, and a stroke
  // across it to mark that place.
  const LOG = 9;
  const logLine = heavy(Line2, new LineGeometry(), [0, 0, 1, LOG, 0, 1], 1.1);
  const logEnd = rewritable(logLine);
  const lapEnd = heavy(Line2, new LineGeometry(), [0, -0.1, 1, 0, 0.1, 1], 1.15);

  // The gate: a hoop the whole braid goes through, with a mark for each suite it runs.
  const HOOP = 0.125;
  const HOOP_STEPS = 72;
  const hoopAt = (angle, radius) => {
    const phi = GATE * TAU;
    const reach = 1 + radius * Math.cos(angle);
    return new Vector3(reach * Math.sin(phi), radius * Math.sin(angle), reach * Math.cos(phi));
  };
  const hoop = heavy(
    Line2,
    new LineGeometry(),
    flat(Array.from({ length: HOOP_STEPS + 1 }, (_, step) => hoopAt((step / HOOP_STEPS) * TAU, HOOP))),
    1.5,
  );
  const suites = heavy(
    LineSegments2,
    new LineSegmentsGeometry(),
    flat(
      GATE_SUITES.flatMap((_, suite) => {
        const angle = ((suite + 0.5) / GATE_SUITES.length) * TAU;
        return [hoopAt(angle, HOOP * 1.22), hoopAt(angle, HOOP * 1.62)];
      }),
    ),
    1.15,
  );

  // What a landed cycle leaves on the curve: its pass from the gate to the end
  // of the lap, in green. One is being drawn and one is drying at most.
  const strokes = [0, 1].map(() => {
    const line = heavy(Line2, new LineGeometry(), new Float32Array(STROKE * 3), 1.7, landed, 4);
    line.visible = false;
    return { line, points: rewritable(line) };
  });

  // The cycles: the dots on the loop, the marks they left on the log, and the
  // pen that draws the curve at the start.
  const PEN = DOTS + LOG_MARKS;
  const total = PEN + 1;
  const cycleGeometry = new BufferGeometry();
  const at = new Float32Array(total * 3);
  const tint = new Float32Array(total * 3);
  const sizes = new Float32Array(total);
  const shown = new Float32Array(total);
  const open = new Float32Array(total);
  cycleGeometry.setAttribute('position', new BufferAttribute(at, 3));
  cycleGeometry.setAttribute('aColor', new BufferAttribute(tint, 3));
  cycleGeometry.setAttribute('aSize', new BufferAttribute(sizes, 1));
  cycleGeometry.setAttribute('aAlpha', new BufferAttribute(shown, 1));
  cycleGeometry.setAttribute('aOpen', new BufferAttribute(open, 1));
  const cycleBuffers = Object.values(cycleGeometry.attributes);
  const cycles = new Points(
    cycleGeometry,
    new ShaderMaterial({
      uniforms: {
        uPaper: { value: paper },
        uPixelRatio: { value: size.dpr },
        uHalo: { value: 1.6 },
        uStroke: { value: 1.15 },
      },
      vertexShader: CYCLE_VERTEX,
      fragmentShader: CYCLE_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: NormalBlending,
    }),
  );
  cycles.frustumCulled = false;
  cycles.renderOrder = 5;
  group.add(cycles);

  // `dye` runs from ink (0) to the colour of a landed commit (1).
  function setDot(index, point, dye, diameter, alpha, hollow) {
    const i = index * 3;
    at[i] = point.x;
    at[i + 1] = point.y;
    at[i + 2] = point.z;
    tint[i] = ink.r + (landed.r - ink.r) * dye;
    tint[i + 1] = ink.g + (landed.g - ink.g) * dye;
    tint[i + 2] = ink.b + (landed.b - ink.b) * dye;
    sizes[index] = diameter;
    shown[index] = alpha;
    open[index] = hollow;
  }

  const order = windowOrder();
  const lands = (cycle) => order[((cycle % order.length) + order.length) % order.length];
  const gateClock = clockAt(GATE); // when, in a lap's time, a dot is at the gate
  const leaving = (TAU * (1 + SWING)) / LAP; // a dot's speed where its lap ends

  // Set in resize(): how hard the pen is pressed for this screen, how much of
  // the log the stage shows, how fast a mark moves along it once it has
  // settled, and how long it lasts.
  let dot = 3.9;
  let hair = 0.36;
  let logLength = 2.4;
  let perPixel = 0.01; // distance along the log that one CSS pixel covers
  let logPace = 0.05;
  let logLife = 30;
  // Set in update(): how much heavier everything is drawn because the room is shown small.
  let pressed = 0;

  // The marks keep the same spacing on the page whatever the stage's size, so
  // a longer log simply holds more of them. Heavier marks are set further apart.
  function pace(weight) {
    const longest = ((LOG_MARKS - 2) * LAP) / DOTS;
    logPace = Math.max((PITCH * weight ** 0.5 * perPixel * DOTS) / LAP, logLength / longest);
    logLife = SETTLE + Math.max(0, logLength - leaving * SETTLE) / logPace;
  }

  function press(weight) {
    if (Math.abs(weight - pressed) < 0.01) return;
    pressed = weight;
    const extra = weight - 1;
    braid.material.uniforms.uOpacity.value = Math.min(0.95, hair * (1 + 1.5 * extra));
    wet.material.uniforms.uOpacity.value = Math.min(0.8, hair * 1.6 * clamp(extra));
    cycles.material.uniforms.uHalo.value = 1.6 * weight;
    cycles.material.uniforms.uStroke.value = 1.15 * weight;
    guides.material.uniforms.uOpacity.value = Math.min(0.9, 0.55 * weight);
    heavies.forEach((entry) => {
      entry.line.material.linewidth = entry.width * weight;
    });
    pace(weight);
  }

  // The station names are the page's own text; the scene only puts them in place.
  const tags = [...host.querySelectorAll('[data-at]')].map((node) => ({ node, x: NaN, y: NaN }));
  // The log's name stands under the log, beside the name of the last station.
  // On a small sheet, or with the lettering set larger, there is no room for
  // the two side by side: the station's name is moved along to make it, and
  // if that is not enough the log's name stands over the log (seatLog below).
  let logOver = false;
  const anchors = {
    'step-0': () => spot.set(1.16, 0.1, 0.5),
    'step-1': () => place(spot, ASSEMBLE, 0, 0.13),
    'step-2': () => place(spot, WORK, Math.PI / 2, 0.16),
    'step-3': () => spot.copy(hoopAt(-0.35, HOOP * 2.3)),
    'step-4': () => spot.set(0.02, -0.2, 1),
    log: () => spot.set(logLength * 0.86, logOver ? 0.11 : -0.12, 1),
  };
  const tagAt = (name) => tags.find((tag) => tag.node.dataset.at === name);

  // Where an anchor is on the stage, in CSS pixels, with the sheet squared up.
  function onSheet(anchor) {
    anchor().project(camera);
    return { x: (spot.x * 0.5 + 0.5) * size.width, y: (-spot.y * 0.5 + 0.5) * size.height };
  }

  // Makes room between the last station's name and the log's, from the names
  // as the page has set them at this moment. The sheet sways by a few pixels,
  // so names are kept that much further apart than touching.
  const APART = 14; // CSS pixels between two names on one line
  function seatLog() {
    const land = tagAt('step-4');
    const log = tagAt('log');
    if (!land || !log) return;
    logOver = false;
    let shift = 0;
    const landAt = onSheet(anchors['step-4']);
    const logAt = onSheet(anchors.log);
    const em = parseFloat(getComputedStyle(land.node).fontSize) || 11;
    const tall = Math.max(land.node.offsetHeight, log.node.offsetHeight);
    // The last station's name starts 1.2em left of its anchor (the stylesheet
    // says so) and runs right; the log's ends at its own anchor.
    const landLeft = landAt.x - 1.2 * em;
    const short = APART - (logAt.x - log.node.offsetWidth - (landLeft + land.node.offsetWidth));
    const sameLine = Math.abs(landAt.y - logAt.y) < tall + 6;
    if (log.node.offsetWidth > 0 && short > 0 && sameLine) {
      // How far the station's name can go before it meets the gate's, which
      // ends at its own anchor and is centred on it.
      const gate = tagAt('step-3');
      let room = Infinity;
      if (gate && gate.node.offsetWidth > 0) {
        const gateAt = onSheet(anchors['step-3']);
        const inTheWay = Math.abs(gateAt.y - (landAt.y + land.node.offsetHeight / 2)) < tall + 4;
        if (inTheWay) room = Math.max(0, landLeft - gateAt.x - APART);
      }
      shift = Math.min(short, room);
      logOver = shift < short - 0.5;
      if (logOver) shift = 0;
    }
    land.node.style.setProperty('--tx-tag-shift', `${Math.round(shift)}px`);
    log.node.toggleAttribute('data-over', logOver);
    log.x = NaN;
  }

  function placeTags() {
    tags.forEach((tag) => {
      const anchor = anchors[tag.node.dataset.at];
      if (!anchor) return;
      anchor().applyMatrix4(group.matrixWorld).project(camera);
      const x = Math.round((spot.x * 0.5 + 0.5) * size.width * 2) / 2;
      const y = Math.round((-spot.y * 0.5 + 0.5) * size.height * 2) / 2;
      if (x === tag.x && y === tag.y) return;
      tag.x = x;
      tag.y = y;
      tag.node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });
  }

  // The names are measured again once the page's own typeface has arrived.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!host.isConnected) return;
      seatLog();
      stage.invalidate();
    });
  }

  // The pause holds the figure's own clock while the stage's keeps running.
  let lost = 0;
  let held = null;

  return {
    // A moment with a landed cycle's green stroke on the curve and the mark before it just leaving along the log.
    still: 45,

    setParams(next) {
      options = next || {};
    },

    resize(next) {
      const { width, height } = next;
      camera.fov = FOV;
      // The loop's radius on the stage, and where its middle sits.
      const radius = Math.min(height * 0.53, width * 0.262);
      const distance = height / (2 * Math.tan((FOV * Math.PI) / 360) * radius);
      camera.position.set(0, Math.sin(TILT) * distance, Math.cos(TILT) * distance);
      camera.lookAt(0, 0, 0);
      const middleX = radius * 1.5;
      const middleY = height * 0.47;
      camera.setViewOffset(width, height, width / 2 - middleX, height / 2 - middleY, width, height);
      camera.updateMatrixWorld();

      [...inked, sections].forEach((object) => {
        object.material.uniforms.uNear.value = distance - 1.05;
        object.material.uniforms.uFar.value = distance + 1.25;
      });
      // One device pixel to either side, in the units the graphics card positions things in.
      wet.material.uniforms.uNudge.value.set(1.2 / (width * next.dpr), 1.6 / (height * next.dpr));
      tip.material.uniforms.uNudge.value.set(-1.2 / (width * next.dpr), -1.6 / (height * next.dpr));
      sections.material.uniforms.uPixelRatio.value = next.dpr;
      cycles.material.uniforms.uPixelRatio.value = next.dpr;
      // A hairline is one device pixel wide, which is twice the ink on a
      // screen with half the pixels: there the lines are drawn lighter and
      // the dots a little larger.
      const fine = clamp(next.dpr - 1);
      hair = 0.25 + 0.13 * fine;
      wet.material.uniforms.uPulse.value = 0.22 + 0.3 * fine;
      tip.material.uniforms.uPulse.value = 0.3 + 0.4 * fine;
      sections.material.uniforms.uSize.value = 2.1 - 0.4 * fine;
      dot = 4.4 - 0.5 * fine;
      pressed = 0;

      // How far along the log the stage's right edge is.
      let low = 0;
      let high = LOG;
      for (let step = 0; step < 22; step += 1) {
        const middle = (low + high) / 2;
        probe.set(middle, 0, 1).project(camera);
        if ((probe.x * 0.5 + 0.5) * width < width - 6) low = middle;
        else high = middle;
      }
      logLength = low;
      perPixel = logLength / Math.max(1, width - middleX);
      pace(1);
      seatLog();
    },

    update(time) {
      if (options.paused && held === null) held = time - lost;
      if (!options.paused && held !== null) {
        lost = time - held;
        held = null;
      }
      const clock = held === null ? time - lost : held;

      // The room behind the doors is the same page drawn small. Measure how
      // small, and press harder to match. With motion off there is one frame
      // and no camera move to follow, so standing in the room means full size.
      const seen = stage.reduced && options.active ? 1 : clamp(host.getBoundingClientRect().width / Math.max(1, size.width), 0.2, 1);
      const weight = (1 / seen) ** 0.85;
      press(weight);

      // The opening: how much of the curve is on the paper, and what follows it.
      const opening = clamp((clock - INK_AT) / INK_FOR);
      const done = opening >= 1;
      const reach = opening ** INK_EASE;
      const ride = smooth(RIDING - 0.15, RIDING + 0.6, clock);

      const twist = clock * TWIST;
      inked.forEach((object) => {
        const { uniforms } = object.material;
        uniforms.uTime.value = clock;
        uniforms.uTwist.value = twist;
        uniforms.uDrawn.value = done ? 2 : reach;
        uniforms.uRide.value = ride;
      });
      sections.material.uniforms.uTwist.value = twist;
      sections.material.uniforms.uOpacity.value = 0.9 * smooth(0.35, 0.85, opening);
      sections.material.uniforms.uSize.value = (2.1 - 0.4 * clamp(size.dpr - 1)) * weight ** 0.8;
      // The gate, the end of the lap and the log are ruled in once the curve is nearly there.
      hoop.geometry.instanceCount = Math.round(HOOP_STEPS * smooth(0.55, 0.8, opening));
      hoop.visible = hoop.geometry.instanceCount > 0;
      suites.geometry.instanceCount = Math.round(GATE_SUITES.length * smooth(0.8, 0.92, opening));
      suites.visible = suites.geometry.instanceCount > 0;
      lapEnd.material.opacity = smooth(0.6, 0.75, opening);
      const ruled = smooth(0.72, 1, opening);
      logLine.material.opacity = 0.9 * clamp(ruled * 4);
      logEnd.set(1, spot.set(LOG * ruled ** 2, 0, 1));
      logEnd.show(ruled > 0 ? 1 : 0);

      // The sheet sways a little, as if it hung from a pin, and leans toward
      // the pointer. A still frame is squared up; a paused one stays as it was.
      if (held === null) {
        const sway = stage.reduced ? 0 : 1;
        group.rotation.set(
          sway * (0.03 * Math.sin(clock * 0.17 + 1) + pointer.y * 0.05),
          sway * (0.06 * Math.sin(clock * 0.11) + pointer.x * 0.1),
          0,
        );
      }
      group.updateMatrixWorld();

      const size0 = dot * weight;
      const mark = (dot + 0.3) * weight ** 0.7; // a mark on the log, where they sit close together
      let slot = DOTS;
      let sinceGate = Infinity;
      let growing = null;
      let drying = null;
      for (let index = 0; index < DOTS; index += 1) {
        const turns = clock / LAP + (index * PASSES) / DOTS;
        const pass = Math.floor(turns);
        const part = turns - pass;
        const lap = along(part);

        // On the loop from the pick to the end of the lap. Past the gate the
        // dot shows how this cycle ended.
        const through = smooth(GATE, GATE + SHOWN, lap);
        const carries = lands((pass + 1) * DOTS - index * PASSES);
        place(spot, lap, STRAND * (pass + lap) + twist);
        setDot(index, spot, carries ? through : 0, size0 * smooth(PICK - 0.014, PICK + 0.014, lap), ride, carries ? 0 : through);
        sinceGate = Math.min(sinceGate, ((part - gateClock + 1) % 1) * LAP);
        if (carries && lap > GATE) growing = { pass, head: lap, alpha: ride };
        const left = part * LAP; // seconds since this dot's last lap ended
        if (left < DRY && lands(pass * DOTS - index * PASSES)) drying = { pass: pass - 1, head: 1, alpha: ride * (1 - left / DRY) };

        // On the log: the laps this dot has finished, newest first.
        for (let back = 0; slot < PEN; back += 1) {
          const age = (part + back) * LAP;
          if (age > logLife) break;
          const x = logPace * age + (leaving - logPace) * SETTLE * (1 - Math.exp(-age / SETTLE));
          const leftAt = STRAND * (pass - back) + (clock - age) * TWIST;
          const pull = Math.exp(-age / 0.45);
          spot.set(x, FLAT * TUBE_MIN * Math.sin(leftAt) * pull, 1 + TUBE_MIN * Math.cos(leftAt) * pull);
          const fade = (1 - smooth(logLength * 0.8, logLength * 0.98, x)) * ride;
          // Cycles are numbered in the order their laps end.
          const carried = lands((pass - back) * DOTS - index * PASSES);
          setDot(slot, spot, carried ? 1 : 0, mark, fade, carried ? 0 : 1);
          slot += 1;
        }
      }
      for (; slot < PEN; slot += 1) sizes[slot] = 0;

      // The pen, while the curve is being drawn.
      if (opening > 0 && !done) {
        const turns = reach * PASSES;
        const pass = Math.min(PASSES - 1, Math.floor(turns));
        const lap = along(turns - pass);
        place(spot, lap, STRAND * (pass + lap) + twist);
        setDot(PEN, spot, 0, size0 * 1.1, 1, 0);
      } else {
        sizes[PEN] = 0;
      }
      cycleBuffers.forEach((buffer) => {
        buffer.needsUpdate = true;
      });

      // The green strokes: the one being drawn, and the one before it, drying.
      [growing, drying].forEach((mark, which) => {
        const stroke = strokes[which];
        if (!mark || mark.alpha <= 0.01) {
          stroke.line.visible = false;
          return;
        }
        const far = Math.min(1, mark.head);
        const segments = Math.max(1, Math.ceil(((far - GATE) / (1 - GATE)) * (STROKE - 1)));
        for (let point = 0; point <= segments; point += 1) {
          const lap = Math.min(far, GATE + ((1 - GATE) * point) / (STROKE - 1));
          stroke.points.set(point, place(spot, lap, STRAND * (mark.pass + lap) + twist));
        }
        stroke.points.show(segments);
        stroke.line.material.opacity = mark.alpha;
      });

      // The gate answers each dot that goes through it.
      const struck = ride * Math.exp(-sinceGate / 0.32);
      hoop.material.linewidth = (1.5 + 0.9 * struck) * weight;
      suites.material.linewidth = (1.15 + 0.9 * struck) * weight;

      placeTags();
    },
  };
}
