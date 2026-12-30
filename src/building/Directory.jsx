import { useState } from 'react';
import { CROSSINGS, FLOORS } from './floors.js';
import Overlay from '../shared/Overlay.jsx';

const COUNT_WORDS = [
  'No',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
];
const FLOOR_WORD = COUNT_WORDS[FLOORS.length] || String(FLOORS.length);

// The map lays the floors round a wheel the way the lever does: the machine
// room at nine o'clock, climbing clockwise, one notch a floor.
const NOTCH = 360 / FLOORS.length;
const SIZE = 240;
const RADIUS = 92;
const spot = (index, radius = RADIUS) => {
  const angle = ((-180 + index * NOTCH) * Math.PI) / 180;
  return [SIZE / 2 + radius * Math.cos(angle), SIZE / 2 + radius * Math.sin(angle)];
};
const round = (value) => Math.round(value * 10) / 10;

// A crossing is a curve that leans towards the middle of the wheel, so two
// that share a floor fan out instead of lying on top of each other.
function crossing(a, b) {
  const [ax, ay] = spot(a);
  const [bx, by] = spot(b);
  const lean = 0.34;
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const cx = mx + (SIZE / 2 - mx) * lean;
  const cy = my + (SIZE / 2 - my) * lean;
  return `M${round(ax)} ${round(ay)}Q${round(cx)} ${round(cy)} ${round(bx)} ${round(by)}`;
}

// The elevator's own order: an arc from each floor to the next one up. There
// is none between the top floor and the machine room, because the car does
// not go round.
function climb(index) {
  const [ax, ay] = spot(index);
  const [bx, by] = spot(index + 1);
  return `M${round(ax)} ${round(ay)}A${RADIUS} ${RADIUS} 0 0 1 ${round(bx)} ${round(by)}`;
}

// The same building as a map: the ring is the order the car keeps, the curves
// are the rides across that each floor's landing offers. `hot` is the floor
// the visitor is pointing at in the list.
function BuildingMap({ current, hot }) {
  const lit = hot ?? current;
  return (
    <figure className="directory-map">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-labelledby="directory-map-title">
        <title id="directory-map-title">
          A map of the building: the floors in the order the elevator visits them, and the rides
          across between floors that are not next to each other.
        </title>
        <g className="directory-map-ring">
          {FLOORS.slice(0, -1).map((entry, index) => (
            <path key={entry.slug} d={climb(index)} />
          ))}
        </g>
        <g className="directory-map-crossings">
          {CROSSINGS.map(([a, b]) => (
            <path
              key={`${a}-${b}`}
              d={crossing(a, b)}
              data-lit={a === lit || b === lit || undefined}
            />
          ))}
        </g>
        <g className="directory-map-stops">
          {FLOORS.map((entry, index) => {
            const [x, y] = spot(index);
            return (
              <g
                key={entry.slug}
                transform={`translate(${round(x)} ${round(y)})`}
                data-lit={index === lit || undefined}
                data-here={index === current || undefined}
              >
                <circle r="11.5" />
                <text dy="0.36em" textAnchor="middle" aria-hidden="true">
                  {entry.key}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <figcaption>
        The numbers are the elevator&rsquo;s. The lines are the ways across: every floor ends with
        one.
      </figcaption>
    </figure>
  );
}

function Listing({ current, onRide, onPoint }) {
  return (
    <ol className="directory-list" reversed>
      {FLOORS.map((entry, index) => ({ entry, index }))
        .reverse()
        .map(({ entry, index }) => (
          <li key={entry.slug}>
            <button
              type="button"
              className="directory-floor"
              aria-current={index === current ? 'true' : undefined}
              onClick={() => onRide(index)}
              onPointerEnter={onPoint ? () => onPoint(index) : undefined}
              onPointerLeave={onPoint ? () => onPoint(null) : undefined}
              onFocus={onPoint ? () => onPoint(index) : undefined}
              onBlur={onPoint ? () => onPoint(null) : undefined}
            >
              <span className="directory-key">{entry.key}</span>
              <span className="directory-text">
                <span className="directory-name">
                  {entry.name}
                  <span className="directory-genre">{entry.genre}</span>
                </span>
                <span className="directory-blurb">{entry.blurb}</span>
              </span>
              <span className="directory-code" aria-hidden="true">
                {entry.code}
              </span>
            </button>
          </li>
        ))}
    </ol>
  );
}

// The plain list of everything in the building, beside a map of how its
// floors connect. It opens from the brass roller, and the list alone is the
// whole home page on screens too small to fit the cab.
export default function Directory({ inline, current, onClose, onRide }) {
  const [hot, setHot] = useState(null);
  if (inline) {
    return (
      <main className="directory directory-inline">
        <header className="directory-head">
          <h1>Thomas Zwinger</h1>
          <p className="directory-lede">Agent harnesses, SDLC orchestrators and software factories.</p>
        </header>
        <Listing current={current} onRide={onRide} />
      </main>
    );
  }
  return (
    <Overlay label="Building directory" onClose={onClose} className="overlay-directory">
      <div className="directory">
        <header className="directory-head">
          <h2>{FLOOR_WORD} floors. Start anywhere.</h2>
          <button type="button" className="directory-close" onClick={onClose} data-autofocus>
            Close
          </button>
        </header>
        <div className="directory-body">
          <Listing current={current} onRide={onRide} onPoint={setHot} />
          <BuildingMap current={current} hot={hot} />
        </div>
      </div>
    </Overlay>
  );
}
