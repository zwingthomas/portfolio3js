import { KINDS } from './steps.js';

// Small pieces shared by the floor's views.

const GLYPHS = {
  // a tick in a ring: somebody's say-so
  decision: (
    <>
      <circle cx="8" cy="8" r="5.6" />
      <path d="M5.4 8.2 7.3 10l3.4-3.8" />
    </>
  ),
  // a loop: something that runs
  run: (
    <>
      <path d="M12.6 8a4.6 4.6 0 1 1-1.5-3.4" />
      <path d="M12.9 2.6v2.6h-2.6" />
    </>
  ),
  // a cylinder: something that is kept
  asset: (
    <>
      <ellipse cx="8" cy="4.4" rx="4.4" ry="1.9" />
      <path d="M3.6 4.4v7.2c0 1 2 1.9 4.4 1.9s4.4-.9 4.4-1.9V4.4" />
      <path d="M3.6 8c0 1 2 1.9 4.4 1.9s4.4-.9 4.4-1.9" />
    </>
  ),
  // an arrow leaving a line: something that ships
  release: (
    <>
      <path d="M8 10.4V2.8" />
      <path d="M4.9 5.6 8 2.6l3.1 3" />
      <path d="M3 13.2h10" />
    </>
  ),
};

// The kind of a step: a coloured chip with its own shape, so the kind is never
// carried by colour alone.
export function KindIcon({ kind, size = 20 }) {
  return (
    <span className="ds-kind" style={{ background: KINDS[kind].color, width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 16 16" width={size * 0.7} height={size * 0.7}>
        <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          {GLYPHS[kind]}
        </g>
      </svg>
    </span>
  );
}

// A line in DSTBH's own words.
export function Quote({ children, className = '' }) {
  return (
    <blockquote className={`ds-quote ${className}`}>
      <p>“{children}”</p>
    </blockquote>
  );
}

// Ten small squares: the ten parts of a site harness. `filled` lights that many.
export function PartsStrip({ filled = 10, className = '' }) {
  return (
    <span className={`ds-strip ${className}`} aria-hidden="true">
      {Array.from({ length: 10 }, (_, index) => (
        <i key={index} data-on={index < filled || undefined} />
      ))}
    </span>
  );
}

// What the marks in the figure beside the title stand for.
export function OrbitKey() {
  return (
    <ul className="ds-orbit-key" aria-label="Key">
      <li>
        <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
          <circle className="ds-key-dots" cx="7" cy="7" r="4.6" />
        </svg>
        A site’s harness
      </li>
      <li>
        <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
          <circle className="ds-key-change" cx="7" cy="7" r="2.7" />
        </svg>
        A change
      </li>
      <li>
        <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
          <circle className="ds-key-wait" cx="7" cy="7" r="4" />
        </svg>
        Where it waits for approval
      </li>
      <li>
        <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
          <circle className="ds-key-cycle" cx="7" cy="7" r="4.6" />
          <circle className="ds-key-cycle-centre" cx="7" cy="7" r="1.6" />
        </svg>
        A cycle every change runs
      </li>
      <li>
        <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
          <circle className="ds-key-unmade" cx="7" cy="7" r="4.6" />
        </svg>
        A harness not made yet
      </li>
    </ul>
  );
}

// The floor's mark: a harness holding a smaller harness.
export function Mark({ size = 26 }) {
  return (
    <svg className="ds-mark" viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
      <rect x="1.5" y="1.5" width="25" height="25" rx="7" fill="var(--ds-accent)" />
      <rect x="7" y="7" width="14" height="14" rx="3.5" fill="none" stroke="#fff" strokeWidth="2" />
      <rect x="11.5" y="11.5" width="5" height="5" rx="1.2" fill="#fff" />
    </svg>
  );
}

export function Arrow({ direction = 'right' }) {
  const turn = { right: 0, down: 90, left: 180, up: 270 }[direction];
  return (
    <svg className="ds-arrow" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M3 8h9.4M8.6 4l4 4-4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform={`rotate(${turn} 8 8)`}
      />
    </svg>
  );
}
