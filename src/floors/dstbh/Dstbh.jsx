import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import '@fontsource-variable/plus-jakarta-sans';
import FloorShell from '../../shared/FloorShell.jsx';
import Stage from '../../shared/stage/Stage.jsx';
import { TabPanel, Tabs } from '../../shared/Tabs.jsx';
import { currentTab } from '../../shared/tabState.js';
import { useBuilding } from '../../building/context.js';
import { FLOORS } from '../../building/floors.js';
import DocsView from './DocsView.jsx';
import LineageCue from './LineageCue.jsx';
import LineageView from './LineageView.jsx';
import PlayView from './PlayView.jsx';
import StatusView from './StatusView.jsx';
import { CYCLE_KINDS, CYCLES_OF_EVERY_CHANGE, RELEASES, ROLES } from './facts.js';
import { iconOf } from './gallery.js';
import { createGame, reduce } from './game.js';
import { Arrow, Mark, OrbitKey } from './parts.jsx';
import { scrollRoomToTop } from './scroll.js';
import { HARNESS_PARTS } from './steps.js';
import './dstbh.css';

// The figure beside the title. Every count in it is one of the floor's own.
const scene = () => import('./scene.js');
const FIGURE = {
  parts: HARNESS_PARTS.length,
  roles: ROLES.length,
  cycles: CYCLE_KINDS,
  always: CYCLES_OF_EVERY_CHANGE.length,
};

const TABS = [
  { id: 'graph', label: 'Graph' },
  { id: 'docs', label: 'Docs' },
  { id: 'status', label: 'Status' },
  { id: 'play', label: 'Play' },
];

const HEADS = {
  graph: {
    title: 'A harness that makes harnesses',
    lede: 'It copies a website, tailors a harness to it, then builds every change under that harness for a person to approve.',
  },
  docs: {
    title: 'How DSTBH works',
    lede: 'The lifecycle of a site, the ten parts of its harness, who may approve what, and what keeps an agent cycle safe to run.',
  },
  status: {
    title: 'Where DSTBH stands',
    lede: 'Fourteen releases in under a month.',
  },
  play: {
    title: 'Add a site',
    lede: 'You do not build harnesses. You run the thing that builds them: get ten sites live with nothing left waiting on a person.',
  },
};

// The business DSTBH makes possible has the floor above this one. Its number
// and name come from the building's directory, so they cannot go stale, and
// its icon from the site's gallery, once the gallery has one.
const UPSTAIRS = FLOORS.find((floor) => floor.slug === 'seventy7');
const UPSTAIRS_ICON = iconOf('seventy7');

export default function Dstbh() {
  const { rest, open, ride, active } = useBuilding();
  const tab = currentTab(TABS, rest);
  const section = tab === 'docs' ? rest[1] : undefined;
  const top = useRef(null);
  const mounted = useRef(false);

  // A new tab starts at the top, unless the address names a section of the docs.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (!section) scrollRoomToTop(top.current);
  }, [tab, section]);

  // The game is kept here, above the tabs, so a game in progress survives a
  // look at the docs or a step back into the elevator. It is paused meanwhile.
  const [game, dispatch] = useReducer(reduce, undefined, () => createGame());
  const playing = active && tab === 'play';
  useEffect(() => {
    if (!playing) dispatch({ type: 'pause' });
  }, [playing]);

  // Sites the visitor has added to the drawing beside the title. The figure
  // buds one harness off the hub for each.
  const [added, setAdded] = useState(0);
  const figure = useMemo(() => ({ ...FIGURE, added }), [added]);

  // Presses of the cue under the title. Each one walks the visitor down to the
  // lineage (LineageView does the walking).
  const [walk, setWalk] = useState(0);

  // The first lesson on the lineage is kept here, like the game: how far it
  // has got and whether it is on show. A look at the docs, which is where the
  // lesson ends by sending its reader, does not start it again or bring it back.
  const [lesson, setLesson] = useState({ reached: 0, shown: true });

  const head = HEADS[tab];
  const openTab = (id, part) => open(id === 'graph' ? undefined : id, part);

  return (
    <FloorShell className={active ? 'ds' : 'ds ds-doorway'}>
      <div className="ds-top" ref={top}>
        <div className="ds-top-inner">
          <p className="ds-brand">
            <Mark />
            <span>DSTBH</span>
            <small>site harness catalog</small>
          </p>
          <Tabs tabs={TABS} current={tab} onSelect={open} label="DSTBH views" className="ds-tabs" />
          <p className="ds-top-state">
            <span>Latest release</span>
            <code>{RELEASES.latest.version}</code>
          </p>
        </div>
      </div>

      <header className="ds-head" data-tab={tab}>
        <div className="ds-head-inner">
          <h1>{head.title}</h1>
          <div className="ds-head-tell">
            <p className="ds-lede">
              {head.lede}
              {tab === 'status' &&
                UPSTAIRS &&
                ` It makes a harness for every site it looks after, and it is what copies a venue’s website into a private preview for ${UPSTAIRS.name}, on floor ${UPSTAIRS.key}.`}
            </p>
            {tab === 'graph' && UPSTAIRS && (
              <p className="ds-lede">
                It is what lets {UPSTAIRS.name} copy a venue’s website into a private preview that looks the same.
              </p>
            )}
            {/* Three things to leave with, each said in full further down the floor. */}
            {tab === 'graph' && (
              <p className="ds-point">
                <b>{RELEASES.total} releases</b> in under a month. <b>One harness</b> for every site it looks after.{' '}
                <b>Nobody</b> approves their own request.
              </p>
            )}
          </div>
          {tab === 'graph' && (
            <div className="ds-hero-do">
              <button type="button" className="ds-button" onClick={() => setAdded((count) => count + 1)}>
                Add a site
              </button>
              {UPSTAIRS && (
                <button type="button" className="ds-button ds-button-quiet" onClick={() => ride(UPSTAIRS.slug)}>
                  {UPSTAIRS_ICON && (
                    <img className="ds-button-icon" src={UPSTAIRS_ICON.src} alt="" width="20" height="20" />
                  )}
                  Ride up to floor {UPSTAIRS.key}
                  <span className="sr-only">, {UPSTAIRS.name}</span>
                  <Arrow />
                </button>
              )}
              <p className="ds-hero-live" aria-live="polite">
                {added === 0 ? (
                  'It adds one to the drawing.'
                ) : (
                  <>
                    {added} added to the drawing.{' '}
                    <button type="button" className="ds-textlink" onClick={() => open('play')}>
                      Now run ten of them, as a game
                    </button>
                  </>
                )}
              </p>
            </div>
          )}
          {tab === 'graph' && <LineageCue onWalk={() => setWalk((count) => count + 1)} />}
          {tab === 'graph' && (
            <div className="ds-orbit">
              <Stage
                className="ds-orbit-stage"
                load={scene}
                params={figure}
                label="DSTBH drawn as a hub of three rings. Around it, one small copy of its ten-part ring for each site. Dots that stand for changes leave a site, go round the hub, and wait at a circle on the way back until they are approved. Further out, fainter rings stand for harnesses that are not made yet. Adding a site makes one of them."
              />
              <div className="ds-orbit-note">
                <OrbitKey />
                <p>
                  An illustration of the design, not live data. The hub: {FIGURE.parts} parts, {FIGURE.roles}{' '}
                  roles, {FIGURE.cycles} kinds of cycle. Every site gets the same {FIGURE.parts} parts and never the
                  same harness.
                </p>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="ds-main">
        <TabPanel id={tab} className="ds-panel">
          {tab === 'graph' && <LineageView walk={walk} onTab={openTab} lesson={lesson} onLesson={setLesson} />}
          {tab === 'docs' && (
            <DocsView
              section={section}
              active={active}
              onSection={(id) => open('docs', id)}
              onTab={openTab}
              onRide={ride}
            />
          )}
          {tab === 'status' && <StatusView onTab={openTab} onRide={ride} />}
          {tab === 'play' && <PlayView active={active} game={game} dispatch={dispatch} />}
        </TabPanel>
      </main>
    </FloorShell>
  );
}
