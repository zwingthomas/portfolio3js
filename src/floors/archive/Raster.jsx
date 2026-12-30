import { useMemo, useRef, useState } from 'react';
import { Figure } from '../../shared/charts.jsx';
import { useWidth } from '../../shared/hooks.js';
import { MONTH_NAMES, PROJECTS, TOTALS, dateOf, dayOf, dayOfYear, formatDay } from './projects.js';
import { FLOORS } from '../../building/floors.js';
import { RANGES } from './notebook.js';

const END = dayOfYear(2026);
const RECORD = FLOORS.find((floor) => floor.slug === 'record');

// The longest stretch with no commit at all, for the note on the chart.
const QUIET = { from: dayOf('2018-05-02'), to: dayOf('2023-11-21') };

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

function describe(project) {
  if (!project.days.length) {
    return `${project.name}: repository created ${formatDay(project.start)}. It is private, so its commit days are not shown.`;
  }
  return `${project.name}: ${plural(project.commits, 'commit', 'commits')} of mine on ${plural(project.days.length, 'day', 'days')}, ${formatDay(project.first)} to ${formatDay(project.last)}. Repository created ${formatDay(project.start)}.`;
}

function axisTicks(range) {
  if (range.id === 'all') {
    const out = [];
    for (let year = 2018; year <= 2025; year += 1) out.push({ day: dayOfYear(year), label: String(year), strong: true });
    return out;
  }
  const out = [];
  let date = dateOf(range.start);
  while (dayOf(date.toISOString().slice(0, 10)) < END) {
    const month = date.getUTCMonth();
    // January carries the year instead of its own name.
    out.push({
      day: dayOf(date.toISOString().slice(0, 10)),
      label: month === 0 ? String(date.getUTCFullYear()) : MONTH_NAMES[month],
      strong: month === 0,
      quarter: month % 3 === 0,
    });
    date = new Date(Date.UTC(date.getUTCFullYear(), month + 1, 1));
  }
  return out;
}

// Every day with a commit, one row a project. A tick's height says how many.
export default function Raster({ range: rangeId, onRange }) {
  const frame = useRef(null);
  const width = useWidth(frame, 960);
  const [hover, setHover] = useState(null);
  const range = RANGES.find((entry) => entry.id === rangeId) || RANGES[0];
  const compact = width < 640;

  const gutter = compact ? 8 : 204;
  const right = 14;
  const top = 26;
  const row = compact ? 44 : 25;
  const plot = Math.max(80, width - gutter - right);
  const height = top + PROJECTS.length * row + 10;
  const span = END - range.start;
  const x = (day) => gutter + ((day - range.start) / span) * plot;
  const dayWidth = plot / span;
  const ticks = useMemo(() => axisTicks(range), [range]);
  const tall = (count) => 5 + 13 * Math.sqrt(count / TOTALS.busiest.count);
  const lineOf = (index) => top + index * row + (compact ? 31 : row / 2);
  const shown = hover ? PROJECTS.find((project) => project.id === hover) : null;

  return (
    <Figure
      className="ar-figure"
      level={3}
      title="Every day I committed, by project"
      lede="One row a project. A tick is a day with at least one commit of mine; the taller the tick, the more commits. The ring is the day the repository was created."
      note={`Commit days in UTC, as GitHub lists them on 28 December 2026. ${TOTALS.commits} commits on ${TOTALS.days} days. Commits by other people in three shared repositories are not counted.`}
      table={{
        caption: 'Commits of mine in each project',
        columns: [
          { label: 'No.', align: 'end' },
          'Project',
          'Created',
          'First commit',
          'Last commit',
          { label: 'Days', align: 'end' },
          { label: 'Commits', align: 'end' },
        ],
        rows: PROJECTS.map((project) => [
          project.number,
          project.name,
          formatDay(project.start),
          project.first === null ? 'private' : formatDay(project.first),
          project.last === null ? 'private' : formatDay(project.last),
          project.days.length || '',
          project.commits || '',
        ]),
      }}
    >
      <div className="ar-input" role="group" aria-label="Range of dates shown">
        <span className="ar-input-name">viewof range</span>
        {RANGES.map((entry) => (
          <button key={entry.id} type="button" aria-pressed={entry.id === range.id} onClick={() => onRange(entry.id)}>
            {entry.label}
          </button>
        ))}
      </div>
      <div className="ar-raster" ref={frame}>
        <svg width={width} height={height} role="list" aria-label="Days with a commit, one row for each project">
          {ticks.map((tick) => (
            <g key={tick.day}>
              <line className="ar-raster-grid" data-strong={tick.strong || undefined} x1={x(tick.day)} x2={x(tick.day)} y1={top - 6} y2={height - 6} />
              {/* On a narrow chart there is only room to name each quarter. */}
              {(!compact || range.id === 'all' || tick.quarter) && (
                <text className="ar-raster-tick" data-strong={(range.id !== 'all' && tick.strong) || undefined} x={x(tick.day) + 4} y={12}>
                  {tick.label}
                </text>
              )}
            </g>
          ))}
          {range.id === 'all' && !compact && (
            <g className="ar-raster-note" aria-hidden="true">
              <line x1={x(QUIET.from)} x2={x(QUIET.to)} y1={lineOf(6)} y2={lineOf(6)} />
              <line x1={x(QUIET.from)} x2={x(QUIET.from)} y1={lineOf(6) - 5} y2={lineOf(6) + 5} />
              <line x1={x(QUIET.to)} x2={x(QUIET.to)} y1={lineOf(6) - 5} y2={lineOf(6) + 5} />
              <text x={(x(QUIET.from) + x(QUIET.to)) / 2} y={lineOf(6) - 10} textAnchor="middle">
                five and a half years with nothing public
              </text>
              <text x={(x(QUIET.from) + x(QUIET.to)) / 2} y={lineOf(6) + 20} textAnchor="middle" data-quiet>
                working for employers: that record is on floor {RECORD.key}
              </text>
            </g>
          )}
          {PROJECTS.map((project, index) => {
            const y = lineOf(index);
            const from = Math.max(range.start, project.start);
            const until = project.pushed ? Math.min(END, dayOf(project.pushed)) : END;
            const visible = until >= range.start;
            return (
              <g
                key={project.id}
                className="ar-raster-row"
                role="listitem"
                tabIndex={0}
                aria-label={describe(project)}
                data-on={hover === project.id || undefined}
                onPointerEnter={() => setHover(project.id)}
                onPointerLeave={(event) => {
                  // A finger lifts as soon as it taps: keep what it chose on show.
                  if (event.pointerType === 'mouse') setHover(null);
                }}
                onFocus={() => setHover(project.id)}
                onBlur={() => setHover(null)}
              >
                <rect className="ar-raster-hit" x={0} y={top + index * row} width={width} height={row} />
                {compact ? (
                  <text className="ar-raster-name" x={gutter} y={y - 14}>
                    <tspan className="ar-raster-no">{project.number}</tspan>
                    <tspan dx="6">{project.name}</tspan>
                    {!project.repo && (
                      <tspan className="ar-raster-private" dx="8">
                        private: commit days not shown
                      </tspan>
                    )}
                  </text>
                ) : (
                  <text className="ar-raster-name" x={gutter - 14} y={y} dy="0.34em" textAnchor="end">
                    <tspan>{project.name}</tspan>
                    <tspan className="ar-raster-no" dx="8">
                      {String(project.number).padStart(2, '\u2007')}
                    </tspan>
                  </text>
                )}
                {visible && (
                  <line
                    className="ar-raster-life"
                    data-private={project.repo ? undefined : true}
                    x1={x(from)}
                    x2={x(until)}
                    y1={y}
                    y2={y}
                  />
                )}
                {project.days
                  .filter((entry) => entry.day >= range.start)
                  .map((entry) => {
                    const h = tall(entry.count);
                    const w = Math.max(1.5, Math.min(7, dayWidth * 0.78));
                    return <rect key={entry.day} className="ar-raster-day" x={x(entry.day) - w / 2} y={y - h / 2} width={w} height={h} rx={Math.min(1.2, w / 2)} />;
                  })}
                {project.start >= range.start && <circle className="ar-raster-ring" cx={x(project.start)} cy={y} r={4} />}
                {!project.repo && !compact && (
                  <text className="ar-raster-private" x={x(from) - 10} y={y} dy="0.34em" textAnchor="end">
                    private: commit days not shown
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="ar-readout" data-idle={shown ? undefined : true} aria-hidden="true">
        {shown ? describe(shown) : 'Point at a row, tap it, or tab to it, for its dates.'}
      </p>
    </Figure>
  );
}
