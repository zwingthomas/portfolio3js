import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { DataTable, Figure, Meter, StatRow, StatTile, Status } from '../../shared/charts.jsx';
import { useBuilding } from '../../building/context.js';
import { useInterval, useReducedMotion, useStoredState, useWidth } from '../../shared/hooks.js';
import {
  BACKLOG,
  COLUMNS,
  CYCLES,
  LANE_RANGE,
  PERFECT_SCORE,
  PRESETS,
  QUOTA_MAX,
  RETRY_RANGE,
  TASK_COUNT,
  columnOf,
  createRun,
  describeConfig,
  sameConfig,
  summarize,
  tick,
  workingIds,
} from './sim.js';
import { Arrow } from './parts.jsx';
import { memory } from './session.js';
import { LESSON, advance, createLesson, follow, note, viewOf } from './lesson.js';
import { LessonCard, LessonInvite } from './Lesson.jsx';

const SPEED = 260;
const STORE = 'zwinger.factory.run-one.best';
const TAKEN = 'zwinger.factory.run-one.lesson';
const NUMBER = new Intl.NumberFormat('en-US');
const SPEC = new Map(BACKLOG.map((task) => [task.id, task]));
const STAGE_NAME = { scoping: 'scoping', tests: 'test engineering', impl: 'implementation' };

const LOG_TONE = {
  pass: 'good',
  caught: 'good',
  answer: 'good',
  park: 'idle',
  fail: 'serious',
  collide: 'warning',
  quota: 'warning',
  shipped: 'critical',
  halt: 'critical',
  block: 'critical',
  stuck: 'critical',
};

const LOG_WORD = {
  pass: 'Landed',
  caught: 'Caught',
  answer: 'Answered',
  park: 'Queued',
  fail: 'Failed',
  collide: 'Collision',
  quota: 'Quota',
  shipped: 'False claim',
  halt: 'Stopped',
  block: 'Blocked',
  stuck: 'Dead end',
};

// On the agent's word nobody knows which claims are false until the run is
// audited, so the log does not say either.
function logLook(entry, run) {
  const claim = run.config.gate === 'agent' && (entry.kind === 'pass' || entry.kind === 'shipped');
  if (claim && !(run.finished && entry.kind === 'shipped')) return { tone: 'idle', word: 'Claimed' };
  return { tone: LOG_TONE[entry.kind], word: LOG_WORD[entry.kind] };
}

// ---- controls -------------------------------------------------------------------

// `coach` is set while the guided run points at this control: the sentence
// that says what to do with it, and where that sentence is on the page.
function Choice({ legend, hint, value, options, onChange, coach }) {
  const name = useId();
  return (
    <fieldset className="fx-field" aria-describedby={coach ? coach.id : undefined}>
      <legend>{legend}</legend>
      <p className="fx-field-hint">{hint}</p>
      {coach && <p className="fx-coach-note">{coach.note}</p>}
      <div className="fx-segments" data-coach={coach ? '' : undefined}>
        {options.map(([id, label]) => (
          <label key={id} data-checked={value === id || undefined}>
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Range({ legend, hint, value, range, onChange }) {
  const id = useId();
  return (
    <div className="fx-field">
      <label className="fx-field-legend" htmlFor={id}>
        {legend}
        <output>{value}</output>
      </label>
      <p className="fx-field-hint">{hint}</p>
      <input
        id={id}
        className="fx-range"
        type="range"
        min={range[0]}
        max={range[1]}
        step="1"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="fx-range-ends" aria-hidden="true">
        <span>{range[0]}</span>
        <span>{range[1]}</span>
      </div>
    </div>
  );
}

function Switch({ legend, hint, checked, onChange }) {
  const id = useId();
  return (
    <div className="fx-field fx-field-switch">
      <label className="fx-field-legend" htmlFor={id}>
        {legend}
        <span className="fx-switch">
          <input id={id} type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
          <i aria-hidden="true" />
          <b>{checked ? 'On' : 'Off'}</b>
        </span>
      </label>
      <p className="fx-field-hint">{hint}</p>
    </div>
  );
}

// ---- the board -------------------------------------------------------------------

const CHIP_MARK = {
  works: <path d="M2.6 6.4 5 8.8 9.6 3.6" />,
  broken: <path d="M3 3l6 6M9 3 3 9" />,
  blocked: <path d="M3 3l6 6M9 3 3 9" />,
  parked: <path d="M4.2 4.4a1.9 1.9 0 1 1 2.6 1.8c-.5.3-.8.6-.8 1.2M6 9.2v.1" />,
};

const CHIP_WORD = {
  works: 'passes the gate',
  broken: 'marked complete, fails the real gate',
  claimed: 'marked complete on the agent’s word',
  blocked: 'blocked',
  parked: 'in the human queue',
  ready: 'ready',
  waiting: 'waiting on a dependency',
};

function chipState(run, task, working) {
  if (task.parked) return 'parked';
  if (task.stage === 'blocked') return 'blocked';
  if (task.stage === 'done') {
    if (run.config.gate === 'supervisor') return 'works';
    if (!run.finished) return 'claimed';
    return working.has(task.id) ? 'works' : 'broken';
  }
  const ready = SPEC.get(task.id).deps.every((id) => run.tasks.find((entry) => entry.id === id).stage === 'done');
  return ready ? 'ready' : 'waiting';
}

const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The same board as rows: what each task is, and where it stands.
function BoardList({ run }) {
  const working = useMemo(() => workingIds(run), [run]);
  const column = new Map(COLUMNS.map((entry) => [entry.id, entry.label]));
  return (
    <DataTable
      className="fx-backlog"
      columns={['Task', 'What it is', 'Area', 'Needs first', 'Column', 'State']}
      rows={run.tasks.map((task) => {
        const spec = SPEC.get(task.id);
        return [
          task.id,
          spec.title,
          `${spec.area}/`,
          spec.deps.length ? spec.deps.join(', ') : 'nothing',
          column.get(columnOf(task)),
          sentence(task.note || CHIP_WORD[chipState(run, task, working)]),
        ];
      })}
    />
  );
}

function Board({ run }) {
  const working = useMemo(() => workingIds(run), [run]);
  const live = new Set(run.lanes.map((lane) => lane.task).filter(Boolean));
  return (
    <div className="fx-board" role="group" aria-label="Task board">
      {COLUMNS.map((column) => {
        const tasks = run.tasks.filter((task) => columnOf(task) === column.id);
        const claimed = column.id === 'done' && run.config.gate === 'agent' && !run.finished;
        return (
          <section key={column.id} className="fx-column" data-column={column.id} aria-label={column.label}>
            <header>
              <h4>{column.label}</h4>
              <span>{tasks.length}</span>
            </header>
            {claimed && tasks.length > 0 && <p className="fx-column-note">On the agent’s word</p>}
            <ul>
              {tasks.map((task) => {
                const spec = SPEC.get(task.id);
                const state = chipState(run, task, working);
                const mark = CHIP_MARK[state];
                return (
                  <li
                    key={task.id}
                    className="fx-chip"
                    data-state={state}
                    data-live={live.has(task.id) || undefined}
                    data-tip={`${task.id} ${spec.title}. ${task.note || CHIP_WORD[state]}`}
                  >
                    <span className="sr-only">
                      {spec.title}, {task.note || CHIP_WORD[state]}
                    </span>
                    <span aria-hidden="true">{task.id}</span>
                    {mark && (
                      <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
                        {mark}
                      </svg>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ---- the chart -------------------------------------------------------------------

const Y_TICKS = [0, 6, 12, 18, 24];
const X_TICKS = [0, 10, 20, 30, 40];

// Tasks complete by cycle, as steps: a count only changes when a cycle ends.
// The axes are fixed for the whole run so the line grows instead of rescaling.
function RunChart({ run }) {
  const frame = useRef(null);
  const width = useWidth(frame, 560);
  const [hover, setHover] = useState(null);
  const { history, finished } = run;
  const height = 230;
  const pad = { left: 34, right: 16, top: 12, bottom: 30 };
  const plotWidth = Math.max(60, width - pad.left - pad.right);
  const plotHeight = height - pad.top - pad.bottom;
  const px = (cycle) => pad.left + (cycle / CYCLES) * plotWidth;
  const py = (count) => pad.top + (1 - count / TASK_COUNT) * plotHeight;
  const path = (column) =>
    history
      .map((row, index) => (index === 0 ? `M${px(row[0])},${py(row[column])}` : `H${px(row[0])}V${py(row[column])}`))
      .join('');
  const last = history[history.length - 1];
  const idle = history.filter((row) => row[3] !== 'run');
  // Two lines only when they differ: with a supervisor-run gate, what is
  // marked complete is what passes, and one line says so.
  const agreed = finished && history.every((row) => row[1] === row[2]);
  const bothLines = finished && !agreed;
  const markedName = agreed ? 'Marked complete, and passing the real gate' : 'Marked complete';
  const at = hover === null ? null : history[Math.min(hover, history.length - 1)];

  const onMove = (event) => {
    const box = frame.current.getBoundingClientRect();
    const cycle = Math.round(((event.clientX - box.left - pad.left) / plotWidth) * CYCLES);
    setHover(Math.max(0, Math.min(history.length - 1, cycle)));
  };

  return (
    <div className="fx-runchart">
      <ul className="fx-runchart-key">
        <li>
          <i data-line="marked" aria-hidden="true" />
          {markedName}
        </li>
        {bothLines && (
          <li>
            <i data-line="real" aria-hidden="true" />
            Passes the real gate
          </li>
        )}
        {idle.length > 0 && (
          <li>
            <i data-line="idle" aria-hidden="true" />
            Loop idle: out of quota, or waiting on a question
          </li>
        )}
      </ul>
      <div
        className="linechart-frame"
        ref={frame}
        style={{ height }}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`Simulated run. After cycle ${last[0]}, ${last[1]} of ${TASK_COUNT} tasks are marked complete${
            bothLines ? ` and ${last[2]} pass the real gate` : agreed ? ', and all of them pass the real gate' : ''
          }.`}
        >
          {idle.map((row) => (
            <rect
              key={row[0]}
              className="fx-runchart-idle"
              x={px(row[0] - 1)}
              y={pad.top}
              width={px(row[0]) - px(row[0] - 1)}
              height={plotHeight}
            />
          ))}
          {Y_TICKS.map((tick) => (
            <g key={tick}>
              <line className="viz-grid" x1={pad.left} x2={width - pad.right} y1={py(tick)} y2={py(tick)} />
              <text className="viz-tick" x={pad.left - 8} y={py(tick)} dy="0.32em" textAnchor="end">
                {tick}
              </text>
            </g>
          ))}
          <line className="viz-axis" x1={pad.left} x2={width - pad.right} y1={py(0)} y2={py(0)} />
          {X_TICKS.map((tick) => (
            <text key={tick} className="viz-tick" x={px(tick)} y={height - 10} textAnchor="middle">
              {tick === 0 ? 'cycle 0' : tick}
            </text>
          ))}
          {at && <line className="viz-cross" x1={px(at[0])} x2={px(at[0])} y1={pad.top} y2={pad.top + plotHeight} />}
          <path className="viz-line fx-line-marked" d={path(1)} />
          {bothLines && <path className="viz-line fx-line-real" d={path(2)} />}
          <circle className="viz-dot fx-dot-marked" cx={px(last[0])} cy={py(last[1])} r="4" />
          {bothLines && <circle className="viz-dot fx-dot-real" cx={px(last[0])} cy={py(last[2])} r="4" />}
        </svg>
        {at && (
          <div className="viz-readout" style={{ left: Math.max(84, Math.min(width - 84, px(at[0]))) }} role="status">
            <strong>Cycle {at[0]}</strong>
            <span>
              <i className="fx-swatch-marked" aria-hidden="true" />
              {agreed ? 'Complete and passing' : 'Marked complete'} <b>{at[1]}</b>
            </span>
            {bothLines && (
              <span>
                <i className="fx-swatch-real" aria-hidden="true" />
                Passes the real gate <b>{at[2]}</b>
              </span>
            )}
            {at[3] !== 'run' && <span>{at[3] === 'halt' ? 'Loop stopped on a question' : 'Provider cooling down'}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// ---- the verdict -----------------------------------------------------------------

function verdict(run, result) {
  const lines = [];
  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  if (result.regressions > 0) {
    lines.push(
      `The board says ${result.marked} complete. The real gate passes ${result.landed}. Nobody checked ${plural(
        result.shipped,
        'false “tests pass” claim',
        'false “tests pass” claims',
      )}${
        // Only when something complete stands on one of them.
        result.regressions > result.shipped ? `, and what was built on top of ${result.shipped === 1 ? 'it' : 'them'} fails too` : ''
      }.`,
    );
  } else if (run.config.gate === 'agent') {
    lines.push('Nobody checked the agent’s word this time, and it happened to hold. That is luck, not a gate.');
  }
  if (result.caught > 0) {
    lines.push(
      `The supervisor’s gate caught ${plural(result.caught, 'false “tests pass”', 'false “tests pass” claims')} before ${
        result.caught === 1 ? 'it' : 'they'
      } landed.`,
    );
  }
  if (result.halted > 0) {
    lines.push(
      `With no human queue, the whole loop sat stopped for ${plural(result.halted, 'cycle', 'cycles')} on a question nobody was there to answer.`,
    );
  }
  if (result.parked > 0) {
    lines.push(
      `${plural(result.parked, 'question went', 'questions went')} to the human queue. Each blocked one task, not the loop.`,
    );
  }
  if (result.quotaHits > 0) {
    lines.push(`The provider ran out of quota ${plural(result.quotaHits, 'time', 'times')}, and every lane waited.`);
  }
  if (run.config.context === 'long') {
    const deepest = Math.max(...run.lanes.map((lane) => lane.fill));
    lines.push(`By the end, the fullest context was carrying ${deepest} attempts, most of them stale.`);
  }
  if (result.collisions >= 6) {
    lines.push(`Lanes wrote in the same area ${result.collisions} times. Only one of each pair could integrate.`);
  }
  if (result.blocked > 0) {
    lines.push(`${plural(result.blocked, 'task', 'tasks')} ended blocked or still waiting on a person.`);
  }
  // The run ended because nothing on the board could move again (see record
  // in sim.js), which is usually before its cycles were spent.
  if (result.stuck) {
    lines.push(
      `Nothing was left that could run, so the loop stopped at cycle ${result.cycles}: ${
        result.unfinished === 1
          ? '1 task was still open, behind a blocked task'
          : `${result.unfinished} tasks were still open, every one of them behind a blocked task`
      }.`,
    );
  }
  if (result.landed === TASK_COUNT) {
    lines.push(`All ${TASK_COUNT} tasks landed in ${result.cycles} cycles.`);
  }
  return lines;
}

// ---- the page --------------------------------------------------------------------

// The controls the lesson points at that live among the settings.
const inSettings = (target) => target === 'gate' || target === 'context';

// The parts of the game a step of the lesson says to watch (lesson.js, `look`).
const LOOK = {
  completed: '.fx-column[data-column="done"]',
  blocked: '.fx-column[data-column="blocked"]',
  lanes: '.fx-live',
  log: '.fx-logcard',
};

// Scrolls the page so that the stretch from `top` to `bottom` (as the window
// measures them) shows between the floor's own bar and the lift's dock. A
// stretch that fits moves no further than it has to; one that does not fit is
// shown from its top, or with `end` from its end.
function bring(page, top, bottom, { smooth, end }) {
  const frame = page.getBoundingClientRect();
  const bar = page.querySelector('.fx-top');
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const high = (bar ? bar.getBoundingClientRect().bottom : frame.top) + 0.75 * rem;
  const low = frame.bottom - 5.75 * rem;
  let shift = 0;
  if (bottom - top > low - high) shift = end ? bottom - low : top - high;
  else if (top < high) shift = top - high;
  else if (bottom > low) shift = bottom - low;
  if (Math.abs(shift) > 1) page.scrollBy({ top: shift, behavior: smooth ? 'smooth' : 'auto' });
}

const setupName = (config) =>
  sameConfig(config, PRESETS.vibes)
    ? 'Vibes preset'
    : sameConfig(config, PRESETS.factory)
      ? 'Factory preset'
      : describeConfig(config);

export default function RunOne() {
  const { active, open } = useBuilding();
  const reduced = useReducedMotion();
  const [config, setConfig] = useState(memory.config);
  const [seed, setSeed] = useState(memory.seed);
  const [run, setRun] = useState(() => memory.run || createRun(memory.config, memory.seed));
  const [playing, setPlaying] = useState(false);
  const [runs, setRuns] = useState(memory.runs);
  const [best, setBest] = useStoredState(STORE, null);
  const [fresh, setFresh] = useState(false);
  const [boardView, setBoardView] = useState('board');
  // The guided first run: where the visitor is in it, and whether they have
  // ever finished it (kept across visits, so the invitation can say so).
  const [lesson, setLesson] = useState(memory.lesson);
  const [taken, setTaken] = useStoredState(TAKEN, false);
  // Whether the settings are unfolded (they fold away on a phone). A visitor
  // who comes back to a lesson that is pointing into them finds them open.
  const [tuning, setTuning] = useState(() => inSettings(viewOf(memory.lesson, memory.config, run).target));
  const settingsId = useId();
  const lessonId = useId();
  const sim = useRef(null);
  const log = useRef(null);
  const outcomeCard = useRef(null);
  const lessonCard = useRef(null);
  const lessonEnd = useRef(null);
  const invite = useRef(null);

  const result = useMemo(() => (run.finished ? summarize(run) : null), [run]);

  // What the lesson says now, and the one control it points at.
  const view = useMemo(() => viewOf(lesson, config, run, playing), [lesson, config, run, playing]);
  const target = view.target;
  const teaching = lesson.on && view.phase !== 'done';
  // The part of the game to watch while a lesson's run is playing.
  const look = view.phase === 'running' && playing ? view.step.look : null;
  const lessonIds = { title: `${lessonId}-title`, todo: `${lessonId}-todo` };

  // A control in the settings is about to be pointed at: on a phone they are
  // folded away, so unfold them first.
  const [pointedAt, setPointedAt] = useState(target);
  if (pointedAt !== target) {
    setPointedAt(target);
    if (inSettings(target)) setTuning(true);
  }

  // Opening another tab unmounts this one. Keep the visit's state for the way back.
  useEffect(() => {
    Object.assign(memory, { config, seed, run, runs, lesson });
  }, [config, seed, run, runs, lesson]);

  // A finished run goes into the visit's table once, and may set a new best.
  useEffect(() => {
    if (!run.finished || memory.recorded === run) return;
    memory.recorded = run;
    const outcome = summarize(run);
    memory.counter += 1;
    const number = memory.counter;
    setPlaying(false);
    setRuns((list) => [{ number, config: run.config, seed: run.seed, outcome }, ...list].slice(0, 8));
    const beaten = outcome.score > (best ? best.score : 0);
    setFresh(beaten);
    if (beaten) {
      setBest({
        score: outcome.score,
        landed: outcome.landed,
        regressions: outcome.regressions,
        wasted: outcome.wasted,
        setup: setupName(run.config),
      });
    }
    // A run played with the settings of the lesson's current step answers that
    // step, and the lesson brings its own card into view (below).
    const taught = note(lesson, run);
    if (taught !== lesson) {
      setLesson(taught);
      return;
    }
    // Bring the result into view if it opened below the fold.
    requestAnimationFrame(() => {
      if (outcomeCard.current) {
        outcomeCard.current.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
      }
    });
  }, [run, best, setBest, reduced, lesson]);

  // Shows the visitor the one thing the lesson points at: scrolls it into view
  // if it is not there already, clear of the bar above and the dock below, and
  // hands it the keyboard when the keyboard was following the lesson (`take`
  // hands it over whatever it was doing).
  const followed = useRef(null);
  const point = useCallback(
    (take = false) => {
      const root = sim.current;
      if (!root) return;
      const done = view.phase === 'done';
      const mark = done ? lessonEnd.current : root.querySelector('[data-coach]');
      const card = lessonCard.current;
      const page = root.closest('.room-scroll');
      // While a run plays there is nothing to press. The page shows the part
      // of the game the step says to watch; asked for, the card that says so.
      if (!mark) {
        const seen = take ? card : look ? root.querySelector(LOOK[look]) : null;
        if (seen && page) {
          const box = seen.getBoundingClientRect();
          // What is watched starts empty and fills as the run plays: room is
          // left for it to grow into, so nothing arrives off screen. The log
          // grows to a set height; a column of the board by a few rows.
          const list = seen.querySelector('.fx-log');
          const room = take
            ? 0
            : list
              ? Math.max(0, (parseFloat(getComputedStyle(list).maxHeight) || 0) - list.clientHeight)
              : seen.matches('.fx-column')
                ? 6 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
                : 0;
          bring(page, box.top, box.bottom + room, { smooth: !reduced, end: false });
        }
        return;
      }
      const inCard = Boolean(card && card.contains(mark));
      const held = document.activeElement;
      const free = !held || held === document.body || held.classList.contains('room-scroll');
      const following =
        take ||
        free ||
        Boolean(card && card.contains(held)) ||
        Boolean(invite.current && invite.current === held) ||
        Boolean(followed.current && followed.current.contains(held));
      followed.current = mark;
      // Someone working a setting of their own keeps the page where they have it.
      if (view.phase === 'astray' && !following) return;
      if (page) {
        // In the card: the card. Run: the card and the button under it, so the
        // step can be read and pressed in one look. A setting: its whole field.
        const first = inCard || mark.closest('.fx-transport') ? card || mark : mark.closest('.fx-field') || mark;
        const last = inCard ? card : mark;
        bring(page, first.getBoundingClientRect().top, last.getBoundingClientRect().bottom, {
          smooth: !reduced,
          end: !inCard,
        });
      }
      if (!following) return;
      // A two-way setting takes the keyboard on the choice it has now.
      const holder = mark.matches('.fx-segments') ? mark.querySelector('input:checked') || mark.querySelector('input') : mark;
      if (holder) holder.focus({ preventScroll: true });
    },
    [view.phase, look, reduced],
  );

  // Each time the lesson moves on, it points again. Not on arrival: a visitor
  // coming back to this tab finds the page at its top, as on any other tab.
  const pointing = `${lesson.on} ${lesson.step} ${view.phase} ${target}`;
  const pointed = useRef(pointing);
  useEffect(() => {
    if (pointed.current === pointing) return;
    pointed.current = pointing;
    if (lesson.on) point();
  }, [pointing, lesson.on, point]);

  // Keep the newest log line in view.
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [run.log.length]);

  useInterval(() => setRun((current) => tick(current)), playing && active && !run.finished ? SPEED : null);

  const restart = (nextConfig, nextSeed) => {
    setPlaying(false);
    setFresh(false);
    setRun(createRun(nextConfig, nextSeed));
  };
  const change = (patch) => {
    const next = { ...config, ...patch };
    setConfig(next);
    restart(next, seed);
    setLesson((current) => follow(current, next));
  };
  const reseed = () => {
    const next = 1 + Math.floor(Math.random() * 0xfffe);
    setSeed(next);
    restart(config, next);
  };
  const start = () => {
    let next = run.finished ? createRun(config, seed) : run;
    setFresh(false);
    if (reduced) {
      while (!next.finished) next = tick(next);
      setRun(next);
      return;
    }
    setRun(next);
    setPlaying(true);
  };
  const step = () => {
    setPlaying(false);
    setFresh(false);
    setRun((current) => tick(current.finished ? createRun(config, seed) : current));
  };

  // A visitor who has already played the run a step asks for does not have to
  // play it again: the run on the board answers the step as it stands.
  const startLesson = () => setLesson(note({ ...createLesson(), on: true }, run));
  const resumeLesson = () => setLesson((current) => note({ ...current, on: true }, run));
  // Hiding the lesson changes nothing in the game. Its card goes, and the
  // keyboard goes to the control that stood under it: the game's own Run.
  const hideLesson = () => {
    setLesson((current) => ({ ...current, on: false }));
    requestAnimationFrame(() => {
      const next = sim.current ? sim.current.querySelector('.fx-transport .fx-button') : null;
      if (next) next.focus({ preventScroll: true });
    });
  };
  // "Show me the step": the settings are unfolded first if the step is in
  // them and the visitor has folded them away since.
  const showStep = () => {
    if (inSettings(target)) setTuning(true);
    requestAnimationFrame(() => point(true));
  };
  const nextStep = () => {
    if (lesson.step === LESSON.length - 1 && lesson.records[lesson.step]) setTaken(true);
    setLesson((current) => advance(current));
  };

  const started = run.cycle > 0;
  const paused = playing ? (active ? '' : 'Paused while you are out. ') : started ? 'Paused. ' : '';
  const phase = run.finished
    ? { tone: 'idle', label: 'Finished' }
    : run.halt > 0
      ? { tone: 'critical', label: `${paused}Loop stopped: waiting on a question` }
      : run.cooldown > 0
        ? { tone: 'warning', label: `${paused}Cooling down: out of quota` }
        : paused
          ? { tone: 'idle', label: paused.trim().replace(/\.$/, '') }
          : started
            ? { tone: 'good', label: 'Running' }
            : { tone: 'idle', label: 'Ready' };

  // What a setting says while the lesson points at it.
  const coach = teaching && view.step ? { id: lessonIds.todo, note: `Guided run, step ${view.index + 1}: ${view.instruction}` } : null;

  const tableRows = run.history.map((row) =>
    run.finished ? [row[0], row[1], row[2]] : [row[0], row[1]],
  );

  return (
    <div className="fx-sim" ref={sim}>
      <header className="fx-sim-head">
        <div className="fx-sim-title">
          {/* Where the keyboard lands when a button on another tab opens this one (Factory.jsx). */}
          <h2 tabIndex={-1} data-arrive="">
            Run one
          </h2>
          <span className="figure-flag">Mini-game</span>
          <span className="figure-flag">Simulation</span>
        </div>
        <p className="fx-doc-lede">
          A small factory, a backlog of {TASK_COUNT} tasks, at most {CYCLES} cycles. This is a game, not a
          measurement: the backlog and the odds are the game&rsquo;s, the rules are the real ones. Start with Vibes,
          then change one thing at a time.
        </p>
        <LessonInvite
          lesson={lesson}
          taken={taken}
          buttonRef={invite}
          onStart={startLesson}
          onResume={resumeLesson}
          onShow={showStep}
        />
      </header>

      <div className="fx-sim-grid">
        <aside className="fx-card fx-config-panel" aria-label="Run configuration">
          <header className="fx-card-head">
            <h3>Config</h3>
            <span className="fx-count">seed 0x{run.seed.toString(16).padStart(4, '0')}</span>
          </header>

          <div className="fx-presets" role="group" aria-label="Presets">
            <button
              type="button"
              aria-pressed={sameConfig(config, PRESETS.vibes)}
              data-coach={target === 'vibes' ? '' : undefined}
              aria-describedby={target === 'vibes' ? lessonIds.todo : undefined}
              onClick={() => change(PRESETS.vibes)}
            >
              <strong>Vibes</strong>
              <span>Trust the agent. Add more agents.</span>
            </button>
            <button
              type="button"
              aria-pressed={sameConfig(config, PRESETS.factory)}
              data-coach={target === 'factory' ? '' : undefined}
              aria-describedby={target === 'factory' ? lessonIds.todo : undefined}
              onClick={() => change(PRESETS.factory)}
            >
              <strong>Factory</strong>
              <span>Rails in code.</span>
            </button>
          </div>

          <button
            type="button"
            className="fx-settings-toggle"
            aria-expanded={tuning}
            aria-controls={settingsId}
            onClick={() => setTuning((open) => !open)}
          >
            <strong>Settings</strong>
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
              <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{describeConfig(config)}</span>
          </button>

          <div className="fx-settings" id={settingsId} data-open={tuning ? '' : undefined}>
          <div className="fx-settings-fields">
          <Choice
            legend="Gate"
            hint="Who decides that tests pass."
            value={config.gate}
            options={[
              ['agent', 'Agent’s word'],
              ['supervisor', 'Supervisor runs it'],
            ]}
            onChange={(gate) => change({ gate })}
            coach={target === 'gate' ? coach : null}
          />
          <Choice
            legend="Context"
            hint="What each cycle starts with."
            value={config.context}
            options={[
              ['long', 'One long context'],
              ['fresh', 'Fresh every cycle'],
            ]}
            onChange={(context) => change({ context })}
            coach={target === 'context' ? coach : null}
          />
          <Range
            legend="Lanes"
            hint="Agents working at once."
            value={config.lanes}
            range={LANE_RANGE}
            onChange={(lanes) => change({ lanes })}
          />
          <Choice
            legend="Model routing"
            hint="Which model takes each task."
            value={config.routing}
            options={[
              ['biggest', 'Always the biggest'],
              ['cheapest', 'Cheapest capable'],
            ]}
            onChange={(routing) => change({ routing })}
          />
          <Range
            legend="Retry cap"
            hint="Failed attempts allowed per stage before the loop stops trying."
            value={config.retries}
            range={RETRY_RANGE}
            onChange={(retries) => change({ retries })}
          />
          <Switch
            legend="Human queue"
            hint="Somewhere to park a question for a person."
            checked={config.queue}
            onChange={(queue) => change({ queue })}
          />
          </div>

          <div className="fx-seed">
            <button type="button" className="fx-button" onClick={reseed}>
              New seed
            </button>
            <p className="fx-field-hint">
              Changing a setting resets the run. The same settings and seed always replay the same way.
            </p>
          </div>
          </div>
        </aside>

        <div className="fx-sim-main">
          {lesson.on && (
            <LessonCard
              view={view}
              lesson={lesson}
              ids={lessonIds}
              live={playing && active && view.phase === 'running'}
              cardRef={lessonCard}
              endRef={lessonEnd}
              onNext={nextStep}
              onReset={() => change(view.base)}
              onHide={hideLesson}
              onOpen={open}
            />
          )}

          <section className="fx-card fx-live" aria-label="Run controls and status">
            <div className="fx-transport">
              {playing ? (
                <button type="button" className="fx-button" data-primary="" onClick={() => setPlaying(false)}>
                  <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
                    <path d="M2.5 1.5h2.6v9H2.5zM6.9 1.5h2.6v9H6.9z" fill="currentColor" />
                  </svg>
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  className="fx-button"
                  data-primary=""
                  data-coach={target === 'run' ? '' : undefined}
                  aria-describedby={target === 'run' ? lessonIds.todo : undefined}
                  onClick={start}
                >
                  <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
                    <path d="M2.5 1.5v9l8-4.5z" fill="currentColor" />
                  </svg>
                  {run.finished ? 'Run again' : started ? 'Resume' : 'Run'}
                </button>
              )}
              <button type="button" className="fx-button" onClick={step} disabled={playing}>
                Step
              </button>
              <button type="button" className="fx-button" onClick={() => restart(config, seed)} disabled={!started}>
                Reset
              </button>
              <p className="fx-transport-state">
                <Status tone={phase.tone}>{phase.label}</Status>
                <span className="figure-flag">Simulated</span>
              </p>
            </div>
            <div className="fx-live-row">
              <div className="fx-live-meter">
                <span>Cycle</span>
                <Meter value={run.cycle} max={CYCLES} label="Cycle" format={(value, max) => `${value} / ${max}`} />
              </div>
              <div className="fx-live-meter">
                <span>Provider quota</span>
                <Meter
                  value={Math.round(run.quota)}
                  max={QUOTA_MAX}
                  label="Provider quota remaining"
                  format={(value, max) => `${value} / ${max}`}
                />
              </div>
            </div>
            <ul className="fx-lanes" aria-label="Lanes">
              {run.lanes.map((lane) => {
                const task = lane.task ? run.tasks.find((entry) => entry.id === lane.task) : null;
                return (
                  <li key={lane.id} data-busy={task ? '' : undefined}>
                    <span className="fx-lane-id">Lane {lane.id}</span>
                    {task ? (
                      <span className="fx-lane-task">
                        <b>{task.id}</b> <span>{SPEC.get(task.id).title}</span>
                      </span>
                    ) : (
                      <span className="fx-lane-task">idle</span>
                    )}
                    {config.context === 'long' && started && (
                      <span className="fx-lane-fill" data-tip={`${lane.fill} attempts held in this lane’s context`}>
                        ctx {lane.fill}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <p className="sr-only" role="status">
            {result
              ? `Run finished. Score ${result.score} of ${PERFECT_SCORE}. ${result.landed} of ${TASK_COUNT} tasks pass the real gate, ${result.regressions} regressions shipped, ${result.wasted} agent cycles wasted.`
              : ''}
          </p>

          {result && (
            <section className="fx-card fx-result" ref={outcomeCard} aria-labelledby="fx-result-title">
              <header className="fx-card-head">
                <h3 id="fx-result-title">Result</h3>
                <span className="figure-flag">Simulated</span>
              </header>
              <div className="fx-score">
                <strong>{NUMBER.format(result.score)}</strong>
                <span>of {NUMBER.format(PERFECT_SCORE)}</span>
                {fresh && <em>New best</em>}
              </div>
              <StatRow>
                <StatTile label="Work landed" value={result.landed} unit={`of ${TASK_COUNT}`} note="Tasks that pass the real gate" />
                <StatTile label="Regressions shipped" value={result.regressions} note="Marked complete, but failing" />
                <StatTile label="Cycles wasted" value={result.wasted} note="Agent cycles that produced nothing" />
              </StatRow>
              <ul className="fx-verdict">
                {verdict(run, result).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="fx-field-hint">
                Score: 100 for each task that passes the real gate, minus 150 for each regression shipped, minus 3 for
                each wasted agent cycle.
              </p>
              <div className="fx-result-actions">
                {/* While the lesson is leading, its own next step is the one to take. */}
                {!sameConfig(config, PRESETS.factory) && (
                  <button
                    type="button"
                    className="fx-button"
                    data-primary={teaching ? undefined : ''}
                    onClick={() => change(PRESETS.factory)}
                  >
                    Load the Factory preset
                  </button>
                )}
                <button type="button" className="fx-button" onClick={() => open('method')}>
                  Read the method behind it <Arrow />
                </button>
              </div>
            </section>
          )}

          <section className="fx-card" aria-labelledby="fx-board-title">
            <header className="fx-card-head">
              <h3 id="fx-board-title">Board</h3>
              <span className="figure-flag">Simulated</span>
              <div className="figure-switch fx-card-more" role="group" aria-label="Show the backlog as">
                <button type="button" aria-pressed={boardView === 'board'} onClick={() => setBoardView('board')}>
                  Board
                </button>
                <button type="button" aria-pressed={boardView === 'list'} onClick={() => setBoardView('list')}>
                  List
                </button>
              </div>
            </header>
            {boardView === 'board' ? <Board run={run} /> : <BoardList run={run} />}
          </section>

          <section className="fx-card">
            <Figure level={3}
              simulated
              title="Tasks complete, by cycle"
              lede={
                run.finished
                  ? 'What the board claimed, against what the real gate passes on the finished tree.'
                  : 'What the board says is done. The real gate has its say when the run ends.'
              }
              table={{
                columns: run.finished
                  ? [
                      { label: 'Cycle' },
                      { label: 'Marked complete', align: 'end' },
                      { label: 'Passes the real gate', align: 'end' },
                    ]
                  : [{ label: 'Cycle' }, { label: 'Marked complete', align: 'end' }],
                rows: tableRows,
              }}
            >
              <RunChart run={run} />
            </Figure>
          </section>

          <section className="fx-card fx-logcard" aria-labelledby="fx-log-title">
            <header className="fx-card-head">
              <h3 id="fx-log-title">Run log</h3>
              <span className="figure-flag">Simulated</span>
              <span className="fx-count">{run.log.length} events</span>
            </header>
            <ol className="fx-log" ref={log} tabIndex={0} aria-label="Run log">
              {run.log.length === 0 && <li className="fx-log-empty">Nothing yet. Press Run.</li>}
              {run.log.map((entry, index) => {
                const look = logLook(entry, run);
                return (
                  <li key={index}>
                    <span className="fx-log-cycle">c{String(entry.cycle).padStart(2, '0')}</span>
                    <Status tone={look.tone}>{look.word}</Status>
                    <span className="fx-log-text">
                      {entry.text}
                      {entry.stage && entry.kind === 'collide' ? ` (${STAGE_NAME[entry.stage]})` : ''}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="fx-card" aria-labelledby="fx-history-title">
            <header className="fx-card-head">
              <h3 id="fx-history-title">Your runs</h3>
              <span className="figure-flag">Simulated</span>
              <span className="fx-count">this visit</span>
            </header>
            {runs.length === 0 ? (
              <p className="fx-card-lede">Finished runs are listed here so you can compare setups.</p>
            ) : (
              <DataTable
                columns={[
                  'Run',
                  'Setup',
                  { label: 'Score', align: 'end' },
                  { label: 'Landed', align: 'end' },
                  { label: 'Regressions', align: 'end' },
                  { label: 'Wasted', align: 'end' },
                ]}
                rows={runs.map((entry) => [
                  `run-${String(entry.number).padStart(2, '0')}`,
                  setupName(entry.config),
                  NUMBER.format(entry.outcome.score),
                  `${entry.outcome.landed}/${TASK_COUNT}`,
                  entry.outcome.regressions,
                  entry.outcome.wasted,
                ])}
              />
            )}
            {best && (
              <p className="fx-best">
                <strong>Best on this device: {NUMBER.format(best.score)}</strong>
                <span>{best.setup}</span>
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
