import { useEffect, useRef } from 'react';
import '@fontsource-variable/space-grotesk';
import FloorShell from '../../shared/FloorShell.jsx';
import { Tabs, TabPanel } from '../../shared/Tabs.jsx';
import { currentTab } from '../../shared/tabState.js';
import { useBuilding } from '../../building/context.js';
import { TABS } from './data.js';
import Overview from './Overview.jsx';
import Method from './Method.jsx';
import Registry from './Registry.jsx';
import RunOne from './RunOne.jsx';
import Backdrop from './Backdrop.jsx';
import { Arrow, RunCue } from './parts.jsx';
import './factory.css';

function Mark() {
  return (
    <svg className="fx-mark" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="6" />
      <path d="M6.5 8h6M6.5 12h11M6.5 16h8.5" />
    </svg>
  );
}

// Floor 2: the run tracker. A top bar that names the project, four tabs that
// live in the address (#/factory/method …), and one panel at a time. Only the
// overview opens with a headline; the other tabs start on their own work.
// Behind all of it lies the ground the runs descend (Backdrop.jsx).
export default function Factory() {
  const { rest, open, ride, active } = useBuilding();
  const tab = currentTab(TABS, rest);
  const overview = tab === 'overview';
  const top = useRef(null);
  const seen = useRef(tab);

  // A different tab is a different page: start it at the top. When a button
  // on the old page opened it, that button has gone with its page and taken
  // the keyboard with it; a page that names a place to arrive (data-arrive)
  // gets the keyboard there, so Tab carries on from the top of the new page.
  useEffect(() => {
    if (seen.current === tab) return;
    seen.current = tab;
    const scroller = top.current ? top.current.closest('.room-scroll') : null;
    if (!scroller) return;
    scroller.scrollTop = 0;
    const held = document.activeElement;
    if (held && held !== document.body && held !== scroller) return;
    const arrival = scroller.querySelector('.fx-main [data-arrive]');
    if (arrival) arrival.focus({ preventScroll: true });
  }, [tab]);

  return (
    <FloorShell className="fx" viz="dark">
      <Backdrop />
      <header className="fx-top" ref={top}>
        <div className="fx-top-inner">
          <p className="fx-brand">
            <Mark />
            <span className="fx-brand-owner">zwinger</span>
            <i aria-hidden="true">/</i>
            <strong>software-factories</strong>
          </p>
          <Tabs className="fx-tabs" label="Software factories" tabs={TABS} current={tab} onSelect={open} />
          <button type="button" className="fx-top-contact" onClick={() => ride('contact')}>
            Contact
          </button>
        </div>
      </header>

      <main className="fx-main" data-idle={active ? undefined : ''}>
        {overview ? (
          <div className="fx-head">
            <h1>Software factories</h1>
            {/* The takeaway first, in the floor's own words for what a factory
                does (data.js, SCOPES); then whose work it is and what it covers. */}
            <p className="fx-lede">
              <strong>A plan goes in. Tested, reviewed software comes out.</strong> I design, build and run the
              systems that let coding agents do that unattended: harnesses, SDLC orchestrators and whole software
              factories.
            </p>
            <div className="fx-actions">
              <RunCue active={active} onOpen={() => open('run')} />
              <button type="button" className="fx-button" onClick={() => open('method')}>
                Read the method <Arrow />
              </button>
            </div>
            <p className="fx-cue-note">
              A mini-game: run a small factory yourself. Its guided first run takes a couple of minutes.
            </p>
          </div>
        ) : (
          <h1 className="sr-only">Software factories</h1>
        )}

        <TabPanel id={tab} className="fx-panel">
          {tab === 'overview' && <Overview />}
          {tab === 'method' && <Method />}
          {tab === 'registry' && <Registry />}
          {tab === 'run' && <RunOne />}
        </TabPanel>
      </main>
    </FloorShell>
  );
}
