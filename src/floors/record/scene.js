import { Group } from 'three';
import { dots, lines } from '../../shared/stage/kit.js';
import { MAP_DEPTH, MAP_FAN, MAP_LINES, MAP_LINKS, MAP_ROWS, MAP_STEP, MAP_TABLES } from './map.js';

// The record itself, as dots: one for every row. The roles stand in a line;
// the results of each stand under it in columns of MAP_DEPTH, joined to it by
// hairlines; the other tables follow. The rows the last answer came from are
// lit, and a query that has just run sweeps across the tables it read.
//
// Lengths are in CSS pixels. The camera sits where one unit at the plane of
// the dots is one pixel, so each table meets the name the page sets beside
// it: both are placed from MAP_LINES.
//
// A page can ask for the whole figure larger by setting --rec-map-scale on
// the stage (the floor's first page does): every length here is multiplied by
// it, and the page multiplies the places of the names by the same.

const COUNT = MAP_ROWS.length;
const placesOf = (line) => MAP_ROWS.flatMap((entry, place) => (entry.line === line ? [place] : []));
const ROLES = placesOf(0);
// The tables that hang off nothing: skills, credentials, testimonials.
const OTHERS = MAP_TABLES.slice(2).map((table, at) => placesOf(at + 2));

const inColumns = (places) => {
  const columns = [];
  for (let at = 0; at < places.length; at += MAP_DEPTH) columns.push(places.slice(at, at + MAP_DEPTH));
  return columns;
};
// Each role with its results under it, in table order. A result that points at
// no role would stand in a last block of its own.
const BLOCKS = ROLES.map((role) => ({
  role,
  columns: inColumns(MAP_LINKS.filter((link) => link[1] === role).map((link) => link[0])),
}));
const LOOSE = placesOf(1).filter((place) => !MAP_LINKS.some((link) => link[0] === place));
if (LOOSE.length > 0) BLOCKS.push({ role: null, columns: inColumns(LOOSE) });
// One hairline from a role to the top of each column of its results.
const FANS = BLOCKS.flatMap((block) => (block.role === null ? [] : block.columns.map((column) => ({ role: block.role, column }))));

// In sixteenths of a rem. With the names: where the dots begin, clear of the
// longest name, and the room kept at the far edge for a glow.
const WIDE_FROM = 64;
const WIDE_LEFT = 94;
const WIDE_RIGHT = 8;
const WIDE_DOT = 4.2;
const WIDE_EYE = 180;
// Without them (a phone): everything in one band, each table in columns. The
// stage reaches TIGHT_BLEED past the text's edge (record.css pulls it out by
// the same half rem), so the glow round the first dot is not cut off.
const TIGHT_PITCH = 6;
const TIGHT_FAN = 7;
const TIGHT_BLEED = 8;
const TIGHT_PAD = 3;
const TIGHT_DOT = 4;
const TIGHT_EYE = 320;
// Space between one role's results and the next, and before each other table,
// in columns.
const BLOCK_GAP = 0.8;
const TABLE_GAP = 1.6;
// A dot never grows past this share of the distance to its neighbour.
const DOT_FILL = 0.72;

// How strong the light running up a hairline is, and how often it passes: a
// glint now and then at rest, a steady beat once both ends are in the answer.
const REST_PULSE = 0.4;
const REST_SPEED = 0.11;
const LIVE_PULSE = 0.45;
const LIVE_SPEED = 0.4;
// How far a table drifts toward and away from the eye.
const DRIFT = 3;

const rem = () => (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;

export default function figure(context) {
  const { scene, camera, size, pointer, color, host } = context;
  const scale = () => {
    const asked = parseFloat(getComputedStyle(host).getPropertyValue('--rec-map-scale'));
    return Number.isFinite(asked) && asked > 0 ? asked : 1;
  };

  // A row the query did not touch, one it read, one the answer came from, and
  // the blink as a running query passes over a row.
  const dim = color('--rec-line-2', '#c7ced6');
  const read = color('--rec-muted', '#56606b').lerp(dim, 0.45);
  const lit = color('--rec-accent', '#1a5dc2');
  const swept = color('--rec-ink-2', '#333b44');
  const [dimRgb, readRgb, litRgb, sweptRgb] = [dim, read, lit, swept].map((tint) => tint.toArray());

  const group = new Group();
  scene.add(group);

  // Each dot's place on the plane, from the middle of the figure.
  const home = new Float32Array(COUNT * 2);
  // How far across the figure a dot is: the order a sweep reaches them in.
  const along = new Float32Array(COUNT);
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT).fill(1);
  const halos = new Float32Array(COUNT);

  const fanPoints = new Float32Array(FANS.length * 6);
  const restAlpha = new Float32Array(FANS.length * 2).fill(1);
  const liveAlpha = new Float32Array(FANS.length * 2);
  // Light on a hairline runs from the results up to the role.
  const fanT = new Float32Array(FANS.length * 2);
  FANS.forEach((fan, at) => {
    fanT[at * 2] = at * 0.37;
    fanT[at * 2 + 1] = at * 0.37 + 1;
  });

  const rest = lines({
    positions: fanPoints,
    alphas: restAlpha,
    t: fanT,
    color: read,
    pulseColor: swept,
    opacity: 0.6,
    speed: REST_SPEED,
    sharp: 5,
  });
  const live = lines({
    positions: fanPoints,
    alphas: liveAlpha,
    t: fanT,
    color: lit,
    pulseColor: color('--rec-accent-dark', '#164ea3'),
    opacity: 0.55,
    speed: LIVE_SPEED,
    sharp: 3,
  });
  const halo = dots({ positions, sizes: halos, color: lit, soft: 1, opacity: 0.22 });
  const cloud = dots({ positions, colors, sizes });
  [rest, live, halo, cloud].forEach((object, order) => {
    object.renderOrder = order;
    group.add(object);
  });

  // What each dot is showing now, what it is heading for, and what the last
  // query will set it to once its sweep arrives.
  const level = new Float32Array(COUNT);
  const tone = new Float32Array(COUNT);
  const goalLevel = new Float32Array(COUNT);
  const goalTone = new Float32Array(COUNT);
  const nextLevel = new Float32Array(COUNT);
  const nextTone = new Float32Array(COUNT);
  const wait = new Float32Array(COUNT);
  const sweeps = new Uint8Array(COUNT);
  const applied = new Uint8Array(COUNT);
  const flash = new Float32Array(COUNT);
  let unit = 1;
  let clock = 0;
  let ranAt = 0;

  function plan(answer) {
    const rows = new Set(answer.rows);
    const even = !answer.ran || answer.tables.length === 0;
    for (let i = 0; i < COUNT; i += 1) {
      const inTable = answer.tables.includes(MAP_ROWS[i].table);
      nextLevel[i] = rows.has(i) ? 1 : 0;
      nextTone[i] = even || inTable ? 1 : 0;
      sweeps[i] = inTable ? 1 : 0;
      wait[i] = inTable ? 0.03 + 0.42 * along[i] : 0;
      applied[i] = 0;
    }
    ranAt = clock;
  }

  function arrange() {
    unit = rem() * scale();
    const { width, height } = size;
    const wide = height >= WIDE_FROM * unit;
    const x = new Float32Array(COUNT);
    const y = new Float32Array(COUNT);

    // The roles in a line, each over the middle of its own columns of results.
    // Returns where the last column stands.
    const stand = (from, rolesAt, rowsAt, across, down) => {
      let cursor = from;
      BLOCKS.forEach((block, at) => {
        const columns = Math.max(1, block.columns.length);
        block.columns.forEach((column, c) =>
          column.forEach((place, k) => {
            x[place] = cursor + c * across;
            y[place] = rowsAt + k * down;
          }),
        );
        if (block.role !== null) {
          x[block.role] = cursor + ((columns - 1) * across) / 2;
          y[block.role] = rolesAt;
        }
        cursor += (columns - 1) * across;
        if (at < BLOCKS.length - 1) cursor += (1 + BLOCK_GAP) * across;
      });
      return cursor;
    };
    // From the first column of results to the last, counted in columns.
    const reach = BLOCKS.reduce((sum, block) => sum + Math.max(1, block.columns.length), 0) - 1 + (BLOCKS.length - 1) * BLOCK_GAP;

    let pitch;
    if (wide) {
      const step = MAP_STEP * 16 * unit;
      const left = WIDE_LEFT * unit;
      const room = width - left - WIDE_RIGHT * unit;
      const lineAt = (line) => height / 2 + MAP_LINES[line] * 16 * unit;
      pitch = Math.min(step, room / Math.max(1, reach));
      stand(left, lineAt(0), lineAt(0) + MAP_FAN * 16 * unit, pitch, step);
      OTHERS.forEach((table, at) => {
        const across = Math.min(pitch, room / Math.max(1, table.length - 1));
        table.forEach((place, j) => {
          x[place] = left + j * across;
          y[place] = lineAt(at + 2);
        });
      });
    } else {
      const beside = OTHERS.map((table) => Math.ceil(table.length / MAP_DEPTH));
      const more = beside.reduce((sum, columns) => sum + columns + TABLE_GAP, 0);
      const left = (TIGHT_BLEED + TIGHT_PAD) * unit;
      const room = width - left - TIGHT_BLEED * unit;
      pitch = Math.min(TIGHT_PITCH * unit, room / Math.max(1, reach + more));
      const fan = TIGHT_FAN * unit;
      const rolesAt = (height - fan - (MAP_DEPTH - 1) * pitch) / 2;
      let cursor = stand(left, rolesAt, rolesAt + fan, pitch, pitch);
      OTHERS.forEach((table, at) => {
        cursor += (1 + TABLE_GAP) * pitch;
        table.forEach((place, j) => {
          x[place] = cursor + Math.floor(j / MAP_DEPTH) * pitch;
          y[place] = rolesAt + fan + (j % MAP_DEPTH) * pitch;
        });
        cursor += (beside[at] - 1) * pitch;
      });
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < COUNT; i += 1) {
      minX = Math.min(minX, x[i]);
      maxX = Math.max(maxX, x[i]);
      minY = Math.min(minY, y[i]);
      maxY = Math.max(maxY, y[i]);
    }
    const middleX = (minX + maxX) / 2;
    const middleY = (minY + maxY) / 2;
    for (let i = 0; i < COUNT; i += 1) {
      home[i * 2] = x[i] - middleX;
      home[i * 2 + 1] = middleY - y[i];
      along[i] = (x[i] - minX) / Math.max(1, maxX - minX);
    }
    group.position.set(middleX - width / 2, height / 2 - middleY, 0);

    // The eye stands a set distance back, whatever shape the stage is, so depth
    // nudges a dot by the same small amount in a band as in a panel. The lens
    // follows from that: one unit on the plane of the dots is one CSS pixel.
    const distance = (wide ? WIDE_EYE : TIGHT_EYE) * unit;
    camera.fov = (Math.atan(height / 2 / distance) * 360) / Math.PI;
    camera.near = 1;
    camera.far = distance * 3;
    camera.position.set(0, 0, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    const dot = Math.min((wide ? WIDE_DOT : TIGHT_DOT) * unit, pitch * DOT_FILL);
    [cloud, halo].forEach((object) => {
      object.material.uniforms.uRef.value = distance;
      object.material.uniforms.uPixelRatio.value = size.dpr;
    });
    cloud.material.uniforms.uSize.value = dot;
    halo.material.uniforms.uSize.value = dot * (wide ? 3.1 : 2.6);
  }

  arrange();
  plan(context.params);

  return {
    still: 0,
    resize: arrange,
    setParams: plan,
    update(time, delta) {
      clock = time;
      // A frame drawn while the stage is not running shows the settled answer.
      const settle = delta === 0;
      const ease = settle ? 1 : 1 - Math.exp(-delta * 13);
      const fade = settle ? 0 : Math.exp(-delta * 7);
      const frozen = context.reduced;

      for (let i = 0; i < COUNT; i += 1) {
        if (!applied[i] && (settle || time - ranAt >= wait[i])) {
          applied[i] = 1;
          goalLevel[i] = nextLevel[i];
          goalTone[i] = nextTone[i];
          if (!settle && sweeps[i]) flash[i] = 1;
        }
        level[i] += (goalLevel[i] - level[i]) * ease;
        tone[i] += (goalTone[i] - tone[i]) * ease;
        flash[i] *= fade;

        // A whole table moves together, so its dots keep their spacing.
        const { line } = MAP_ROWS[i];
        positions[i * 3] = home[i * 2];
        positions[i * 3 + 1] = home[i * 2 + 1];
        positions[i * 3 + 2] = frozen ? 0 : Math.sin(time * 0.45 + line * 1.3) * DRIFT * unit;

        const blink = flash[i] * (1 - level[i]) * 0.55;
        for (let c = 0; c < 3; c += 1) {
          const base = dimRgb[c] + (readRgb[c] - dimRgb[c]) * tone[i];
          const shown = base + (litRgb[c] - base) * level[i];
          colors[i * 3 + c] = shown + (sweptRgb[c] - shown) * blink;
        }
        sizes[i] = 1 + level[i] * 0.16 + flash[i] * 0.18;
        halos[i] = level[i];
      }

      FANS.forEach((fan, at) => {
        // Lit when the role is in the answer and so is anything in the column.
        let under = 0;
        for (const place of fan.column) under = Math.max(under, level[place]);
        const joined = Math.min(level[fan.role], under);
        const ends = [fan.column[0], fan.role];
        for (let end = 0; end < 2; end += 1) {
          fanPoints.set(positions.subarray(ends[end] * 3, ends[end] * 3 + 3), at * 6 + end * 3);
          restAlpha[at * 2 + end] = 1 - joined;
          liveAlpha[at * 2 + end] = joined;
        }
      });

      [cloud, halo].forEach((object) => {
        object.geometry.attributes.position.needsUpdate = true;
        object.geometry.attributes.aSize.needsUpdate = true;
      });
      cloud.geometry.attributes.aColor.needsUpdate = true;
      [rest, live].forEach((object) => {
        object.geometry.attributes.position.needsUpdate = true;
        object.geometry.attributes.aAlpha.needsUpdate = true;
      });
      rest.material.uniforms.uTime.value = time;
      rest.material.uniforms.uPulse.value = frozen ? 0 : REST_PULSE;
      live.material.uniforms.uTime.value = time;
      live.material.uniforms.uPulse.value = frozen ? 0 : LIVE_PULSE;

      // The whole figure turns a degree or two, and leans toward the pointer.
      group.rotation.y = frozen ? 0 : Math.sin(time * 0.31) * 0.04 + pointer.x * 0.02;
    },
  };
}
