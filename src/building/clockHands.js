// Hands. Eight shapes (dauphine, leaf, sword, baton, Breguet, syringe, spade
// and alpha), each in any metal or blued, grey, black or white, or with a
// luminous filling; and the seconds as a needle from the centre, a small hand
// in a subdial at six, or not at all.
//
// A hand is drawn pointing at twelve with its pivot at the origin, lying on
// z = 0, and is turned about z to tell the time.
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  SRGBColorSpace,
  Shape,
  SphereGeometry,
} from 'three';
import { TAU, bluedSteel, cast, lifted, metal } from './clockParts.js';
import { darkDial } from './clockLayout.js';
import { BEAT } from './clockMovement.js';
import { LUME, METALS } from './clockStyles.js';

// ---------- what a hand is made of ----------

// `lift` is how much of its own colour a polished metal keeps when it has
// nothing bright to mirror (see `lifted` in clockParts.js).
export function finish(name, lift = 0) {
  if (name === 'blued') return bluedSteel();
  // Vermilion lacquer, for the one hand that has to be found at a glance.
  if (name === 'vermilion') {
    return new MeshStandardMaterial({ color: 0xd8402b, emissive: 0x3a0c06, metalness: 0.1, roughness: 0.35 });
  }
  if (name === 'grey') return new MeshStandardMaterial({ color: 0x3c4046, emissive: 0x08090a, metalness: 0.85, roughness: 0.34 });
  if (name === 'ink') return new MeshStandardMaterial({ color: 0x131211, metalness: 0.25, roughness: 0.5 });
  if (name === 'white') return new MeshStandardMaterial({ color: 0xf3f1e8, emissive: 0x15140f, metalness: 0, roughness: 0.55 });
  const tone = METALS.includes(name) ? name : 'steel';
  return lift > 0 ? lifted(tone, lift) : metal(tone);
}

// Luminous paint: pale by lamplight, and giving off its own colour as well.
export function lumePaint(name) {
  const tone = LUME[name] || LUME.blue;
  return new MeshStandardMaterial({
    color: tone.paint,
    emissive: tone.glow,
    emissiveIntensity: tone.power,
    metalness: 0,
    roughness: 0.85,
  });
}

// ---------- outlines ----------

// A dauphine hand: a long diamond, widest a little out from the centre. Its
// bevel gives it two faces that take the light differently, which is what
// makes it readable against a busy movement.
function dauphineShape(length, width, tail) {
  const shape = new Shape();
  shape.moveTo(0, -tail);
  shape.lineTo(width, length * 0.16);
  shape.lineTo(0, length);
  shape.lineTo(-width, length * 0.16);
  shape.closePath();
  return shape;
}

// A needle for the seconds, with a tail to balance it.
function needleShape(length, width, tail) {
  const shape = new Shape();
  shape.moveTo(-width, -tail);
  shape.lineTo(width, -tail);
  shape.lineTo(width * 0.35, length);
  shape.lineTo(-width * 0.35, length);
  shape.closePath();
  return shape;
}

// The other shapes are given as profiles: the half-width of the hand at each
// distance along it, from the end of its tail to its tip.
const PROFILE = {
  dauphine: (length, width, tail) => [
    [-tail, 0],
    [length * 0.16, width],
    [length, 0],
  ],
  // A leaf: slender at the pivot, swelling a third of the way out, then a
  // long taper to a fine point.
  leaf: (length, width, tail) => {
    const out = [];
    const steps = 30;
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const swell = i === 0 || i === steps ? 0 : Math.sin(Math.PI * u ** 0.66) ** 1.35;
      out.push([-tail + u * (length + tail), width * swell]);
    }
    return out;
  },
  // A sword: straight sides widening to a shoulder, then a short point.
  sword: (length, width, tail) => [
    [-tail, width * 0.4],
    [length * 0.04, width * 0.42],
    [length * 0.8, width],
    [length, 0],
  ],
  // A baton: a plain bar.
  baton: (length, width, tail) => [
    [-tail, width],
    [length, width],
  ],
  // A syringe: a broad barrel, then a needle.
  syringe: (length, width, tail) => [
    [-tail, width * 0.36],
    [length * 0.07, width * 0.36],
    [length * 0.11, width],
    [length * 0.63, width],
    [length * 0.665, width * 0.2],
    [length - 0.03, width * 0.13],
    [length, 0],
  ],
  // An alpha: a thin neck, then a broad blade tapering straight to its tip.
  alpha: (length, width, tail) => [
    [-tail, width * 0.24],
    [length * 0.09, width * 0.24],
    [length * 0.17, width],
    [length, 0],
  ],
};

// The part of a profile between two distances, set in from the edge by
// `margin` all round: the outline of a filling inside its frame.
function inlay(profile, margin, from, to) {
  // Each stretch of the edge is moved in parallel to itself, so the frame is
  // the same width along a slope as along a straight side.
  const lines = [];
  for (let i = 1; i < profile.length; i += 1) {
    const [y0, w0] = profile[i - 1];
    const [y1, w1] = profile[i];
    if (y1 > y0) {
      const push = (margin * Math.hypot(y1 - y0, w1 - w0)) / (y1 - y0);
      lines.push({ y0, y1, w0: w0 - push, slope: (w1 - w0) / (y1 - y0) });
    }
  }
  const inner = (y) => {
    let k = lines.findIndex((line) => y <= line.y1);
    if (k < 0) k = lines.length - 1;
    const along = (line) => line.w0 + line.slope * (y - line.y0);
    // Toward a shoulder the next stretch of the edge closes in first.
    return lines[k + 1] ? Math.min(along(lines[k]), along(lines[k + 1])) : along(lines[k]);
  };
  const cuts = new Set([from, to]);
  profile.forEach(([y]) => {
    if (y > from && y < to) cuts.add(y);
  });
  for (let i = 1; i < 16; i += 1) cuts.add(from + ((to - from) * i) / 16);
  const out = [];
  let last = null;
  [...cuts]
    .sort((a, b) => a - b)
    .some((y) => {
      const width = inner(y);
      if (width > 0) {
        last = [y, width];
        out.push(last);
        return false;
      }
      // The filling comes to a point where its two edges meet.
      if (last) out.push([last[0] + ((y - last[0]) * last[1]) / (last[1] - width), 0]);
      return true;
    });
  return out;
}

// ---------- solids ----------

// A blade from a profile: the outline on z = 0, rising over a chamfer to a
// flat top `height` up. A chamfer as wide as the hand leaves no flat at all,
// only a ridge down the middle, which is how a dauphine or a leaf is cut.
function blade(profile, { height = 0.012, chamfer = 1 }) {
  const first = profile[0];
  const last = profile[profile.length - 1];
  const low = first[0] + (first[1] > 0 ? Math.min(chamfer, first[1]) : 0);
  const high = last[0] - (last[1] > 0 ? Math.min(chamfer, last[1]) : 0);
  const outer = profile;
  const inner = profile.map(([y, w]) => [Math.min(high, Math.max(low, y)), Math.max(0, w - chamfer)]);

  const positions = [];
  const index = [];
  const vertex = (x, y, z) => positions.push(x, y, z) / 3 - 1;
  const quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
  const count = profile.length;

  // The two long slopes, each with its own vertices so that light runs
  // smoothly along a slope and breaks cleanly at the ridge.
  [1, -1].forEach((side) => {
    const base = outer.map(([y, w]) => vertex(side * w, y, 0));
    const crest = inner.map(([y, w]) => vertex(side * w, y, height));
    for (let i = 0; i < count - 1; i += 1) {
      if (side > 0) quad(base[i], base[i + 1], crest[i + 1], crest[i]);
      else quad(base[i + 1], base[i], crest[i], crest[i + 1]);
    }
  });
  // The flat top, where there is one.
  const topRight = inner.map(([y, w]) => vertex(w, y, height));
  const topLeft = inner.map(([y, w]) => vertex(-w, y, height));
  for (let i = 0; i < count - 1; i += 1) {
    if (inner[i][1] > 0 || inner[i + 1][1] > 0) quad(topRight[i], topRight[i + 1], topLeft[i + 1], topLeft[i]);
  }
  // The underside, so the hand is solid to the lamp and throws a shadow.
  const underRight = outer.map(([y, w]) => vertex(w, y, 0));
  const underLeft = outer.map(([y, w]) => vertex(-w, y, 0));
  for (let i = 0; i < count - 1; i += 1) quad(underLeft[i], underLeft[i + 1], underRight[i + 1], underRight[i]);
  // Square ends.
  if (first[1] > 0) {
    quad(vertex(-first[1], first[0], 0), vertex(first[1], first[0], 0), vertex(inner[0][1], inner[0][0], height), vertex(-inner[0][1], inner[0][0], height));
  }
  if (last[1] > 0) {
    const end = inner[count - 1];
    quad(vertex(last[1], last[0], 0), vertex(-last[1], last[0], 0), vertex(-end[1], end[0], height), vertex(end[1], end[0], height));
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A flat piece cut to a profile: a filling.
function plate(profile) {
  const positions = [];
  const index = [];
  profile.forEach(([y, w]) => positions.push(w, y, 0, -w, y, 0));
  for (let i = 0; i < profile.length - 1; i += 1) {
    const a = i * 2;
    index.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A shape cut from sheet, with a fine chamfer, standing on z = 0.
function sheet(shape, thickness = 0.008, bevel = 0.0028) {
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 28,
  });
  geometry.translate(0, 0, bevel);
  return geometry;
}

// A Breguet hand: a fine stem, a hollow moon near the tip, and a short point
// beyond it. The hole is set a little toward the tip, so the ring is heavier
// on the side it hangs from.
function breguetShape(length, { stem, neck, moon, at, hole, shift, point, tail }) {
  const centre = length * at;
  const low = Math.asin(neck / moon);
  const high = Math.asin(point / moon);
  const shape = new Shape();
  shape.moveTo(-stem, -tail);
  shape.lineTo(-neck, centre - Math.cos(low) * moon);
  shape.absarc(0, centre, moon, (Math.PI * 3) / 2 - low, Math.PI / 2 + high, true);
  shape.lineTo(0, length);
  shape.lineTo(point, centre + Math.cos(high) * moon);
  shape.absarc(0, centre, moon, Math.PI / 2 - high, -Math.PI / 2 + low, true);
  shape.lineTo(stem, -tail);
  shape.closePath();
  const eye = new Path();
  eye.absarc(0, centre + shift, hole, 0, TAU, true);
  shape.holes.push(eye);
  return shape;
}

// A spade hand: a fine stem carrying a spade, as on a pocket watch.
function spadeShape(length, { stem, head, width, tail }) {
  const neck = length - head;
  const shape = new Shape();
  shape.moveTo(-stem, -tail);
  shape.lineTo(-stem, neck);
  shape.bezierCurveTo(-width * 1.95, neck - head * 0.12, -width * 0.18, length - head * 0.52, 0, length);
  shape.bezierCurveTo(width * 0.18, length - head * 0.52, width * 1.95, neck - head * 0.12, stem, neck);
  shape.lineTo(stem, -tail);
  shape.closePath();
  return shape;
}

// ---------- glow ----------

// The light a luminous filling throws round itself: its outline, blurred, on
// a small canvas, laid just under the hand and added to whatever is there.
function halo(profile, glow, spread = 0.06) {
  const low = profile[0][0];
  const high = profile[profile.length - 1][0];
  const wide = Math.max(...profile.map(([, w]) => w));
  const width = (wide + spread) * 2;
  const height = high - low + spread * 2;
  const scale = 256 / height;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(16, Math.ceil(width * scale));
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  // Only the shadow lands on the canvas: the shape itself is drawn far off
  // to one side.
  const far = canvas.width * 3;
  ctx.shadowColor = glow;
  ctx.shadowBlur = spread * scale * 0.55;
  ctx.shadowOffsetX = far;
  ctx.fillStyle = '#000';
  const x = (w) => canvas.width / 2 + w * scale - far;
  const y = (v) => canvas.height - (v - low + spread) * scale;
  for (let pass = 0; pass < 2; pass += 1) {
    ctx.beginPath();
    profile.forEach(([v, w], i) => (i ? ctx.lineTo(x(w), y(v)) : ctx.moveTo(x(w), y(v))));
    [...profile].reverse().forEach(([v, w]) => ctx.lineTo(x(-w), y(v)));
    ctx.closePath();
    ctx.fill();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.minFilter = LinearFilter;
  map.generateMipmaps = false;
  const mesh = new Mesh(
    new PlaneGeometry(width, height),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.6 }),
  );
  mesh.position.set(0, (low + high) / 2, -0.004);
  return mesh;
}

// ---------- the hands of one clock ----------

// Proportions for each shape: half-width of the hour and minute hands, the
// length of their tails, the height of the blade and the width of its chamfer.
const CUT = {
  dauphine: { hour: 0.068, minute: 0.05, tail: [0.1, 0.12], height: 0.016, chamfer: 1 },
  leaf: { hour: 0.066, minute: 0.05, tail: [0.11, 0.13], height: 0.014, chamfer: 1 },
  alpha: { hour: 0.076, minute: 0.056, tail: [0.09, 0.11], height: 0.015, chamfer: 1 },
  sword: { hour: 0.066, minute: 0.052, tail: [0.09, 0.11], height: 0.01, chamfer: 0.006 },
  syringe: { hour: 0.054, minute: 0.044, tail: [0.09, 0.11], height: 0.01, chamfer: 0.006 },
  baton: { hour: 0.03, minute: 0.022, tail: [0.1, 0.12], height: 0.009, chamfer: 0.005 },
};

export function buildHands(style, plan) {
  const { hands, lume } = style;
  const group = new Group();
  // On a dark dial the hands have to be bright from every angle.
  const lift = hands.lift === undefined ? (darkDial(style) ? 0.26 : 0.06) : hands.lift;
  const body = finish(hands.finish === 'lume' ? hands.frame || 'steel' : hands.finish, lift);
  const filling = hands.finish === 'lume' ? lumePaint(lume) : null;
  const glow = hands.finish === 'lume' ? (LUME[lume] || LUME.blue).glow : null;

  const mount = (geometry, material, z, casts = true) => {
    const mesh = cast(new Mesh(geometry, material), casts);
    mesh.position.z = z;
    group.add(mesh);
    return mesh;
  };
  // A round boss at the pivot, so a slender hand has something to turn on.
  const boss = (hand, radius, height) => {
    const disc = cast(new Mesh(new CylinderGeometry(radius, radius, height, 32), body));
    disc.rotation.x = Math.PI / 2;
    disc.position.z = height / 2;
    hand.add(disc);
  };
  // A luminous filling let into a blade, with its glow.
  const fill = (hand, profile, top) => {
    if (!filling || profile.length < 2) return;
    const paint = new Mesh(plate(profile), filling);
    paint.position.z = top + 0.0008;
    paint.receiveShadow = true;
    hand.add(paint);
    hand.add(halo(profile, glow));
  };

  let hour;
  let minute;
  const skeleton = style.dial.kind === 'skeleton';

  if (hands.shape === 'dauphine' && skeleton) {
    // The hands of the brass skeleton clock, cut as they always were: thin
    // stock with a deep bevel either side of a flat.
    const dauphine = (shape, depth, bevel, z) =>
      mount(
        new ExtrudeGeometry(shape, {
          depth,
          bevelEnabled: true,
          bevelThickness: bevel,
          bevelSize: bevel * 1.5,
          bevelSegments: 1,
        }),
        body,
        z,
      );
    hour = dauphine(dauphineShape(plan.hour.length, 0.052, 0.1), 0.004, 0.02, plan.hour.z);
    minute = dauphine(dauphineShape(plan.minute.length, 0.04, 0.12), 0.004, 0.016, plan.minute.z);
  } else if (hands.shape === 'breguet') {
    hour = mount(
      sheet(breguetShape(plan.hour.length, { stem: 0.021, neck: 0.014, moon: 0.056, at: 0.75, hole: 0.033, shift: 0.007, point: 0.01, tail: 0.1 })),
      body,
      plan.hour.z,
    );
    minute = mount(
      sheet(breguetShape(plan.minute.length, { stem: 0.017, neck: 0.011, moon: 0.047, at: 0.79, hole: 0.027, shift: 0.006, point: 0.008, tail: 0.12 })),
      body,
      plan.minute.z,
    );
    boss(hour, 0.058, 0.009);
    boss(minute, 0.046, 0.009);
  } else if (hands.shape === 'spade') {
    hour = mount(sheet(spadeShape(plan.hour.length, { stem: 0.016, head: 0.2, width: 0.07, tail: 0.1 })), body, plan.hour.z);
    minute = mount(sheet(spadeShape(plan.minute.length, { stem: 0.012, head: 0.2, width: 0.036, tail: 0.12 })), body, plan.minute.z);
    boss(hour, 0.058, 0.009);
    boss(minute, 0.046, 0.009);
  } else {
    const cut = CUT[hands.shape] || CUT.dauphine;
    const thin = hands.broad ? 1.5 : hands.slim ? 0.7 : 1;
    const make = (which, half, tail) => {
      const length = plan[which].length;
      const profile = (PROFILE[hands.shape] || PROFILE.dauphine)(length, half * thin, tail);
      const hand = mount(blade(profile, cut), body, plan[which].z);
      if (filling) {
        const margin = hands.shape === 'baton' ? 0.006 : 0.0115;
        const span = {
          sword: [length * 0.13, length],
          syringe: [length * 0.14, length * 0.61],
          baton: [length * 0.52, length - margin],
          alpha: [length * 0.2, length],
        }[hands.shape] || [length * 0.2, length * 0.9];
        fill(hand, inlay(profile, margin, span[0], span[1]), cut.height);
      }
      return hand;
    };
    minute = make('minute', cut.minute, cut.tail[1]);
    boss(minute, 0.045, 0.012);
    if (plan.top) {
      // A regulator carries its hours on a dial of their own at twelve: a
      // short, broad hand, so the hour is still found at a glance.
      const reach = plan.top.radius * 0.78;
      const little = new Group();
      little.position.set(plan.top.x, plan.top.y, plan.hour.z);
      hour = cast(new Mesh(blade(PROFILE.leaf(reach, 0.05, reach * 0.22), CUT.leaf), body));
      little.add(hour);
      boss(hour, 0.036, 0.012);
      group.add(little);
    } else {
      hour = make('hour', cut.hour, cut.tail[0]);
      boss(hour, 0.056, 0.012);
    }
  }

  // ---- seconds ----
  let second = null;
  if (hands.seconds === 'centre') {
    const needle = finish(hands.needle || hands.finish, lift);
    const length = plan.second.length;
    second = mount(
      new ExtrudeGeometry(needleShape(length, skeleton ? 0.013 : 0.011, 0.22), {
        depth: 0.006,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.002 * 1.5,
        bevelSegments: 1,
      }),
      needle,
      plan.second.z,
    );
    const counter = cast(new Mesh(new CylinderGeometry(0.032, 0.032, 0.008, 24), needle));
    counter.rotation.x = Math.PI / 2;
    counter.position.set(0, -0.2, 0.004);
    second.add(counter);
    if (hands.pip && filling) {
      // A diver's seconds hand carries a luminous dot.
      const ring = cast(new Mesh(new CylinderGeometry(0.04, 0.04, 0.008, 28), needle));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, length * 0.66, 0.004);
      second.add(ring);
      const dot = new Mesh(new CylinderGeometry(0.029, 0.029, 0.002, 28), filling);
      dot.rotation.x = Math.PI / 2;
      dot.position.set(0, length * 0.66, 0.0092);
      second.add(dot);
    }
  } else if (hands.seconds === 'sub' && plan.sub) {
    const reach = plan.sub.radius * 0.8;
    const small = new Group();
    // Low on the dial, so the hour hand can pass over it.
    small.position.set(plan.sub.x, plan.sub.y, 0.0215);
    const needle = hands.finish === 'lume' ? finish(hands.frame || 'steel', lift) : body;
    const hand = cast(new Mesh(blade(PROFILE.leaf(reach, 0.02, reach * 0.3), { height: 0.008, chamfer: 1 }), needle));
    small.add(hand);
    const disc = cast(new Mesh(new CylinderGeometry(0.026, 0.026, 0.01, 24), needle));
    disc.rotation.x = Math.PI / 2;
    disc.position.z = 0.005;
    hand.add(disc);
    group.add(small);
    second = hand;
  }

  // ---- the cap over the pivot ----
  const capMetal = skeleton && hands.shape === 'dauphine' ? metal('brass') : finish(hands.cap || (hands.finish === 'lume' ? hands.frame || 'steel' : hands.finish), lift);
  const pin = cast(new Mesh(new SphereGeometry(skeleton ? 0.05 : hands.slim ? 0.028 : 0.036, 32, 16, 0, TAU, 0, Math.PI / 2), capMetal));
  pin.rotation.x = Math.PI / 2;
  pin.position.z = plan.cap.z;
  group.add(pin);

  const set = (seconds) => {
    const beats = Math.floor(seconds * BEAT);
    const ticked = beats / BEAT;
    const minuteTurn = (seconds / 3600) % 1;
    const hourTurn = (seconds / 43200) % 1;
    hour.rotation.z = -hourTurn * TAU;
    minute.rotation.z = -minuteTurn * TAU;
    if (second) second.rotation.z = -((ticked / 60) % 1) * TAU;
  };

  return { group, set };
}
