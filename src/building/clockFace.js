// The face of a clock: the dial and what is set on it. A skeleton has a
// chapter ring over the open movement; a solid dial is a disc carrying the
// artwork from clockDial.js, with a window cut in it for an open heart.
// Applied markers (batons, dots, wedges) stand on either, polished, blued or
// luminous.
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  RingGeometry,
  SRGBColorSpace,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector2,
} from 'three';
import { FACE, TAU, bluedSteel, cast, extrude, graining, lifted, metal, printInk, texture } from './clockParts.js';
import { darkDial } from './clockLayout.js';
import { finish, lumePaint } from './clockHands.js';
import { paintDial, paintInsert, paintMoon, paintSky } from './clockDial.js';
import { LUME, METALS } from './clockStyles.js';
import { moonPhase, siderealTurn } from './clockSky.js';
import { NORTHERN_STARS, STAR_LIMIT } from './clockStars.js';

// The dial stands this far in front of the plane the movement is built on.
const DIAL = 0.02;

// The meridian through the middle of Minnesota, in degrees east of Greenwich
// (the state's geographic centre is at 94.2 degrees west). The star chart
// turns to the sidereal time there.
const MERIDIAN = -94.2;

// ---------- textures from artwork ----------

function skin(canvas, colour = false) {
  const map = new CanvasTexture(canvas);
  if (colour) map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// The material of a dial drawn by clockDial.js: colour, how it takes the
// light, which way its grain runs, and what on it glows.
function dialMaterial(art, { glow = 1 } = {}) {
  const surface = skin(art.surface);
  const material = new MeshPhysicalMaterial({
    map: skin(art.color, true),
    roughness: 1,
    metalness: 1,
    roughnessMap: surface,
    metalnessMap: surface,
  });
  if (art.grain) {
    material.anisotropy = 1;
    material.anisotropyMap = skin(art.grain);
  }
  if (art.coat) {
    material.clearcoat = art.coat;
    material.clearcoatRoughness = 0.07;
  }
  if (art.sheen !== undefined) material.specularIntensity = art.sheen;
  if (art.lume) {
    material.emissive.set(0xffffff);
    material.emissiveMap = skin(art.lume, true);
    material.emissiveIntensity = glow;
  }
  return material;
}

// A soft round glow, added to whatever is under it.
let blob = null;
function glowMap() {
  if (!blob) {
    blob = document.createElement('canvas');
    blob.width = 64;
    blob.height = 64;
    const ctx = blob.getContext('2d');
    const grade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grade.addColorStop(0, 'rgba(255,255,255,1)');
    grade.addColorStop(0.45, 'rgba(255,255,255,0.5)');
    grade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, 64, 64);
  }
  const map = new CanvasTexture(blob);
  map.colorSpace = SRGBColorSpace;
  map.minFilter = LinearFilter;
  map.generateMipmaps = false;
  return map;
}

function glow(colour, width, height, strength = 0.55) {
  return new Mesh(
    new PlaneGeometry(width, height),
    new MeshBasicMaterial({
      map: glowMap(),
      color: colour,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
      opacity: strength,
    }),
  );
}

// ---------- a skeleton's chapter ring ----------

// The two rings a skeleton can wear. `champagne` is the ring of the brass
// skeleton clock, to the digit.
const RING = {
  champagne: {
    ring: { color: 0xcfc6b0, metalness: 0.35, roughness: 0.62, bump: 0.35 },
    lip: 'brass',
    hour: { radius: 0.845, length: 0.12, width: 0.024, tall: 0.016 },
    quarter: { length: 0.15, width: 0.034 },
    minute: { radius: 0.935, length: 0.03, width: 0.006 },
  },
  black: {
    ring: { color: 0x1b1c20, metalness: 0.5, roughness: 0.7, bump: 0.3 },
    lip: 'roseGold',
    hour: { radius: 0.918, length: 0.078, width: 0.04, tall: 0.014 },
    quarter: { length: 0.078, width: 0.062 },
    minute: { radius: 0.93, length: 0.034, width: 0.009 },
  },
};

const millis = (value) => Math.round(value * 1000) / 1000;

export function buildChapterRing(style, plan) {
  const group = new Group();
  const { inner, outer } = plan.ring;
  const cut = RING[style.dial.ring] || RING.champagne;
  const lumed = style.markers.finish === 'lume';

  // The shade the ring throws down into the movement.
  const shadeMap = texture(128, (ctx, size) => {
    const grade = ctx.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size / 2);
    grade.addColorStop(0, 'rgba(0,0,0,0)');
    grade.addColorStop(0.72, 'rgba(0,0,0,0.12)');
    grade.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, size, size);
  });
  shadeMap.colorSpace = SRGBColorSpace;
  const shade = new Mesh(
    new CircleGeometry(millis(inner + 0.01), 96),
    new MeshBasicMaterial({ map: shadeMap, transparent: true, depthWrite: false, toneMapped: false }),
  );
  shade.position.z = 0.012;
  group.add(shade);

  const grainMap = graining();
  const silvered = new MeshStandardMaterial({
    color: cut.ring.color,
    metalness: cut.ring.metalness,
    roughness: cut.ring.roughness,
    roughnessMap: grainMap,
    bumpMap: grainMap,
    bumpScale: cut.ring.bump,
  });
  const ring = cast(new Mesh(new RingGeometry(inner, outer, 128, 1), silvered), false);
  ring.position.z = DIAL;
  group.add(ring);
  const lip = cast(new Mesh(new RingGeometry(millis(inner - 0.015), millis(inner + 0.005), 128, 1), metal(cut.lip)), false);
  lip.position.z = 0.022;
  group.add(lip);

  const hourMetal = lumed ? finish(style.markers.frame || 'steel') : style.markers.finish === 'blued' ? bluedSteel() : finish(style.markers.finish);
  const paint = lumed ? lumePaint(style.lume) : null;
  const ink = lumed ? new MeshStandardMaterial({ color: 0xe9e7df, metalness: 0, roughness: 0.7 }) : printInk();
  for (let i = 0; i < 60; i += 1) {
    const angle = (i / 60) * TAU;
    const hour = i % 5 === 0;
    const quarter = i % 15 === 0;
    const length = quarter ? cut.quarter.length : hour ? cut.hour.length : cut.minute.length;
    const width = quarter ? cut.quarter.width : hour ? cut.hour.width : cut.minute.width;
    const bar = new Shape();
    bar.moveTo(-width / 2, -length / 2);
    bar.lineTo(width / 2, -length / 2);
    bar.lineTo(width / 2, length / 2);
    bar.lineTo(-width / 2, length / 2);
    const mesh = cast(new Mesh(hour ? extrude(bar, cut.hour.tall, 0.004) : extrude(bar, 0.003, 0), hour ? hourMetal : ink), hour);
    const radius = hour ? cut.hour.radius : cut.minute.radius;
    mesh.position.set(Math.sin(angle) * radius, Math.cos(angle) * radius, 0.024);
    mesh.rotation.z = -angle;
    group.add(mesh);
    if (hour && paint) {
      // A luminous block let into the top of each hour marker.
      const block = new Mesh(new PlaneGeometry(width - 0.012, length - 0.014), paint);
      block.position.z = cut.hour.tall + 0.0046;
      mesh.add(block);
      const halo = glow((LUME[style.lume] || LUME.blue).glow, width * 3.4, length * 2.6, 0.5);
      halo.position.z = -0.003;
      mesh.add(halo);
    }
  }
  return { group, set: null };
}

// ---------- a solid dial ----------

// A disc with a round hole in it, carrying the same artwork as a whole one.
function pierced({ x, y, radius }) {
  const shape = new Shape();
  shape.absarc(0, 0, FACE, 0, TAU, false);
  const hole = new Path();
  hole.absarc(x, y, radius, 0, TAU, true);
  shape.holes.push(hole);
  const geometry = new ShapeGeometry(shape, 64);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / (FACE * 2) + 0.5, position.getY(i) / (FACE * 2) + 0.5);
  }
  return geometry;
}

// A polished rim turned for a round opening in the dial, with a wall that
// runs down into it. It stands no higher than `rise`, so the hour hand
// passes over it.
function rim(radius, tone, depth = 0.04, rise = 0.012) {
  const profile = [
    [radius - 0.012, -depth],
    [radius - 0.008, rise * 0.6],
    [radius + 0.006, rise],
    [radius + 0.024, rise * 0.7],
    [radius + 0.03, 0.001],
  ].map(([px, py]) => new Vector2(px, py));
  const geometry = new LatheGeometry(profile, 96);
  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  const material = metal(tone);
  material.side = DoubleSide;
  return cast(new Mesh(geometry, material));
}

export function buildDial(style, plan) {
  const group = new Group();
  const art = paintDial(style);
  const tone = LUME[style.lume] || LUME.blue;
  const dial = cast(
    new Mesh(plan.window ? pierced(plan.window) : new CircleGeometry(FACE, 128), dialMaterial(art, { glow: tone.power })),
    Boolean(plan.window),
  );
  dial.position.z = DIAL;
  group.add(dial);

  if (art.halo) {
    // The light the luminous printing throws round itself.
    const map = new CanvasTexture(art.halo);
    map.colorSpace = SRGBColorSpace;
    const halo = new Mesh(
      new CircleGeometry(FACE, 64),
      new MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.5 * tone.power }),
    );
    halo.position.z = DIAL + 0.0025;
    group.add(halo);
  }

  if (plan.window) {
    // An open heart: a polished rim round the window, and the shade the dial
    // throws down onto the movement inside it.
    const { x, y, radius } = plan.window;
    const edge = rim(radius, style.case.metal === 'blasted' ? 'steel' : style.case.metal);
    edge.position.set(x, y, DIAL);
    group.add(edge);
    const shadeMap = texture(128, (ctx, size) => {
      const grade = ctx.createRadialGradient(size * 0.56, size * 0.58, size * 0.24, size / 2, size / 2, size / 2);
      grade.addColorStop(0, 'rgba(0,0,0,0)');
      grade.addColorStop(0.7, 'rgba(0,0,0,0.2)');
      grade.addColorStop(1, 'rgba(0,0,0,0.72)');
      ctx.fillStyle = grade;
      ctx.fillRect(0, 0, size, size);
    });
    shadeMap.colorSpace = SRGBColorSpace;
    const shade = new Mesh(
      new CircleGeometry(radius, 64),
      new MeshBasicMaterial({ map: shadeMap, transparent: true, depthWrite: false, toneMapped: false }),
    );
    shade.position.set(x, y, DIAL - 0.012);
    group.add(shade);
  }

  // What on this dial moves with the sky, if anything.
  const turning = [];

  if (plan.sky) {
    // The stars that never set over Minnesota, on a disc that turns with the
    // sky: once round in a sidereal day.
    const chart = paintSky(NORTHERN_STARS, { radius: plan.sky.radius, limit: STAR_LIMIT });
    const surface = skin(chart.surface);
    const sky = cast(
      new Mesh(
        new CircleGeometry(plan.sky.radius, 96),
        new MeshPhysicalMaterial({ map: skin(chart.color, true), roughness: 1, metalness: 1, roughnessMap: surface, metalnessMap: surface, specularIntensity: 0.4 }),
      ),
      false,
    );
    sky.position.z = DIAL + 0.0012;
    group.add(sky);
    const fillet = rim(plan.sky.radius + 0.004, 'steel', 0.002, 0.009);
    fillet.position.z = DIAL;
    group.add(fillet);
    turning.push((date) => {
      sky.rotation.z = siderealTurn(date, MERIDIAN) * TAU;
    });
  }

  if (plan.moon) {
    // The Moon, in a round window: a disc lit from the side the Sun is on, so
    // the edge of the light falls where it does on the real one tonight.
    const { x, y, radius } = plan.moon;
    const map = new CanvasTexture(paintMoon());
    map.colorSpace = SRGBColorSpace;
    const moon = new Mesh(
      new CircleGeometry(radius, 64),
      new ShaderMaterial({
        uniforms: { uMap: { value: map }, uPhase: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vPlace;
          void main() {
            vPlace = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vPlace;
          uniform sampler2D uMap;
          uniform float uPhase;
          void main() {
            // Night sky round the Moon, a little lighter toward the lower
            // right where the window's own wall lets light in.
            vec3 colour = vec3(0.012, 0.022, 0.07);
            vec2 place = vPlace / 0.8;
            float reach = dot(place, place);
            if (reach < 1.0) {
              vec3 normal = vec3(place, sqrt(1.0 - reach));
              float angle = uPhase * 6.28318530718;
              // The Sun: behind the Moon when it is new, to the right as it
              // waxes (seen from the north), behind the viewer when it is full.
              vec3 sun = vec3(sin(angle), 0.0, -cos(angle));
              float day = smoothstep(-0.02, 0.07, dot(normal, sun));
              vec3 face = texture2D(uMap, place * 0.5 + 0.5).rgb;
              vec3 lit = face * (0.86 + 0.24 * normal.z);
              vec3 earthshine = face * vec3(0.045, 0.06, 0.1);
              colour = mix(earthshine, lit, day);
              // Soften the limb by a pixel.
              colour = mix(vec3(0.012, 0.022, 0.07), colour, smoothstep(1.0, 0.94, reach));
            }
            // The shade of the window's rim, cast in from the upper left.
            float lip = length(vPlace - vec2(0.14, -0.16));
            colour *= 1.0 - 0.6 * smoothstep(0.82, 1.18, lip);
            gl_FragColor = vec4(colour, 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    moon.position.set(x, y, DIAL + 0.003);
    group.add(moon);
    const edge = rim(radius, 'steel', 0.004, 0.01);
    edge.position.set(x, y, DIAL + 0.003);
    group.add(edge);
    turning.push((date) => {
      moon.material.uniforms.uPhase.value = moonPhase(date).turn;
    });
  }

  const set = turning.length ? (date) => turning.forEach((turn) => turn(date)) : null;
  return { group, set };
}

// ---------- applied markers ----------

// A faceted bar: a flat top over chamfered sides.
function bar(width, length, tall, chamfer) {
  const shape = new Shape();
  shape.moveTo(-width / 2 + chamfer, -length / 2 + chamfer);
  shape.lineTo(width / 2 - chamfer, -length / 2 + chamfer);
  shape.lineTo(width / 2 - chamfer, length / 2 - chamfer);
  shape.lineTo(-width / 2 + chamfer, length / 2 - chamfer);
  const geometry = extrude(shape, tall - chamfer, chamfer);
  geometry.translate(0, 0, chamfer);
  return geometry;
}

// A wedge with its point toward the centre, cut like a gem: two long facets
// meeting on a ridge, and a third closing the broad end.
function wedge(width, length, tall) {
  const half = width / 2;
  const tip = [0, -length / 2, 0];
  const left = [-half, length / 2, 0];
  const right = [half, length / 2, 0];
  const crest = [0, length / 2 - half * 0.9, tall];
  const faces = [
    [tip, right, crest],
    [tip, crest, left],
    [right, left, crest],
    [tip, left, right],
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(faces.flat(2), 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function buildMarkers(style, plan) {
  const group = new Group();
  const { markers } = style;
  if (markers.shape === 'none') return group;
  const lumed = markers.finish === 'lume';
  // Polished markers keep some of their own colour, so they never go black.
  const lift = darkDial(style) ? 0.24 : 0.14;
  const body = lumed ? finish(markers.frame || 'steel', lift) : METALS.includes(markers.finish) ? lifted(markers.finish, lift) : finish(markers.finish);
  const paint = lumed ? lumePaint(style.lume) : null;
  const tone = LUME[style.lume] || LUME.blue;
  const { radius, length, width } = plan.markers;
  const skip = new Set(markers.skip || []);

  const set = (mesh, hour, reach = radius, lift = 0) => {
    const angle = (hour / 12) * TAU;
    mesh.position.set(Math.sin(angle) * reach, Math.cos(angle) * reach, DIAL + lift);
    mesh.rotation.z = -angle;
    group.add(mesh);
    return mesh;
  };
  // A luminous filling on top of a marker, and the light round it.
  const fill = (mesh, geometry, top, wide, tall) => {
    const lume = new Mesh(geometry, paint);
    lume.position.z = top + 0.0008;
    mesh.add(lume);
    const halo = glow(tone.glow, wide * 2.5, tall * 2.1, 0.5 * tone.power);
    halo.position.z = 0.003;
    mesh.add(halo);
  };

  for (let hour = 1; hour <= 12; hour += 1) {
    if (skip.has(hour)) continue;
    const quarter = hour % 3 === 0;

    if (markers.shape === 'wedges') {
      const wide = hour === 12 ? width * 1.5 : quarter ? width * 1.2 : width;
      set(cast(new Mesh(wedge(wide, length, 0.03), body)), hour);
    } else if (markers.shape === 'dots') {
      if (hour === 12 && markers.twelve === 'triangle') {
        // A triangle at twelve, so the dial can be read in the dark.
        const shape = new Shape();
        const half = width * 1.22;
        const tall = length * 1.12;
        shape.moveTo(-half, tall / 2);
        shape.lineTo(half, tall / 2);
        shape.lineTo(0, -tall / 2);
        const frame = extrude(shape, 0.008, 0.004);
        frame.translate(0, 0, 0.004);
        const mesh = set(cast(new Mesh(frame, body)), hour);
        if (paint) {
          const inner = new Shape();
          const inset = 0.011;
          inner.moveTo(-half + inset * 1.7, tall / 2 - inset);
          inner.lineTo(half - inset * 1.7, tall / 2 - inset);
          inner.lineTo(0, -tall / 2 + inset * 2.1);
          fill(mesh, new ShapeGeometry(inner), 0.016, half * 2, tall);
        }
      } else if (quarter && markers.quarters === 'bars') {
        const mesh = set(cast(new Mesh(bar(width * 0.82, length * 1.12, 0.016, 0.004), body)), hour);
        if (paint) fill(mesh, new PlaneGeometry(width * 0.82 - 0.02, length * 1.12 - 0.02), 0.016, width, length);
      } else if (paint) {
        const size = width / 2;
        const frame = cast(new Mesh(new CylinderGeometry(size, size + 0.003, 0.016, 40), body));
        frame.rotation.x = Math.PI / 2;
        const holder = new Group();
        frame.position.z = 0.008;
        holder.add(frame);
        set(holder, hour);
        fill(holder, new CircleGeometry(size - 0.009, 40), 0.016, size * 2, size * 2);
      } else {
        // A polished bead.
        const bead = cast(new Mesh(new SphereGeometry(width * 0.42, 32, 16, 0, TAU, 0, Math.PI / 2), body));
        bead.rotation.x = Math.PI / 2;
        const holder = new Group();
        holder.add(bead);
        set(holder, hour, radius + 0.03);
      }
    } else {
      // Batons, the one at twelve doubled so the dial has a top.
      const wide = quarter ? width * 1.18 : width;
      const make = (offset) => {
        const mesh = cast(new Mesh(bar(wide, length, 0.02, lumed ? 0.004 : wide * 0.3), body));
        const angle = (hour / 12) * TAU;
        set(mesh, hour);
        mesh.position.x += Math.cos(angle) * offset;
        mesh.position.y -= Math.sin(angle) * offset;
        if (paint) fill(mesh, new PlaneGeometry(wide - 0.017, length - 0.02), 0.02, wide, length);
      };
      if (hour === 12) {
        make(-wide * 0.72);
        make(wide * 0.72);
      } else {
        make(0);
      }
    }
  }
  return group;
}

// ---------- a diver's bezel insert ----------

export function buildInsert(style, seat) {
  const art = paintInsert(style, seat);
  const profile = [new Vector2(seat.inner, seat.z[0]), new Vector2(seat.outer, seat.z[1])];
  const geometry = new LatheGeometry(profile, 192);
  geometry.rotateX(Math.PI / 2);
  // The artwork is drawn flat, looking down the axis.
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / (art.extent * 2) + 0.5, position.getY(i) / (art.extent * 2) + 0.5);
  }
  const tone = LUME[style.lume] || LUME.blue;
  const material = dialMaterial({ ...art, coat: 0 }, { glow: tone.power * 1.2 });
  material.side = DoubleSide;
  const group = new Group();
  group.add(cast(new Mesh(geometry, material), false));
  // The pip's own light.
  const pip = glow(tone.glow, 0.17, 0.17, 0.55 * tone.power);
  pip.position.set(0, (seat.inner + seat.outer) / 2 + (seat.outer - seat.inner) * 0.14, Math.max(seat.z[0], seat.z[1]) + 0.004);
  group.add(pip);
  return group;
}
