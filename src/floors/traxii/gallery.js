// Real pictures of Traxii, from the building's gallery of vetted assets
// (src/content/gallery.js, GALLERY.traxii = { icon, shots, boards }). The
// gallery is put together separately and may not be there, so it is looked
// for rather than imported by name: with no gallery the floor shows its drawn
// mark and its text, and nothing is missing from the page.
//
// Only what the manifest lists is ever shown, under the name the manifest
// gives it: a shot is a screen of the running app, a board is a design
// reference. Each is { src, alt, caption, width, height }.
const found = import.meta.glob('../../content/gallery.js', { eager: true });
const manifest = Object.values(found)[0];
const entry = manifest && manifest.GALLERY && manifest.GALLERY.traxii ? manifest.GALLERY.traxii : null;

const picture = (value) => {
  if (!value) return null;
  if (typeof value === 'string') return { src: value };
  return value.src ? value : null;
};

// The app's own icon, or null.
export const APP_ICON = entry ? picture(entry.icon) : null;

const pictures = (list) => (Array.isArray(list) ? list.map(picture).filter(Boolean) : []);

// Screens of the running app, in the order the gallery gives them.
export const APP_SHOTS = entry ? pictures(entry.shots) : [];

// Design boards from the app's theme library: references, not screenshots.
export const APP_BOARDS = entry ? pictures(entry.boards) : [];
