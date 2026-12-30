import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import FloorShell from '../../shared/FloorShell.jsx';
import { useBuilding } from '../../building/context.js';
import Arrival from './Arrival.jsx';
import ConsoleSite from './ConsoleSite.jsx';
import StorySite from './StorySite.jsx';
import { CONSOLE, STORY, consolePath, readRoute, storyPath } from './route.js';
import { useConsole } from './useConsole.js';
import './record.css';
import './sites.css';
import './plate.css';
import './story.css';

// The page of the floor that is neither site: the choice between them.
const CHOICE = 'choice';

// The Track Record floor: one record, and two sites over it. The console is
// for a visitor who reads SQL: the career as five tables and a console that
// really queries them. The story is for one who does not: the same rows in
// plain words. The floor opens on the choice between them, and the address
// says which one a visitor is in (route.js).
export default function Record() {
  const { rest, open, active } = useBuilding();
  const route = useMemo(() => readRoute(rest), [rest]);
  const site = route.site ?? CHOICE;
  const [now] = useState(() => new Date());

  // A site, once visited, stays as it was left for as long as the floor does:
  // it is kept on the page, out of sight, while the visitor is in the other
  // one. So a step into the console to see the SQL behind a figure and a step
  // back finds the story with the same folds open and the lesson where it
  // stood, and the console keeps its query, its panel and its rows.
  const [kept, setKept] = useState(() => ({ [STORY]: site === STORY, [CONSOLE]: site === CONSOLE }));
  if (site !== CHOICE && !kept[site]) setKept({ ...kept, [site]: true });

  // Each site is a page of its own, and the room has one scroller for all of
  // them. A step this floor's own buttons take starts the new page at its top;
  // any other change of site (the browser's Back and Forward) returns to where
  // that page was left.
  const anchor = useRef(null);
  const titles = useRef({});
  const tops = useRef({});
  const showing = useRef(site);
  // The site a button here has just asked for.
  const asked = useRef(null);
  const go = useCallback(
    (...parts) => {
      asked.current = readRoute(parts).site ?? CHOICE;
      open(...parts);
    },
    [open],
  );
  useEffect(() => {
    const scroller = anchor.current ? anchor.current.closest('.room-scroll') : null;
    if (!scroller) return undefined;
    const onScroll = () => {
      tops.current[showing.current] = scroller.scrollTop;
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);
  useLayoutEffect(() => {
    const stepped = asked.current === site;
    asked.current = null;
    if (showing.current === site) return;
    showing.current = site;
    const scroller = anchor.current ? anchor.current.closest('.room-scroll') : null;
    if (scroller) scroller.scrollTop = stepped ? 0 : (tops.current[site] ?? 0);
    // The keyboard starts a page it was sent to from the title, as it would
    // on any new page. A page come back to is left alone.
    const title = titles.current[site];
    if (stepped && active && title) title.focus({ preventScroll: true });
  }, [site, route, active]);

  // The console's state is kept here, so it outlives a visit to the story.
  const model = useConsole(route, go);

  const bar = {
    site: route.site,
    onHome: () => go(),
    onStory: () => go(...storyPath()),
    // Back to the console as it was left: the same saved query, and whatever
    // had been typed over it.
    onConsole: () => go(...consolePath(model.at)),
  };
  const titleOf = (name) => (node) => {
    titles.current[name] = node;
  };

  return (
    <FloorShell className={`rec rec-on-${site}${active ? '' : ' rec-doorway'}`}>
      <span ref={anchor} hidden />
      {site === CHOICE && (
        <Arrival bar={bar} titleRef={titleOf(CHOICE)} onStory={bar.onStory} onConsole={bar.onConsole} />
      )}
      {kept[STORY] && (
        <div className="rec-site" hidden={site !== STORY}>
          <StorySite model={model} bar={bar} titleRef={titleOf(STORY)} now={now} />
        </div>
      )}
      {kept[CONSOLE] && (
        <div className="rec-site" hidden={site !== CONSOLE}>
          <ConsoleSite model={model} route={route} bar={bar} titleRef={titleOf(CONSOLE)} now={now} />
        </div>
      )}
    </FloorShell>
  );
}
