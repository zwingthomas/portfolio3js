import { useId, useMemo, useRef, useState } from 'react';
import { useOverflowX, useWidth } from './hooks.js';
import './charts.css';

// Chart pieces shared by every floor. They follow one set of rules:
//
//   - the job of the data picks the form; colour comes last
//   - series colours are assigned in a fixed order (--series-1 … --series-8)
//     and never cycled; text is always in the text inks, never a series colour
//   - thin marks: bars at most 24px with a 4px rounded data end, 2px lines,
//     markers with a 2px ring in the surface colour, hairline grid
//   - a legend for two or more series, a hover readout on every mark, and a
//     table twin (pass `table` to <Figure>) so no value is colour-only
//   - anything simulated says so on the figure itself (<Figure simulated>)
//
// A floor themes them by setting --viz-* on its root, and `data-viz="dark"`
// for the dark steps of the palette.

const NUMBER = new Intl.NumberFormat('en-US');
const show = (value, format) => (format ? format(value) : NUMBER.format(value));

export const SERIES = [1, 2, 3, 4, 5, 6, 7, 8].map((slot) => `var(--series-${slot})`);

// `level` (2 to 6) makes the title a heading of that rank, so a figure that
// opens a section can be found by its heading; without it the title is a
// paragraph that still names the figure.
export function Figure({ title, lede, note, simulated = false, table, level, children, className = '' }) {
  const [view, setView] = useState('chart');
  const id = useId();
  const Title = level >= 2 && level <= 6 ? `h${level}` : 'p';
  return (
    <figure className={`figure ${className}`}>
      <header className="figure-head">
        <div className="figure-heading">
          <Title className="figure-title" id={id}>
            {title}
            {simulated && ' '}
            {simulated && <span className="figure-flag">Simulated</span>}
          </Title>
          {lede && <p className="figure-lede">{lede}</p>}
        </div>
        {table && (
          <div className="figure-switch" role="group" aria-label="Show as">
            <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>
              Chart
            </button>
            <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>
              Table
            </button>
          </div>
        )}
      </header>
      <div className="figure-body" role="group" aria-labelledby={id}>
        {view === 'table' && table ? <DataTable {...table} /> : children}
      </div>
      {note && <figcaption className="figure-note">{note}</figcaption>}
    </figure>
  );
}

// columns: ['Name', { label: 'Score', align: 'end' }]   rows: [['a', 1], …]
export function DataTable({ columns, rows, caption, className = '' }) {
  const heads = columns.map((column) => (typeof column === 'string' ? { label: column } : column));
  const wrap = useRef(null);
  // A table wider than its card scrolls sideways. Only then is the scroller a
  // tab stop, so the keyboard can reach the columns that are out of view.
  const scrolls = useOverflowX(wrap);
  const reach = scrolls ? { tabIndex: 0, role: 'region', 'aria-label': typeof caption === 'string' ? caption : 'Table, scrolls sideways' } : {};
  return (
    <div className={`datatable-wrap ${className}`} ref={wrap} {...reach}>
      <table className="datatable">
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr>
            {heads.map((head) => (
              <th key={head.label} scope="col" data-align={head.align}>
                {head.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (
                <td key={column} data-align={heads[column] && heads[column].align}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Legend({ items, className = '' }) {
  return (
    <ul className={`legend ${className}`}>
      {items.map((item) => (
        <li key={item.label}>
          <span className="legend-swatch" style={{ background: item.color }} aria-hidden="true" />
          <span className="legend-label">{item.label}</span>
          {item.value !== undefined && <span className="legend-value">{item.value}</span>}
        </li>
      ))}
    </ul>
  );
}

// Horizontal bars for magnitude across named things. One hue: the bars are
// one measure. data: [{ label, value, detail?, tip?, color? }]
export function BarList({ data, max, format, unit = '', color = SERIES[0], thick = 14, layout = 'side', label }) {
  const top = max ?? Math.max(...data.map((row) => row.value), 0);
  const summary = label || data.map((row) => `${row.label} ${show(row.value, format)}${unit}`).join(', ');
  return (
    <ul className="barlist" data-layout={layout} style={{ '--bar': `${Math.min(24, thick)}px` }} aria-label={summary}>
      {data.map((row) => {
        const share = top > 0 ? Math.max(0, Math.min(1, row.value / top)) : 0;
        return (
          <li
            key={row.label}
            className="barlist-row"
            data-tip={row.tip ?? `${row.label}: ${show(row.value, format)}${unit}`}
          >
            <span className="barlist-label">
              {row.label}
              {row.detail && <small>{row.detail}</small>}
            </span>
            <span className="barlist-track" aria-hidden="true">
              <span
                className="barlist-bar"
                style={{ width: `${share * 100}%`, background: row.color ?? color }}
              />
            </span>
            <span className="barlist-value">
              {show(row.value, format)}
              {unit}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// One bar split into parts of a whole. segments: [{ label, value, color? }]
export function StackedBar({ segments, format, unit = '', thick = 18 }) {
  const parts = segments.filter((segment) => segment.value > 0);
  const colorOf = (segment) => segment.color ?? SERIES[segments.indexOf(segment)];
  const summary = segments.map((segment) => `${segment.label} ${show(segment.value, format)}${unit}`).join(', ');
  return (
    <div className="stacked">
      <div className="stacked-bar" style={{ '--bar': `${Math.min(24, thick)}px` }} role="img" aria-label={summary}>
        {parts.map((segment) => (
          <span
            key={segment.label}
            className="stacked-part"
            style={{ flexGrow: segment.value, background: colorOf(segment) }}
            data-tip={`${segment.label}: ${show(segment.value, format)}${unit}`}
          />
        ))}
      </div>
      <Legend
        items={segments.map((segment) => ({
          label: segment.label,
          color: colorOf(segment),
          value: `${show(segment.value, format)}${unit}`,
        }))}
      />
    </div>
  );
}

function niceTicks(min, max, count) {
  const span = max - min || 1;
  const raw = span / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((multiple) => multiple * power).find((value) => value >= raw) ?? raw;
  const ticks = [];
  for (let value = Math.ceil(min / step) * step; value <= max + step * 1e-6; value += step) {
    ticks.push(Number(value.toFixed(10)));
  }
  return ticks;
}

// Change over an ordered axis. series: [{ name, points: [[x, y], …], color? }]
// One y axis, always. Two measures on different scales are two charts.
export function LineChart({
  series,
  height = 240,
  xFormat,
  yFormat,
  yMin,
  yMax,
  yTicks = 4,
  xTicks,
  label,
  markers = false,
}) {
  const frame = useRef(null);
  const width = useWidth(frame);
  const [hover, setHover] = useState(null);

  const model = useMemo(() => {
    const all = series.flatMap((line) => line.points);
    const xs = [...new Set(all.map((point) => point[0]))].sort((a, b) => a - b);
    const ys = all.map((point) => point[1]);
    const low = yMin ?? Math.min(0, ...ys);
    const ticks = niceTicks(low, yMax ?? Math.max(...ys, low + 1), yTicks);
    const high = yMax ?? Math.max(ticks[ticks.length - 1], ...ys);
    return { xs, low, high, ticks };
  }, [series, yMin, yMax, yTicks]);

  const pad = { left: 46, right: 18, top: 12, bottom: 28 };
  const plotWidth = Math.max(40, width - pad.left - pad.right);
  const plotHeight = Math.max(40, height - pad.top - pad.bottom);
  const firstX = model.xs[0] ?? 0;
  const lastX = model.xs[model.xs.length - 1] ?? 1;
  const px = (x) => pad.left + (lastX === firstX ? 0.5 : (x - firstX) / (lastX - firstX)) * plotWidth;
  const py = (y) => pad.top + (1 - (y - model.low) / (model.high - model.low || 1)) * plotHeight;
  const colorOf = (index) => series[index].color ?? SERIES[index];
  const labelX = (x) => (xFormat ? xFormat(x) : String(x));

  const marks = xTicks ?? (() => {
    const wanted = Math.max(2, Math.min(model.xs.length, Math.floor(plotWidth / 72)));
    const stride = Math.max(1, Math.ceil(model.xs.length / wanted));
    return model.xs.filter((_, index) => index % stride === 0);
  })();

  const onMove = (event) => {
    const box = frame.current.getBoundingClientRect();
    const at = event.clientX - box.left;
    let best = model.xs[0];
    for (const x of model.xs) if (Math.abs(px(x) - at) < Math.abs(px(best) - at)) best = x;
    setHover(best);
  };

  const readout =
    hover === null
      ? null
      : series
          .map((line, index) => ({ line, index, point: line.points.find((point) => point[0] === hover) }))
          .filter((entry) => entry.point);

  return (
    <div className="linechart">
      {series.length > 1 && (
        <Legend items={series.map((line, index) => ({ label: line.name, color: colorOf(index) }))} />
      )}
      <div
        className="linechart-frame"
        ref={frame}
        style={{ height }}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <svg width={width} height={height} role="img" aria-label={label}>
          {model.ticks.map((tick) => (
            <g key={tick}>
              <line className="viz-grid" x1={pad.left} x2={width - pad.right} y1={py(tick)} y2={py(tick)} />
              <text className="viz-tick" x={pad.left - 8} y={py(tick)} dy="0.32em" textAnchor="end">
                {show(tick, yFormat)}
              </text>
            </g>
          ))}
          <line className="viz-axis" x1={pad.left} x2={width - pad.right} y1={py(model.low)} y2={py(model.low)} />
          {marks.map((x) => (
            <text key={x} className="viz-tick" x={px(x)} y={height - 8} textAnchor="middle">
              {labelX(x)}
            </text>
          ))}
          {hover !== null && (
            <line className="viz-cross" x1={px(hover)} x2={px(hover)} y1={pad.top} y2={pad.top + plotHeight} />
          )}
          {series.map((line, index) => (
            <g key={line.name}>
              <polyline
                className="viz-line"
                style={{ stroke: colorOf(index) }}
                points={line.points.map((point) => `${px(point[0])},${py(point[1])}`).join(' ')}
              />
              {line.points.map((point, at) => {
                const last = at === line.points.length - 1;
                if (!(markers || last || point[0] === hover)) return null;
                return (
                  <circle
                    key={point[0]}
                    className="viz-dot"
                    style={{ fill: colorOf(index) }}
                    cx={px(point[0])}
                    cy={py(point[1])}
                    r={point[0] === hover ? 5 : 4}
                  />
                );
              })}
            </g>
          ))}
        </svg>
        {readout && readout.length > 0 && (
          <div
            className="viz-readout"
            style={{ left: Math.max(70, Math.min(width - 70, px(hover))) }}
            role="status"
          >
            <strong>{labelX(hover)}</strong>
            {readout.map((entry) => (
              <span key={entry.line.name}>
                <i style={{ background: colorOf(entry.index) }} aria-hidden="true" />
                {series.length > 1 && `${entry.line.name} `}
                <b>{show(entry.point[1], yFormat)}</b>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// A small trend with no axes, for a stat tile. points: [y, y, …]
export function Sparkline({ points, width = 120, height = 28, color = SERIES[0], label }) {
  const low = Math.min(...points);
  const high = Math.max(...points);
  const x = (index) => 4 + (index / Math.max(1, points.length - 1)) * (width - 8);
  const y = (value) => 4 + (1 - (value - low) / (high - low || 1)) * (height - 8);
  return (
    <svg className="sparkline" width={width} height={height} role="img" aria-label={label}>
      <polyline
        className="viz-line"
        style={{ stroke: color }}
        points={points.map((value, index) => `${x(index)},${y(value)}`).join(' ')}
      />
      <circle className="viz-dot" style={{ fill: color }} cx={x(points.length - 1)} cy={y(points[points.length - 1])} r="3" />
    </svg>
  );
}

// A headline number. When one figure is the whole story, it is not a chart.
export function StatTile({ label, value, unit, note, children, className = '' }) {
  return (
    <div className={`stat ${className}`}>
      <p className="stat-label">{label}</p>
      <p className="stat-value">
        {value}
        {unit && <span className="stat-unit">{unit}</span>}
      </p>
      {note && <p className="stat-note">{note}</p>}
      {children}
    </div>
  );
}

export function StatRow({ children, className = '' }) {
  return <div className={`stat-row ${className}`}>{children}</div>;
}

// Progress toward a known total.
export function Meter({ value, max = 100, label, format, color = SERIES[0] }) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <span className="meter-track">
        <span className="meter-fill" style={{ width: `${share * 100}%`, background: color }} />
      </span>
      <span className="meter-value">{format ? format(value, max) : `${Math.round(share * 100)}%`}</span>
    </div>
  );
}

const STATUS_ICON = {
  good: <path d="M3.2 8.3 6.6 11.5 12.8 4.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  warning: <path d="M8 2.2 14.4 13.4H1.6Z M8 6.4v3.4 M8 11.6v.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />,
  serious: <path d="M8 1.8 14.2 8 8 14.2 1.8 8Z M8 5.2v3.4 M8 10.6v.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />,
  critical: <path d="M4.2 4.2 11.8 11.8 M11.8 4.2 4.2 11.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />,
  idle: <circle cx="8" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />,
};

// State, never identity. Always an icon and a word, never colour alone.
// tone: good | warning | serious | critical | idle
export function Status({ tone = 'idle', children, className = '' }) {
  return (
    <span className={`status ${className}`} data-tone={tone}>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        {STATUS_ICON[tone] ?? STATUS_ICON.idle}
      </svg>
      {children}
    </span>
  );
}
