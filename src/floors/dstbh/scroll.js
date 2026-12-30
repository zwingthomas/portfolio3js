import { useEffect, useLayoutEffect, useState } from 'react';
import { atEnd, sectionAt } from './reading.js';

// The floor scrolls inside the building's .room-scroll element, not the
// document. These helpers move that element and nothing else, so the cab and
// the page around the room never shift.

function roomOf(node) {
  return node ? node.closest('.room-scroll') : null;
}

// Height of the floor's own sticky bar, so a section is not hidden behind it.
function barHeight(room) {
  const bar = room.querySelector('.ds-top');
  return bar ? bar.offsetHeight : 0;
}

export function scrollRoomTo(node, { smooth = true, gap = 16 } = {}) {
  const room = roomOf(node);
  if (!room) return;
  const delta = node.getBoundingClientRect().top - room.getBoundingClientRect().top;
  const top = Math.max(0, room.scrollTop + delta - barHeight(room) - gap);
  room.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
}

// Scrolls only if `node` is hidden: above the sticky bar or below the fold.
export function revealInRoom(node, { smooth = true, gap = 16 } = {}) {
  const room = roomOf(node);
  if (!room) return;
  const frame = room.getBoundingClientRect();
  const box = node.getBoundingClientRect();
  const top = frame.top + barHeight(room) + gap;
  if (box.top >= top && box.bottom <= frame.bottom - gap) return;
  scrollRoomTo(node, { smooth, gap });
}

export function scrollRoomToTop(node) {
  const room = roomOf(node);
  if (room) room.scrollTop = 0;
}

// The laid-out width of an element, measured before the browser paints, so a
// layout that depends on it never flashes the wrong arrangement.
export function useMeasuredWidth(ref, guess) {
  const [width, setWidth] = useState(guess);
  useLayoutEffect(() => {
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

// Which of a page's sections is at the top of the room right now. `rootRef`
// holds the sections, each marked data-section="id". Watches only while `on`.
// `asked` is the section the address names, if it names one: at the end of the
// page it settles which of the sections a tall window could not bring to the
// top is the one being read (see reading.js).
export function useSectionInView(rootRef, on, first, asked = null) {
  const [current, setCurrent] = useState(first);
  useEffect(() => {
    const root = rootRef.current;
    const room = roomOf(root);
    if (!on || !room) return undefined;
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = room.getBoundingClientRect().top + barHeight(room) + 48;
      const tops = [...root.querySelectorAll('[data-section]')].map((node) => ({
        id: node.dataset.section,
        top: node.getBoundingClientRect().top,
      }));
      setCurrent(sectionAt(tops, line, { first, ended: atEnd(room), asked }));
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    queue();
    room.addEventListener('scroll', queue, { passive: true });
    return () => {
      room.removeEventListener('scroll', queue);
      cancelAnimationFrame(frame);
    };
  }, [rootRef, on, first, asked]);
  return current;
}
