import { useMemo, useRef, useState } from 'react';
import { Legend, SERIES } from '../../shared/charts.jsx';
import { useWidth } from '../../shared/hooks.js';
import { layoutTimeline } from './timeline.js';

// Colour follows the kind of row, in a fixed order, whichever kinds are shown.
const KINDS = [
  { kind: 'role', label: 'Role', color: SERIES[0] },
  { kind: 'project', label: 'Project', color: SERIES[1] },
  { kind: 'community', label: 'Community', color: SERIES[2] },
];

const colorOf = (kind) => (KINDS.find((entry) => entry.kind === kind) ?? KINDS[0]).color;

// A Gantt-style chart: one row per role on a single time axis. Each row prints
// its organisation, title and dates beside the bar, so the hover readout only
// repeats what is already on the page.
export default function Timeline({ rows, now }) {
  const frame = useRef(null);
  const axis = useRef(null);
  const width = useWidth(frame, 900);
  const axisWidth = useWidth(axis, 560);
  const [tip, setTip] = useState(null);
  const model = useMemo(() => layoutTimeline(rows, now), [rows, now]);
  const kinds = KINDS.filter((entry) => rows.some((row) => row.kind === entry.kind));

  const show = (event, span) => {
    const box = frame.current.getBoundingClientRect();
    const bar = event.currentTarget.getBoundingClientRect();
    setTip({ span, x: bar.left - box.left + bar.width / 2, y: bar.top - box.top });
  };
  const half = Math.min(132, width / 2);
  // Year labels thin out when a year is too narrow to hold one.
  const perYear = axisWidth / model.years.length;
  const every = perYear >= 38 ? 1 : perYear >= 19 ? 2 : 5;

  return (
    <div className="rec-gantt" ref={frame}>
      <Legend items={kinds.map((entry) => ({ label: entry.label, color: entry.color }))} />
      <div className="rec-gantt-rows" style={{ '--years': model.years.length }}>
        {model.spans.map((span, at) => (
          <div className="rec-gantt-row" key={span.id} style={{ '--i': at }}>
            <div className="rec-gantt-label">
              <strong>{span.org}</strong>
              <span>{span.title}</span>
            </div>
            <div className="rec-gantt-track" aria-hidden="true">
              <span
                className="rec-gantt-bar"
                data-soft-start={span.softStart || undefined}
                data-soft-end={span.softEnd || undefined}
                style={{ left: `${span.left}%`, width: `${span.width}%`, background: colorOf(span.kind) }}
                onPointerEnter={(event) => show(event, span)}
                onPointerLeave={() => setTip(null)}
                onPointerDown={(event) => show(event, span)}
              />
            </div>
            <div className="rec-gantt-dates">{span.range}</div>
          </div>
        ))}
        <div className="rec-gantt-row rec-gantt-axis" aria-hidden="true">
          <div className="rec-gantt-label" />
          <div className="rec-gantt-years" ref={axis}>
            {model.years.map((year, index) =>
              index % every === 0 ? (
                <span key={year} style={{ left: `${(index / model.years.length) * 100}%` }}>
                  {year}
                </span>
              ) : null,
            )}
          </div>
          <div className="rec-gantt-dates" />
        </div>
      </div>
      {tip && (
        <div
          className="rec-gantt-tip"
          role="presentation"
          style={{ left: Math.max(half, Math.min(width - half, tip.x)), top: tip.y }}
        >
          <strong>{tip.span.org}</strong>
          <span>{tip.span.title}</span>
          <span>{tip.span.range}</span>
        </div>
      )}
    </div>
  );
}
