import { useId } from 'react';
import { useBuilding } from '../../building/context.js';
import { FLOORS } from '../../building/floors.js';
import { CAPTURED_ON, iconOf, shotFrom } from './gallery.js';
import { Arrow } from './parts.jsx';

// The business DSTBH works for has the floor above this one. Its number and
// name come from the building's directory; its pictures from the gallery.
const UPSTAIRS = FLOORS.find((floor) => floor.slug === 'seventy7');
const ICON = iconOf('seventy7');
const PAGE = shotFrom('seventy7', '/how-it-works');

// Where DSTBH is at work, shown by that business's own public page. Without
// the picture there is nothing to show here that the top of the floor has not
// already said, so the whole panel stays away.
export default function AtWork() {
  const { ride } = useBuilding();
  const headingId = useId();
  if (!UPSTAIRS || !PAGE) return null;
  return (
    <section className="ds-card ds-atwork" aria-labelledby={headingId}>
      <div className="ds-atwork-tell">
        <h2 id={headingId}>
          {ICON && <img src={ICON.src} alt="" width="28" height="28" />}
          At work for {UPSTAIRS.name}
        </h2>
        <p>
          {UPSTAIRS.name} moves a venue’s website in four steps. The second is DSTBH: the site is copied into a
          private preview that looks the same.
        </p>
        <button type="button" className="ds-button ds-button-quiet" onClick={() => ride(UPSTAIRS.slug)}>
          Ride up to floor {UPSTAIRS.key}
          <Arrow />
        </button>
      </div>
      <figure>
        <img src={PAGE.src} alt={PAGE.alt} width={PAGE.width} height={PAGE.height} loading="lazy" decoding="async" />
        <figcaption>
          {UPSTAIRS.name}’s own “How it works” page{CAPTURED_ON && `, pictured on ${CAPTURED_ON}`}.
        </figcaption>
      </figure>
    </section>
  );
}
