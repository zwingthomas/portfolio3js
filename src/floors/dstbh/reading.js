// Which section of a page is being read. Pure: the room's numbers go in and a
// section's id comes out, so the rule can be checked without a browser.

// Whether a room has been scrolled to the end of its page. A page that does
// not scroll is not at its end: all of it is in view from the top.
export function atEnd({ scrollTop, scrollHeight, clientHeight }) {
  const reach = scrollHeight - clientHeight;
  return reach > 2 && scrollTop >= reach - 2;
}

// `tops` is every section's id and where its top edge is, in page order. The
// section being read is the last one whose top has climbed to `line`, a little
// under the bar; before the first has, it is `first`.
//
// A tall window can leave the last sections with too little page under them
// ever to climb that far. So once the page has been scrolled to its end
// (`ended`), the one being read is the section the reader asked for (`asked`),
// if it is one of those that could not reach the line, and otherwise the last.
export function sectionAt(tops, line, { first = null, ended = false, asked = null } = {}) {
  let at = -1;
  tops.forEach((entry, index) => {
    if (entry.top <= line) at = index;
  });
  if (ended && tops.length) {
    const wanted = tops.findIndex((entry) => entry.id === asked);
    at = wanted > at ? wanted : tops.length - 1;
  }
  return at < 0 ? first : tops[at].id;
}

// Whether the page should now go to the section its address names. `landed`
// is the section it last went to for the address, or null since the address
// last named none; the answer carries what to remember next.
//
// The page goes once for each address, and only while the visitor is standing
// in the room. Stepping out to the cab and back in changes neither the address
// nor what was remembered, so the page stays where the reader left it.
export function landing(landed, wanted, active) {
  if (!wanted) return { go: false, landed: null };
  if (!active || landed === wanted) return { go: false, landed };
  return { go: true, landed: wanted };
}
