import {
  createElement,
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { FLOORS, FLOOR_COUNT, LOBBY_INDEX, floorHref, preloadFloor, schemeOf } from './floors.js';
import { warmCab } from './cabWarm.js';
import { DOOR_FRAME, cameraAt, measureCab } from './geometry.js';
import { createLift } from './lift.js';
import { createSpinMeter } from './spin.js';
import { createRide } from './ride.js';
import { createHaptics } from './haptics.js';
import { attachPullback } from './pullback.js';
import { BuildingContext, RoomVisibleContext } from './context.js';
import { closeSheet, href, openSheet, parseRoute, pushRoute, useHash } from '../shared/route.js';
import Cab from './Cab.jsx';
import Dock from './Dock.jsx';
import Directory from './Directory.jsx';
import Overlay from '../shared/Overlay.jsx';
import './cab.css';

const ResumeDesk = lazy(() => import('../resume/ResumeDesk.jsx'));
// One lazily fetched page per floor. React keeps a page that failed to arrive
// failed for good, so asking again (see RoomBoundary) means a fresh one.
const ROOMS = FLOORS.map((floor, index) => lazy(() => preloadFloor(index)));
const askAgain = (index) => {
  ROOMS[index] = lazy(() => preloadFloor(index));
};
// How many times a floor that did not arrive is asked for again unprompted,
// and how long to wait before each, in milliseconds.
const RETRIES = [1500, 4000];
const NO_REST = [];
// How long after a scroll has carried the visitor out of a room a scroll the
// other way still walks them back in, in milliseconds.
const RETURN_WINDOW = 8000;
// A finger drawn up or down the cab turns the lever. How far it has to go
// before it is a swipe and not a tap, and how far it goes to a notch, in
// pixels: a short flick is a floor or two, the length of a phone most of them.
const SWIPE_SLOP = 10;
const SWIPE_NOTCH = 54;

const CAB_THEME = '#35271f';
const HOME_TITLE = 'Thomas Zwinger · software factories, agent harnesses, and the elevator they live in';

function readViewport() {
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    fontSize: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
    // How many device pixels to a CSS pixel. It is not used to lay the cab
    // out; it is here so the cab's photograph is painted again when it changes.
    density: window.devicePixelRatio || 1,
  };
}

function useViewport() {
  const [viewport, setViewport] = useState(readViewport);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setViewport((previous) => {
          const next = readViewport();
          const same =
            previous.width === next.width &&
            previous.height === next.height &&
            previous.fontSize === next.fontSize &&
            previous.density === next.density;
          return same ? previous : next;
        });
      });
    };
    // A window dragged to a screen of another pixel density keeps its size, so
    // no resize is reported. A media query for the density of the moment says
    // when it stops being true; it is asked again for each new density.
    let density = null;
    const onDensity = () => {
      if (density) density.removeEventListener('change', onDensity);
      density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      density.addEventListener('change', onDensity);
      update();
    };
    onDensity();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      cancelAnimationFrame(frame);
      if (density) density.removeEventListener('change', onDensity);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return viewport;
}

const motionQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)');

// A floor's page can fail to arrive: a connection that drops for a moment, or
// a visit left open across a new release. The failure stops here. The page is
// asked for again by itself a couple of times, since most such failures pass,
// and after that the visitor can ask, or reload. `tries` is how many times it
// has been asked for again already; the building remounts this with a new key
// for each, so `failed` starts false every time.
class RoomBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
    this.timer = 0;
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    const wait = RETRIES[this.props.tries];
    if (wait !== undefined) this.timer = setTimeout(this.props.onRetry, wait);
  }

  componentWillUnmount() {
    clearTimeout(this.timer);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { floor, tries, onRetry } = this.props;
    if (tries < RETRIES.length) {
      return (
        <div className="room-notice" aria-busy="true">
          <p>
            {floor.key} · {floor.name}
          </p>
        </div>
      );
    }
    return (
      <div className="room-notice" role="alert">
        <p>The {floor.name} floor did not load.</p>
        <button type="button" onClick={onRetry}>
          Try again
        </button>
        <button type="button" onClick={() => window.location.reload()}>
          Reload the building
        </button>
      </div>
    );
  }
}

// The résumé desk is fetched when it is first asked for, like a floor. If
// that fails (a visit left open across a new release, a dropped connection)
// the failure stops here and says so, instead of taking the building with it.
class SheetBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Overlay label="Résumé desk" onClose={this.props.onClose} className="overlay-notice">
        <div className="sheet-notice" role="alert">
          <p>The résumé desk did not load.</p>
          <div className="sheet-notice-actions">
            <button type="button" onClick={() => window.location.reload()} data-autofocus>
              Reload the building
            </button>
            <button type="button" onClick={this.props.onClose}>
              Close
            </button>
          </div>
        </div>
      </Overlay>
    );
  }
}

// Shown only if the desk is slow to arrive (see .sheet-loading in cab.css).
function SheetLoading() {
  return (
    <p className="sheet-loading" role="status">
      Opening the résumé desk…
    </p>
  );
}

function RoomLoading({ floor }) {
  return (
    <div className="room-notice" aria-busy="true">
      <p>
        {floor.key} · {floor.name}
      </p>
    </div>
  );
}

export default function Building() {
  const viewport = useViewport();
  const geometry = useMemo(
    () => measureCab(viewport.width, viewport.height, viewport.fontSize),
    [viewport],
  );
  const native = geometry.layout === 'native';

  const hash = useHash();
  const route = useMemo(() => parseRoute(hash), [hash]);
  // Where the visitor is in the building. A sheet (the résumé desk) is laid
  // over that place, so it never moves the lift.
  const [place, setPlace] = useState(() =>
    route.kind === 'sheet' ? { kind: 'cab', rest: [] } : route,
  );
  if (route.kind !== 'sheet' && route !== place) setPlace(route);

  const [lift] = useState(() =>
    createLift({
      floorCount: FLOOR_COUNT,
      initialFloor: place.kind === 'floor' ? place.index : LOBBY_INDEX,
      initialInside: place.kind === 'floor',
      preload: preloadFloor,
      reducedMotion: () => motionQuery().matches,
    }),
  );
  const snapshot = useSyncExternalStore(lift.subscribe, lift.getSnapshot);
  const floor = FLOORS[snapshot.floor];
  // What the address said after this floor's name while the visitor was in the
  // room, remembered for as long as the lift stays on the floor.
  const [left, setLeft] = useState({ floor: -1, key: '' });
  const routed = place.kind === 'floor' && place.index === snapshot.floor;
  const routedKey = routed ? place.rest.join('/') : '';
  if (routed) {
    if (left.floor !== snapshot.floor || left.key !== routedKey) setLeft({ floor: snapshot.floor, key: routedKey });
  } else if (left.floor !== -1 && left.floor !== snapshot.floor) {
    setLeft({ floor: -1, key: '' });
  }
  // Scrolling past the end of a floor pulls the camera back towards the cab
  // by hand (phase `pull`). The visitor is still in the room for everything a
  // floor cares about; only the furniture that floats over it steps aside.
  const pulling = snapshot.phase === 'pull';
  const inRoom = snapshot.phase === 'floor' || pulling;

  const [directory, setDirectory] = useState(false);
  const [express, setExpress] = useState(false);
  const cabRef = useRef(null);
  const shaftRef = useRef(null);
  const roomRef = useRef(null);
  const scrollRef = useRef(null);
  // True while the page should stay pinned to its end as the room changes
  // height around it (a pull, the move that finishes it, and the walk back
  // into a room that was left from the end of its page).
  const pinned = useRef(false);
  // What the address says after the floor's name, for the camera to read.
  const resting = useRef('');
  // What is left of the scroll that pulled the visitor out must not turn the
  // lever. The cab's wheel stays shut until the wheel itself has been still
  // for a moment, judged by when each event happened and not by when a busy
  // page got round to it.
  const wheelGate = useRef({ shut: false, last: 0 });
  // The floor a scroll has just carried the visitor out of, and until when
  // scrolling the other way still means "back in" (see onWheel).
  const leftBy = useRef({ floor: -1, until: 0 });
  const [meter] = useState(() => createSpinMeter(FLOOR_COUNT));
  const spin = useRef({ showing: false, fade: 0, goal: -1 });
  const wheel = useRef({ lever: 0, timer: 0, active: false });
  // How a ride feels (ride.js), and what a phone adds to that (haptics.js).
  const [feel] = useState(createRide);
  const [haptics] = useState(() => createHaptics());
  // The visitor has asked for less motion: the cab does not lean or tick.
  const calm = useRef(false);
  // The cab's photograph is on screen (Cab.jsx says when).
  const [painted, setPainted] = useState(false);
  // The mark under the wheel that shows what a scroll or a swipe does here. It
  // comes up when the visitor first stands in the cab with the doors open,
  // and goes for good the first time they choose a floor by any means. Nothing
  // is kept between visits: every load starts with it.
  const [hint, setHint] = useState(false);
  const chosen = useRef(false);
  const swipe = useRef(null);

  const sheetOpen = route.kind === 'sheet';
  const covered = sheetOpen || directory;

  // Reduced motion turns every move into a cut; so does the tiny-screen layout.
  useEffect(() => {
    const query = motionQuery();
    const apply = () => {
      lift.setStill(query.matches || native);
      calm.current = query.matches || native;
      haptics.setQuiet(query.matches);
      if (calm.current) feel.rest();
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [lift, native, haptics, feel]);

  useEffect(() => () => haptics.dispose(), [haptics]);

  // The feel of a ride. The lift is watched, never steered: when the car sets
  // off, passes a floor, lands, or the doors meet, the cab is told (and so is
  // the phone in the visitor's hand), and for as long as the cab is still
  // answering, the few pixels it has moved are written to it. The room behind
  // the doors moves with it, so nothing slips in the doorway as they open.
  useEffect(() => {
    if (native) return undefined;
    feel.size(geometry.height);
    let frame = 0;
    const write = () => {
      frame = 0;
      // The feel of a ride belongs to the cab. A visitor who is through the
      // doorway, or on the way through it, is standing on a page, and a page
      // does not sway: a ride finished in a hurry lands them there at once.
      if (lift.values.cam < 1) feel.rest();
      const at = feel.at(performance.now());
      const value = at.live ? `${at.x.toFixed(2)}px ${at.y.toFixed(2)}px` : '';
      if (cabRef.current) cabRef.current.style.translate = value;
      if (roomRef.current) roomRef.current.style.translate = value;
      if (at.live) frame = requestAnimationFrame(write);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(write);
    };
    // Where this ride has got to: not on one, under way, or landed and waiting
    // for the lift to say so.
    let leg = 'idle';
    let car = Math.round(lift.values.car);
    let door = lift.values.door;
    let notch = Math.round(lift.values.lever);
    const stop = lift.onFrame((state) => {
      const now = performance.now();
      const turned = Math.round(state.lever);
      if (turned !== notch) {
        notch = turned;
        // A notch under a hand is a tick. The lever also turns by itself on
        // a ride, and then the floors going by say all there is to say.
        if (lift.holding && !calm.current) haptics.notch(now);
      }
      if (calm.current) {
        leg = 'idle';
        door = state.door;
        return;
      }
      if (state.phase !== 'travel') {
        leg = 'idle';
      } else {
        if (leg === 'idle') {
          leg = 'going';
          car = Math.round(state.car);
          feel.depart(now, state.heading);
          haptics.depart();
          wake();
        }
        if (leg === 'going') {
          const at = Math.round(state.car);
          if (state.car === state.floor) {
            leg = 'landed';
            feel.arrive(now);
            haptics.arrive();
          } else if (at !== car) {
            car = at;
            if (at !== state.floor) {
              feel.pass(now);
              haptics.pass();
            }
          }
        }
      }
      if (state.door === 0 && door > 0) {
        feel.knock(now);
        haptics.doors();
        wake();
      }
      door = state.door;
    });
    const cab = cabRef.current;
    const room = roomRef.current;
    return () => {
      stop();
      cancelAnimationFrame(frame);
      if (cab) cab.style.translate = '';
      if (room) room.style.translate = '';
    };
  }, [geometry.height, lift, native, feel, haptics]);

  // The address moved (a link, Back, Forward): send the lift after it.
  useEffect(() => {
    if (place.kind === 'floor') lift.visit(place.index);
    else if (lift.goal.inside) lift.recall();
  }, [place, lift]);

  // The lift moved (the lever, the doorway, the dock): bring the address along.
  useEffect(() => {
    if (sheetOpen) return;
    const live = lift.getSnapshot();
    if (!live.inside) {
      if (place.kind === 'floor') pushRoute('#/');
      return;
    }
    if (live.phase !== 'floor' || live.floor !== live.goal) return;
    if (place.kind !== 'floor' || place.index !== live.floor) {
      // Stepping back in returns to the page the doors were left open on.
      const again = left.floor === live.floor && left.key ? left.key.split('/') : NO_REST;
      pushRoute(floorHref(FLOORS[live.floor].slug, ...again));
    }
  }, [snapshot, place, sheetOpen, lift, left]);

  // Camera: the cab scales up through the doorway while the room behind it
  // grows to fill the opening, and the two stay registered the whole way.
  useEffect(() => {
    const place = (room, view) => {
      room.style.transform = `translate(${view.room.x}px, ${view.room.y}px) scale(${view.room.scale})`;
      room.style.height = `${view.room.height}px`;
    };
    // The room grows taller as the camera backs away. A page that was at its
    // end stays at its end, so nothing slides while the cab closes round it.
    const pin = () => {
      const scroller = scrollRef.current;
      if (pinned.current && scroller) scroller.scrollTop = scroller.scrollHeight;
    };
    // Where the page stood when the visitor last stood in the room, so that
    // stepping back in puts it exactly there. Seen from the cab a room is
    // taller than the window, and a page near its end is pushed up to fit:
    // left to itself it comes back wherever the browser happens to leave it.
    // `end` says the page was at its end, which is where a scroll out of the
    // room always leaves from; then it is simply kept at its end all the way
    // in. `back` is the way back for a page that was near its end and not at
    // it: from where the cab left it to where it stood.
    let stood = null;
    let back = null;
    let before = lift.values.phase;
    const follow = (state) => {
      const scroller = scrollRef.current;
      if (state.phase !== before) {
        const from = before;
        before = state.phase;
        if (!scroller) return;
        const spare = scroller.scrollHeight - scroller.clientHeight;
        if (from === 'floor' && (state.phase === 'pull' || state.phase === 'pullback')) {
          stood = { floor: state.floor, rest: resting.current, top: scroller.scrollTop, end: spare > 4 && spare - scroller.scrollTop < 4 };
        } else if (state.phase === 'advance') {
          // Walking in, from the cab or from part-way out after a change of
          // mind. (No frame is drawn while the lift stands with its doors
          // open, so `from` may still read `pullback` here.)
          back = null;
          if (stood && stood.floor === state.floor && stood.rest === resting.current) {
            if (stood.end) pinned.current = true;
            else if (Math.abs(stood.top - scroller.scrollTop) > 1) {
              back = { from: scroller.scrollTop, to: stood.top, cam: Math.max(state.cam, 0.001) };
            }
          }
        } else if (state.phase === 'travel') {
          stood = null;
        }
      }
    };
    // Called once the room has its size for this frame.
    const hold = (state) => {
      pin();
      // Standing still again: the page is let go of. (The effect further down
      // does the same when React hears of the phase; a pull undone by hand in
      // one go can come and go between two of its renders.)
      if (state.phase === 'floor' || state.phase === 'open' || state.phase === 'parked') pinned.current = false;
      const scroller = scrollRef.current;
      if (!back || !scroller) return;
      if (state.phase === 'advance' || state.phase === 'floor') {
        // As far along as the camera is on its way in from where it started.
        const along = Math.min(1, Math.max(0, 1 - state.cam / back.cam));
        scroller.scrollTop = back.from + (back.to - back.from) * along;
      }
      if (state.phase !== 'advance') back = null;
    };
    // The width of the page's scrollbar track, where the bar takes room.
    let gutter = 0;
    const track = () => {
      const scroller = scrollRef.current;
      return scroller ? Math.max(0, scroller.offsetWidth - scroller.clientWidth) : 0;
    };
    const apply = (state) => {
      const cab = cabRef.current;
      const room = roomRef.current;
      if (!room) return;
      follow(state);
      gutter = track();
      // While the camera moves, the page keeps the picture it has and that is
      // scaled, instead of the page being drawn again at every size on the way
      // (see .room-scroll[data-poised] in cab.css). Standing in the cab it is
      // let go, so the page in the doorway is drawn sharp at that size. In a
      // room, the effect that watches the end of the page decides.
      const scroller = scrollRef.current;
      if (scroller && !native) {
        const moving = state.phase === 'pull' || state.phase === 'pullback' || state.phase === 'advance';
        if (moving) {
          if (!('poised' in scroller.dataset)) scroller.dataset.poised = '';
        } else if (state.phase !== 'floor' && 'poised' in scroller.dataset) {
          delete scroller.dataset.poised;
        }
      }
      if (native || !cab) {
        room.style.transform = '';
        room.style.height = '';
        room.style.visibility = state.cam <= 0 ? '' : 'hidden';
        return;
      }
      if (state.cam <= 0) {
        // In a room the cab is not taken away but stood behind the page, at
        // the size it has when you stand in it, where the page covers it. It
        // keeps the one picture of itself it was drawn with (see .cab in
        // cab.css), so when a scroll brings it back there is nothing to draw:
        // that picture is scaled. Taken away and brought back, it would first
        // be drawn at the size it comes back at, far too large, and then
        // again at every size on the way out.
        cab.style.transform = '';
        cab.style.zIndex = '0';
        room.style.transform = '';
        room.style.height = '';
        room.style.visibility = '';
        hold(state);
        return;
      }
      cab.style.zIndex = '';
      const door = FLOORS[state.floor].door || DOOR_FRAME;
      const view = cameraAt(geometry, state.cam, gutter ? { ...door, gutter } : door);
      cab.style.transform =
        state.cam >= 1 ? '' : `translate(${view.cab.x}px, ${view.cab.y}px) scale(${view.cab.scale})`;
      place(room, view);
      room.style.visibility = state.cam >= 1 && state.door <= 0 ? 'hidden' : '';
      hold(state);
    };
    const stop = lift.onFrame(apply);
    // A page's scrollbar arrives with the page, which can be after the doors
    // have opened on it and the lift has stopped reporting frames.
    const scroller = scrollRef.current;
    const watch =
      scroller && typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            if (track() !== gutter) apply(lift.values);
          })
        : null;
    if (watch) watch.observe(scroller);
    return () => {
      stop();
      if (watch) watch.disconnect();
    };
  }, [geometry, lift, native]);

  // Scrolling past the end of a floor: see pullback.js.
  const runway = !native && snapshot.inside && inRoom && !(sheetOpen || directory);
  useEffect(() => {
    const shaft = shaftRef.current;
    if (!runway || !shaft) return undefined;
    return attachPullback({
      shaft,
      lift,
      onPull: (cam) => {
        if (cam > 0) pinned.current = true;
      },
      onLeave: () => {
        wheelGate.current = { shut: true, last: performance.now() };
        leftBy.current = { floor: lift.goal.floor, until: performance.now() + RETURN_WINDOW };
      },
    });
  }, [runway, lift]);

  // Nearing the end of a page, where one more scroll would bring the cab back:
  // have its pictures ready (see cabWarm.js) and the page poised to be scaled
  // (see the camera, above). Further up the page it is let go again.
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!runway || !scroller) return undefined;
    let asked = 0;
    const look = () => {
      asked = 0;
      const left = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      if (left < scroller.clientHeight * 1.5) {
        warmCab();
        if (!('poised' in scroller.dataset)) scroller.dataset.poised = '';
      } else if (left > scroller.clientHeight * 2.5 && 'poised' in scroller.dataset) {
        delete scroller.dataset.poised;
      }
    };
    const onScroll = () => {
      if (!asked) asked = requestAnimationFrame(look);
    };
    look();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    // The page also gets longer without a scroll: when the floor finishes
    // loading, when a tab is changed or a fold opened. Look again then.
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(onScroll) : null;
    const watch = () => {
      if (!sizes) return;
      sizes.disconnect();
      for (const child of scroller.children) sizes.observe(child);
    };
    const kids = typeof MutationObserver === 'function' ? new MutationObserver(watch) : null;
    watch();
    if (kids) kids.observe(scroller, { childList: true });
    return () => {
      cancelAnimationFrame(asked);
      scroller.removeEventListener('scroll', onScroll);
      if (sizes) sizes.disconnect();
      if (kids) kids.disconnect();
    };
  }, [runway, snapshot.floor]);

  // The page is let go of once the visitor is standing still again, in the
  // room or in the cab.
  useEffect(() => {
    if (snapshot.phase === 'floor' || snapshot.phase === 'open' || snapshot.phase === 'parked') {
      pinned.current = false;
    }
    const scroller = scrollRef.current;
    if (scroller && (snapshot.phase === 'open' || snapshot.phase === 'parked') && 'poised' in scroller.dataset) {
      delete scroller.dataset.poised;
    }
  }, [snapshot.phase]);

  // A new floor always starts at the top of its page.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [snapshot.floor]);

  // Keyboard focus follows the visitor through the doorway and back. During a
  // pull it rests on the shaft, so the keys that scroll keep working on it;
  // unless the visitor is in the middle of something on the page (typing in a
  // field, say), which keeps the keyboard: a scroll that only just spills
  // past the end of a page must not take the caret away.
  const wasInRoom = useRef(inRoom);
  useEffect(() => {
    if (pulling) {
      const held = document.activeElement;
      const page = scrollRef.current;
      const busy = Boolean(held && page && held !== page && page.contains(held));
      if (!busy && shaftRef.current) shaftRef.current.focus({ preventScroll: true });
      return;
    }
    const arrived = wasInRoom.current !== inRoom;
    wasInRoom.current = inRoom;
    if (inRoom) {
      const held = document.activeElement;
      if (arrived || held === shaftRef.current || held === document.body) {
        if (scrollRef.current) scrollRef.current.focus({ preventScroll: true });
      }
    } else if (arrived && cabRef.current) {
      const lever = cabRef.current.querySelector('[data-rest]');
      if (lever) lever.focus({ preventScroll: true });
    }
  }, [inRoom, pulling]);

  // A sheet or the directory hands the keyboard back to whatever opened it.
  // When that is gone (the express notice, a link typed into the address bar),
  // the keyboard goes to where the visitor is standing.
  const wasCovered = useRef(covered);
  useEffect(() => {
    const uncovered = wasCovered.current && !covered;
    wasCovered.current = covered;
    if (!uncovered) return;
    const held = document.activeElement;
    if (held && held !== document.body) return;
    const lever = cabRef.current ? cabRef.current.querySelector('[data-rest]') : null;
    const next = inRoom ? scrollRef.current : lever;
    if (next) next.focus({ preventScroll: true });
  }, [covered, inRoom]);

  useEffect(() => {
    document.title = inRoom ? `${floor.name} · Thomas Zwinger` : HOME_TITLE;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', inRoom ? floor.theme : CAB_THEME);
  }, [inRoom, floor]);

  // Arriving in the cab, on every load: the lever takes one turn of the wheel,
  // the roller reading through every floor as it goes, and then the doors open
  // by themselves, so the page behind them shows what the elevator is for.
  // The turn waits for the cab's photograph, and not for long. Where the lift
  // will not turn (motion is off, the plain layout, a visitor already at the
  // lever), the doors simply open after a beat, as they always did.
  const welcomed = useRef(false);
  useEffect(() => {
    if (welcomed.current || lift.goal.inside) return undefined;
    const open = () => {
      if (!lift.goal.inside && !lift.goal.open && !lift.holding) lift.select(lift.goal.floor);
    };
    let after = 0;
    const begin = () => {
      welcomed.current = true;
      // The doors are asked for at once and wait their turn behind the lever.
      if (!native && lift.greet()) open();
      else after = setTimeout(open, native ? 0 : 650);
    };
    const timer = setTimeout(begin, native ? 1150 : painted ? 420 : 2600);
    return () => {
      clearTimeout(timer);
      clearTimeout(after);
    };
  }, [lift, native, painted]);

  // The mark under the wheel (see `hint`, above).
  useEffect(() => {
    if (!chosen.current && snapshot.phase === 'open' && !covered) setHint(true);
  }, [snapshot.phase, covered]);
  const firstGoal = useRef(snapshot.goal);
  useEffect(() => {
    if (chosen.current || snapshot.goal === firstGoal.current) return;
    chosen.current = true;
    setHint(false);
  }, [snapshot.goal]);

  // How far along a spin is, for the flag that drops over the roller. It only
  // comes all the way down once the express has actually been called.
  const showSpin = useCallback((level) => {
    const cab = cabRef.current;
    if (cab) cab.style.setProperty('--spin', (level * 0.82).toFixed(3));
  }, []);

  const callExpress = useCallback(() => {
    const record = spin.current;
    record.showing = true;
    clearTimeout(record.fade);
    clearTimeout(wheel.current.timer);
    wheel.current.active = false;
    meter.reset();
    showSpin(0);
    // The lever was let fly: bring it back to the floor the car is on.
    lift.settle();
    // Where the lift is headed as the notice goes up (see the effect below).
    record.goal = lift.goal.floor;
    setExpress(true);
  }, [lift, meter, showSpin]);

  // `notches` is signed: how far the lever just turned, by hand or by wheel.
  const noteSpin = useCallback(
    (notches) => {
      const record = spin.current;
      if (record.showing || !notches) return;
      const now = performance.now();
      if (meter.turn(now, notches)) {
        callExpress();
        return;
      }
      showSpin(meter.level(now));
      clearTimeout(record.fade);
      record.fade = setTimeout(() => showSpin(0), 260);
    },
    [meter, callExpress, showSpin],
  );

  // A fresh press of an arrow key, -1 or 1: the keyboard's way to the same door.
  const notePress = useCallback(
    (sign) => {
      if (spin.current.showing) return;
      if (meter.press(performance.now(), sign)) callExpress();
    },
    [meter, callExpress],
  );

  const closeExpress = useCallback(() => {
    spin.current.showing = false;
    meter.reset();
    // The notice took the keyboard when it appeared. Hand it to the lever
    // before the notice goes, or it is left on nothing.
    const held = document.activeElement;
    if (held && held.closest && held.closest('.express') && cabRef.current) {
      const lever = cabRef.current.querySelector('[data-rest]');
      if (lever) lever.focus({ preventScroll: true });
    }
    setExpress(false);
  }, [meter]);

  // Choosing another floor or walking in is an answer to the notice: it comes
  // down by itself, so it is not still hanging there when the visitor comes
  // back. (The ride the lift was already on when the express was called does
  // not count: ten presses of an arrow key call it in the middle of one.)
  useEffect(() => {
    if (express && (snapshot.inside || snapshot.goal !== spin.current.goal)) closeExpress();
  }, [express, snapshot.inside, snapshot.goal, closeExpress]);

  const openResume = useCallback(
    (variant) => {
      closeExpress();
      setDirectory(false);
      openSheet(href('resume', variant));
    },
    [closeExpress],
  );

  const ride = useCallback(
    (slug, ...rest) => {
      setDirectory(false);
      closeExpress();
      pushRoute(href(slug, ...rest));
    },
    [closeExpress],
  );

  // Scrolling in the cab turns the lever, one notch per click of the wheel.
  const onWheel = useCallback(
    (event) => {
      // With Control held (or a pinch on a trackpad, which arrives the same
      // way) the wheel zooms the page. It is not the lever's.
      if (event.ctrlKey || event.metaKey) return;
      // What is left of a scroll that carried the visitor out of a room must
      // not turn the lever: wait until the wheel has been still for a moment.
      const gate = wheelGate.current;
      if (gate.shut) {
        const still = event.timeStamp - gate.last;
        gate.last = event.timeStamp;
        if (still < 220) return;
        gate.shut = false;
      }
      if (covered || lift.values.cam < 1 || lift.values.phase === 'travel') return;
      // The express notice is up: what is left of the spin is spent.
      if (spin.current.showing) return;
      const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? 320 : 1;
      const delta = (Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX) * unit;
      if (!delta) return;
      // A visitor who scrolled down out of a room and now scrolls up means to
      // go back the way they came, not to ride down a floor. The first scroll
      // after leaving decides it: up walks back in, down is the lever again.
      const came = leftBy.current;
      if (came.floor >= 0) {
        leftBy.current = { floor: -1, until: 0 };
        const stillThere =
          performance.now() < came.until && lift.values.phase === 'open' && lift.goal.floor === came.floor;
        if (stillThere && delta < 0 && !wheel.current.active) {
          lift.enter();
          return;
        }
      }
      const record = wheel.current;
      // A hand already has the lever (it is being dragged): the wheel leaves
      // it alone, or it would let go of it for the hand.
      if (!record.active && lift.holding) return;
      if (!record.active) {
        record.active = true;
        record.lever = lift.values.lever;
        lift.hold();
      }
      const notches = Math.max(-1.25, Math.min(1.25, delta / 110));
      record.lever += notches;
      lift.aim(record.lever);
      clearTimeout(record.timer);
      record.timer = setTimeout(() => {
        record.active = false;
        lift.release();
      }, 170);
      noteSpin(notches);
    },
    [covered, lift, noteSpin],
  );

  // A finger drawn up or down the cab turns the lever, as the wheel of a mouse
  // does: up is the way a page is pushed to read on, and here it is the next
  // floor up. A touch that stays put is still a tap on whatever is under it
  // (the doorway, the roller); one that starts on the wheel is the wheel's own.
  const touch = useMemo(() => {
    const down = (event) => {
      if (event.pointerType === 'mouse' || event.isPrimary === false) return;
      if (covered || lift.values.cam < 1) return;
      const target = event.target;
      if (target && target.closest && target.closest('.selector, .roller, .express')) return;
      swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY, turning: false, over: false, from: 0, lever: 0, last: 0 };
    };
    const move = (event) => {
      const held = swipe.current;
      if (!held || held.id !== event.pointerId || held.over) return;
      const dx = event.clientX - held.x;
      const dy = event.clientY - held.y;
      if (!held.turning) {
        if (Math.hypot(dx, dy) < SWIPE_SLOP) return;
        // Sideways is the browser's (back and forward), not the lever's.
        if (Math.abs(dx) > Math.abs(dy) || lift.values.phase === 'travel' || spin.current.showing) {
          held.over = true;
          return;
        }
        // Carried out of a room by a swipe, a swipe the other way is the way
        // back in (see onWheel).
        const came = leftBy.current;
        if (came.floor >= 0) {
          leftBy.current = { floor: -1, until: 0 };
          const stillThere =
            performance.now() < came.until && lift.values.phase === 'open' && lift.goal.floor === came.floor;
          if (stillThere && dy > 0) {
            held.over = true;
            lift.enter();
            return;
          }
        }
        // A hand already has the lever.
        if (lift.holding) {
          held.over = true;
          return;
        }
        held.turning = true;
        held.from = dy;
        held.lever = lift.values.lever;
        lift.hold();
      }
      const notches = -(dy - held.from) / SWIPE_NOTCH;
      lift.aim(held.lever + notches);
      noteSpin(notches - held.last);
      held.last = notches;
    };
    const up = (event) => {
      const held = swipe.current;
      if (!held || held.id !== event.pointerId) return;
      swipe.current = null;
      if (held.turning) lift.release();
    };
    return { down, move, up };
  }, [covered, lift, noteSpin]);

  // An arrow key held down in a room scrolls the page, then on out of it, and
  // goes on repeating once the visitor is standing in the cab. Those repeats
  // are the tail of that scroll, not a request to ride down: an arrow repeats
  // here only if it was first pressed here.
  const pressedHere = useRef(new Set());
  // Whether an arrow key is the visitor's to ride by: a fresh press in the
  // cab, or the repeat of one. The lever has the keyboard when the visitor
  // steps back into the cab, so it asks this as well (Cab.jsx): a rule kept
  // only at the window would never see a key the lever had already taken.
  const freshKey = useCallback((event) => {
    const key = event.key;
    if (key !== 'ArrowUp' && key !== 'ArrowRight' && key !== 'ArrowDown' && key !== 'ArrowLeft') return true;
    if (!event.repeat) {
      pressedHere.current.add(key);
      return true;
    }
    return pressedHere.current.has(key);
  }, []);
  useEffect(() => {
    if (native) return undefined;
    const onKey = (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (covered || lift.values.cam < 1) return;
      const target = event.target;
      if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) {
        return;
      }
      const key = event.key;
      if (!freshKey(event)) return;
      if (key === 'Escape' && spin.current.showing) {
        closeExpress();
      } else if (key === 'ArrowUp' || key === 'ArrowRight') {
        lift.select(Math.min(FLOOR_COUNT - 1, lift.goal.floor + 1));
        if (!event.repeat) notePress(1);
      } else if (key === 'ArrowDown' || key === 'ArrowLeft') {
        lift.select(Math.max(0, lift.goal.floor - 1));
        if (!event.repeat) notePress(-1);
      } else if (key === 'Enter' && target === document.body) {
        lift.enter();
      } else if (key.length === 1) {
        const index = FLOORS.findIndex((entry) => entry.key.toLowerCase() === key.toLowerCase());
        if (index < 0) return;
        lift.visit(index);
      } else {
        return;
      }
      event.preventDefault();
    };
    const pressed = pressedHere.current;
    const onKeyUp = (event) => pressed.delete(event.key);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [covered, lift, native, notePress, closeExpress, freshKey]);

  // A read-only window onto the lift, for a floor that shows its workings.
  const gauge = useMemo(
    () => ({
      // { phase, floor, door, cam, lever, car, heading } as they are right now.
      read: () => ({ ...lift.values }),
      // Called with the same object on every animated frame, and once at once.
      onFrame: (listener) => lift.onFrame((state) => listener({ ...state })),
      // For useSyncExternalStore: { phase, floor, heading, goal, inside }.
      subscribe: lift.subscribe,
      getSnapshot: lift.getSnapshot,
    }),
    [lift],
  );

  // A floor is told it has been left only once the cab has closed round it.
  // Telling it at the moment the visitor lets go would have every part of the
  // page redraw in the middle of the walk back, and cost that walk its frames.
  // It is told they are back only once they are standing in it again. In
  // between (the walk out; a walk back in begun before the cab had closed) it
  // keeps what it was last told, so a change of mind half-way through the
  // doorway is not a departure and an arrival.
  const [told, setTold] = useState(inRoom);
  const walking = snapshot.phase === 'pullback' || snapshot.phase === 'advance';
  const roomActive = inRoom ? true : walking ? told : false;
  if (roomActive !== told) setTold(roomActive);
  // The part of the address after the floor's own name: a note on the Roof, a
  // form on Traxii. Stepping out to the cab shortens the address, but the doors
  // stay open on the page as it was left, so the page keeps being told what it
  // was told (`left`, above) until the lift goes somewhere else. It is one
  // array for as long as it reads the same, so nothing is handed a new one.
  const restKey = routed ? routedKey : left.floor === snapshot.floor ? left.key : '';
  resting.current = restKey;
  const rest = useMemo(() => (restKey ? restKey.split('/') : NO_REST), [restKey]);
  const context = useMemo(
    () => ({
      floor,
      index: snapshot.floor,
      rest,
      active: roomActive,
      open: (...rest) => pushRoute(href(floor.slug, ...rest)),
      ride,
      recall: () => lift.recall(),
      gauge,
    }),
    [floor, snapshot.floor, rest, roomActive, ride, lift, gauge],
  );

  // The room shows through the doors whenever they are not shut, and a sheet
  // laid over the building hides it again.
  const roomVisible = snapshot.phase !== 'parked' && snapshot.phase !== 'travel' && !covered;

  // One element for as long as the floor is the same, so that the lift moving
  // from one phase to the next does not redraw the page: only what reads the
  // building's context does, and only when that changes.
  // `asked` counts how many times the page on this floor has been asked for
  // again after failing to arrive (see RoomBoundary).
  const [asked, setAsked] = useState({ floor: snapshot.floor, tries: 0 });
  if (asked.floor !== snapshot.floor) setAsked({ floor: snapshot.floor, tries: 0 });
  const tries = asked.floor === snapshot.floor ? asked.tries : 0;
  const retry = useCallback(() => {
    const index = lift.values.floor;
    askAgain(index);
    setAsked((was) => ({ floor: index, tries: was.floor === index ? was.tries + 1 : 1 }));
  }, [lift]);
  const page = useMemo(
    () => createElement(ROOMS[snapshot.floor]),
    // `tries` is here because a page asked for again is a fresh one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot.floor, tries],
  );
  const placeHash = place.kind === 'floor' ? href(FLOORS[place.index].slug, ...place.rest) : '#/';

  return (
    <div className="building" data-phase={snapshot.phase} data-layout={geometry.layout}>
      <div className="shaft" ref={shaftRef} tabIndex={-1} data-runway={runway || undefined}>
        <div className="shaft-stage">
          <div
            className="room"
            ref={roomRef}
            inert={!inRoom}
            data-floor={floor.slug}
            style={{ background: floor.theme, colorScheme: schemeOf(floor.theme) }}
          >
            <div className="room-scroll" ref={scrollRef} tabIndex={-1}>
              <BuildingContext.Provider value={context}>
                <RoomVisibleContext.Provider value={roomVisible}>
                  <RoomBoundary key={`${snapshot.floor}:${tries}`} floor={floor} tries={tries} onRetry={retry}>
                    <Suspense fallback={<RoomLoading floor={floor} />}>{page}</Suspense>
                  </RoomBoundary>
                </RoomVisibleContext.Provider>
              </BuildingContext.Provider>
            </div>
          </div>
        </div>
        <div className="shaft-runway" aria-hidden="true" />
      </div>

      {native ? (
        // The list stays up until the floor chosen from it is on screen, so
        // a page that is slow to arrive is not waited for on a blank screen.
        snapshot.phase !== 'floor' && <Directory inline onRide={(index) => lift.visit(index)} />
      ) : (
        <Cab
          cabRef={cabRef}
          geometry={geometry}
          lift={lift}
          snapshot={snapshot}
          express={express}
          hidden={covered}
          hint={hint}
          touch={touch}
          freshKey={freshKey}
          onPainted={setPainted}
          onWheel={onWheel}
          onSpin={noteSpin}
          onPress={notePress}
          onDirectory={() => setDirectory(true)}
          onResume={() => openResume()}
          onExpressClose={closeExpress}
        />
      )}

      <Dock
        visible={snapshot.phase === 'floor' && !covered}
        floorIndex={snapshot.floor}
        scroller={scrollRef}
        onElevator={() => lift.recall()}
        onRide={(index) => ride(FLOORS[index].slug)}
      />

      {directory && (
        <Directory
          current={snapshot.floor}
          onClose={() => setDirectory(false)}
          onRide={(index) => {
            setDirectory(false);
            lift.visit(index);
          }}
        />
      )}

      {sheetOpen && (
        <SheetBoundary onClose={() => closeSheet(placeHash)}>
          <Suspense fallback={<SheetLoading />}>
            <ResumeDesk variant={route.rest[0]} onClose={() => closeSheet(placeHash)} />
          </Suspense>
        </SheetBoundary>
      )}
    </div>
  );
}
