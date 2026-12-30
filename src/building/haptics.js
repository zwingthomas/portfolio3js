// The little a phone can add to the feel of the lift: a tick as the lever
// passes a notch, a nudge as the car sets off, a soft double knock as it
// lands.
//
// Vibration is a courtesy, never something the lift waits on or needs. Only
// some browsers have it (Chrome and Firefox on Android do; Safari on an iPhone
// does not), a browser allows it only after the visitor has touched the page,
// and a phone on silent or Do Not Disturb may swallow it. So every call here is
// a question the browser may refuse, quietly: nothing is logged, nothing is
// thrown, and nothing is asked of a browser that would only refuse.

// How long each thing is felt, in milliseconds (a list is buzz, pause, buzz).
// All of them are short: this is a tick under a fingertip, not an alarm.
export const FEEL = {
  notch: 4,
  doors: 7,
  depart: 14,
  pass: 5,
  arrive: [16, 38, 9],
};

// The least time between two ticks of the lever, so a wheel spun fast is a
// purr and not one long buzz.
const NOTCH_GAP = 38;

// `host` is the window (or a stand-in for one, in tests).
export function createHaptics(host = typeof window === 'undefined' ? null : window) {
  const browser = host && host.navigator;
  const able = Boolean(browser && typeof browser.vibrate === 'function');
  // A phone or a tablet: something held in the hand. A laptop with a
  // touchscreen has nothing to shake, and says so by having a mouse first.
  const handheld = () => {
    try {
      return Boolean(host.matchMedia && host.matchMedia('(pointer: coarse)').matches);
    } catch {
      return false;
    }
  };
  // The browser refuses, and says so on its console, until the visitor has
  // touched the page. It keeps count itself where it can be asked; where it
  // cannot, the first touch or key is listened for.
  let touched = false;
  const onTouch = () => {
    touched = true;
  };
  if (able && host.addEventListener) {
    for (const type of ['pointerdown', 'keydown', 'touchend']) {
      host.addEventListener(type, onTouch, { capture: true, passive: true });
    }
  }
  const allowed = () => {
    const activation = browser.userActivation;
    return activation ? Boolean(activation.hasBeenActive) : touched;
  };
  let quiet = false;
  let lastNotch = -Infinity;

  function buzz(pattern) {
    if (!able || quiet || !allowed() || !handheld()) return false;
    if (host.document && host.document.hidden) return false;
    try {
      return Boolean(browser.vibrate(pattern));
    } catch {
      return false;
    }
  }

  return {
    // Whether this browser can be asked at all.
    able,
    // Nothing is felt while this is on (the visitor has asked for less motion).
    setQuiet(value) {
      quiet = Boolean(value);
    },
    notch(now) {
      if (now - lastNotch < NOTCH_GAP) return false;
      lastNotch = now;
      return buzz(FEEL.notch);
    },
    doors: () => buzz(FEEL.doors),
    depart: () => buzz(FEEL.depart),
    pass: () => buzz(FEEL.pass),
    arrive: () => buzz(FEEL.arrive),
    dispose() {
      if (able && host.removeEventListener) {
        for (const type of ['pointerdown', 'keydown', 'touchend']) host.removeEventListener(type, onTouch, { capture: true });
      }
    },
  };
}
