import { useState } from 'react';
import { useBuilding } from '../../building/context.js';
import { Icon } from './parts.jsx';
import { CYCLE } from './trace.js';

const GATE = CYCLE.stations.find((station) => station.id === 'gate');

// The way from the card's header into the stepper on the Runs tab: one cycle
// of it, drawn the way the figure beside it is drawn, as one pen line. The
// pen starts in the supervisor's lane, drops to the agent's for the work and
// comes back up through the gate; a dot rides the line, turns green as it
// passes the gate, and runs out along the log.
//
// It is drawn once when the visitor walks in and again whenever it is pointed
// at or takes the focus, and then it rests as a finished drawing. With motion
// turned off, and while the page is only seen through the cab's doors, it is
// only ever the finished drawing.
export default function LoopCue({ onRide }) {
  const { active } = useBuilding();
  // Counting up puts a fresh drawing on the page, which draws itself from the start.
  const [sheet, setSheet] = useState(0);
  const [wasActive, setWasActive] = useState(false);
  if (wasActive !== active) {
    setWasActive(active);
    if (active) setSheet(sheet + 1);
  }
  const again = () => setSheet((count) => count + 1);
  // A finger does not point before it presses: only a pointer that can hover draws it again.
  const pointed = (event) => {
    if (event.pointerType !== 'touch') again();
  };
  return (
    <button type="button" className="tx-deep" onClick={onRide} onPointerEnter={pointed} onFocus={again}>
      <svg
        key={sheet}
        className="tx-deep-art"
        data-still={active ? undefined : ''}
        viewBox={`0 0 ${CYCLE.width} ${CYCLE.height}`}
        width={CYCLE.width}
        height={CYCLE.height}
        aria-hidden="true"
        focusable="false"
        style={{
          '--path': `path('${CYCLE.path}')`,
          '--gate': GATE.at,
          '--end-x': `${CYCLE.end.x}px`,
          '--end-y': `${CYCLE.end.y}px`,
        }}
      >
        <path className="tx-deep-line" d={CYCLE.path} pathLength="1" />
        <ellipse className="tx-deep-hoop" cx={GATE.x} cy={GATE.y} rx="3.6" ry="7" />
        {CYCLE.stations.map((station) => (
          <circle
            key={station.id}
            className="tx-deep-station"
            data-lane={station.lane}
            cx={station.x}
            cy={station.y}
            r={station.lane === 'agent' ? 2.5 : 2.1}
            style={{ '--at': station.at }}
          />
        ))}
        <circle className="tx-deep-rider" r="3" />
      </svg>
      <span className="tx-deep-words">
        <b>Ride one task through the loop</b>
        <span>Step through a cycle, then try to break one.</span>
      </span>
      <Icon name="arrow" />
    </button>
  );
}
