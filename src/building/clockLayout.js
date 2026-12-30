// Where things go on a dial: the one set of measurements the dial artwork
// (clockDial.js) and the parts set on it (clockFace.js, clockHands.js) both
// read, so a printed seconds ring and the hand that sweeps it always agree.
// Plain arithmetic, no three.js and no canvas.
//
// Lengths are in the clock's own units. x runs to three o'clock and y to
// twelve.

// The dial opening every part is drawn for; a case says how far it departs
// from it, and the dial, hands and movement are scaled to fit.
export const OPENING = 0.975;
// The radius of the plate behind the dial, and of the dial artwork.
export const FACE = 0.985;

export const TAU = Math.PI * 2;

// A point on the dial from a clock position (12 is up, 3 is right).
export const at = (hour, radius) => {
  const angle = (hour / 12) * TAU;
  return { x: Math.sin(angle) * radius, y: Math.cos(angle) * radius };
};

// Whether a dial is dark enough that its hands have to be bright to be found.
const DARK = ['glossBlack', 'matteBlack', 'navy', 'green', 'olive', 'burgundy', 'smokedBrown', 'smokedAmber'];
export const darkDial = (style) => (style.dial.kind === 'skeleton' ? style.movement === 'black' : DARK.includes(style.dial.ground));

export function layoutFor(style) {
  const { dial, hands, markers } = style;
  const skeleton = dial.kind === 'skeleton';
  // A skeleton with a broad chapter ring keeps its hands inside the ring; one
  // with a narrow ring lets them run out to it.
  const short = skeleton && dial.inner < 0.8;
  const plan = {
    // The minute track, between two radii.
    track: { inner: 0.9, outer: 0.955 },
    // Printed numerals: the radius they are centred on and their height.
    numerals: { radius: 0.74, size: 0.2 },
    // Applied markers.
    markers: { radius: 0.8, length: 0.17, width: 0.034 },
    // The hands: how far each reaches, and how high it rides over the dial.
    hour: { length: short ? 0.44 : 0.5, z: skeleton ? 0.066 : 0.036 },
    minute: { length: short ? 0.69 : 0.8, z: skeleton ? 0.1 : 0.058 },
    second: { length: short ? 0.8 : 0.86, z: skeleton ? 0.134 : 0.08 },
    cap: { z: skeleton ? 0.14 : 0.09 },
    // Subdials and windows; null where a dial has none.
    sub: null, // small seconds at six
    top: null, // a regulator's hours at twelve
    window: null, // an open heart
    moon: null, // the Moon's window
    sky: null, // the turning star chart
    ring: null, // a skeleton's chapter ring
  };

  if (skeleton) {
    plan.ring = { inner: dial.inner, outer: OPENING };
    return plan;
  }

  if (hands.seconds === 'sub') {
    // A large seconds dial sits closer in, so it still clears the track.
    const radius = dial.sub || 0.265;
    plan.sub = { x: 0, y: -(radius + (radius > 0.28 ? 0.14 : 0.2)), radius };
  }
  if (hands.hours === 'sub') {
    plan.sub = { x: 0, y: -0.445, radius: 0.275 };
    plan.top = { x: 0, y: 0.43, radius: 0.31 };
    plan.track = { inner: 0.91, outer: 0.958 };
    plan.minute.length = 0.86;
  }
  if (dial.window) {
    const centre = at(dial.window.at, dial.window.reach);
    plan.window = { x: centre.x, y: centre.y, radius: dial.window.radius };
  }
  if (dial.moon) plan.moon = { x: 0, y: 0.455, radius: 0.2 };
  if (dial.sky) plan.sky = { radius: 0.675 };

  if (markers.shape === 'dots') plan.markers = { radius: 0.78, length: 0.16, width: markers.finish === 'lume' ? 0.084 : 0.066 };
  if (markers.shape === 'wedges') plan.markers = { radius: 0.79, length: 0.2, width: 0.09 };
  return plan;
}
