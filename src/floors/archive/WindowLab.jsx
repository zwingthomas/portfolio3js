import { useEffect, useMemo, useRef, useState } from 'react';
import { DataTable, Figure } from '../../shared/charts.jsx';
import { useInterval, useReducedMotion, useStoredState, useWidth } from '../../shared/hooks.js';
import {
  DELAY,
  LOSS_MAX,
  LOSS_STEP,
  MODES,
  SEGMENTS,
  WINDOW_MAX,
  WINDOW_MIN,
  advance,
  create,
  cut,
  describe,
  finish,
  goodput,
  lead,
  logged,
  narrate,
  result,
  retune,
  step,
} from './window.js';
import { NONE, STEPS, current, latest, nextAct, observe, tally, wanted } from './lesson.js';
import { PROJECTS } from './projects.js';
import { spell } from './coil.js';
import { Icon } from './parts.jsx';

const SPEEDS = [
  { id: 'slow', label: 'slow', ms: 420 },
  { id: 'steady', label: 'steady', ms: 210 },
  { id: 'fast', label: 'fast', ms: 95 },
];
const KEPT = 6; // runs kept in the log
const FIRST_SEED = 11;
const COLUMNS = Array.from({ length: SEGMENTS }, (_, index) => index);

// The run the floor opens on: twelve ticks in, with packets on the wire.
const opening = () => advance(create({ window: 4, loss: 0.1, mode: 'gbn', seed: FIRST_SEED }), 12);

// What each way of recovering does, said once beside the control that picks it.
const MODE_NOTES = {
  gbn: 'Go-back-N: the receiver throws away anything that arrives out of order, and after a timeout the sender sends that segment and everything after it again.',
  sr: 'Selective repeat: the receiver keeps what arrives out of order, and only the segment that timed out is sent again.',
};

// With motion turned off a transfer is worked out in one go, and nothing is
// ever seen on the wire. For the lesson's "lose one" a transfer is laid out
// a few ticks in instead, with a segment on its way: this many ticks, and on
// until there is one, should the link have lost every segment sent so far.
const STAGED = 3;

const ended = (state) => state.status === 'done' || state.status === 'failed';

function staged(state) {
  let next = advance(state, STAGED);
  for (let guard = 0; guard < 24 && !lead(next, 'data') && !ended(next); guard += 1) next = step(next);
  return next;
}
const percent = (value) => `${Math.round(value * 100)}%`;
const modeLabel = (id) => MODES.find((mode) => mode.id === id).label;

// When the count of delivered segments first reached `target`.
function reached(curve, target) {
  const at = curve.findIndex((value) => value >= target);
  return at < 0 ? '' : at;
}

function steps(curve, px, py) {
  let path = `M${px(0)},${py(curve[0])}`;
  for (let tick = 1; tick < curve.length; tick += 1) {
    path += `H${px(tick)}`;
    if (curve[tick] !== curve[tick - 1]) path += `V${py(curve[tick])}`;
  }
  return path;
}

// Segments delivered against time: this run, the runs before it, and the same
// window on a link that loses nothing.
function Sequence({ sim, runs }) {
  const frame = useRef(null);
  const width = useWidth(frame, 720);
  const ideal = useMemo(() => finish(create({ window: sim.window, loss: 0, mode: sim.mode })).curve, [sim.window, sim.mode]);
  const height = 190;
  const pad = { left: 34, right: 14, top: 10, bottom: 26 };
  const longest = Math.max(60, sim.curve.length - 1, ideal.length - 1, ...runs.map((run) => run.curve.length - 1));
  const span = Math.ceil(longest / 20) * 20;
  const px = (tick) => pad.left + (tick / span) * (width - pad.left - pad.right);
  const py = (count) => pad.top + (1 - count / SEGMENTS) * (height - pad.top - pad.bottom);
  const marks = [];
  for (let tick = 0; tick <= span; tick += span > 200 ? 40 : 20) marks.push(tick);
  const label = `Segments delivered against ticks. This run has delivered ${sim.expected} of ${SEGMENTS} after ${sim.tick} ticks. With nothing lost, a window of ${sim.window} delivers all ${SEGMENTS} in ${ideal.length - 1} ticks.`;

  return (
    <div className="ar-seq">
      {/* Lines in the plot, so lines in its key. */}
      <ul className="ar-legend ar-seq-key">
        <li>
          <i data-mark="now" aria-hidden="true" />
          this run
        </li>
        <li>
          <i data-mark="ideal" aria-hidden="true" />
          window {sim.window}, nothing lost
        </li>
        {runs.length > 0 && (
          <li>
            <i data-mark="earlier" aria-hidden="true" />
            earlier runs
          </li>
        )}
      </ul>
      <div className="ar-seq-frame" ref={frame}>
        <svg width={width} height={height} role="img" aria-label={label}>
          {[0, 4, 8, 12, 16].map((count) => (
            <g key={count}>
              <line className="viz-grid" x1={pad.left} x2={width - pad.right} y1={py(count)} y2={py(count)} />
              <text className="viz-tick" x={pad.left - 8} y={py(count)} dy="0.32em" textAnchor="end">
                {count}
              </text>
            </g>
          ))}
          {marks.map((tick) => (
            <text key={tick} className="viz-tick" x={px(tick)} y={height - 8} textAnchor="middle">
              {tick}
            </text>
          ))}
          <line className="viz-axis" x1={pad.left} x2={width - pad.right} y1={py(0)} y2={py(0)} />
          <text className="viz-tick" x={width - pad.right} y={py(0) - 7} textAnchor="end">
            ticks →
          </text>
          {runs.map((run) => (
            <path key={run.id} className="ar-seq-line" data-kind="earlier" d={steps(run.curve, px, py)} />
          ))}
          <path className="ar-seq-line" data-kind="ideal" d={steps(ideal, px, py)} />
          <path className="ar-seq-line" data-kind="now" d={steps(sim.curve, px, py)} />
          <circle className="ar-seq-dot" cx={px(sim.tick)} cy={py(sim.expected)} r={4} />
        </svg>
      </div>
    </div>
  );
}

// The live cell. The visitor sets the window and the loss, runs the transfer,
// and can take any packet off the wire by clicking it. A procedure written
// beside it gives a first visit four things to try, in order; `onEntry` opens
// the 2018 project this is a small version of.
export default function WindowLab({ signal, active, onSettings, onRunning, onEntry }) {
  const reduced = useReducedMotion();
  const [sim, setSim] = useState(opening);
  const [playing, setPlaying] = useState(false);
  // The procedure: which of its steps are done, and whose note is on show.
  // Both are read off the cell as it stands, so the cell's own controls tick
  // a step off as well as the card's button does.
  const [started, setStarted] = useState(false);
  const [lesson, setLesson] = useState({ done: NONE, note: null });
  const seenDone = observe(lesson.done, sim, started);
  if (seenDone !== lesson.done) setLesson({ done: seenDone, note: latest(lesson.done, seenDone, lesson.note) });
  const [speed, setSpeed] = useState('steady');
  const [log, setLog] = useStoredState('archive.window.log.v1', []);
  const recorded = useRef(null);
  const seed = useRef(FIRST_SEED);
  const pace = SPEEDS.find((entry) => entry.id === speed).ms;

  const fresh = (changes = {}) => {
    seed.current += 1;
    return create({ window: sim.window, loss: sim.loss, mode: sim.mode, ...changes, seed: seed.current });
  };

  // The code above the cell shows the settings: tell the floor when they change.
  useEffect(() => {
    onSettings({ window: sim.window, loss: sim.loss, mode: sim.mode, seed: sim.seed });
  }, [onSettings, sim.window, sim.loss, sim.mode, sim.seed]);

  const ticking = playing && active && !ended(sim);
  useInterval(() => setSim((state) => step(state)), ticking ? pace : null);

  // The notebook's bar shows the kernel as busy while a transfer is running.
  useEffect(() => {
    onRunning(ticking);
    return () => onRunning(false);
  }, [onRunning, ticking]);

  // A run that has just ended goes into the log, once. Whether or not this
  // look at it is the one that writes it down, nothing is playing any more:
  // a run replayed with the same seed and settings ends on the same tick as
  // the one before it, and the button must not be left reading "Pause".
  useEffect(() => {
    const note = logged(recorded.current, sim);
    recorded.current = note.last;
    if (!ended(sim)) return;
    setPlaying(false);
    if (!note.write) return;
    const run = result(sim);
    setLog((previous) => {
      const number = previous.reduce((most, entry) => Math.max(most, entry.id), 0) + 1;
      return [...previous, { ...run, id: number }].slice(-KEPT);
    });
  }, [sim, setLog]);

  const run = () => {
    setStarted(true);
    const from = ended(sim) ? fresh() : sim;
    if (reduced) {
      // No animation wanted: work the whole transfer out and show how it ended.
      setSim(finish(from));
      return;
    }
    setSim(from);
    setPlaying(true);
  };

  // The cell's own run button, and "Run all", start a new transfer.
  const seenSignal = useRef(signal);
  useEffect(() => {
    if (seenSignal.current === signal) return;
    seenSignal.current = signal;
    setStarted(true);
    seed.current += 1;
    const from = create({ window: sim.window, loss: sim.loss, mode: sim.mode, seed: seed.current });
    if (reduced || !active) {
      setSim(finish(from));
    } else {
      setSim(from);
      setPlaying(true);
    }
    // Only the signal starts a run; the settings are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signal]);

  const tune = (changes) => setSim((state) => (ended(state) ? create({ window: state.window, loss: state.loss, mode: state.mode, ...changes, seed: state.seed }) : retune(state, changes)));
  const setMode = (mode) => {
    if (mode === sim.mode) return;
    setPlaying(false);
    setSim(fresh({ mode }));
  };
  const reset = () => {
    setPlaying(false);
    setSim(fresh());
  };
  const once = () => {
    setStarted(true);
    setPlaying(false);
    setSim(step(ended(sim) ? fresh() : sim));
  };
  const drop = (kind) => setSim((state) => {
    const target = lead(state, kind);
    return target ? cut(state, target.id) : state;
  });

  // The card's one button, for the step in hand. Each act is one of the
  // cell's own. With motion off a transfer is laid out part-way instead of
  // being played, so there is still a segment on the wire to lose.
  const act = nextAct(lesson.done, sim, ticking);
  // Asked for at a tick when nothing was on the wire: the next segment to
  // leave is the one taken.
  const [asked, setAsked] = useState(false);
  if (wanted(asked, sim)) {
    setAsked(false);
    setSim(cut(sim, lead(sim, 'data').id));
  } else if (asked && !ticking) {
    // Paused or ended before one left: the request does not wait for the next run.
    setAsked(false);
  }
  const begin = (changes = {}) => {
    setStarted(true);
    if (reduced) {
      setPlaying(false);
      setSim(staged(fresh(changes)));
    } else {
      setSim(ended(sim) || changes.mode ? fresh(changes) : sim);
      setPlaying(true);
    }
  };
  const doAct = () => {
    if (!act) return;
    if (act.act === 'drop') {
      if (lead(sim, 'data')) drop('data');
      else setAsked(true);
    } else if (act.act === 'mode') begin({ mode: 'sr', loss: 0 });
    else if (act.act === 'widen') tune({ window: Math.min(WINDOW_MAX, sim.window + 1) });
    else if (current(lesson.done) === 'run') run();
    else begin();
  };
  const nowStep = STEPS.find((entry) => entry.id === current(lesson.done)) || null;
  const noteStep = STEPS.find((entry) => entry.id === lesson.note) || null;

  const data = lead(sim, 'data');
  const ack = lead(sim, 'ack');
  const inWindow = Math.max(0, Math.min(sim.window, SEGMENTS - sim.base));
  const earlier = log.filter((entry) => !(ended(sim) && entry.id === log[log.length - 1]?.id));
  const best = log.reduce((top, entry) => (!entry.failed && (!top || entry.goodput > top.goodput) ? entry : top), null);

  return (
    <div className="ar-lab" style={{ '--ar-tick': `${reduced ? 0 : pace}ms` }}>
      <div className="ar-inputs">
        <div className="ar-input" role="group" aria-label="Window size">
          <span className="ar-input-name">window</span>
          <button
            type="button"
            className="ar-nudge"
            onClick={() => {
              if (sim.window > WINDOW_MIN) tune({ window: sim.window - 1 });
            }}
            aria-disabled={sim.window <= WINDOW_MIN || undefined}
            aria-label="Smaller window"
          >
            −
          </button>
          <output className="ar-input-value" aria-live="polite">
            {sim.window}
          </output>
          <button
            type="button"
            className="ar-nudge"
            onClick={() => {
              if (sim.window < WINDOW_MAX) tune({ window: sim.window + 1 });
            }}
            aria-disabled={sim.window >= WINDOW_MAX || undefined}
            aria-label="Larger window"
          >
            +
          </button>
        </div>
        <label className="ar-input">
          <span className="ar-input-name">loss</span>
          <input
            type="range"
            min={0}
            max={LOSS_MAX}
            step={LOSS_STEP}
            value={sim.loss}
            onChange={(event) => tune({ loss: Number(event.target.value) })}
            aria-valuetext={`${percent(sim.loss)} of packets lost`}
          />
          <output className="ar-input-value">{percent(sim.loss)}</output>
        </label>
        <div className="ar-input" role="group" aria-label="How a lost segment is recovered">
          <span className="ar-input-name">recovery</span>
          {MODES.map((mode) => (
            <button key={mode.id} type="button" aria-pressed={sim.mode === mode.id} onClick={() => setMode(mode.id)}>
              {mode.label}
            </button>
          ))}
        </div>
        <div className="ar-input" role="group" aria-label="Speed">
          <span className="ar-input-name">speed</span>
          {SPEEDS.map((entry) => (
            <button key={entry.id} type="button" aria-pressed={speed === entry.id} onClick={() => setSpeed(entry.id)}>
              {entry.label}
            </button>
          ))}
        </div>
      </div>

      <p className="ar-lab-mode">{MODE_NOTES[sim.mode]}</p>

      {/* The procedure: four things to try, ticked off in red pencil as the
          cell shows them done. Its heights are fixed, so the board under it
          does not move when a note is written in. */}
      <section className="ar-proc" aria-label="A procedure: four things to try with this cell">
        <p className="ar-key-title">
          <span>Procedure</span>
          <span>
            {tally(lesson.done)} of {STEPS.length} done
          </span>
        </p>
        <ol className="ar-proc-steps">
          {STEPS.map((entry, index) => (
            <li key={entry.id} data-done={lesson.done[entry.id] || undefined} data-now={(nowStep && nowStep.id === entry.id) || undefined}>
              <span className="ar-proc-box" aria-hidden="true">
                {lesson.done[entry.id] && <Icon name="check" size={12} />}
              </span>
              <span>
                <span className="ar-visually-hidden">Step {index + 1}: </span>
                {entry.name}
                <span className="ar-visually-hidden">{lesson.done[entry.id] ? ', done' : ', not done yet'}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="ar-proc-now">
          <p className="ar-proc-ask">{nowStep ? nowStep.ask : 'All four are done. The cell is yours: every control on it still works.'}</p>
          {/* One button, whatever the step. With all four done it is the way
              on to the project this cell is a small version of, so the card
              keeps its height to the end. */}
          {act ? (
            <button type="button" className="ar-btn" data-kind="primary" onClick={doAct}>
              {act.label}
            </button>
          ) : (
            onEntry && (
              <button type="button" className="ar-btn" onClick={onEntry}>
                Open the 2018 project
              </button>
            )
          )}
        </div>
        <p className="ar-proc-see" role="status" data-empty={noteStep ? undefined : true}>
          {noteStep ? (
            <>
              <b>Observed</b> {noteStep.see}
            </>
          ) : (
            'What there is to notice is written here as you go.'
          )}
        </p>
      </section>

      <div className="ar-board" data-status={sim.status}>
        <p className="ar-board-side">
          <b>Sender</b>
          <span>
            {sim.base >= SEGMENTS ? 'everything acknowledged' : `window: segments ${sim.base + 1} to ${sim.base + inWindow}`} · timeout {sim.timeout} ticks
          </span>
        </p>
        <div className="ar-board-track" data-side="sender">
          <ol className="ar-board-row" data-side="sender" aria-label="The sender’s sixteen segments">
            {sim.segments.map((segment, index) => {
              const inside = index >= sim.base && index < sim.base + sim.window;
              const state = segment.state === 'waiting' ? (segment.late ? 'late' : inside ? 'next' : 'idle') : segment.state;
              const left = segment.state === 'flying' ? Math.max(0, 1 - (sim.tick - segment.sentAt) / sim.timeout) : 0;
              const words = { acked: 'acknowledged', flying: `sent, try ${segment.tries}`, late: 'timed out, waiting to go again', next: 'next to go', idle: 'not sent yet' }[state];
              return (
                <li key={index} data-state={state} aria-label={`Segment ${index + 1}: ${words}`}>
                  <span aria-hidden="true">{index + 1}</span>
                  {segment.state === 'flying' && <i style={{ '--left': left }} aria-hidden="true" />}
                  {segment.tries > 1 && segment.state !== 'acked' && <sup aria-hidden="true">×{segment.tries}</sup>}
                </li>
              );
            })}
          </ol>
          {inWindow > 0 && <span className="ar-board-window" style={{ '--from': sim.base, '--size': inWindow }} aria-hidden="true" />}
        </div>

        <div className="ar-wire" role="group" aria-label="Packets on the wire">
          {COLUMNS.map((column) => (
            <span key={column} className="ar-wire-lane" style={{ '--col': column }} aria-hidden="true" />
          ))}
          {sim.flights.map((flight) => {
            const along = Math.min(1, flight.at / (DELAY - 1));
            return (
              <button
                key={flight.id}
                type="button"
                tabIndex={-1}
                className="ar-packet"
                data-kind={flight.kind}
                data-again={flight.again || undefined}
                style={{ '--col': flight.column, '--along': flight.kind === 'data' ? along : 1 - along }}
                onClick={() => setSim((state) => cut(state, flight.id))}
                aria-label={flight.kind === 'data' ? `Drop segment ${flight.seq + 1}` : `Drop the acknowledgement for ${flight.seq} segments`}
              >
                <span>
                  {flight.kind === 'ack' && <Icon name="check" size={9} />}
                  {flight.kind === 'data' ? flight.seq + 1 : flight.seq}
                </span>
              </button>
            );
          })}
          {sim.ghosts.map((ghost) => {
            const along = Math.min(1, ghost.at / (DELAY - 1));
            return (
              <span
                key={`gone-${ghost.id}`}
                className="ar-ghost"
                data-by={ghost.by}
                style={{ '--col': ghost.column, '--along': ghost.kind === 'data' ? along : 1 - along }}
                aria-hidden="true"
              >
                <Icon name="cut" size={12} />
              </span>
            );
          })}
        </div>

        <div className="ar-board-track" data-side="receiver">
          <ol className="ar-board-row" data-side="receiver" aria-label="What the receiver has">
            {COLUMNS.map((index) => {
              const state = index < sim.expected ? 'delivered' : sim.held[index] ? 'held' : 'empty';
              const words = { delivered: 'delivered', held: 'held until the gap before it is filled', empty: 'not here yet' }[state];
              return (
                <li key={index} data-state={state} aria-label={`Segment ${index + 1}: ${words}`}>
                  <span aria-hidden="true">{index + 1}</span>
                </li>
              );
            })}
          </ol>
        </div>
        <p className="ar-board-side">
          <b>Receiver</b>
          <span>
            {sim.expected} of {SEGMENTS} delivered in order
          </span>
        </p>
      </div>

      <div className="ar-lab-actions">
        {playing ? (
          <button type="button" className="ar-btn" data-kind="primary" onClick={() => setPlaying(false)}>
            <Icon name="pause" size={12} /> Pause
          </button>
        ) : (
          <button type="button" className="ar-btn" data-kind="primary" onClick={run}>
            <Icon name="play" size={12} /> {ended(sim) ? 'Run again' : sim.tick > 0 ? 'Carry on' : 'Run'}
          </button>
        )}
        <button type="button" className="ar-btn" onClick={once}>
          <Icon name="step" size={12} /> One tick
        </button>
        <button type="button" className="ar-btn" onClick={reset}>
          <Icon name="reset" size={12} /> Start over
        </button>
        <span className="ar-lab-gap" aria-hidden="true" />
        {/* These two stay focusable when there is nothing to drop: packets come
            and go every tick, and a disabled button would lose the keyboard. */}
        <button type="button" className="ar-btn" data-kind="cut" onClick={() => drop('data')} aria-disabled={!data || undefined}>
          <Icon name="cut" size={12} /> Drop a segment
        </button>
        <button type="button" className="ar-btn" data-kind="cut" onClick={() => drop('ack')} aria-disabled={!ack || undefined}>
          <Icon name="cut" size={12} /> Drop an acknowledgement
        </button>
      </div>
      <p className="ar-lab-hint">
        Or take any packet off the wire yourself: click it, or tap it. A square is a segment going down, hollow if it
        is a second try. A round one is an acknowledgement coming back:{' '}
        <span className="ar-lab-ack">
          <Icon name="check" size={9} />5
        </span>{' '}
        means “I have the first five”.
      </p>
      {/* How the lesson closes: this was the first rung, and the entry of the
          project it is a small version of is further down the same page. */}
      <p className="ar-proc-more">
        That is the simple version: sixteen segments and a clock that ticks. The 2018 project it stands beside does
        this over plain datagram sockets, with a handshake, checksums and a timeout it works out from the round trips
        it measures. It is the oldest of the {spell(PROJECTS.length)} in this notebook.{' '}
        {onEntry && (
          <button type="button" className="ar-ref" onClick={onEntry}>
            Open its entry
          </button>
        )}
      </p>

      <dl className="ar-meters">
        <div>
          <dt>Tick</dt>
          <dd>{sim.tick}</dd>
        </div>
        <div>
          <dt>Delivered</dt>
          <dd>
            {sim.expected}
            <small>/{SEGMENTS}</small>
          </dd>
        </div>
        <div>
          <dt>Per tick</dt>
          <dd>{goodput(sim).toFixed(2)}</dd>
        </div>
        <div>
          <dt>Sent again</dt>
          <dd>{sim.stats.again}</dd>
        </div>
        <div>
          <dt>Lost</dt>
          <dd>{sim.stats.lost + sim.stats.cut}</dd>
        </div>
        <div>
          <dt>Repeat acks</dt>
          <dd>{sim.stats.repeats}</dd>
        </div>
      </dl>

      <p className="ar-lab-line" aria-hidden="true">
        {playing || sim.tick === 0 || ended(sim) ? narrate(sim) : `Paused. ${narrate(sim)}`}
      </p>
      <p className="ar-lab-result" role="status">
        {ended(sim) ? describe(result(sim)) : ''}
      </p>

      <Figure
        className="ar-figure"
        level={3}
        simulated
        title="Segments delivered, tick by tick"
        lede="Each step up is a segment delivered in order. The dashed line is the same window with nothing lost: even then the sender pauses for acknowledgements once its window is full. A longer flat stretch is a timeout."
        table={{
          caption: 'Ticks taken to deliver the first 4, 8, 12 and 16 segments',
          columns: [
            'Run',
            { label: '4', align: 'end' },
            { label: '8', align: 'end' },
            { label: '12', align: 'end' },
            { label: '16', align: 'end' },
          ],
          rows: [
            ['this run', ...[4, 8, 12, 16].map((target) => reached(sim.curve, target))],
            ...earlier.map((entry) => [`run ${entry.id}`, ...[4, 8, 12, 16].map((target) => reached(entry.curve, target))]),
          ],
        }}
      >
        <Sequence sim={sim} runs={earlier} />
      </Figure>

      <div className="ar-runs">
        <div className="ar-runs-head">
          <h3 className="ar-runs-title">Run log</h3>
          {log.length > 0 && (
            <button type="button" className="ar-btn" data-kind="quiet" onClick={() => setLog([])}>
              Clear the log
            </button>
          )}
        </div>
        {log.length === 0 ? (
          <p className="ar-runs-empty">No finished runs yet. Each one you finish is written down here, on this device only.</p>
        ) : (
          <DataTable
            caption="Finished runs, oldest first. Per tick: segments delivered per tick."
            columns={[
              { label: 'Run', align: 'end' },
              { label: 'Window', align: 'end' },
              { label: 'Loss', align: 'end' },
              'Recovery',
              { label: 'Ticks', align: 'end' },
              { label: 'Sent again', align: 'end' },
              { label: 'Per tick', align: 'end' },
              'Note',
            ]}
            rows={log.map((entry) => [
              entry.id,
              entry.window,
              percent(entry.loss),
              modeLabel(entry.mode),
              entry.ticks,
              entry.again,
              entry.failed ? 'gave up' : entry.goodput.toFixed(2),
              [
                best && entry.id === best.id && log.length > 1 ? 'best so far' : '',
                entry.cut ? `you dropped ${entry.cut}` : '',
                entry.touched && !entry.cut ? 'settings changed part-way' : '',
              ]
                .filter(Boolean)
                .join(', '),
            ])}
          />
        )}
      </div>
    </div>
  );
}
