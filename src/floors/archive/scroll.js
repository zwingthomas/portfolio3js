import { useEffect, useState } from 'react';

// The floor scrolls inside the building's .room-scroll element, not the
// document. These helpers look only at that element.

const roomOf = (node) => (node ? node.closest('.room-scroll') : null);

// Bring a cell to the top of the room, under the notebook's own bar.
export function scrollToNode(node, smooth) {
  if (node) node.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
}

// Scroll only if the node is out of sight: above the bar or below the fold.
export function reveal(node, smooth) {
  const room = roomOf(node);
  if (!room) return;
  const frame = room.getBoundingClientRect();
  const box = node.getBoundingClientRect();
  const top = frame.top + (parseFloat(getComputedStyle(node).scrollMarginTop) || 0);
  if (box.top >= top - 1 && box.bottom <= frame.bottom - 24) return;
  scrollToNode(node, smooth);
}

// Which of the page's sections is at the top of the room right now. A section
// is one element, or several that follow one another (the prose under a
// heading and the cell after it): `sections` is a list of lists of ids, and
// what comes back is the first id of the section in view.
export function useCurrentSection(sections) {
  const [current, setCurrent] = useState(null);
  useEffect(() => {
    const found = sections
      .map((ids) => ({ id: ids[0], nodes: ids.map((id) => document.getElementById(id)).filter(Boolean) }))
      .filter((section) => section.nodes.length);
    if (!found.length || typeof IntersectionObserver === 'undefined') return undefined;
    const inView = new Set();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inView.add(entry.target.id);
          else inView.delete(entry.target.id);
        }
        const first = found.find((section) => section.nodes.some((node) => inView.has(node.id)));
        setCurrent(first ? first.id : null);
      },
      { root: roomOf(found[0].nodes[0]), rootMargin: '-14% 0px -70% 0px' },
    );
    for (const section of found) for (const node of section.nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [sections]);
  return current;
}
