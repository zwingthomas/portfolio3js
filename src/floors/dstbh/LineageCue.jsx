import { useState } from 'react';
import { useBuilding } from '../../building/context.js';
import { Arrow } from './parts.jsx';
import { HARNESS_PARTS, KINDS, STEPS } from './steps.js';

// The first row of the lineage below, small: the steps that take a site in,
// the last of which is its harness.
const ROW = STEPS.filter((step) => step.stage === 'onboard');
const BOX = { width: 28, height: 18, gap: 10 };
const LEFT = 2;
const TOP = 3;
const DROP = 20; // how far the dotted line runs down from the harness
const WIDTH = LEFT * 2 + ROW.length * BOX.width + (ROW.length - 1) * BOX.gap;
const HEIGHT = TOP + BOX.height + DROP + 5;
const at = (index) => LEFT + index * (BOX.width + BOX.gap);
const PART = (BOX.width - 6 - (HARNESS_PARTS.length - 1) * 0.6) / HARNESS_PARTS.length;

// The way from the title down into the lineage: its first row, drawn small.
// The steps arrive in order, the last of them is ringed as the harness it is
// and its ten parts are filled in, and the dotted line that every cycle reads
// it by runs on down, toward the graph itself.
//
// It plays once when the visitor walks in and again whenever it is pointed at
// or takes the focus, and then it rests, complete. With motion turned off,
// and while the page is only seen through the cab's doors, it is only ever
// complete.
export default function LineageCue({ onWalk }) {
  const { active } = useBuilding();
  // Counting up draws the row afresh, which plays it from the start.
  const [drawn, setDrawn] = useState(0);
  const [wasActive, setWasActive] = useState(false);
  if (wasActive !== active) {
    setWasActive(active);
    if (active) setDrawn(drawn + 1);
  }
  const again = () => setDrawn((count) => count + 1);
  // A finger does not point before it presses: only a pointer that can hover plays it again.
  const pointed = (event) => {
    if (event.pointerType !== 'touch') again();
  };
  const last = ROW.length - 1;
  const mid = at(last) + BOX.width / 2;
  const foot = TOP + BOX.height;
  return (
    <button type="button" className="ds-deep" onClick={onWalk} onPointerEnter={pointed} onFocus={again}>
      <svg
        key={drawn}
        className="ds-deep-art"
        data-still={active ? undefined : ''}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        width={WIDTH}
        height={HEIGHT}
        aria-hidden="true"
        focusable="false"
      >
        {ROW.map((step, index) => (
          <g key={step.id} className="ds-deep-step" style={{ '--order': index }}>
            {index > 0 && (
              <path
                className="ds-deep-edge"
                d={`M${at(index) - BOX.gap + 1},${TOP + BOX.height / 2} H${at(index) - 2.5} m-2.6,-2.4 l2.6,2.4 l-2.6,2.4`}
              />
            )}
            <rect
              className="ds-deep-box"
              data-harness={index === last || undefined}
              x={at(index) + 0.5}
              y={TOP + 0.5}
              width={BOX.width - 1}
              height={BOX.height - 1}
              rx="4"
            />
            <rect x={at(index) + 3.5} y={TOP + 3.5} width="7" height="7" rx="2" fill={KINDS[step.kind].color} />
            {index === last ? (
              HARNESS_PARTS.map((part, n) => (
                <rect
                  key={part.name}
                  className="ds-deep-part"
                  style={{ '--part': n }}
                  x={at(index) + 3 + n * (PART + 0.6)}
                  y={TOP + BOX.height - 5.2}
                  width={PART}
                  height="2.2"
                  rx="0.5"
                />
              ))
            ) : (
              <rect className="ds-deep-name" x={at(index) + 13.5} y={TOP + 5.5} width="10" height="2.6" rx="1.3" />
            )}
          </g>
        ))}
        <g className="ds-deep-reads">
          <path className="ds-deep-drop" d={`M${mid},${foot + 2.5} V${foot + DROP - 3}`} />
          <path className="ds-deep-head" d={`M${mid - 3},${foot + DROP - 4} l3,3.2 l3,-3.2`} />
        </g>
      </svg>
      <span className="ds-deep-words">
        <b>Walk the lineage of one site</b>
        <span>{STEPS.length} steps, from a URL to a roll back.</span>
      </span>
      <Arrow direction="down" />
    </button>
  );
}
