import { FLOORS } from '../../building/floors.js';

// One set of icons for the floor: a 20px grid, one stroke weight, round joins.
const PATHS = {
  arrow: 'M4 10h11.5M11 5.5l4.5 4.5-4.5 4.5',
  out: 'M7 5.5h7.5V13M14.5 5.5 5.5 14.5',
  up: 'M10 16V4.5M5.5 9 10 4.5 14.5 9',
  down: 'M10 4v11.5M5.5 11l4.5 4.5 4.5-4.5',
  back: 'M16 10H4.5M9 5.5 4.5 10 9 14.5',
  check: 'M4.5 10.5l3.6 3.6 7.4-8.2',
  lock: 'M5.5 9.5h9v6.5h-9zM7.5 9.5V7a2.5 2.5 0 0 1 5 0v2.5',
  phone: 'M6.5 3h7a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9 14.5h2',
  pause: 'M7 5v10M13 5v10',
  play: 'M7 4.8v10.4l8.2-5.2z',
  replay: 'M5 10a5 5 0 1 0 1.7-3.75M5 4.5v3h3',
};

export function Icon({ name, size = 16, className = '' }) {
  return (
    <svg
      className={`s7-icon ${className}`}
      viewBox="0 0 20 20"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

// The business's name the way it writes it, sevens picked out.
export function Wordmark({ className = '' }) {
  return (
    <span className={`s7-wordmark ${className}`}>
      <span aria-hidden="true">
        seventy<b>7</b>seventy<b>7</b>
      </span>
      <span className="sr-only">Seventy7Seventy7</span>
    </span>
  );
}

// A length of till roll: paper with a torn edge wherever it was torn.
// edge: both | top | bottom | none
export function Slip({ as: Tag = 'div', edge = 'both', className = '', children, ...rest }) {
  return (
    <Tag className={`s7-slip ${className}`} data-edge={edge} {...rest}>
      <div className="s7-slip-paper">{children}</div>
    </Tag>
  );
}

// A printed line of a receipt, for use inside a <dl>: a name, a row of dots
// (drawn by the stylesheet), a figure.
export function Line({ label, value, strong = false }) {
  return (
    <div className="s7-line" data-strong={strong || undefined}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

// A ride to another floor, named by that floor's own entry in the directory.
export function Ride({ to, children, onRide, className = '' }) {
  const floor = FLOORS.find((entry) => entry.slug === to);
  if (!floor) return null;
  return (
    <button type="button" className={`s7-ride ${className}`} onClick={() => onRide(to)}>
      <span className="s7-ride-key" aria-hidden="true">
        {floor.key}
      </span>
      <span className="s7-ride-text">
        {children || floor.name}
        <span className="sr-only">, floor {floor.key}</span>
      </span>
      <Icon name="arrow" size={15} />
    </button>
  );
}
