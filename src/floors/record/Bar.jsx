import { Status } from '../../shared/charts.jsx';
import { DatabaseIcon } from './icons.jsx';
import { CONSOLE, STORY } from './route.js';

// The floor's bar, the same on both sites: the name of the record (which goes
// back to the choice between them), the jumps of the page under it, and the
// switch from one site to the other.
//
//   jumps: [{ label, onPress }]      places on the page below
export default function Bar({ site, barRef, jumps = [], onHome, onStory, onConsole }) {
  return (
    <header className="rec-bar" ref={barRef} data-site={site ?? undefined}>
      <div className="rec-bar-inner">
        <p className="rec-brand">
          <button
            type="button"
            className="rec-brand-home"
            onClick={onHome}
            aria-label="zwinger.record: the choice between the story and the console"
          >
            <DatabaseIcon />
            <span>
              zwinger<b>.</b>record
            </span>
          </button>
          {site && <span className="rec-brand-crumb">{site}</span>}
        </p>
        <Status tone="good" className="rec-conn">
          <span className="rec-conn-long">Connected, </span>read-only
        </Status>
        {(jumps.length > 0 || site) && (
          <div className="rec-bar-end">
            {jumps.length > 0 && (
              <nav className="rec-bar-nav" aria-label="On this page">
                {jumps.map((jump) => (
                  <button key={jump.label} type="button" className="rec-bar-jump" onClick={jump.onPress}>
                    {jump.label}
                  </button>
                ))}
              </nav>
            )}
            {site && (
              <nav className="rec-switch" aria-label="The two sites of this floor">
                <button type="button" aria-current={site === STORY ? 'page' : undefined} onClick={onStory}>
                  Story
                </button>
                <button type="button" aria-current={site === CONSOLE ? 'page' : undefined} onClick={onConsole}>
                  Console
                </button>
              </nav>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
