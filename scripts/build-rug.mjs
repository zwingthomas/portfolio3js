#!/usr/bin/env node
// Renders the cab's floor mat to src/building/assets/.
//
//   npm run rug
//
// The mat is not a photograph. scripts/rug/render.js path marches it in a
// headless Chrome (a deep pile, a gold rope, a fringe and its own shadow, in
// the cab's perspective and under the cab's lamp) and this script saves the
// picture as a WebP with a transparent background. Commit the picture: the
// deploy workflow does not run this.
//
//   npm run rug -- --proof /path/to/proof.png   also save a proof on a flat floor
//   npm run rug -- --backdrop '#5c391d'         the colour of that floor
//   npm run rug -- --scale 4 --passes 64        picture size, and rays to a pixel
//   npm run rug -- --quality 0.94               how hard the WebP is squeezed
//   npm run rug -- --exposure 1                 lighter or darker, as a camera would
//   npm run rug -- --passes 6 --scale 2         a quick draft
//   npm run rug -- --design /path/to/flat.png   only draw the woven design, flat
//   npm run rug -- --out /path/to/file.webp     save somewhere else
//
// Chrome is found at CHROME_PATH, or in the usual place for the platform. It
// needs a GPU: on a machine without one the render takes a long time.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
};
const out = path.resolve(option('out', path.join(root, 'src/building/assets/cab-rug-zwinger-v3.webp')));
const proof = option('proof', '');
const flat = option('design', '');
const settings = {
  scale: Number(option('scale', 4)),
  passes: Number(option('passes', 64)),
  quality: Number(option('quality', 0.94)),
  exposure: Number(option('exposure', 1)),
  backdrop: proof ? option('backdrop', '#5c391d') : null,
};

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const bytesOf = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

const chromePath = findChrome();
if (!chromePath) {
  console.error('Chrome was not found. Set CHROME_PATH to a Chrome or Chromium binary.');
  process.exit(1);
}

let chrome;
let profile;
let failed = false;

try {
  profile = mkdtempSync(path.join(tmpdir(), 'rug-chrome-'));
  const port = 9950 + Math.floor(Math.random() * 40);
  chrome = spawn(
    chromePath,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--ignore-gpu-blocklist',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let target;
  for (let attempt = 0; attempt < 80 && !target; attempt += 1) {
    await sleep(150);
    try {
      const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = pages.find((entry) => entry.type === 'page');
    } catch {
      // Chrome is still starting.
    }
  }
  if (!target) throw new Error('Chrome did not start.');

  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('Could not reach Chrome.')), { once: true });
  });
  let serial = 0;
  const waiting = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (!message.id || !waiting.has(message.id)) return;
    const { resolve, reject } = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      serial += 1;
      waiting.set(serial, { resolve, reject });
      socket.send(JSON.stringify({ id: serial, method, params }));
    });
  const evaluate = async (expression) => {
    const answer = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (answer.exceptionDetails) {
      const detail = answer.exceptionDetails.exception?.description || answer.exceptionDetails.text;
      throw new Error(detail);
    }
    return answer.result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: pathToFileURL(path.join(root, 'scripts/rug/index.html')).href });
  let ready = false;
  for (let attempt = 0; attempt < 60 && !ready; attempt += 1) {
    await sleep(100);
    ready = await evaluate("typeof window.renderRug === 'function'").catch(() => false);
  }
  if (!ready) throw new Error('The renderer page did not load.');

  if (flat) {
    const drawn = await evaluate('window.rugDesign()');
    writeFileSync(path.resolve(flat), bytesOf(drawn.png));
    console.log(`design: ${path.resolve(flat)}`);
    console.log(JSON.stringify(drawn.lettering, null, 2));
    socket.close();
    throw Object.assign(new Error('done'), { done: true });
  }

  const result = await evaluate(`window.renderRug(${JSON.stringify(settings)})`);
  const picture = bytesOf(result.webp);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, picture);
  console.log(
    `${path.relative(root, out)}  ${result.width} x ${result.height}  ${(picture.length / 1024).toFixed(0)} KB  ${result.passes} passes  ${result.seconds.toFixed(1)} s`,
  );
  const place = result.placement;
  const percent = (value) => `${(value * 100).toFixed(2)}%`;
  console.log(
    `hangs on the mat box at left ${percent(place.left)}, top ${percent(place.top)}, width ${percent(place.width)}, height ${percent(place.height)}; box aspect ${place.aspect.toFixed(4)}`,
  );
  if (proof && result.proof) {
    writeFileSync(path.resolve(proof), bytesOf(result.proof));
    console.log(`proof: ${path.resolve(proof)}`);
  }
  socket.close();
} catch (error) {
  if (!error.done) {
    failed = true;
    console.error(`rug: ${error.message}`);
  }
} finally {
  if (chrome) chrome.kill('SIGKILL');
  await sleep(200);
  if (profile) {
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // A leftover temporary profile is harmless.
    }
  }
}
process.exit(failed ? 1 : 0);
