// The introduction's table, small: one dot for each thing a process takes.
//
// The cue under the headline is a picture of the table further down the page
// and of the switch on it. Pure, and it reads only the table's own rows, so
// the picture cannot say anything the table does not.
//
// A cell of the table is `false` (did not have it, drawn there as a dash),
// `true` (had it, a tick) or a few words about how much of it there was. With
// a harness those words carry a tick as well; before one they stand alone.
// So a dot is 'none' for a dash, 'some' for words without a tick and 'full'
// for a tick.
const before = (cell) => (cell === false ? 'none' : cell === true ? 'full' : 'some');
const withHarness = (cell) => (cell === false ? 'none' : 'full');

export function lineDots(rows) {
  return rows.map((row) => ({ what: row.what, then: before(row.then), now: withHarness(row.now) }));
}

// The dots that change when the switch is turned, in the table's own order,
// each with its place among them. They are the ones the cue moves.
export function turning(dots) {
  let place = 0;
  return dots.map((dot) => (dot.then === dot.now ? null : place++));
}
