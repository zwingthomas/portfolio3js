// The movement: a going train at real ratios, an escape wheel let through six
// times a second and a balance swinging three times a second over it, under
// bridges with ruby jewels and blued screws. It is shown wherever a dial is
// open: whole behind a chapter ring, or through the window of an open-heart
// dial.
//
// It comes in three finishes. `brass` is the movement of the brass skeleton
// clock, to the digit: brass wheels, a red-gold centre wheel and striped
// steel bridges on a dark plate. `rhodium` is white metal with gold wheels.
// `black` is blackened, with rose-gold wheels.
import {
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  RingGeometry,
  Shape,
  SphereGeometry,
} from 'three';
import { FACE, TAU, cast, extrude, graining, texture } from './clockParts.js';

// Beats a second: 21,600 an hour, the rate of a classic pocket movement.
export const BEAT = 6;

// Geneva stripes: broad soft bands, as on a finished bridge.
const stripes = () =>
  texture(
    256,
    (ctx, size) => {
      const bands = 4;
      for (let i = 0; i < bands; i += 1) {
        const x = (i * size) / bands;
        const grade = ctx.createLinearGradient(x, 0, x + size / bands, 0);
        grade.addColorStop(0, '#5a5a5a');
        grade.addColorStop(0.5, '#d8d8d8');
        grade.addColorStop(1, '#5a5a5a');
        ctx.fillStyle = grade;
        ctx.fillRect(x, 0, size / bands + 1, size);
      }
    },
    2.2,
  );

// Perlage: the overlapping circles ground into a mainplate.
const perlage = () =>
  texture(
    256,
    (ctx, size) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      const step = size / 6;
      for (let row = -1; row < 8; row += 1) {
        for (let col = -1; col < 8; col += 1) {
          const x = col * step + (row % 2 ? step / 2 : 0);
          const y = row * step * 0.86;
          const grade = ctx.createRadialGradient(x, y, 0, x, y, step * 0.62);
          grade.addColorStop(0, '#9c9c9c');
          grade.addColorStop(0.6, '#868686');
          grade.addColorStop(1, '#6a6a6a');
          ctx.fillStyle = grade;
          ctx.beginPath();
          ctx.arc(x, y, step * 0.62, 0, TAU);
          ctx.fill();
        }
      }
    },
    5,
  );

// A spur wheel: teeth round the rim, and windows cut between its spokes.
function wheelShape(teeth, radius, { depth = 0.11, spokes = 5, hub = 0.2, rim = 0.19, pointed = false } = {}) {
  const root = radius * (1 - depth);
  const step = TAU / teeth;
  const shape = new Shape();
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step;
    const points = pointed
      ? [
          [root, a],
          [radius, a + step * 0.62],
          [root, a + step * 0.7],
        ]
      : [
          [root, a],
          [radius, a + step * 0.2],
          [radius, a + step * 0.46],
          [root, a + step * 0.66],
        ];
    points.forEach(([r, angle], index) => {
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0 && index === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  if (spokes > 0) {
    const inner = radius * hub;
    const outer = root - radius * rim;
    const gap = Math.min(0.5, (radius * 0.075) / inner);
    const sweep = TAU / spokes;
    for (let i = 0; i < spokes; i += 1) {
      const from = i * sweep + gap;
      const to = (i + 1) * sweep - gap;
      const narrow = Math.min(0.45, (radius * 0.075) / outer);
      const window = new Path();
      window.absarc(0, 0, outer, i * sweep + narrow, (i + 1) * sweep - narrow, false);
      window.lineTo(Math.cos(to) * inner, Math.sin(to) * inner);
      window.absarc(0, 0, inner, to, from, true);
      window.closePath();
      shape.holes.push(window);
    }
  }
  const arbor = new Path();
  arbor.absarc(0, 0, radius * 0.045, 0, TAU, true);
  shape.holes.push(arbor);
  return shape;
}

// A bridge: a bar with rounded ends between two points, a little waisted.
export function bridgeShape(length, width) {
  const half = length / 2;
  const shape = new Shape();
  shape.absarc(-half, 0, width, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.quadraticCurveTo(0, -width * 0.62, half, -width);
  shape.absarc(half, 0, width, -Math.PI / 2, Math.PI / 2, false);
  shape.quadraticCurveTo(0, width * 0.62, -half, width);
  return shape;
}

// The three finishes. Each names the metal of the wheels, of the centre
// wheel, of the bright parts (escape wheel, balance, jewel settings), of the
// bridges, the plate, the barrel's cap and the screws, and the colour of the
// hairspring.
const FINISH = {
  brass: {
    wheel: { color: 0xc79a45, roughness: 0.3 },
    centre: { color: 0xcf8d68, roughness: 0.3 },
    bright: { color: 0xd3a85a, roughness: 0.13 },
    bridge: { color: 0x9ea4ad, roughness: 0.46, bump: 0.9 },
    plate: { color: 0x34363b, metalness: 0.95, roughness: 0.5, bump: 0.5 },
    cap: { color: 0xd3a85a, roughness: 0.34, bump: 0.6 },
    screw: { color: 0x2452e6, emissive: 0x06143f, roughness: 0.2 },
    spring: 0x8fb4ff,
  },
  rhodium: {
    wheel: { color: 0xd9b25e, roughness: 0.26 },
    centre: { color: 0xd9b25e, roughness: 0.26 },
    bright: { color: 0xe3bb63, roughness: 0.12 },
    bridge: { color: 0xc3c8cf, roughness: 0.4, bump: 0.9 },
    plate: { color: 0x8d9299, metalness: 0.95, roughness: 0.48, bump: 0.5 },
    cap: { color: 0xc9ccd2, roughness: 0.34, bump: 0.6 },
    screw: { color: 0x2452e6, emissive: 0x06143f, roughness: 0.2 },
    spring: 0x8fb4ff,
  },
  black: {
    wheel: { color: 0xdc9a78, roughness: 0.26 },
    centre: { color: 0xe6a585, roughness: 0.22 },
    bright: { color: 0xe6a585, roughness: 0.12 },
    bridge: { color: 0x565a62, roughness: 0.4, bump: 0.9 },
    plate: { color: 0x131417, metalness: 0.9, roughness: 0.55, bump: 0.5 },
    cap: { color: 0x2b2d31, roughness: 0.4, bump: 0.6 },
    screw: { color: 0xcfd3d9, roughness: 0.14 },
    spring: 0xcfe0ff,
  },
};

export function buildMovement(finish = 'brass') {
  const tone = FINISH[finish] || FINISH.brass;
  const group = new Group();

  const stripeMap = stripes();
  const perlageMap = perlage();
  const grainMap = graining();

  const plain = ({ color, roughness, emissive }) =>
    new MeshStandardMaterial(emissive === undefined ? { color, metalness: 1, roughness } : { color, emissive, metalness: 1, roughness });
  const brass = plain(tone.wheel);
  const redGold = plain(tone.centre);
  const polished = plain(tone.bright);
  const steel = new MeshStandardMaterial({
    color: tone.bridge.color,
    metalness: 1,
    roughness: tone.bridge.roughness,
    roughnessMap: stripeMap,
    bumpMap: stripeMap,
    bumpScale: tone.bridge.bump,
  });
  const plate = new MeshStandardMaterial({
    color: tone.plate.color,
    metalness: tone.plate.metalness,
    roughness: tone.plate.roughness,
    roughnessMap: perlageMap,
    bumpMap: perlageMap,
    bumpScale: tone.plate.bump,
  });
  const blued = plain(tone.screw);
  const ruby = new MeshPhysicalMaterial({
    color: 0xd41650,
    emissive: 0x3d0414,
    metalness: 0,
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const grained = new MeshStandardMaterial({
    color: tone.cap.color,
    metalness: 1,
    roughness: tone.cap.roughness,
    roughnessMap: grainMap,
    bumpMap: grainMap,
    bumpScale: tone.cap.bump,
  });
  const ink = new MeshStandardMaterial({ color: 0x1c1712, metalness: 0.2, roughness: 0.7 });

  // ---- the plate everything is mounted on ----
  const back = cast(new Mesh(new CircleGeometry(FACE, 96), plate), false);
  back.position.z = -0.2;
  group.add(back);

  // ---- the going train ----
  const wheel = (x, y, z, radius, teeth, material, options, depth = 0.03) => {
    const mesh = cast(new Mesh(extrude(wheelShape(teeth, radius, options), depth, 0.004), material));
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const barrel = wheel(-0.36, -0.3, -0.17, 0.33, 54, brass, { spokes: 0, depth: 0.07 }, 0.05);
  const centre = wheel(0, 0, -0.13, 0.43, 72, redGold, { spokes: 6, hub: 0.17, rim: 0.12, depth: 0.06 });
  const third = wheel(-0.33, 0.33, -0.1, 0.27, 48, brass, { spokes: 5, depth: 0.08 });
  const fourth = wheel(0.03, -0.44, -0.1, 0.23, 40, brass, { spokes: 5, depth: 0.09 });
  const escape = wheel(0.33, -0.3, -0.07, 0.125, 15, polished, { spokes: 4, hub: 0.24, rim: 0.2, depth: 0.3, pointed: true }, 0.02);

  // Sunray cap on the barrel, so a solid drum still catches light.
  const cap = cast(new Mesh(new CircleGeometry(0.24, 64), grained), false);
  cap.position.set(-0.36, -0.3, -0.11);
  group.add(cap);

  // ---- the balance and its spring ----
  const balance = new Group();
  balance.position.set(0.37, 0.16, -0.045);
  group.add(balance);
  const rimShape = new Shape();
  rimShape.absarc(0, 0, 0.235, 0, TAU, false);
  const rimHole = new Path();
  rimHole.absarc(0, 0, 0.2, 0, TAU, true);
  rimShape.holes.push(rimHole);
  balance.add(cast(new Mesh(extrude(rimShape, 0.03, 0.005), polished)));
  const arm = new Shape();
  arm.moveTo(-0.205, -0.02);
  arm.lineTo(0.205, -0.02);
  arm.lineTo(0.205, 0.02);
  arm.lineTo(-0.205, 0.02);
  balance.add(cast(new Mesh(extrude(arm, 0.022, 0.003), polished)));
  // Timing screws round the rim.
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * TAU + 0.2;
    const screw = cast(new Mesh(new CylinderGeometry(0.014, 0.014, 0.03, 12), brass));
    screw.rotation.z = angle - Math.PI / 2;
    screw.position.set(Math.cos(angle) * 0.245, Math.sin(angle) * 0.245, 0.015);
    balance.add(screw);
  }
  const springPoints = [];
  for (let i = 0; i <= 260; i += 1) {
    const t = i / 260;
    const angle = t * TAU * 5.5;
    const radius = 0.02 + t * 0.13;
    springPoints.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
  }
  const springGeometry = new BufferGeometry();
  springGeometry.setAttribute('position', new Float32BufferAttribute(springPoints, 3));
  const spring = new Line(springGeometry, new LineBasicMaterial({ color: tone.spring, transparent: true, opacity: 0.95 }));
  spring.position.set(0.37, 0.16, 0);
  group.add(spring);

  // The lever that lets the escape wheel through.
  const fork = cast(new Mesh(extrude(bridgeShape(0.2, 0.016), 0.014, 0.003), steel));
  fork.position.set(0.345, -0.085, -0.05);
  fork.rotation.z = Math.PI / 2;
  group.add(fork);

  // ---- bridges, jewels and screws ----
  const jewel = (x, y, z, size = 0.03) => {
    const setting = cast(new Mesh(new RingGeometry(size * 0.8, size * 1.45, 32), polished), false);
    setting.position.set(x, y, z);
    group.add(setting);
    const stone = new Mesh(new SphereGeometry(size, 24, 16, 0, TAU, 0, Math.PI / 2), ruby);
    stone.rotation.x = Math.PI / 2;
    stone.position.set(x, y, z - size * 0.45);
    group.add(stone);
  };
  const screw = (x, y, z, turn) => {
    const head = cast(new Mesh(new CylinderGeometry(0.03, 0.03, 0.014, 28), blued));
    head.rotation.x = Math.PI / 2;
    head.position.set(x, y, z);
    group.add(head);
    const slot = new Mesh(new CircleGeometry(0.004, 4), ink);
    slot.scale.set(7.2, 1, 1);
    slot.rotation.z = turn;
    slot.position.set(x, y, z + 0.0075);
    group.add(slot);
  };
  const bridge = (x, y, z, length, width, angle) => {
    const mesh = cast(new Mesh(extrude(bridgeShape(length, width), 0.028, 0.006), steel));
    mesh.position.set(x, y, z);
    mesh.rotation.z = angle;
    group.add(mesh);
    return mesh;
  };
  // Balance cock, from the edge of the plate in over the balance.
  bridge(0.49, 0.3, -0.005, 0.34, 0.068, 0.86);
  jewel(0.37, 0.16, 0.026, 0.032);
  screw(0.6, 0.43, 0.026, 0.5);
  // Train bridge over the third and centre wheels.
  bridge(-0.19, 0.19, -0.055, 0.5, 0.062, -0.82);
  jewel(-0.33, 0.33, -0.024, 0.026);
  screw(-0.03, 0.01, -0.024, 1.3);
  // Bridge for the fourth and escape wheels.
  bridge(0.18, -0.37, -0.04, 0.4, 0.052, 0.42);
  jewel(0.03, -0.44, -0.009, 0.024);
  jewel(0.33, -0.3, -0.009, 0.022);
  screw(0.185, -0.37, -0.009, 2.1);
  // Barrel bridge.
  bridge(-0.45, -0.2, -0.085, 0.36, 0.056, 2.25);
  screw(-0.57, -0.06, -0.054, 0.2);
  screw(-0.34, -0.33, -0.054, 2.7);

  // Where the balance sits, for a dial that opens a window over it.
  const heart = { x: 0.37, y: 0.16 };

  // Turns every wheel to where it stands `seconds` after twelve.
  const set = (seconds) => {
    const beats = Math.floor(seconds * BEAT);
    const ticked = beats / BEAT;
    const minuteTurn = (seconds / 3600) % 1;

    // The train: each wheel turns against the one that drives it.
    centre.rotation.z = -minuteTurn * TAU;
    third.rotation.z = minuteTurn * TAU * 8;
    fourth.rotation.z = -((ticked / 60) % 1) * TAU;
    barrel.rotation.z = (seconds / 3600 / 6) * TAU;
    escape.rotation.z = (beats % 30) * (TAU / 30);

    // The balance swings through its whole arc every third of a second and
    // the lever follows it across.
    const swing = Math.sin(seconds * TAU * (BEAT / 2));
    balance.rotation.z = swing * 3.9;
    spring.rotation.z = swing * 1.7;
    const breath = 1 + swing * 0.07;
    spring.scale.set(breath, breath, 1);
    fork.rotation.z = Math.PI / 2 + (beats % 2 ? 0.16 : -0.16);
  };

  return { group, set, heart };
}
