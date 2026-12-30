import { useCallback, useEffect, useRef, useState } from 'react';
import '@fontsource-variable/manrope';
import FloorShell from '../../shared/FloorShell.jsx';
import { Tabs, TabPanel } from '../../shared/Tabs.jsx';
import { currentTab } from '../../shared/tabState.js';
import { Status } from '../../shared/charts.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { AS_OF, FIGURES, TABS, TAGS } from './data.js';
import { APP_ICON } from './gallery.js';
import { Icon, Mark, Monogram } from './parts.jsx';
import LoopCue from './LoopCue.jsx';
import LoopFigure from './LoopFigure.jsx';
import Card from './Card.jsx';
import Docs from './Docs.jsx';
import Runs from './Runs.jsx';
import TestFlight from './TestFlight.jsx';
import { EMPTY } from './request.js';
import './traxii.css';

// A tab that starts lower than this share of the window is as good as out of
// sight: choosing it would change nothing the visitor can see. A phone is past
// it; a laptop, where the tab's first lines already show, is not.
const FOLD = 0.7;

// Puts a tab's first line just under the stuck tab bar when it is not already
// in plain view. A short trip is animated; a long one back up the page is not.
function settle(node, animate) {
  const line = parseFloat(getComputedStyle(node).scrollMarginTop) || 0;
  const top = node.getBoundingClientRect().top;
  if (top < line - 1) node.scrollIntoView({ block: 'start' });
  else if (top > window.innerHeight * FOLD) node.scrollIntoView({ block: 'start', behavior: animate ? 'smooth' : 'auto' });
}

// The three counts that stand under the card's one line. They are the rail's
// own key figures, picked out by name, so the header cannot say a number the
// card does not.
const figure = (label) => FIGURES.find((entry) => entry.label === label);
const CYCLES = figure('Agent cycles');
const COMMITS = figure('Commits');
const BUILDS = figure('Internal test builds');

// "Request a build" ends at the form, with the cursor in its first field where
// there is a keyboard to type with. A phone is left alone, so its keyboard
// does not jump up over the page.
function focusForm(root) {
  const first = root.querySelector('.tx-form-panel input:not([tabindex="-1"]), .tx-form-panel button');
  if (first && window.matchMedia('(hover: hover) and (pointer: fine)').matches) first.focus({ preventScroll: true });
}

// The Traxii floor. A model card for a harness: what it is, how it works, what it has
// built, and how to get on the test builds of the app it is building.
export default function Traxii() {
  const { rest, open, ride, active } = useBuilding();
  const tab = currentTab(TABS, rest);
  const reduced = useReducedMotion();

  const stage = useRef(null);
  const shown = useRef(tab);
  const wantsForm = useRef(false);
  const wantsRide = useRef(false);

  // What has been typed into the request form is kept here, above the tabs, so
  // that a look at the docs does not throw a half-written request away. It
  // goes when the visitor leaves the floor: nothing is stored.
  const [request, setRequest] = useState(EMPTY);

  // The first lesson on the Runs tab is kept here too: how far it has got and
  // whether it is on show. A look at the docs, which is where the lesson ends
  // by sending its reader, does not start it again or bring it back.
  const [lesson, setLesson] = useState({ reached: 0, shown: true });

  // The cue in the header ends at the stepper: the Runs tab at the top of the
  // window, under the stuck tab bar, with the keyboard on the first control
  // that can be pressed, which is Step. Taking the focus moves nothing; the
  // one scroll does.
  const toStepper = useCallback(() => {
    const node = stage.current;
    if (!node) return;
    node.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    const first = node.querySelector('.tx-controls button:not(:disabled)');
    if (first) first.focus({ preventScroll: true });
  }, [reduced]);

  // A tab chosen from anywhere on the page starts at its top, in view.
  useEffect(() => {
    if (shown.current === tab) return;
    shown.current = tab;
    const node = stage.current;
    if (!node) return;
    if (wantsRide.current) {
      wantsRide.current = false;
      toStepper();
      return;
    }
    settle(node, !reduced);
    if (wantsForm.current) {
      wantsForm.current = false;
      focusForm(node);
    }
  }, [tab, reduced, toStepper]);

  // An address that names a tab (a link from another floor, a reload) lands
  // on that tab's content once the visitor is standing in the room. It waits
  // for the typeface, which changes how tall the header is, and then a frame,
  // until the building has put the room at the top of its page.
  const arrived = useRef(false);
  useEffect(() => {
    if (!active || arrived.current) return undefined;
    let frame = 0;
    let gone = false;
    const land = () => {
      if (gone) return;
      frame = requestAnimationFrame(() => {
        arrived.current = true;
        if (tab !== TABS[0].id && stage.current) settle(stage.current, !reduced);
      });
    };
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(land, land);
    else land();
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
    };
  }, [active, tab, reduced]);

  const requestBuild = useCallback(() => {
    if (tab !== 'testflight') {
      wantsForm.current = true;
      open('testflight');
      return;
    }
    // Already on the tab: the form may be anywhere above or below.
    const panel = stage.current ? stage.current.querySelector('.tx-form-panel') : null;
    if (!panel) return;
    focusForm(stage.current);
    const top = panel.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * FOLD) {
      panel.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    }
  }, [tab, open, reduced]);

  const rideTheLoop = useCallback(() => {
    if (tab !== 'runs') {
      wantsRide.current = true;
      open('runs');
      return;
    }
    toStepper();
  }, [tab, open, toStepper]);

  return (
    <FloorShell className={active ? 'traxii' : 'traxii tx-doorway'}>
      <header className="tx-top">
        <div className="tx-wrap tx-top-inner">
          <p className="tx-brand">
            <Mark />
            <span className="tx-brand-name">cardstock</span>
            <span className="tx-brand-what">harness cards</span>
          </p>
          <nav className="tx-top-nav" aria-label="Elsewhere in the building">
            <button type="button" onClick={() => ride('factory')}>
              Software Factories
            </button>
            <button type="button" onClick={() => ride('dstbh')}>
              DSTBH
            </button>
          </nav>
        </div>
      </header>

      <div className="tx-head">
        <div className="tx-wrap tx-head-inner">
          {APP_ICON ? (
            <img className="tx-monogram" src={APP_ICON.src} alt={APP_ICON.alt || ''} width="56" height="56" decoding="async" />
          ) : (
            <Monogram />
          )}
          <div className="tx-head-title">
            <p className="tx-path">
              <span>zwinger</span>
              <i aria-hidden="true">/</i>
              <b>traxii</b>
              <span className="tx-private">
                <Icon name="lock" size={13} />
                private<span className="tx-private-more"> repositories</span>
              </span>
            </p>
            <h1>Traxii</h1>
          </div>
          {/* The card in one line, and the three counts that stand behind it. */}
          <div className="tx-head-point">
            <p className="tx-tagline">
              A harness first: it runs coding agents unattended and decides for itself whether their work lands.
              Then the app it builds.
            </p>
            <p className="tx-proof">
              <b>More than {CYCLES.value} cycles</b>, <b>{COMMITS.value} commits</b> and{' '}
              <b>{BUILDS.value} internal test builds</b> so far.
            </p>
          </div>
          <div className="tx-head-main">
            <ul className="tx-tags" aria-label="Tags">
              {TAGS.map((tag) => (
                <li key={tag.label} className="tx-tag" data-group={tag.group}>
                  {tag.label}
                </li>
              ))}
              <li className="tx-tag" data-group="status">
                <Status tone="warning">pre-release</Status>
              </li>
            </ul>
            <p className="tx-meta">
              <span className="tx-meta-kind">Personal project · </span>started August 2026 · figures as of {AS_OF}
            </p>
          </div>
          <div className="tx-head-actions">
            <button type="button" className="tx-btn" data-kind="primary" onClick={requestBuild}>
              Request a build
            </button>
            <button type="button" className="tx-btn" onClick={() => open('docs')}>
              Read the docs
            </button>
          </div>
          <LoopCue onRide={rideTheLoop} />
          <LoopFigure />
        </div>
      </div>

      <div className="tx-tabbar">
        <div className="tx-wrap">
          <Tabs tabs={TABS} current={tab} onSelect={open} label="Traxii" />
        </div>
      </div>

      <main className="tx-wrap tx-stage" ref={stage}>
        <TabPanel id={tab}>
          {tab === 'card' && <Card onRequest={requestBuild} />}
          {tab === 'docs' && <Docs />}
          {tab === 'runs' && <Runs lesson={lesson} onLesson={setLesson} />}
          {tab === 'testflight' && <TestFlight form={request} onForm={setRequest} />}
        </TabPanel>
      </main>
    </FloorShell>
  );
}
