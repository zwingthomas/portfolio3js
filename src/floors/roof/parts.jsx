// Small drawn things the roof's pages share. One stroke weight throughout.

export function Arrow({ way = 'right' }) {
  const paths = {
    right: 'M3 8h9.5M8.7 4 12.7 8l-4 4',
    left: 'M13 8H3.5M7.3 4 3.3 8l4 4',
    down: 'M8 3v9.5M4 8.7 8 12.7l4-4',
    up: 'M8 13V3.5M4 7.3 8 3.3l4 4',
  };
  return (
    <svg className="rf-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path d={paths[way]} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// "This link leaves the site."
export function Outward() {
  return (
    <svg className="rf-icon rf-outward" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
      <path d="M6 3.5h6.5V10M12.2 3.8 4 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// A fixed star, as the sky draws one: four rays.
export function Rays({ size = 14 }) {
  return (
    <svg className="rf-icon rf-rays" viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M8 0.6C8.5 5.2 10.8 7.5 15.4 8 10.8 8.5 8.5 10.8 8 15.4 7.5 10.8 5.2 8.5 0.6 8 5.2 7.5 7.5 5.2 8 0.6Z" fill="currentColor" />
    </svg>
  );
}

// A note, as the sky draws one: a round point of lamp light.
export function Point({ size = 14 }) {
  return (
    <svg className="rf-icon rf-point" viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="6.5" fill="currentColor" opacity="0.22" />
      <circle cx="8" cy="8" r="2.9" fill="currentColor" />
    </svg>
  );
}

export function FeedMark() {
  return (
    <svg className="rf-icon" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false">
      <path d="M3 3.2a9.8 9.8 0 0 1 9.8 9.8M3 7.6A5.4 5.4 0 0 1 8.4 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="3.6" cy="12.4" r="1.2" fill="currentColor" />
    </svg>
  );
}

// "6 min read", said in full for a screen reader.
export function ReadingTime({ minutes, long = false }) {
  return (
    <span className="rf-minutes">
      <span aria-hidden="true">{long ? `${minutes} minute read` : `${minutes} min`}</span>
      <span className="sr-only">{`${minutes} minute read`}</span>
    </span>
  );
}
