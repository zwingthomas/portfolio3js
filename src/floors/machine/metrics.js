// The build's published metrics. The production build writes metrics.json
// beside index.html (the Contact floor documents it, with metrics.prom and
// feed.xml); this floor fetches that file from its own site and shows what is
// in it. A development server has no such file, and the floor says so.
import { useEffect, useState } from 'react';

export const METRICS_FILES = ['metrics.json', 'metrics.prom', 'feed.xml'];
export const metricsUrl = (file = METRICS_FILES[0]) => `${import.meta.env.BASE_URL}${file}`;

// What an answer to the request says. Only a 404 says the file is not there,
// which is a build that did not publish one. Any other refusal (a server
// having a bad moment, too many requests) says nothing about the build: that
// is a request that did not get through.
export async function readAnswer(response) {
  if (response.status === 404) return { status: 'missing' };
  if (!response.ok) return { status: 'failed' };
  const text = await response.text();
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' ? { status: 'ready', data, bytes: text.length } : { status: 'missing' };
  } catch {
    // A development server answers an unknown path with the page itself.
    return { status: 'missing' };
  }
}

// One request for the page's whole life, shared by whoever asks. A request
// that did not get through is forgotten, so coming back to the floor tries
// again. `ask` makes the request, and is only called when no answer is in hand.
export function shareRequest(ask) {
  let request = null;
  return () => {
    if (!request) {
      const asked = Promise.resolve()
        .then(ask)
        .then(readAnswer)
        .catch(() => ({ status: 'failed' }))
        .then((answer) => {
          if (answer.status === 'failed' && request === asked) request = null;
          return answer;
        });
      request = asked;
    }
    return request;
  };
}

const load = shareRequest(() => fetch(metricsUrl(), { headers: { accept: 'application/json' }, cache: 'no-cache' }));

// { status: 'idle' | 'loading' | 'ready' | 'missing' | 'failed', data?, bytes? }
// It is asked for the first time the floor is in use.
export function usePublishedMetrics(running) {
  const [state, setState] = useState({ status: 'idle' });
  useEffect(() => {
    if (!running || typeof fetch !== 'function') return undefined;
    let gone = false;
    setState((current) => (current.status === 'ready' ? current : { status: 'loading' }));
    load().then((next) => {
      if (!gone) setState(next);
    });
    return () => {
      gone = true;
    };
  }, [running]);
  return state;
}

// ---- reading a file whose shape this floor does not fix ---------------------
//
// The build script owns the shape of metrics.json. So that the two cannot
// drift apart, the floor does not expect particular fields: it lays out
// whatever it is given. Plain values become rows, an object becomes a group of
// rows, and a list of objects becomes a table.

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isScalar = (value) => value === null || ['string', 'number', 'boolean'].includes(typeof value);

// "builtAt" and "built_at" both read "Built at".
export function label(key) {
  const words = String(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const NUMBER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const BYTES = /(bytes|size|weight|gzip|brotli)$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export function show(key, value) {
  if (value === null || value === undefined) return 'none';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'number') {
    if (BYTES.test(key) && value >= 1000) return `${NUMBER.format(value / 1000)} kB`;
    return NUMBER.format(value);
  }
  if (typeof value === 'string' && ISO_DATE.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  }
  return String(value);
}

const rowsOf = (object) =>
  Object.entries(object)
    .filter(([, value]) => isScalar(value) || (Array.isArray(value) && value.every(isScalar)))
    .map(([key, value]) => ({ key, value: Array.isArray(value) ? value.map((item) => show(key, item)).join(', ') || 'none' : show(key, value) }));

// -> [{ id, title, rows: [{ key, value }] } | { id, title, columns, rows: [[cell]] , more }]
//
// `id` is what tells the groups apart, for a list that needs each of its
// items told apart. A title cannot do that: the file's own plain values are
// titled "Build", and so is a group the file itself calls `build`.
export function layOut(data, limit = 14) {
  if (!isPlain(data)) return [];
  const groups = [];
  const top = rowsOf(data);
  if (top.length) groups.push({ id: 'top', title: 'Build', rows: top });
  for (const [key, value] of Object.entries(data)) {
    if (isPlain(value)) {
      const rows = rowsOf(value);
      if (rows.length) groups.push({ id: `in ${key}`, title: label(key), rows });
    } else if (Array.isArray(value) && value.length > 0 && value.every(isPlain)) {
      const columns = [...new Set(value.flatMap((item) => Object.keys(item).filter((name) => isScalar(item[name]))))].slice(0, 6);
      if (!columns.length) continue;
      groups.push({
        id: `in ${key}`,
        title: label(key),
        columns,
        // A column is kept when any row has a plain value in it; a row that
        // holds something else there (a group of its own) leaves the cell empty.
        rows: value.slice(0, limit).map((item) => columns.map((name) => (name in item && isScalar(item[name]) ? show(name, item[name]) : ''))),
        more: Math.max(0, value.length - limit),
      });
    }
  }
  return groups;
}
