import { tokens } from './code.js';
import { domId } from './notebook.js';

export function Icon({ name, size = 14 }) {
  const paths = {
    play: <path d="M4.2 2.6v10.8L13 8z" fill="currentColor" />,
    pause: <path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor" />,
    step: <path d="M3 2.6v10.8L10 8zM11 3h2v10h-2z" fill="currentColor" />,
    reset: (
      <path
        d="M3.2 8a4.8 4.8 0 1 0 1.5-3.5M3 2.6v2.6h2.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
    all: <path d="M2.4 2.8v10.4L8 8zM8.4 2.8v10.4L14 8z" fill="currentColor" />,
    out: (
      <path
        d="M6.2 3.2h6.6v6.6M12.4 3.6 3.6 12.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
    down: <path d="M3.4 6 8 10.6 12.6 6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />,
    lock: (
      <path
        d="M4.4 7.2V5.4a3.6 3.6 0 0 1 7.2 0v1.8M3.4 7.2h9.2v6H3.4z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    ),
    cut: (
      <path
        d="M3.4 3.4 12.6 12.6M12.6 3.4 3.4 12.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    ),
    check: <path d="M3.2 8.6 6.5 11.7 12.8 4.6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />,
    book: (
      <path
        d="M3 2.6h8.2a1.8 1.8 0 0 1 1.8 1.8v9H4.8A1.8 1.8 0 0 1 3 11.6zM3 11.6a1.8 1.8 0 0 1 1.8-1.8H13M5.8 5.2h4.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    ),
  };
  return (
    <svg className="ar-icon" viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function Source({ code }) {
  return (
    <pre className="ar-code">
      <code>
        {tokens(code).map((token, index) =>
          token.type === 'plain' ? (
            token.text
          ) : (
            <span key={index} data-token={token.type}>
              {token.text}
            </span>
          ),
        )}
      </code>
    </pre>
  );
}

// A code cell: its prompt, its source, and whatever it put out.
export function CodeCell({ id, kernel, source, title, running = false, children }) {
  const count = kernel.counts[id];
  const busy = kernel.busy === id || running;
  const pending = busy || kernel.waiting.includes(id);
  const ran = count > kernel.total;
  return (
    <section className="ar-cell" data-kind="code" data-busy={busy || undefined} id={domId(id)} aria-label={title} tabIndex={-1}>
      <div className="ar-row" data-part="in">
        <div className="ar-prompt" data-kind="in">
          <button type="button" className="ar-run" onClick={() => kernel.run(id)} aria-label={`Run the cell: ${title}`}>
            <Icon name="play" size={11} />
          </button>
          <span aria-hidden="true">In&nbsp;[{pending ? '*' : count}]:</span>
        </div>
        <Source code={source} />
      </div>
      <div className="ar-row" data-part="out">
        <div className="ar-prompt" data-kind="out" aria-hidden="true">
          Out[{count}]:
        </div>
        <div className="ar-output" data-flip={ran ? count % 2 : undefined}>
          {children}
        </div>
      </div>
    </section>
  );
}

// A prose cell. `stamp` is the note in the margin: the year being written about.
// One with an `id` is a place the contents row goes to, so it can be handed
// the keyboard the way a code cell is.
export function TextCell({ id, stamp, children }) {
  return (
    <section className="ar-cell" data-kind="text" id={id ? domId(id) : undefined} tabIndex={id ? -1 : undefined}>
      <div className="ar-row">
        <p className="ar-stamp" aria-hidden={stamp ? undefined : true}>
          {stamp}
        </p>
        <div className="ar-prose">{children}</div>
      </div>
    </section>
  );
}

// A screenshot from the first version of this site, taped onto the page.
export function Taped({ src, width, height, alt, turn = 'left', children }) {
  return (
    <figure className="ar-taped" data-turn={turn}>
      <span className="ar-tape" aria-hidden="true" />
      <span className="ar-tape" data-corner="end" aria-hidden="true" />
      <img src={src} width={width} height={height} alt={alt} loading="lazy" decoding="async" />
      <figcaption>{children}</figcaption>
    </figure>
  );
}
