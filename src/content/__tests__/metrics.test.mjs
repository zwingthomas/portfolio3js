import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLabel, countLines, feed, feedPosts, floorsFrom, floorsFromText, previousHistory, prometheus, readJournal, size } from '../../../scripts/metrics-lib.mjs';
import { draft, slugOf } from '../../../scripts/new-post.mjs';
import { FLOORS } from '../../building/floors.js';
import { comparePosts, readPost } from '../journal/read.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));

// A journal folder for one test, in the system's temporary directory.
function journal(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'journal-'));
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, name), text);
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}
const post = (lines, body = 'Body.') => `---\n${lines.join('\n')}\n---\n\n${body}\n`;

// ---------- counting and wording ----------

test('lines: a newline ends a line, it does not start an empty one', () => {
  assert.equal(countLines(''), 0);
  assert.equal(countLines('one'), 1);
  assert.equal(countLines('one\n'), 1);
  assert.equal(countLines('one\ntwo'), 2);
  assert.equal(countLines('one\ntwo\n'), 2);
  assert.equal(countLines('one\r\ntwo\r\n'), 2);
  assert.equal(countLines('\n'), 1);
  assert.equal(countLines('one\n\n'), 2);
  // This file ends in a newline, like nearly every file in src.
  const text = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.ok(text.endsWith('\n'));
  assert.equal(countLines(text), text.split('\n').length - 1);
});

test('sizes are counted in thousands, as the floors count them', () => {
  assert.equal(size(0), '0 bytes');
  assert.equal(size(999), '999 bytes');
  assert.equal(size(1000), '1.0 kB');
  assert.equal(size(80903), '80.9 kB');
  assert.equal(size(999949), '999.9 kB');
  assert.equal(size(1628105), '1.6 MB');
  assert.equal(size(10605978), '10.6 MB');
});

test('a build off a tree with changes says so', () => {
  assert.equal(buildLabel('1f0ff05c9d2e4b7a', false), '1f0ff05');
  assert.equal(buildLabel('1f0ff05c9d2e4b7a', true), '1f0ff05-dirty');
  assert.equal(buildLabel('1f0ff05'), '1f0ff05');
  assert.equal(buildLabel(null, true), null);
  assert.equal(buildLabel(''), null);
});

// ---------- the building's directory ----------

test('floors: read from floors.js itself, each with the page it loads', () => {
  const floors = floorsFrom(FLOORS);
  assert.equal(floors.length, FLOORS.length);
  for (const [index, floor] of floors.entries()) {
    assert.deepEqual([floor.key, floor.slug, floor.name, floor.genre], [FLOORS[index].key, FLOORS[index].slug, FLOORS[index].name, FLOORS[index].genre]);
    assert.ok(floor.module && existsSync(path.join(root, floor.module)), `${floor.slug}: ${floor.module} is not a file`);
  }
  // The reader of last resort still agrees with it on today's file.
  assert.deepEqual(floorsFromText(readFileSync(path.join(root, 'src/building/floors.js'), 'utf8')), floors);
});

test('floors: a name with an apostrophe, or a field moved, does not lose a floor', () => {
  const load = () => import('../floors/roof/Roof.jsx');
  const floors = floorsFrom([{ key: 'R', code: '1010', slug: 'roof', roller: 'ROOF', name: "The owner's roof", blurb: 'x', genre: 'Journal', load }]);
  assert.deepEqual(floors, [{ key: 'R', slug: 'roof', name: "The owner's roof", genre: 'Journal', module: 'src/floors/roof/Roof.jsx' }]);
  assert.equal(floorsFrom([{ key: 'X', slug: 'x', name: 'X', genre: 'X', load: () => null }])[0].module, null);
});

// ---------- the journal, read as the site reads it ----------

test('journal: a title the post script quoted reads the same in the feed as on the Roof', () => {
  const title = 'Say "hi": a note';
  const name = `2027-01-05-${slugOf(title)}.md`;
  const { dir, done } = journal({ [name]: draft(title, '2027-01-05') });
  try {
    const [read] = readJournal(dir);
    assert.equal(read.title, 'Say \u201chi\u201d: a note');
    assert.equal(read.title, readPost(name, draft(title, '2027-01-05')).title);
    const xml = feed({ siteUrl: 'https://example.test/', siteName: 'Site', at: '2027-01-06T00:00:00Z', posts: [read], history: [] });
    assert.ok(xml.includes('<title>Say \u201chi\u201d: a note</title>'));
    assert.ok(!xml.includes('\\'), 'the feed carries a backslash from the front matter');
  } finally {
    done();
  }
});

test('journal: quotes at the ends of a summary, Windows line ends and a byte-order mark', () => {
  const { dir, done } = journal({
    '2027-01-07-quoted.md': post(['title: Why I stopped saying "agent"', 'summary: "Done" is a decision, not a state.']),
    '2027-01-08-crlf.md': post(['title: Written on Windows', 'summary: Still has its summary.']).replace(/\n/g, '\r\n'),
    '2027-01-09-bom.md': `\uFEFF${post(['title: With a mark in front'])}`,
    '2027-01-10-dots.md': '---\ntitle: Closed with dots\n...\nBody.\n',
  });
  try {
    const read = Object.fromEntries(readJournal(dir).map((entry) => [entry.slug, entry]));
    assert.equal(read.quoted.title, 'Why I stopped saying \u201cagent\u201d');
    assert.equal(read.quoted.summary, '\u201cDone\u201d is a decision, not a state.');
    assert.deepEqual([read.crlf.title, read.crlf.summary], ['Written on Windows', 'Still has its summary.']);
    assert.equal(read.bom.title, 'With a mark in front');
    assert.equal(read.dots.title, 'Closed with dots');
  } finally {
    done();
  }
});

test('journal: only files the Roof would list, in the order the Roof lists them', () => {
  const files = {
    '2027-03-01-alpha.md': post(['title: Alpha']),
    '2027-03-01-gamma.md': post(['title: Gamma']),
    '2027-03-01-beta.md': post(['title: Beta']),
    '2027-04-03-Mixed-Case.md': post(['title: Mixed Case']),
    '2027-04-01-what a loop is for 2.md': post(['title: A copy the file sync left behind']),
    '2027-04-02-v1.0_notes.md': post(['title: Dotted']),
    '2027-01-09-bad-date.md': post(['title: Bad date', 'date: soon']),
    'README.md': '# Not a post\n',
    'notes.txt': 'not Markdown',
  };
  const { dir, done } = journal(files);
  try {
    const read = readJournal(dir);
    const site = Object.entries(files)
      .map(([name, text]) => readPost(name, text))
      .filter(Boolean)
      .sort(comparePosts);
    assert.deepEqual(
      read.map((entry) => entry.slug),
      site.map((entry) => entry.slug),
    );
    assert.deepEqual(
      read.map((entry) => entry.slug),
      ['mixed-case', 'gamma', 'beta', 'alpha', 'bad-date'],
    );
    // A date that is not a date falls back to the one in the file's name.
    assert.equal(read.at(-1).date, '2027-01-09');
  } finally {
    done();
  }
  assert.deepEqual(readJournal(path.join(tmpdir(), 'no-such-journal-folder')), []);
});

test('journal: the posts in the repository read here as they do for the Roof', () => {
  const dir = path.join(root, 'src/content/journal');
  for (const entry of readJournal(dir)) {
    assert.deepEqual(entry, readPost(entry.file, readFileSync(path.join(dir, entry.file), 'utf8')));
    assert.ok(entry.date && entry.title);
  }
});

// ---------- the feed ----------

const SITE = { siteUrl: 'https://example.test/site/', siteName: 'A site & its <feed>', at: '2027-05-01T10:00:00Z' };
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const build = (at, commit, extra = {}) => ({ at, commit, files: 191, bytes: 10605978, jsGzip: 1628105, floors: 11, ...extra });

// Well formed enough to trust: every tag closed in order, and no bare & or <.
function checkXml(xml) {
  const open = [];
  for (const [whole, closing, name, selfClosing] of xml.matchAll(/<(\/?)([A-Za-z][\w:-]*)[^<>]*?(\/?)>/g)) {
    if (selfClosing) continue;
    if (!closing) open.push(name);
    else assert.equal(open.pop(), name, `mismatched ${whole}`);
  }
  assert.deepEqual(open, []);
  const text = xml.replace(/<\?xml[^>]*\?>/, '').replace(/<[^<>]*>/g, '');
  assert.doesNotMatch(text, /[<>]/);
  assert.doesNotMatch(text, /&(?!(?:amp|lt|gt|quot);)/);
}
const entriesOf = (xml) => [...xml.matchAll(/<entry>[\s\S]*?<\/entry>/g)].map((match) => match[0]);
const field = (entry, name) => (new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(entry) || [])[1];

test('feed: valid entries, absolute links, escaped text, dates a reader can parse', () => {
  const posts = [
    readPost('2027-04-30-r-and-d.md', post(['title: R&D <fast> "now"', 'summary: a < b && c > d'])),
    readPost('2027-04-01-plain.md', post(['title: Plain'])),
  ];
  const xml = feed({ ...SITE, posts, history: [build('2027-05-01T10:00:00Z', '1f0ff05'), build('2027-04-15T09:00:00Z', null)] });
  checkXml(xml);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">'));
  assert.ok(xml.includes('<title>A site &amp; its &lt;feed&gt;</title>'));
  const entries = entriesOf(xml);
  assert.equal(entries.length, 4);
  for (const entry of entries) {
    assert.match(field(entry, 'updated'), STAMP);
    assert.ok(field(entry, 'id').startsWith(SITE.siteUrl));
    assert.ok(field(entry, 'title'));
    assert.match(entry, /<link href="https:\/\/example\.test\/site\/[^"]*"\/>/);
  }
  assert.equal(new Set(entries.map((entry) => field(entry, 'id'))).size, 4);
  // Newest first.
  assert.deepEqual(
    entries.map((entry) => field(entry, 'updated')),
    ['2027-05-01T10:00:00Z', '2027-04-30T12:00:00Z', '2027-04-15T09:00:00Z', '2027-04-01T12:00:00Z'],
  );
  assert.equal(field(entries[1], 'title'), 'R&amp;D &lt;fast&gt; \u201cnow\u201d');
  assert.equal(field(entries[1], 'summary'), 'a &lt; b &amp;&amp; c &gt; d');
  assert.equal(field(entries[1], 'id'), 'https://example.test/site/#/roof/r-and-d');
  assert.equal(field(entries[3], 'summary'), undefined);
  // A build without a commit is named for its time.
  assert.equal(field(entries[2], 'id'), 'https://example.test/site/metrics.json#2027-04-15T09:00:00Z');
});

test('feed: a build is described in the units the site uses, and says what the count leaves out', () => {
  const xml = feed({ ...SITE, posts: [], history: [build('2027-05-01T10:00:00Z', '1f0ff05')] });
  const [entry] = entriesOf(xml);
  assert.equal(field(entry, 'summary'), '11 floors; 191 files and 10.6 MB, not counting source maps; 1.6 MB of JavaScript after gzip.');
  assert.doesNotMatch(xml, /10357|1590/);
});

test('feed: a post without a date is left out, and two with one address appear once', () => {
  const posts = [
    readPost('2027-02-02-twice.md', post(['title: The newer one'])),
    readPost('2027-02-01-twice.md', post(['title: The older one'])),
    readPost('0000-00-00-undated.md', 'No date anywhere.'),
  ].sort(comparePosts);
  assert.deepEqual(
    feedPosts(posts).map((entry) => entry.title),
    ['The newer one'],
  );
  const xml = feed({ ...SITE, posts, history: [] });
  checkXml(xml);
  assert.deepEqual(
    entriesOf(xml).map((entry) => field(entry, 'title')),
    ['The newer one'],
  );
  assert.doesNotMatch(xml, /<updated>T12/);
});

test('feed: posts from one day keep the order they were given in', () => {
  const posts = ['gamma', 'beta', 'alpha'].map((slug) => readPost(`2027-03-01-${slug}.md`, post([`title: ${slug}`])));
  const xml = feed({ ...SITE, posts, history: [] });
  assert.deepEqual(
    entriesOf(xml).map((entry) => field(entry, 'title')),
    ['gamma', 'beta', 'alpha'],
  );
});

// ---------- the history, carried forward ----------

const answer = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => (typeof body === 'function' ? body() : body) });
function fetcherOf(...answers) {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    const next = answers[Math.min(calls.length, answers.length) - 1];
    if (next instanceof Error) throw next;
    return next;
  };
  return { fetcher, calls };
}
const quiet = { url: 'https://example.test/site/metrics.json', pause: 0 };

test('history: what is published is carried forward', async () => {
  const history = [build('2027-04-15T09:00:00Z', 'aaaaaaa'), build('2027-04-01T09:00:00Z', 'bbbbbbb')];
  const { fetcher, calls } = fetcherOf(answer(200, { history }));
  const warnings = [];
  assert.deepEqual(await previousHistory({ ...quiet, fetcher, warn: (line) => warnings.push(line) }), history);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.startsWith('https://example.test/site/metrics.json?at='), 'the address is not given a fresh ending');
  assert.deepEqual(warnings, []);
});

test('history: only a 404 means there is none yet', async () => {
  const { fetcher, calls } = fetcherOf(answer(404, null));
  const warnings = [];
  assert.deepEqual(await previousHistory({ ...quiet, fetcher, warn: (line) => warnings.push(line) }), []);
  assert.equal(calls.length, 1);
  assert.deepEqual(warnings, []);
});

test('history: a failure is tried again before anything is given up', async () => {
  const history = [build('2027-04-15T09:00:00Z', 'aaaaaaa')];
  const { fetcher, calls } = fetcherOf(new Error('The operation was aborted due to timeout'), answer(503, null), answer(200, { history }));
  const warnings = [];
  assert.deepEqual(await previousHistory({ ...quiet, fetcher, warn: (line) => warnings.push(line) }), history);
  assert.equal(calls.length, 3);
  assert.deepEqual(warnings, []);
});

test('history: when it cannot be read the build carries on, and says what it lost', async () => {
  for (const failure of [new Error('fetch failed'), answer(500, null), answer(200, () => Promise.reject(new SyntaxError('Unexpected token <')))]) {
    const { fetcher, calls } = fetcherOf(failure);
    const warnings = [];
    assert.deepEqual(await previousHistory({ ...quiet, fetcher, tries: 3, warn: (line) => warnings.push(line) }), []);
    assert.equal(calls.length, 3);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /could not be read after 3 tries/);
  }
});

test('history: entries that cannot be worded are dropped, and the list is kept to its length', async () => {
  const good = build('2027-04-15T09:00:00Z', 'aaaaaaa');
  const published = { history: [good, null, 'x', { at: 'yesterday', files: 1, bytes: 1, jsGzip: 1, floors: 1 }, build('2027-04-01T09:00:00Z', 'b', { bytes: undefined }), build('2027-03-01T09:00:00Z', 'ccccccc')] };
  assert.deepEqual(await previousHistory({ ...quiet, fetcher: fetcherOf(answer(200, published)).fetcher }), [good, build('2027-03-01T09:00:00Z', 'ccccccc')]);
  assert.deepEqual(await previousHistory({ ...quiet, limit: 1, fetcher: fetcherOf(answer(200, published)).fetcher }), [good]);
  assert.deepEqual(await previousHistory({ ...quiet, fetcher: fetcherOf(answer(200, { history: 'none' })).fetcher }), []);
  assert.deepEqual(await previousHistory({ ...quiet, fetcher: fetcherOf(answer(200, null)).fetcher }), []);
});

// ---------- Prometheus ----------

test('prometheus: every line is a comment or a sample, and the labels say what is counted', () => {
  const pair = { bytes: 10, gzip: 5 };
  const text = prometheus({
    commit: '1f0ff05-dirty',
    node: 'v25.2.1',
    at: '2027-05-01T10:00:00Z',
    floors: [
      { slug: 'roof', js: pair, css: pair, figure: null },
      { slug: 'a"b\\c', js: null, css: null, figure: pair },
    ],
    bundle: { files: 191, bytes: 10605978, js: pair, css: pair, entry: pair, three: pair, images: { files: 1, bytes: 2 }, fonts: { files: 3, bytes: 4 } },
    source: { files: 2, lines: 30, areas: { root: { files: 1, lines: 10 }, floors: { files: 1, lines: 20 } } },
    tests: { files: 1, tests: 5, pass: 4, fail: 1 },
    posts: [{}, {}],
  });
  assert.ok(text.endsWith('\n'));
  const sample = /^[a-zA-Z_:][a-zA-Z0-9_:]*(?:\{[a-zA-Z_][a-zA-Z0-9_]*="(?:[^"\\\n]|\\.)*"(?:,[a-zA-Z_][a-zA-Z0-9_]*="(?:[^"\\\n]|\\.)*")*\})? -?\d+(?:\.\d+)?$/;
  for (const line of text.trimEnd().split('\n')) assert.ok(/^# (?:HELP|TYPE) \S+ \S/.test(line) || sample.test(line), line);
  assert.ok(text.includes('site_build_info{commit="1f0ff05-dirty",node="v25.2.1"} 1'));
  assert.ok(text.includes('site_build_timestamp_seconds 1809165600'));
  assert.ok(text.includes('site_floor_bytes{floor="a\\"b\\\\c",part="figure",encoding="gzip"} 5'));
  assert.ok(text.includes('site_source_lines{area="floors"} 20'));
  assert.ok(text.includes('site_tests{result="fail"} 1'));
  assert.ok(text.includes('site_journal_posts 2'));
  assert.match(text, /# HELP site_bundle_files .*not counting source maps/);
  assert.match(text, /# HELP site_bundle_bytes .*Source maps .* not counted/);
  assert.match(text, /# HELP site_floor_bytes .*shares with other floors is not counted/);
});
