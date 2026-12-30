// The geometry of Plate 1: time wound into a coil.
//
// One turn of the coil is one calendar year and one unit of height, so a date
// is a point: its year sets the height, its day of the year sets the angle.
// January is where every turn crosses the same upright line; the coil starts
// on 1 January 2018 at the bottom and reaches 1 January 2026 at the top.
import { FIRST_YEAR, LAST_YEAR, PROJECTS, yearOf } from './projects.js';

export const TAU = Math.PI * 2;
export const RADIUS = 3.1;
export const PITCH = 1;
export const TURNS = LAST_YEAR - FIRST_YEAR + 1;
// The drawn coil runs a little past the last turn and fades out.
export const OVERRUN = 0.42;
// The middle of the drawing, in turns from the bottom.
const MIDDLE = (TURNS + OVERRUN * 0.5) / 2;

export const heightOf = (turns) => (turns - MIDDLE) * PITCH;

// turns: years since 1 January 2018, fractional. out: anything with x, y, z.
export function place(turns, out = { x: 0, y: 0, z: 0 }, radius = RADIUS) {
  const angle = -TAU * (turns - Math.floor(turns));
  out.x = Math.sin(angle) * radius;
  out.y = heightOf(turns);
  out.z = Math.cos(angle) * radius;
  return out;
}

// The angle (about the upright axis) that a moment on the coil sits at.
export const angleOf = (turns) => -TAU * (turns - Math.floor(turns));

export const turnsOfDay = (day) => yearOf(day) - FIRST_YEAR;

// One mark for each day a repository was created. Two of them were created on
// the same day and share a mark.
export function marks() {
  const out = [];
  for (const project of PROJECTS) {
    const same = out.find((mark) => mark.start === project.start);
    if (same) same.projects.push(project);
    else out.push({ start: project.start, turns: turnsOfDay(project.start), projects: [project] });
  }
  return out.map((mark) => ({ ...mark, ids: mark.projects.map((project) => project.id) }));
}

// The numbers on the plate. A numeral sits just outside its ring; where two
// marks are within a month of each other on the coil, the later one sits a
// step further out so the numerals do not collide.
const CLOSE = 0.09; // of a turn
export const MARKS = marks().reduce((out, mark) => {
  const before = out[out.length - 1];
  const tier = before && mark.turns - before.turns < CLOSE ? 1 - before.tier : 0;
  out.push({ ...mark, text: mark.projects.map((project) => project.number).join('\u00b7'), tier });
  return out;
}, []);

// ---------- the plate in words ----------

// For a reader who cannot see the plate. Its counts are read from the data,
// so the sentence stays true as projects are added: there is one ring for
// each day a repository was created, and two projects created on the same
// day stand at one ring with both of their numbers.
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const spell = (count) => WORDS[count] ?? String(count);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const series = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : String(items[0]));
const SHARED = MARKS.filter((mark) => mark.projects.length > 1);

const RINGS =
  SHARED.length === 0
    ? `${capital(spell(MARKS.length))} numbered rings mark the day each project’s repository was created.`
    : `${capital(spell(MARKS.length))} rings carry the numbers of the ${spell(PROJECTS.length)} projects, each on the day its repository was created. ${capital(
        SHARED.map((mark) => `numbers ${series(mark.projects.map((project) => project.number))}`).join(', and '),
      )} ${SHARED.length > 1 ? 'each share' : 'share'} a ring: those repositories were created on the same day.`;

export const PLATE_LABEL = `Plate 1. A coil of ${spell(TURNS)} turns, one for each year from ${FIRST_YEAR} to ${LAST_YEAR}, drawn in dots: one dot a day. Blue bars stand on the days I committed to a public repository. They cluster in spring 2018, in the winter of 2023, and from October 2024 to the end of 2025; the turns for 2019 to 2022 are bare. ${RINGS} Curved lines join projects that share a tool. A dial under the coil counts the commits by calendar month.`;
