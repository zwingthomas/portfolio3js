// The site's published numbers: three files that scripts/build-metrics.mjs
// writes beside the page after every build. This module knows where they are,
// how to ask for one, and how to read what comes back. Every row the page
// lists comes out of the response itself; the one thing kept here by hand is
// a sentence per top-level field, taken from that script's own header.
import { PROFILE } from '../../content/profile.js';

// Where this copy of the site is served from: '/', or '/portfolio3js/'.
const BASE = import.meta.env.BASE_URL;

export const FEEDS = [
  {
    id: 'metrics-json',
    file: 'metrics.json',
    kind: 'json',
    accept: 'application/json',
    what: 'Everything, as one JSON object.',
  },
  {
    id: 'metrics-prom',
    file: 'metrics.prom',
    kind: 'prom',
    accept: 'text/plain',
    what: 'The same numbers in the Prometheus text format.',
  },
  {
    id: 'feed-xml',
    file: 'feed.xml',
    kind: 'feed',
    accept: 'application/xml',
    what: 'An Atom feed: one entry for each build, and one for each journal post.',
  },
];

// The path the console asks for, on whatever host is serving this page.
export const localPath = (file) => `${BASE}${file}`;

// The address anyone else would use: the published site's.
export const publicUrl = (file) => new URL(file, PROFILE.site).href;

const REASONS = { 200: 'OK', 304: 'Not Modified', 403: 'Forbidden', 404: 'Not Found', 500: 'Internal Server Error' };
const HEADERS = ['content-type', 'content-length', 'last-modified', 'etag', 'cache-control'];

// Asks for one of the files and reports what actually came back. Rejects only
// when the request could not be made at all.
export async function ask(entry, signal) {
  const started = performance.now();
  const response = await fetch(localPath(entry.file), {
    cache: 'no-store',
    headers: { Accept: entry.accept },
    signal,
  });
  const text = await response.text();
  const type = response.headers.get('content-type') || '';
  // A development server answers a path it does not know with the app's own
  // page, and calls that a 200. It is not the file.
  const stray = response.ok && (/text\/html/i.test(type) || /^\s*<!doctype html/i.test(text));
  const headers = HEADERS.map((name) => [name, response.headers.get(name)]).filter(([, value]) => value);
  return {
    found: response.ok && !stray,
    stray,
    status: response.status,
    reason: response.statusText || REASONS[response.status] || '',
    headers,
    text,
    bytes: new Blob([text]).size,
    ms: Math.round(performance.now() - started),
  };
}

// Why there is no file, in plain words. The walkthrough at the top of the
// floor asks for the same file and says the same thing when it is missing.
const DEVELOPMENT = !import.meta.env.PROD;

export function absent(answer, file) {
  if (answer.stray) {
    return `The development server answered with the app's own page, which means ${file} is not there. After a build, npm run metrics writes a copy for it; the published site gets the real one on every deploy.`;
  }
  if (DEVELOPMENT) {
    return `${file} is not in this development build. After a build, npm run metrics writes a copy; the published site gets the real one on every deploy.`;
  }
  return `${file} is not there: this copy of the site was published without it.`;
}

export function size(bytes) {
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1e6) return `${(bytes / 1000).toFixed(1)} kB`;
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

// What each top-level field of metrics.json holds. A field the response does
// not have is not listed, and one it has that is not here is listed bare.
const NOTES = {
  schema: 'The version of this layout.',
  site: 'The name and address of the site.',
  build: 'When this build was made, in UTC, and from which commit and branch.',
  floors: 'One row per stop: the size of its own script, stylesheet and figure, plain and after gzip.',
  bundle: 'Everything that was published, by kind. `entry` is what the first page load runs.',
  source: 'Files and lines of source, by folder.',
  tests: 'The test run: files, tests, passes and failures.',
  journal: 'How many posts the journal holds, and the latest.',
  history: 'One entry per deploy, newest first.',
};

const clip = (text, length = 64) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// One row per top-level field of a JSON document: its name, what kind of thing
// it is, and enough of its value to recognise it.
function fieldsOfJson(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) return [];
  return Object.entries(data).map(([name, value]) => {
    const note = NOTES[name] || '';
    if (Array.isArray(value)) return { name, type: 'array', note, value: count(value.length, 'item') };
    if (value === null) return { name, type: 'null', note, value: '' };
    if (typeof value === 'object') return { name, type: 'object', note, value: clip(Object.keys(value).join(', ')) };
    return { name, type: typeof value, note, value: clip(String(value)) };
  });
}

// One row per metric of a Prometheus exposition: its name, its declared type,
// and the help line the file gives for it.
function fieldsOfProm(text) {
  const rows = new Map();
  const row = (name) => {
    if (!rows.has(name)) rows.set(name, { name, type: '', value: '', samples: 0 });
    return rows.get(name);
  };
  for (const line of text.split('\n')) {
    const help = line.match(/^# HELP (\S+) (.*)$/);
    const type = line.match(/^# TYPE (\S+) (\S+)/);
    if (help) row(help[1]).value = clip(help[2], 90);
    else if (type) row(type[1]).type = type[2];
    else if (line && !line.startsWith('#')) row(line.split(/[{\s]/)[0]).samples += 1;
  }
  return [...rows.values()].map((entry) => ({
    name: entry.name,
    type: entry.type || 'sample',
    note: entry.value,
    value: count(entry.samples, 'sample'),
  }));
}

// A feed's own title, and one row per entry: its title and its date as the
// feed gives them. Handles RSS (item) and Atom (entry).
function fieldsOfFeed(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) return null;
  const first = (node, ...names) => {
    for (const name of names) {
      const found = node.getElementsByTagName(name)[0];
      if (found && found.textContent.trim()) return found.textContent.trim();
    }
    return '';
  };
  const entries = [...doc.getElementsByTagName('item'), ...doc.getElementsByTagName('entry')];
  return {
    title: first(doc.documentElement, 'title'),
    total: entries.length,
    fields: entries.slice(0, 6).map((entry) => ({
      name: clip(first(entry, 'title') || 'Untitled', 48),
      type: 'entry',
      note: clip(first(entry, 'summary', 'description'), 120),
      value: first(entry, 'updated', 'published', 'pubDate'),
    })),
  };
}

// What a body is, for showing: a tidied text, the rows to list beside it, one
// line that sums it up, and `broken` when it is not what its name says.
export function read(kind, text) {
  if (kind === 'json') {
    try {
      const data = JSON.parse(text);
      const fields = fieldsOfJson(data);
      return { text: JSON.stringify(data, null, 2), fields, sum: count(fields.length, 'top-level field') };
    } catch {
      return { text, fields: [], sum: '', broken: 'This is not valid JSON.' };
    }
  }
  if (kind === 'prom') {
    const fields = fieldsOfProm(text);
    const samples = text.split('\n').filter((line) => line && !line.startsWith('#')).length;
    return { text, fields, sum: `${count(fields.length, 'metric')}, ${count(samples, 'sample')}` };
  }
  const feed = fieldsOfFeed(text);
  if (!feed) return { text, fields: [], sum: '', broken: 'This is not well-formed XML.' };
  return {
    text,
    fields: feed.fields,
    sum: `${feed.title ? `“${clip(feed.title, 40)}”, ` : ''}${count(feed.total, 'entry', 'entries')}`,
    more: feed.total - feed.fields.length,
  };
}

// Splits a Prometheus exposition or an XML document into coloured runs, the
// same kinds the JSON panes use.
export function tokenize(kind, text) {
  const tokens = [];
  if (kind === 'prom') {
    for (const line of text.split('\n')) {
      if (line.startsWith('#')) tokens.push({ kind: 'comment', text: line });
      else {
        const cut = line.lastIndexOf(' ');
        if (cut < 0) tokens.push({ kind: 'plain', text: line });
        else tokens.push({ kind: 'key', text: line.slice(0, cut) }, { kind: 'number', text: line.slice(cut) });
      }
      tokens.push({ kind: 'plain', text: '\n' });
    }
    tokens.pop();
    return tokens;
  }
  let last = 0;
  for (const match of text.matchAll(/<[^>]+>/g)) {
    if (match.index > last) tokens.push({ kind: 'plain', text: text.slice(last, match.index) });
    tokens.push({ kind: 'key', text: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) tokens.push({ kind: 'plain', text: text.slice(last) });
  return tokens;
}

// ---------- how to keep up with them ----------

// Fetches the JSON again only when it has changed since the copy on disk.
export const POLL = [
  '# Fetch it again only if it has changed since the copy you hold.',
  `curl -sS -z metrics.json -o metrics.json \\`,
  `  ${publicUrl('metrics.json')}`,
].join('\n');

// The same thing from a script.
export const FETCH = [
  `const response = await fetch('${publicUrl('metrics.json')}');`,
  'const metrics = await response.json();',
  '',
  '// When the live build was made, and how much it weighs.',
  'console.log(metrics.build.at, metrics.bundle.bytes);',
].join('\n');

// A Prometheus scrape job, worked out from the site's own address. It asks for
// metrics.txt: the same file as metrics.prom under a second name, which a
// static host serves as plain text, the type Prometheus wants.
export function scrapeJob() {
  const at = new URL('metrics.txt', PROFILE.site);
  return [
    'scrape_configs:',
    '  - job_name: zwinger-site',
    `    scheme: ${at.protocol.replace(':', '')}`,
    `    metrics_path: ${at.pathname}`,
    '    static_configs:',
    `      - targets: ['${at.host}']`,
  ].join('\n');
}
