// Small line icons for the console chrome. Decorative: every button that uses
// one also carries a text label.

const base = {
  width: 16,
  height: 16,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
};

export function DatabaseIcon(props) {
  return (
    <svg {...base} {...props}>
      <ellipse cx="8" cy="3.6" rx="5" ry="1.9" />
      <path d="M3 3.6v4.3c0 1 2.2 1.9 5 1.9s5-.9 5-1.9V3.6" />
      <path d="M3 7.9v4.3c0 1 2.2 1.9 5 1.9s5-.9 5-1.9V7.9" />
    </svg>
  );
}

export function TableIcon(props) {
  return (
    <svg {...base} {...props}>
      <rect x="2" y="2.5" width="12" height="11" rx="1.6" />
      <path d="M2 6.2h12M6.2 6.2v7.3" />
    </svg>
  );
}

export function FileIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 1.8h5l3 3v9.4H4z" />
      <path d="M9 1.8v3h3" />
    </svg>
  );
}

export function PlayIcon(props) {
  return (
    <svg {...base} {...props} fill="currentColor" stroke="none">
      <path d="M4.6 2.9v10.2a.6.6 0 0 0 .92.5l8-5.1a.6.6 0 0 0 0-1L5.52 2.4a.6.6 0 0 0-.92.5z" />
    </svg>
  );
}

export function CaretIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M6 4l4 4-4 4" />
    </svg>
  );
}

export function ArrowIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3 8h9.5M8.8 4.2 12.6 8l-3.8 3.8" />
    </svg>
  );
}

// A list of saved things: the saved queries.
export function ListIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M5.6 4h8M5.6 8h8M5.6 12h8" />
      <path d="M2.4 4h.6M2.4 8h.6M2.4 12h.6" />
    </svg>
  );
}

// A set page: one heavy line over lighter ones. The Display view.
export function PlateIcon(props) {
  return (
    <svg {...base} {...props}>
      <rect x="2" y="2" width="12" height="12" rx="1.8" />
      <path d="M4.8 5.6h4.4" strokeWidth="2" />
      <path d="M4.8 8.6h6.4M4.8 11h4.2" />
    </svg>
  );
}

export function CloseIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3.6 3.6l8.8 8.8M12.4 3.6l-8.8 8.8" />
    </svg>
  );
}

// An open book: the lesson.
export function LessonIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M8 4.1C6.7 3 4.8 2.7 2.3 3v9.2c2.5-.3 4.4 0 5.7 1.1 1.3-1.1 3.2-1.4 5.7-1.1V3C11.2 2.7 9.3 3 8 4.1z" />
      <path d="M8 4.1v9.2" />
    </svg>
  );
}
