// The toy grid world behind Plate 1, and the textbook procedure that solves it:
// value iteration. Everything here is computed in the reader's browser from the
// few numbers in this file. None of it is company data, and none of it says
// anything about how Elevator11 produces a task.
//
// The world is a lattice of cells. An agent in a cell picks one of four moves.
// Nine times in ten it goes where it meant to; otherwise it slides to one side.
// A move into a wall or off the edge leaves it where it was. Two cells pay a
// reward and end the episode. A reward that is `n` moves away is worth
// `discount ** n` of its face value, so a small reward nearby can beat a large
// one far off.

export const WORLD = {
  cols: 54,
  rows: 36,
  discount: 0.95,
  slip: 0.1,
  // A run has settled when no value moves by more than this in a sweep.
  tolerance: 0.001,
  limit: 240,
};

// Walls, as runs of blocked cells: [x0, z0, x1, z1], both ends included.
// x counts east from the west edge, z counts south from the north edge.
export const WALLS = [
  [26, 5, 26, 26],
  [32, 17, 49, 17],
  [13, 20, 21, 20],
];

export const LARGE = { x: 44, z: 7, value: 1 };
export const SMALL = { x: 9, z: 24, value: 0.5, cut: 0.2 };
// What the reader may set the smaller reward to on the plate.
export const DIAL = { min: 0.1, max: 0.9, step: 0.01 };
export const START = { x: 17, z: 14 };

// Moves, clockwise from north, so that (a + 1) % 4 and (a + 3) % 4 are the two
// sideways slides of move a.
const DX = [0, 1, 0, -1];
const DZ = [-1, 0, 1, 0];

export function createWorld() {
  const { cols, rows } = WORLD;
  const count = cols * rows;
  const wall = new Uint8Array(count);
  for (const [x0, z0, x1, z1] of WALLS) {
    for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) wall[z * cols + x] = 1;
  }
  // next[cell * 4 + move]: where that move lands. A blocked move lands where it began.
  const next = new Int32Array(count * 4);
  const states = [];
  for (let z = 0; z < rows; z += 1) {
    for (let x = 0; x < cols; x += 1) {
      const cell = z * cols + x;
      if (!wall[cell]) states.push(cell);
      for (let move = 0; move < 4; move += 1) {
        const nx = x + DX[move];
        const nz = z + DZ[move];
        const open = nx >= 0 && nx < cols && nz >= 0 && nz < rows && !wall[nz * cols + nx];
        next[cell * 4 + move] = open ? nz * cols + nx : cell;
      }
    }
  }
  return { cols, rows, count, wall, next, states: Int32Array.from(states), cell: (x, z) => z * cols + x };
}

// What each of the four moves is worth from `cell`, given the values of the
// cells it can land in.
function worth(world, values, cell, out) {
  const { next } = world;
  const keep = 1 - WORLD.slip;
  const side = WORLD.slip / 2;
  const base = cell * 4;
  for (let move = 0; move < 4; move += 1) {
    out[move] =
      WORLD.discount *
      (keep * values[next[base + move]] +
        side * values[next[base + ((move + 1) & 3)]] +
        side * values[next[base + ((move + 3) & 3)]]);
  }
  return out;
}

// Value iteration. `rewards` is a list of { cell, value }. One sweep replaces
// every cell's value with the worth of its best move, all from the values of
// the sweep before (a Bellman backup of every state). `from` starts the run
// from an earlier answer instead of from zero.
//
// Returns every sweep, so the plate can replay them:
//   sweeps[k]   the values after k sweeps
//   change[k]   the largest change any value made in sweep k (change[0] is 0)
//   heat[k]     for each cell, how much of its own largest step it took going
//               from sweep k to k + 1 (0 to 1)
//   lean[k]     for each cell, the direction its move values favour after k
//               sweeps, as an angle, or NaN while they favour none
export function solve(world, rewards, from = null) {
  const { count, wall } = world;
  const fixed = new Float64Array(count).fill(Number.NaN);
  for (const reward of rewards) fixed[reward.cell] = reward.value;

  let current = new Float64Array(count);
  if (from) current.set(from);
  for (const reward of rewards) current[reward.cell] = reward.value;

  const sweeps = [Float32Array.from(current)];
  const change = [0];
  const exact = [current];
  const q = new Float64Array(4);
  for (let k = 0; k < WORLD.limit; k += 1) {
    const after = new Float64Array(count);
    let largest = 0;
    for (let cell = 0; cell < count; cell += 1) {
      if (wall[cell]) continue;
      if (!Number.isNaN(fixed[cell])) {
        after[cell] = fixed[cell];
        continue;
      }
      worth(world, current, cell, q);
      const best = Math.max(q[0], q[1], q[2], q[3]);
      after[cell] = best;
      largest = Math.max(largest, Math.abs(best - current[cell]));
    }
    current = after;
    exact.push(after);
    sweeps.push(Float32Array.from(after));
    change.push(largest);
    if (largest < WORLD.tolerance) break;
  }

  const steps = sweeps.length - 1;
  // Each cell's largest single step, so a far cell's small rise shows as
  // clearly as a near cell's large one. The floor keeps a cell that barely
  // moves at all from lighting up.
  const reach = new Float32Array(count);
  for (let cell = 0; cell < count; cell += 1) {
    let top = 0;
    let most = 0;
    for (let k = 0; k <= steps; k += 1) {
      top = Math.max(top, exact[k][cell]);
      if (k < steps) most = Math.max(most, Math.abs(exact[k + 1][cell] - exact[k][cell]));
    }
    reach[cell] = Math.max(most, top * 0.04, 1e-9);
  }
  const heat = [];
  for (let k = 0; k < steps; k += 1) {
    const row = new Float32Array(count);
    for (let cell = 0; cell < count; cell += 1) {
      row[cell] = Math.abs(exact[k + 1][cell] - exact[k][cell]) / reach[cell];
    }
    heat.push(row);
  }

  const lean = exact.map((values) => {
    const row = new Float32Array(count).fill(Number.NaN);
    for (let cell = 0; cell < count; cell += 1) {
      if (wall[cell] || !Number.isNaN(fixed[cell])) continue;
      worth(world, values, cell, q);
      const east = q[1] - q[3];
      const south = q[2] - q[0];
      if (Math.hypot(east, south) > 1e-12) row[cell] = Math.atan2(south, east);
    }
    return row;
  });

  return { sweeps, change, heat, lean, steps, final: current, rewards };
}

// A small seeded random source, so the episode is the same on every visit.
function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One episode: the agent starts at `start` and always picks the move the
// settled values rate highest. The slips are drawn from the seeded source.
// Returns the cells it stood on, first to last, and the reward it reached.
export function episode(world, run, start, seed) {
  const { next } = world;
  const ends = new Map(run.rewards.map((reward) => [reward.cell, reward.value]));
  const pick = random(seed);
  const q = new Float64Array(4);
  const path = [start];
  let cell = start;
  for (let step = 0; step < 400 && !ends.has(cell); step += 1) {
    worth(world, run.final, cell, q);
    let move = 0;
    for (let other = 1; other < 4; other += 1) if (q[other] > q[move]) move = other;
    const roll = pick();
    const taken = roll < 1 - WORLD.slip ? move : roll < 1 - WORLD.slip / 2 ? (move + 1) & 3 : (move + 3) & 3;
    cell = next[cell * 4 + taken];
    path.push(cell);
  }
  return { path, reward: ends.has(cell) ? ends.get(cell) : null };
}

// The world, and a way to ask it a question: `answer(value, from)` sets the
// smaller reward to `value`, solves the grid (from an earlier answer when one
// is given, so the plate can carry on from what it is showing), and runs one
// episode through the result.
//
// `acts` are the two answers the plate plays by itself, one after the other:
// the world as given, then the same world with the smaller reward cut.
export function createStudy() {
  const world = createWorld();
  const large = { cell: world.cell(LARGE.x, LARGE.z), value: LARGE.value };
  const small = world.cell(SMALL.x, SMALL.z);
  const start = world.cell(START.x, START.z);
  const answer = (value, from = null) => {
    const run = solve(world, [large, { cell: small, value }], from);
    return { run, small: value, trip: episode(world, run, start, 11) };
  };
  const first = answer(SMALL.value);
  const second = answer(SMALL.cut, first.run.final);
  return { world, start, large: large.cell, small, acts: [first, second], answer };
}

// Level curves of a field sampled on the lattice, by marching squares. Calls
// emit(x0, z0, x1, z1) for each piece, in lattice units. A square with a
// corner in `skip` is left out, so curves stop at walls.
export function contour(field, cols, rows, skip, level, emit) {
  for (let z = 0; z < rows - 1; z += 1) {
    for (let x = 0; x < cols - 1; x += 1) {
      const i = z * cols + x;
      if (skip[i] || skip[i + 1] || skip[i + cols] || skip[i + cols + 1]) continue;
      const a = field[i];
      const b = field[i + 1];
      const c = field[i + cols + 1];
      const d = field[i + cols];
      const kind = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
      if (kind === 0 || kind === 15) continue;
      // Where the level crosses each side of the square: north, east, south, west.
      const nx = x + (level - a) / (b - a);
      const ez = z + (level - b) / (c - b);
      const sx = x + (level - d) / (c - d);
      const wz = z + (level - a) / (d - a);
      switch (kind) {
        case 1:
        case 14:
          emit(x, wz, nx, z);
          break;
        case 2:
        case 13:
          emit(nx, z, x + 1, ez);
          break;
        case 4:
        case 11:
          emit(x + 1, ez, sx, z + 1);
          break;
        case 8:
        case 7:
          emit(sx, z + 1, x, wz);
          break;
        case 3:
        case 12:
          emit(x, wz, x + 1, ez);
          break;
        case 6:
        case 9:
          emit(nx, z, sx, z + 1);
          break;
        default: {
          // A saddle: the middle of the square decides which corners join.
          const high = (a + b + c + d) / 4 > level;
          if ((kind === 5) === high) {
            emit(x, wz, sx, z + 1);
            emit(nx, z, x + 1, ez);
          } else {
            emit(x, wz, nx, z);
            emit(x + 1, ez, sx, z + 1);
          }
        }
      }
    }
  }
}
