// Real pictures, from the site's curated gallery (src/content/gallery.js).
//
// DSTBH is a private harness and the gallery publishes no picture of it. What
// this floor shows is the business it works for, one floor up: its site icon,
// and one page of its public site. Nothing is shown that the gallery does not
// list, and a picture that is missing simply leaves its place out of the page.
import { CAPTURED_ON as CAPTURED, GALLERY } from '../../content/gallery.js';

const pictured = (item) => Boolean(item && typeof item.src === 'string' && item.src);

// A project's icon: { src, alt, width, height, source }, or null.
export function iconOf(project) {
  const entry = GALLERY[project];
  return entry && pictured(entry.icon) ? entry.icon : null;
}

// One picture of a project, picked by the address it was taken from.
export function shotFrom(project, address) {
  const entry = GALLERY[project];
  const shots = entry && Array.isArray(entry.shots) ? entry.shots.filter(pictured) : [];
  return shots.find((shot) => typeof shot.source === 'string' && shot.source.includes(address)) || null;
}

// The day the public sites were pictured, written out: "28 December 2026".
export const CAPTURED_ON = (() => {
  const [year, month, day] = String(CAPTURED || '').split('-').map(Number);
  if (!year || !month || !day) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
})();
