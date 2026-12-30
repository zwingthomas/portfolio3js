import { useMemo, useState } from 'react';
import Stage from '../../shared/stage/Stage.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { WHOLE, percent } from './money.js';
import { Icon, Ride } from './parts.jsx';

const scene = () => import('./scene.js');

// The same picture with nothing moving: what shows while three.js is on its
// way, and all there is in a browser without WebGL. It is drawn on the scene's
// own sheet (a hundred units to one of the scene's), so the two line up.
function Poster({ share, pay, keep }) {
  const cut = 16 + 940 * (share / WHOLE);
  return (
    <svg className="s7-twin-poster" viewBox="0 0 1018 608" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g transform="translate(509 304) scale(0.98) translate(-509 -304)">
        {[16, 596].map((left, index) => (
          <g key={left} transform={`translate(${left} 50)`}>
            <text className="s7-poster-name" y="-12">
              {index ? 'The same site, copied' : 'Your site today'}
            </text>
            <rect className="s7-poster-frame" width="360" height="380" />
            <path className="s7-poster-frame" d="M0 25h360M15 57.5h330M15 342.5h330" />
            <rect className="s7-poster-wash" x="15" y="65" width="330" height="115" />
            <path className="s7-poster-beer" d="M230 100h70l-10 70h-50z" />
            <path className="s7-poster-bone" d="M230 80h70v20h-70zM35 85h150v15H35zM35 105h120v15H35zM15 195h100v10H15z" />
            <path className="s7-poster-rule" d="M35 225h135M35 245h165M35 265h115M35 285h185M35 305h145M35 325h130" />
            <path className="s7-poster-bone" d="M300 220h45v10h-45zM300 240h45v10h-45zM300 260h45v10h-45zM300 280h45v10h-45zM300 300h45v10h-45zM300 320h45v10h-45z" />
          </g>
        ))}
        <rect className="s7-poster-paper" x="16" y="480" width={cut - 16} height="64" />
        <text className="s7-poster-share" x={(16 + cut) / 2} y="525">
          {pay}
        </text>
        <text className="s7-poster-word" x={(16 + cut) / 2} y="570">
          you pay
        </text>
        <g transform={`rotate(4 ${cut + 30} 520)`}>
          <rect className="s7-poster-paper" x={cut + 30} y="488" width={956 - cut} height="64" />
          <text className="s7-poster-share" x={(cut + 1016) / 2} y="533">
            {keep}
          </text>
          <text className="s7-poster-word" x={(cut + 1016) / 2} y="576">
            you keep
          </text>
        </g>
      </g>
    </svg>
  );
}

// The floor's figure, with the words that belong to it. The scene decides
// where the bill tears and puts these labels there; what they say is here.
export default function TwinFigure({ share }) {
  const { ride, active } = useBuilding();
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  // No WebGL: the still picture stands in, and there is nothing to pause.
  const [still, setStill] = useState(false);
  // Seen through the doors the figure runs, but does not follow the pointer.
  const params = useMemo(() => ({ share, paused, quiet: !active }), [share, paused, active]);
  const pay = percent(share);
  const keep = percent(WHOLE - share);

  const label =
    'Two drawings of the same web page, made of dots, side by side. A line scans down the page on the left, ' +
    'and each row of dots it passes crosses to the page on the right, until the copy matches. Under both lies a bill. ' +
    `It tears at ${pay} of its length, the part you pay, and the other ${keep} comes away. ` +
    'The page and the pace are drawn. The two percentages are the pricing rule.';

  return (
    <figure className="s7-twin">
      <div className="s7-twin-plate">
        <Stage className="s7-twin-stage" load={scene} params={params} label={label} onFail={() => setStill(true)}>
          <Poster share={share} pay={pay} keep={keep} />
          <span className="s7-tags">
            <span className="s7-tag" data-at="source">
              Your site today
            </span>
            <span className="s7-tag" data-at="copy">
              The same site, copied
            </span>
            <span className="s7-tag s7-tag-figure" data-at="pay">
              {pay}
            </span>
            <span className="s7-tag s7-tag-figure" data-at="keep">
              {keep}
            </span>
            <span className="s7-tag s7-tag-word" data-at="pay-word">
              you pay
            </span>
            <span className="s7-tag s7-tag-word" data-at="keep-word">
              you keep
            </span>
          </span>
        </Stage>
      </div>
      <figcaption className="s7-twin-cap">
        <p className="s7-twin-line">A site copied for a new host is the same site, and not the same thing.</p>
        <p className="s7-twin-note">
          <span>The page and the pace are drawn. The two shares are the rule.</span>
          <Ride to="dstbh" onRide={ride}>
            DSTBH does the copying
          </Ride>
          {!reduced && !still && (
            <button
              type="button"
              className="s7-quiet"
              aria-label={paused ? 'Play the drawing' : 'Pause the drawing'}
              onClick={() => setPaused(!paused)}
            >
              <Icon name={paused ? 'play' : 'pause'} size={13} />
              {paused ? 'Play' : 'Pause'}
            </button>
          )}
        </p>
      </figcaption>
    </figure>
  );
}
