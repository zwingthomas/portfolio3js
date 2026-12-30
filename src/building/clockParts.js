// The kit the twenty-four clocks are built from: metals, cases turned on a
// lathe, and the glass. The movement is in clockMovement.js, the hands in
// clockHands.js, and the dial with what is applied to it in clockFace.js.
//
// Everything here is measured in the clock's own units, in which the brass
// skeleton clock (the one for five in the afternoon) has a dial opening of
// 0.975 and a case 1.15 across at its widest. A case with a narrower or a
// wider opening scales the dial, the hands and the movement to fit it.
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three';

import { FACE, OPENING, TAU } from './clockLayout.js';

export { FACE, OPENING, TAU };

// ---------- textures, drawn once on small canvases ----------

export function texture(size, paint, repeat = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const map = new CanvasTexture(canvas);
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.anisotropy = 8;
  return map;
}

// Circular graining: fine concentric scratches, as on a chapter ring.
export const graining = () =>
  texture(512, (ctx, size) => {
    ctx.fillStyle = '#9a9a9a';
    ctx.fillRect(0, 0, size, size);
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 520; i += 1) {
      const radius = random() * size * 0.72;
      const from = random() * TAU;
      ctx.strokeStyle = `rgba(${random() > 0.5 ? '255,255,255' : '0,0,0'},${0.05 + random() * 0.12})`;
      ctx.lineWidth = 0.6 + random() * 0.8;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, radius, from, from + 0.4 + random() * 1.6);
      ctx.stroke();
    }
  });

// ---------- geometry ----------

export const extrude = (shape, depth, bevel = 0.006) =>
  new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 20,
  });

// Everything on the clock takes the lamp's shadow; most of it throws one.
export const cast = (mesh, casts = true) => {
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  return mesh;
};

// ---------- metals ----------

// Colour and polish for each metal a case, a hand or a marker can be made of.
// `brass` is the brass of the skeleton clock's case, to the digit.
const METAL = {
  brass: { color: 0xd3a85a, roughness: 0.13 },
  yellowGold: { color: 0xecbf62, roughness: 0.1 },
  roseGold: { color: 0xe6a585, roughness: 0.11 },
  steel: { color: 0xc9ced6, roughness: 0.11 },
  blasted: { color: 0xa3a8af, roughness: 0.56 },
  nickel: { color: 0xd2ccbd, roughness: 0.19 },
  bronze: { color: 0xa06a38, roughness: 0.36 },
  black: { color: 0x26282c, roughness: 0.27 },
};

export const metalTone = (name) => METAL[name] || METAL.steel;

export function metal(name, extra) {
  const tone = metalTone(name);
  return new MeshStandardMaterial({ color: tone.color, metalness: 1, roughness: tone.roughness, ...extra });
}

// Polished metal mirrors the room, and most of this room is dark oak, so a
// polished hand can go black. `lift` gives it a little of its own colour back
// (as a share of that colour), so that gold still reads as gold and steel as
// steel from every angle.
export function lifted(name, lift = 0.1, extra) {
  const tone = metalTone(name);
  return new MeshStandardMaterial({
    color: tone.color,
    emissive: new Color(tone.color).multiplyScalar(lift),
    metalness: 1,
    roughness: tone.roughness,
    ...extra,
  });
}

// Metal with a grain to it: fine lines the light smears across, which is
// what makes a brushed surface show a bright bow. `turn` is the angle of the
// smear from the direction that runs round the piece.
export function brushed(name, { roughness = 0.34, strength = 0.85, turn = 0, ...extra } = {}) {
  const tone = metalTone(name);
  return new MeshPhysicalMaterial({
    color: tone.color,
    metalness: 1,
    roughness,
    anisotropy: strength,
    anisotropyRotation: turn,
    ...extra,
  });
}

// Heat-blued steel: the vivid cornflower of a tempered screw.
export const bluedSteel = () =>
  new MeshStandardMaterial({ color: 0x2452e6, emissive: 0x06143f, metalness: 1, roughness: 0.2 });

// Printing ink, for the smallest marks.
export const printInk = () => new MeshStandardMaterial({ color: 0x1c1712, metalness: 0.2, roughness: 0.7 });

// ---------- cases ----------

const points = (pairs) => pairs.map(([x, y]) => new Vector2(x, y));

// A profile spun round the clock's axis, facing the room.
function turned(profile, segments) {
  const geometry = new LatheGeometry(points(profile), segments);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

// Push the vertices of an outer slope out and in round the ring: a coin edge
// when the ridges are fine, a grip when they are coarse.
function knurl(geometry, { from, above, ridges, depth }) {
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const radius = Math.hypot(x, y);
    if (radius > from && position.getZ(i) > above) {
      const ridge = 1 + Math.cos(Math.atan2(y, x) * ridges) * depth;
      position.setXY(i, x * ridge, y * ridge);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A quarter of an ellipse and its mirror: the arc of a rounded bezel, from
// its inner foot over the crown to its outer foot.
function arc(inner, outer, foot, height, steps = 18) {
  const centre = (inner + outer) / 2;
  const half = (outer - inner) / 2;
  const out = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = Math.PI * (1 - i / steps);
    out.push([centre + Math.cos(t) * half, foot + Math.sin(t) * height]);
  }
  return out;
}

// Flutes: grooves cut down a cone, side by side all the way round. Each one
// is a small curved mirror, so each catches every light in the room somewhere
// across its width, and the ring glitters as the clock turns. Ridge and
// valley are straight lines that would meet on the axis.
function flutes({ inner, outer, count, depth }) {
  const [r1, z1] = inner;
  const [r2, z2] = outer;
  const around = count * 12;
  const positions = [];
  const index = [];
  for (let i = 0; i < around; i += 1) {
    const angle = (i / around) * TAU;
    // 0 on a ridge, 1 in a valley.
    const dip = (1 - Math.cos(angle * count)) / 2;
    positions.push(Math.cos(angle) * r1, Math.sin(angle) * r1, z1 - ((depth * r1) / r2) * dip);
    positions.push(Math.cos(angle) * r2, Math.sin(angle) * r2, z2 - depth * dip);
  }
  for (let i = 0; i < around; i += 1) {
    const a = i * 2;
    const b = ((i + 1) % around) * 2;
    index.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Builds a case. Returns the group, the radius of its dial opening, and
// where its glass sits. `seat` is a ring the case leaves bare for artwork
// (a diver's bezel insert), given as its inner and outer edge.
export function buildCase({ profile = 'stepped', metal: tone = 'brass', coin = false, slim = false, pendant = false } = {}) {
  const group = new Group();
  const add = (geometry, material) => {
    const mesh = cast(new Mesh(geometry, material));
    group.add(mesh);
    return mesh;
  };
  const polish = () => metal(tone, { side: DoubleSide });
  const back = -0.2;

  if (profile === 'fluted') {
    const open = 0.93;
    const material = polish();
    add(
      turned(
        [
          [open, 0.03],
          [open + 0.004, 0.108],
          [0.948, 0.136],
          [0.966, 0.142],
        ],
        288,
      ),
      material,
    );
    add(flutes({ inner: [0.966, 0.142], outer: [1.126, 0.05], count: 60, depth: 0.026 }), material);
    add(
      turned(
        [
          [1.126, 0.05],
          [1.15, 0.016],
          [1.15, back],
          [open, back],
        ],
        288,
      ),
      material,
    );
    return { group, open, glass: { radius: open + 0.008, z: 0.136 } };
  }

  if (profile === 'dome') {
    const open = 0.962;
    const geometry = turned(
      [...arc(open, 1.15, 0.03, 0.128), [1.15, back], [open, back]],
      288,
    );
    geometry.computeVertexNormals();
    add(geometry, polish());
    return { group, open, glass: { radius: open + 0.012, z: 0.125 } };
  }

  if (profile === 'thin') {
    const open = slim ? 1.094 : 1.07;
    const geometry = turned(
      [...arc(open, 1.15, 0.03, slim ? 0.07 : 0.088, 14), [1.15, back], [open, back]],
      288,
    );
    geometry.computeVertexNormals();
    add(geometry, polish());
    return { group, open, glass: { radius: open + 0.006, z: slim ? 0.092 : 0.108 } };
  }

  if (profile === 'flat') {
    // A tool-watch bezel: a broad sloping top, brushed outward from the
    // centre, between two polished chamfers. The slope faces the lamp, whose
    // light the brushing draws out into an arc.
    const open = 0.945;
    const bright = polish();
    add(
      turned(
        [
          [open, 0.03],
          [open + 0.004, 0.1],
          [0.972, 0.124],
        ],
        288,
      ),
      bright,
    );
    add(
      turned(
        [
          [0.972, 0.124],
          [1.106, 0.082],
        ],
        288,
      ),
      brushed(tone, { roughness: tone === 'blasted' ? 0.6 : 0.38, strength: tone === 'blasted' ? 0 : 0.92, side: DoubleSide }),
    );
    add(
      turned(
        [
          [1.106, 0.082],
          [1.15, 0.04],
          [1.15, back],
          [open, back],
        ],
        288,
      ),
      bright,
    );
    return { group, open, glass: { radius: open + 0.008, z: 0.118 } };
  }

  if (profile === 'diver') {
    // A wide ring with a seat for its insert and a grip cut into the edge.
    const open = 0.835;
    const material = polish();
    add(
      turned(
        [
          [open, 0.03],
          [open + 0.004, 0.104],
          [0.85, 0.124],
          [0.862, 0.127],
        ],
        288,
      ),
      material,
    );
    add(
      knurl(
        turned(
          [
            [1.058, 0.116],
            [1.066, 0.13],
            [1.098, 0.13],
            [1.15, 0.074],
            [1.15, back],
            [open, back],
          ],
          720,
        ),
        { from: 1.085, above: -0.05, ridges: 60, depth: 0.0105 },
      ),
      material,
    );
    return { group, open, glass: { radius: open + 0.01, z: 0.122 }, seat: { inner: 0.862, outer: 1.058, z: [0.127, 0.116] } };
  }

  // The stepped case of the brass skeleton clock, with or without its coin
  // edge. With it, this is that clock's case to the digit.
  const geometry = turned(
    [
      [0.975, 0.03],
      [0.985, 0.11],
      [1.03, 0.16],
      [1.085, 0.15],
      [1.13, 0.09],
      [1.15, 0.0],
      [1.15, back],
      [0.975, back],
    ],
    576,
  );
  if (coin) knurl(geometry, { from: 1.1, above: -0.05, ridges: 96, depth: 0.0042 });
  else geometry.computeVertexNormals();
  const material = polish();
  add(geometry, material);
  if (pendant) hang(group, material);
  return { group, open: OPENING, glass: { radius: FACE, z: 0.16 } };
}

// What makes a round case a pocket watch: a neck at twelve, a fluted crown on
// it, and a bow over the crown to hang it by, on a peg in the wall.
function hang(group, material) {
  const add = (geometry, x, y, z, turn) => {
    const mesh = cast(new Mesh(geometry, material));
    mesh.position.set(x, y, z);
    if (turn) mesh.rotation.z = turn;
    group.add(mesh);
    return mesh;
  };
  const depth = -0.05;
  // The neck, turned about the upright axis.
  const neck = new LatheGeometry(
    points([
      [0.115, 1.1],
      [0.092, 1.16],
      [0.078, 1.2],
      [0.078, 1.225],
    ]),
    48,
  );
  add(neck, 0, 0, depth);
  // The crown, fluted round its barrel.
  const crown = new LatheGeometry(
    points([
      [0.07, 1.222],
      [0.118, 1.235],
      [0.128, 1.262],
      [0.128, 1.33],
      [0.112, 1.356],
      [0.05, 1.366],
      [0.0, 1.368],
    ]),
    144,
  );
  const position = crown.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const height = position.getY(i);
    if (height > 1.25 && height < 1.345) {
      const ridge = 1 + Math.cos(Math.atan2(z, x) * 24) * 0.035;
      position.setXYZ(i, x * ridge, height, z * ridge);
    }
  }
  crown.computeVertexNormals();
  add(crown, 0, 0, depth);
  // The bow: most of a ring, open at the bottom, pinned to the neck.
  const gap = 0.6;
  const bow = new TorusGeometry(0.205, 0.021, 16, 72, TAU - gap * 2);
  add(bow, 0, 1.345, depth, -Math.PI / 2 + gap);
  const pin = new CylinderGeometry(0.024, 0.024, 0.25, 20);
  add(pin, 0, 1.345 - Math.cos(gap) * 0.205, depth, Math.PI / 2);
  // The peg it hangs from.
  const peg = new CylinderGeometry(0.026, 0.026, 0.3, 20);
  peg.rotateX(Math.PI / 2);
  const knob = new SphereGeometry(0.042, 24, 16);
  const brass = metal('brass', { roughness: 0.3 });
  [
    [peg, -0.11],
    [knob, 0.05],
  ].forEach(([geometry, z]) => {
    const mesh = cast(new Mesh(geometry, brass));
    mesh.position.set(0, 1.345 + 0.205 - 0.047, depth + z);
    group.add(mesh);
  });
}

// ---------- the glass: nothing but what it reflects ----------

export function buildGlass({ radius = FACE, z = 0.16, strength = 1 } = {}) {
  const glass = new Mesh(
    new CircleGeometry(FACE, 96),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      uniforms: { uTilt: { value: new Vector2(0, 0) }, uStrength: { value: strength } },
      vertexShader: /* glsl */ `
        varying vec2 vPlace;
        void main() {
          vPlace = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vPlace;
        uniform vec2 uTilt;
        uniform float uStrength;
        void main() {
          float radius = length(vPlace);
          // A window's worth of light, bent across a slightly domed glass: two
          // soft bars that slide as the clock tilts.
          vec2 place = vPlace + uTilt * 0.9;
          float across = place.x * 0.74 + place.y * 0.67;
          float along = -place.x * 0.67 + place.y * 0.74;
          float bar = smoothstep(0.22, 0.0, abs(across - 0.36)) * 0.6
                    + smoothstep(0.06, 0.0, abs(across - 0.68)) * 0.5;
          bar *= smoothstep(1.02, 0.15, abs(along)) * smoothstep(1.0, 0.7, radius);
          // A dome gathers light along its upper edge.
          float crescent = smoothstep(0.8, 0.975, radius) * smoothstep(-0.2, 0.9, (-vPlace.x + vPlace.y) * 0.7 + uTilt.y);
          vec3 light = vec3(1.0, 0.96, 0.88) * (bar * 0.3 + crescent * 0.34);
          gl_FragColor = vec4(light * uStrength, 1.0);
        }
      `,
    }),
  );
  glass.scale.setScalar(radius / FACE);
  glass.position.z = z;
  return glass;
}

// ---------- throwing a clock away ----------

// Frees every geometry, material and texture under `object`. The stage does
// this for whatever is still in the scene when it closes; a clock that is
// swapped out on the hour has to be cleared by hand.
export function scrap(object) {
  object.traverse((node) => {
    if (node.geometry) node.geometry.dispose();
    const materials = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value && value.isTexture) value.dispose();
      });
      Object.values(material.uniforms || {}).forEach((uniform) => {
        if (uniform && uniform.value && uniform.value.isTexture) uniform.value.dispose();
      });
      material.dispose();
    });
  });
}
