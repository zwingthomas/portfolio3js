// The made-up ground of the floor's backdrop, as plain numbers.
//
// Nothing here draws, and nothing here needs the drawing library: the page
// can ask where the contours and the gates run and sketch them at once, and
// the backdrop (backdrop.js) takes over when it has loaded. Both read this
// one description, so the sketch and the live ground are the same place.
//
// The surface is one formula, h = F(rho). rho is the distance from the
// minimum, stretched by a function of the angle, so it grows along every ray
// from the minimum: the minimum is the only place a descent can end, and every
// contour and every gate is a level set of rho that can be traced exactly.

const TAU = Math.PI * 2;

export const RADIUS = 5; // the disc of ground that is drawn, in world units
export const RISE = 3.2; // world height of one unit of the function
export const RIM = 0.985;
// The minimum sits a little toward the viewer, so the far wall rises behind
// it like the back of an amphitheatre.
export const FLOOR = { u: 0.03, v: 0.2 };

// Gates, outer to inner (scoped, tests written, the gate the supervisor runs),
// and the ring the landed tasks sit on.
export const GATES = [0.5, 0.345, 0.205];
export const SEATS = 0.112;

// Contours are drawn at every STEP of height.
export const STEP = 0.034;

export function rhoAt(r, angle) {
  return (
    r *
    (1 +
      0.11 * Math.cos(2 * angle + 0.6 + 0.9 * r) +
      0.06 * Math.cos(3 * angle - 1.1 - 1.6 * r) +
      0.028 * Math.cos(5 * angle + 2.3 + 2.2 * r))
  );
}

// Height as a function of rho: a bowl that flattens outward, with terraces.
export function heightOf(rho) {
  const bowl = (0.66 * rho * rho) / (1 + 0.32 * rho * rho);
  return bowl * (1 + 0.05 * Math.sin((TAU * rho) / 0.42 + 0.9));
}

export function rho(u, v) {
  const du = u - FLOOR.u;
  const dv = v - FLOOR.v;
  return rhoAt(Math.hypot(du, dv), Math.atan2(dv, du));
}

export const surface = (u, v) => heightOf(rho(u, v));

const EPSILON = 0.0008;
export function slope(u, v) {
  return [
    (surface(u + EPSILON, v) - surface(u - EPSILON, v)) / (2 * EPSILON),
    (surface(u, v + EPSILON) - surface(u, v - EPSILON)) / (2 * EPSILON),
  ];
}

// The point at a given rho along a given angle from the minimum.
export function atRho(level, angle) {
  let low = 0;
  let high = 2.4;
  for (let i = 0; i < 30; i += 1) {
    const middle = (low + high) / 2;
    if (rhoAt(middle, angle) < level) low = middle;
    else high = middle;
  }
  const r = (low + high) / 2;
  return [FLOOR.u + Math.cos(angle) * r, FLOOR.v + Math.sin(angle) * r];
}

// The rho at which the surface is a given height.
export function rhoOfHeight(height) {
  let low = 0;
  let high = 2.4;
  for (let i = 0; i < 40; i += 1) {
    const middle = (low + high) / 2;
    if (heightOf(middle) < height) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export const world = (u, v, lift = 0) => [u * RADIUS, surface(u, v) * RISE + lift, v * RADIUS];

// ---------- the sketch ----------

// How the sketch looks at the ground: from above and in front, the way the
// backdrop looks at its first field (fields.js sets that field's tilt to the
// same angle). The ground lies down, so it needs less height than width.
const VIEW = {
  fov: 24,
  elevation: 0.54,
  target: [0, 0.6, -0.48],
  wide: 10.5,
  tall: 7.1,
};

const viewDistance = VIEW.tall / (2 * Math.tan((VIEW.fov * Math.PI) / 360));

// Where a point of the world lands in the sketch's frame: x and y from the
// middle of the frame, in half-heights, y upward.
function project(point) {
  const sin = Math.sin(VIEW.elevation);
  const cos = Math.cos(VIEW.elevation);
  const x = point[0] - VIEW.target[0];
  const y = point[1] - VIEW.target[1] - sin * viewDistance;
  const z = point[2] - VIEW.target[2] - cos * viewDistance;
  const depth = -(y * sin + z * cos) * Math.tan((VIEW.fov * Math.PI) / 360);
  return [x / depth, (y * cos - z * sin) / depth];
}

// One level set of rho as an SVG path in that frame, y downward. A ring is
// cut wherever it leaves the disc of ground that is drawn.
function ring(level, turns = 180) {
  let path = '';
  let open = false;
  for (let k = 0; k <= turns; k += 1) {
    const [u, v] = atRho(level, (k / turns) * TAU);
    if (Math.hypot(u, v) > RIM) {
      open = false;
      continue;
    }
    const [x, y] = project(world(u, v));
    path += `${open ? 'L' : 'M'}${x.toFixed(4)} ${(-y).toFixed(4)}`;
    open = true;
  }
  return path;
}

// The sketch the page shows before the backdrop has loaded, and instead of it
// where the backdrop cannot run: every other contour, and the three gates.
export function sketch() {
  const contours = [];
  for (let n = 2; n * STEP < heightOf(1.5); n += 2) {
    const path = ring(rhoOfHeight(n * STEP));
    if (path) contours.push(path);
  }
  return {
    box: [-(VIEW.wide / VIEW.tall), -1, (2 * VIEW.wide) / VIEW.tall, 2],
    contours,
    gates: GATES.map((level) => ring(level, 240)),
  };
}
