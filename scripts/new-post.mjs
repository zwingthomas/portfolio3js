// Starts a journal post.
//
//   npm run post -- "A title for the note"
//
// Writes src/content/journal/YYYY-MM-DD-a-title-for-the-note.md with its front
// matter filled in and today's date, and prints where it is. Nothing is
// published until the file is pushed: the Roof, the feed and the note's own
// page are all built from the files in that folder.

import { existsSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JOURNAL = path.join(ROOT, 'src', 'content', 'journal');

// "Why K? (again)" -> "why-k-again". The reader takes the slug from the file
// name, so it is kept to plain letters, digits and hyphens.
export function slugOf(title) {
  return String(title)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
    .replace(/-+$/g, '');
}

// Today as the person writing has it, not as Greenwich does.
export function today(now = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// The post that already has this address, if there is one. Only posts are
// asked: the folder also holds the pictures' folder and the reader's own
// files, and a note may be called "Media". The reader lower-cases a slug, so
// a file named with capitals holds the address all the same.
export function takenBy(slug, names) {
  return names.find((name) => {
    const post = /^\d{4}-\d{2}-\d{2}-([a-z0-9][a-z0-9-]*)\.md$/i.exec(name);
    return Boolean(post) && post[1].toLowerCase() === slug;
  });
}

export function draft(title, date) {
  // A colon or a leading quote would confuse the front matter, so the title is
  // quoted whenever it has anything but plain words in it.
  const plain = /^[A-Za-z0-9][A-Za-z0-9 ,.?!'’()-]*$/.test(title) && !title.includes(': ');
  const shown = plain ? title : JSON.stringify(title);
  return `---
title: ${shown}
date: ${date}
summary: One sentence for the log and the feed.
tags: []
steers: []
---

Start here.
`;
}

function main() {
  // One line, whatever the shell passed: a title cannot hold a line break.
  const title = process.argv.slice(2).join(' ').replace(/\s+/g, ' ').trim();
  if (!title) {
    console.error('Give the note a title:  npm run post -- "A title for the note"');
    process.exit(1);
  }
  const slug = slugOf(title);
  if (!slug) {
    console.error('That title has no letters or digits to make an address from.');
    process.exit(1);
  }
  const taken = takenBy(slug, readdirSync(JOURNAL));
  if (taken) {
    console.error(`There is already a note at that address: src/content/journal/${taken}`);
    process.exit(1);
  }
  const date = today();
  const file = path.join(JOURNAL, `${date}-${slug}.md`);
  if (existsSync(file)) {
    console.error(`That file already exists: ${path.relative(ROOT, file)}`);
    process.exit(1);
  }
  writeFileSync(file, draft(title, date));
  console.log(`Started ${path.relative(ROOT, file)}`);
  console.log(`It will be at #/roof/${slug} once it is pushed. "steers" takes ids from src/content/journal/steering.js.`);
}

// Whether this file is what was run, and not merely imported. Node reports
// this file by its real path; the path it was started with may go through a
// link (a checkout reached by a symlink, /tmp on a Mac), so both are resolved
// before they are compared. Without that the script would do nothing at all,
// and say nothing.
function ranDirectly() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (ranDirectly()) main();
