// The figure beside the title: a harness that makes harnesses.
//
// A plate seen from above. At its middle, DSTBH: a ring of the ten parts every
// site harness is cut from, and over it a ring of its roles and a ring of its
// kinds of cycle. Every cycle reads the harness, so that ring is laced to the
// parts with straight threads. Around it, on three orbits, a smaller copy of
// the ten-part ring for each site.
//
// A new site buds from the hub every few seconds: a copy of the hub's ring
// peels off, shrinks as it travels out along a spoke, and settles on its
// orbit. The oldest fades to make room for the next.
//
// Further out are fainter rings: harnesses that are not made yet. Nothing
// counts them. When the visitor adds a site (`params.added` goes up by one), a
// copy of the hub's ring is thrown out over the orbits and one of them becomes
// a harness.
//
// Orange dots are changes. Each is asked for at its site, flies to the hub,
// goes once round the ring of cycles while it is built, comes back along the
// spoke and stops at the open circle until a person approves it. Approvals are
// given one at a time, so a line forms there. The kinds of cycle that every
// change runs are drawn with a centre, and take its colour as it goes past.
//
// It is an illustration of the design, not live data. Everything drawn is
// a pure function of the clock, so any moment can be drawn on its own, which
// is what a visitor who has asked for less motion is given.
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  Mesh,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { TAU, clamp, lerp, smooth } from '../../shared/stage/kit.js';

// ---------- the model, in its own units ----------

const SLOTS = 12; // sites on show at once, thirty degrees apart
const CADENCE = 8; // seconds from one site budding to the next
const LIFE = SLOTS * CADENCE; // how long a site stays before its place is reused
const SHELLS = [2.7, 3.42, 4.14]; // the three orbits
const SITE = 0.36; // radius of a site's ring
const PARTS = 0.54; // radius of the hub's ring of parts
const ROLES = 0.85; // the ring of roles, and how far it floats over the plate
const ROLES_UP = 0.21;
const RIM = 1.16; // the ring of the kinds of cycle, the rim of the hub
const RIM_UP = 0.42;
const SPOKE_FROM = 1.37; // a spoke starts just outside the hub
const NODE_BACK = 0.3; // the approval circle sits this far short of the site's ring
const QUEUE_STEP = 0.118; // room for one waiting change
const FIELD = [5.05, 5.8, 6.55]; // further out, three bands of harnesses not made yet
const FIELD_COUNT = [18, 22, 26];
const FIELD_STRIDE = [7, 9, 11]; // the order one band is filled in, so neighbours are not made in a row
const FIELD_RING = [0.2, 0.18, 0.16]; // the radius of a ring in each band
const FIELD_ALPHA = [0.62, 0.44, 0.28];
const FIELD_SEGMENTS = 14;
const SHOWN = 5.45; // what a wide stage shows in full: the plate and the nearest band
const CORE = 3.86; // what a narrow stage must show in full: the hub and two orbits
const HUB_DOT = 3.6; // CSS pixels across
const SITE_DOT = 2.5;
const CYCLE_DOT = 3;
const MARK = 6.4; // a kind of cycle every change runs: a circle with a centre
const MARK_CENTRE = 2.2;

// ---------- the clock ----------

const BUDS = 3.4; // seconds for a copy of the hub's ring to travel out to its place
const SETTLES = 1.8; // and for its route back to the hub to be drawn
const FADES = 3.2;
const FIRST_REQUEST = BUDS + SETTLES + 0.8;
const LINGER = 0.3; // a change appears on its site before it leaves
const LAP = 2.2; // once round the ring of cycles
const RAMP = 0.4; // down from the rim to the spoke
const OUT_SPEED = 1; // units a second along the spoke
const DRAIN = 0.9; // seconds between two approvals at one site
const RELEASE = 0.55; // from the approval circle to the site
const LANDS = 0.6;
const FINAL_VISIT = LIFE - FADES - 5; // nothing is left waiting when a site fades
const LAST_REQUEST = FINAL_VISIT - 8.5;

const THROW = 1.7; // seconds for a new harness to fly from the hub to its place
const SETTLE = 0.55; // and to become one there

const TURN = 0.04; // the plate, radians a second
const HUB_TURN = 0.1; // the hub's ring of parts

// A number from 0 to 1 that depends only on what it is given.
function hash(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177) + 0x9e3779b9) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const ease = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

// ---------- shaders ----------

// Dots: discs or open circles, sized in CSS pixels, that appear in a set order
// as `uGrow` rises past their `aAt` and thin out with distance. Nothing is cut
// off by the edge of the stage: it fades out before it gets there.
const DOT_VERTEX = /* glsl */ `
  uniform float uScale;
  uniform float uRef;
  uniform float uNear;
  uniform float uFar;
  uniform float uFloor;
  uniform float uGrow;
  uniform float uFlash;
  uniform float uSwell;
  uniform float uOpacity;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aShape;
  attribute float aTint;
  attribute float aAt;
  attribute float aFlash;
  varying float vAlpha;
  varying float vPx;
  varying float vShape;
  varying float vTint;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float shown = smoothstep(aAt, aAt + 0.06, uGrow);
    float pop = shown * (1.0 + 0.5 * sin(shown * 3.14159265));
    float flash = uFlash * aFlash;
    float px = aSize * uScale * (uRef / dist) * pop * (1.0 + 0.35 * flash) * mix(1.0, uSwell, aFlash);
    float depth = mix(uFloor, 1.0, 1.0 - smoothstep(uNear, uFar, dist));
    vec2 onStage = abs(gl_Position.xy / gl_Position.w);
    float inside = 1.0 - smoothstep(0.86, 1.0, max(onStage.x, onStage.y));
    vAlpha = aAlpha * shown * depth * uOpacity * min(1.0, px * px * 0.5) * inside;
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vShape = aShape;
    vTint = clamp(aTint + flash, 0.0, 1.0);
  }
`;

const DOT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uStroke;
  varying float vAlpha;
  varying float vPx;
  varying float vShape;
  varying float vTint;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float soft = 2.0 / vPx;
    float disc = 1.0 - smoothstep(1.0 - soft, 1.0, r);
    float inner = 1.0 - 2.0 * uStroke / vPx;
    float ring = disc * smoothstep(inner - soft, inner, r);
    float alpha = mix(disc, ring, vShape) * vAlpha;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uColor, uColor2, vTint), alpha);
    #include <colorspace_fragment>
  }
`;

// Lines of a set width in pixels, whatever the screen's density. Each segment
// is a strip of two triangles, widened across its own direction on screen.
const LINE_VERTEX = /* glsl */ `
  uniform vec2 uResolution;
  uniform float uWidth;
  uniform float uNear;
  uniform float uFar;
  uniform float uFloor;
  attribute vec3 aOther;
  attribute vec2 aSide;
  attribute float aT;
  attribute float aAlpha;
  attribute float aFlash;
  varying float vEdge;
  varying float vT;
  varying float vAlpha;
  varying float vFlash;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 here = projectionMatrix * mv;
    vec4 there = projectionMatrix * (modelViewMatrix * vec4(aOther, 1.0));
    vec2 onStage = abs(here.xy / here.w);
    float inside = 1.0 - smoothstep(0.86, 1.0, max(onStage.x, onStage.y));
    vec2 along = (there.xy / there.w - here.xy / here.w) * uResolution;
    float span = length(along);
    along = span > 0.0001 ? along / span : vec2(1.0, 0.0);
    float reach = uWidth + 1.5;
    vec2 across = vec2(-along.y, along.x) * aSide.x * aSide.y * reach;
    here.xy += across / uResolution * here.w;
    gl_Position = here;
    vEdge = aSide.x * reach * 0.5;
    vT = aT;
    vAlpha = aAlpha * mix(uFloor, 1.0, 1.0 - smoothstep(uNear, uFar, -mv.z)) * inside;
    vFlash = aFlash;
  }
`;

const LINE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uWidth;
  uniform float uOpacity;
  uniform float uGrow;
  uniform float uFlash;
  varying float vEdge;
  varying float vT;
  varying float vAlpha;
  varying float vFlash;
  void main() {
    float cover = 1.0 - smoothstep(uWidth * 0.5 - 0.5, uWidth * 0.5 + 0.5, abs(vEdge));
    float shown = 1.0 - smoothstep(uGrow - 0.02, uGrow, vT);
    float flash = clamp(uFlash * vFlash, 0.0, 1.0);
    float alpha = uOpacity * vAlpha * cover * shown * (1.0 + 0.6 * flash);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(mix(uColor, uColor2, flash), min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// A pool of colour under the plate, strongest under the hub.
const WASH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WASH_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float pool = 1.0 - smoothstep(0.0, 1.0, r);
    float core = exp(-r * r * 20.0);
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float alpha = uOpacity * (0.5 * pool * pool + core) + grain / 255.0;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
    #include <colorspace_fragment>
  }
`;

// A flat tint, for the inside of a ring.
const FILL_VERTEX = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FILL_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uOpacity;
  uniform float uFlash;
  void main() {
    gl_FragColor = vec4(mix(uColor, uColor2, uFlash), uOpacity * (1.0 + uFlash));
    #include <colorspace_fragment>
  }
`;

// ---------- geometry ----------

const DOT_ATTRIBUTES = ['aSize', 'aAlpha', 'aShape', 'aTint', 'aAt', 'aFlash'];

function dotBuilder() {
  const data = { position: [], aSize: [], aAlpha: [], aShape: [], aTint: [], aAt: [], aFlash: [] };
  return {
    // `at` of -1 means always on show.
    dot(x, y, z, { size = 2, alpha = 1, shape = 0, tint = 0, at = -1, flash = 0 } = {}) {
      data.position.push(x, y, z);
      data.aSize.push(size);
      data.aAlpha.push(alpha);
      data.aShape.push(shape);
      data.aTint.push(tint);
      data.aAt.push(at);
      data.aFlash.push(flash);
    },
    build() {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(data.position), 3));
      DOT_ATTRIBUTES.forEach((name) => {
        geometry.setAttribute(name, new BufferAttribute(new Float32Array(data[name]), 1));
      });
      return geometry;
    },
  };
}

// A point on a ring that lies flat on the plate, `angle` round from the front.
const onRing = (radius, angle, y = 0) => [Math.sin(angle) * radius, y, Math.cos(angle) * radius];

function lineBuilder() {
  const data = { position: [], aOther: [], aSide: [], aT: [], aAlpha: [], aFlash: [] };
  const index = [];
  let segments = 0;
  const api = {
    // `at` of -1 means always on show; otherwise the segment is drawn on as
    // `uGrow` moves from `at` to `to`.
    segment(a, b, { at = -1, to = at, alpha = 1, flash = 0 } = {}) {
      const base = segments * 4;
      data.position.push(a[0], a[1], a[2], a[0], a[1], a[2], b[0], b[1], b[2], b[0], b[1], b[2]);
      data.aOther.push(b[0], b[1], b[2], b[0], b[1], b[2], a[0], a[1], a[2], a[0], a[1], a[2]);
      data.aSide.push(1, 1, -1, 1, 1, -1, -1, -1);
      data.aT.push(at, at, to, to);
      data.aAlpha.push(alpha, alpha, alpha, alpha);
      data.aFlash.push(flash, flash, flash, flash);
      index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      segments += 1;
    },
    circle(radius, count, options = {}) {
      for (let i = 0; i < count; i += 1) {
        api.segment(onRing(radius, (i / count) * TAU), onRing(radius, ((i + 1) / count) * TAU), options);
      }
    },
    // The star polygon {points/step}: every point joined to the one `step` on.
    star(radius, points, step, options = {}) {
      for (let i = 0; i < points; i += 1) {
        api.segment(onRing(radius, (i / points) * TAU), onRing(radius, ((i + step) / points) * TAU), options);
      }
    },
    build() {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(data.position), 3));
      geometry.setAttribute('aOther', new BufferAttribute(new Float32Array(data.aOther), 3));
      geometry.setAttribute('aSide', new BufferAttribute(new Float32Array(data.aSide), 2));
      ['aT', 'aAlpha', 'aFlash'].forEach((name) => {
        geometry.setAttribute(name, new BufferAttribute(new Float32Array(data[name]), 1));
      });
      geometry.setIndex(index);
      return geometry;
    },
  };
  return api;
}

// Moves both ends of one segment of a line that changes every frame.
function setEnds(geometry, segment, a, b) {
  const here = geometry.attributes.position.array;
  const there = geometry.attributes.aOther.array;
  const n = segment * 12;
  for (let v = 0; v < 2; v += 1) {
    const at = n + v * 3;
    here[at] = a.x;
    here[at + 1] = a.y;
    here[at + 2] = a.z;
    there[at] = b.x;
    there[at + 1] = b.y;
    there[at + 2] = b.z;
    here[at + 6] = b.x;
    here[at + 7] = b.y;
    here[at + 8] = b.z;
    there[at + 6] = a.x;
    there[at + 7] = a.y;
    there[at + 8] = a.z;
  }
}

export default function figure(stage) {
  const { scene, camera, pointer, color, params } = stage;
  const parts = (params && params.parts) || 10;
  const roles = (params && params.roles) || 11;
  const cycles = (params && params.cycles) || 13;
  const always = Math.min(cycles, (params && params.always) || 3);
  const step = parts > 6 ? 3 : 2;

  const violet = color('--ds-accent', '#5436d6');
  const edge = color('--ds-edge', '#8a80bd');
  const spark = color('--ds-spark', '#e8561f');
  // The hub is drawn a shade deeper than its copies.
  const deep = color('--ds-hub', '#3c2990');

  // Every material is kept, so the camera's distance and the screen's density
  // can be handed to all of them at once.
  const resolution = new Vector2(1, 1);
  const dotMaterials = [];
  const lineMaterials = [];
  const dotsOf = (base, { tint = spark, stroke = 0.95, floor = 0.4 } = {}) => {
    const material = new ShaderMaterial({
      uniforms: {
        uColor: { value: base },
        uColor2: { value: tint },
        uStroke: { value: stroke },
        uScale: { value: 1 },
        uRef: { value: 20 },
        uNear: { value: 19 },
        uFar: { value: 25 },
        uFloor: { value: floor },
        uGrow: { value: 9 },
        uFlash: { value: 0 },
        uSwell: { value: 1 },
        uOpacity: { value: 1 },
      },
      vertexShader: DOT_VERTEX,
      fragmentShader: DOT_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    material.userData.stroke = stroke;
    dotMaterials.push(material);
    return material;
  };
  // A line or a fill that is told to flash goes toward the hub's deeper
  // violet, never toward the warm colour: that one belongs to the changes.
  const linesOf = (base, { tint = deep, width = 0.9, opacity = 1, floor = 0.4 } = {}) => {
    const material = new ShaderMaterial({
      uniforms: {
        uColor: { value: base },
        uColor2: { value: tint },
        uResolution: { value: resolution },
        uWidth: { value: width },
        uOpacity: { value: opacity },
        uGrow: { value: 9 },
        uFlash: { value: 0 },
        uNear: { value: 19 },
        uFar: { value: 25 },
        uFloor: { value: floor },
      },
      vertexShader: LINE_VERTEX,
      fragmentShader: LINE_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
    });
    material.userData.width = width;
    lineMaterials.push(material);
    return material;
  };
  const fillOf = (base, opacity) => {
    const material = new ShaderMaterial({
      uniforms: {
        uColor: { value: base },
        uColor2: { value: deep },
        uOpacity: { value: opacity },
        uFlash: { value: 0 },
      },
      vertexShader: FILL_VERTEX,
      fragmentShader: FILL_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
    });
    material.userData.opacity = opacity;
    return material;
  };
  const place = (parent, object, order = 0) => {
    object.frustumCulled = false;
    object.renderOrder = order;
    parent.add(object);
    return object;
  };

  const rig = new Group();
  const spin = new Group();
  rig.add(spin);
  scene.add(rig);

  // ---------- the plate: a pool of colour and three dotted orbits ----------

  const wash = place(
    spin,
    new Mesh(
      new CircleGeometry(SHOWN * 1.06, 96),
      new ShaderMaterial({
        uniforms: { uColor: { value: violet }, uOpacity: { value: 0.085 } },
        vertexShader: WASH_VERTEX,
        fragmentShader: WASH_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
    -5,
  );
  wash.rotation.x = -Math.PI / 2;

  {
    const d = dotBuilder();
    SHELLS.forEach((radius) => {
      const count = Math.round((TAU * radius) / 0.1);
      for (let i = 0; i < count; i += 1) {
        const [x, y, z] = onRing(radius, (i / count) * TAU);
        d.dot(x, y, z, { size: 1.15, alpha: 0.7 });
      }
    });
    place(spin, new Points(d.build(), dotsOf(edge, { floor: 0.36 })), 0);
  }

  // ---------- further out: harnesses that are not made yet ----------

  // Each is the ten-part ring again, small and faint, in the muted colour. Its
  // `level` says how far it has come to being a harness: 0 not made, 1 made,
  // when it is drawn like a site. Both layers rewrite a ring's vertices only
  // when its level changes.
  const field = [];
  const fieldOrder = [];
  const fieldGeometry = (() => {
    const d = dotBuilder();
    FIELD.forEach((radius, band) => {
      const count = FIELD_COUNT[band];
      for (let i = 0; i < count; i += 1) {
        // Each band is turned a little against the last, and every ring sits a
        // little off its place, so the field never lines up into rows that
        // could be counted.
        const [x, , z] = onRing(
          radius + (hash(band, i, 3) - 0.5) * 0.34,
          ((i + 0.5 + band * 0.37 + (hash(band, i, 4) - 0.5) * 0.5) / count) * TAU,
        );
        const ring = FIELD_RING[band];
        const turned = hash(band, i, 9) * TAU;
        for (let j = 0; j < parts; j += 1) {
          const angle = turned + (j / parts) * TAU;
          d.dot(x + Math.sin(angle) * ring, 0, z + Math.cos(angle) * ring, { size: 1.25, alpha: FIELD_ALPHA[band] });
        }
        fieldOrder.push(field.length - i + ((i * FIELD_STRIDE[band]) % count));
        field.push({ x, z, ring, alpha: FIELD_ALPHA[band], level: 0 });
      }
    });
    const geometry = d.build();
    ['aSize', 'aAlpha', 'aTint'].forEach((name) => geometry.attributes[name].setUsage(DynamicDrawUsage));
    return geometry;
  })();
  const fieldLineGeometry = (() => {
    const l = lineBuilder();
    field.forEach(({ x, z, ring, alpha }) => {
      for (let j = 0; j < FIELD_SEGMENTS; j += 1) {
        const a = (j / FIELD_SEGMENTS) * TAU;
        const b = ((j + 1) / FIELD_SEGMENTS) * TAU;
        l.segment(
          [x + Math.sin(a) * ring, 0, z + Math.cos(a) * ring],
          [x + Math.sin(b) * ring, 0, z + Math.cos(b) * ring],
          { alpha: alpha * 0.5 },
        );
      }
    });
    const geometry = l.build();
    ['aAlpha', 'aFlash'].forEach((name) => geometry.attributes[name].setUsage(DynamicDrawUsage));
    return geometry;
  })();
  place(spin, new Points(fieldGeometry, dotsOf(edge, { tint: violet, floor: 0.34 })), 1);
  {
    const material = linesOf(edge, { tint: violet, width: 0.7, floor: 0.34 });
    material.uniforms.uFlash.value = 1;
    place(spin, new Mesh(fieldLineGeometry, material), 0);
  }

  let fieldChanged = false;
  const drawField = (index) => {
    const { alpha, level } = field[index];
    const dots = fieldGeometry.attributes;
    for (let at = index * parts; at < (index + 1) * parts; at += 1) {
      dots.aSize.array[at] = lerp(1.25, 2.3, level);
      dots.aAlpha.array[at] = lerp(alpha, 1, level);
      dots.aTint.array[at] = level;
    }
    const lines = fieldLineGeometry.attributes;
    const each = FIELD_SEGMENTS * 4;
    for (let at = index * each; at < (index + 1) * each; at += 1) {
      lines.aAlpha.array[at] = lerp(alpha * 0.5, 0.82, level);
      lines.aFlash.array[at] = level;
    }
    fieldChanged = true;
  };

  // A harness on its way out to the field: the hub's ring once more, thrown
  // over the orbits. A few can be in the air at once.
  const couriers = [];
  {
    const d = dotBuilder();
    for (let i = 0; i < parts; i += 1) {
      const [x, y, z] = onRing(1, (i / parts) * TAU);
      d.dot(x, y, z, { size: 2.7 });
    }
    const dots = d.build();
    const l = lineBuilder();
    l.circle(1, 40);
    l.star(1, parts, step, { alpha: 0.4 });
    const lines = l.build();
    for (let i = 0; i < 4; i += 1) {
      const group = new Group();
      const dotsMaterial = dotsOf(deep, { tint: violet, floor: 1 });
      const linesMaterial = linesOf(deep, { tint: violet, width: 0.95, floor: 1 });
      place(group, new Points(dots, dotsMaterial), 7);
      place(group, new Mesh(lines, linesMaterial), 7);
      group.visible = false;
      spin.add(group);
      couriers.push({ group, dotsMaterial, linesMaterial, target: -1, start: 0 });
    }
  }

  // Makes the next ring of the field into a harness: at once, or by throwing
  // it there from the hub.
  let made = 0;
  let now = 0;
  const make = (atOnce) => {
    const index = fieldOrder[made % fieldOrder.length];
    made += 1;
    const courier = atOnce ? null : couriers.find((entry) => entry.target < 0);
    if (courier) {
      courier.target = index;
      courier.start = now;
    } else {
      field[index].level = 1;
      drawField(index);
    }
  };
  const wanted = (from) => Math.max(0, Math.floor((from && from.added) || 0));
  while (made < wanted(params)) make(true);

  // ---------- the hub ----------

  const hubDots = dotsOf(deep, { floor: 1 });
  const hubLines = linesOf(deep, { width: 1.05, opacity: 0.92, floor: 1 });
  const hubFine = linesOf(violet, { width: 0.6, opacity: 0.46, floor: 1 });

  const hubParts = new Group();
  spin.add(hubParts);
  {
    const d = dotBuilder();
    for (let i = 0; i < parts; i += 1) {
      const [x, y, z] = onRing(PARTS, (i / parts) * TAU);
      d.dot(x, y, z, { size: HUB_DOT, flash: 1 });
    }
    d.dot(0, 0, 0, { size: 4.4 });
    place(hubParts, new Points(d.build(), hubDots), 4);
    const ring = lineBuilder();
    ring.circle(PARTS, 64);
    place(hubParts, new Mesh(ring.build(), hubLines), 3);
    const star = lineBuilder();
    star.star(PARTS, parts, step);
    place(hubParts, new Mesh(star.build(), hubFine), 3);
    const disc = place(hubParts, new Mesh(new CircleGeometry(PARTS, 48), fillOf(violet, 0.1)), 1);
    disc.rotation.x = -Math.PI / 2;
  }

  const hubRoles = new Group();
  hubRoles.position.y = ROLES_UP;
  spin.add(hubRoles);
  {
    const d = dotBuilder();
    for (let i = 0; i < roles; i += 1) {
      const [x, y, z] = onRing(ROLES, (i / roles) * TAU);
      d.dot(x, y, z, { size: 2.5 });
    }
    place(hubRoles, new Points(d.build(), hubDots), 4);
    const ring = lineBuilder();
    ring.circle(ROLES, 72, { alpha: 0.7 });
    place(hubRoles, new Mesh(ring.build(), linesOf(violet, { width: 0.7, opacity: 0.92, floor: 1 })), 3);
  }

  // The kinds of cycle: a dot each. The few that every change runs, spread
  // round the ring, are a circle with a centre instead. Those take a change's
  // colour as it goes past, so they are rewritten every frame; they come last
  // in the geometry, a circle and then its centre.
  const marked = Array.from({ length: always }, (_, k) => Math.round((k * cycles) / always) % cycles);
  const hubCycles = new Group();
  hubCycles.position.y = RIM_UP;
  spin.add(hubCycles);
  const cycleGeometry = (() => {
    const d = dotBuilder();
    for (let i = 0; i < cycles; i += 1) {
      if (marked.includes(i)) continue;
      const [x, y, z] = onRing(RIM, (i / cycles) * TAU);
      d.dot(x, y, z, { size: CYCLE_DOT });
    }
    marked.forEach((i) => {
      const [x, y, z] = onRing(RIM, (i / cycles) * TAU);
      d.dot(x, y, z, { size: MARK, shape: 1 });
      d.dot(x, y, z, { size: MARK_CENTRE });
    });
    const geometry = d.build();
    ['aSize', 'aTint'].forEach((name) => geometry.attributes[name].setUsage(DynamicDrawUsage));
    return geometry;
  })();
  place(hubCycles, new Points(cycleGeometry, dotsOf(deep, { stroke: 1.05, floor: 1 })), 4);
  {
    const ring = lineBuilder();
    ring.circle(RIM, 96);
    place(hubCycles, new Mesh(ring.build(), hubLines), 3);
  }

  // Two threads from every kind of cycle down to the ring of parts, one
  // leaning each way. The lean changes slowly, so the weave opens and closes.
  const laceGeometry = (() => {
    const l = lineBuilder();
    for (let i = 0; i < cycles * 2; i += 1) l.segment([0, 0, 0], [0, 0, 1]);
    const geometry = l.build();
    geometry.attributes.position.setUsage(DynamicDrawUsage);
    geometry.attributes.aOther.setUsage(DynamicDrawUsage);
    return geometry;
  })();
  place(spin, new Mesh(laceGeometry, hubFine), 2);

  // ---------- the sites ----------

  const slots = [];
  for (let index = 0; index < SLOTS; index += 1) {
    const reach = SHELLS[index % SHELLS.length];
    const node = reach - SITE - NODE_BACK;
    const spokeTo = reach - SITE;
    const azimuth = (index / SLOTS) * TAU;
    const arcUp = 0.5 + 0.17 * (reach - RIM);
    // A site has its own ink: it leaves the hub in the hub's colour and
    // settles into the colour of a site. The warm colour is kept for changes.
    const ink = violet.clone();
    const dotsMaterial = dotsOf(ink, { tint: deep, floor: 0.52 });
    const linesMaterial = linesOf(ink, { width: 0.95, opacity: 1, floor: 0.52 });
    const fillMaterial = fillOf(ink, 0.085);
    const along = (z) => (z - SPOKE_FROM) / (spokeTo - SPOKE_FROM);

    const group = new Group();
    group.rotation.y = azimuth;
    spin.add(group);

    // The spoke, drawn on as the site travels out (`uGrow` 0 to 1). The five
    // ticks near the hub are the five steps of onboarding a site.
    const spoke = lineBuilder();
    const pieces = 8;
    for (let i = 0; i < pieces; i += 1) {
      const a = lerp(SPOKE_FROM, spokeTo, i / pieces);
      const b = lerp(SPOKE_FROM, spokeTo, (i + 1) / pieces);
      spoke.segment([0, 0, a], [0, 0, b], { at: i / pieces, to: (i + 1) / pieces, alpha: 0.58 });
    }
    for (let i = 0; i < 5; i += 1) {
      const z = SPOKE_FROM + 0.1 + i * 0.085;
      spoke.segment([-0.05, 0, z], [0.05, 0, z], { at: along(z), alpha: 0.7 });
    }
    place(group, new Mesh(spoke.build(), linesMaterial), 1);

    // The way back to the hub, over the top, and the circle where a change
    // waits. Both appear once the site has settled (`uGrow` 1 to 2).
    const detail = dotBuilder();
    {
      const fine = 64;
      const path = [];
      let length = 0;
      for (let i = 0; i <= fine; i += 1) {
        const s = i / fine;
        const point = [lerp(reach, RIM, s), lerp(0.02, RIM_UP, s) + 4 * arcUp * s * (1 - s)];
        if (i > 0) length += Math.hypot(point[0] - path[i - 1][0], point[1] - path[i - 1][1]);
        path.push([point[0], point[1], length]);
      }
      const count = Math.round(length / 0.098);
      let cursor = 1;
      for (let i = 1; i < count; i += 1) {
        const want = (i / count) * length;
        while (cursor < fine && path[cursor][2] < want) cursor += 1;
        const [z1, y1, l1] = path[cursor];
        const [z0, y0, l0] = path[cursor - 1];
        const t = (want - l0) / (l1 - l0 || 1);
        detail.dot(0, lerp(y0, y1, t), lerp(z0, z1, t), { size: 1.4, alpha: 0.7, at: 1.05 + (0.7 * i) / count });
      }
    }
    detail.dot(0, 0, node, { size: 5.4, shape: 1, at: 1.5 });
    place(group, new Points(detail.build(), dotsMaterial), 2);

    // The site's harness: the hub's ring of parts again, smaller.
    const wheel = new Group();
    wheel.position.z = reach;
    group.add(wheel);
    const ringDots = dotBuilder();
    for (let i = 0; i < parts; i += 1) {
      const [x, y, z] = onRing(SITE, (i / parts) * TAU);
      ringDots.dot(x, y, z, { size: SITE_DOT, flash: 1 });
    }
    ringDots.dot(0, 0, 0, { size: 1.9, flash: 1 });
    place(wheel, new Points(ringDots.build(), dotsMaterial), 4);
    const ringLines = lineBuilder();
    ringLines.circle(SITE, 44, { alpha: 0.9, flash: 1 });
    ringLines.star(SITE, parts, step, { at: 1.25, alpha: 0.36, flash: 1 });
    place(wheel, new Mesh(ringLines.build(), linesMaterial), 3);
    const disc = place(wheel, new Mesh(new CircleGeometry(SITE, 40), fillMaterial), 1);
    disc.rotation.x = -Math.PI / 2;

    slots.push({
      index,
      reach,
      node,
      spokeTo,
      azimuth,
      sin: Math.sin(azimuth),
      cos: Math.cos(azimuth),
      arcUp,
      arcTime: 1.05 + 0.2 * (reach - SHELLS[0]),
      // Sites bud in an order that jumps round the plate, not next door.
      born: ((index * 5) % SLOTS) * CADENCE,
      period: 6 + hash(index, 3) * 3.5,
      visit: 13 + hash(index, 4) * 6,
      turn: (hash(index, 5) < 0.5 ? -1 : 1) * (0.1 + hash(index, 6) * 0.12),
      wheel,
      ink,
      dotsMaterial,
      linesMaterial,
      fillMaterial,
      generation: null,
      spin0: 0,
      requests: [],
    });
  }

  // When a site's changes are asked for, built, back at the approval circle
  // and let through, for one of its lives.
  function settle(slot, generation) {
    slot.generation = generation;
    slot.spin0 = (slot.born + generation * LIFE) * HUB_TURN - slot.azimuth;
    const requests = [];
    const firstVisit = FIRST_REQUEST + 5 + hash(slot.index, generation, 1) * slot.visit;
    let asked = FIRST_REQUEST + hash(slot.index, generation, 2) * slot.period * 0.8;
    let previous = -Infinity;
    for (let k = 0; asked < LAST_REQUEST; k += 1) {
      const lifts = asked + LINGER;
      const building = lifts + slot.arcTime;
      const built = building + LAP;
      const out = built + RAMP;
      const arrives = out + (slot.node - SPOKE_FROM) / OUT_SPEED;
      // The person who approves comes by now and then, and lets through what
      // is waiting, one change at a time.
      const visits = Math.max(0, Math.ceil((arrives + 0.4 - firstVisit) / slot.visit));
      const released = Math.max(Math.min(firstVisit + visits * slot.visit, FINAL_VISIT), arrives + 0.4, previous + DRAIN);
      previous = released;
      requests.push({
        asked,
        lifts,
        building,
        built,
        out,
        released,
        lands: released + RELEASE,
        way: hash(slot.index, generation, 40 + k) < 0.5 ? -1 : 1,
      });
      asked += slot.period * (0.75 + 0.5 * hash(slot.index, generation, 80 + k));
    }
    slot.requests = requests;
  }

  // Where change `k` of a site is, `at` seconds into the site's life, written
  // to `out`. Returns how strongly to draw it (0: not at all) and leaves in
  // `motion` how it is moving: 0 at rest, 1 along the ground, 2 in the air, 3
  // round the rim of the hub (with `lapAngle` saying where).
  let motion = 0;
  let lapAngle = 0;
  function locate(slot, k, at, out) {
    const request = slot.requests[k];
    motion = 0;
    if (at < request.asked || at >= request.lands + LANDS) return 0;
    let y = 0;
    let z = slot.reach;
    let strength = 1;
    if (at < request.lifts) {
      y = 0.02;
      strength = ease((at - request.asked) / LINGER);
    } else if (at < request.building) {
      const s = ease((at - request.lifts) / slot.arcTime);
      z = lerp(slot.reach, RIM, s);
      y = lerp(0.02, RIM_UP, s) + 4 * slot.arcUp * s * (1 - s);
      motion = 2;
    } else if (at < request.built) {
      lapAngle = slot.azimuth + request.way * TAU * ease((at - request.building) / LAP);
      out.set(Math.sin(lapAngle) * RIM, RIM_UP, Math.cos(lapAngle) * RIM);
      motion = 3;
      return 1;
    } else if (at < request.out) {
      const s = ease((at - request.built) / RAMP);
      z = lerp(RIM, SPOKE_FROM, s);
      y = RIM_UP * (1 - s);
      motion = 1;
    } else if (at < request.released) {
      // Out along the spoke, then in line behind whoever is still waiting.
      let ahead = 0;
      for (let j = Math.max(0, k - 8); j < k; j += 1) {
        const earlier = slot.requests[j].released;
        ahead += 1 - smooth(earlier, earlier + 0.4, at);
      }
      const travelled = SPOKE_FROM + (at - request.out) * OUT_SPEED;
      const stop = slot.node - ahead * QUEUE_STEP;
      z = Math.min(travelled, stop);
      motion = travelled < stop ? 1 : 0;
    } else if (at < request.lands) {
      z = lerp(slot.node, slot.reach, ease((at - request.released) / RELEASE));
      motion = 1;
    } else {
      strength = 1 - ease((at - request.lands) / LANDS);
    }
    out.set(z * slot.sin, y, z * slot.cos);
    return strength;
  }

  // ---------- the changes ----------

  const CAPACITY = 640;
  const changeGeometry = new BufferGeometry();
  const changes = {
    position: new Float32Array(CAPACITY * 3),
    aSize: new Float32Array(CAPACITY),
    aAlpha: new Float32Array(CAPACITY),
    aShape: new Float32Array(CAPACITY),
  };
  Object.entries(changes).forEach(([name, values]) => {
    const attribute = new BufferAttribute(values, name === 'position' ? 3 : 1);
    attribute.setUsage(DynamicDrawUsage);
    changeGeometry.setAttribute(name, attribute);
  });
  changeGeometry.setAttribute('aTint', new BufferAttribute(new Float32Array(CAPACITY), 1));
  changeGeometry.setAttribute('aAt', new BufferAttribute(new Float32Array(CAPACITY).fill(-1), 1));
  changeGeometry.setAttribute('aFlash', new BufferAttribute(new Float32Array(CAPACITY), 1));
  place(spin, new Points(changeGeometry, dotsOf(spark, { tint: violet, stroke: 1, floor: 0.55 })), 6);

  let used = 0;
  const put = (point, size, alpha, shape = 0) => {
    if (used >= CAPACITY || alpha <= 0.004) return;
    changes.position[used * 3] = point.x;
    changes.position[used * 3 + 1] = point.y;
    changes.position[used * 3 + 2] = point.z;
    changes.aSize[used] = size;
    changes.aAlpha[used] = alpha;
    changes.aShape[used] = shape;
    used += 1;
  };

  const here = new Vector3();
  const before = new Vector3();
  const top = new Vector3();
  const foot = new Vector3();
  const laps = new Float32Array(48);

  // ---------- the camera ----------

  // How far the plate leans toward the viewer. It is set from the shape of
  // the stage, so the plate's outline has the stage's proportions: a wide,
  // low stage sees it from the side, a squarer one from further above.
  let tilt = 0.5;

  // Finds how far back the camera stands and how high it looks, so that a
  // ring of radius `reach` on the leaning plate, and the highest any change
  // flies, are in view.
  function aim(aspect, reach) {
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const sinT = Math.sin(tilt);
    const cosT = Math.cos(tilt);
    const tall = [];
    const wide = [];
    const sample = (list, radius, height, count) => {
      for (let i = 0; i < count; i += 1) {
        const [x, , z] = onRing(radius, (i / count) * TAU);
        list.push(x, height * cosT - z * sinT, height * sinT + z * cosT);
      }
    };
    sample(tall, reach, 0, 72);
    sample(tall, (SHELLS[2] + RIM) / 2, 0.2 + SHELLS[2] * 0.17 + 0.5, 36);
    sample(wide, reach, 0, 48);
    let near = 5;
    let far = 240;
    let centre = 0;
    for (let pass = 0; pass < 28; pass += 1) {
      const distance = (near + far) / 2;
      let up = 0;
      let down = 0;
      for (let round = 0; round < 3; round += 1) {
        up = -Infinity;
        down = Infinity;
        for (let i = 0; i < tall.length; i += 3) {
          const t = (tall[i + 1] - centre) / (distance - tall[i + 2]);
          if (t > up) up = t;
          if (t < down) down = t;
        }
        centre += ((up + down) / 2) * distance;
      }
      let side = 0;
      for (let i = 0; i < wide.length; i += 3) {
        side = Math.max(side, Math.abs(wide[i]) / (distance - wide[i + 2]));
      }
      if ((up - down) / 2 <= half / 1.04 && side <= (half * aspect) / 1.035) far = distance;
      else near = distance;
    }
    return { distance: far, centre };
  }

  return {
    // A moment with every site in place, a few changes waiting and a few on
    // their way.
    still: 29,

    // The visitor added a site: one more of the field becomes a harness.
    setParams(next) {
      while (made < wanted(next)) make(stage.reduced);
    },

    resize(size) {
      camera.fov = 22;
      camera.updateProjectionMatrix();
      // A stage that runs to both edges of a phone (its stylesheet says so)
      // is asked for less: the outer orbit fades out at the sides rather than
      // everything shrinking, and the plate lies a little flatter so the
      // nearest and furthest sites stay in.
      const bleeds = getComputedStyle(stage.host).getPropertyValue('--ds-orbit-bleed').trim() === '1';
      tilt = clamp(Math.asin(Math.min(1, (bleeds ? 0.74 : 1) / size.aspect)), 0.5, 0.88);
      const { distance, centre } = aim(size.aspect, bleeds ? CORE : SHOWN);
      camera.position.set(0, centre, distance);
      camera.near = Math.max(0.1, distance - 14);
      camera.far = distance + 14;
      camera.lookAt(0, centre, 0);
      camera.updateProjectionMatrix();

      // Dots and lines keep their size in CSS pixels, and give a little when
      // the whole figure is drawn smaller or larger.
      const unit = size.height / (2 * Math.tan((camera.fov * Math.PI) / 360) * distance);
      const scale = clamp(unit / 52, 0.72, 1.25);
      resolution.set(size.width * size.dpr, size.height * size.dpr);
      dotMaterials.forEach((material) => {
        const u = material.uniforms;
        u.uScale.value = size.dpr * scale;
        u.uStroke.value = material.userData.stroke * size.dpr * Math.sqrt(scale);
        u.uRef.value = distance;
        u.uNear.value = distance - 1.2;
        u.uFar.value = distance + 4.4;
      });
      lineMaterials.forEach((material) => {
        const u = material.uniforms;
        u.uWidth.value = material.userData.width * size.dpr * Math.sqrt(scale);
        u.uNear.value = distance - 1.2;
        u.uFar.value = distance + 4.4;
      });
    },

    update(time) {
      now = time;

      // The plate turns on its own and a little with the pointer. It leans
      // back when the pointer is above it, and never forward of `tilt`, which
      // is what the camera was set for.
      spin.rotation.y = 0.3 + time * TURN + pointer.x * 0.3;
      rig.rotation.x = tilt - 0.07 * clamp(-pointer.y);

      // The hub's three rings turn at their own rates, and the threads between
      // the top and the bottom one lean more, then less.
      const rimTurn = time * 0.045;
      hubParts.rotation.y = time * HUB_TURN;
      hubRoles.rotation.y = -time * 0.07;
      hubCycles.rotation.y = rimTurn;
      const lean = 0.56 + 0.4 * Math.sin(time * 0.21);
      for (let i = 0; i < cycles; i += 1) {
        const angle = rimTurn + (i / cycles) * TAU;
        top.set(Math.sin(angle) * RIM, RIM_UP, Math.cos(angle) * RIM);
        foot.set(Math.sin(angle + lean) * PARTS, 0, Math.cos(angle + lean) * PARTS);
        setEnds(laceGeometry, i * 2, top, foot);
        foot.set(Math.sin(angle - lean) * PARTS, 0, Math.cos(angle - lean) * PARTS);
        setEnds(laceGeometry, i * 2 + 1, top, foot);
      }
      laceGeometry.attributes.position.needsUpdate = true;
      laceGeometry.attributes.aOther.needsUpdate = true;

      used = 0;
      let lapping = 0;
      let budding = 0;
      for (let s = 0; s < slots.length; s += 1) {
        const slot = slots[s];
        const turns = (time - slot.born) / LIFE;
        const generation = Math.floor(turns);
        const at = (turns - generation) * LIFE;
        if (generation !== slot.generation) settle(slot, generation);

        // Budding: a copy of the hub's ring travels out and shrinks to size.
        let grow = 9;
        let swell = 1;
        let fresh = 0;
        let size = 1;
        let z = slot.reach;
        let turned = slot.spin0 + BUDS * HUB_TURN + (at - BUDS) * slot.turn;
        let present = 1 - ease((at - (LIFE - FADES)) / FADES);
        if (at < BUDS + SETTLES) {
          const e = ease(at / BUDS);
          size = lerp(PARTS / SITE, 1, e);
          z = slot.reach * e;
          grow =
            at < BUDS
              ? clamp((z - SITE * size - SPOKE_FROM) / (slot.spokeTo - SPOKE_FROM))
              : 1 + ease((at - BUDS) / SETTLES) * 1.02;
          swell = lerp(HUB_DOT / SITE_DOT, 1, e);
          fresh = 1 - ease((at - BUDS * 0.6) / (SETTLES + BUDS * 0.4));
          present *= ease(at / (BUDS * 0.28));
          budding = Math.max(budding, Math.exp(-at * 1.5));
          // It leaves the hub turning with the hub's ring, dot for dot.
          if (at < BUDS) turned = slot.spin0 + at * HUB_TURN;
        }
        slot.wheel.position.z = z;
        slot.wheel.scale.setScalar(size);
        slot.wheel.rotation.y = turned;

        // A change that has just gone live darkens its site's ring for a
        // moment: the site has taken it in.
        const requests = slot.requests;
        let lit = 0;
        for (let k = 0; k < requests.length; k += 1) {
          const since = at - requests[k].lands;
          if (since >= 0 && since < 1.5) lit = Math.max(lit, Math.exp(-since * 4.4));
        }

        slot.ink.copy(violet).lerp(deep, fresh);
        const flash = lit * 0.6;
        const dotsUniforms = slot.dotsMaterial.uniforms;
        dotsUniforms.uGrow.value = grow;
        dotsUniforms.uSwell.value = swell;
        dotsUniforms.uOpacity.value = present;
        dotsUniforms.uFlash.value = flash;
        const linesUniforms = slot.linesMaterial.uniforms;
        linesUniforms.uGrow.value = grow;
        linesUniforms.uOpacity.value = present;
        linesUniforms.uFlash.value = flash;
        slot.fillMaterial.uniforms.uOpacity.value = slot.fillMaterial.userData.opacity * present;
        slot.fillMaterial.uniforms.uFlash.value = flash;

        for (let k = 0; k < requests.length; k += 1) {
          const request = requests[k];
          if (at < request.asked || at >= request.lands + LANDS) continue;
          const strength = locate(slot, k, at, here) * present;
          const moving = motion;
          if (moving === 3 && lapping < laps.length) {
            laps[lapping] = lapAngle;
            lapping += 1;
          }
          put(here, 3.2, strength);
          if (moving > 0) {
            // Fainter dots where it was a moment ago: a longer tail in the air.
            const tail = moving === 1 ? 2 : 4;
            const gap = moving === 1 ? 0.05 : 0.034;
            for (let j = 1; j <= tail; j += 1) {
              if (locate(slot, k, at - j * gap, before) > 0) {
                put(before, 3.2 * (1 - j / (tail + 1.6)), strength * 0.55 * (1 - j / (tail + 1)));
              }
            }
          }
          // Asked for: a small ring opens on the site. Approved: one opens at
          // the circle where it was waiting.
          const sinceAsked = at - request.asked;
          if (sinceAsked < 0.5) {
            const p = sinceAsked / 0.5;
            here.set(slot.reach * slot.sin, 0.02, slot.reach * slot.cos);
            put(here, 4 + p * 9, (1 - p) * (1 - p) * 0.8 * present, 1);
          }
          const sinceReleased = at - request.released;
          if (sinceReleased >= 0 && sinceReleased < 0.45) {
            const p = sinceReleased / 0.45;
            here.set(slot.node * slot.sin, 0, slot.node * slot.cos);
            put(here, 5.4 + p * 8, (1 - p) * (1 - p) * 0.9 * present, 1);
          }
        }
      }
      changeGeometry.setDrawRange(0, used);
      changeGeometry.attributes.position.needsUpdate = true;
      changeGeometry.attributes.aSize.needsUpdate = true;
      changeGeometry.attributes.aAlpha.needsUpdate = true;
      changeGeometry.attributes.aShape.needsUpdate = true;

      // A harness in the air: out from the middle of the hub, over the orbits,
      // down onto its ring in the field, which then becomes one.
      for (let i = 0; i < couriers.length; i += 1) {
        const courier = couriers[i];
        if (courier.target < 0) continue;
        const spot = field[courier.target];
        const since = time - courier.start;
        const flown = ease(since / THROW);
        const settled = clamp((since - THROW) / SETTLE);
        courier.group.visible = true;
        courier.group.position.set(spot.x * flown, 0.1 + 4.6 * flown * (1 - flown), spot.z * flown);
        courier.group.scale.setScalar(lerp(PARTS, spot.ring, flown));
        courier.group.rotation.y = time * HUB_TURN + since * 0.7;
        const opacity = ease(since / 0.25) * (1 - settled);
        courier.dotsMaterial.uniforms.uOpacity.value = opacity;
        courier.linesMaterial.uniforms.uOpacity.value = opacity;
        budding = Math.max(budding, Math.exp(-since * 1.5));
        if (since >= THROW && spot.level < 1) {
          spot.level = Math.max(spot.level, ease(settled));
          drawField(courier.target);
        }
        if (settled >= 1) {
          courier.target = -1;
          courier.group.visible = false;
        }
      }
      if (fieldChanged) {
        fieldChanged = false;
        ['aSize', 'aAlpha', 'aTint'].forEach((name) => {
          fieldGeometry.attributes[name].needsUpdate = true;
        });
        fieldLineGeometry.attributes.aAlpha.needsUpdate = true;
        fieldLineGeometry.attributes.aFlash.needsUpdate = true;
      }

      // The hub's ring of parts swells as a copy leaves it.
      hubDots.uniforms.uSwell.value = 1 + budding * 0.22;

      // The cycles every change runs take a change's colour as it goes past.
      const tint = cycleGeometry.attributes.aTint.array;
      const sizes = cycleGeometry.attributes.aSize.array;
      for (let m = 0; m < marked.length; m += 1) {
        const angle = rimTurn + (marked[m] / cycles) * TAU;
        let near = 0;
        for (let j = 0; j < lapping; j += 1) {
          let apart = (laps[j] - angle) % TAU;
          if (apart > Math.PI) apart -= TAU;
          if (apart < -Math.PI) apart += TAU;
          near = Math.max(near, Math.exp(-(apart * apart) / 0.05));
        }
        const circle = cycles - marked.length + m * 2;
        tint[circle] = near;
        sizes[circle] = MARK + near * 1.6;
        tint[circle + 1] = near;
        sizes[circle + 1] = MARK_CENTRE + near * 0.7;
      }
      cycleGeometry.attributes.aTint.needsUpdate = true;
      cycleGeometry.attributes.aSize.needsUpdate = true;
    },
  };
}
