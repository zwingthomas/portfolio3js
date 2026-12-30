import { useLayoutEffect, useRef, useState } from 'react';
import { count, firstRows, formatNumber } from './cells.js';

// Text this long may not fit on two lines, so it is measured once it is drawn.
const MAYBE_LONG = 56;
const isText = (value) => typeof value === 'string';
const mayRun = (value) => isText(value) && (value.length > MAYBE_LONG || value.includes('\n'));

// How a column is sized: 'long' wraps and is wide, 'wide' wraps, the rest stay
// on one line.
function fitOf(rows, column) {
  let longest = 0;
  for (const row of rows) {
    const value = row[column];
    if (isText(value)) longest = Math.max(longest, value.includes('\n') ? 999 : value.length);
  }
  if (longest > 110) return 'long';
  if (longest > 36) return 'wide';
  return undefined;
}

// Long text is held to two lines. The button to read the rest appears only
// when there is a rest: the text is measured after it is laid out, again when
// its column changes width, and again when the typeface arrives.
function LongText({ text, open, onToggle }) {
  const ref = useRef(null);
  const [over, setOver] = useState(true);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || open) return undefined;
    let live = true;
    const measure = () => {
      // Out of sight (its site is not the one showing) it has no size to
      // read: what was measured last still holds.
      if (live && node.getClientRects().length > 0) setOver(node.scrollHeight > node.clientHeight + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [open, text]);
  const can = over || open;
  return (
    <div className="rec-long" data-open={open || undefined} data-over={can || undefined}>
      <span ref={ref} className="rec-long-text" onClick={can ? onToggle : undefined}>
        {text}
      </span>
      {can && (
        <button type="button" className="rec-long-more" aria-expanded={open} onClick={onToggle}>
          {open ? 'Fold' : 'Show all'}
        </button>
      )}
    </div>
  );
}

function Cell({ value, column, fit, open, onToggle }) {
  if (value === null) return <span className="rec-null">NULL</span>;
  if (typeof value === 'number') return formatNumber(value, column);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  const text = String(value);
  if (mayRun(text)) return <LongText text={text} open={open} onToggle={onToggle} />;
  return fit ? <div className="rec-cell-text">{text}</div> : text;
}

// The results grid. Numbers sit right in tabular figures, a missing value is a
// quiet NULL, and long text is held to two lines until its row is opened. A
// very long answer is drawn as far as its first few hundred rows, with a line
// under the grid that says how many more there are.
export default function Grid({ result }) {
  const [open, setOpen] = useState(() => new Set());
  const toggle = (row) =>
    setOpen((previous) => {
      const next = new Set(previous);
      if (next.has(row)) next.delete(row);
      else next.add(row);
      return next;
    });

  if (result.rows.length === 0) {
    return (
      <div className="rec-grid-empty">
        <p>No rows match.</p>
        <p>That is an answer too. Loosen the WHERE, or ask a saved query.</p>
      </div>
    );
  }

  const { rows, left } = firstRows(result.rows);
  const fits = result.columns.map((_, column) => fitOf(rows, column));

  return (
    <>
      <div className="rec-grid" role="region" aria-label="Query results" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col" className="rec-grid-n">
                <span className="sr-only">Row</span>
              </th>
              {result.columns.map((column, index) => (
                <th key={index} scope="col" data-type={column.type}>
                  {column.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, at) => (
              <tr key={at}>
                <td className="rec-grid-n">{at + 1}</td>
                {row.map((value, column) => (
                  <td key={column} data-type={typeof value === 'number' ? 'number' : 'text'} data-fit={fits[column]}>
                    <Cell
                      value={value}
                      column={result.columns[column]}
                      fit={fits[column]}
                      open={open.has(at)}
                      onToggle={() => toggle(at)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {left > 0 && (
        <p className="rec-grid-more">
          These are the first {count(rows.length)} of {count(result.rows.length)} rows. Narrow the answer with WHERE, step
          through it with LIMIT {rows.length} OFFSET {rows.length}, or use Copy CSV, which takes every row.
        </p>
      )}
    </>
  );
}
