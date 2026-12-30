// Small pieces the Traxii floor reuses: its marks, its icons, the state track.

// The hub's own mark: two cards, one on top of the other.
export function Mark() {
  return (
    <svg className="tx-mark" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <rect x="7" y="3" width="14" height="14" rx="3.4" fill="none" stroke="currentColor" strokeWidth="1.8" opacity="0.5" />
      <rect x="3" y="7" width="14" height="14" rx="3.4" fill="currentColor" />
    </svg>
  );
}

// A tile for the card's header: the two i's at the end of the name. Its
// colours are the floor's own, set in the stylesheet.
export function Monogram() {
  return (
    <svg className="tx-monogram" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
      <rect className="tx-monogram-tile" width="56" height="56" rx="14" />
      <circle className="tx-monogram-dot" cx="21" cy="16" r="4" />
      <rect className="tx-monogram-stem" x="17.4" y="23.5" width="7.2" height="19.5" rx="3.6" />
      <circle className="tx-monogram-dot" cx="35" cy="16" r="4" />
      <rect className="tx-monogram-stem" x="31.4" y="23.5" width="7.2" height="19.5" rx="3.6" />
    </svg>
  );
}

const SHAPES = {
  lock: (
    <>
      <rect x="3.5" y="7.2" width="9" height="6.3" rx="1.4" />
      <path d="M5.6 7.2V5.4a2.4 2.4 0 0 1 4.8 0v1.8" />
    </>
  ),
  folder: <path d="M2 4.6c0-.7.5-1.2 1.2-1.2h3l1.3 1.5h5.3c.7 0 1.2.5 1.2 1.2v5.7c0 .7-.5 1.2-1.2 1.2H3.2c-.7 0-1.2-.5-1.2-1.2z" />,
  file: (
    <>
      <path d="M4.4 2.2h4.8l2.8 2.9v8.3c0 .2-.2.4-.4.4H4.4a.4.4 0 0 1-.4-.4V2.6c0-.2.2-.4.4-.4z" />
      <path d="M9 2.4v3h3" />
    </>
  ),
  arrow: <path d="M3 8h9.5M9 4.5 12.5 8 9 11.5" />,
  check: <path d="M3.2 8.4 6.5 11.6 12.8 4.8" />,
  back: <path d="M13 8H3.5M7 4.5 3.5 8 7 11.5" />,
  phone: (
    <>
      <rect x="4.5" y="1.8" width="7" height="12.4" rx="1.6" />
      <path d="M7.2 11.9h1.6" />
    </>
  ),
  play: <path d="M5.2 3.4v9.2l7-4.6z" />,
  pause: <path d="M5.4 3.6v8.8M10.6 3.6v8.8" />,
  step: <path d="M3.6 3.4v9.2l6.4-4.6zM12.4 3.6v8.8" />,
  reset: <path d="M3.3 8a4.7 4.7 0 1 0 1.6-3.5M3.2 2.5v2.7h2.7" />,
  clock: (
    <>
      <circle cx="8" cy="8" r="5.6" />
      <path d="M8 4.8V8l2.2 1.4" />
    </>
  ),
  mail: (
    <>
      <rect x="2" y="3.5" width="12" height="9" rx="1.6" />
      <path d="m2.6 4.6 5.4 4 5.4-4" />
    </>
  ),
};

export function Icon({ name, size = 16 }) {
  return (
    <svg
      className="tx-icon"
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {SHAPES[name]}
    </svg>
  );
}

// A button that reads as a link. The address hash is the router, so nothing
// on this floor is an anchor to a fragment.
export function LinkButton({ onClick, children, className = '' }) {
  return (
    <button type="button" className={`tx-link ${className}`} onClick={onClick}>
      {children}
      <Icon name="arrow" size={14} />
    </button>
  );
}

const TRACK = [
  { id: 'Scoping', label: 'Scoping', roles: 'Scoper · Researcher' },
  { id: 'TestEngineering', label: <>Test<wbr />Engineering</>, roles: 'Test Engineer' },
  { id: 'ImplementationEngineering', label: <>Implementation<wbr />Engineering</>, roles: 'Implementer' },
  { id: 'Completed', label: 'Completed', roles: null },
];

// The task state machine. With no `current` it is a plain diagram; with one it
// shows where a task is. `blocked` marks the task as stopped where it stands.
export function StateTrack({ current = null, blocked = false, roles = false, label }) {
  const at = TRACK.findIndex((state) => state.id === current);
  return (
    <div className="tx-track" role="group" aria-label={label}>
      <ol className="tx-track-line">
        {TRACK.map((state, index) => {
          let mark = 'plain';
          if (current) mark = index < at ? 'past' : index === at ? (blocked ? 'stuck' : 'now') : 'ahead';
          return (
            <li key={state.id} className="tx-state" data-mark={mark} aria-current={mark === 'now' ? 'step' : undefined}>
              <span className="tx-state-name">
                {mark === 'past' && <Icon name="check" size={12} />}
                {state.label}
              </span>
              {roles && state.roles && <span className="tx-state-role">{state.roles}</span>}
            </li>
          );
        })}
      </ol>
      <p className="tx-track-exit" data-on={blocked || undefined}>
        <span className="tx-state tx-state-blocked" data-mark={blocked ? 'now' : current ? 'ahead' : 'plain'}>
          <span className="tx-state-name">Blocked</span>
        </span>
        <span className="tx-track-note">from any working status: three failed attempts, more than eight cycles, or something only a person can clear</span>
      </p>
    </div>
  );
}
