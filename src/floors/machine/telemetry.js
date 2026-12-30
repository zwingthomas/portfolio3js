// Live readings, taken from the running page by the browser's own Performance
// API. Nothing here is sent anywhere: every number is read, shown and dropped.
//
// Each hook measures only while `running` is true, which the floor ties to the
// visitor standing in the room. A reading the browser cannot give comes back as
// `undefined`, so the floor can say so instead of showing a stand-in.
import { useEffect, useState } from 'react';

const has = (name) => typeof performance !== 'undefined' && typeof performance[name] === 'function';

// ---- words for numbers ------------------------------------------------------

export function size(bytes) {
  if (!(bytes >= 0)) return '';
  if (bytes < 1000) return `${Math.round(bytes)} B`;
  if (bytes < 999500) return `${(bytes / 1000).toFixed(bytes < 99950 ? 1 : 0)} kB`;
  if (bytes < 999.5e6) return `${(bytes / 1e6).toFixed(bytes < 99.95e6 ? 2 : 0)} MB`;
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

export function span(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h} h ${m} min`;
  if (m) return `${m} min ${s} s`;
  return `${s} s`;
}

export const milliseconds = (ms) => (ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`);

// ---- frame rate -------------------------------------------------------------

const WINDOW_MS = 500;
export const FRAME_HISTORY = 60; // half-second windows: thirty seconds
const SLOW_WINDOWS = 20; // ten seconds

// Frames are counted from requestAnimationFrame. Every half second:
//   fps       frames in that window, per second
//   slowest   the longest gap between two frames in the last ten seconds, in ms
//   history   fps for each of the last sixty windows, oldest first
// `undefined` when the browser has no requestAnimationFrame, `null` until the
// first window is in (and whenever it is not running).
export function useFrameRate(running) {
  const [reading, setReading] = useState(null);
  const supported = typeof requestAnimationFrame === 'function';
  useEffect(() => {
    if (!running || !supported) return undefined;
    let frame = 0;
    let last = 0;
    let opened = 0;
    let frames = 0;
    let longest = 0;
    const history = [];
    const slow = [];
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      if (!last) {
        opened = now;
      } else if (now - last > 1000) {
        // The tab was away. That is not a slow frame: start the window again.
        opened = now;
        frames = 0;
        longest = 0;
      } else {
        frames += 1;
        longest = Math.max(longest, now - last);
      }
      last = now;
      if (now - opened >= WINDOW_MS && frames > 0) {
        history.push((frames * 1000) / (now - opened));
        slow.push(longest);
        if (history.length > FRAME_HISTORY) history.shift();
        if (slow.length > SLOW_WINDOWS) slow.shift();
        setReading({ fps: history[history.length - 1], slowest: Math.max(...slow), history: history.slice() });
        opened = now;
        frames = 0;
        longest = 0;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setReading(null);
    };
  }, [running, supported]);
  return supported ? reading : undefined;
}

// ---- time on the page -------------------------------------------------------

// Once a second while running:
//   page    ms since the browser began loading this page (performance.now())
//   floor   ms the visitor has been standing in this room, this time
const sinceLoad = () => (typeof performance !== 'undefined' ? performance.now() : 0);

export function usePageClock(running) {
  const [clock, setClock] = useState(() => ({ page: sinceLoad(), floor: 0 }));
  useEffect(() => {
    if (!running) return undefined;
    const arrived = sinceLoad();
    const tick = () => setClock({ page: sinceLoad(), floor: sinceLoad() - arrived });
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [running]);
  return clock;
}

// ---- memory -----------------------------------------------------------------

// Chromium reports its JavaScript heap to a page as performance.memory. No
// other engine does, and none of them reports a page's whole memory without
// conditions this site does not meet. Every two seconds while running:
//   { used, total, limit }  in bytes
// `undefined` where the browser does not offer it.
function readHeap() {
  const memory = typeof performance !== 'undefined' ? performance.memory : undefined;
  if (!memory || !(memory.usedJSHeapSize > 0)) return undefined;
  return { used: memory.usedJSHeapSize, total: memory.totalJSHeapSize, limit: memory.jsHeapSizeLimit };
}

export function useHeap(running) {
  const [heap, setHeap] = useState(readHeap);
  useEffect(() => {
    if (!running || readHeap() === undefined) return undefined;
    const tick = () => setHeap(readHeap());
    tick();
    const timer = setInterval(tick, 2000);
    return () => clearInterval(timer);
  }, [running]);
  return heap;
}

// ---- what the page has loaded -----------------------------------------------

const KINDS = [
  ['script', /\.(m?jsx?|tsx?)$/],
  ['style', /\.css$/],
  ['font', /\.(woff2?|ttf|otf)$/],
  ['image', /\.(png|jpe?g|webp|avif|gif|svg|ico)$/],
  ['data', /\.(json|xml|prom|txt|webmanifest)$/],
];

export const KIND_NAMES = { script: 'Scripts', style: 'Stylesheets', font: 'Fonts', image: 'Images', data: 'Data', other: 'Other' };

function describe(entry) {
  let path = entry.name;
  let local = false;
  try {
    const url = new URL(entry.name);
    local = url.origin === window.location.origin;
    path = local ? url.pathname : url.host + url.pathname;
    // Shown from the site's own folder, without the address in front.
    const base = new URL(import.meta.env.BASE_URL, window.location.origin).pathname;
    if (local && path.startsWith(base)) path = path.slice(base.length) || '/';
  } catch {
    // Not a URL the browser could parse: show it as it came.
  }
  const found = KINDS.find(([, pattern]) => pattern.test(path));
  return {
    path,
    local,
    kind: found ? found[0] : 'other',
    // The file itself, unpacked. Zero means the browser was not told.
    size: entry.decodedBodySize,
    // What crossed the network for it. Zero means it came from the cache.
    transferred: entry.transferSize,
    ms: entry.duration,
    at: entry.startTime,
  };
}

function readResources() {
  if (!has('getEntriesByType')) return undefined;
  return performance.getEntriesByType('resource').map(describe);
}

// Every file the page has fetched since it began to load, from the browser's
// resource timing entries. It is read once when the floor is drawn, and kept up
// to date while running (a new chunk arrives when a floor or the arcade loads).
// `undefined` where the browser keeps no such list.
export function useResources(running) {
  const [list, setList] = useState(readResources);
  useEffect(() => {
    if (!running) return undefined;
    setList(readResources());
    if (typeof PerformanceObserver !== 'function') return undefined;
    let timer = 0;
    const observer = new PerformanceObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => setList(readResources()), 300);
    });
    try {
      observer.observe({ type: 'resource' });
    } catch {
      return undefined;
    }
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [running]);
  return list;
}

// The same list, added up: by kind, and in all.
export function summarise(list) {
  const kinds = {};
  let bytes = 0;
  let transferred = 0;
  let unsized = 0;
  for (const file of list) {
    const group = kinds[file.kind] || (kinds[file.kind] = { kind: file.kind, files: 0, size: 0 });
    group.files += 1;
    group.size += file.size;
    bytes += file.size;
    transferred += file.transferred;
    if (!(file.size > 0)) unsized += 1;
  }
  return {
    files: list.length,
    size: bytes,
    transferred,
    unsized,
    kinds: Object.values(kinds).sort((a, b) => b.size - a.size),
  };
}

// ---- how the page loaded ----------------------------------------------------

// From the navigation and paint entries. Times are ms after the navigation
// began; a step that has not happened (or is not reported) is left out.
// `paints` holds the time of each paint entry under its name.
export function loadSteps(navigation, paints = {}) {
  const steps = [
    ['First byte', navigation.responseStart],
    ['First paint', paints['first-paint']],
    ['First content', paints['first-contentful-paint']],
    ['Document ready', navigation.domContentLoadedEventEnd],
    ['Fully loaded', navigation.loadEventEnd],
  ].filter(([, at]) => at > 0);
  return { steps, how: navigation.type };
}

function readLoad() {
  if (!has('getEntriesByType')) return undefined;
  const [navigation] = performance.getEntriesByType('navigation');
  if (!navigation) return undefined;
  const paints = Object.fromEntries(performance.getEntriesByType('paint').map((entry) => [entry.name, entry.startTime]));
  return loadSteps(navigation, paints);
}

// Whether two readings say the same, so that asking again leaves the page
// alone when nothing new has happened.
export function sameLoad(a, b) {
  if (!a || !b) return a === b;
  return (
    a.how === b.how &&
    a.steps.length === b.steps.length &&
    a.steps.every(([name, at], index) => name === b.steps[index][0] && at === b.steps[index][1])
  );
}

// Calls `read` now, and again whenever the browser has more to say about how
// the page loaded: when the load ends, and when it reports a paint (a tab
// opened in the background is not painted until somebody looks at it).
// Returns what stops it.
export function followLoad(read) {
  read();
  // The browser writes down when the load ended only once everything that
  // was listening for it has run, so it is asked a moment afterwards.
  let timer = 0;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(read, 0);
  };
  window.addEventListener('load', soon);
  let paints = null;
  const reported = typeof PerformanceObserver === 'function' ? PerformanceObserver.supportedEntryTypes || [] : [];
  if (reported.includes('paint')) {
    try {
      paints = new PerformanceObserver(soon);
      paints.observe({ type: 'paint', buffered: true });
    } catch {
      paints = null;
    }
  }
  return () => {
    window.removeEventListener('load', soon);
    if (paints) paints.disconnect();
    clearTimeout(timer);
  };
}

// Read when the floor is drawn, and again each time it comes into use. A
// floor that is landed on directly is in use before the page has finished
// loading, so for as long as it is in use the reading follows the load.
export function useLoadTimings(running) {
  const [timings, setTimings] = useState(readLoad);
  useEffect(() => {
    if (!running) return undefined;
    return followLoad(() => {
      const next = readLoad();
      setTimings((previous) => (sameLoad(previous, next) ? previous : next));
    });
  }, [running]);
  return timings;
}
