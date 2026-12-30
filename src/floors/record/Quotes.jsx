import { useId, useLayoutEffect, useRef, useState } from 'react';

// A recommendation taller than this many lines is folded to FOLD_TO lines
// behind a button. Anything shorter is printed whole.
const FOLD_OVER = 7;
const FOLD_TO = 5;

const initials = (name) =>
  name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

// One recommendation, word for word. Whether it folds is decided by its real
// height on this screen, and the fold and its button always come together, so
// no text is ever cut without a way to read the rest.
//
// `row.role` is the line under the name ("Product Leader for Platform ·
// Kohl's"). `signed` draws the author's initials beside it; a passage with no
// author to name is set without.
function Quote({ row, signed }) {
  const id = useId();
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [folds, setFolds] = useState(row.quote.length > 520);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    let live = true;
    const measure = () => {
      // Out of sight (its site is not the one showing) it has no height to
      // read: what was measured last still holds.
      if (!live || node.getClientRects().length === 0) return;
      const line = parseFloat(window.getComputedStyle(node).lineHeight) || 24;
      setFolds(node.scrollHeight / line > FOLD_OVER + 0.5);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [row.quote]);

  const folded = folds && !open;
  const more = signed ? 'Read the whole recommendation' : 'Read all of it';
  return (
    <li className="rec-quote" data-bare={row.name ? undefined : true}>
      {row.name && (
        <div className="rec-quote-who">
          {signed && (
            <span className="rec-quote-mark" aria-hidden="true">
              {initials(row.name)}
            </span>
          )}
          <div>
            <p className="rec-quote-name">{row.name}</p>
            {row.role && <p className="rec-quote-role">{row.role}</p>}
          </div>
        </div>
      )}
      <div className="rec-quote-body">
        <blockquote
          ref={ref}
          id={id}
          data-folded={folded || undefined}
          style={{ '--lines': FOLD_TO }}
        >
          {row.quote}
        </blockquote>
        {folds && (
          <button
            type="button"
            className="rec-link"
            aria-expanded={open}
            aria-controls={id}
            aria-label={`${open ? 'Fold it back' : more}${row.name ? `, from ${row.name}` : ''}`}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? 'Fold it back' : more}
          </button>
        )}
      </div>
    </li>
  );
}

export default function Quotes({ rows, signed = true }) {
  return (
    <ul className="rec-quotes">
      {rows.map((row, index) => (
        <Quote key={index} row={row} signed={signed} />
      ))}
    </ul>
  );
}
