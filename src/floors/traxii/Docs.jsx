import { useEffect, useRef } from 'react';
import { useBuilding } from '../../building/context.js';
import { DOC_GROUPS, DOC_SECTIONS } from './data.js';
import { Icon } from './parts.jsx';
import DocSection from './DocSection.jsx';

// The Docs tab. One section per address (#/traxii/docs/gate), with the list of
// sections beside it on a wide screen and a menu above it on a narrow one.
export default function Docs() {
  const { rest, open } = useBuilding();
  const found = DOC_SECTIONS.findIndex((section) => section.id === rest[1]);
  const index = found < 0 ? 0 : found;
  const section = DOC_SECTIONS[index];
  const previous = DOC_SECTIONS[index - 1];
  const next = DOC_SECTIONS[index + 1];
  const go = (id) => open('docs', id === DOC_SECTIONS[0].id ? undefined : id);

  // A new section starts at its top, but only if the reader had scrolled past
  // it: with the header still in view there is nothing to correct.
  const top = useRef(null);
  const shown = useRef(section.id);
  useEffect(() => {
    if (shown.current === section.id) return;
    shown.current = section.id;
    const node = top.current;
    if (!node) return;
    const line = parseFloat(getComputedStyle(node).scrollMarginTop) || 0;
    if (node.getBoundingClientRect().top < line - 1) node.scrollIntoView({ block: 'start' });
  }, [section.id]);

  return (
    <div className="tx-docs" ref={top}>
      <nav className="tx-docnav" aria-label="Documentation sections">
        {DOC_GROUPS.map((group) => (
          <div key={group.title} className="tx-docnav-group">
            <p>{group.title}</p>
            <ul>
              {group.sections.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-current={entry.id === section.id ? 'page' : undefined}
                    onClick={() => go(entry.id)}
                  >
                    {entry.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <label className="tx-docselect">
        <span>Section</span>
        <select value={section.id} onChange={(event) => go(event.target.value)}>
          {DOC_GROUPS.map((group) => (
            <optgroup key={group.title} label={group.title}>
              {group.sections.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <article className="tx-prose tx-doc" key={section.id}>
        <DocSection id={section.id} go={go} />

        <footer className="tx-doc-pager">
          {previous ? (
            <button type="button" className="tx-pager" data-side="previous" onClick={() => go(previous.id)}>
              <Icon name="back" />
              <span>
                <small>Previous</small>
                {previous.title}
              </span>
            </button>
          ) : (
            <span />
          )}
          {next && (
            <button type="button" className="tx-pager" data-side="next" onClick={() => go(next.id)}>
              <span>
                <small>Next</small>
                {next.title}
              </span>
              <Icon name="arrow" />
            </button>
          )}
        </footer>
      </article>
    </div>
  );
}
