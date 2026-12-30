import { useEffect, useReducer, useRef, useState } from 'react';
import { Meter, Status } from '../../shared/charts.jsx';
import { useInterval, useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { CLOSING, LESSON, OPENING, advance, coach } from './lesson.js';
import { FAULTS, LIMITS, TASK, createRun, currentCycle, faultView, reduce, rowsFor } from './loop.js';
import { Icon, LinkButton, StateTrack } from './parts.jsx';

const TONE = { success: 'good', failure: 'critical', timeout: 'serious' };
const STEP_MS = 1150;

// The Runs tab: one made-up task taken through the real state machine, with
// the supervisor's actions on one side and the agent's on the other.
//
// `lesson` is the first lesson as the floor keeps it, { reached, shown }, and
// `onLesson` changes it. The ride itself starts afresh each time the tab is
// opened; the lesson does not.
export default function Runs({ lesson: kept, onLesson }) {
  const { active, open } = useBuilding();
  const reduced = useReducedMotion();
  const [run, dispatch] = useReducer(reduce, undefined, createRun);
  const [wantPlay, setWantPlay] = useState(false);
  const playing = wantPlay && !run.done;

  // The first lesson (lesson.js): four things to try on this stepper, and what
  // each one shows. It watches the run and does nothing to it. How far it has
  // got only ever goes up, so a Reset starts the ride again, not the lesson.
  const reached = advance(kept.reached, run);
  useEffect(() => {
    if (reached > kept.reached) onLesson((was) => ({ ...was, reached: Math.max(was.reached, reached) }));
  }, [reached, kept.reached, onLesson]);
  const coaching = kept.shown;
  const lesson = coach(reached, run);
  // Putting the lesson away, or bringing it back, takes the button that was
  // pressed off the page. The keyboard goes to the one that undoes it.
  const coachSwitch = useRef(null);
  const switched = useRef(false);
  const showCoach = (on) => {
    switched.current = true;
    onLesson((was) => ({ ...was, shown: on }));
  };
  useEffect(() => {
    if (!switched.current) return;
    switched.current = false;
    if (coachSwitch.current) coachSwitch.current.focus({ preventScroll: true });
  }, [coaching]);

  // Play keeps time only while the visitor is in the room, and it holds still
  // while a sheet (the directory, say) lies over the page.
  const root = useRef(null);
  useInterval(
    () => {
      if (root.current && root.current.closest('[inert]')) return;
      dispatch({ type: 'step' });
    },
    playing && active ? STEP_MS : null,
  );

  const cycle = currentCycle(run);
  const rows = rowsFor(run);
  // The two red buttons: what each shows, and the line under them (loop.js).
  const faults = faultView(run);
  const happened = run.log.length;
  const started = happened > 0 || run.history.length > 0;
  const blocked = run.status === 'Blocked';
  const where = blocked ? cycle.status : run.status;
  const used = run.history.length;
  const latest = run.log[happened - 1];

  // Keep the newest step on screen, and the verdict once there is one. Only
  // when something actually happened: coming back from the cab moves nothing.
  const top = useRef(null);
  const newest = useRef(null);
  const verdict = useRef(null);
  const seen = useRef('1:0');
  useEffect(() => {
    const stamp = `${run.cycle}:${happened}`;
    if (seen.current === stamp) return;
    seen.current = stamp;
    if (!active || happened === 0) return;
    const node = run.done ? verdict.current : newest.current;
    if (node) node.scrollIntoView({ block: 'nearest' });
  }, [run.cycle, run.done, happened, active]);

  const play = () => {
    if (run.done) return;
    // With reduced motion there is nothing to watch: go straight to the end.
    if (reduced) {
      dispatch({ type: 'finish' });
      return;
    }
    // Pressing Play takes the first step at once, then keeps time.
    if (!wantPlay) dispatch({ type: 'step' });
    setWantPlay(!wantPlay);
  };
  const reset = () => {
    setWantPlay(false);
    dispatch({ type: 'reset' });
    const node = top.current;
    if (node && node.getBoundingClientRect().top < 0) node.scrollIntoView({ block: 'start' });
  };
  const onKeyDown = (event) => {
    if (event.key !== 'ArrowRight' || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.target.closest('input, textarea, select, [role="tablist"]')) return;
    event.preventDefault();
    dispatch({ type: 'step' });
  };
  // That key is only heard while the focus is somewhere in here, and Safari
  // and Firefox on a Mac do not give a button the focus when it is clicked.
  // So a click on any of these buttons leaves the focus on it, as Chrome does.
  const keepFocus = (event) => {
    const button = event.target.closest('button');
    if (button && !button.disabled && document.activeElement !== button) button.focus({ preventScroll: true });
  };

  return (
    <div className="tx-runs" ref={root} data-coach={coaching || undefined} onKeyDown={onKeyDown} onClick={keepFocus}>
      <header className="tx-runs-head">
        <h2>Ride one task through the loop</h2>
        <p>
          This replays the real state machine on an example task. It is not live data. Step through it, or let it
          play, and use the two red buttons to break it. The design is about what happens next.
        </p>
      </header>

      <div className="tx-runs-grid">
        <section className="tx-run" ref={top} aria-label="The task and its current cycle">
          <div className="tx-task">
            <p className="tx-task-title">{TASK.title}</p>
            <p className="tx-task-id">
              <code>
                {TASK.type} · {blocked ? 'Blocked' : run.status}
              </code>
              <span className="tx-flag">Illustration</span>
              <span>an example task, written for this page</span>
            </p>
          </div>

          <div className="tx-controls">
            <div className="tx-controls-row">
              <div className="tx-controls-main">
                <button
                  type="button"
                  className="tx-btn"
                  data-kind="primary"
                  aria-keyshortcuts="ArrowRight"
                  onClick={() => dispatch({ type: 'step' })}
                  disabled={run.done || playing}
                >
                  <Icon name="step" />
                  Step
                  <kbd className="tx-kbd" aria-hidden="true">
                    <Icon name="arrow" size={11} />
                  </kbd>
                </button>
                <button type="button" className="tx-btn" onClick={play} disabled={run.done} aria-pressed={playing}>
                  <Icon name={playing ? 'pause' : 'play'} />
                  {playing ? 'Pause' : reduced ? 'Run to the end' : 'Play'}
                </button>
                <button type="button" className="tx-btn" onClick={reset} disabled={!started}>
                  <Icon name="reset" />
                  Reset
                </button>
              </div>
              <div className="tx-faults" role="group" aria-label="Break a cycle">
                {FAULTS.map((fault) => (
                  <button
                    key={fault.kind}
                    type="button"
                    className="tx-fault"
                    aria-pressed={faults.pressed === fault.kind}
                    data-struck={faults.struck === fault.kind || undefined}
                    disabled={!faults.slot}
                    onClick={() => dispatch({ type: 'fault', kind: fault.kind })}
                  >
                    {fault.label}
                  </button>
                ))}
              </div>
            </div>
            {coaching && (
              <div className="tx-coach">
                <ol className="tx-coach-pips" aria-hidden="true">
                  {LESSON.map((step, index) => (
                    <li key={step.id} data-mark={index < reached ? 'past' : index === reached ? 'now' : 'ahead'}>
                      {index < reached ? <Icon name="check" size={11} /> : index + 1}
                    </li>
                  ))}
                </ol>
                <div className="tx-coach-body">
                  {/* The paragraph stays on the page so that a change in it is read out; what it holds is drawn afresh at each step. */}
                  <p className="tx-coach-say" role="status">
                    <span className="tx-coach-turn" key={reached}>
                      <span className="sr-only">
                        {lesson.finished ? 'First lesson, done. ' : `First lesson, step ${lesson.step} of ${lesson.total}. `}
                      </span>
                      {reached === 0 && <span className="tx-coach-part">{OPENING}</span>}
                      {lesson.notice && (
                        <span className="tx-coach-part">
                          <b>Notice.</b> {lesson.notice}
                        </span>
                      )}
                      {lesson.try && (
                        <span className="tx-coach-part">
                          <b>{reached === 0 ? 'Try this.' : 'Now try.'}</b> {lesson.try}
                        </span>
                      )}
                      {lesson.finished && <span className="tx-coach-part">{CLOSING.text}</span>}
                    </span>
                  </p>
                  {lesson.finished && <LinkButton onClick={() => open('docs')}>{CLOSING.link}</LinkButton>}
                </div>
                <button type="button" className="tx-coach-hide" ref={coachSwitch} onClick={() => showCoach(false)}>
                  {lesson.finished ? 'Close' : 'Hide the lesson'}
                </button>
              </div>
            )}
          </div>

          <p className="tx-armed" data-on={faults.pressed || faults.struck ? true : undefined}>
            {faults.note}
          </p>
          {!coaching && (
            <p className="tx-coach-back">
              <button type="button" className="tx-inline" ref={coachSwitch} onClick={() => showCoach(true)}>
                {lesson.finished ? 'Show the lesson again' : 'Show the first lesson'}
              </button>
            </p>
          )}

          <StateTrack current={where} blocked={blocked} label="Where the task is" />

          <div className="tx-cycle">
            <header className="tx-cycle-head">
              <p>
                <b>Cycle {cycle.cycle}</b>
                <span className="tx-role">{cycle.role}</span>
                <code>
                  {TASK.type} × {cycle.status}
                </code>
              </p>
              {cycle.outcome ? (
                <Status tone={TONE[cycle.outcome]}>{cycle.outcome}</Status>
              ) : (
                <Status>{happened ? 'in progress' : 'not started'}</Status>
              )}
            </header>

            <div className="tx-lanes" aria-hidden="true">
              <span>Supervisor</span>
              <span>Agent</span>
            </div>
            <ol className="tx-steps-log">
              {rows.map((row, index) => {
                const isLatest = row.happened && index === happened - 1;
                return (
                  <li
                    key={`${cycle.cycle}-${row.id}`}
                    ref={isLatest ? newest : undefined}
                    className="tx-step"
                    data-lane={row.lane}
                    data-tone={row.tone}
                    data-happened={row.happened || undefined}
                    data-latest={isLatest || undefined}
                  >
                    <span className="tx-step-dot" aria-hidden="true" />
                    <div className="tx-step-body">
                      <p className="tx-step-title">
                        <span className="tx-step-who">
                          {row.lane === 'agent' ? 'Agent' : 'Supervisor'}
                          <span className="sr-only">: </span>
                        </span>
                        {row.title}
                      </p>
                      {row.happened && <p className="tx-step-text">{row.text}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="sr-only" role="status">
              {latest ? `${latest.lane === 'agent' ? 'Agent' : 'Supervisor'}: ${latest.title}. ${latest.text}` : ''}
            </p>
          </div>

          {run.done && (
            <div className="tx-verdict" ref={verdict} data-status={run.status}>
              {blocked ? (
                <>
                  <b>Blocked after three failed attempts.</b>
                  <p>
                    The task waits for the Director or for me, with every attempt on record. The loop does not wait.
                    It picks the next ready task.
                  </p>
                </>
              ) : (
                <>
                  <b>
                    Completed in {used} cycle{used === 1 ? '' : 's'}.
                  </b>
                  <p>
                    The supervisor ran the gate {run.gateRuns} time{run.gateRuns === 1 ? '' : 's'} and recorded{' '}
                    {run.attempts.length} failed attempt{run.attempts.length === 1 ? '' : 's'}. The agent’s word was
                    taken zero times.
                  </p>
                </>
              )}
              <button type="button" className="tx-btn" onClick={reset}>
                <Icon name="reset" />
                Ride again
              </button>
            </div>
          )}
        </section>

        <aside className="tx-runs-side" aria-label="The rails on this task">
          <section className="tx-panel">
            <header className="tx-panel-head">
              <h2>The rails</h2>
            </header>
            <dl className="tx-gauges">
              <div>
                <dt>Cycles used</dt>
                <dd>
                  <Meter
                    value={used}
                    max={LIMITS.cycleBudget}
                    label="Cycles used"
                    format={(value, max) => `${value} of ${max}`}
                  />
                </dd>
              </div>
              <div>
                <dt>Failed attempts</dt>
                <dd>
                  <Meter
                    value={run.attempts.length}
                    max={LIMITS.retryLimit}
                    label="Failed attempts"
                    format={(value, max) => `${value} of ${max}`}
                    color={run.attempts.length ? 'var(--tx-bad)' : undefined}
                  />
                </dd>
              </div>
              <div className="tx-gauge-row">
                <dt>Timer on each cycle</dt>
                <dd>{LIMITS.timeoutMinutes} min</dd>
              </div>
              <div className="tx-gauge-row">
                <dt>Gate runs by the supervisor</dt>
                <dd>{run.gateRuns}</dd>
              </div>
              <div className="tx-gauge-row">
                <dt>Times the agent’s word was taken</dt>
                <dd>0</dd>
              </div>
            </dl>
          </section>

          <section className="tx-panel">
            <header className="tx-panel-head">
              <h2>Cycles so far</h2>
            </header>
            {run.history.length === 0 ? (
              <p className="tx-panel-note">None yet. Press Step.</p>
            ) : (
              <ol className="tx-history">
                {run.history.map((entry) => (
                  <li key={entry.cycle}>
                    <span className="tx-history-n">{entry.cycle}</span>
                    <span className="tx-history-role">{entry.role}</span>
                    <Status tone={TONE[entry.outcome]}>{entry.outcome}</Status>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="tx-panel tx-runs-more">
            <blockquote>
              <p>A dead agent loses at most one cycle of work.</p>
              <footer>From the project’s blueprint</footer>
            </blockquote>
            <p>
              The red button models an agent that hangs, which is what the timer is for. One whose process exits is
              classed as a crash straight away. Either way it costs one cycle.
            </p>
            <LinkButton onClick={() => open('docs', 'supervisor')}>How a cycle can end</LinkButton>
          </section>
        </aside>
      </div>
    </div>
  );
}
