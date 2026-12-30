import { useEffect, useRef, useState } from 'react';
import { useCopy } from '../../shared/hooks.js';
import { tokenizeJson } from './reference.js';

// The small pieces every section of the Contact reference is built from.

export function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path
        d="M3 8h9.5M8.5 3.8 12.7 8l-4.2 4.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Outward() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
      <path
        d="M5.5 3.5h7v7M12.2 3.8 4 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Method({ verb }) {
  return (
    <span className="api-method" data-verb={verb}>
      {verb}
    </span>
  );
}

export function Json({ text }) {
  return tokenizeJson(text).map((token, index) => (
    <span key={index} className={`tok-${token.kind}`}>
      {token.text}
    </span>
  ));
}

// A dark panel for code and responses, with an optional badge and copy button.
// `heading` makes the title a heading, for a pane that is an item in its own
// right and not the code beside a paragraph. `copyWhat` finishes the sentence
// a screen reader hears: "Copy the request body".
export function Pane({
  title,
  heading = false,
  badge,
  copy,
  copyWhat = 'the request body',
  children,
  className = '',
  paneRef,
}) {
  const [copied, doCopy] = useCopy();
  const [missed, setMissed] = useState(false);
  const Title = heading ? 'h3' : 'span';
  const onCopy = async () => {
    const done = await doCopy(copy);
    setMissed(!done);
  };
  return (
    <div className={`api-pane ${className}`} ref={paneRef}>
      <div className="api-pane-bar">
        <Title className="api-pane-title">{title}</Title>
        {badge}
        {copy !== undefined && (
          <>
            <button type="button" className="api-pane-copy" onClick={onCopy}>
              {copied ? 'Copied' : missed ? 'Not copied' : 'Copy'}
              <span className="sr-only"> {copyWhat}</span>
            </button>
            <span className="sr-only" role="status">
              {copied
                ? `Copied ${copyWhat}.`
                : missed
                  ? `Could not copy ${copyWhat}. Select the text and copy it by hand.`
                  : ''}
            </span>
          </>
        )}
      </div>
      {children}
    </div>
  );
}

// A block of code with a height limit. It takes the keyboard's focus, so that
// it can be scrolled with the arrow keys, only while there is more of it than
// fits.
export function CodeScroll({ className = '', label, children }) {
  const node = useRef(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const box = node.current;
    if (!box || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const next = box.scrollHeight > box.clientHeight + 1;
      setScrolls((previous) => (previous === next ? previous : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return (
    <pre
      className={`api-code ${className}`}
      ref={node}
      tabIndex={scrolls ? 0 : undefined}
      role={scrolls ? 'group' : undefined}
      aria-label={scrolls ? label : undefined}
    >
      <code>{children}</code>
    </pre>
  );
}
