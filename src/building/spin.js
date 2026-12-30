// The express service is earned: the lever has to be whirled.
//
// Four full turns inside two seconds, all one way, and no easing off: every
// 0.4 second slice of that window has to keep up most of the pace. A casual
// scroll never gets there, and neither do one or two hard flicks of a
// trackpad, because they coast and die away. Winding the lever round and
// round does.
//
// A keyboard has no way to whirl anything, so there the same door opens to ten
// quick presses of one arrow key.

export const EXPRESS = {
  turns: 4,
  window: 2000,
  slices: 5,
  // The least each slice may carry, in turns. An even pace is 0.8 a slice, so
  // the lever may dip a little but may not coast.
  sliceFloor: 0.6,
  presses: 10,
  pressWindow: 1500,
};

export function createSpinMeter(notchesPerTurn, rule = EXPRESS) {
  const need = rule.turns * notchesPerTurn;
  const sliceNeed = rule.sliceFloor * notchesPerTurn;
  const span = rule.window / rule.slices;
  let samples = [];
  let direction = 0;
  let presses = [];
  let pressDirection = 0;

  return {
    // `notches` is signed: how far the lever just moved. Returns true at the
    // moment the spin has been fast enough for long enough.
    turn(now, notches) {
      if (!notches) return false;
      const sign = Math.sign(notches);
      if (sign !== direction) {
        direction = sign;
        samples = [];
      }
      samples.push([now, Math.abs(notches)]);
      const start = now - rule.window;
      while (samples.length && samples[0][0] <= start) samples.shift();
      let total = 0;
      const bins = new Array(rule.slices).fill(0);
      for (const [time, amount] of samples) {
        total += amount;
        bins[Math.min(rule.slices - 1, Math.floor((time - start) / span))] += amount;
      }
      return total >= need && bins.every((amount) => amount >= sliceNeed);
    },

    // One fresh press of an arrow key (not a key held down), -1 or 1.
    press(now, sign) {
      if (sign !== pressDirection) {
        pressDirection = sign;
        presses = [];
      }
      presses.push(now);
      while (presses.length && now - presses[0] > rule.pressWindow) presses.shift();
      return presses.length >= rule.presses;
    },

    // How close the current spin is, 0 to 1, for the cab to show.
    level(now) {
      let total = 0;
      for (const [time, amount] of samples) {
        if (now - time < rule.window) total += amount;
      }
      return Math.min(1, total / need);
    },

    reset() {
      samples = [];
      presses = [];
      direction = 0;
      pressDirection = 0;
    },
  };
}
