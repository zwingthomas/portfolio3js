import { useEffect, useRef, useState } from 'react';
import { FLOORS } from './floors.js';

// The call panel that follows a visitor onto every floor: back to the cab, or
// straight to another floor.
//
// It floats over the page, so it tucks under the edge of the window while the
// visitor reads down. Scrolling back up, reaching either end of the page, or
// bringing the pointer to the bottom edge returns it. Only the visitor's own
// scrolling brings it back: when a floor moves the page itself (a jump to a
// section, a result scrolled into view), the dock stays where it was instead
// of landing on top of what the floor just showed. `scroller` is a ref to the
// element the floor scrolls in.
const NEAR_END = 96;
const DOWN_TO_TUCK = 48;
const UP_TO_RETURN = 10;

export default function Dock({ visible, floorIndex, scroller, onElevator, onRide }) {
  const [open, setOpen] = useState(false);
  const [tucked, setTucked] = useState(false);
  // Someone is typing on the floor: the dock stays out from under their words.
  const [typing, setTyping] = useState(false);
  const menu = useRef(null);
  // The button that opens the floor menu: the keyboard goes back to it when
  // the menu closes under it.
  const toggle = useRef(null);
  const floor = FLOORS[floorIndex];

  useEffect(() => {
    if (!visible) setOpen(false);
    setTucked(false);
  }, [visible, floorIndex]);

  useEffect(() => {
    const node = scroller ? scroller.current : null;
    if (!visible || !node) return undefined;
    let last = node.scrollTop;
    let down = 0;
    let up = 0;
    // When the visitor last touched something that scrolls. A finger leaves a
    // page coasting for a couple of seconds; a wheel or a key does not.
    let input = { time: -Infinity, coast: 0 };
    // A mouse button held down on the page: the scrollbar being dragged is the
    // visitor's hand too, for as long as the drag lasts.
    let pressed = false;
    const byHand = () => pressed || performance.now() - input.time < input.coast;
    const noteWheel = () => {
      input = { time: performance.now(), coast: 700 };
    };
    const onDown = () => {
      pressed = true;
      noteWheel();
    };
    const onUp = () => {
      pressed = false;
    };
    const noteTouch = () => {
      input = { time: performance.now(), coast: 2600 };
    };
    const onScroll = () => {
      const top = node.scrollTop;
      const delta = top - last;
      last = top;
      if (delta > 0) {
        up = 0;
        down += delta;
      } else if (delta < 0) {
        down = 0;
        up -= delta;
      }
      if (!byHand()) {
        // The floor moved the page. Get out of the way if it went down, and
        // otherwise stay put.
        if (down > DOWN_TO_TUCK && top >= NEAR_END) setTucked(true);
        return;
      }
      if (top < NEAR_END || node.scrollHeight - node.clientHeight - top < NEAR_END) {
        down = 0;
        up = 0;
        setTucked(false);
      } else if (down > DOWN_TO_TUCK) {
        setTucked(true);
      } else if (up > UP_TO_RETURN) {
        setTucked(false);
      }
    };
    const onPointer = (event) => {
      // Some browsers do not report the button coming up after a scrollbar
      // drag; a pointer moving with no button down says the same.
      if (event.buttons === 0) pressed = false;
      if (event.pointerType === 'mouse' && event.clientY > window.innerHeight - 72) setTucked(false);
    };
    const writes = (target) =>
      Boolean(target && target.closest && target.closest('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select, [contenteditable="true"]'));
    const onFocusIn = (event) => setTyping(writes(event.target));
    const onFocusOut = () => setTyping(false);
    node.addEventListener('scroll', onScroll, { passive: true });
    node.addEventListener('wheel', noteWheel, { passive: true });
    node.addEventListener('touchmove', noteTouch, { passive: true });
    node.addEventListener('touchend', noteTouch, { passive: true });
    node.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    node.addEventListener('focusin', onFocusIn);
    node.addEventListener('focusout', onFocusOut);
    window.addEventListener('keydown', noteWheel);
    window.addEventListener('pointermove', onPointer, { passive: true });
    return () => {
      node.removeEventListener('scroll', onScroll);
      node.removeEventListener('wheel', noteWheel);
      node.removeEventListener('touchmove', noteTouch);
      node.removeEventListener('touchend', noteTouch);
      node.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      node.removeEventListener('focusin', onFocusIn);
      node.removeEventListener('focusout', onFocusOut);
      setTyping(false);
      window.removeEventListener('keydown', noteWheel);
      window.removeEventListener('pointermove', onPointer);
    };
  }, [visible, floorIndex, scroller]);

  useEffect(() => {
    if (!open) return undefined;
    const away = (event) => {
      if (menu.current && !menu.current.contains(event.target)) setOpen(false);
    };
    const key = (event) => {
      if (event.key !== 'Escape') return;
      // The menu goes, and the keyboard with it unless it is handed on.
      const inside = menu.current && menu.current.contains(document.activeElement);
      setOpen(false);
      if (inside && toggle.current) toggle.current.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  return (
    <nav
      className="dock"
      data-visible={visible || undefined}
      data-tucked={((tucked || typing) && !open) || undefined}
      inert={!visible}
      aria-label="Elevator"
    >
      <button type="button" className="dock-button" onClick={onElevator}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M2 14V2h12v12M8 2v12M5.2 8H5m6 0h-.2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
        <span>Elevator</span>
      </button>
      <div className="dock-floors" ref={menu}>
        <button
          type="button"
          className="dock-button dock-current"
          ref={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Floor ${floor.key}, ${floor.name}. Choose another floor`}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="dock-key">{floor.key}</span>
          <span className="dock-name">{floor.name}</span>
          <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
            <path d="M2.5 7.5 6 4l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <ul className="dock-menu" role="menu">
            {FLOORS.map((entry, index) => ({ entry, index }))
              .reverse()
              .map(({ entry, index }) => (
                <li key={entry.slug} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    aria-current={index === floorIndex ? 'true' : undefined}
                    aria-label={`${entry.key}, ${entry.name}, ${entry.genre}`}
                    onClick={() => {
                      setOpen(false);
                      if (index !== floorIndex) onRide(index);
                      else if (toggle.current) toggle.current.focus({ preventScroll: true });
                    }}
                  >
                    <span className="dock-key">{entry.key}</span>
                    <span className="dock-name">{entry.name}</span>
                    <span className="dock-genre">{entry.genre}</span>
                  </button>
                </li>
              ))}
          </ul>
        )}
      </div>
    </nav>
  );
}
