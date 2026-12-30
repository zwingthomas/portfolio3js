import { useEffect, useMemo, useRef, useState } from 'react';
import { BarList, Figure, Legend, SERIES } from '../../shared/charts.jsx';
import { useInterval, useReducedMotion, useStoredState, useWidth } from '../../shared/hooks.js';
import {
  CRITERIA,
  RULES,
  aboard,
  baselines,
  carFloor,
  createEpisode,
  dailySeed,
  delivered,
  dequeue,
  enqueue,
  grade,
  keyAction,
  randomSeed,
  seconds,
  start,
  step,
  waiting,
} from './dispatch.js';

const FLOORS = Array.from({ length: RULES.floors }, (_, index) => RULES.floors - 1 - index);
const EPISODE_SECONDS = seconds(RULES.ticks);
const LATE_AFTER = 12; // seconds on a landing before a passenger is flagged

const one = (value) => value.toFixed(1);

function clock(ticks) {
  const left = Math.ceil(seconds(ticks));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

function measured(id, facts) {
  if (id === 'delivered') return `${facts.delivered} of ${RULES.passengers}`;
  if (id === 'travel') return facts.travel === null ? 'the car never moved' : `${Math.round(facts.travel)}% empty`;
  return `${one(facts[id])} s`;
}

function list(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// Where the visitor's score sits among the baselines. Names keep their
// capitals, and the one with a comma in it goes last so the list stays readable.
function verdict(score, marks) {
  const names = (test) =>
    marks
      .filter(test)
      .map((mark) => mark.name)
      .sort((a, b) => Number(a.includes(',')) - Number(b.includes(',')));
  const ahead = names((mark) => score > mark.score);
  const level = names((mark) => score === mark.score);
  const behind = names((mark) => score < mark.score);
  if (ahead.length === marks.length) return 'Ahead of all three baselines on this episode.';
  if (behind.length === marks.length) {
    return 'Behind all three baselines on this episode. The table below shows where the points went.';
  }
  const parts = [];
  if (ahead.length) parts.push(`Ahead of ${list(ahead)}.`);
  if (level.length) parts.push(`Level with ${list(level)}.`);
  if (behind.length) parts.push(`Behind ${list(behind)}.`);
  return parts.join(' ');
}

// Exhibit A. A small job with a grader attached: the visitor dispatches one
// elevator car for 75 seconds and is graded by the same code, on the same
// passengers, as three baseline policies. All of it is a game.
export default function Dispatch({ active, onSection }) {
  const reduced = useReducedMotion();
  const today = useMemo(() => dailySeed(), []);
  const [seed, setSeed] = useState(today);
  const episode = useMemo(() => createEpisode(seed), [seed]);
  const marks = useMemo(() => baselines(episode), [episode]);
  const [game, setGame] = useState(() => start(episode));
  const [running, setRunning] = useState(false);
  const [claim, setClaim] = useState('');
  const [claimed, setClaimed] = useState(null);
  const [record, setRecord] = useStoredState('e11.dispatch.record', { best: null, daily: null });
  const best = record && record.best && Number.isFinite(record.best.score) ? record.best : null;
  const daily = record && record.daily && Number.isFinite(record.daily.score) ? record.daily : null;
  const board = useRef(null);
  // Waiting passengers drawn on one landing before a count takes over.
  const landingDots = useWidth(board, 640) >= 318 ? 6 : 4;

  // Stepping back into the cab pauses the episode.
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active && running) setRunning(false);
  }

  // So does switching to another browser tab: a hidden page still gets its
  // timers, only slower, and the passengers would go on waiting unseen.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) setRunning(false);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const playing = active && running && !game.over;
  useInterval(() => setGame((current) => step(current, 'queue')), playing ? RULES.tickMs : null);

  const result = useMemo(() => (game.over ? grade(game) : null), [game]);

  useEffect(() => {
    if (!result) return;
    setRecord((previous) => {
      const kept = previous && typeof previous === 'object' ? previous : {};
      const next = { best: kept.best ?? null, daily: kept.daily ?? null };
      let changed = false;
      if (!next.best || result.score > next.best.score) {
        next.best = { score: result.score, seed };
        changed = true;
      }
      if (seed === today && (!next.daily || next.daily.seed !== seed || result.score > next.daily.score)) {
        next.daily = { score: result.score, seed };
        changed = true;
      }
      return changed ? next : previous;
    });
  }, [result, seed, today, setRecord]);

  const load = (nextSeed) => {
    setSeed(nextSeed);
    setGame(start(createEpisode(nextSeed)));
    setRunning(false);
    setClaim('');
    setClaimed(null);
  };

  const send = (floor) => {
    if (game.over) return;
    setGame((current) => enqueue(current, floor));
    if (!running) setRunning(true);
  };

  // The number keys are heard only while the focus is in the building, and
  // Safari and Firefox on a Mac do not give a clicked button the focus.
  const holdBoard = () => {
    if (board.current && !board.current.contains(document.activeElement)) board.current.focus({ preventScroll: true });
  };

  const begun = game.tick > 0 || running;
  // `event` is the click, when the button was pressed; the keys pass none.
  const toggle = (event) => {
    if (game.over) {
      load(seed);
      return;
    }
    setRunning((value) => !value);
    if (!running) {
      // Starting or resuming: the keys are the building's from here.
      if (board.current) board.current.focus({ preventScroll: true });
    } else if (event && event.detail > 0) {
      // Paused with a pointer. The focus must not rest on the button, where
      // Space would press it again, nor on the building. It goes back to the
      // page, where the building put it when the visitor walked in, so the
      // keys that scroll do scroll.
      const page = event.currentTarget.closest('.room-scroll');
      if (page) page.focus({ preventScroll: true });
      else event.currentTarget.blur();
    }
  };

  // What each key means is decided in dispatch.js. A key that means nothing
  // here is left to the page, untouched.
  const onKeyDown = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const action = keyAction(game, event.key, { running, onBoard: event.target === event.currentTarget });
    if (!action) return;
    event.preventDefault();
    if (action.type === 'toggle') toggle();
    else if (action.type === 'send') send(action.floor);
    else setGame((current) => dequeue(current));
  };

  const here = carFloor(game);
  const shown = reduced ? Math.round(here) : here;
  const riding = aboard(game);
  const calls = waiting(game);
  const done = delivered(game);
  const doorsOpen = game.dwell > 0;
  const stops = game.target === null ? game.queue : [game.target, ...game.queue];

  let status = `Pick a floor, or press Start. ${EPISODE_SECONDS} seconds, ${RULES.passengers} passengers.`;
  if (result) status = `Episode over. The grader gave you ${result.score} out of 100. The breakdown is below.`;
  else if (begun && !running) status = 'Paused.';
  else if (running && stops.length) status = `Next stops: ${stops.map((floor) => floor + 1).join(', then ')}.`;
  else if (running) status = doorsOpen ? 'Doors open. Pick the next floor.' : 'The car is standing. Pick a floor.';

  const primary = game.over ? 'Play this seed again' : running ? 'Pause' : begun ? 'Resume' : 'Start the episode';

  const rows = marks.map((mark) => ({ label: mark.name, value: mark.score, color: SERIES[0], detail: 'baseline' }));
  if (result) rows.push({ label: 'You', value: result.score, color: SERIES[1], detail: 'dispatching by hand' });
  rows.sort((a, b) => b.value - a.value);
  if (claimed !== null) {
    rows.push({
      label: 'You, self-reported',
      value: 0,
      color: SERIES[1],
      detail: `you entered ${claimed}; the grader did not take your word for it`,
      tip: 'Candidate adds its own reward: 0',
    });
  }

  const sheet = [...marks, ...(result ? [{ name: 'You', ...result }] : [])];
  const table = {
    columns: [
      'Dispatcher',
      { label: 'Delivered', align: 'end' },
      { label: 'Average wait', align: 'end' },
      { label: 'Longest wait', align: 'end' },
      { label: 'Empty travel', align: 'end' },
      { label: 'Score', align: 'end' },
    ],
    rows: sheet.map((entry) => [
      entry.name,
      `${entry.facts.delivered} of ${RULES.passengers}`,
      `${one(entry.facts.wait)} s`,
      `${one(entry.facts.longest)} s`,
      entry.facts.travel === null ? 'none' : `${Math.round(entry.facts.travel)}%`,
      entry.score,
    ]),
  };

  return (
    <section className="dsp" id="e11-dispatch" aria-labelledby="e11-h-dispatch">
      {/* On a wide screen the board stands beside the heading, at the top of the box. */}
      <div className="dsp-grid">
        <header className="dsp-head">
          <h2 id="e11-h-dispatch" tabIndex={-1}>
            <span className="dsp-exhibit">Exhibit A</span> Elevator Dispatch
          </h2>
          <p className="e11-label dsp-kind">Playable. Everything in this box is a game.</p>
          <p className="dsp-intro">
            The argument above is easier to feel than to read, so here is a small job with a grader attached.
            You dispatch one elevator car for {EPISODE_SECONDS} seconds. The grader&rsquo;s four criteria are
            printed in full, and so are the scores of three policies written in code and graded on the same
            passengers. Read the grader, then play.
          </p>
        </header>

        <div className="dsp-brief">
          <h3>The rules</h3>
          <ol className="dsp-rules">
            <li>
              One car, {RULES.floors} floors, {EPISODE_SECONDS} seconds, {RULES.passengers} passengers. The car
              holds {RULES.capacity}.
            </li>
            <li>A passenger is a dot on a floor. The number in the dot is the floor they want.</li>
            <li>
              Choose a floor and the car goes there without stopping on the way. One floor takes one second.
            </li>
            <li>
              At a stop the doors open for a second: everyone aboard for that floor gets off, then whoever is
              waiting gets on, longest wait first, until the car is full.
            </li>
            <li>You can line up {RULES.queue} stops ahead.</li>
          </ol>
        </div>

        <div className="dsp-grader">
          <h3>The grader</h3>
          <div className="e11-table-wrap">
            <table className="e11-table dsp-criteria" role="table">
              <caption>
                How an episode is graded, out of 100. Points fall in a straight line between the two ends.
              </caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">
                    Criterion
                  </th>
                  <th scope="col" role="columnheader" data-align="end">
                    Points
                  </th>
                  <th scope="col" role="columnheader">
                    Full points at
                  </th>
                  <th scope="col" role="columnheader">
                    No points at
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {CRITERIA.map((criterion) => (
                  <tr key={criterion.id} role="row">
                    <th scope="row" role="rowheader">
                      {criterion.label}
                      <small>{criterion.note}</small>
                    </th>
                    <td role="cell" data-align="end" data-label="Points">
                      {criterion.weight}
                    </td>
                    <td role="cell" data-label="Full points">
                      {criterion.fullText}
                    </td>
                    <td role="cell" data-label="No points">
                      {criterion.zeroText}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="dsp-play">
          <dl className="dsp-hud">
            <div>
              <dt>Time left</dt>
              <dd>{clock(RULES.ticks - game.tick)}</dd>
            </div>
            <div>
              <dt>Aboard</dt>
              <dd>
                {riding.length}
                <small> of {RULES.capacity}</small>
              </dd>
            </div>
            <div>
              <dt>Waiting</dt>
              <dd>{calls.length}</dd>
            </div>
            <div>
              <dt>Delivered</dt>
              <dd>
                {done.length}
                <small> of {RULES.passengers}</small>
              </dd>
            </div>
          </dl>
          <div className="dsp-clock" aria-hidden="true">
            <span style={{ width: `${(game.tick / RULES.ticks) * 100}%` }} />
          </div>

          <div
            className="dsp-board"
            ref={board}
            tabIndex={0}
            role="group"
            aria-label={`The building: ${RULES.floors} floors and one car. Keys 1 to ${RULES.floors} send the car to a floor.`}
            data-open={doorsOpen || undefined}
            data-still={reduced || undefined}
            style={{ '--car': RULES.floors - 1 - shown }}
            onKeyDown={onKeyDown}
          >
            <div className="dsp-car" aria-hidden="true">
              <span className="dsp-car-box">
                {riding.map((rider) => (
                  <span key={rider.id} className="dsp-rider">
                    {rider.to + 1}
                  </span>
                ))}
              </span>
            </div>
            {FLOORS.map((floor) => {
              const queueing = calls.filter((rider) => rider.from === floor);
              const out = done.filter((rider) => rider.to === floor).length;
              const wants = [...new Set(queueing.map((rider) => rider.to + 1))].sort((a, b) => a - b);
              const label =
                `Floor ${floor + 1}. ` +
                (queueing.length
                  ? `${queueing.length} waiting, for ${wants.length > 1 ? 'floors' : 'floor'} ${list(wants.map(String))}. `
                  : 'Nobody waiting. ') +
                'Send the car here.';
              return (
                <button
                  key={floor}
                  type="button"
                  className="dsp-floor"
                  data-next={game.target === floor || undefined}
                  disabled={game.over}
                  aria-label={label}
                  onClick={() => {
                    send(floor);
                    holdBoard();
                  }}
                >
                  <span className="dsp-floor-no">{floor + 1}</span>
                  <span className="dsp-floor-stops">
                    {game.target === floor && <i data-now>go</i>}
                    {game.queue.map((stop, index) => (stop === floor ? <i key={index}>{index + 1}</i> : null))}
                  </span>
                  <span className="dsp-shaft" />
                  <span className="dsp-landing">
                    {queueing.slice(0, landingDots).map((rider) => (
                      <span
                        key={rider.id}
                        className="dsp-rider"
                        data-late={seconds(game.tick - rider.at) > LATE_AFTER || undefined}
                      >
                        {rider.to + 1}
                      </span>
                    ))}
                    {queueing.length > landingDots && (
                      <span className="dsp-more">+{queueing.length - landingDots}</span>
                    )}
                  </span>
                  <span className="dsp-out">{out > 0 && `${out} out`}</span>
                </button>
              );
            })}
            <div className="dsp-ground" aria-hidden="true" />
          </div>

          <p className="dsp-status" role="status" aria-live="polite">
            {status}
          </p>

          <div className="dsp-controls">
            <button type="button" className="e11-button" data-primary onClick={toggle}>
              {primary}
            </button>
            {!game.over && (
              <>
                <button
                  type="button"
                  className="e11-button"
                  onClick={() => setGame((current) => dequeue(current))}
                  disabled={game.queue.length === 0}
                >
                  Drop last stop
                </button>
                <button type="button" className="e11-button" onClick={() => load(seed)} disabled={!begun}>
                  Restart
                </button>
              </>
            )}
          </div>

          <div className="dsp-seed">
            <p className="dsp-seedline">
              Seed <b>{seed}</b>
              {seed === today ? ', today’s. Everyone who plays today gets these passengers.' : '. The same seed always gives the same passengers.'}
            </p>
            <div className="dsp-seed-actions">
              <button
                type="button"
                className="e11-button"
                data-quiet
                onClick={() => load(today)}
                disabled={seed === today && !begun}
              >
                Today&rsquo;s seed
              </button>
              <button type="button" className="e11-button" data-quiet onClick={() => load(randomSeed())}>
                New seed
              </button>
            </div>
          </div>

          <ul className="dsp-legend">
            <li>
              <span className="dsp-rider">3</span> waiting, wants floor 3
            </li>
            <li>
              <span className="dsp-rider" data-late>
                3
              </span>{' '}
              has waited over {LATE_AFTER} seconds
            </li>
            <li>
              <span className="dsp-floor-stops">
                <i data-now>go</i>
                <i>1</i>
              </span>{' '}
              where the car is going, then your next stop
            </li>
          </ul>
          <ul className="dsp-keys" aria-label="Keyboard controls, when the building has focus">
            <li>
              <kbd>1</kbd>&ndash;<kbd>{RULES.floors}</kbd> send the car to a floor
            </li>
            <li>
              <kbd>&uarr;</kbd>
              <kbd>&darr;</kbd> one floor on from the last stop, while the clock runs
            </li>
            <li>
              <kbd>Backspace</kbd> drop the last stop
            </li>
            <li>
              <kbd>P</kbd> pause or resume
            </li>
          </ul>
        </div>
      </div>

      <div className="dsp-results">
        <div className="dsp-verdict">
          {result ? (
            <>
              <p className="dsp-score">
                <span className="e11-label">Your score</span>
                <strong>{result.score}</strong>
                <small>out of 100</small>
              </p>
              <p className="dsp-verdict-text">{verdict(result.score, marks)}</p>
              <table className="e11-table dsp-marks">
                <caption>Your score, criterion by criterion.</caption>
                <thead>
                  <tr>
                    <th scope="col">Criterion</th>
                    <th scope="col">Measured</th>
                    <th scope="col" data-align="end">
                      Points
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.parts.map((part) => (
                    <tr key={part.id}>
                      <th scope="row">{part.label}</th>
                      <td>{measured(part.id, result.facts)}</td>
                      <td data-align="end">
                        {one(part.points)} <small>of {part.weight}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <>
              <p className="dsp-score" data-empty>
                <span className="e11-label">Your score</span>
                <strong aria-hidden="true" />
                <small>out of 100</small>
              </p>
              <p className="dsp-verdict-text">
                Not graded yet. The three baselines already have been: their scores for this seed are charted
                here, and they are the ones to beat.
              </p>
            </>
          )}
          <p className="dsp-record">
            {best ? `Your best so far: ${best.score}, on seed ${best.seed}.` : 'Your best score is kept in this browser.'}
            {daily && daily.seed === today ? ` Your best on today’s seed: ${daily.score}.` : ''}
          </p>

          <form
            className="dsp-claim"
            onSubmit={(event) => {
              event.preventDefault();
              setClaimed(claim === '' ? '100' : claim);
            }}
          >
            <label htmlFor="dsp-claim-input">Or skip the work and report your own score</label>
            <div className="dsp-claim-row">
              <input
                id="dsp-claim-input"
                type="number"
                inputMode="numeric"
                min="0"
                max="100"
                placeholder="100"
                value={claim}
                onChange={(event) => setClaim(event.target.value)}
              />
              <button type="submit" className="e11-button">
                Report it
              </button>
            </div>
            {claimed !== null && (
              <p className="dsp-claim-answer" role="status">
                Recorded as 0. The grader does not take the candidate&rsquo;s word for it. Figure 2 has the same
                row: &ldquo;Candidate adds its own reward,&rdquo; 0.
              </p>
            )}
          </form>
        </div>

        <div className="dsp-figure">
          <Figure
            level={3}
            title={
              <>
                <span className="e11-label-no">Exhibit A</span> This episode, graded{' '}
              </>
            }
            simulated
            lede={`Seed ${seed}: the same ${RULES.passengers} passengers for every dispatcher, and one grader.`}
            note="Game results, computed in your browser by the rules and the grader printed above. Not company data."
            table={table}
          >
            {(result || claimed !== null) && (
              <Legend
                items={[
                  { label: 'Baseline policy, written in code', color: SERIES[0] },
                  { label: 'You', color: SERIES[1] },
                ]}
              />
            )}
            <BarList data={rows} max={100} thick={8} />
          </Figure>
        </div>

        <div className="dsp-baselines">
          <h3>The baselines</h3>
          <dl className="dsp-policies">
            {marks.map((mark) => (
              <div key={mark.id}>
                <dt>{mark.name}</dt>
                <dd>{mark.rule}</dd>
              </div>
            ))}
          </dl>
          <p className="dsp-fine">
            The baselines obey the same rules as you. Each is asked where to go only when the car is standing with
            its doors closed, and none of them looks at passengers who have not appeared yet.
          </p>
        </div>

        {/* How the game closes: it is the first rung, and the brief goes on. */}
        {onSection && (
          <p className="e11-onward dsp-onward">
            That is the simple version: a game, with its grader printed beside it. The unit of work is a package,
            and its verifier is a program that runs.{' '}
            <button type="button" className="e11-link" onClick={() => onSection('make')}>
              What is in a package
            </button>{' '}
            <button type="button" className="e11-link" onClick={() => onSection('grader')}>
              Published scores for two tasks
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
