// Dial artwork. A solid dial is drawn once on a canvas and used as textures:
// its colours, where it is rough and where it is metal, which way its grain
// runs, and what on it is luminous. Nothing here knows about three.js; it
// takes a style from clockStyles.js and hands back canvases.
//
// A dial is made in the order a dial maker would: a ground (white enamel,
// cream, salmon, silver, champagne, black, navy, green, burgundy, a smoked
// gradient), a finish worked into it (a sunburst, engine turning, a grain),
// then the printing (a minute track, numerals, an inner ring of 13 to 24,
// sector lines, a crosshair, the ring of a small seconds dial).
//
// Lengths are in the clock's units, x to three o'clock and y to twelve.
import { FACE, TAU, layoutFor } from './clockLayout.js';
import { LUME } from './clockStyles.js';

const SANS = '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif';
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

// ---------- a seeded random source, so a dial is the same on every visit ----------

function random(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- canvases ----------

// A square canvas whose context draws in the clock's units, y upward, with
// `extent` units from its centre to its edge.
function layer(size, extent = FACE) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.unit = size / (2 * extent);
  ctx.half = size / 2;
  ctx.setTransform(ctx.unit, 0, 0, -ctx.unit, ctx.half, ctx.half);
  return ctx;
}

const grey = (value) => Math.round(Math.max(0, Math.min(1, value)) * 255);

// How a surface takes the light, as the colour that says so on the surface
// map: green is roughness, blue is how far it is metal.
const surfaceOf = (rough, metal) => `rgb(128, ${grey(rough)}, ${grey(metal)})`;

// ---------- grounds and inks ----------

// `fill` is one colour or, for a smoked dial, the colours from the centre
// out. `coat` is a clear lacquer over the top. `sheen` turns down the plain
// reflection of the room in a dark dial, which would otherwise grey it.
const GROUND = {
  enamel: { fill: '#f1f1ec', rough: 0.3, metal: 0 },
  white: { fill: '#ecebe4', rough: 0.86, metal: 0 },
  cream: { fill: '#eadec0', rough: 0.86, metal: 0 },
  salmon: { fill: '#e3a283', rough: 0.5, metal: 0.5 },
  silver: { fill: '#d3d5d8', rough: 0.52, metal: 0.55 },
  champagne: { fill: '#dcc084', rough: 0.44, metal: 0.72 },
  glossBlack: { fill: '#030304', rough: 0.5, metal: 0, coat: 0.27, sheen: 0.2 },
  matteBlack: { fill: '#0c0d0f', rough: 0.94, metal: 0, sheen: 0.4 },
  navy: { fill: '#13285c', rough: 0.42, metal: 0.66 },
  green: { fill: '#0f6450', rough: 0.42, metal: 0.72 },
  olive: { fill: '#5c5e39', rough: 0.9, metal: 0, sheen: 0.6 },
  burgundy: { fill: '#5e0d1e', rough: 0.5, metal: 0, coat: 0.3, sheen: 0.4 },
  smokedBrown: { fill: ['#76502e', '#4a2f19', '#140c07'], rough: 0.78, metal: 0.12, sheen: 0.6 },
  smokedAmber: { fill: ['#f2a640', '#b85c17', '#1c0c04'], rough: 0.42, metal: 0.72 },
};

const INK = {
  black: { color: '#120f0c', rough: 0.92, metal: 0 },
  charcoal: { color: '#2b2622', rough: 0.9, metal: 0 },
  white: { color: '#f3f1e8', rough: 0.7, metal: 0 },
  cream: { color: '#e9dbb1', rough: 0.7, metal: 0 },
  gilt: { color: '#f2c872', rough: 0.3, metal: 1 },
  silver: { color: '#e4e7eb', rough: 0.26, metal: 1 },
  red: { color: '#b4281c', rough: 0.6, metal: 0 },
};

function inkFor(style, name = style.dial.ink) {
  if (name === 'lume') {
    const tone = LUME[style.lume] || LUME.blue;
    return { color: tone.paint, rough: 0.85, metal: 0, lume: tone.glow };
  }
  return INK[name] || INK.black;
}

// ---------- the press: one drawing, laid down on every layer at once ----------

function press({ lume = false, grain = false } = {}) {
  const color = layer(1024);
  const surface = layer(512);
  const lumed = lume ? layer(1024) : null;
  const grained = grain ? layer(512) : null;

  // Prints `draw` in an ink: its colour on the colour layer, how it takes
  // the light on the surface layer, no grain where it lies, and its glow on
  // the luminous layer. `draw` builds and fills paths with whatever style the
  // context already carries.
  const print = (ink, draw) => {
    color.fillStyle = ink.color;
    color.strokeStyle = ink.color;
    draw(color);
    surface.fillStyle = surfaceOf(ink.rough, ink.metal);
    surface.strokeStyle = surface.fillStyle;
    draw(surface);
    if (grained) {
      grained.fillStyle = 'rgb(255, 128, 0)';
      grained.strokeStyle = grained.fillStyle;
      draw(grained);
    }
    if (lumed && ink.lume) {
      lumed.fillStyle = ink.lume;
      lumed.strokeStyle = ink.lume;
      draw(lumed);
    }
  };

  return { color, surface, lume: lumed, grain: grained, print };
}

// ---------- drawing ----------

const disc = (ctx, x, y, radius) => {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
};

const circle = (ctx, x, y, radius, width) => {
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.stroke();
};

const band = (ctx, x, y, inner, outer) => {
  ctx.beginPath();
  ctx.arc(x, y, outer, 0, TAU);
  ctx.arc(x, y, inner, 0, TAU, true);
  ctx.fill('evenodd');
};

// A radial mark at `angle` (clockwise from twelve) between two radii, about
// a centre.
const tick = (ctx, angle, from, to, width, cx = 0, cy = 0) => {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const half = width / 2;
  ctx.beginPath();
  ctx.moveTo(cx + sin * from - cos * half, cy + cos * from + sin * half);
  ctx.lineTo(cx + sin * from + cos * half, cy + cos * from - sin * half);
  ctx.lineTo(cx + sin * to + cos * half, cy + cos * to - sin * half);
  ctx.lineTo(cx + sin * to - cos * half, cy + cos * to + sin * half);
  ctx.closePath();
  ctx.fill();
};

const spot = (ctx, angle, radius, size, cx = 0, cy = 0) => disc(ctx, cx + Math.sin(angle) * radius, cy + Math.cos(angle) * radius, size);

// A triangle at `angle` pointing in toward the centre, its base at `outer`.
const pointer = (ctx, angle, inner, outer, width) => {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const half = width / 2;
  ctx.beginPath();
  ctx.moveTo(sin * outer - cos * half, cos * outer + sin * half);
  ctx.lineTo(sin * outer + cos * half, cos * outer - sin * half);
  ctx.lineTo(sin * inner, cos * inner);
  ctx.closePath();
  ctx.fill();
};

// Text, set in pixels so the browser's type engine is not asked for a font a
// fraction of a pixel high. `size` is the height of the font in clock units;
// the text is centred on its own ink, not on its line box.
function write(ctx, text, x, y, size, { font = SANS, weight = 500, italic = false, turn = 0, squeeze = 1 } = {}) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, ctx.half + x * ctx.unit, ctx.half - y * ctx.unit);
  if (turn) ctx.rotate(turn);
  if (squeeze !== 1) ctx.scale(squeeze, 1);
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size * ctx.unit}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const box = ctx.measureText(text);
  ctx.fillText(text, (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2, (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
  ctx.restore();
}

// ---------- Roman numerals, drawn stroke by stroke ----------

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

// A numeral standing on the circle at `angle`, its feet toward the centre,
// between `inner` and `outer`. Thick strokes and hairlines, with hairline
// serifs that run together as they do on an enamel dial.
function roman(ctx, text, angle, inner, outer, { stem = 0.036, hair = 0.011, room = 0.4 } = {}) {
  const height = outer - inner;
  const gap = height * 0.1;
  const serif = height * 0.06;
  const widths = { I: stem, V: height * 0.5, X: height * 0.52 };
  let total = -gap;
  for (const letter of text) total += widths[letter] + gap;
  // Squeeze a long numeral into the room it has on the circle.
  const fit = Math.min(1, room / (total + serif * 2));

  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const middle = (inner + outer) / 2;
  // u runs along the line of text, v from the feet (-) to the heads (+).
  const place = (u, v) => [sin * (middle + v) + cos * u * fit, cos * (middle + v) - sin * u * fit];
  const shape = (points) => {
    ctx.beginPath();
    points.forEach(([u, v], i) => {
      const [x, y] = place(u, v);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
  };
  const top = height / 2;
  const foot = -height / 2;
  const stroke = (u1, u2, width) =>
    shape([
      [u1 - width / 2, top],
      [u1 + width / 2, top],
      [u2 + width / 2, foot],
      [u2 - width / 2, foot],
    ]);
  const cap = (u, v, width) =>
    shape([
      [u - width / 2 - serif, v - hair / 2],
      [u + width / 2 + serif, v - hair / 2],
      [u + width / 2 + serif, v + hair / 2],
      [u - width / 2 - serif, v + hair / 2],
    ]);

  let u = -total / 2;
  for (const letter of text) {
    const width = widths[letter];
    if (letter === 'I') {
      const centre = u + width / 2;
      stroke(centre, centre, stem);
      cap(centre, top - hair / 2, stem);
      cap(centre, foot + hair / 2, stem);
    } else if (letter === 'V') {
      const left = u + stem / 2;
      const right = u + width - hair;
      const point = u + width * 0.52;
      stroke(left, point - (stem - hair) / 2, stem);
      stroke(right, point + hair, hair * 1.25);
      cap(left, top - hair / 2, stem);
      cap(right, top - hair / 2, hair);
    } else {
      const left = u + stem / 2;
      const right = u + width - stem / 2;
      stroke(left, right, stem);
      stroke(right, left, hair * 1.25);
      cap(left, top - hair / 2, stem);
      cap(right, top - hair / 2, hair);
      cap(left, foot + hair / 2, hair);
      cap(right, foot + hair / 2, stem);
    }
    u += width + gap;
  }
}

// ---------- finishes ----------

// Fine noise, as on a frosted or a matte dial.
function frost(ctx, strength, seed) {
  const size = 256;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const paint = tile.getContext('2d');
  const image = paint.createImageData(size, size);
  const next = random(seed);
  for (let i = 0; i < size * size; i += 1) {
    const light = next() > 0.5;
    image.data[i * 4] = light ? 255 : 0;
    image.data[i * 4 + 1] = light ? 255 : 0;
    image.data[i * 4 + 2] = light ? 255 : 0;
    image.data[i * 4 + 3] = Math.round(next() * 255 * strength);
  }
  paint.putImageData(image, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.beginPath();
  ctx.arc(ctx.half, ctx.half, ctx.half, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// The faint rays a sunburst leaves in the colour itself, light and dark,
// between two radii.
function rays(ctx, inner, outer, strength, seed) {
  const next = random(seed);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, outer, 0, TAU);
  ctx.arc(0, 0, inner, 0, TAU, true);
  ctx.clip('evenodd');
  for (let i = 0; i < 520; i += 1) {
    const angle = next() * TAU;
    const spread = 0.002 + next() * 0.012;
    ctx.fillStyle = `rgba(${next() > 0.5 ? '255,255,255' : '0,0,0'},${(0.25 + next() * 0.75) * strength})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(angle - spread) * outer, Math.cos(angle - spread) * outer);
    ctx.lineTo(Math.sin(angle + spread) * outer, Math.cos(angle + spread) * outer);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Fine concentric rings, as turned into a subdial or a chapter ring.
function turnings(ctx, x, y, inner, outer, strength, pitch = 0.011) {
  for (let radius = inner + pitch; radius < outer; radius += pitch) {
    ctx.strokeStyle = `rgba(0,0,0,${strength})`;
    circle(ctx, x, y, radius, pitch * 0.34);
    ctx.strokeStyle = `rgba(255,255,255,${strength * 0.9})`;
    circle(ctx, x, y, radius + pitch * 0.42, pitch * 0.3);
  }
}

// Clous de Paris: engine turning cut as a field of small pyramids, each lit
// from the upper left.
function hobnails(ctx, radius, pitch, tone) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.clip();
  ctx.rotate(Math.PI / 4);
  const half = pitch / 2;
  const reach = Math.ceil(radius / pitch) + 1;
  const facets = [
    [tone[0], [-half, half], [half, half]],
    [tone[1], [-half, -half], [-half, half]],
    [tone[2], [half, half], [half, -half]],
    [tone[3], [half, -half], [-half, -half]],
  ];
  for (let row = -reach; row <= reach; row += 1) {
    for (let col = -reach; col <= reach; col += 1) {
      const x = col * pitch;
      const y = row * pitch;
      if (Math.hypot(x, y) > radius + pitch) continue;
      facets.forEach(([fill, a, b]) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + a[0], y + a[1]);
        ctx.lineTo(x + b[0], y + b[1]);
        ctx.closePath();
        ctx.fill();
      });
    }
  }
  ctx.restore();
}

// Which way the grain of a brushed surface smears the light, drawn onto the
// grain layer a pixel at a time. `zone(x, y)` answers with the direction of
// the smear and how strong it is, or null where the surface has no grain.
//
// A sunburst is brushed along its radii, which smears light round the dial;
// a ring turned on a lathe is the other way about.
function comb(ctx, zone) {
  const size = ctx.canvas.width;
  const image = ctx.createImageData(size, size);
  const extent = ctx.half / ctx.unit;
  for (let row = 0; row < size; row += 1) {
    const y = (1 - ((row + 0.5) / size) * 2) * extent;
    for (let col = 0; col < size; col += 1) {
      const x = (((col + 0.5) / size) * 2 - 1) * extent;
      const answer = zone(x, y);
      const at = (row * size + col) * 4;
      if (answer) {
        image.data[at] = grey(0.5 + answer[0] * 0.5);
        image.data[at + 1] = grey(0.5 + answer[1] * 0.5);
        image.data[at + 2] = grey(answer[2]);
      } else {
        image.data[at] = 255;
        image.data[at + 1] = 128;
        image.data[at + 2] = 0;
      }
      image.data[at + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

const round = (x, y, strength, cx = 0, cy = 0) => {
  const dx = x - cx;
  const dy = y - cy;
  const reach = Math.hypot(dx, dy) || 1;
  return [-dy / reach, dx / reach, strength];
};
const outward = (x, y, strength, cx = 0, cy = 0) => {
  const dx = x - cx;
  const dy = y - cy;
  const reach = Math.hypot(dx, dy) || 1;
  return [dx / reach, dy / reach, strength];
};

// ---------- pieces of a dial ----------

// The ground, from the centre out.
function lay(ctx, fill, radius = FACE + 0.01) {
  if (Array.isArray(fill)) {
    const grade = ctx.createRadialGradient(0, 0, 0, 0, 0, FACE);
    grade.addColorStop(0, fill[0]);
    grade.addColorStop(0.56, fill[1]);
    grade.addColorStop(0.96, fill[2]);
    ctx.fillStyle = grade;
  } else {
    ctx.fillStyle = fill;
  }
  disc(ctx, 0, 0, radius);
}

// The sunk floor of a subdial: a touch of shade under the lip nearest the
// lamp, a touch of light on the far one, and fine turnings across it.
function sink(ctx, { x, y, radius }, { dark = false, depth = 1 } = {}) {
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.045)' : 'rgba(40,30,20,0.05)';
  disc(ctx, x, y, radius);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.clip();
  turnings(ctx, x, y, 0.03, radius, dark ? 0.1 : 0.045);
  // Shade cast in from the upper left.
  const shade = ctx.createRadialGradient(x + radius * 0.16, y - radius * 0.2, radius * 0.78, x + radius * 0.16, y - radius * 0.2, radius * 1.3);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, `rgba(0,0,0,${0.3 * depth})`);
  ctx.fillStyle = shade;
  disc(ctx, x, y, radius);
  ctx.restore();
  const rim = ctx.createLinearGradient(x - radius, y + radius, x + radius, y - radius);
  rim.addColorStop(0, `rgba(0,0,0,${0.42 * depth})`);
  rim.addColorStop(0.5, 'rgba(0,0,0,0.12)');
  rim.addColorStop(1, `rgba(255,255,255,${dark ? 0.3 : 0.75})`);
  ctx.strokeStyle = rim;
  circle(ctx, x, y, radius, 0.012);
}

// A minute track.
function track(ctx, kind, { inner, outer }, { bold = false, hairline = false, cx = 0, cy = 0, every = 5, count = 60 } = {}) {
  const weight = bold ? 1.45 : 1;
  if (kind === 'railroad') {
    circle(ctx, cx, cy, inner, 0.0075 * weight);
    circle(ctx, cx, cy, outer, 0.0075 * weight);
    for (let i = 0; i < count; i += 1) {
      const major = i % every === 0;
      tick(ctx, (i / count) * TAU, inner, outer, (major ? 0.019 : 0.0075) * weight, cx, cy);
    }
  } else if (kind === 'ticks') {
    const depth = outer - inner;
    for (let i = 0; i < count; i += 1) {
      const major = i % every === 0;
      if (hairline) tick(ctx, (i / count) * TAU, major ? inner - depth * 3.4 : inner + depth * 0.1, outer, major ? 0.013 : 0.006, cx, cy);
      else tick(ctx, (i / count) * TAU, major ? inner - depth * 0.35 : inner + depth * 0.2, outer, (major ? 0.02 : 0.008) * weight, cx, cy);
    }
  } else if (kind === 'dots') {
    const middle = (inner + outer) / 2;
    for (let i = 0; i < count; i += 1) spot(ctx, (i / count) * TAU, middle, (i % every === 0 ? 0.0135 : 0.0065) * weight, cx, cy);
  }
}

// ---------- the dial ----------

export function paintDial(style) {
  const { dial } = style;
  const plan = layoutFor(style);
  const ground = GROUND[dial.ground] || GROUND.white;
  const ink = inkFor(style);
  const dark = ['glossBlack', 'matteBlack', 'navy', 'green', 'olive', 'burgundy', 'smokedBrown', 'smokedAmber'].includes(dial.ground);
  const brushed = dial.finish === 'sunburst' || dial.finish === 'guilloche' || dial.twoTone || dial.tuxedo || (dial.sector && ground.metal > 0);
  const sheet = press({ lume: ink.lume !== undefined, grain: brushed });
  const { color, surface, print } = sheet;
  const seed = style.hour * 97 + 11;

  // ---- ground ----
  lay(color, ground.fill);
  surface.fillStyle = surfaceOf(ground.rough, ground.metal);
  disc(surface, 0, 0, FACE + 0.01);

  // ---- finish ----
  const subs = [plan.sub, plan.top].filter(Boolean);
  const inSub = (x, y) => subs.find((sub) => Math.hypot(x - sub.x, y - sub.y) < sub.radius);

  if (dial.finish === 'sunburst') {
    rays(color, 0, FACE, dark ? 0.05 : 0.035, seed);
    comb(sheet.grain, (x, y) => {
      const sub = inSub(x, y);
      if (sub) return outward(x, y, 0.8, sub.x, sub.y);
      return round(x, y, Math.hypot(x, y) < 0.03 ? 0 : 1);
    });
  } else if (dial.finish === 'guilloche') {
    // An engine-turned centre inside a chapter ring grained round and round.
    const centre = 0.57;
    hobnails(color, centre, 0.046, ['#f7f8f9', '#dcdfe2', '#b0b4ba', '#8b9097']);
    surface.fillStyle = surfaceOf(0.34, 0.75);
    disc(surface, 0, 0, centre);
    turnings(color, 0, 0, centre + 0.02, FACE, 0.03, 0.009);
    comb(sheet.grain, (x, y) => (Math.hypot(x, y) > centre ? outward(x, y, 0.9) : null));
    // Two fine fillets close the turning off from the ring.
    color.strokeStyle = '#8f9399';
    circle(color, 0, 0, centre + 0.004, 0.012);
    color.strokeStyle = '#f7f8f9';
    circle(color, 0, 0, centre + 0.017, 0.006);
  } else if (dial.finish === 'grain') {
    frost(color, dark ? 0.1 : 0.07, seed);
  }

  if (dial.twoTone) {
    // Two tones of the same silver: a centre brushed straight up and down, a
    // band turned round and round, and a track brushed outward.
    const [a, b] = [0.455, 0.885];
    color.fillStyle = 'rgba(20,26,36,0.27)';
    band(color, 0, 0, a, b);
    turnings(color, 0, 0, a, b, 0.035, 0.0085);
    comb(sheet.grain, (x, y) => {
      const reach = Math.hypot(x, y);
      const sub = inSub(x, y);
      if (sub) return outward(x, y, 0.85, sub.x, sub.y);
      if (reach < a) return [1, 0, 0.8];
      if (reach < b) return outward(x, y, 0.95);
      return round(x, y, 0.8);
    });
  } else if (dial.sector && sheet.grain) {
    // A sector dial's band of hours is turned; the rest is left matte.
    const [a, b] = [0.565, 0.9];
    color.fillStyle = 'rgba(70,20,0,0.07)';
    band(color, 0, 0, a, b);
    turnings(color, 0, 0, a, b, 0.03, 0.0085);
    comb(sheet.grain, (x, y) => {
      const reach = Math.hypot(x, y);
      return reach > a && reach < b ? outward(x, y, 0.9) : null;
    });
  }

  if (dial.tuxedo) {
    // A black ring round a pale centre, the centre silvered and turned so it
    // catches the light in a bow.
    const edge = 0.6;
    color.fillStyle = '#e2e2de';
    disc(color, 0, 0, edge);
    turnings(color, 0, 0, 0.02, edge, 0.028, 0.0085);
    surface.fillStyle = surfaceOf(0.48, 0.5);
    disc(surface, 0, 0, edge);
    comb(sheet.grain, (x, y) => (Math.hypot(x, y) < edge ? outward(x, y, Math.hypot(x, y) < 0.03 ? 0 : 0.9) : null));
    color.fillStyle = '#0a0a0b';
    band(color, 0, 0, edge, FACE + 0.01);
    surface.fillStyle = surfaceOf(0.6, 0);
    band(surface, 0, 0, edge, FACE + 0.01);
    print(INK.silver, (ctx) => {
      circle(ctx, 0, 0, edge, 0.012);
    });
  }

  if (ground.fill === GROUND.enamel.fill) {
    // Enamel is fired a little domed: the faintest shade toward the rim.
    const dome = color.createRadialGradient(0, 0, FACE * 0.55, 0, 0, FACE);
    dome.addColorStop(0, 'rgba(120,110,90,0)');
    dome.addColorStop(1, 'rgba(120,110,90,0.1)');
    color.fillStyle = dome;
    disc(color, 0, 0, FACE + 0.01);
  }

  // ---- subdials, sunk into the ground ----
  subs.forEach((sub) => {
    sink(color, sub, { dark });
    if (ground.metal > 0) {
      surface.fillStyle = surfaceOf(Math.max(0.3, ground.rough - 0.1), ground.metal);
      disc(surface, sub.x, sub.y, sub.radius);
    }
  });

  // ---- printing ----
  const weight = dial.weight || 500;
  const skip = new Set();
  if (plan.sub) skip.add(6);
  if (plan.top) skip.add(12);
  if (plan.window) skip.add(dial.window.at);

  // The minute track.
  print(ink, (ctx) => track(ctx, dial.track, plan.track, { bold: dial.bold, hairline: dial.hairline }));

  // Numerals.
  const { radius: around, size } = plan.numerals;
  const place = (hour, reach = around) => {
    const angle = (hour / 12) * TAU;
    return [Math.sin(angle) * reach, Math.cos(angle) * reach, angle];
  };
  if (dial.layout === 'regulator') {
    // Minutes round the edge, every five; hours in Roman on their own dial
    // at twelve; seconds on theirs at six.
    print(ink, (ctx) => {
      for (let n = 1; n <= 12; n += 1) {
        const [x, y] = place(n, 0.808);
        if (n === 12 || n === 6) continue;
        write(ctx, String(n * 5), x, y, 0.094, { weight: 500 });
      }
      write(ctx, '60', 0, 0.79, 0.094, { weight: 500 });
      write(ctx, '30', 0, -0.79, 0.094, { weight: 500 });
      const { top, sub } = plan;
      circle(ctx, top.x, top.y, top.radius - 0.012, 0.006);
      for (let n = 1; n <= 12; n += 1) {
        const angle = (n / 12) * TAU;
        ctx.save();
        ctx.translate(top.x, top.y);
        roman(ctx, ROMAN[n % 12], angle, top.radius * 0.56, top.radius * 0.86, { stem: 0.0145, hair: 0.0052, room: 0.092 });
        ctx.restore();
      }
      track(ctx, 'ticks', { inner: sub.radius * 0.8, outer: sub.radius - 0.016 }, { cx: sub.x, cy: sub.y });
      [60, 10, 20, 30, 40, 50].forEach((n) => {
        const angle = (n / 60) * TAU;
        write(ctx, String(n), sub.x + Math.sin(angle) * sub.radius * 0.56, sub.y + Math.cos(angle) * sub.radius * 0.56, 0.062, { weight: 500 });
      });
    });
  } else if (dial.numerals === 'roman') {
    const [inner, outer] = dial.bold ? [0.61, 0.855] : [0.63, 0.845];
    print(ink, (ctx) => {
      for (let n = 1; n <= 12; n += 1) {
        if (skip.has(n)) continue;
        roman(ctx, ROMAN[n % 12], (n / 12) * TAU, inner, outer, dial.bold ? { stem: 0.052, hair: 0.015, room: 0.345 } : { stem: 0.037, hair: 0.0115, room: 0.335 });
      }
    });
  } else if (dial.numerals === 'sans' || dial.numerals === 'italic') {
    const italic = dial.numerals === 'italic';
    const reach = dial.tuxedo ? 0.775 : dial.inner24 ? 0.725 : around;
    const height = dial.tuxedo ? 0.185 : italic ? 0.235 : dial.bold ? 0.235 : size;
    print(ink, (ctx) => {
      for (let n = 1; n <= 12; n += 1) {
        if (skip.has(n)) continue;
        const [x, y] = place(n, reach);
        write(ctx, String(n), x, y, height, { font: italic ? SERIF : SANS, weight: italic ? 500 : weight, italic, squeeze: n > 9 ? 0.86 : 1 });
      }
    });
  } else if (dial.numerals === 'cardinals') {
    print(ink, (ctx) => {
      [12, 3, 6, 9].forEach((n) => {
        if (skip.has(n)) return;
        const [x, y] = place(n, 0.735);
        write(ctx, String(n), x, y, 0.245, { weight: 400 });
      });
    });
  } else if (dial.numerals === 'california') {
    // Roman on the upper half, Arabic on the lower, a triangle at twelve and
    // bars at three, six and nine.
    print(ink, (ctx) => {
      [10, 11, 1, 2].forEach((n) => roman(ctx, ROMAN[n % 12], (n / 12) * TAU, 0.615, 0.85, { stem: 0.046, hair: 0.017, room: 0.33 }));
      [4, 5, 7, 8].forEach((n) => {
        const [x, y] = place(n, 0.735);
        write(ctx, String(n), x, y, 0.25, { weight: 600 });
      });
      pointer(ctx, 0, 0.63, 0.85, 0.2);
      [3, 6, 9].forEach((n) => tick(ctx, (n / 12) * TAU, 0.63, 0.85, 0.062));
    });
  } else if (dial.numerals === 'pilot') {
    // A pilot's dial: the minutes large round the outside, the hours small
    // on a ring of their own inside, and a triangle with two dots at twelve.
    print(ink, (ctx) => {
      for (let n = 1; n <= 11; n += 1) {
        const [x, y] = place(n, 0.745);
        write(ctx, String(n * 5).padStart(2, '0'), x, y, 0.158, { weight: 600 });
      }
      pointer(ctx, 0, 0.665, 0.845, 0.17);
      disc(ctx, -0.135, 0.8, 0.024);
      disc(ctx, 0.135, 0.8, 0.024);
      circle(ctx, 0, 0, 0.535, 0.0085);
      for (let n = 1; n <= 12; n += 1) {
        const [x, y] = place(n, 0.415);
        write(ctx, String(n), x, y, 0.105, { weight: 600 });
      }
    });
  }

  // An inner ring of 13 to 24.
  if (dial.inner24) {
    const inner = dial.inner24 === 'red' ? INK.red : inkFor(style, dial.inner24);
    print(inner, (ctx) => {
      for (let n = 1; n <= 12; n += 1) {
        if (skip.has(n)) continue;
        const [x, y] = place(n, dial.bold ? 0.475 : 0.5);
        write(ctx, String(n + 12), x, y, dial.bold ? 0.108 : 0.098, { weight: 600 });
      }
    });
  }

  // Sector lines, and a crosshair through the centre.
  if (dial.sector) {
    const [a, b] = dial.twoTone ? [0.455, 0.885] : [0.565, 0.9];
    print(ink, (ctx) => {
      circle(ctx, 0, 0, a, 0.0085);
      if (dial.twoTone) circle(ctx, 0, 0, b, 0.0085);
      for (let n = 1; n <= 12; n += 1) {
        if (skip.has(n)) continue;
        if (dial.numerals === 'cardinals' && n % 3 === 0) continue;
        const angle = (n / 12) * TAU;
        if (dial.twoTone && n === 12) {
          // Twelve is told apart by a double bar.
          tick(ctx, angle - 0.036, a + 0.07, b - 0.045, 0.027);
          tick(ctx, angle + 0.036, a + 0.07, b - 0.045, 0.027);
        } else {
          tick(ctx, angle, a + 0.07, b - 0.045, dial.twoTone ? 0.034 : 0.03);
        }
      }
      if (dial.crosshair) {
        tick(ctx, 0, -a, a, 0.006);
        tick(ctx, Math.PI / 2, -a, a, 0.006);
      }
    });
  }

  // The ring of a small seconds dial.
  if (plan.sub && dial.layout !== 'regulator') {
    const { x, y, radius } = plan.sub;
    const large = radius > 0.28;
    print(ink, (ctx) => {
      track(ctx, 'railroad', { inner: radius * 0.8, outer: radius - 0.022 }, { cx: x, cy: y, bold: dial.bold });
      const marks = large ? [60, 10, 20, 30, 40, 50] : [60, 15, 30, 45];
      marks.forEach((n) => {
        const angle = (n / 60) * TAU;
        write(ctx, String(n), x + Math.sin(angle) * radius * 0.54, y + Math.cos(angle) * radius * 0.54, large ? 0.078 : 0.066, { weight: dial.bold ? 600 : 500 });
      });
    });
  }

  return {
    color: color.canvas,
    surface: surface.canvas,
    grain: sheet.grain ? sheet.grain.canvas : null,
    ...glowing(sheet.lume, ink.lume),
    coat: ground.coat || 0,
    sheen: dial.tuxedo ? 0.45 : ground.sheen === undefined ? 1 : ground.sheen,
    dark,
  };
}

// What a luminous layer becomes: the light it gives off, on black, and the
// soft halo that light throws round itself.
function glowing(lumed, glow) {
  if (!lumed) return { lume: null, halo: null };
  const size = lumed.canvas.width;
  const flat = document.createElement('canvas');
  flat.width = size;
  flat.height = size;
  const paint = flat.getContext('2d');
  paint.fillStyle = '#000';
  paint.fillRect(0, 0, size, size);
  paint.drawImage(lumed.canvas, 0, 0);

  // Only the blurred shadow of the printing lands on the halo: the printing
  // itself is drawn off to one side.
  const small = 256;
  const halo = document.createElement('canvas');
  halo.width = small;
  halo.height = small;
  const soft = halo.getContext('2d');
  soft.shadowColor = glow;
  soft.shadowBlur = 9;
  soft.shadowOffsetX = small * 2;
  soft.drawImage(lumed.canvas, -small * 2, 0, small, small);
  soft.shadowBlur = 4;
  soft.drawImage(lumed.canvas, -small * 2, 0, small, small);
  return { lume: flat, halo };
}

// ---------- a diver's bezel insert ----------

// The ring between `inner` and `outer`, on a canvas `outer` across: minutes
// for the first quarter of an hour, a bar or a number every five after, and a
// triangle at the top with a luminous pip in it.
export function paintInsert(style, { inner, outer }) {
  const bronze = style.case.insert === 'bronze';
  const tone = LUME[style.lume] || LUME.blue;
  const extent = outer + 0.004;
  const color = layer(1024, extent);
  const surface = layer(512, extent);
  const grain = layer(512, extent);
  const lumed = layer(512, extent);

  color.fillStyle = bronze ? '#9b6a3a' : '#0d0e11';
  disc(color, 0, 0, extent);
  surface.fillStyle = bronze ? surfaceOf(0.36, 1) : surfaceOf(0.34, 0.82);
  disc(surface, 0, 0, extent);
  // Brushed along its radii, like a sunburst.
  comb(grain, (x, y) => round(x, y, 0.9));
  rays(color, inner, outer, bronze ? 0.05 : 0.035, 5);

  const mark = bronze ? { color: '#24160b', rough: 0.85, metal: 0 } : { color: '#e2e5e9', rough: 0.3, metal: 1 };
  const middle = (inner + outer) / 2;
  const depth = outer - inner;
  const engrave = (draw) => {
    color.fillStyle = mark.color;
    color.strokeStyle = mark.color;
    draw(color);
    surface.fillStyle = surfaceOf(mark.rough, mark.metal);
    surface.strokeStyle = surface.fillStyle;
    draw(surface);
    grain.fillStyle = 'rgb(255, 128, 0)';
    grain.strokeStyle = grain.fillStyle;
    draw(grain);
  };
  engrave((ctx) => {
    for (let minute = 1; minute < 15; minute += 1) tick(ctx, (minute / 60) * TAU, middle - depth * 0.1, middle + depth * 0.28, 0.011);
    for (let minute = 5; minute < 60; minute += 5) {
      const angle = (minute / 60) * TAU;
      if (minute % 10 === 0) {
        write(ctx, String(minute), Math.sin(angle) * middle, Math.cos(angle) * middle, depth * 0.72, { weight: 600, turn: angle, squeeze: 0.92 });
      } else {
        tick(ctx, angle, middle - depth * 0.3, middle + depth * 0.3, 0.03);
      }
    }
    pointer(ctx, 0, inner + depth * 0.14, outer - depth * 0.1, depth * 0.86);
  });
  // The pip: a luminous dot set in the triangle.
  const pip = { x: 0, y: middle + depth * 0.14, radius: depth * 0.17 };
  color.fillStyle = tone.paint;
  disc(color, pip.x, pip.y, pip.radius);
  surface.fillStyle = surfaceOf(0.85, 0);
  disc(surface, pip.x, pip.y, pip.radius);
  lumed.fillStyle = '#000';
  disc(lumed, 0, 0, extent * 2);
  lumed.fillStyle = tone.glow;
  disc(lumed, pip.x, pip.y, pip.radius);

  return { color: color.canvas, surface: surface.canvas, grain: grain.canvas, lume: lumed.canvas, extent };
}

// ---------- the Moon ----------

// The near side of the Moon as it stands in a northern sky: north up, Mare
// Crisium to the right. The seas are placed from their real latitudes and
// longitudes, drawn soft; it is a portrait the size of a fingernail, not a
// chart.
const SEAS = [
  // [latitude north, longitude east, half-width, half-height, depth]
  [18, -57, 0.3, 0.46, 0.62], // Oceanus Procellarum
  [33, -16, 0.27, 0.25, 0.7], // Mare Imbrium
  [28, 17, 0.17, 0.17, 0.72], // Mare Serenitatis
  [8.5, 31, 0.21, 0.17, 0.74], // Mare Tranquillitatis
  [17, 59, 0.07, 0.11, 0.7], // Mare Crisium
  [-8, 51, 0.1, 0.17, 0.62], // Mare Fecunditatis
  [-15, 35, 0.085, 0.085, 0.6], // Mare Nectaris
  [-21, -17, 0.19, 0.14, 0.6], // Mare Nubium
  [-24, -39, 0.085, 0.09, 0.66], // Mare Humorum
  [-10, -23, 0.13, 0.1, 0.5], // Mare Cognitum
  [7, -31, 0.16, 0.12, 0.5], // Mare Insularum
  [13, 4, 0.08, 0.07, 0.5], // Mare Vaporum
  [56, 1, 0.38, 0.045, 0.45], // Mare Frigoris
];
const RAYS = [
  // [latitude north, longitude east, size, brightness]
  [-43, -11, 0.05, 0.9], // Tycho
  [10, -20, 0.04, 0.7], // Copernicus
  [8, -38, 0.025, 0.6], // Kepler
  [24, -47, 0.025, 0.8], // Aristarchus
];

export function paintMoon(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const spotOn = (latitude, longitude) => {
    const lat = (latitude * Math.PI) / 180;
    const lon = (longitude * Math.PI) / 180;
    return [half + Math.cos(lat) * Math.sin(lon) * half, half - Math.sin(lat) * half];
  };
  ctx.fillStyle = '#e9e6dc';
  ctx.fillRect(0, 0, size, size);
  // The bright southern highlands are a touch lighter than the rest.
  const high = ctx.createRadialGradient(half * 1.1, half * 1.6, 0, half * 1.1, half * 1.6, half * 1.1);
  high.addColorStop(0, 'rgba(255,255,250,0.5)');
  high.addColorStop(1, 'rgba(255,255,250,0)');
  ctx.fillStyle = high;
  ctx.fillRect(0, 0, size, size);
  SEAS.forEach(([latitude, longitude, wide, tall, depth]) => {
    const [x, y] = spotOn(latitude, longitude);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(wide * half, tall * half);
    const sea = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.25);
    sea.addColorStop(0, `rgba(88,92,104,${depth})`);
    sea.addColorStop(0.62, `rgba(88,92,104,${depth * 0.86})`);
    sea.addColorStop(1, 'rgba(88,92,104,0)');
    ctx.fillStyle = sea;
    ctx.beginPath();
    ctx.arc(0, 0, 1.25, 0, TAU);
    ctx.fill();
    ctx.restore();
  });
  RAYS.forEach(([latitude, longitude, reach, bright]) => {
    const [x, y] = spotOn(latitude, longitude);
    const ray = ctx.createRadialGradient(x, y, 0, x, y, reach * half * 2.4);
    ray.addColorStop(0, `rgba(255,255,252,${bright})`);
    ray.addColorStop(0.35, `rgba(255,255,252,${bright * 0.4})`);
    ray.addColorStop(1, 'rgba(255,255,252,0)');
    ctx.fillStyle = ray;
    ctx.fillRect(0, 0, size, size);
  });
  return canvas;
}

// ---------- the stars ----------

// A chart of the sky round the celestial pole, on a disc `radius` across in
// clock units: the pole at the centre, and `limit` degrees of declination at
// the rim. Each star is [right ascension in hours, declination in degrees,
// magnitude]. The chart is drawn with right ascension running clockwise, so
// that turning the disc counter-clockwise by the sidereal time stands it the
// way the sky stands to someone facing north.
export function paintSky(stars, { radius, limit }) {
  const color = layer(512, radius);
  const surface = layer(256, radius);
  const grade = color.createRadialGradient(0, 0, 0, 0, 0, radius);
  grade.addColorStop(0, '#0a1a4a');
  grade.addColorStop(1, '#050e2c');
  color.fillStyle = grade;
  disc(color, 0, 0, radius * 1.02);
  surface.fillStyle = surfaceOf(0.8, 0);
  disc(surface, 0, 0, radius * 1.02);
  const scale = radius / (90 - limit);
  stars.forEach(([ra, dec, magnitude]) => {
    if (dec < limit) return;
    const reach = (90 - dec) * scale;
    const angle = (ra / 24) * TAU;
    // Brighter stars are larger; a magnitude is about a quarter off the size.
    const size = Math.max(0.0052, 0.0235 * 0.78 ** magnitude);
    const x = Math.sin(angle) * reach;
    const y = Math.cos(angle) * reach;
    color.fillStyle = magnitude < 2.6 ? '#f4f7fb' : '#cfd9ea';
    disc(color, x, y, size);
    surface.fillStyle = surfaceOf(0.3, 1);
    disc(surface, x, y, size);
  });
  return { color: color.canvas, surface: surface.canvas };
}
