#!/usr/bin/env node
// Prints every version at the résumé desk to a PDF in public/resumes/.
//
//   npm run resumes
//
// It starts this project's own dev server, opens each version in a headless
// Chrome and prints it with the site's print stylesheet, so the PDFs are the
// same pages a visitor gets from the Print button. Commit the PDFs: the
// deploy workflow does not run this.
//
// A private copy with a phone number and an email address on it (never part
// of the site) goes to private-resumes/, which git ignores:
//
//   RESUME_PHONE="…" RESUME_EMAIL="…" npm run resumes -- --private
//
// Chrome is found at CHROME_PATH, or in the usual place for the platform.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { RESUMES } from '../src/content/resumes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wantPrivate = process.argv.includes('--private');
const outDir = path.join(root, wantPrivate ? 'private-resumes' : 'public/resumes');
const phone = process.env.RESUME_PHONE || '';
const email = process.env.RESUME_EMAIL || '';

if (wantPrivate && !phone && !email) {
  console.error('--private needs RESUME_PHONE and/or RESUME_EMAIL in the environment.');
  process.exit(64);
}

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

const chromePath = findChrome();
if (!chromePath) {
  console.error('Chrome was not found. Set CHROME_PATH to a Chrome or Chromium binary.');
  process.exit(1);
}

let server;
let chrome;
let profile;
let failed = false;

try {
  server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 5291 } });
  await server.listen();
  const base = server.resolvedUrls.local[0];

  profile = mkdtempSync(path.join(tmpdir(), 'resume-chrome-'));
  const port = 9800 + Math.floor(Math.random() * 150);
  chrome = spawn(
    chromePath,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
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
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.text);
    return answer.result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  mkdirSync(outDir, { recursive: true });

  for (const resume of RESUMES) {
    await send('Page.navigate', { url: `${base}#/resume/${resume.id}` });
    let ready = false;
    for (let attempt = 0; attempt < 100 && !ready; attempt += 1) {
      await sleep(120);
      ready = await evaluate(`Boolean(document.querySelector('.sheet[data-resume="${resume.id}"]'))`).catch(() => false);
    }
    if (!ready) throw new Error(`The ${resume.id} version did not render.`);
    await evaluate('document.fonts.ready.then(() => true)');
    if (wantPrivate) {
      const fill = JSON.stringify({ phone, email });
      await evaluate(`(() => {
        const values = ${fill};
        for (const [slot, value] of Object.entries(values)) {
          const node = document.querySelector('.sheet [data-slot="' + slot + '"]');
          if (node && value) node.textContent = value;
        }
      })()`);
    }
    await evaluate(`document.title = ${JSON.stringify(`Thomas Zwinger - ${resume.headline.split(/\s+\|\s+/)[0]}`)}`);
    await sleep(150);
    const printed = await send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
    });
    const bytes = Buffer.from(printed.data, 'base64');
    const file = path.join(outDir, resume.file);
    writeFileSync(file, bytes);
    const pages = (bytes.toString('latin1').match(/\/Type\s*\/Page(?![s])/g) || []).length;
    console.log(`${path.relative(root, file)}  ${pages || '?'} page${pages === 1 ? '' : 's'}  ${(bytes.length / 1024).toFixed(0)} KB`);
  }
  socket.close();
} catch (error) {
  failed = true;
  console.error(`resumes: ${error.message}`);
} finally {
  if (chrome) chrome.kill('SIGKILL');
  if (server) await server.close();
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
