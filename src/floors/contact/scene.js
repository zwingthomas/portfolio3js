// The Contact floor's figure: the route a message takes.
//
// A globe drawn as mathematics only: rows of dots along the parallels and a
// graticule. It has no coastlines, because this project holds no map data and
// a shape is never invented, and it carries no coordinates, because the three
// points marked on it are nobody's position. They are the three ends of the
// route: the visitor, the mail relay, and one inbox.
//
// A light leaves the visitor, passes the relay and lands in the inbox; then a
// second light, the reply, comes back. That loop is a pure function of time,
// so the same moment always draws the same picture: that is what lets a
// visitor who has asked for less motion be shown one settled frame.
//
// When the form on the page has really been answered, the page hands over a
// `shot` and the figure plays that one message, brighter: as far as the inbox
// if it was sent, and only as far as the relay if it was a rehearsal, because
// a rehearsal goes no further than that.
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  LineSegments,
  Mesh,
  PlaneGeometry,
  Points,
  Vector2,
  Vector3,
} from 'three';
import { TAU, clamp, dotGeometry, dotMaterial, fit, lineGeometry, lineMaterial, smooth } from '../../shared/stage/kit.js';
import { VIEW, project, unit } from './globe.js';

const DEG = Math.PI / 180;

const TILT = VIEW.tilt * DEG;
const ROLL = VIEW.roll * DEG;
const REST = VIEW.rest * DEG;
const SWAY = VIEW.sway * DEG;
const REACH = VIEW.reach;
const MAST = 0.12; // height of the pin at each end of the route, in globe radii

// The three ends of the route, and the three legs between them.
const YOU = 0;
const RELAY = 1;
const INBOX = 2;
const ENDS = 3;
const LEGS = 3; // you to relay, relay to inbox, inbox back to you
const REPLY = 2; // the leg the reply travels
const STEPS = 96; // segments in one leg
const RING = 96; // segments in one ripple

// One turn of the loop, in seconds: the message leaves, crosses to the relay,
// is passed on, crosses to the inbox, is read, and the reply crosses back.
const LOOP = 11.5;
const LEAVE = 0.8;
const OUT = 2.1;
const PASS = 0.3;
const ON = 1.9;
const READ = 1.2;
const BACK = 2.6;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (a) => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const scaled = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

// Two directions at right angles to `axis`, for drawing circles round it.
function basis(axis) {
  const helper = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize(cross(helper, axis));
  return [u, cross(axis, u)];
}

// Collects hairline segments, then hands them to the kit as one mesh.
function pen() {
  const positions = [];
  const alphas = [];
  const t = [];
  const api = {
    line(a, b, alpha = 1, ta = 0, tb = ta) {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      alphas.push(alpha, alpha);
      t.push(ta, tb);
    },
    // `dash` segments drawn, then `dash` left out.
    path(point, count, alpha = 1, dash = 0) {
      let previous = point(0);
      for (let i = 1; i <= count; i += 1) {
        const next = point(i / count);
        if (!dash || Math.floor((i - 1) / dash) % 2 === 0) api.line(previous, next, alpha, (i - 1) / count, i / count);
        previous = next;
      }
    },
    // A circle on the sphere: every point at the angle `radius` from `axis`.
    // `step` is the length of one segment, so dashes are the same length on a
    // small circle as on a great one.
    ring(axis, radius, alpha = 1, dash = 0, step = 0.022) {
      const [u, v] = basis(axis);
      const c = Math.cos(radius);
      const s = Math.sin(radius);
      const even = dash ? dash * 2 : 1;
      const count = Math.max(24, Math.round((TAU * s) / step / even) * even);
      api.path(
        (f) => {
          const x = Math.cos(f * TAU);
          const y = Math.sin(f * TAU);
          return [
            c * axis[0] + s * (x * u[0] + y * v[0]),
            c * axis[1] + s * (x * u[1] + y * v[1]),
            c * axis[2] + s * (x * u[2] + y * v[2]),
          ];
        },
        count,
        alpha,
        dash,
      );
    },
    build(material) {
      const mesh = new LineSegments(
        lineGeometry({
          positions: new Float32Array(positions),
          alphas: new Float32Array(alphas),
          t: new Float32Array(t),
        }),
        lineMaterial(material),
      );
      mesh.frustumCulled = false;
      return mesh;
    },
  };
  return api;
}

// ---------- shaders for what the kit does not draw ----------

// The lattice. The kit's dot, plus two things that belong to this figure: the
// dots round the inbox stand a little brighter, and a ring of them lights as a
// ripple spreads out from wherever a light has just landed.
const CLOUD_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uRef;
  uniform float uNear;
  uniform float uFar;
  uniform float uTwinkle;
  uniform vec3 uCenter[${ENDS}];
  uniform float uRadius[${ENDS}];
  uniform float uStrength[${ENDS}];
  attribute float aSeed;
  varying float vAlpha;
  varying float vPx;
  varying float vMessage;
  varying float vReply;
  varying float vHome;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float message = 0.0;
    float reply = 0.0;
    float home = 0.0;
    for (int i = 0; i < ${ENDS}; i++) {
      float angle = acos(clamp(dot(position, uCenter[i]), -1.0, 1.0));
      float d = (angle - uRadius[i]) / 0.042;
      float lit = uStrength[i] * exp(-d * d);
      if (i == ${YOU}) reply += lit; else message += lit;
      if (i == ${INBOX}) home = exp(-angle * angle / 0.075);
    }
    vMessage = min(message, 1.0);
    vReply = min(reply, 1.0);
    vHome = home;
    float wave = max(vMessage, vReply);
    float depth = uRef / dist;
    float px = uSize * uPixelRatio * depth * depth * (1.0 + 0.4 * wave + 0.18 * vHome);
    float fade = 1.0 - smoothstep(uNear, uFar, dist);
    float twinkle = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 1.7) + aSeed * 40.0));
    vAlpha = fade * twinkle * min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
  }
`;

const CLOUD_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uHome;
  uniform vec3 uReplyTint;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vPx;
  varying float vMessage;
  varying float vReply;
  varying float vHome;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float disc = 1.0 - smoothstep(1.0 - 2.0 / vPx, 1.0, r);
    float alpha = disc * vAlpha * uOpacity * (1.0 + 0.8 * vHome + 1.8 * max(vMessage, vReply));
    if (alpha < 0.003) discard;
    vec3 tint = mix(uColor, uHome, max(vHome * 0.8, vMessage));
    tint = mix(tint, uReplyTint, vReply);
    gl_FragColor = vec4(tint, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// The body of the globe: no surface, only the light a ball would catch and the
// thin bright edge of one seen against the dark.
const BODY_VERTEX = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BODY_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying vec2 vAt;
  void main() {
    float r = length(vAt);
    float inside = 1.0 - smoothstep(0.994, 1.0, r);
    vec3 normal = vec3(vAt, sqrt(max(0.0, 1.0 - r * r)));
    float lit = max(0.0, dot(normal, normalize(vec3(-0.5, 0.58, 0.64))));
    // The edge is brighter on the side the light comes from.
    float side = 0.45 + 0.55 * max(0.0, dot(normalize(vAt + vec2(0.0001)), normalize(vec2(-0.5, 0.58))) * 0.5 + 0.5);
    float body = inside * (0.014 + 0.1 * pow(lit, 1.7));
    float limb = inside * 0.3 * pow(r, 13.0) * side;
    float halo = (1.0 - inside) * 0.3 * side * exp(-(r - 1.0) * 19.0) * (1.0 - smoothstep(1.05, 1.4, r));
    float level = body + limb + halo;
    if (level < 0.0015) discard;
    gl_FragColor = vec4(uColor, 1.0);
    #include <colorspace_fragment>
    // Scaled after the conversion: these are small steps of what the screen
    // shows, which is where a glow this faint has to be even.
    gl_FragColor.rgb *= level;
  }
`;

// A leg of the route carries one light, running from its start (t = 0) to its
// end (t = 1). Where the head is, how lit the leg under it is and how bright
// the light burns come in per leg. The route itself is always faintly drawn,
// so the picture can be read while nothing is in flight: solid for the way a
// message goes, broken for the way a reply comes back. Each leg is drawn three
// times, half a pixel apart, so that it is a stroke and not a scratch.
const LEG_VERTEX = /* glsl */ `
  uniform float uNear;
  uniform float uFar;
  uniform vec2 uPixel;
  uniform vec2 uShift;
  uniform float uHead[${LEGS}];
  uniform float uGlow[${LEGS}];
  uniform float uHot[${LEGS}];
  attribute float aT;
  attribute float aLeg;
  varying float vT;
  varying float vHead;
  varying float vGlow;
  varying float vHot;
  varying float vReply;
  varying float vFade;
  void main() {
    int leg = int(aLeg + 0.5);
    vHead = uHead[leg];
    vGlow = uGlow[leg];
    vHot = uHot[leg];
    vReply = step(${REPLY}.0 - 0.5, aLeg);
    vT = aT;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.xy += uShift * uPixel * gl_Position.w;
    vFade = 1.0 - 0.8 * smoothstep(uNear, uFar, -mv.z);
  }
`;

const LEG_FRAGMENT = /* glsl */ `
  uniform vec3 uRoute;
  uniform vec3 uMessage;
  uniform vec3 uAnswer;
  uniform vec3 uInk;
  uniform float uGain;
  varying float vT;
  varying float vHead;
  varying float vGlow;
  varying float vHot;
  varying float vReply;
  varying float vFade;
  void main() {
    float behind = vHead - vT;
    float light = behind >= 0.0 ? exp(-behind / mix(0.2, 0.34, vHot)) : 1.0 - smoothstep(0.0, 0.012, -behind);
    light *= step(-0.5, vHead);
    float dash = mix(1.0, step(0.42, fract(vT * 30.0)), vReply);
    vec3 rgb = mix(uRoute, uAnswer, vReply) * vGlow * dash;
    vec3 tint = mix(uMessage, uAnswer, vReply);
    rgb += mix(tint, uInk, max(vHot, light * light * light) * mix(1.0, 0.45, vReply)) * light;
    rgb *= uGain * vFade;
    if (max(max(rgb.r, rgb.g), rgb.b) < 0.004) discard;
    gl_FragColor = vec4(min(rgb, vec3(1.0)), 1.0);
    #include <colorspace_fragment>
  }
`;

// A ripple is a circle on the sphere, opening out from one end of the route.
const RIPPLE_VERTEX = /* glsl */ `
  uniform float uNear;
  uniform float uFar;
  uniform vec3 uCenter[${ENDS}];
  uniform vec3 uAcross[${ENDS}];
  uniform vec3 uAlong[${ENDS}];
  uniform float uRadius[${ENDS}];
  uniform float uStrength[${ENDS}];
  attribute float aAngle;
  attribute float aEnd;
  varying float vAlpha;
  varying float vReply;
  void main() {
    int end = int(aEnd + 0.5);
    float r = uRadius[end];
    vec3 p = cos(r) * uCenter[end] + sin(r) * (cos(aAngle) * uAcross[end] + sin(aAngle) * uAlong[end]);
    vec4 mv = modelViewMatrix * vec4(p * 1.003, 1.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = uStrength[end] * (1.0 - 0.8 * smoothstep(uNear, uFar, -mv.z));
    vReply = 1.0 - step(0.5, aEnd);
  }
`;

const RIPPLE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uAnswer;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vReply;
  void main() {
    float alpha = vAlpha * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uColor, uAnswer, vReply), alpha);
    #include <colorspace_fragment>
  }
`;

const ease = (x) => x * x * (3 - 2 * x);

export default function figure(context) {
  const { scene, camera, pointer, color, host } = context;

  const accent = color('--accent', '#7fb5ff');
  const strong = color('--accent-strong', '#add0ff');
  const post = color('--post', '#50d79d');
  const muted = color('--muted', '#94a2b4');
  const ink = color('--ink', '#e8edf4');

  // rig: where the visitor's pointer leans the whole globe. axis: its tilt.
  // globe: the slow swing from side to side. Everything on the surface is a
  // child of globe.
  const rig = new Group();
  const axis = new Group();
  const globe = new Group();
  axis.rotation.set(TILT, 0, ROLL, 'ZXY');
  rig.add(axis);
  axis.add(globe);

  const north = [0, 1, 0];
  const ends = [VIEW.stations.you, VIEW.stations.relay, VIEW.stations.inbox].map((place) => unit(place.lat, place.lon));
  const tips = ends.map((end) => scaled(end, 1 + MAST));
  const centers = ends.map((end) => new Vector3(...end));
  const frames = ends.map((end) => basis(end));

  // What the lattice and the ripples both read: one ring per end of the
  // route, spreading from it when a light lands there.
  const rippleRadius = new Float32Array(ENDS);
  const rippleStrength = new Float32Array(ENDS);

  // ----- the frame: the globe's body and outline. It does not turn.
  const frame = new Group();
  scene.add(frame);
  scene.add(rig);

  const body = new Mesh(
    new PlaneGeometry(3, 3),
    lineMaterial({
      mode: 'glow',
      vertexShader: BODY_VERTEX,
      fragmentShader: BODY_FRAGMENT,
      uniforms: { uColor: { value: accent } },
    }),
  );
  body.frustumCulled = false;
  frame.add(body);

  // ----- the lattice: dots strung along parallels three degrees apart
  const lattice = [];
  for (let row = 0; row < 60; row += 1) {
    const lat = -88.5 + row * 3;
    const count = Math.max(3, Math.round(122 * Math.cos(lat * DEG)));
    const shift = row % 2 ? 0.5 : 0;
    for (let i = 0; i < count; i += 1) lattice.push(...unit(lat, ((i + shift) / count) * 360));
  }
  const cloud = new Points(
    dotGeometry({ positions: new Float32Array(lattice) }),
    dotMaterial({
      color: muted,
      size: 1.9,
      opacity: 0.58,
      twinkle: 0.4,
      mode: 'glow',
      vertexShader: CLOUD_VERTEX,
      fragmentShader: CLOUD_FRAGMENT,
      uniforms: {
        uCenter: { value: centers },
        uRadius: { value: rippleRadius },
        uStrength: { value: rippleStrength },
        uHome: { value: strong },
        uReplyTint: { value: post },
      },
    }),
  );
  cloud.frustumCulled = false;
  globe.add(cloud);

  // ----- the graticule: a parallel and a meridian every fifteen degrees
  const net = pen();
  for (let lat = -75; lat <= 75; lat += 15) net.ring(north, (90 - lat) * DEG, lat === 0 ? 2.1 : 1);
  for (let lon = 0; lon < 360; lon += 15) {
    net.path((f) => unit(-82.5 + 165 * f, lon), 84, lon % 90 === 0 ? 1.5 : 1);
  }
  const grid = net.build({ color: accent, opacity: 0.17, mode: 'glow' });
  globe.add(grid);

  // ----- the three ends: a pin at each, a small ring round each, and wider
  // broken rings round the inbox, the one place everything on this page ends up
  const mark = pen();
  ends.forEach((end, index) => {
    mark.line(end, tips[index], 2.4);
    mark.ring(end, 3.2 * DEG, 1.5, 0, 0.012);
  });
  [13, 26, 39].forEach((radius, index) => mark.ring(ends[INBOX], radius * DEG, 1.05 - index * 0.22, 2));
  const pins = mark.build({ color: strong, opacity: 0.36, mode: 'glow' });
  globe.add(pins);

  // ----- the legs of the route, laid once
  const lift = [0.13, 0.11, 0.23];
  const routes = [
    [YOU, RELAY],
    [RELAY, INBOX],
    [INBOX, YOU],
  ].map(([from, to], leg) => {
    const omega = Math.acos(clamp(dot(ends[from], ends[to]), -1, 1));
    return { from: ends[from], to: ends[to], omega, sine: Math.sin(omega), lift: lift[leg] };
  });

  // The point a fraction `f` of the way along a leg, lifted off the surface in
  // between.
  const trace = (path, f, out, at) => {
    const a = Math.sin((1 - f) * path.omega) / path.sine;
    const b = Math.sin(f * path.omega) / path.sine;
    const radius = 1 + path.lift * Math.max(0, Math.sin(Math.PI * f)) ** 0.85;
    out[at] = (a * path.from[0] + b * path.to[0]) * radius;
    out[at + 1] = (a * path.from[1] + b * path.to[1]) * radius;
    out[at + 2] = (a * path.from[2] + b * path.to[2]) * radius;
  };

  const legVertices = LEGS * STEPS * 2;
  const legPositions = new Float32Array(legVertices * 3);
  const legT = new Float32Array(legVertices);
  const legIndex = new Float32Array(legVertices);
  for (let leg = 0; leg < LEGS; leg += 1) {
    for (let step = 0; step < STEPS; step += 1) {
      const at = (leg * STEPS + step) * 2;
      trace(routes[leg], step / STEPS, legPositions, at * 3);
      trace(routes[leg], (step + 1) / STEPS, legPositions, at * 3 + 3);
      legT[at] = step / STEPS;
      legT[at + 1] = (step + 1) / STEPS;
      legIndex[at] = leg;
      legIndex[at + 1] = leg;
    }
  }
  const legGeometry = new BufferGeometry();
  legGeometry.setAttribute('position', new BufferAttribute(legPositions, 3));
  legGeometry.setAttribute('aT', new BufferAttribute(legT, 1));
  legGeometry.setAttribute('aLeg', new BufferAttribute(legIndex, 1));
  const head = new Float32Array(LEGS).fill(-1);
  const glow = new Float32Array(LEGS);
  const hot = new Float32Array(LEGS);
  const pixel = new Vector2(0.002, 0.002);
  const legUniforms = {
    uHead: { value: head },
    uGlow: { value: glow },
    uHot: { value: hot },
    uRoute: { value: strong },
    uMessage: { value: strong },
    uAnswer: { value: post },
    uInk: { value: ink },
    uPixel: { value: pixel },
  };
  const legs = [
    [0, 0, 1],
    [1, 0, 0.55],
    [0, 1, 0.55],
  ].map(([x, y, gain]) => {
    const mesh = new LineSegments(
      legGeometry,
      lineMaterial({
        mode: 'glow',
        vertexShader: LEG_VERTEX,
        fragmentShader: LEG_FRAGMENT,
        uniforms: { ...legUniforms, uShift: { value: new Vector2(x, y) }, uGain: { value: gain } },
      }),
    );
    mesh.frustumCulled = false;
    globe.add(mesh);
    return mesh;
  });

  // ----- the ripples
  const rippleVertices = ENDS * RING * 2;
  const rippleAngle = new Float32Array(rippleVertices);
  const rippleEnd = new Float32Array(rippleVertices);
  for (let end = 0; end < ENDS; end += 1) {
    for (let step = 0; step < RING; step += 1) {
      const at = (end * RING + step) * 2;
      rippleAngle[at] = (step / RING) * TAU;
      rippleAngle[at + 1] = ((step + 1) / RING) * TAU;
      rippleEnd[at] = end;
      rippleEnd[at + 1] = end;
    }
  }
  const rippleGeometry = new BufferGeometry();
  rippleGeometry.setAttribute('position', new BufferAttribute(new Float32Array(rippleVertices * 3), 3));
  rippleGeometry.setAttribute('aAngle', new BufferAttribute(rippleAngle, 1));
  rippleGeometry.setAttribute('aEnd', new BufferAttribute(rippleEnd, 1));
  const ripples = new LineSegments(
    rippleGeometry,
    lineMaterial({
      mode: 'glow',
      color: strong,
      opacity: 0.6,
      vertexShader: RIPPLE_VERTEX,
      fragmentShader: RIPPLE_FRAGMENT,
      uniforms: {
        uCenter: { value: centers },
        uAcross: { value: frames.map(([u]) => new Vector3(...u)) },
        uAlong: { value: frames.map(([, v]) => new Vector3(...v)) },
        uRadius: { value: rippleRadius },
        uStrength: { value: rippleStrength },
        uAnswer: { value: post },
      },
    }),
  );
  ripples.frustumCulled = false;
  globe.add(ripples);

  // ----- the lights: a head on each leg, and a glow at each end
  const HEAD = 0;
  const HALO = LEGS;
  const sparkCount = LEGS + ENDS;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkColors = new Float32Array(sparkCount * 3).fill(1);
  const sparkSizes = new Float32Array(sparkCount);
  const sparks = new Points(
    dotGeometry({ positions: sparkPositions, colors: sparkColors, sizes: sparkSizes }),
    dotMaterial({ size: 1, soft: 0.78, opacity: 1, mode: 'glow' }),
  );
  sparks.frustumCulled = false;
  ['position', 'aColor', 'aSize'].forEach((name) => sparks.geometry.attributes[name].setUsage(DynamicDrawUsage));
  globe.add(sparks);
  ends.forEach((end, index) => sparkPositions.set(end, (HALO + index) * 3));

  const cores = new Points(
    dotGeometry({
      positions: new Float32Array([...ends.flat(), ...tips.flat()]),
      sizes: new Float32Array([3.4, 3.0, 3.8, 2.4, 2.4, 2.6]),
    }),
    dotMaterial({ color: ink, size: 1, opacity: 1, mode: 'glow' }),
  );
  cores.frustumCulled = false;
  globe.add(cores);

  const paint = (index, tint, strength = 1) => {
    sparkColors[index * 3] = tint.r * strength;
    sparkColors[index * 3 + 1] = tint.g * strength;
    sparkColors[index * 3 + 2] = tint.b * strength;
  };

  // ----- one run of the route
  //
  // `at` is the time since the run began. `last` is the leg it ends on: the
  // whole loop goes round to the reply, the visitor's own message stops at the
  // inbox, and a rehearsal stops at the relay. `own` burns brighter. Returns
  // how long the run takes, so the caller knows when it is over.
  const flash = new Float32Array(ENDS);
  const answered = new Float32Array(ENDS);

  const fly = (leg, age, duration, own) => {
    if (age < 0) return;
    const f = age / duration;
    head[leg] = f <= 1 ? ease(f) : 1 + (age - duration) / 0.5;
    hot[leg] = own ? 1 : 0;
    glow[leg] += 0.2 * smooth(0, 0.3, age) * (1 - smooth(duration, duration + 1, age));
    if (f <= 1) {
      trace(routes[leg], ease(f), sparkPositions, (HEAD + leg) * 3);
      sparkSizes[HEAD + leg] = (own ? 12 : 8) * smooth(0, 0.1, f);
      paint(HEAD + leg, leg === REPLY ? post : own ? ink : strong, 1);
    }
  };

  const land = (end, since, lasts, reach, strength) => {
    if (since < 0) return;
    flash[end] = Math.max(flash[end], Math.exp(-since / 0.4));
    if (since < lasts) {
      const f = since / lasts;
      rippleRadius[end] = (1.2 + reach * (1 - (1 - f) ** 3)) * DEG;
      rippleStrength[end] = (1 - f) ** 2 * strength;
    }
  };

  const run = (at, last, own) => {
    const relayAt = LEAVE + OUT;
    const onAt = relayAt + PASS;
    const inboxAt = onAt + ON;
    const backAt = inboxAt + READ;
    const homeAt = backAt + BACK;

    // The visitor's end brightens as the message leaves it.
    if (at >= LEAVE) flash[YOU] = Math.max(flash[YOU], Math.exp(-(at - LEAVE) / 0.45));
    fly(0, at - LEAVE, OUT, own);
    land(RELAY, at - relayAt, 0.9, 6, own ? 0.8 : 0.55);
    if (last === 0) return relayAt;

    fly(1, at - onAt, ON, own);
    land(INBOX, at - inboxAt, own ? 1.8 : 1.5, own ? 24 : 17, own ? 1 : 0.8);
    if (last === 1) return inboxAt;

    fly(REPLY, at - backAt, BACK, false);
    land(YOU, at - homeAt, 1.3, 13, 0.75);
    if (at >= homeAt) answered[YOU] = Math.exp(-(at - homeAt) / 0.5);
    return homeAt;
  };

  // ----- the labels the page lays over the figure: one at each end of the
  // route, and one that travels with the visitor's own message
  const tags = ['you', 'relay', 'inbox'].map((name) => host.querySelector(`[data-globe-tag="${name}"]`));
  const notes = tags.map((node) => (node ? node.querySelector('i') : null));
  const ownTag = host.querySelector('[data-globe-tag="own"]');
  const probe = new Vector3();
  // Puts a label at a point of the globe, on the given side of it.
  const place = (node, x, y, z, side) => {
    probe.set(x, y, z);
    globe.localToWorld(probe);
    const facing = smooth(-0.05, 0.3, probe.z);
    probe.project(camera);
    const left = (probe.x * 0.5 + 0.5) * context.size.width;
    const top = (-probe.y * 0.5 + 0.5) * context.size.height;
    node.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
    const hang = side ?? (left < context.size.width / 2 ? 'right' : 'left');
    if (node.dataset.side !== hang) node.dataset.side = hang;
    return facing;
  };
  // Which side of its point each end's label hangs on: outward, unless the
  // label would leave the picture at either end of the globe's swing. Worked
  // out when the stage is sized, so that a label never changes sides while the
  // globe moves.
  const sides = ['left', 'right', 'right'];
  const settle = (width) => {
    tags.forEach((node, index) => {
      if (!node || !node.firstElementChild) return;
      const room = node.firstElementChild.offsetWidth + 22;
      const reach = [-1, 1].map((turn) => project(tips[index], VIEW.rest + turn * (VIEW.sway + 6)).x * width);
      const outward = index === YOU ? 'left' : 'right';
      // A label may hang a few pixels past the stage: the page keeps a margin
      // round the figure at every width.
      const fits = outward === 'left' ? Math.min(...reach) > room - 10 : Math.max(...reach) < width - room + 10;
      sides[index] = fits ? outward : outward === 'left' ? 'right' : 'left';
    });
  };
  const say = (index, text) => {
    const node = notes[index];
    if (node && node.textContent !== text) node.textContent = text;
  };

  // ----- the visitor's own message, when the form has just answered
  let own = null;
  let pending = null;
  let seen = context.params && context.params.shot ? context.params.shot.id : 0;
  // The loop starts over once the visitor's own message has been shown.
  let epoch = 0;

  const launch = (shot, time) => {
    const last = shot.sent ? 1 : 0;
    const ends_at = LEAVE + OUT + (shot.sent ? PASS + ON : 0);
    // With motion off there is one frame to show it in: the message arrived.
    const start = context.reduced ? time - ends_at - 0.25 : time + 0.9 - LEAVE;
    own = { start, last, lands: ends_at, status: shot.status || '', until: ends_at + 5.5 };
  };

  let distance = 6;
  const faded = [cloud.material, grid.material, pins.material, ripples.material, sparks.material, cores.material];
  legs.forEach((mesh) => faded.push(mesh.material));

  return {
    // The message on its way from the relay to the inbox.
    still: 4.2,

    resize(next) {
      distance = fit(camera, REACH, next.aspect, 1);
      camera.position.set(0, 0, distance);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      // The outline of a ball is a little wider than the ball.
      frame.scale.setScalar(1 / Math.sqrt(1 - 1 / (distance * distance)));
      // A leg's second and third strokes sit half a CSS pixel from the first,
      // so the stroke weighs the same on a plain screen as on a dense one.
      const offset = Math.max(0.5, next.dpr / 2);
      pixel.set((2 * offset) / (next.width * next.dpr), (2 * offset) / (next.height * next.dpr));
      const scale = clamp(Math.min(next.width, next.height) / 520, 0.62, 1.3);
      faded.forEach((material) => {
        material.uniforms.uNear.value = distance - 1;
        material.uniforms.uFar.value = distance + 1.62;
        if (material.uniforms.uRef) {
          material.uniforms.uRef.value = distance;
          material.uniforms.uPixelRatio.value = next.dpr;
        }
      });
      cloud.material.uniforms.uSize.value = 1.9 * Math.max(0.8, scale);
      sparks.material.uniforms.uSize.value = Math.max(0.7, scale);
      cores.material.uniforms.uSize.value = Math.max(0.8, scale);
      settle(next.width);
    },

    update(time) {
      globe.rotation.y = REST + SWAY * Math.sin((time * TAU) / 52);
      rig.rotation.set(pointer.y * 0.08, pointer.x * 0.13, 0);
      rig.updateMatrixWorld(true);
      cloud.material.uniforms.uTime.value = time;

      if (pending) {
        launch(pending, time);
        pending = null;
      }

      head.fill(-1);
      hot.fill(0);
      glow.fill(0.17);
      flash.fill(0);
      answered.fill(0);
      rippleStrength.fill(0);
      sparkSizes.fill(0, 0, HALO);

      let arrived = -1;
      if (own) {
        const at = time - own.start;
        run(at, own.last, true);
        if (at >= own.lands) arrived = at - own.lands;
        if (at > own.until) {
          own = null;
          epoch = time;
        }
      } else {
        const turn = time - epoch;
        run(turn - Math.floor(turn / LOOP) * LOOP, REPLY, false);
      }

      // Each end glows, breathes a little, and brightens when a light leaves
      // it or lands on it. The visitor's end turns the reply's colour when the
      // reply comes home.
      const breath = 0.5 + 0.5 * Math.sin(time * 1.9);
      const rest = [11, 9, 17];
      for (let end = 0; end < ENDS; end += 1) {
        sparkSizes[HALO + end] = rest[end] + (end === INBOX ? 4 : 2) * breath + 15 * Math.max(flash[end], answered[end]);
        const green = answered[end] > 0.01 && answered[end] >= flash[end];
        paint(HALO + end, green ? post : end === RELAY ? strong : accent, 0.95);
      }

      const attributes = sparks.geometry.attributes;
      attributes.position.needsUpdate = true;
      attributes.aColor.needsUpdate = true;
      attributes.aSize.needsUpdate = true;

      // The visitor's message is said in words where it stops.
      const stop = own ? (own.last === 0 ? RELAY : INBOX) : -1;
      for (let end = 0; end < ENDS; end += 1) {
        say(end, end === stop && arrived >= 0 ? own.status : '');
        const node = tags[end];
        if (node) node.style.opacity = place(node, tips[end][0], tips[end][1], tips[end][2], sides[end]).toFixed(2);
      }
      if (ownTag) {
        let shown = 0;
        if (own && arrived < 0) {
          const at = time - own.start;
          const leg = own.last === 1 && at >= LEAVE + OUT + PASS ? 1 : 0;
          if (sparkSizes[HEAD + leg] > 0) {
            const from = (HEAD + leg) * 3;
            shown = place(ownTag, sparkPositions[from], sparkPositions[from + 1], sparkPositions[from + 2]);
          } else if (at >= LEAVE + OUT) {
            // Between the two legs it waits at the relay with the message.
            shown = place(ownTag, ends[RELAY][0], ends[RELAY][1], ends[RELAY][2]);
          }
        }
        ownTag.style.opacity = shown.toFixed(2);
      }
    },

    setParams(next) {
      const shot = next && next.shot;
      if (!shot || shot.id === seen) return;
      seen = shot.id;
      pending = shot;
    },
  };
}
