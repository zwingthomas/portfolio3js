// The drawing kit the floors' 3D figures share: round dots, hairlines with
// light travelling along them, a few GLSL chunks and some plain maths.
//
// A scene module looks like this:
//
//   import { dots, fit } from '../../shared/stage/kit.js';
//
//   export default function figure({ scene, camera, size, pointer, color, params }) {
//     const cloud = dots({ positions, color: color('--accent'), size: 3 });
//     scene.add(cloud);
//     return {
//       still: 18,                       // the moment to show when motion is off
//       resize(size) { camera.position.set(0, 0, fit(camera, 6, size.aspect)); },
//       update(time, delta) { cloud.rotation.y = time * 0.05; cloud.material.uniforms.uTime.value = time; },
//       setParams(next) {},              // the floor passed new params
//       dispose() {},                    // anything that is not in the scene graph
//     };
//   }
//
// The stage disposes every geometry, material and texture still attached to
// the scene, so `dispose` is only for what lives elsewhere.
//
// Two ways to put colour down, chosen per material with `mode`:
//   'ink'   ordinary alpha blending. Use it on light floors.
//   'glow'  adds light to whatever is behind the canvas. Use it on dark floors.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  LineSegments,
  NormalBlending,
  OneFactor,
  Points,
  ShaderMaterial,
} from 'three';

// ---------- maths ----------

export const TAU = Math.PI * 2;
export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

// A seeded random source, so a figure is the same picture on every visit.
export function random(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// `count` points spread evenly over a unit sphere.
export function sphere(count) {
  const out = new Float32Array(count * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = 1 - ((i + 0.5) / count) * 2;
    const radius = Math.sqrt(1 - y * y);
    out[i * 3] = Math.cos(golden * i) * radius;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = Math.sin(golden * i) * radius;
  }
  return out;
}

// How far back the camera has to sit for a ball of `radius` to fit the stage
// in both directions, whatever the stage's shape.
export function fit(camera, radius, aspect, margin = 1.08) {
  const half = (camera.fov * Math.PI) / 360;
  const vertical = radius / Math.sin(half);
  const horizontal = radius / Math.sin(Math.atan(Math.tan(half) * aspect));
  return Math.max(vertical, horizontal) * margin;
}

// ---------- blending ----------

// Light added to whatever is behind the canvas.
//
// A browser lays a canvas over the page as colour that is already multiplied by
// its alpha, so a pixel may not be brighter than its own alpha. One that is
// (colour over an alpha of zero is the extreme case) is not a colour a browser
// has to draw: some add it to the page, and Chromium on an Apple GPU draws
// nothing at all. That is how a figure can be drawn every frame and never seen.
//
// So a glowing material writes light in the form the browser expects: colour
// times alpha, and beside it only as much alpha as that light is bright. Black
// adds nothing and hides nothing, as before; white at half strength covers half
// of what is behind it, which on a dark floor cannot be told from adding to it.
// Both halves live here, the output step and the blend that sums it, because
// either one alone is wrong. Every figure that glows takes its blend from here.
const LIGHT = /* glsl */ `
  gl_FragColor = vec4(
    gl_FragColor.rgb * gl_FragColor.a,
    gl_FragColor.a * max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))
  );
`;

// Appends the output step to the end of a fragment shader's main(), which is
// the last thing in every shader here, after its colour-space include.
export function asLight(source) {
  const end = source.lastIndexOf('}');
  return end < 0 ? source : `${source.slice(0, end)}${LIGHT}${source.slice(end)}`;
}

function writeLight(shader) {
  shader.fragmentShader = asLight(shader.fragmentShader);
}

export const GLOW_BLEND = Object.freeze({
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneFactor,
  onBeforeCompile: writeLight,
});

function blend(mode) {
  return mode === 'glow' ? GLOW_BLEND : { blending: NormalBlending };
}

// ---------- dots ----------

const DOT_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uRef;
  uniform float uAttenuate;
  uniform float uNear;
  uniform float uFar;
  uniform float uTwinkle;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.0001, -mv.z);
    float px = uSize * aSize * uPixelRatio * mix(1.0, uRef / dist, uAttenuate);
    float fade = 1.0 - smoothstep(uNear, uFar, dist);
    float twinkle = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 1.7) + aSeed * 40.0));
    // A dot smaller than a pixel fades out; it must not shimmer.
    vAlpha = fade * twinkle * min(1.0, px * px);
    vPx = max(px, 1.0);
    gl_PointSize = vPx + 1.0;
    vColor = aColor;
  }
`;

const DOT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSoft;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPx;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p) * (vPx + 1.0) / vPx;
    float disc = 1.0 - smoothstep(1.0 - 2.0 / vPx, 1.0, r);
    float halo = exp(-r * r * 3.2);
    float alpha = mix(disc, halo, uSoft) * vAlpha * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(vColor * uColor, alpha);
    #include <colorspace_fragment>
  }
`;

function attribute(values, itemSize, count, fill) {
  if (values) return new BufferAttribute(values instanceof Float32Array ? values : new Float32Array(values), itemSize);
  const data = new Float32Array(count * itemSize);
  if (typeof fill === 'function') {
    for (let i = 0; i < data.length; i += 1) data[i] = fill(i);
  } else {
    data.fill(fill);
  }
  return new BufferAttribute(data, itemSize);
}

// A cloud of round dots.
//
//   positions  Float32Array, three numbers a dot
//   colors     optional, three numbers a dot (0 to 1, as THREE.Color holds them);
//              multiplied by `color`
//   sizes      optional, one number a dot; multiplied by `size`
//   seeds      optional, one number a dot (0 to 1); drives the twinkle
//   color      THREE.Color for the whole cloud
//   size       dot diameter in CSS pixels, true at the distance `ref`
//   ref        that distance. Set it to the camera's distance from the middle
//   attenuate  1: far dots are smaller. 0: every dot is `size` pixels
//   near, far  dots fade out between these two distances from the camera
//   soft       0: a crisp disc. 1: a soft halo
//   twinkle    0 to 1: how much each dot breathes
//
// Move the cloud by changing `cloud.material.uniforms.uTime.value` and its
// rotation; write to `cloud.geometry.attributes.position` for anything else.
export function dotMaterial({
  color = new Color(1, 1, 1),
  size = 3,
  ref = 10,
  attenuate = 1,
  near = 1e5,
  far = 1e5 + 1,
  soft = 0,
  twinkle = 0,
  opacity = 1,
  mode = 'ink',
  vertexShader = DOT_VERTEX,
  fragmentShader = DOT_FRAGMENT,
  uniforms = {},
} = {}) {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: color },
      uSize: { value: size },
      uPixelRatio: { value: window.devicePixelRatio || 1 },
      uRef: { value: ref },
      uAttenuate: { value: attenuate },
      uNear: { value: near },
      uFar: { value: far },
      uSoft: { value: soft },
      uTwinkle: { value: twinkle },
      uOpacity: { value: opacity },
      ...uniforms,
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    ...blend(mode),
  });
}

export function dotGeometry({ positions, colors, sizes, seeds }) {
  const count = positions.length / 3;
  const pick = random(count + 7);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', attribute(positions, 3, count, 0));
  geometry.setAttribute('aColor', attribute(colors, 3, count, 1));
  geometry.setAttribute('aSize', attribute(sizes, 1, count, 1));
  geometry.setAttribute('aSeed', attribute(seeds, 1, count, () => pick()));
  return geometry;
}

export function dots({ positions, colors, sizes, seeds, ...material }) {
  const cloud = new Points(dotGeometry({ positions, colors, sizes, seeds }), dotMaterial(material));
  cloud.frustumCulled = false;
  return cloud;
}

// ---------- hairlines ----------

const LINE_VERTEX = /* glsl */ `
  uniform float uNear;
  uniform float uFar;
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aT;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vT;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = aAlpha * (1.0 - smoothstep(uNear, uFar, -mv.z));
    vColor = aColor;
    vT = aT;
  }
`;

const LINE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uPulseColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;
  uniform float uFrequency;
  uniform float uSpeed;
  uniform float uSharp;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vT;
  void main() {
    // A bright head that moves toward larger aT, with a tail behind it.
    float head = pow(fract(vT * uFrequency - uTime * uSpeed), uSharp);
    float alpha = (uOpacity + uPulse * head) * vAlpha;
    if (alpha < 0.003) discard;
    vec3 tint = mix(vColor * uColor, uPulseColor, clamp(head * uPulse / max(0.0001, uOpacity + uPulse), 0.0, 1.0));
    gl_FragColor = vec4(tint, min(1.0, alpha));
    #include <colorspace_fragment>
  }
`;

// One-pixel lines, drawn as separate segments: `positions` holds two points a
// segment. They stay one device pixel wide, which on a dense screen is the
// fine hairline a technical drawing wants. For a thicker stroke use Line2 from
// three/examples/jsm/lines/Line2.js and set its material's resolution in the
// figure's resize().
//
//   positions  Float32Array, six numbers a segment
//   colors     optional, three numbers a vertex; multiplied by `color`
//   alphas     optional, one number a vertex
//   t          optional, one number a vertex: how far along its path the vertex
//              is. Light travels toward larger values
//   opacity    resting strength of the line
//   pulse      extra strength at the travelling head (0 turns the motion off)
//   pulseColor colour of that head; defaults to `color`
//   frequency  heads per unit of t
//   speed      units of t a second, times frequency
//   sharp      how short the tail is
export function lineMaterial({
  color = new Color(1, 1, 1),
  pulseColor,
  opacity = 0.4,
  pulse = 0,
  frequency = 1,
  speed = 0.2,
  sharp = 6,
  near = 1e5,
  far = 1e5 + 1,
  mode = 'ink',
  vertexShader = LINE_VERTEX,
  fragmentShader = LINE_FRAGMENT,
  uniforms = {},
} = {}) {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: color },
      uPulseColor: { value: pulseColor || color },
      uOpacity: { value: opacity },
      uPulse: { value: pulse },
      uFrequency: { value: frequency },
      uSpeed: { value: speed },
      uSharp: { value: sharp },
      uNear: { value: near },
      uFar: { value: far },
      ...uniforms,
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    ...blend(mode),
  });
}

export function lineGeometry({ positions, colors, alphas, t }) {
  const count = positions.length / 3;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', attribute(positions, 3, count, 0));
  geometry.setAttribute('aColor', attribute(colors, 3, count, 1));
  geometry.setAttribute('aAlpha', attribute(alphas, 1, count, 1));
  geometry.setAttribute('aT', attribute(t, 1, count, 0));
  return geometry;
}

export function lines({ positions, colors, alphas, t, ...material }) {
  const mesh = new LineSegments(lineGeometry({ positions, colors, alphas, t }), lineMaterial(material));
  mesh.frustumCulled = false;
  return mesh;
}

// Turns a path (a flat list of points) into segments for `lines`, with `t`
// running from 0 at the first point to `length` at the last.
export function pathSegments(points, { closed = false, length = 1 } = {}) {
  const count = points.length / 3;
  const segments = closed ? count : count - 1;
  const positions = new Float32Array(segments * 6);
  const t = new Float32Array(segments * 2);
  for (let i = 0; i < segments; i += 1) {
    const a = i * 3;
    const b = ((i + 1) % count) * 3;
    positions.set([points[a], points[a + 1], points[a + 2], points[b], points[b + 1], points[b + 2]], i * 6);
    t[i * 2] = (i / segments) * length;
    t[i * 2 + 1] = ((i + 1) / segments) * length;
  }
  return { positions, t };
}

// ---------- GLSL ----------

// Paste into a shader for a float hash and a rotation.
export const GLSL_HASH = /* glsl */ `
  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }
  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  mat2 rotate2(float a) {
    float s = sin(a);
    float c = cos(a);
    return mat2(c, -s, s, c);
  }
`;

// Simplex noise in three dimensions, after Ian McEwan and Stefan Gustavson
// (Ashima Arts, MIT licence). snoise() returns -1 to 1.
export const GLSL_NOISE = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`;

// The stock dot and line shaders, for a figure that wants to extend one.
export const SHADERS = { DOT_VERTEX, DOT_FRAGMENT, LINE_VERTEX, LINE_FRAGMENT };
