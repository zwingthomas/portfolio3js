// Reads one post file into the record the pages use.
//
// This module is plain JavaScript with no build step in it, so the site and a
// Node script (the feed) can read the same folder the same way:
//
//   import { readPost, comparePosts } from './src/content/journal/read.js';
//   const post = readPost('2026-12-28-a-title.md', textOfTheFile);
//
// A post is a Markdown file named YYYY-MM-DD-slug.md that opens with
//
//   ---
//   title: A title
//   date: 2026-12-28
//   summary: One sentence for the list and the feed.
//   tags: [harnesses, philosophy]
//   steers: [fisher-why-k]        optional: ids from steering.js
//   ---
//
// The slug is the file's name after the date. A date in the front matter wins
// over the one in the name; a missing title falls back to the slug.
import { countWords, parseFrontMatter, readingMinutes, smarten } from '../../shared/markdown.js';

export const POST_FILE = /(?:^|\/)(\d{4}-\d{2}-\d{2})-([a-z0-9][a-z0-9-]*)\.md$/i;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function parts(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date ?? ''));
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (year < 1 || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return { year, month, day };
}

export const isDate = (date) => parts(date) !== null;

// '2026-12-28' -> '28 December 2026' (long), '28 Dec' (short), '28 Dec 2026' (medium)
export function formatDate(date, style = 'long') {
  const at = parts(date);
  if (!at) return '';
  const month = MONTHS[at.month - 1];
  if (style === 'short') return `${at.day} ${month.slice(0, 3)}`;
  if (style === 'medium') return `${at.day} ${month.slice(0, 3)} ${at.year}`;
  return `${at.day} ${month} ${at.year}`;
}

const list = (value) =>
  (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [])
    .map((entry) => String(entry).trim())
    .filter(Boolean);

function unique(values) {
  const seen = new Set();
  return values.filter((value) => {
    const key = value.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const titleFrom = (slug) => {
  const words = slug.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

// A title or a summary is a line of text, whatever the front matter reader
// made of it: "[WIP]" comes back as a list of one and "true" as a boolean, and
// both were typed as words.
const line = (value) => {
  if (Array.isArray(value)) return `[${value.join(', ')}]`;
  if (typeof value === 'boolean') return String(value);
  return typeof value === 'string' ? value.trim() : '';
};

// The slug of the post a link names, when one post links to another by its
// file ("2026-12-28-what-a-loop-is-for.md", with or without folders in front
// and a #part behind). The Roof turns it into that note's address. null for
// anything else: an address on the web, a path from the site's root.
export function linkedSlug(href) {
  const file = String(href ?? '')
    .trim()
    .split(/[?#]/)[0];
  if (file.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(file)) return null;
  const name = POST_FILE.exec(file);
  return name ? name[2].toLowerCase() : null;
}

// Returns null for a file that is not named like a post (a README, say).
export function readPost(file, raw) {
  const name = POST_FILE.exec(String(file));
  if (!name) return null;
  const { data, body } = parseFrontMatter(raw);
  const slug = name[2].toLowerCase();
  const date = isDate(data.date) ? data.date : isDate(name[1]) ? name[1] : '';
  const words = countWords(body);
  return {
    file: String(file).split('/').pop(),
    slug,
    date,
    year: date ? Number(date.slice(0, 4)) : null,
    title: smarten(line(data.title) || titleFrom(slug)),
    summary: smarten(line(data.summary)),
    tags: unique(list(data.tags)),
    steers: unique(list(data.steers)),
    body,
    words,
    minutes: readingMinutes(words),
  };
}

// Newest first. Two posts from one day keep the order of their file names.
export function comparePosts(a, b) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return a.file < b.file ? 1 : a.file > b.file ? -1 : 0;
}
