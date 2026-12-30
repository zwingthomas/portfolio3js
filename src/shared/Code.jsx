import { useRef } from 'react';
import { useCopy, useOverflowX } from './hooks.js';

// A block of code or terminal text with an optional title bar and copy button.
// Themed per floor through --code-bg, --code-ink, --code-line, --code-muted.
// The block is a tab stop only while it scrolls sideways, so the keyboard can
// reach what is cut off without stopping at every block that fits.
export default function Code({ title, children, copy = false, className = '', wrap = false }) {
  const [copied, doCopy] = useCopy();
  const pre = useRef(null);
  const scrolls = useOverflowX(pre);
  const text = typeof children === 'string' ? children : '';
  return (
    <div className={`code ${className}`} data-wrap={wrap || undefined}>
      {(title || copy) && (
        <div className="code-bar">
          <span className="code-title">{title}</span>
          {copy && text && (
            <button type="button" className="code-copy" onClick={() => doCopy(text)}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          )}
        </div>
      )}
      <pre
        ref={pre}
        tabIndex={scrolls ? 0 : undefined}
        role={scrolls ? 'region' : undefined}
        aria-label={scrolls ? `${title || 'Code'}, scrolls sideways` : undefined}
      >
        <code>{children}</code>
      </pre>
    </div>
  );
}
