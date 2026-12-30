import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

// State that survives a reload. Used by the mini-games for their best scores.
// Storage can be unavailable (private mode, blocked cookies): then it is just
// ordinary state.
export function useStoredState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? initial : JSON.parse(raw);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Nothing to do: the value still lives in memory for this visit.
    }
  }, [key, value]);
  return [value, setValue];
}

const motionQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)');

function subscribeMotion(listener) {
  const query = motionQuery();
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, () => motionQuery().matches);
}

// Calls `callback` every `delay` milliseconds while `delay` is a number.
export function useInterval(callback, delay) {
  const saved = useRef(callback);
  useEffect(() => {
    saved.current = callback;
  }, [callback]);
  useEffect(() => {
    if (delay === null || delay === undefined) return undefined;
    const timer = setInterval(() => saved.current(), delay);
    return () => clearInterval(timer);
  }, [delay]);
}

// The rendered width of an element, for charts that draw at real pixel size.
export function useWidth(ref, fallback = 640) {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const measure = () => {
      const next = Math.round(node.clientWidth);
      if (next > 0) setWidth((previous) => (previous === next ? previous : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

// Copies text and reports success for a moment, for "copied" confirmations.
// `copied` turns true only when something reached the clipboard; `copy`
// resolves to the same answer, for a caller that wants to say when it did not.
export function useCopy(timeout = 1600) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text) => {
    let done = false;
    try {
      await navigator.clipboard.writeText(text);
      done = true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        done = document.execCommand('copy');
      } catch {
        // The visitor can still select and copy by hand.
      }
      area.remove();
    }
    if (!done) return false;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), timeout);
    return true;
  };
  return [copied, copy];
}

// True while an element's content is wider than the element, so a table that
// scrolls sideways can be made reachable from the keyboard only when it does.
export function useOverflowX(ref) {
  const [overflowing, setOverflowing] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const measure = () => {
      const next = node.scrollWidth > node.clientWidth + 1;
      setOverflowing((previous) => (previous === next ? previous : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, [ref]);
  return overflowing;
}
