// Which section of the brief the contents bar marks as the one being read.
// Pure: the room's numbers go in and a section's id comes out, so the rule can
// be checked without a browser.

// Whether a room has been scrolled to the end of its page. A page that does
// not scroll is not at its end: all of it is in view from the top.
export function atEnd({ scrollTop, scrollHeight, clientHeight }) {
  const reach = scrollHeight - clientHeight;
  return reach > 2 && scrollTop >= reach - 2;
}

// `order` is every section's id in reading order; `inBand` holds the ones that
// cross the strip near the top of the window where the reading is done. The
// section being read is the first of those, and none when the strip is over
// something that is not a section.
//
// A tall window can leave the last section with too little page under it ever
// to climb into that strip, and on a short one the landing can push it out
// past the top. Either way a page scrolled to its end (`ended`) is at its last
// section.
export function sectionNow(order, inBand, ended = false) {
  if (ended && order.length) return order[order.length - 1];
  return order.find((id) => inBand.has(id)) ?? null;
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
