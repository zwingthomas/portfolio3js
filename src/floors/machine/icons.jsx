// Small line icons for the machine room. All decorative: the text beside each
// one carries the meaning.

const base = {
  width: 16,
  height: 16,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

// A sheave with a cable over it: the mark of the build viewer.
export function WinchIcon(props) {
  return (
    <svg {...base} width="18" height="18" viewBox="0 0 18 18" {...props}>
      <circle cx="9" cy="7" r="4.6" />
      <circle cx="9" cy="7" r="1.1" fill="currentColor" stroke="none" />
      <path d="M4.4 7v8.5M13.6 7v5.2" />
      <path d="M12 13.6h3.2v2.4H12z" />
    </svg>
  );
}

export function BranchIcon(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="4.5" cy="3.5" r="1.6" />
      <circle cx="4.5" cy="12.5" r="1.6" />
      <circle cx="11.5" cy="5.5" r="1.6" />
      <path d="M4.5 5.1v5.8M11.5 7.1c0 2.4-3.4 2-5.6 3.2" />
    </svg>
  );
}

export function ExternalIcon(props) {
  return (
    <svg {...base} width="12" height="12" {...props}>
      <path d="M6.5 3.5H3.5v9h9v-3M9 3h4v4M13 3 7.5 8.5" />
    </svg>
  );
}

export function ChevronIcon(props) {
  return (
    <svg {...base} width="14" height="14" {...props}>
      <path d="m6 3.5 4.5 4.5L6 12.5" />
    </svg>
  );
}

export function ArrowIcon(props) {
  return (
    <svg {...base} width="14" height="14" {...props}>
      <path d="M2.5 8h11M9.5 4l4 4-4 4" />
    </svg>
  );
}

export function PowerIcon(props) {
  return (
    <svg {...base} width="18" height="18" viewBox="0 0 18 18" {...props}>
      <path d="M9 2.2v6.6" />
      <path d="M5.2 4.6a6 6 0 1 0 7.6 0" />
    </svg>
  );
}

export function FileIcon(props) {
  return (
    <svg {...base} width="14" height="14" {...props}>
      <path d="M4 1.8h5.2L12.4 5v9.2H4z" />
      <path d="M9 1.8V5h3.4" />
    </svg>
  );
}
