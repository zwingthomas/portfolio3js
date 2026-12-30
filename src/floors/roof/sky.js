// The roof's sky as a chart: where each star sits and which lines are drawn.
//
// Positions are an arrangement and mean nothing. They are worked out from the
// order things were added in, so a star stays where it was when a newer note
// arrives. Only the lines carry information: each joins a note to one of the
// works it steers by.
//
// Everything is in the plane of the chart, measured from the point the sky
// turns about: 0 there, 1 at the rim of the part the named stars keep to.
// x runs right and y runs up, at the moment the sky is shown still.
//
// This module is plain data in, plain data out, so the live figure, the small
// drawn chart beside a note and the tests all use the same sky.

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

// Where the first fixed star and the first note sit, as angles in radians.
// Picked by eye so that the first note's line to the second work runs across
// the middle of the chart.
const FIXED_FROM = 3.58;
const NOTE_FROM = 2.74;
const NOTE_NEAR = 0.34; // the first note's distance from the middle
const NOTE_REACH = 0.4; // how much further out the newest can be
const NAMED = 3; // how many of the newest notes carry their name in the sky

// Up to twelve notes sit where they sit for good; past that the spiral is
// drawn in a little with every note added, so it never outgrows the rim.
const STEADY = 11;

export const noteId = (slug) => `note:${slug}`;
export const fixedId = (id) => `fixed:${id}`;

// `posts` newest first, as the journal lists them; `steering` in shelf order.
export function chartOf(posts, steering) {
  const fixed = steering.map((entry, k) => {
    const angle = FIXED_FROM + k * GOLDEN;
    const radius = 0.92 - 0.16 * ((k * 0.618034) % 1);
    return {
      id: fixedId(entry.id),
      kind: 'fixed',
      key: entry.id,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      named: true,
    };
  });
  const known = new Set(fixed.map((star) => star.id));
  const spread = Math.max(posts.length - 1, STEADY);
  const notes = posts.map((post, rank) => {
    const age = posts.length - 1 - rank; // 0 for the first note ever written
    const angle = NOTE_FROM + age * GOLDEN;
    const radius = NOTE_NEAR + NOTE_REACH * Math.sqrt(age / spread);
    return {
      id: noteId(post.slug),
      kind: 'note',
      key: post.slug,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      named: rank < NAMED,
      newest: rank === 0,
    };
  });
  const lines = [];
  posts.forEach((post) => {
    for (const id of post.steers || []) {
      if (known.has(fixedId(id))) lines.push({ from: noteId(post.slug), to: fixedId(id) });
    }
  });
  return { stars: [...notes, ...fixed], lines };
}
