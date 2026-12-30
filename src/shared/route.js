// A very small hash router.
//
//   #/                     the cab
//   #/traxii/docs          a floor, plus whatever that floor does with the rest
//   #/resume/platform      a sheet laid over wherever the visitor already is
//
// Links are ordinary anchors (`href="#/traxii/docs"`). When the building moves
// the visitor itself (the lift arrives somewhere) it calls pushRoute, which
// does not fire `hashchange`, so a second event keeps every listener in step.

import { useSyncExternalStore } from 'react';
import { floorIndexBySlug } from '../building/floors.js';

const EVENT = 'routechange';
const SHEETS = new Set(['resume']);

const read = () => window.location.hash || '#/';

function subscribe(listener) {
  window.addEventListener('hashchange', listener);
  window.addEventListener('popstate', listener);
  window.addEventListener(EVENT, listener);
  return () => {
    window.removeEventListener('hashchange', listener);
    window.removeEventListener('popstate', listener);
    window.removeEventListener(EVENT, listener);
  };
}

export function useHash() {
  return useSyncExternalStore(subscribe, read, () => '#/');
}

function decode(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export function parseRoute(hash) {
  const parts = String(hash || '')
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    .map(decode);
  // An address typed by hand may carry capitals: #/Resume is the résumé desk.
  const head = parts.length ? parts[0].toLowerCase() : '';
  if (SHEETS.has(head)) return { kind: 'sheet', sheet: head, rest: parts.slice(1) };
  const index = parts.length ? floorIndexBySlug(parts[0]) : -1;
  if (index >= 0) return { kind: 'floor', index, rest: parts.slice(1) };
  return { kind: 'cab', rest: [] };
}

export function href(...parts) {
  return '#/' + parts.filter(Boolean).map(encodeURIComponent).join('/');
}

function announce() {
  window.dispatchEvent(new Event(EVENT));
}

export function pushRoute(hash, state = null) {
  if (hash === read()) return;
  window.history.pushState(state, '', hash);
  announce();
}

export function replaceRoute(hash) {
  if (hash === read()) return;
  window.history.replaceState(window.history.state, '', hash);
  announce();
}

// Sheets remember that they were opened from inside the building, and from
// where, so closing one is a real "back" and the visitor lands exactly where
// they were.
export function openSheet(hash) {
  pushRoute(hash, { sheet: true, from: read() });
}

// `fallback` is where the visitor is standing under the sheet. Back leads
// there only if that is where the sheet was opened from. A sheet reached any
// other way (a link, or Back from a floor the sheet itself sent the visitor
// to) is replaced by that place instead, so closing never moves them.
let leaving = false;
export function closeSheet(fallback = '#/') {
  // A second press before the first has landed would go back twice.
  if (leaving) return;
  const state = window.history.state;
  if (state && state.sheet && state.from === fallback) {
    leaving = true;
    const landed = () => {
      leaving = false;
      window.removeEventListener('popstate', landed);
    };
    window.addEventListener('popstate', landed);
    setTimeout(landed, 800);
    window.history.back();
  } else {
    replaceRoute(fallback);
  }
}
