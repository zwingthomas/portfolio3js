import { useRef, useState } from 'react';
import { Figure, Status } from '../../shared/charts.jsx';
import { RUN_INTERVALS, RUN_KINDS } from './data.js';
import { ChevronIcon } from './icons.jsx';

// The run of 26 June 2026, to scale: one bar per stretch of the afternoon.
// Colour here is state (worked, stalled, limit, stopped), so it uses the status
// colours, and every state is also named in the legend, the readout under the
// chart and the table.

const DAY_START = 14 * 60 + 45;
const DAY_END = 21 * 60;
const SPAN = DAY_END - DAY_START;
const HOURS = [15, 16, 17, 18, 19, 20, 21];

const minutes = (clock) => {
  const [h, m, s] = clock.split(':').map(Number);
  return h * 60 + m + s / 60;
};
const at = (clock) => ((minutes(clock) - DAY_START) / SPAN) * 100;
const short = (clock) => clock.slice(0, 5);

function duration(interval) {
  const total = Math.round((minutes(interval.end) - minutes(interval.start)) * 60);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m >= 60) return `${Math.floor(m / 60)} h ${m % 60} min`;
  return s ? `${m} min ${s} s` : `${m} min`;
}

function name(interval) {
  if (interval.kind === 'stopped') return 'Between launches';
  const which = interval.kind === 'limit' ? 'iterations' : 'iteration';
  return `${interval.launch === 2 ? 'Relaunch' : 'Launch 1'}, ${which} ${interval.n}`;
}

const describe = (interval) =>
  `${name(interval)}. ${RUN_KINDS[interval.kind].label}. ${short(interval.start)} to ${short(interval.end)}, ${duration(interval)}. ${interval.landed}`;

const NOTES = [
  { id: 'stall', text: 'stalled', left: (at('15:30:53') + at('15:40:31')) / 2 },
  { id: 'limit', text: '101 no-ops', left: (at('17:45:20') + at('18:08:43')) / 2 },
  { id: 'relaunch', text: 'relaunch', left: at('19:28:24'), edge: 'start' },
  { id: 'done', text: 'DONE', right: 100 - at('20:57:25'), edge: 'end' },
];

const TABLE = {
  columns: ['Launch', 'Iteration', 'From', 'To', 'State', 'What landed', { label: 'Turns', align: 'end' }],
  rows: RUN_INTERVALS.map((interval) => [
    interval.kind === 'stopped' ? '—' : interval.launch,
    interval.n,
    short(interval.start),
    short(interval.end),
    RUN_KINDS[interval.kind].label,
    interval.landed,
    interval.turns ?? '—',
  ]),
};

// The stretch worth reading first: the wall of no-op iterations.
const FIRST = RUN_INTERVALS.findIndex((interval) => interval.kind === 'limit');

export default function RunTimeline() {
  const [selected, setSelected] = useState(FIRST);
  const lane = useRef(null);
  const interval = RUN_INTERVALS[selected];

  const step = (by, focus) => {
    const next = (selected + by + RUN_INTERVALS.length) % RUN_INTERVALS.length;
    setSelected(next);
    if (focus && lane.current) {
      const bar = lane.current.querySelector(`[data-index="${next}"]`);
      if (bar) bar.focus();
    }
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      step(1, true);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      step(-1, true);
    }
  };

  return (
    <Figure
      className="mr-figure"
      title="Six hours on 26 June 2026"
      lede="Every stretch of the run, to scale. Times are Central."
      note="Read from the watchdog’s run log. The last iteration has no turn count: I stopped the loop before it wrote its ledger row."
      table={TABLE}
    >
      <ul className="mr-time-legend">
        {Object.entries(RUN_KINDS).map(([kind, entry]) => (
          <li key={kind}>
            <Status tone={entry.tone}>{entry.label}</Status>
          </li>
        ))}
      </ul>

      <div className="mr-time">
        <div className="mr-time-notes" aria-hidden="true">
          {NOTES.map((note) => (
            <span
              key={note.id}
              className="mr-time-note"
              data-note={note.id}
              data-edge={note.edge}
              style={note.right === undefined ? { left: `${note.left}%` } : { right: `${note.right}%` }}
            >
              {note.text}
            </span>
          ))}
        </div>
        <div
          className="mr-time-lane"
          ref={lane}
          role="group"
          aria-label="Timeline of the run, 14:49 to 20:57. Arrow keys move between stretches."
          onKeyDown={onKeyDown}
        >
          {HOURS.map((hour) => (
            <span key={hour} className="mr-time-grid" style={{ left: `${at(`${hour}:00:00`)}%` }} aria-hidden="true" />
          ))}
          {RUN_INTERVALS.map((entry, index) => {
            const left = at(entry.start);
            const width = at(entry.end) - left;
            return (
              <button
                key={entry.start}
                type="button"
                className="mr-time-bar"
                data-kind={entry.kind}
                data-index={index}
                aria-pressed={index === selected}
                aria-label={describe(entry)}
                tabIndex={index === selected ? 0 : -1}
                style={{ left: `calc(${left}% + 1px)`, width: `calc(${width}% - 2px)` }}
                onPointerEnter={() => setSelected(index)}
                onFocus={() => setSelected(index)}
                onClick={() => setSelected(index)}
              >
                {entry.kind === 'worked' && <i aria-hidden="true">{entry.n}</i>}
                {entry.kind === 'stopped' && <i aria-hidden="true">stopped by hand</i>}
              </button>
            );
          })}
        </div>
        <div className="mr-time-axis" aria-hidden="true">
          {HOURS.map((hour) => (
            <span key={hour} style={{ left: `${at(`${hour}:00:00`)}%` }}>
              {hour}:00
            </span>
          ))}
        </div>
      </div>

      <div className="mr-time-readout">
        <div className="mr-time-stepper">
          <button type="button" onClick={() => step(-1, false)} aria-label="Previous stretch">
            <ChevronIcon className="mr-flip" />
          </button>
          <button type="button" onClick={() => step(1, false)} aria-label="Next stretch">
            <ChevronIcon />
          </button>
        </div>
        <div className="mr-time-detail" aria-live="polite">
          <p className="mr-time-detail-head">
            <Status tone={RUN_KINDS[interval.kind].tone}>{name(interval)}</Status>
            <span>
              {short(interval.start)} to {short(interval.end)} · {duration(interval)}
              {interval.turns !== null && interval.kind !== 'stalled' && ` · ${interval.turns} turns`}
            </span>
          </p>
          <p className="mr-time-detail-body">
            <b>{RUN_KINDS[interval.kind].label}.</b> {interval.landed}
          </p>
        </div>
      </div>
    </Figure>
  );
}
