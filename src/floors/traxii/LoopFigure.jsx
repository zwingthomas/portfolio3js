import { useMemo, useState } from 'react';
import Stage from '../../shared/stage/Stage.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { LOOP_STEPS, WINDOW } from './data.js';
import { Icon } from './parts.jsx';

const scene = () => import('./scene.js');

const MISSED = WINDOW.total - WINDOW.landed;

const LABEL =
  'A pen drawing of the loop as one closed curve, a single line that goes round many times, with five stations: ' +
  `${LOOP_STEPS.map((step) => step.title.toLowerCase()).join(', ')}. ` +
  'Dots travel round it, one for each cycle. At the gate a dot turns green if its cycle carried a landed commit ' +
  'and hollow if it did not. Where the lap ends it runs out along a straight line, the cycle log, keeping that mark: ' +
  `${WINDOW.landed} green and ${MISSED} hollow in every ${WINDOW.total}, the split in one window of the log. ` +
  'The curve, the pace and the order are illustrative.';

// The card's drawing of the loop. It moves for as long as it is on screen, so
// it has a pause of its own; with motion turned off in the system it is a
// single finished frame and needs none.
export default function LoopFigure() {
  const { active } = useBuilding();
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  // `active` tells the drawing whether the visitor is in the room or looking in
  // through the doors, where it is seen small and has to be drawn heavier.
  const params = useMemo(() => ({ paused, active }), [paused, active]);

  return (
    <figure className="tx-orbit">
      {/* The plate keeps the drawing's proportions; the stage inside it runs on to the page's edge. */}
      <div className="tx-orbit-plate">
        <Stage className="tx-orbit-stage" load={scene} params={params} label={LABEL}>
          {LOOP_STEPS.map((step, index) => (
            <span key={step.title} className="tx-orbit-tag" data-at={`step-${index}`}>
              <i>{index + 1}</i>
              {step.title}
            </span>
          ))}
          <span className="tx-orbit-tag" data-at="log">
            Cycle log
          </span>
          <span className="tx-orbit-tag tx-orbit-title">The loop, as one line</span>
        </Stage>
      </div>
      <figcaption className="tx-orbit-cap">
        <span className="tx-orbit-row">
          <span className="tx-orbit-key">
            <span data-mark="cycle">a cycle</span>
            <span data-mark="landed">
              {WINDOW.landed} in {WINDOW.total} carried a landed commit
            </span>
            <span data-mark="missed">{MISSED} did not</span>
          </span>
          {!reduced && (
            <button
              type="button"
              className="tx-orbit-pause"
              aria-label={paused ? 'Play the drawing' : 'Pause the drawing'}
              onClick={() => setPaused(!paused)}
            >
              <Icon name={paused ? 'play' : 'pause'} size={12} />
              <span className="tx-orbit-pause-word">{paused ? 'Play' : 'Pause'}</span>
            </button>
          )}
        </span>
        <span className="tx-orbit-note">
          One window of the cycle log. The curve, the pace and the order are illustrative.
        </span>
      </figcaption>
    </figure>
  );
}
