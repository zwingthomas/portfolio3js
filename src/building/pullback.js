// Scrolling past the end of a floor walks the visitor back into the cab.
//
// The room sits inside a second scroller, the shaft, with a stretch of empty
// runway below it. While a floor's page can still scroll, the shaft never
// moves. When the page is at its end and a new scroll starts, the browser
// hands that scroll to the shaft instead (it does not do this in the middle of
// a gesture, which is the pause a visitor needs before the page lets go).
//
// The runway's scroll position is only ever an input. It is read as "how far
// back have they pulled", given to the lift as a camera position, and thrown
// away the moment the lift takes over the move, forwards or back. Nothing on
// screen is tied to it after that, so momentum left in a trackpad or a finger
// can do no harm: it is ignored until it has died away.

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// Past this the pull finishes by itself; a hand that stops short of
// `REST` is taken back into the room.
const COMMIT = 0.58;
const REST = 0.3;
// A slow mouse wheel clicks about four times a second: wait longer than one
// click before deciding the visitor has stopped.
const IDLE = 300;
// After the lift takes over, scroll here means nothing until it has been
// quiet for this long.
const QUIET = 180;

// The first few pixels barely move the camera, so the page does not twitch
// when a scroll only just spills over.
const shape = (travel) => Math.pow(travel, 1.35);

// Only the visitor's own scrolling starts a pull. A page also moves itself: a
// jump to a section asks every scroller round the target to line it up, the
// shaft included, and for a target in the last screenful of a page what the
// page cannot scroll spills onto the runway exactly as a pull would. So a
// scroll of the runway counts only if a wheel, a moving finger or a key that
// scrolls came just before it. These are how long "just before" is, in
// milliseconds, and how far a finger moves before it is scrolling and not
// tapping, in pixels.
const WHEEL_HOLD = 250;
const TOUCH_HOLD = 250;
const KEY_HOLD = 500;
const TAP_SLOP = 10;
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Spacebar', 'End', 'Home']);
// A key pressed on one of these works the control and does not scroll the page.
const CONTROLS = 'input, textarea, select, button, a[href], summary, [role="tab"], [role="slider"], [role="menuitem"], [contenteditable="true"]';

export function attachPullback({ shaft, lift, onPull, onLeave }) {
  let ignoring = false;
  let touching = false;
  let idle = 0;
  let quiet = 0;
  let last = { time: 0, cam: 0 };
  let speed = 0;
  // When each kind of hand was last on the page, and how far the finger now
  // down has moved.
  const hand = { wheel: -Infinity, touch: -Infinity, key: -Infinity, from: 0, moved: 0 };
  const byHand = () => {
    const now = performance.now();
    return (
      now - hand.wheel < WHEEL_HOLD ||
      (touching && hand.moved > TAP_SLOP) ||
      now - hand.touch < TOUCH_HOLD ||
      now - hand.key < KEY_HOLD
    );
  };

  const runway = () => Math.max(1, shaft.scrollHeight - shaft.clientHeight);

  const rest = () => {
    if (shaft.scrollTop !== 0) shaft.scrollTop = 0;
  };

  // The lift owns the camera now. Whatever the runway does next is leftover
  // momentum: keep it at the top and wait for it to stop.
  const handOver = (commit) => {
    clearTimeout(idle);
    ignoring = true;
    const carried = commit ? Math.max(0, speed) : Math.min(0, speed);
    rest();
    lift.pull(lift.values.cam, carried);
    lift.pullEnd(commit);
    if (commit && onLeave) onLeave();
    armQuiet();
  };

  function armQuiet() {
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      if (lift.values.phase === 'floor' && !touching) {
        ignoring = false;
        last = { time: 0, cam: 0 };
        speed = 0;
      } else {
        armQuiet();
      }
    }, QUIET);
  }

  const settle = () => {
    if (touching) {
      idle = setTimeout(settle, 90);
      return;
    }
    if (lift.values.phase !== 'pull') return;
    handOver(lift.values.cam >= REST);
  };

  const onScroll = () => {
    if (ignoring) {
      rest();
      armQuiet();
      return;
    }
    // The page moved the runway itself (see `byHand`): put it back.
    if (lift.values.phase !== 'pull' && shaft.scrollTop > 0 && !byHand()) {
      rest();
      return;
    }
    const cam = shape(clamp(shaft.scrollTop / runway(), 0, 1));
    const now = performance.now();
    const elapsed = now - last.time;
    if (elapsed > 0 && elapsed < 120) {
      speed = speed * 0.6 + ((cam - last.cam) / elapsed) * 0.4;
    } else {
      speed = 0;
    }
    last = { time: now, cam };

    if (!lift.pull(cam, speed)) {
      // The lift is busy, or the visitor is not standing in a room.
      ignoring = true;
      rest();
      armQuiet();
      return;
    }
    if (onPull) onPull(cam);
    clearTimeout(idle);
    if (cam <= 0) return;
    if (cam >= COMMIT && speed >= 0) {
      handOver(true);
      return;
    }
    idle = setTimeout(settle, IDLE);
  };

  const onTouchStart = (event) => {
    touching = true;
    hand.from = event.touches.length ? event.touches[0].clientY : 0;
    hand.moved = 0;
  };
  const onTouchMove = (event) => {
    if (!event.touches.length) return;
    hand.moved = Math.max(hand.moved, Math.abs(event.touches[0].clientY - hand.from));
    if (hand.moved > TAP_SLOP) hand.touch = performance.now();
  };
  const onTouchEnd = (event) => {
    touching = event.touches.length > 0;
    if (hand.moved > TAP_SLOP) hand.touch = performance.now();
  };
  const onWheel = (event) => {
    // With Control held a wheel zooms the page; it does not scroll it.
    if (!event.ctrlKey) hand.wheel = performance.now();
  };
  const onKey = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || !SCROLL_KEYS.has(event.key)) return;
    const target = event.target;
    if (target && target.closest && target.closest(CONTROLS)) return;
    hand.key = performance.now();
  };

  shaft.addEventListener('scroll', onScroll, { passive: true });
  shaft.addEventListener('wheel', onWheel, { passive: true, capture: true });
  shaft.addEventListener('touchstart', onTouchStart, { passive: true });
  shaft.addEventListener('touchmove', onTouchMove, { passive: true });
  shaft.addEventListener('touchend', onTouchEnd, { passive: true });
  shaft.addEventListener('touchcancel', onTouchEnd, { passive: true });
  window.addEventListener('keydown', onKey, true);

  return () => {
    clearTimeout(idle);
    clearTimeout(quiet);
    shaft.removeEventListener('scroll', onScroll);
    shaft.removeEventListener('wheel', onWheel, { capture: true });
    shaft.removeEventListener('touchstart', onTouchStart);
    shaft.removeEventListener('touchmove', onTouchMove);
    shaft.removeEventListener('touchend', onTouchEnd);
    shaft.removeEventListener('touchcancel', onTouchEnd);
    window.removeEventListener('keydown', onKey, true);
    // Taken off in the middle of a pull (the window shrank to the plain
    // layout, a sheet was laid over the room): nobody is left to finish it,
    // so put the visitor back in the room.
    if (lift.values.phase === 'pull') lift.pullEnd(false);
    rest();
  };
}
