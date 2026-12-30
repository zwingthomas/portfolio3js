// The cab's pictures, decoded ahead of the moment it has to appear.
//
// While a visitor is in a room the cab is not drawn, and a browser lets go of
// pictures it is not drawing. The cab comes back the instant a scroll runs
// past the end of the page, and decoding its mat, its lever and its plates on
// that same frame costs the walk back its first frames. So when the visitor is
// nearing the end of a page the pictures are asked for again, quietly.

import arm from './assets/cab-lever-arm-v1.webp';
import dial from './assets/cab-lever-dial-v1.webp';
import marble from './assets/cab-clock-marble-v1.webp';
import prism from './assets/cab-prism-frame-v1.webp';
import rug from './assets/cab-rug-zwinger-v3.webp';

const PICTURES = [rug, dial, arm, prism, marble];
// Asking again sooner than this would be asking for what is still to hand.
const AGAIN = 12000;

let last = -Infinity;
// Held so that the pictures are not let go of between the asking and the walk.
let held = [];

export function warmCab(now = performance.now()) {
  if (now - last < AGAIN || typeof Image !== 'function') return false;
  last = now;
  held = PICTURES.map((source) => {
    const picture = new Image();
    picture.decoding = 'async';
    picture.src = source;
    if (typeof picture.decode === 'function') picture.decode().catch(() => {});
    return picture;
  });
  return held.length > 0;
}
