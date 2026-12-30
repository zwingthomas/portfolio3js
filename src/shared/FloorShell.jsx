import { FLOORS, floorIndexBySlug } from '../building/floors.js';
import { useBuilding } from '../building/context.js';
import './floor.css';

const ARROWS = {
  up: 'M6 10V2.5M2.5 5.8 6 2.3l3.5 3.5',
  down: 'M6 2v7.5M2.5 6.2 6 9.7l3.5-3.5',
  across: 'M2 6h7.5M6.2 2.5 9.7 6 6.2 9.5',
};

function Arrow({ way }) {
  return (
    <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
      <path
        d={ARROWS[way]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Wraps a floor's page and ends it with the landing: the stops directly above
// and below, one ride sideways to a floor that is not next door (floors.js
// says which, and why), and the way back to the cab. A floor themes the
// landing by setting --landing-* custom properties on its own root class, and
// passes viz="dark" when its charts sit on a dark surface.
export default function FloorShell({ className = '', viz, children }) {
  const { floor, index, ride, recall } = useBuilding();
  const above = FLOORS[index + 1];
  const below = FLOORS[index - 1];
  const across = floor.across ? FLOORS[floorIndexBySlug(floor.across.slug)] : null;
  return (
    <div className={`floor ${className}`} data-floor={floor.slug} data-viz={viz}>
      {children}
      <footer className="landing">
        <div className="landing-inner">
          <p className="landing-where">
            <span className="landing-key">{floor.key}</span>
            You are on floor {floor.key}, {floor.name}.
          </p>
          <div className="landing-stops">
            {above && (
              <button
                type="button"
                className="landing-stop"
                onClick={() => ride(above.slug)}
                aria-label={`${above.name}. ${above.blurb} Up one floor, to ${above.key}.`}
              >
                <span className="landing-name">{above.name}</span>
                <span className="landing-blurb">{above.blurb}</span>
                <span className="landing-direction">
                  <Arrow way="up" />
                  Up one floor, to {above.key}
                </span>
              </button>
            )}
            {below && (
              <button
                type="button"
                className="landing-stop"
                onClick={() => ride(below.slug)}
                aria-label={`${below.name}. ${below.blurb} Down one floor, to ${below.key}.`}
              >
                <span className="landing-name">{below.name}</span>
                <span className="landing-blurb">{below.blurb}</span>
                <span className="landing-direction">
                  <Arrow way="down" />
                  Down one floor, to {below.key}
                </span>
              </button>
            )}
            {across && (
              <button
                type="button"
                className="landing-stop"
                onClick={() => ride(across.slug)}
                aria-label={`${across.name}. ${floor.across.why} Across the building, to ${across.key}.`}
              >
                <span className="landing-name">{across.name}</span>
                <span className="landing-blurb">{floor.across.why}</span>
                <span className="landing-direction">
                  <Arrow way="across" />
                  Across the building, to {across.key}
                </span>
              </button>
            )}
          </div>
          <div className="landing-actions">
            <button type="button" onClick={recall}>
              Return to the elevator
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
