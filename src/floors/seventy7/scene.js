// The floor's figure: the same site, twice.
//
// On the left, a venue's web page drawn as a halftone: a window bar, a
// header, a picture of a pint with a headline over it, a tap list, a footer.
// A line scans down it, and every dot it passes is copied across to the page
// on the right, which fills in from the top until the two match. Under them
// lies the bill, a strip of paper as wide as both pages. When the copy is
// whole the bill tears at the share the venue pays, and the rest comes away.
//
// The page, the pace and the order of the dots are drawn. The only numbers in
// the picture are the two shares, which are the business's rule (or the
// place in line the visitor picked), and they are the page's own text: the
// scene only decides where the bill tears and puts the labels there.
//
// Everything is a function of one clock, so any moment can be drawn by
// itself: the still frame under reduced motion is simply one of them.
import {
  BufferAttribute,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  Shape,
  ShapeGeometry,
  Vector3,
} from 'three';
import { clamp, dotMaterial, dots, lines, random, smooth } from '../../shared/stage/kit.js';

// ---------- the sheet of paper everything is measured on ----------

const COLS = 72; // dots across a page
const ROWS = 76; // and down it
const PITCH = 0.05; // world units from one dot to the next
const PAGE_W = COLS * PITCH; // 3.6
const PAGE_H = ROWS * PITCH; // 3.8
const GAP = 2.2; // between the two pages
const LEFT = -(GAP / 2 + PAGE_W); // left edge of the page being copied
const RIGHT = GAP / 2; // left edge of the copy
const TOP = 2.45;

const BILL_X0 = LEFT;
const BILL_X1 = RIGHT + PAGE_W;
const BILL_Y1 = TOP - PAGE_H - 0.5; // top edge of the bill
const BILL_Y0 = BILL_Y1 - 0.64;
const BILL_MID = (BILL_Y0 + BILL_Y1) / 2;
const TEETH = 7; // along the tear

// What has to stay inside the stage: both pages, their names above them, the
// bill, the words under it, and the room the torn part needs to come away.
const BOUNDS = { x0: LEFT - 0.16, x1: BILL_X1 + 0.52, y0: BILL_Y0 - 0.6, y1: TOP + 0.5 };

// ---------- the clock ----------

const LOOP = 20; // seconds for the whole thing
const SCAN_START = 0.9;
const SCAN_TIME = 8.6; // top of the page to the bottom
const FLIGHT = 1.3; // one dot's crossing
const LANDED = SCAN_START + SCAN_TIME + 0.3 + 0.35 + FLIGHT; // the last dot is home
const MATCH = LANDED + 0.05; // a glint runs over both pages at once
const TEAR = MATCH + 0.75;
const FADE = 18.1; // the copy is cleared for the next pass
const START = 3.2; // where a visit comes in: the copy already under way
const SETTLED = TEAR + 2.6; // the copy whole and the bill torn, a little after it parted
const LIFT = 0.95; // how far toward the eye a dot swings on its way across

// ---------- the page ----------

// The page is a grid of cells; `paint` says what is printed in each. Sizes are
// a share of the full dot, tones are looked up in the palette below.
function paint() {
  const cells = new Map();
  const put = (col, row, tone, size = 1) => {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
    cells.set(row * COLS + col, { col, row, tone, size });
  };
  const block = (c0, c1, r0, r1, tone, size) => {
    for (let row = r0; row <= r1; row += 1) for (let col = c0; col <= c1; col += 1) put(col, row, tone, size);
  };

  // The window bar: three buttons.
  [2, 4, 6].forEach((col) => put(col, 2, 'pale', 0.9));

  // Header: a mark, a name, four links.
  block(3, 5, 7, 9, 'yellow');
  block(8, 20, 8, 9, 'bone');
  [
    [42, 46],
    [49, 53],
    [56, 60],
    [63, 68],
  ].forEach(([c0, c1]) => block(c0, c1, 8, 8, 'pale', 0.8));

  // The picture: a soft field, lighter toward one corner, with a pint in it.
  for (let row = 13; row <= 35; row += 1) {
    for (let col = 3; col <= 68; col += 1) {
      const u = (col - 3) / 65;
      const v = (row - 13) / 22;
      const light = Math.exp(-((u - 0.77) ** 2 + (v - 0.45) ** 2) / 0.15);
      put(col, row, 'dim', 0.34 + 0.3 * light);
    }
  }
  for (let row = 16; row <= 33; row += 1) {
    const down = (row - 16) / 17;
    const half = 7 - 2 * down;
    for (let col = Math.ceil(53 - half); col <= Math.floor(53 + half); col += 1) {
      put(col, row, row <= 19 ? 'bone' : 'yellow', row <= 19 ? 1 : 0.95);
    }
  }
  // A headline over the picture, two lines of it, a sentence, and a button.
  block(7, 36, 17, 19, 'bone');
  block(7, 30, 21, 23, 'bone');
  block(7, 33, 26, 26, 'pale', 0.8);
  block(7, 26, 28, 28, 'pale', 0.8);
  block(7, 19, 30, 32, 'orange');

  // The tap list: a title, then a marker, a name, a leader and a price a line.
  block(3, 22, 39, 40, 'bone');
  [26, 32, 22, 36, 28, 25].forEach((length, index) => {
    const row = 44 + index * 4;
    block(3, 4, row, row + 1, 'orange');
    block(7, 7 + length, row, row + 1, 'pale', 0.86);
    for (let col = 7 + length + 3; col <= 56; col += 2) put(col, row + 1, 'dim', 0.55);
    block(60, 68, row, row + 1, 'bone', 0.9);
  });

  // Footer.
  block(3, 16, 71, 72, 'pale', 0.72);
  block(26, 36, 71, 72, 'pale', 0.72);
  block(46, 54, 71, 72, 'pale', 0.72);
  [61, 64, 67].forEach((col) => block(col, col + 1, 71, 72, 'pale', 0.9));

  return [...cells.values()];
}

// The page's ruled lines, as [col, row, col, row] in the same grid: the
// window's frame, and what is ruled inside it.
const FRAME = [
  [0, 0, COLS, 0],
  [COLS, 0, COLS, ROWS],
  [COLS, ROWS, 0, ROWS],
  [0, ROWS, 0, 0],
  [0, 5, COLS, 5],
];
const RULES = [
  // the address field in the window bar
  [14, 1.3, 58, 1.3],
  [58, 1.3, 58, 3.7],
  [58, 3.7, 14, 3.7],
  [14, 3.7, 14, 1.3],
  // under the header, round the picture, over the footer
  [3, 11.5, 69, 11.5],
  [3, 13, 69, 13],
  [69, 13, 69, 36],
  [69, 36, 3, 36],
  [3, 36, 3, 13],
  [3, 68.5, 69, 68.5],
];

const at = (left, col, row) => [left + col * PITCH, TOP - row * PITCH, 0];

function ruleSegments(rules, left) {
  const out = [];
  rules.forEach(([c0, r0, c1, r1]) => out.push(...at(left, c0, r0), ...at(left, c1, r1)));
  return new Float32Array(out);
}

// ---------- shaders ----------

// A dot of the page being copied. It swells and warms as the scan line
// crosses it, and again when the glint that says "these match" goes by.
const SOURCE_VERTEX = /* glsl */ `
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uScan;
  uniform float uScanOn;
  uniform float uGlint;
  uniform vec3 uSpark;
  attribute vec3 aColor;
  attribute float aSize;
  attribute vec2 aCell;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float away = aCell.y - uScan;
    float lit = uScanOn * exp(-away * away / 0.0011);
    float glint = exp(-pow(aCell.x + aCell.y - uGlint, 2.0) / 0.008);
    float hot = clamp(lit + glint, 0.0, 1.0);
    float px = uSize * aSize * uPixelRatio * (1.0 + 0.6 * hot);
    vAlpha = min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = mix(aColor, uSpark, hot * 0.8);
  }
`;

// Where a dot of the copy is: on the first page until its turn, then across
// in an arc toward the eye, then home. `p` is how far through the crossing.
const CROSSING = /* glsl */ `
  uniform float uClock;
  uniform float uFlight;
  uniform float uLift;
  uniform float uGone;
  attribute float aSeed;
  attribute vec3 aFrom;
  attribute float aLaunch;
  vec3 crossing(out float p, out float arc) {
    p = clamp((uClock - aLaunch) / uFlight, 0.0, 1.0);
    float eased = p * p * (3.0 - 2.0 * p);
    arc = sin(3.14159265 * p);
    vec3 spot = mix(aFrom, position, eased);
    spot.z += arc * uLift * (0.5 + aSeed);
    spot.y += arc * 0.32 * (aSeed - 0.5);
    return spot;
  }
`;

// A dot of the copy. Before its turn it is not there; once across, it stays.
const COPY_VERTEX = /* glsl */ `
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uGlint;
  uniform vec3 uSpark;
  attribute vec3 aColor;
  attribute float aSize;
  attribute vec2 aCell;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  ${CROSSING}
  void main() {
    float p;
    float arc;
    vec4 mv = modelViewMatrix * vec4(crossing(p, arc), 1.0);
    gl_Position = projectionMatrix * mv;
    float glint = exp(-pow(aCell.x + aCell.y - uGlint, 2.0) / 0.008);
    float hot = clamp(arc + glint, 0.0, 1.0);
    float px = uSize * aSize * uPixelRatio * (1.0 + 0.7 * arc + 0.6 * glint);
    vAlpha = step(0.0005, p) * (1.0 - uGone) * min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = mix(aColor, uSpark, hot * 0.85);
  }
`;

// The light a dot carries while it is in the air, and only then.
const LIGHT_VERTEX = /* glsl */ `
  uniform float uSize;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  ${CROSSING}
  void main() {
    float p;
    float arc;
    vec4 mv = modelViewMatrix * vec4(crossing(p, arc), 1.0);
    gl_Position = projectionMatrix * mv;
    float px = uSize * uPixelRatio * (0.7 + 0.6 * aSeed);
    vAlpha = arc * arc * (1.0 - uGone);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = vec3(1.0);
  }
`;

// ---------- the bill ----------

// Where the tear runs: a zigzag up the bill at `cut`.
function tearLine(cut) {
  const amp = 0.036;
  const steps = TEETH * 2;
  return Array.from({ length: steps + 1 }, (_, index) => [
    cut + (index % 2 ? amp : -amp),
    BILL_Y0 + ((BILL_Y1 - BILL_Y0) * index) / steps,
  ]);
}

function shapeOf(points, dx = 0, dy = 0) {
  const shape = new Shape();
  points.forEach(([x, y], index) => (index ? shape.lineTo(x - dx, y - dy) : shape.moveTo(x - dx, y - dy)));
  shape.closePath();
  return new ShapeGeometry(shape);
}

// Dashes along a path, for the print on the bill and the perforation.
function dashes(points, on = 0.07, off = 0.06) {
  const out = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const [x0, y0] = points[index];
    const [x1, y1] = points[index + 1];
    const length = Math.hypot(x1 - x0, y1 - y0);
    for (let along = 0; along < length; along += on + off) {
      const a = along / length;
      const b = Math.min(1, (along + on) / length);
      out.push(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, 0, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, 0);
    }
  }
  return new Float32Array(out);
}

export default function figure(stage) {
  const { scene, camera, host, size, pointer, color } = stage;

  const tones = {
    pale: color('--s7-fig-pale', '#9db7df'),
    dim: color('--s7-fig-dim', '#6379c4'),
    bone: color('--s7-fig-bone', '#f4ead6'),
    yellow: color('--s7-fig-yellow', '#f2b930'),
    orange: color('--s7-fig-orange', '#e87437'),
  };
  const spark = color('--s7-fig-spark', '#ffe08a');
  const sheet = color('--s7-fig-sheet', '#18205c');
  const paper = color('--s7-fig-paper', '#f8f1e2');
  const shade = color('--s7-fig-shade', '#10163c');
  const print = color('--s7-fig-print', '#1b1014');

  const group = new Group();
  scene.add(group);

  const flat = (tone, opacity = 1) =>
    new MeshBasicMaterial({ color: tone, transparent: true, opacity, depthTest: false, depthWrite: false, side: DoubleSide });

  // ----- the sheets the pages are printed on -----

  // A site is more than one page: behind each front sheet are two more, a
  // step up, across and back. The first site has all of its sheets. The
  // copy's front sheet is laid down from the top as the dots arrive, and the
  // ones behind it turn up once it is whole.
  const SHEET = 0.9;
  const sheetOf = (left, back = 0) => {
    const mesh = new Mesh(new PlaneGeometry(PAGE_W, PAGE_H), flat(sheet, SHEET - 0.22 * back));
    mesh.position.set(left + PAGE_W / 2 + 0.1 * back, TOP - PAGE_H / 2 + 0.1 * back, -0.42 * back);
    mesh.renderOrder = -2 * back;
    group.add(mesh);
    if (!back) return { mesh };
    const edge = lines({
      positions: ruleSegments(FRAME.slice(0, 4), left),
      color: tones.bone,
      opacity: 0.5 - 0.14 * back,
      mode: 'ink',
    });
    edge.position.set(0.1 * back, 0.1 * back, -0.42 * back);
    edge.renderOrder = -2 * back + 1;
    group.add(edge);
    return { mesh, edge, back };
  };
  [2, 1].forEach((back) => sheetOf(LEFT, back));
  const copyBehind = [2, 1].map((back) => sheetOf(RIGHT, back));
  sheetOf(LEFT);
  const copySheet = sheetOf(RIGHT).mesh;

  // ----- the two pages -----

  const cells = paint();
  const count = cells.length;
  const here = new Float32Array(count * 3); // on the page being copied
  const there = new Float32Array(count * 3); // on the copy
  const tint = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const cell = new Float32Array(count * 2);
  const launch = new Float32Array(count);
  const seeds = new Float32Array(count);
  const pick = random(77);
  cells.forEach((entry, index) => {
    const x = (entry.col + 0.5) * PITCH;
    const y = TOP - (entry.row + 0.5) * PITCH;
    here.set([LEFT + x, y, 0], index * 3);
    there.set([RIGHT + x, y, 0], index * 3);
    const tone = tones[entry.tone];
    tint.set([tone.r, tone.g, tone.b], index * 3);
    sizes[index] = entry.size;
    const u = (entry.col + 0.5) / COLS;
    const v = (entry.row + 0.5) / ROWS;
    cell.set([u, v], index * 2);
    seeds[index] = pick();
    launch[index] = SCAN_START + v * SCAN_TIME + u * 0.3 + seeds[index] * 0.35;
  });

  const source = dots({
    positions: here,
    colors: tint,
    sizes,
    seeds,
    size: 2,
    mode: 'ink',
    vertexShader: SOURCE_VERTEX,
    uniforms: { uGlint: { value: -9 }, uSpark: { value: spark }, uScan: { value: -1 }, uScanOn: { value: 0 } },
  });
  source.geometry.setAttribute('aCell', new BufferAttribute(cell, 2));
  source.renderOrder = 3;
  group.add(source);

  const copy = dots({
    positions: there,
    colors: tint,
    sizes,
    seeds,
    size: 2,
    mode: 'ink',
    vertexShader: COPY_VERTEX,
    uniforms: {
      uGlint: { value: -9 },
      uSpark: { value: spark },
      uClock: { value: 0 },
      uFlight: { value: FLIGHT },
      uLift: { value: LIFT },
      uGone: { value: 0 },
    },
  });
  copy.geometry.setAttribute('aCell', new BufferAttribute(cell, 2));
  copy.geometry.setAttribute('aFrom', new BufferAttribute(here, 3));
  copy.geometry.setAttribute('aLaunch', new BufferAttribute(launch, 1));
  copy.renderOrder = 4;
  group.add(copy);

  // The same dots once more, as light: a soft glow round each one in the air.
  const light = new Points(
    copy.geometry,
    dotMaterial({
      color: spark,
      size: 9,
      soft: 1,
      opacity: 0.3,
      mode: 'glow',
      vertexShader: LIGHT_VERTEX,
      uniforms: {
        uClock: { value: 0 },
        uFlight: { value: FLIGHT },
        uLift: { value: LIFT },
        uGone: { value: 0 },
      },
    }),
  );
  light.frustumCulled = false;
  light.renderOrder = 5;
  group.add(light);

  const ruled = (rules, left, tone, opacity) => {
    const mesh = lines({ positions: ruleSegments(rules, left), color: tone, opacity, mode: 'ink' });
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  };
  ruled(FRAME, LEFT, tones.bone, 0.85);
  ruled(RULES, LEFT, tones.pale, 0.5);
  const copyFrame = ruled(FRAME, RIGHT, tones.bone, 0.3);
  const copyRules = ruled(RULES, RIGHT, tones.pale, 0);

  // The scan line on the first page, and the line the copy has been built to.
  const bar = (left) => {
    const x0 = left - 0.1;
    const x1 = left + PAGE_W + 0.1;
    const line = lines({
      // Three hairlines a hair apart read as one line with some weight.
      positions: new Float32Array([-0.014, 0, 0.014].flatMap((y) => [x0, y, 0, x1, y, 0])),
      color: spark,
      opacity: 0,
      mode: 'ink',
    });
    line.renderOrder = 5;
    group.add(line);
    return line;
  };
  const scan = bar(LEFT);
  const built = bar(RIGHT);

  // ----- the bill -----

  const paid = new Group(); // the part the venue pays
  const kept = new Group(); // the part that comes away
  group.add(paid, kept);
  const paidShadow = new Mesh(undefined, flat(shade, 0.5));
  const paidPaper = new Mesh(undefined, flat(paper));
  const keptShadow = new Mesh(undefined, flat(shade, 0.5));
  const keptPaper = new Mesh(undefined, flat(paper));
  const printed = () => lines({ positions: new Float32Array(6), color: print, opacity: 0.3, mode: 'ink' });
  const paidPrint = printed();
  const keptPrint = printed();
  const perforation = printed();
  [paidShadow, keptShadow].forEach((mesh) => {
    mesh.position.set(0.05, -0.07, 0);
    mesh.renderOrder = 0;
  });
  [paidPaper, keptPaper].forEach((mesh) => {
    mesh.renderOrder = 1;
  });
  [paidPrint, keptPrint, perforation].forEach((mesh) => {
    mesh.renderOrder = 2;
  });
  paid.add(paidShadow, paidPaper, paidPrint, perforation);
  kept.add(keptShadow, keptPaper, keptPrint);

  // Where each part's middle is, for its label; the kept part turns about its own.
  const rest = { paidX: 0, keptX: 0, keptWidth: 1 };
  let share = 0.7777;

  function swap(mesh, geometry) {
    if (mesh.geometry) mesh.geometry.dispose();
    mesh.geometry = geometry;
  }

  function cutBill() {
    const cut = BILL_X0 + (BILL_X1 - BILL_X0) * clamp(share, 0.02, 0.98);
    const tear = tearLine(cut);
    const left = [[BILL_X0, BILL_Y0], ...tear, [BILL_X0, BILL_Y1]];
    const right = [...tear, [BILL_X1, BILL_Y1], [BILL_X1, BILL_Y0]];
    rest.paidX = (BILL_X0 + cut) / 2;
    rest.keptX = (cut + BILL_X1) / 2;
    rest.keptWidth = BILL_X1 - cut;
    swap(paidPaper, shapeOf(left));
    swap(paidShadow, shapeOf(left));
    swap(keptPaper, shapeOf(right, rest.keptX, BILL_MID));
    swap(keptShadow, shapeOf(right, rest.keptX, BILL_MID));
    // Two printed rules along each part, clear of the tear.
    const inset = 0.11;
    const rule = (x0, x1, dx) =>
      x1 - x0 > 0.2
        ? [
            ...dashes([[x0 - dx, BILL_Y1 - inset], [x1 - dx, BILL_Y1 - inset]]),
            ...dashes([[x0 - dx, BILL_Y0 + inset], [x1 - dx, BILL_Y0 + inset]]),
          ]
        : [];
    const redraw = (mesh, values) => {
      mesh.geometry.setAttribute('position', new BufferAttribute(new Float32Array(values.length ? values : 6), 3));
      const blank = (itemSize, fill) => new BufferAttribute(new Float32Array((Math.max(values.length, 6) / 3) * itemSize).fill(fill), itemSize);
      mesh.geometry.setAttribute('aColor', blank(3, 1));
      mesh.geometry.setAttribute('aAlpha', blank(1, 1));
      mesh.geometry.setAttribute('aT', blank(1, 0));
    };
    redraw(paidPrint, rule(BILL_X0 + inset, cut - inset - 0.04, 0));
    redraw(keptPrint, rule(cut + inset + 0.04, BILL_X1 - inset, rest.keptX).map((value, index) => (index % 3 === 1 ? value - BILL_MID : value)));
    redraw(perforation, [...dashes(tear, 0.035, 0.03)]);
  }
  cutBill();

  // ----- the page's own words, put where the drawing is -----

  const spot = new Vector3();
  const tags = [...host.querySelectorAll('[data-at]')].map((node) => ({ node, written: '', faded: '', width: 0, height: 0 }));
  let keptShown = 1; // how much of the part that comes away is there to be labelled
  const EDGE = 2; // pixels a label keeps clear of the stage's edge
  // The words under the bill hang this far below it at their lowest: their own
  // drop, and how far the torn part sinks as it comes away.
  const WORD_DROP = 0.16 + 0.23;
  // A page's name stands this far above its top edge.
  const NAME_LIFT = 0.14;
  // `held` is the share of a label's width that lies left of its point: none
  // for a name that starts at a page's corner, half for one centred on a part
  // of the bill.
  const anchors = {
    source: () => ({ x: LEFT, y: TOP + NAME_LIFT, pin: 'translate(0, -100%)', held: 0 }),
    copy: () => ({ x: RIGHT, y: TOP + NAME_LIFT, pin: 'translate(0, -100%)', held: 0 }),
    pay: () => ({ x: rest.paidX, y: BILL_MID, pin: 'translate(-50%, -50%)', held: 0.5 }),
    'pay-word': () => ({ x: rest.paidX, y: BILL_Y0 - 0.16, pin: 'translate(-50%, 0)', held: 0.5 }),
    keep: () => ({ on: kept, x: 0, y: 0, pin: 'translate(-50%, -50%)', held: 0.5, turn: true }),
    'keep-word': () => ({ on: kept, x: 0, y: BILL_Y0 - BILL_MID - 0.16, pin: 'translate(-50%, 0)', held: 0.5, turn: true }),
  };

  // How large each label is. Read once and kept, and read again whenever it
  // can have changed: the stage was resized (the lettering is sized from the
  // stage), the shares were (other figures), or the floor's faces arrived.
  // When the faces arrive the picture is fitted again as well, since the room
  // it leaves under the bill is measured from the words that go there.
  let measured = false;
  let sized = null; // what the stage was last sized to
  let refit = false;
  const remeasure = () => {
    measured = false;
  };
  const measure = () => {
    tags.forEach((tag) => {
      tag.width = tag.node.offsetWidth || 0;
      tag.height = tag.node.offsetHeight || 0;
    });
    measured = true;
  };
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      measured = false;
      refit = true;
    });
  }

  function placeTags() {
    if (!measured) measure();
    tags.forEach((tag) => {
      const anchor = anchors[tag.node.dataset.at];
      if (!anchor) return;
      const place = anchor();
      spot.set(place.x, place.y, 0).applyMatrix4((place.on || group).matrixWorld).project(camera);
      // A label stays whole: on a narrow stage, or beside a thin slice of the
      // bill, it is slid along until all of it is inside the picture.
      const least = tag.width * place.held + EDGE;
      const most = size.width - tag.width * (1 - place.held) - EDGE;
      const wanted = (spot.x * 0.5 + 0.5) * size.width;
      const x = Math.round((most >= least ? Math.min(most, Math.max(least, wanted)) : wanted) * 2) / 2;
      const y = Math.round((-spot.y * 0.5 + 0.5) * size.height * 2) / 2;
      const turn = place.turn ? ` rotate(${(-kept.rotation.z * 57.2958).toFixed(1)}deg)` : '';
      const written = `translate3d(${x}px, ${y}px, 0) ${place.pin}${turn}`;
      if (written !== tag.written) {
        tag.written = written;
        tag.node.style.transform = written;
      }
      // A label on the part that comes away is only as present as the paper.
      const faded = place.on ? keptShown.toFixed(2) : '';
      if (faded !== tag.faded) {
        tag.faded = faded;
        tag.node.style.opacity = faded === '1.00' ? '' : faded;
      }
    });
  }

  // ----- time -----

  let params = stage.params || {};
  let offset = START; // added to the stage's clock
  let held = null; // the moment a pause froze
  let now = 0; // the stage's clock at the last frame
  const wrap = (value) => ((value % LOOP) + LOOP) % LOOP;
  // With motion turned off there is one moment, whatever happened before.
  const clockAt = (time) => {
    if (stage.reduced) return SETTLED;
    return held === null ? wrap(time + offset) : held;
  };

  function apply(next) {
    const before = params;
    params = next || {};
    const wanted = clamp((params.share ?? 7777) / 10000, 0, 1);
    if (wanted !== share) {
      share = wanted;
      remeasure();
      cutBill();
      // Show the new tear straight away: the copy whole, the bill about to part.
      if (!stage.reduced && before !== params) {
        if (held === null) offset = TEAR - 0.25 - now;
        else held = SETTLED;
      }
    }
    if (params.paused && held === null) held = clockAt(now);
    else if (!params.paused && held !== null) {
      offset = held - now;
      held = null;
    }
  }
  apply(params);

  const figureOf = {
    still: wrap(SETTLED - START),

    resize(next) {
      sized = next;
      refit = false;
      measure();
      // A long lens: the two pages have to look alike, so little perspective.
      camera.fov = 20;
      camera.updateProjectionMatrix();
      const width = BOUNDS.x1 - BOUNDS.x0;
      const half = Math.tan((camera.fov * Math.PI) / 360);
      // The names over the pages and the words under the bill are the page's
      // own type, a size in pixels, so on a small stage they take more of the
      // picture: it is fitted, the lettering is measured against it, and it
      // is fitted again with room for both. On a stage where they already
      // fit, nothing changes.
      const tallest = (test) => tags.reduce((most, tag) => (test(tag.node.dataset.at) ? Math.max(most, tag.height) : most), 0);
      const word = tallest((at) => at.endsWith('-word'));
      const name = tallest((at) => at === 'source' || at === 'copy');
      let floor = BOUNDS.y0;
      let roof = BOUNDS.y1;
      let distance = 0;
      let pixels = 1;
      for (let pass = 0; pass < 2; pass += 1) {
        const height = roof - floor;
        distance = Math.max(height / 2 / half, width / 2 / (half * next.aspect)) * 1.02;
        pixels = next.height / (2 * half * distance);
        if (pass === 0) {
          floor = Math.min(BOUNDS.y0, BILL_Y0 - WORD_DROP - (word + EDGE) / pixels);
          roof = Math.max(BOUNDS.y1, TOP + NAME_LIFT + (name + EDGE) / pixels);
        }
      }
      camera.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, (floor + roof) / 2, distance);
      camera.lookAt(camera.position.x, camera.position.y, 0);
      camera.updateMatrixWorld();
      // A dot fills a little over half its cell, whatever size the stage is.
      const dot = Math.max(1.1, PITCH * pixels * 0.74);
      [source, copy, light].forEach((cloud) => {
        cloud.material.uniforms.uPixelRatio.value = next.dpr;
      });
      source.material.uniforms.uSize.value = dot;
      copy.material.uniforms.uSize.value = dot;
      light.material.uniforms.uSize.value = dot * 4.2;
    },

    update(time) {
      // The floor's faces have arrived since the picture was fitted.
      if (refit && sized) figureOf.resize(sized);
      now = time;
      const clock = clockAt(time);

      // The scan, and the dots it sends across.
      const down = (clock - SCAN_START) / SCAN_TIME;
      const scanning = smooth(0, 0.02, down) * (1 - smooth(0.985, 1.005, down));
      source.material.uniforms.uScan.value = down;
      source.material.uniforms.uScanOn.value = scanning;
      scan.position.y = TOP - clamp(down) * PAGE_H;
      scan.material.uniforms.uOpacity.value = 0.95 * scanning;
      const arrived = (clock - SCAN_START - FLIGHT - 0.4) / SCAN_TIME;
      built.position.y = TOP - clamp(arrived) * PAGE_H;
      built.material.uniforms.uOpacity.value = 0.5 * smooth(0, 0.02, arrived) * (1 - smooth(0.985, 1.005, arrived));

      const gone = smooth(FADE, LOOP - 0.25, clock);
      [copy, light].forEach((cloud) => {
        cloud.material.uniforms.uClock.value = clock;
        cloud.material.uniforms.uGone.value = gone;
      });
      // The copy's sheet and its rules come down with the dots; its frame is
      // there from the start, faint, and firms up when the page is whole.
      const laid = clamp(arrived + 0.03);
      copySheet.scale.y = Math.max(laid, 0.0001);
      copySheet.position.y = TOP - (PAGE_H * laid) / 2;
      copySheet.material.opacity = SHEET * (1 - gone);
      const whole = smooth(LANDED - 1.2, LANDED, clock);
      copyRules.material.uniforms.uOpacity.value = 0.5 * whole * (1 - gone);
      copyFrame.material.uniforms.uOpacity.value = 0.3 + 0.55 * whole * (1 - gone);
      copyBehind.forEach((behind) => {
        behind.mesh.material.opacity = (SHEET - 0.22 * behind.back) * whole * (1 - gone);
        behind.edge.material.uniforms.uOpacity.value = (0.5 - 0.14 * behind.back) * whole * (1 - gone);
      });

      // The two pages match: one glint, in the same place on both.
      const glint = (clock - MATCH) / 1.15;
      const sweep = glint > 0 && glint < 1 ? -0.25 + glint * 2.5 : -9;
      source.material.uniforms.uGlint.value = sweep;
      copy.material.uniforms.uGlint.value = sweep;

      // The bill parts, and what the venue keeps comes away.
      const since = clock - TEAR;
      const torn = since > 0 ? 1 - Math.exp(-since * 2.6) : 0;
      const drift = clamp(since / (FADE - TEAR));
      const small = Math.min(1, 1.7 / rest.keptWidth);
      kept.position.set(rest.keptX + 0.3 * torn + 0.12 * drift, BILL_MID - 0.15 * torn - 0.08 * drift, 0.3 * torn);
      kept.rotation.set(0.1 * torn, -0.32 * torn * small, -0.105 * torn * small);
      const shown = (1 - gone) * smooth(0.05, 0.85, clock);
      keptShown = shown;
      keptPaper.material.opacity = shown;
      keptShadow.material.opacity = 0.5 * shown;
      keptPrint.material.uniforms.uOpacity.value = 0.3 * shown;
      perforation.material.uniforms.uOpacity.value = 0.5 * (1 - smooth(0, 0.5, since)) * smooth(0.05, 0.85, clock);

      // The sheet hangs loosely: it turns a little by itself and toward the pointer.
      const live = stage.reduced ? 0 : 1;
      const lean = params.quiet ? 0 : 1;
      group.rotation.set(
        live * (0.035 * Math.sin(time * 0.31 + 1) + lean * pointer.y * 0.05),
        live * (0.085 * Math.sin(time * 0.23) + lean * pointer.x * 0.1),
        0,
      );
      group.updateMatrixWorld(true);
      placeTags();
    },

    setParams: apply,
  };
  return figureOf;
}
