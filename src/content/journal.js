// The journal on the roof.
//
// To publish a post, add a Markdown file to ./journal/ named
// YYYY-MM-DD-slug.md (read.js shows the front matter) and push. Nothing else
// needs editing: this module finds the file, and the roof lists it, gives it a
// page at #/roof/<slug> and a star in the sky.
//
// Pictures a post uses go in ./journal/media/ and are written in the post as
// ![what it shows](media/name.webp "An optional caption"). A name that ends in
// its size, name-1200x800.webp, lets the page keep the picture's place before
// it has loaded.
import { parseMarkdown } from '../shared/markdown.js';
import { STEERING } from './journal/steering.js';
import { comparePosts, readPost } from './journal/read.js';

const files = import.meta.glob('./journal/*.md', { eager: true, query: '?raw', import: 'default' });
const pictures = import.meta.glob('./journal/media/*.{png,jpg,jpeg,webp,avif,gif,svg}', { eager: true, import: 'default' });

const byId = new Map(STEERING.map((entry) => [entry.id, entry]));

export { STEERING };
export const steeringById = (id) => byId.get(id) || null;

// Every post, newest first. `stars` holds the steering entries a post names,
// in the order it names them; an id that is not on the shelf is left out.
export const POSTS = Object.entries(files)
  .map(([file, raw]) => readPost(file, raw))
  .filter(Boolean)
  .sort(comparePosts)
  .map((post) => ({ ...post, stars: post.steers.map(steeringById).filter(Boolean) }));

if (import.meta.env.DEV) {
  for (const post of POSTS) {
    const unknown = post.steers.filter((id) => !byId.has(id));
    if (unknown.length) console.warn(`journal: ${post.file} steers by ${unknown.join(', ')}, which steering.js does not list`);
  }
}

const bySlug = new Map();
// Newest first, so if two files share a slug the newer one has the address.
for (const post of POSTS) if (!bySlug.has(post.slug)) bySlug.set(post.slug, post);

export const postBySlug = (slug) => bySlug.get(String(slug ?? '').toLowerCase()) || null;

// A post is parsed the first time it is opened, not when the roof loads.
const trees = new Map();
export function treeOf(post) {
  if (!trees.has(post.slug)) trees.set(post.slug, parseMarkdown(post.body));
  return trees.get(post.slug);
}

const MEDIA = new Map(
  Object.entries(pictures).map(([file, src]) => {
    const name = file.split('/').pop();
    const size = /-(\d{2,5})x(\d{2,5})\.[a-z0-9]+$/i.exec(name);
    return [name.toLowerCase(), { src, width: size ? Number(size[1]) : null, height: size ? Number(size[2]) : null }];
  }),
);

// Where a picture named in a post really lives. Only files in ./journal/media/
// resolve; anything else (another site's image, say) returns null and the page
// shows the picture's description in its place.
export function resolveImage(src) {
  const text = String(src ?? '').trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(text) || text.startsWith('//')) return null;
  const name = text
    .split(/[?#]/)[0]
    .split('/')
    .pop()
    .toLowerCase();
  let decoded = name;
  try {
    decoded = decodeURIComponent(name);
  } catch {
    // Not an encoded name: use it as written.
  }
  return MEDIA.get(decoded) || MEDIA.get(name) || null;
}
