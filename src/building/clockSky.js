// The sky, as far as a clock dial needs it: how far the Moon is through its
// month, and how far the stars have turned. Plain arithmetic on a Date, with
// nothing from three.js or the browser, so Node can test it.

const DAY = 86400000;
const RAD = Math.PI / 180;

// Days since J2000.0 (2000 January 1, 12:00), the epoch the series below use.
// The epoch is strictly in Terrestrial Time, about a minute ahead of UTC;
// neither the Moon nor the stars move far enough in a minute to show here.
const J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
export const daysSinceJ2000 = (date) => (date.getTime() - J2000) / DAY;

// The mean new moon the count starts from, 2000 January 6 at 14:20 (Julian
// day 2451550.0977), and the mean synodic month from one new moon to the
// next. Both are from Jean Meeus, Astronomical Algorithms, chapter 49.
export const REFERENCE_NEW_MOON = Date.UTC(2000, 0, 6, 14, 20, 37);
export const SYNODIC_MONTH = 29.530588861;

const turn = (value) => value - Math.floor(value);

// Where the Moon is in its month.
//
//   turn   0 at new moon, 0.25 at first quarter, 0.5 at full, 0.75 at last
//   age    days since the new moon, on the mean month
//   lit    the share of the disc that is sunlit, 0 to 1
//
// The mean month alone can be off by more than half a day, because the Moon
// runs fast near the Earth and slow far from it. So the mean elongation is
// corrected by the largest periodic terms of the Moon's longitude and the
// Sun's (Meeus, chapters 25 and 47), which brings it within about a third of
// a degree: twenty minutes or so of the Moon's motion.
export function moonPhase(date) {
  const days = daysSinceJ2000(date);
  const T = days / 36525;
  // Mean elongation of the Moon from the Sun: one full turn a synodic month,
  // counted from the reference new moon.
  const D = turn((date.getTime() - REFERENCE_NEW_MOON) / DAY / SYNODIC_MONTH) * 360 * RAD;
  const M = (357.5291092 + 35999.0502909 * T) * RAD; // the Sun's mean anomaly
  const N = (134.9633964 + 477198.8675055 * T) * RAD; // the Moon's mean anomaly
  const F = (93.272095 + 483202.0175233 * T) * RAD; // the Moon's argument of latitude

  const moon =
    6.288774 * Math.sin(N) +
    1.274027 * Math.sin(2 * D - N) +
    0.658314 * Math.sin(2 * D) +
    0.213618 * Math.sin(2 * N) -
    0.185116 * Math.sin(M) -
    0.114332 * Math.sin(2 * F) +
    0.058793 * Math.sin(2 * D - 2 * N) +
    0.057066 * Math.sin(2 * D - M - N) +
    0.053322 * Math.sin(2 * D + N) +
    0.045758 * Math.sin(2 * D - M) -
    0.040923 * Math.sin(M - N) -
    0.03472 * Math.sin(D) -
    0.030383 * Math.sin(M + N);
  const sun = (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);

  const elongation = D / RAD + moon - sun;
  const phase = turn(elongation / 360);
  return {
    turn: phase,
    age: phase * SYNODIC_MONTH,
    lit: (1 - Math.cos(phase * Math.PI * 2)) / 2,
  };
}

// How far the stars have turned: local mean sidereal time as a fraction of a
// turn, 0 to 1, for a place `longitude` degrees east of Greenwich (west is
// negative). It is the right ascension now crossing the meridian, so a star
// chart drawn round the pole and turned by this much stands the way the sky
// does. Greenwich mean sidereal time is from Meeus, chapter 12.
export function siderealTurn(date, longitude = 0) {
  const days = daysSinceJ2000(date);
  const degrees = 280.46061837 + 360.98564736629 * days + longitude;
  return turn(degrees / 360);
}
