import { useEffect, useId, useMemo, useState } from 'react';
import { Figure } from '../../shared/charts.jsx';
import Stage from '../../shared/stage/Stage.jsx';
import { DIAL, LARGE, SMALL, WORLD } from './gridworld.js';

// The plate is drawn with three.js, fetched after the page is up.
const scene = () => import('./scene.js');
const LABEL = `Animated diagram. A dotted surface stands over a grid of ${WORLD.cols} by ${WORLD.rows} cells and rises as value spreads outward from two rewards, one sweep at a time. Each dot heads toward the moves its state rates highest, and a red line traces one episode from the start to a reward. The slider above sets the smaller reward, and the line under it says where the episode ended.`;

const figure = (value) => `+${value.toFixed(2)}`;
const signed = (value) => `+${Number(value.toFixed(2))}`;

// Plate 1, and the one thing to do on the first screen: set the smaller reward
// and watch the same procedure send the agent somewhere else.
//
// Left alone the plate plays by itself and moves the slider as it goes. The
// first touch hands the slider to the reader: from then on the plate works out
// the grid they set. Stepping back into the cab hands it back.
export default function Relief({ active, onDeeper }) {
  const id = useId();
  // What the scene writes to, and reads the reader's hold from. It is the same
  // object for the life of the plate, so the scene can keep hold of it.
  const [dial] = useState(() => {
    const parts = { input: null, output: null, verdict: null, held: false };
    parts.setInput = (node) => {
      parts.input = node;
    };
    parts.setOutput = (node) => {
      parts.output = node;
    };
    parts.setVerdict = (node) => {
      parts.verdict = node;
    };
    return parts;
  });
  // What the reader has set, and the same once the slider has rested a moment:
  // the grid is worked out again when it rests, not on every pixel of a drag.
  const [picked, setPicked] = useState(null);
  const [settled, setSettled] = useState(null);

  useEffect(() => {
    if (picked === null) return undefined;
    const timer = setTimeout(() => setSettled(picked), 140);
    return () => clearTimeout(timer);
  }, [picked]);

  // Out of the room, the plate goes back to playing by itself.
  useEffect(() => {
    if (active) return;
    dial.held = false;
    setPicked(null);
    setSettled(null);
  }, [active, dial]);

  const params = useMemo(() => ({ reward: settled, dial }), [settled, dial]);

  const take = (value) => {
    dial.held = true;
    if (dial.output) dial.output.textContent = figure(value);
    setPicked(value);
  };

  return (
    <Figure
      className="e11-relief"
      level={2}
      title={
        <>
          <span className="e11-label-no">Plate 1</span> The reward draws the map{' '}
          <span className="figure-flag">Toy example</span>
        </>
      }
      note={
        <>
          Every sweep repeats the same rule; only the reward differs, and that difference is the whole map. A toy
          grid, worked out in your browser: no company data, and nothing about how Elevator11 produces a task.
          {/* How the toy closes: it is the first rung, and the real material is
              further down the same page. */}
          {onDeeper && (
            <span className="e11-onward">
              {' '}
              This is the simple version. Section 3 has the published sample scores for two tasks, wrong answers
              included.{' '}
              <button type="button" className="e11-link" onClick={onDeeper}>
                Go to the grader
              </button>
            </span>
          )}
          <details className="e11-more">
            <summary>How to read the plate</summary>
            <div className="e11-more-body">
              <p>
                Height and level curves are value. Each dot is a state, heading toward its better moves. Red marks
                what the sweep in progress is changing, then one episode from the start. The smaller reward can be
                set from {signed(DIAL.min)} to {signed(DIAL.max)}; the larger one stays at {signed(LARGE.value)}.
              </p>
            </div>
          </details>
        </>
      }
    >
      <div className="e11-dial">
        <label htmlFor={id}>Set the smaller reward</label>
        <input
          id={id}
          type="range"
          min={DIAL.min}
          max={DIAL.max}
          step={DIAL.step}
          defaultValue={SMALL.value}
          ref={dial.setInput}
          aria-describedby={`${id}-says`}
          onChange={(event) => take(Number(event.currentTarget.value))}
        />
        <output htmlFor={id} ref={dial.setOutput} />
        <p
          id={`${id}-says`}
          className="e11-dial-says"
          ref={dial.setVerdict}
          aria-live={picked === null ? 'off' : 'polite'}
        />
      </div>
      <Stage className="e11-relief-stage" load={scene} params={params} label={LABEL}>
        <p className="e11-relief-readout" data-relief="readout">
          <span className="e11-relief-wait">Drawing the plate</span>
          <span className="e11-relief-lost">
            The plate has not drawn. It needs WebGL. The caption below says what it shows.
          </span>
        </p>
        <span className="e11-relief-tag" data-relief="large" data-kind="reward">
          {signed(LARGE.value)}
        </span>
        <span className="e11-relief-tag" data-relief="small" data-kind="reward">
          {signed(SMALL.value)}
        </span>
        <span className="e11-relief-tag" data-relief="start">
          Start
        </span>
        <span className="e11-relief-tag" data-relief="one" data-kind="scale">
          1.0
        </span>
        <span className="e11-relief-tag" data-relief="half" data-kind="scale">
          0.5
        </span>
      </Stage>
    </Figure>
  );
}
