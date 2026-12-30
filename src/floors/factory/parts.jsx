import { useEffect, useState } from 'react';
import { Status } from '../../shared/charts.jsx';
import { FLOORS } from '../../building/floors.js';
import { GALLERY } from '../../content/gallery.js';
import { KINDS, MONTHS, NEXT, SCOPES, SYSTEMS } from './data.js';

const NUMBER = new Intl.NumberFormat('en-US');

const KIND_GLYPH = {
  harness: <circle cx="6" cy="6" r="3.6" />,
  orchestrator: <path d="M6 1.6 10.4 6 6 10.4 1.6 6Z" />,
  factory: <rect x="2" y="2" width="8" height="8" rx="1.2" />,
  team: <path d="M6 2 10.4 9.8H1.6Z" />,
};

// The kind of system. A shape as well as a word, so it never rests on colour.
export function KindTag({ kind }) {
  return (
    <span className="fx-kind" data-kind={kind}>
      <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
        {KIND_GLYPH[kind]}
      </svg>
      {KINDS[kind]}
    </span>
  );
}

// One headline number. It wears its project's own icon where the curated
// gallery has one; the name beside the icon says what it is.
function SummaryItem({ item, onOpen }) {
  const icon = item.project && GALLERY[item.project] ? GALLERY[item.project].icon : null;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item.system)}
        aria-label={`${item.metric}, ${item.source}: ${item.value}${item.unit || ''}, ${item.note}. Open it in the registry.`}
      >
        <span className="fx-summary-metric">{item.metric}</span>
        <span className="fx-summary-source">
          {icon && <img src={icon.src} alt="" width="16" height="16" loading="lazy" decoding="async" />}
          {item.source}
          <Arrow />
        </span>
        <span className="fx-summary-value">
          {item.value}
          {item.unit && <small>{item.unit}</small>}
        </span>
        <span className="fx-summary-note">{item.note}</span>
      </button>
    </li>
  );
}

// The floor's headline numbers, as a tracker's summary row. Each one was
// measured on a system in the registry, so each one opens that system.
export function Summary({ items, onOpen }) {
  return (
    <ul className="fx-summary">
      {items.map((item) => (
        <SummaryItem key={`${item.metric} ${item.system}`} item={item} onOpen={onOpen} />
      ))}
    </ul>
  );
}

// Every system can say what goes into it and what comes out, so the table
// asks that of all of them. The supervisor, the state and the gate are in each
// system's own config.
const COLUMNS = [
  { id: 'name', label: 'System', sortable: true },
  { id: 'kind', label: 'Kind', sortable: true, hide: 'xs' },
  { id: 'started', label: 'Started', sortable: true },
  { id: 'takes', label: 'Takes in', hide: 'md' },
  { id: 'gives', label: 'Puts out', hide: 'md' },
  { id: 'scale', label: 'Scale', align: 'end', hide: 'sm' },
  { id: 'status', label: 'Status', hide: 'xs' },
];

// A value this page does not publish. It is said, not left as a hole.
export function Unstated() {
  return (
    <span className="fx-unstated">
      <span aria-hidden="true">–</span>
      <span className="sr-only">Not stated here</span>
    </span>
  );
}

function SortGlyph({ direction }) {
  return (
    <svg className="fx-sort" viewBox="0 0 8 12" width="8" height="12" aria-hidden="true" data-direction={direction}>
      <path className="fx-sort-up" d="M4 1 7 5H1Z" />
      <path className="fx-sort-down" d="M4 11 1 7H7Z" />
    </svg>
  );
}

// The runs table. On the overview it is a plain list that opens the registry;
// in the registry it sorts, and one row is selected.
export function RunsTable({ rows, selected, onOpen, sort, onSort, label }) {
  return (
    <div className="fx-table-wrap">
      <table className="fx-table" aria-label={label}>
        <thead>
          <tr>
            {COLUMNS.map((column) => {
              const active = sort && sort.by === column.id;
              const direction = active ? sort.direction : undefined;
              return (
                <th
                  key={column.id}
                  scope="col"
                  data-hide={column.hide}
                  data-align={column.align}
                  aria-sort={
                    onSort && column.sortable
                      ? active
                        ? direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                      : undefined
                  }
                >
                  {onSort && column.sortable ? (
                    <button type="button" className="fx-th" onClick={() => onSort(column.id)}>
                      {column.label}
                      <SortGlyph direction={direction} />
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              data-selected={selected === row.id || undefined}
              onClick={(event) => {
                if (!event.target.closest('button')) onOpen(row.id);
              }}
            >
              <th scope="row">
                <button
                  type="button"
                  className="fx-rowlink"
                  onClick={() => onOpen(row.id)}
                  aria-current={selected === row.id ? 'true' : undefined}
                >
                  {row.name}
                </button>
                <span className="fx-row-sub">
                  <KindTag kind={row.kind} />
                  <Status tone={row.status.tone}>{row.status.label}</Status>
                </span>
              </th>
              <td data-hide="xs">
                <KindTag kind={row.kind} />
              </td>
              <td className="fx-num">{row.startedLabel || <Unstated />}</td>
              <td data-hide="md">{row.takes}</td>
              <td data-hide="md">
                <span className="fx-gives">
                  <Arrow />
                  {row.gives}
                </span>
              </td>
              <td className="fx-num" data-hide="sm" data-align="end">
                {row.scale || <Unstated />}
              </td>
              <td data-hide="xs">
                <Status tone={row.status.tone}>{row.status.label}</Status>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// When each system started, June to December 2026. One dot per system on one
// shared time axis, each row labelled directly.
export function Timeline({ onOpen }) {
  const rows = SYSTEMS.filter((system) => system.at !== null);
  return (
    <div className="fx-timeline" role="list" aria-label="When each system started, June to December 2026">
      <div className="fx-timeline-axis" aria-hidden="true">
        <span />
        <div className="fx-timeline-months">
          {MONTHS.map((month) => (
            <span key={month}>{month}</span>
          ))}
        </div>
      </div>
      {rows.map((system) => (
        <div className="fx-timeline-row" role="listitem" key={system.id}>
          <div className="fx-timeline-label">
            <button type="button" className="fx-textlink" onClick={() => onOpen(system.id)}>
              {system.name}
            </button>
            <span>{system.change}</span>
          </div>
          <div className="fx-timeline-track" data-tip={`${system.name}: started ${system.startedLabel}`}>
            <span className="fx-timeline-dot" style={{ left: `${system.at * 100}%` }} />
            <span
              className="fx-timeline-date"
              data-side={system.at > 0.6 ? 'left' : 'right'}
              style={{ left: `${system.at * 100}%` }}
            >
              {system.startedLabel}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

// Growth from a starting count to the latest one: the bar is the latest
// count, the tick marks where it started. One hue, one scale per figure.
export function MarkBars({ rows, label }) {
  const top = Math.max(...rows.map((row) => row.end));
  return (
    <div className="fx-marks" role="img" aria-label={label}>
      <ul>
        {rows.map((row) => (
          <li
            key={row.label}
            data-tip={`${row.label}: ${NUMBER.format(row.start)} at the start, ${NUMBER.format(row.end)} at the latest count`}
          >
            <span className="fx-marks-label">{row.label}</span>
            <span className="fx-marks-track" aria-hidden="true">
              <span className="fx-marks-bar" style={{ width: `${(row.end / top) * 100}%` }} />
              <span className="fx-marks-tick" style={{ left: `${(row.start / top) * 100}%` }} />
            </span>
            <span className="fx-marks-value">
              {NUMBER.format(row.start)} <Arrow /> <b>{NUMBER.format(row.end)}</b>
            </span>
          </li>
        ))}
      </ul>
      <p className="fx-marks-key" aria-hidden="true">
        <span>
          <i className="fx-marks-key-tick" /> at the start
        </span>
        <span>
          <i className="fx-marks-key-bar" /> latest count
        </span>
      </p>
    </div>
  );
}

function ScopeBlock({ scope, open, onOpen, children }) {
  const shown = open === scope.id;
  const detail = `fx-scope-${scope.id}`;
  return (
    <div className="fx-scope" data-scope={scope.id} data-open={shown ? '' : undefined}>
      <p className="fx-scope-term">
        <button type="button" aria-expanded={shown} aria-controls={detail} onClick={() => onOpen(scope.id)}>
          {scope.term}
          <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </p>
      <p className="fx-scope-reach">{scope.scope}</p>
      <div className="fx-scope-detail" id={detail} hidden={!shown}>
        <p className="fx-scope-definition">{scope.definition}</p>
        <ul className="fx-scope-parts">
          {scope.parts.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>
      </div>
      {children}
    </div>
  );
}

// Three words, three scopes, drawn as sets: each outline carries its name,
// and each one sits inside the one that contains it. One is open at a time,
// so the picture stays a picture and the definitions are one press away.
export function Scopes() {
  const [harness, orchestrator, factory] = SCOPES;
  const [open, setOpen] = useState(factory.id);
  return (
    <div className="fx-scopes">
      <ScopeBlock scope={factory} open={open} onOpen={setOpen}>
        <ScopeBlock scope={orchestrator} open={open} onOpen={setOpen}>
          <ScopeBlock scope={harness} open={open} onOpen={setOpen} />
        </ScopeBlock>
      </ScopeBlock>
    </div>
  );
}

// Each stop is looked up in the building's directory, so its key and name are
// whatever the elevator says they are today.
export function NextLinks({ onRide }) {
  const stops = NEXT.map((item) => ({ ...item, floor: FLOORS.find((floor) => floor.slug === item.slug) })).filter(
    (item) => item.floor,
  );
  return (
    <ul className="fx-next">
      {stops.map((item) => (
        <li key={item.slug}>
          <button type="button" onClick={() => onRide(item.slug)}>
            <span className="fx-next-key">
              <span className="sr-only">Floor </span>
              {item.floor.key}
            </span>
            <strong>{item.floor.name}</strong>
            <span className="fx-next-line">{item.line}</span>
            <Arrow />
          </button>
        </li>
      ))}
    </ul>
  );
}

// The way into the demo, on the floor's primary action: a run sets off along
// a line of three gates, stops at each until the gate has passed it, and goes
// in at the arrow. It plays once when the visitor walks in and again whenever
// the pointer or the keyboard comes to it. Between times, and for anyone who
// has asked for less motion, it is the finished figure, standing still: three
// gates passed and the way in. The stylesheet draws that as the resting state
// and animates towards it.
export function RunCue({ active, onOpen }) {
  // Each turn is a fresh copy of the figure, which is what starts it again.
  const [turn, setTurn] = useState(0);
  const play = () => setTurn((count) => count + 1);
  useEffect(() => {
    if (active) setTurn((count) => count + 1);
  }, [active]);
  return (
    <button type="button" className="fx-button fx-cue" data-primary="" onClick={onOpen} onPointerEnter={play} onFocus={play}>
      <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
        <path d="M2.5 1.5v9l8-4.5z" fill="currentColor" />
      </svg>
      Run one
      <svg
        key={turn}
        className="fx-cue-figure"
        data-play={turn > 0 ? '' : undefined}
        viewBox="0 0 76 16"
        width="76"
        height="16"
        aria-hidden="true"
      >
        <path className="fx-cue-line" d="M4 8h60" />
        <path className="fx-cue-trail" d="M4 8h60" />
        {[18, 36, 54].map((x, gate) => (
          <circle key={x} className="fx-cue-gate" cx={x} cy="8" r="3.4" style={{ '--gate': gate }} />
        ))}
        <circle className="fx-cue-run" cx="4" cy="8" r="2.6" />
        <path className="fx-cue-arrow" d="M66.5 3.8 71 8l-4.5 4.2" />
      </svg>
    </button>
  );
}

export function Arrow() {
  return (
    <svg className="fx-arrow" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
