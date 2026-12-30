// The parts of build-metrics.mjs that turn one thing into another: how a line
// is counted, how a size is worded, how the journal is read, what the feed and
// the Prometheus file say. The script does the measuring and the writing;
// nothing here needs a build, git or the network, so all of it can be tested
// (src/content/__tests__/metrics.test.mjs).

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { comparePosts, readPost } from '../src/content/journal/read.js';

// How many lines a file has. A newline ends a line, so the one at the end of a
// file does not start another, empty one.
export function countLines(text) {
  if (!text) return 0;
  let breaks = 0;
  for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) breaks += 1;
  return text.endsWith('\n') ? breaks : breaks + 1;
}

// A size in words, counted the way the floors count it (the Contact floor's
// metrics.js, the Machine Room's telemetry.js): in thousands, not in 1,024s.
export function size(bytes) {
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1e6) return `${(bytes / 1000).toFixed(1)} kB`;
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

// A build made off a tree with uncommitted changes is not the commit it sits on.
export const buildLabel = (sha, dirty = false) => (sha ? `${String(sha).slice(0, 7)}${dirty ? '-dirty' : ''}` : null);

// ---- the building's directory -------------------------------------------------

// Each floor as the metrics list it, with the source file its page is loaded
// from (the manifest names a floor's chunk by that path).
export function floorsFrom(directory) {
  return directory.map((floor) => {
    const loads = /import\(\s*['"]\.\.\/([^'"]+)['"]\s*\)/.exec(String(floor.load));
    return { key: floor.key, slug: floor.slug, name: floor.name, genre: floor.genre, module: loads ? `src/${loads[1]}` : null };
  });
}

// The same from the text of floors.js, for the day that file imports something
// plain Node cannot follow. It reads less surely: a field moved or quoted
// another way drops that floor.
export function floorsFromText(text) {
  const floors = [];
  const entry = /\{\s*key: '([^']+)',[\s\S]*?slug: '([^']+)',[\s\S]*?name: '([^']+)',\s*genre: '([^']+)',[\s\S]*?load: \(\) => import\('\.\.\/([^']+)'\)/g;
  for (const match of text.matchAll(entry)) {
    floors.push({ key: match[1], slug: match[2], name: match[3], genre: match[4], module: `src/${match[5]}` });
  }
  return floors;
}

// ---- the journal ----------------------------------------------------------------

// Every post in a journal folder, newest first, read by the reader the site
// itself uses (src/content/journal/read.js). The Roof and the feed then agree
// on which files are posts, what each is called and when it is dated. Like
// the site, it looks only at files whose names end in ".md".
export function readJournal(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((name) => (name.endsWith('.md') ? readPost(name, readFileSync(path.join(dir, name), 'utf8')) : null))
    .filter(Boolean)
    .sort(comparePosts);
}

// The posts the feed can carry: one for each address, and only those with a
// date (an Atom entry has to say when it was updated). Where two files share a
// slug the Roof gives the address to the newer one, and so does this.
export function feedPosts(posts) {
  const seen = new Set();
  return posts.filter((post) => {
    if (!post.date || seen.has(post.slug)) return false;
    seen.add(post.slug);
    return true;
  });
}

// ---- history, carried forward from what is already published ----------------------

const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const count = (value) => Number.isFinite(value) && value >= 0;
const wellFormed = (entry) =>
  Boolean(entry) && typeof entry.at === 'string' && STAMP.test(entry.at) && count(entry.files) && count(entry.bytes) && count(entry.jsGzip) && count(entry.floors);

// The history published with the last deploy. Only a 404 says there is none
// yet. Anything else that goes wrong is tried again, a little later each time;
// if it keeps going wrong the build carries on with a history that starts at
// this build, and says on stderr what was lost. A deploy must not fail because
// a page was slow to answer.
export async function previousHistory({ url, limit = 59, tries = 3, pause = 2000, timeout = 8000, fetcher = globalThis.fetch, warn = console.error } = {}) {
  let trouble = 'no answer';
  for (let attempt = 1; attempt <= tries; attempt += 1) {
    try {
      // The address is given a fresh ending so that a cache in front of the
      // site hands over the file as it is now, not as it was ten minutes ago.
      const response = await fetcher(`${url}?at=${Date.now()}`, { signal: AbortSignal.timeout(timeout), cache: 'no-store' });
      if (response.status === 404) return [];
      if (response.ok) {
        const previous = await response.json();
        const list = previous && Array.isArray(previous.history) ? previous.history : [];
        return list.filter(wellFormed).slice(0, limit);
      }
      trouble = `HTTP ${response.status}`;
    } catch (error) {
      trouble = error && error.message ? error.message : String(error);
    }
    if (attempt < tries) await new Promise((resolve) => setTimeout(resolve, pause * attempt));
  }
  warn(`build-metrics: the published history could not be read after ${tries} tries (${trouble}). The history starts again at this build.`);
  return [];
}

// ---- the same numbers for Prometheus ------------------------------------------------

export function prometheus({ commit, node, at, floors, bundle, source, tests, posts }) {
  const lines = [];
  const metric = (name, help, rows) => {
    lines.push(`# HELP ${name} ${help}`, `# TYPE ${name} gauge`);
    for (const [labels, value] of rows) {
      const text = Object.entries(labels)
        .map(([key, label]) => `${key}="${String(label).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`)
        .join(',');
      lines.push(`${name}${text ? `{${text}}` : ''} ${value}`);
    }
  };
  metric('site_build_info', 'The build that is live. The value is always 1.', [[{ commit: commit || 'unknown', node }, 1]]);
  metric('site_build_timestamp_seconds', 'When the live build was made, in Unix seconds.', [[{}, Math.floor(Date.parse(at) / 1000)]]);
  metric('site_floors', 'Stops in the elevator.', [[{}, floors.length]]);
  metric('site_bundle_files', 'Files published, not counting source maps and the build manifest.', [[{}, bundle.files]]);
  metric('site_bundle_bytes', 'Bytes published, by kind and encoding. Source maps and the build manifest are not counted.', [
    [{ kind: 'all', encoding: 'identity' }, bundle.bytes],
    [{ kind: 'js', encoding: 'identity' }, bundle.js.bytes],
    [{ kind: 'js', encoding: 'gzip' }, bundle.js.gzip],
    [{ kind: 'css', encoding: 'identity' }, bundle.css.bytes],
    [{ kind: 'css', encoding: 'gzip' }, bundle.css.gzip],
    [{ kind: 'entry', encoding: 'identity' }, bundle.entry.bytes],
    [{ kind: 'entry', encoding: 'gzip' }, bundle.entry.gzip],
    [{ kind: 'three', encoding: 'gzip' }, bundle.three.gzip],
    [{ kind: 'images', encoding: 'identity' }, bundle.images.bytes],
    [{ kind: 'fonts', encoding: 'identity' }, bundle.fonts.bytes],
  ]);
  const floorRows = [];
  for (const floor of floors) {
    for (const part of ['js', 'css', 'figure']) {
      if (floor[part]) floorRows.push([{ floor: floor.slug, part, encoding: 'gzip' }, floor[part].gzip]);
    }
  }
  metric('site_floor_bytes', 'Bytes of each floor, gzip: its own page, styles and figure. What it shares with other floors is not counted.', floorRows);
  metric('site_source_lines', 'Lines of source, by folder under src.', Object.entries(source.areas).map(([area, value]) => [{ area }, value.lines]));
  if (tests) {
    metric('site_tests', 'Unit tests run against this build, by result.', [
      [{ result: 'pass' }, tests.pass ?? 0],
      [{ result: 'fail' }, tests.fail ?? 0],
    ]);
  }
  metric('site_journal_posts', 'Posts in the journal.', [[{}, posts.length]]);
  return `${lines.join('\n')}\n`;
}

// ---- and as a feed ----------------------------------------------------------------------

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// An Atom feed: one entry for each post that has a date, one for each build in
// the history, newest first. Two entries from the same moment keep the order
// they were given in, so the feed lists same-day posts as the Roof does.
export function feed({ siteUrl, siteName, at, posts, history }) {
  const entries = [];
  for (const post of feedPosts(posts)) {
    const updated = `${post.date}T12:00:00Z`;
    entries.push({
      updated,
      xml: [
        '  <entry>',
        `    <id>${siteUrl}#/roof/${escape(post.slug)}</id>`,
        `    <title>${escape(post.title)}</title>`,
        `    <link href="${siteUrl}#/roof/${escape(post.slug)}"/>`,
        `    <updated>${updated}</updated>`,
        '    <category term="post"/>',
        post.summary ? `    <summary>${escape(post.summary)}</summary>` : null,
        '  </entry>',
      ],
    });
  }
  for (const entry of history) {
    const name = entry.commit || entry.at;
    entries.push({
      updated: entry.at,
      xml: [
        '  <entry>',
        `    <id>${siteUrl}metrics.json#${escape(name)}</id>`,
        `    <title>Build ${escape(name)}</title>`,
        `    <link href="${siteUrl}metrics.json"/>`,
        `    <updated>${escape(entry.at)}</updated>`,
        '    <category term="build"/>',
        `    <summary>${entry.floors} floors; ${entry.files} files and ${size(entry.bytes)}, not counting source maps; ${size(entry.jsGzip)} of JavaScript after gzip.</summary>`,
        '  </entry>',
      ],
    });
  }
  entries.sort((a, b) => (a.updated < b.updated ? 1 : a.updated > b.updated ? -1 : 0));
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <id>${siteUrl}</id>`,
    `  <title>${escape(siteName)}</title>`,
    '  <subtitle>Journal posts, and one entry for every build of the site.</subtitle>',
    `  <link href="${siteUrl}"/>`,
    `  <link rel="self" href="${siteUrl}feed.xml"/>`,
    `  <updated>${at}</updated>`,
    '  <author><name>Thomas Zwinger</name></author>',
    ...entries.flatMap((entry) => entry.xml.filter(Boolean)),
    '</feed>',
    '',
  ].join('\n');
}
