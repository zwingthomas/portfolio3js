import { useEffect, useRef, useState } from 'react';
import { ChevronIcon } from './icons.jsx';

// A long table, folded away under one line until it is wanted. `open` opens it
// from outside (the address asked for it); after that the visitor is in charge.
// So the fold is the browser's own <details>, left to itself: `open` is acted
// on when it turns true and is never written back. Kept in step with the
// address instead, the fold would shut the moment the address moved on, under
// a visitor who was reading it, and pull everything below it up the page while
// the page was scrolling to one of those parts.
// `children` may be a function, called only while the fold is open, for
// contents that are not worth building until then.
export default function Fold({ title, meta, open = false, children }) {
  const fold = useRef(null);
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open && fold.current) fold.current.open = true;
  }, [open]);
  return (
    <details className="mr-fold" ref={fold} onToggle={(event) => setShown(event.currentTarget.open)}>
      <summary>
        <ChevronIcon className="mr-step-chevron" />
        <span className="mr-fold-title">{title}</span>
        {meta && <span className="mr-fold-meta">{meta}</span>}
      </summary>
      <div className="mr-fold-body">{typeof children === 'function' ? (shown || open) && children() : children}</div>
    </details>
  );
}
