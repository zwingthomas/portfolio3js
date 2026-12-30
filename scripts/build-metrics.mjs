// Publishes the site's own metrics next to index.html, so anyone can read or
// subscribe to them:
//
//   metrics.json   everything below, as JSON
//   metrics.prom   the same numbers in the Prometheus text format
//   metrics.txt    the same file again, under a name a static host serves as
//                  text/plain (a scraper that insists on a text type wants this one)
//   feed.xml       an Atom feed: one entry per journal post, one per build
//
// It runs after `vite build` (see package.json) and measures what was actually
// built: nothing here is typed in by hand.
//
//   node scripts/build-metrics.mjs            write into dist/
//   node scripts/build-metrics.mjs --public   also write into public/, so the
//                                             dev server serves a copy
//
// metrics.json:
//
//   schema    1
//   site      { name, url }
//   build     { at, commit, branch, node }      `at` is ISO 8601, UTC; `commit`
//             ends in "-dirty" for a build made on a machine, off a tree with
//             changes that are not committed
//   floors    [{ key, slug, name, genre, js, css, figure }]
//             js / css / figure are { bytes, gzip } of that floor's own
//             chunks (figure is its three.js scene), or null when it has none
//   bundle    { files, bytes, js, css, entry, three, images, fonts }
//             js, css, entry and three are { bytes, gzip }; images and fonts
//             are { files, bytes }; `entry` is what the first page load runs.
//             Source maps and the build manifest are published too and are
//             not counted here.
//   source    { files, lines, areas: { <folder under src>: { files, lines } } }
//   tests     { files, tests, pass, fail }      from `node --test`, or null
//   journal   { posts, latest }                 latest is { title, date, slug } or null
//   history   [{ at, commit, files, bytes, jsGzip, floors }]   newest first,
//             carried forward from the copy already published. That copy is
//             read by a CI build and by `npm run deploy` (METRICS_HISTORY=1);
//             any other build is not a deploy and lists only itself.
//
// How things are counted and worded is in metrics-lib.mjs, beside this file.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { buildLabel, countLines, feed, feedPosts, floorsFrom, floorsFromText, previousHistory, prometheus, readJournal, size } from './metrics-lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const alsoPublic = process.argv.includes('--public');
const SITE_URL = 'https://zwingthomas.github.io/portfolio3js/';
const SITE_NAME = 'Thomas Zwinger: the elevator';
const HISTORY_LENGTH = 60;

if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('build-metrics: dist/ has no index.html. Run `vite build` first.');
  process.exit(1);
}

const read = (file) => readFileSync(file);
const weigh = (file) => {
  const data = read(file);
  return { bytes: data.length, gzip: gzipSync(data, { level: 9 }).length };
};
const add = (a, b) => (b ? { bytes: a.bytes + b.bytes, gzip: a.gzip + b.gzip } : a);
const none = () => ({ bytes: 0, gzip: 0 });

function walk(dir, skip = () => false) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (skip(file, name)) continue;
    if (statSync(file).isDirectory()) out.push(...walk(file, skip));
    else out.push(file);
  }
  return out;
}

function git(...args) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

// ---- the building's directory ------------------------------------------------

// floors.js only names its pages (each is a lazy import), so plain Node can
// load it. Should it ever import something only Vite understands, it is read
// as text instead.
async function readFloors() {
  try {
    const { FLOORS } = await import('../src/building/floors.js');
    return floorsFrom(FLOORS);
  } catch {
    return floorsFromText(readFileSync(path.join(root, 'src/building/floors.js'), 'utf8'));
  }
}

// ---- what was built ---------------------------------------------------------

const manifestFile = path.join(dist, '.vite', 'manifest.json');
const manifest = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : null;

// Source maps and the manifest are in dist/ and go out with it. They are left
// out of the count on purpose (a visitor never downloads them), and every
// label that reports the count says so.
const built = walk(dist, (file, name) => name === '.vite' || name.endsWith('.map'));
const published = new Set(['metrics.json', 'metrics.prom', 'metrics.txt', 'feed.xml']);
const files = built.filter((file) => !published.has(path.relative(dist, file)));
const kind = (file) => {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.js' || ext === '.mjs') return 'js';
  if (ext === '.css') return 'css';
  if (['.webp', '.png', '.jpg', '.jpeg', '.svg', '.gif', '.avif', '.ico'].includes(ext)) return 'images';
  if (['.woff', '.woff2', '.ttf', '.otf'].includes(ext)) return 'fonts';
  return 'other';
};

const bundle = {
  files: files.length,
  bytes: 0,
  js: none(),
  css: none(),
  entry: none(),
  three: none(),
  images: { files: 0, bytes: 0 },
  fonts: { files: 0, bytes: 0 },
};
for (const file of files) {
  const bytes = statSync(file).size;
  bundle.bytes += bytes;
  const what = kind(file);
  if (what === 'js' || what === 'css') bundle[what] = add(bundle[what], weigh(file));
  else if (what === 'images' || what === 'fonts') {
    bundle[what].files += 1;
    bundle[what].bytes += bytes;
  }
  if (what === 'js' && /(^|\/)three\.module-/.test(file)) bundle.three = add(bundle.three, weigh(file));
}

const outputOf = (key) => (manifest && manifest[key] ? manifest[key] : null);
// A floor's chunk is listed under its source path, unless other chunks borrow
// from it: then Rollup lists it under its own name ("_Machine-<hash>.js").
const chunkOf = (module) => {
  if (!manifest || !module) return null;
  if (manifest[module]) return manifest[module];
  const name = path.basename(module).replace(/\.[^.]+$/, '');
  return Object.values(manifest).find((chunk) => chunk.isDynamicEntry && chunk.name === name && /\.js$/.test(chunk.file)) || null;
};
const sizeOf = (relative) => {
  const file = path.join(dist, relative);
  return existsSync(file) ? weigh(file) : null;
};

// Everything the first page load runs: the entry chunk and what it imports
// statically.
if (manifest) {
  const entryKey = Object.keys(manifest).find((key) => manifest[key].isEntry);
  const seen = new Set();
  const visit = (key) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    const chunk = manifest[key];
    if (!chunk) return;
    bundle.entry = add(bundle.entry, sizeOf(chunk.file));
    (chunk.imports || []).forEach(visit);
  };
  visit(entryKey);
}

const floors = (await readFloors()).map(({ module, ...floor }) => {
  const chunk = chunkOf(module);
  let js = null;
  let css = null;
  let figure = null;
  if (chunk) {
    js = sizeOf(chunk.file);
    for (const sheet of chunk.css || []) css = add(css || none(), sizeOf(sheet));
    for (const key of chunk.dynamicImports || []) {
      if (/\/scene\.js$/.test(key) && outputOf(key)) figure = add(figure || none(), sizeOf(outputOf(key).file));
    }
  }
  return { ...floor, js, css, figure };
});

// ---- the source it was built from ------------------------------------------

const source = { files: 0, lines: 0, areas: {} };
const sourceFiles = walk(path.join(root, 'src'), (file, name) => name === 'node_modules' || name === 'assets' || name === 'gallery' || name === 'media');
for (const file of sourceFiles) {
  if (!/\.(js|jsx|mjs|css|md)$/.test(file)) continue;
  const lines = countLines(readFileSync(file, 'utf8'));
  const area = path.relative(path.join(root, 'src'), file).split(path.sep)[0];
  const name = area.includes('.') ? 'root' : area;
  source.areas[name] ||= { files: 0, lines: 0 };
  source.areas[name].files += 1;
  source.areas[name].lines += lines;
  source.files += 1;
  source.lines += lines;
}

// ---- its tests --------------------------------------------------------------

function runTests() {
  const testFiles = walk(path.join(root, 'src'), (file, name) => name === 'node_modules').filter((file) => /\.test\.mjs$/.test(file));
  if (!testFiles.length) return null;
  let output = '';
  try {
    output = execFileSync(process.execPath, ['--test', '--test-reporter=tap', ...testFiles], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 120000,
    });
  } catch (error) {
    output = `${error.stdout || ''}`;
  }
  const count = (label) => {
    const match = output.match(new RegExp(`^# ${label} (\\d+)`, 'm'));
    return match ? Number(match[1]) : null;
  };
  const tests = count('tests');
  if (tests === null) return null;
  return { files: testFiles.length, tests, pass: count('pass'), fail: count('fail') };
}

// ---- the journal ------------------------------------------------------------

const posts = readJournal(path.join(root, 'src/content/journal'));
const inFeed = new Set(feedPosts(posts));
for (const post of posts) {
  if (inFeed.has(post)) continue;
  console.error(`build-metrics: ${post.file} is left out of the feed (${post.date ? 'a newer post has its address' : 'it has no date'}).`);
}

// ---- this build, and the ones before it ---------------------------------------

const at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
// CI builds the commit it was handed, whatever files the workflow adds beside
// it. A build on somebody's machine is only that commit if the tree is clean.
const commit = process.env.GITHUB_SHA
  ? buildLabel(process.env.GITHUB_SHA)
  : buildLabel(git('rev-parse', 'HEAD'), Boolean(git('status', '--porcelain')));
const here = { at, commit, files: bundle.files, bytes: bundle.bytes, jsGzip: bundle.js.gzip, floors: floors.length };
// Only a deploy reads what is published: a CI build, or `npm run deploy`.
const deploying = Boolean(process.env.CI || process.env.METRICS_HISTORY);
const before = deploying ? await previousHistory({ url: `${SITE_URL}metrics.json`, limit: HISTORY_LENGTH - 1 }) : [];
const earlier = before.filter((entry) => entry.commit !== commit || !commit);

const metrics = {
  schema: 1,
  site: { name: SITE_NAME, url: SITE_URL },
  build: {
    at,
    commit,
    branch: process.env.GITHUB_REF_NAME || git('rev-parse', '--abbrev-ref', 'HEAD'),
    node: process.version,
  },
  floors,
  bundle,
  source,
  tests: runTests(),
  journal: { posts: posts.length, latest: posts[0] ? { title: posts[0].title, date: posts[0].date, slug: posts[0].slug } : null },
  history: [here, ...earlier].slice(0, HISTORY_LENGTH),
};

const exposition = prometheus({ commit, node: process.version, at, floors, bundle, source, tests: metrics.tests, posts });
const outputs = {
  'metrics.json': `${JSON.stringify(metrics, null, 2)}\n`,
  'metrics.prom': exposition,
  'metrics.txt': exposition,
  'feed.xml': feed({ siteUrl: SITE_URL, siteName: SITE_NAME, at, posts, history: metrics.history }),
};
const targets = [dist];
if (alsoPublic) targets.push(path.join(root, 'public'));
for (const dir of targets) {
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(outputs)) writeFileSync(path.join(dir, name), text);
}
const tests = metrics.tests ? `${metrics.tests.pass}/${metrics.tests.tests} tests` : 'no tests found';
console.log(
  `metrics: ${floors.length} floors, ${bundle.files} files, ${size(bundle.bytes)}, entry ${size(bundle.entry.gzip)} gzip, ${tests}, ${posts.length} posts` +
    (alsoPublic ? ' (also in public/)' : ''),
);
