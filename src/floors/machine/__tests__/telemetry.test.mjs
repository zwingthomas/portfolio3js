// node --test src/floors/machine/__tests__/telemetry.test.mjs
//
// The machine room's readings are taken by the browser, so most of telemetry.js
// cannot be run here. What can be is how a reading is put into words, and how
// the steps of the page's load are picked out of what the browser reports,
// which decides whether "Fully loaded" is on the page or missing from it.

import test from 'node:test';
import assert from 'node:assert/strict';
import { followLoad, loadSteps, milliseconds, sameLoad, size, span, summarise } from '../telemetry.js';

// A navigation entry part-way through a load: the page has its first byte and
// has run its scripts, and the load event has not ended yet.
const LOADING = { type: 'reload', responseStart: 31.5, domContentLoadedEventEnd: 212.4, loadEventEnd: 0 };
const LOADED = { ...LOADING, loadEventEnd: 640.2 };
const PAINTS = { 'first-paint': 180.1, 'first-contentful-paint': 181.3 };

const names = (reading) => reading.steps.map(([name]) => name);

test('a step that has not happened yet is left out, not shown as zero', () => {
  assert.deepEqual(names(loadSteps(LOADING, PAINTS)), ['First byte', 'First paint', 'First content', 'Document ready']);
  assert.deepEqual(names(loadSteps(LOADING)), ['First byte', 'Document ready']);
});

test('once the browser reports the end of the load, "Fully loaded" is there, with how the page arrived', () => {
  const reading = loadSteps(LOADED, PAINTS);
  assert.deepEqual(names(reading), ['First byte', 'First paint', 'First content', 'Document ready', 'Fully loaded']);
  assert.deepEqual(reading.steps[4], ['Fully loaded', 640.2]);
  assert.equal(reading.how, 'reload');
});

test('a browser that reports one paint and not the other still gets its row', () => {
  assert.deepEqual(names(loadSteps(LOADED, { 'first-contentful-paint': 181.3 })), ['First byte', 'First content', 'Document ready', 'Fully loaded']);
});

test('reading again is only news when something has changed', () => {
  // The floor reads again when the load ends and when a paint is reported,
  // and leaves the page alone unless the reading is different.
  assert.equal(sameLoad(loadSteps(LOADING, PAINTS), loadSteps(LOADING, PAINTS)), true);
  assert.equal(sameLoad(loadSteps(LOADING, PAINTS), loadSteps(LOADED, PAINTS)), false);
  assert.equal(sameLoad(loadSteps(LOADED), loadSteps(LOADED, PAINTS)), false);
  assert.equal(sameLoad(loadSteps(LOADED, PAINTS), loadSteps({ ...LOADED, type: 'navigate' }, PAINTS)), false);
  // A browser that reports nothing reports the same nothing twice.
  assert.equal(sameLoad(undefined, undefined), true);
  assert.equal(sameLoad(undefined, loadSteps(LOADED)), false);
});

// followLoad listens to the window for the end of the load and to the browser
// for paints. Node has neither, so these stand in: each remembers who is
// listening and lets a test say that the thing has happened.
function browser({ paints = true } = {}) {
  const loads = new Set();
  const observers = new Set();
  globalThis.window = {
    addEventListener: (type, heard) => type === 'load' && loads.add(heard),
    removeEventListener: (type, heard) => type === 'load' && loads.delete(heard),
  };
  globalThis.PerformanceObserver = class {
    static supportedEntryTypes = paints ? ['navigation', 'paint', 'resource'] : ['navigation', 'resource'];
    constructor(heard) {
      this.heard = heard;
    }
    observe() {
      observers.add(this);
    }
    disconnect() {
      observers.delete(this);
    }
  };
  return {
    load: () => loads.forEach((heard) => heard()),
    paint: () => observers.forEach((observer) => observer.heard()),
    listening: () => loads.size + observers.size,
  };
}

const aMoment = () => new Promise((resolve) => setTimeout(resolve, 5));

test('a floor landed on before the page has finished loading reads again when the load ends', async () => {
  const page = browser();
  let reads = 0;
  const stop = followLoad(() => {
    reads += 1;
  });
  // Once at once: on a visit that arrives by the lift, this is the whole story.
  assert.equal(reads, 1);
  page.load();
  // Not inside the load event itself: the browser has not written its end down yet.
  assert.equal(reads, 1);
  await aMoment();
  assert.equal(reads, 2);
  stop();
});

test('it reads again when a paint is reported, and not at all once it is stopped', async () => {
  const page = browser();
  let reads = 0;
  const stop = followLoad(() => {
    reads += 1;
  });
  page.paint();
  await aMoment();
  assert.equal(reads, 2);
  // A paint and the end of the load in the same breath are one reading.
  page.paint();
  page.load();
  await aMoment();
  assert.equal(reads, 3);
  // Stopped with a reading still on its way: it never arrives.
  page.load();
  stop();
  assert.equal(page.listening(), 0);
  page.load();
  page.paint();
  await aMoment();
  assert.equal(reads, 3);
});

test('a browser that reports no paints is only listened to for the end of the load', async () => {
  const page = browser({ paints: false });
  let reads = 0;
  const stop = followLoad(() => {
    reads += 1;
  });
  assert.equal(page.listening(), 1);
  page.load();
  await aMoment();
  assert.equal(reads, 2);
  stop();
  assert.equal(page.listening(), 0);
});

test('sizes, spans and times read as a person would write them', () => {
  assert.deepEqual([0, 999, 1000, 99949, 99950, 999499, 999500, 99.95e6, 999.5e6].map(size), [
    '0 B',
    '999 B',
    '1.0 kB',
    '99.9 kB',
    '100 kB',
    '999 kB',
    '1.00 MB',
    '100 MB',
    '1.0 GB',
  ]);
  assert.equal(size(undefined), '');
  assert.deepEqual([0, 59999, 60000, 3599999, 3600000].map(span), ['0 s', '59 s', '1 min 0 s', '59 min 59 s', '1 h 0 min']);
  assert.deepEqual([0, 12.4, 1000, 1234.5].map(milliseconds), ['0 ms', '12 ms', '1.00 s', '1.23 s']);
});

test('the files a page has loaded add up by kind, largest kind first', () => {
  const totals = summarise([
    { kind: 'script', size: 4000, transferred: 1200 },
    { kind: 'image', size: 9000, transferred: 0 },
    { kind: 'script', size: 0, transferred: 0 },
  ]);
  assert.equal(totals.files, 3);
  assert.equal(totals.size, 13000);
  assert.equal(totals.transferred, 1200);
  assert.equal(totals.unsized, 1);
  assert.deepEqual(totals.kinds, [
    { kind: 'image', files: 1, size: 9000 },
    { kind: 'script', files: 2, size: 4000 },
  ]);
});
