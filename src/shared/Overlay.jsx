import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// A modal layer above the whole building. It is a plain element in a portal
// rather than a <dialog> so that a sheet can also be printed on its own: the
// print stylesheet hides #root and lets the overlay flow as a normal page.
export default function Overlay({ label, onClose, className = '', children }) {
  const panel = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  // Whoever had the keyboard when the overlay was asked for. It is read now,
  // while rendering: what opens an overlay often makes its own part of the
  // page inert in the same breath, and a control that turns inert has lost the
  // keyboard by the time an effect could look.
  const [opener] = useState(() => document.activeElement);

  useEffect(() => {
    const root = document.getElementById('root');
    if (root) root.inert = true;
    const node = panel.current;
    const target = node && (node.querySelector('[data-autofocus]') || node);
    if (target) target.focus({ preventScroll: true });
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close.current();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (root) root.inert = false;
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
    };
  }, [opener]);

  return createPortal(
    <div className={`overlay ${className}`}>
      <div className="overlay-backdrop" onClick={onClose} />
      <div className="overlay-panel" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={panel}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
