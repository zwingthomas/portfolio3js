import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FLOORS, FLOOR_COUNT } from './floors.js';
import { cabPhotoMode, drawCab, loadCabPhoto } from './cabPhoto.js';
import Clock from './Clock.jsx';
import rugArt from './assets/cab-rug-zwinger-v3.webp';

const NOTCH = 360 / FLOOR_COUNT;
// The lever points straight up at 0deg. The machine room sits at nine o'clock
// and the floors climb clockwise from there, one notch each, so the lobby is
// the first stop above it, close to where the original cab parked its lever.
const angleOf = (lever) => -90 + lever * NOTCH;
// A drum with one face a floor: how far each face stands from the axle, as a
// multiple of the face's height.
const DRUM = 1 / (2 * Math.tan(Math.PI / FLOOR_COUNT));
const LAMPS = FLOORS[0].code.length;
// The mat is a rendered picture (npm run rug) made in the cab's perspective for
// a box of this shape. It keeps that shape wherever the cab lays it.
const RUG_ASPECT = 465 / 102;
const wrap = (value) => ((value % FLOOR_COUNT) + FLOOR_COUNT) % FLOOR_COUNT;
// Distance from the hub to the engraved floor marks, as a share of the wheel.
// They sit outside the ring in the lever arm (which is at 0.188).
const GLYPH_RADIUS = 0.345;

const pointerAngle = (event, center) =>
  (Math.atan2(event.clientX - center.x, center.y - event.clientY) * 180) / Math.PI;

export default function Cab({
  cabRef,
  geometry,
  lift,
  snapshot,
  express,
  hidden,
  hint,
  touch,
  freshKey,
  onPainted,
  onWheel,
  onSpin,
  onPress,
  onDirectory,
  onResume,
  onExpressClose,
}) {
  const canvasRef = useRef(null);
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const selectorRef = useRef(null);
  const drumRef = useRef(null);
  const seamRef = useRef(null);
  const wheelRef = useRef(null);
  const glyphRefs = useRef([]);
  const lampRefs = useRef([]);
  const drag = useRef(null);
  const noticeRef = useRef(null);
  const [photo, setPhoto] = useState(null);
  const [aimed, setAimed] = useState(snapshot.floor);

  const mode = cabPhotoMode(geometry);
  // The cab is its photograph. If a picture fails to arrive (a connection that
  // drops for a moment), it is asked for again a few times, and at once when
  // the browser says it is back online, instead of leaving the plain stand-in
  // up for the whole visit.
  useEffect(() => {
    let live = true;
    let timer = 0;
    let tries = 0;
    const ask = () => {
      loadCabPhoto(mode)
        .then((loaded) => {
          if (live) setPhoto(loaded);
        })
        .catch(() => {
          if (!live) return;
          tries += 1;
          if (tries < 6) timer = setTimeout(ask, 1500 * tries);
        });
    };
    const again = () => {
      clearTimeout(timer);
      tries = 0;
      ask();
    };
    ask();
    window.addEventListener('online', again);
    return () => {
      live = false;
      clearTimeout(timer);
      window.removeEventListener('online', again);
    };
  }, [mode]);

  // The cab can be taken away with a hand still on the lever (the window
  // shrunk to the plain layout in the middle of a drag): let go of it.
  useEffect(
    () => () => {
      if (drag.current) {
        drag.current = null;
        lift.settle();
      }
    },
    [lift],
  );

  const painted = Boolean(photo && photo.mode === mode);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !painted) return;
    drawCab(canvas.getContext('2d'), geometry, photo);
  }, [geometry, photo, painted]);
  // The building waits for the picture before the lever takes its first turn.
  useEffect(() => {
    if (painted && onPainted) onPainted(true);
  }, [painted, onPainted]);

  // Everything that moves is written straight to the DOM on each lift frame.
  useEffect(() => {
    let lastAimed = -1;
    let lastCar = -1;
    return lift.onFrame((state) => {
      if (leftRef.current) leftRef.current.style.transform = `translateX(${-102 * state.door}%)`;
      if (rightRef.current) rightRef.current.style.transform = `translateX(${102 * state.door}%)`;
      if (selectorRef.current) {
        selectorRef.current.style.setProperty('--turn', `${angleOf(state.lever)}deg`);
      }
      if (drumRef.current) {
        drumRef.current.style.transform = `translateZ(calc(var(--apothem) * -1)) rotateX(${state.lever * NOTCH}deg)`;
      }
      const nearest = wrap(Math.round(state.lever));
      if (nearest !== lastAimed) {
        lastAimed = nearest;
        glyphRefs.current.forEach((node, index) => {
          if (node) node.toggleAttribute('data-active', index === nearest);
        });
        setAimed(nearest);
      }
      const at = Math.max(0, Math.min(FLOOR_COUNT - 1, Math.round(state.car)));
      if (at !== lastCar) {
        lastCar = at;
        const code = FLOORS[at].code;
        lampRefs.current.forEach((node, index) => {
          if (node) node.dataset.on = code[index];
        });
      }
      if (seamRef.current) {
        const passing = state.car - Math.floor(state.car);
        seamRef.current.style.backgroundPositionY = `${-150 + passing * 400}%`;
      }
    });
  }, [lift]);

  // The express notice takes the keyboard when it appears.
  useEffect(() => {
    if (!express || !noticeRef.current) return;
    const first = noticeRef.current.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }, [express]);

  const floor = FLOORS[snapshot.floor];
  const { phase } = snapshot;
  const moving = phase === 'travel';

  const center = () => {
    const box = wheelRef.current.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  };

  const grab = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const hub = center();
    drag.current = {
      id: event.pointerId,
      hub,
      angle: pointerAngle(event, hub),
      lever: lift.values.lever,
      // Where the press began and how far it has strayed, to tell a press on
      // the lever from a drag of it (see `drop`).
      from: { x: event.clientX, y: event.clientY },
      strayed: 0,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.dragging = 'true';
    lift.hold();
    event.preventDefault();
  };

  const turn = (event) => {
    const held = drag.current;
    if (!held || held.id !== event.pointerId) return;
    if (lift.values.phase === 'travel') {
      held.lever = lift.values.lever;
      held.angle = pointerAngle(event, held.hub);
      return;
    }
    held.strayed = Math.max(held.strayed, Math.hypot(event.clientX - held.from.x, event.clientY - held.from.y));
    const angle = pointerAngle(event, held.hub);
    let delta = angle - held.angle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    held.angle = angle;
    held.lever += delta / NOTCH;
    lift.aim(held.lever);
    onSpin(delta / NOTCH);
  };

  const drop = (event) => {
    const held = drag.current;
    if (!held || held.id !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
    lift.release();
    // The lever's hit area has to be big enough for a finger, and on a small
    // screen that makes it cover the marks beside the one it points at, even
    // most of the wheel. So a press on it that went nowhere is read as a press
    // on the wheel underneath: it goes to the mark nearest the point pressed.
    if (event.type === 'pointerup' && held.strayed < 6) {
      const mark = markAt(event.clientX, event.clientY);
      if (mark >= 0) lift.visit(mark);
    }
  };

  // The marks round the wheel are closer together than a finger is wide on a
  // small screen, and their round hit areas overlap, so the browser would give
  // a press to whichever mark's area happened to lie on top. A press on the
  // ring goes to the mark nearest the point pressed instead.
  // Which mark a point on the wheel is nearest to, or -1 for a point that is
  // not on the ring the marks stand in (they are 0.69 of the way from the hub
  // to the rim).
  const markAt = (x, y) => {
    if (!wheelRef.current) return -1;
    const box = wheelRef.current.getBoundingClientRect();
    const dx = x - (box.left + box.width / 2);
    const dy = y - (box.top + box.height / 2);
    const reach = Math.hypot(dx, dy) / (box.width / 2);
    if (reach < 0.42 || reach > 1.12) return -1;
    const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
    return wrap(Math.round((angle + 90) / NOTCH));
  };

  const pick = (event) => {
    // A press from the keyboard has no place: the mark that has the keyboard
    // is the one meant, and its own handler takes it.
    if (event.detail === 0) return;
    const mark = markAt(event.clientX, event.clientY);
    if (mark < 0) return;
    event.stopPropagation();
    lift.visit(mark);
  };

  const gripKey = (event) => {
    // An arrow still held down from scrolling out of a room goes on repeating
    // once the lever has the keyboard. That is the tail of the scroll, not a
    // request to ride: only a key first pressed in the cab turns the lever.
    if (freshKey && !freshKey(event)) return;
    const goal = lift.goal.floor;
    let next;
    // Which way an arrow pressed the lever, for the express (see spin.js).
    let pressed = 0;
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
      next = Math.min(FLOOR_COUNT - 1, goal + 1);
      pressed = 1;
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
      next = Math.max(0, goal - 1);
      pressed = -1;
    } else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = FLOOR_COUNT - 1;
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      lift.enter();
      return;
    } else return;
    event.preventDefault();
    // The lift is told first: the express notice reads where the lift is
    // headed as it goes up, and that has to include this press.
    lift.select(next);
    if (pressed && !event.repeat) onPress(pressed);
  };

  const {
    width,
    height,
    doorLeft,
    doorTop,
    doorWidth,
    doorHeight,
    trim,
    wallTrim,
    backTop,
    centerX,
    selectorX,
    selectorY,
    selectorDiameter: d,
    selectorHitDiameter: hit,
  } = geometry;
  const stile = Math.min(doorHeight * (mode === 'portrait' ? 0.06 : 0.078), doorWidth * 0.16);
  const rugWidth = Math.min(geometry.matWidth, geometry.matHeight * RUG_ASPECT);
  const rugHeight = rugWidth / RUG_ASPECT;
  // The floor indicator sits on the lintel between the canopy and the opening.
  const headroom = doorTop - backTop;
  const lamp = Math.max(4, Math.min(10, headroom * 0.24));
  const plateHeight = lamp * 2.1;
  const showIndicator = headroom >= plateHeight + 6;
  const aimedFloor = FLOORS[aimed];

  let status = `${floor.name}. `;
  if (moving) status = `Riding to ${floor.name}.`;
  else if (phase === 'open') status += 'Doors open.';
  else if (phase === 'parked') status += 'Doors closed.';

  return (
    <div
      className="cab"
      ref={cabRef}
      inert={phase === 'floor' || phase === 'pull' || hidden}
      data-phase={phase}
      data-painted={painted || undefined}
      style={{
        width,
        height,
        '--d': `${d}px`,
        '--prism-w': `${geometry.prismWidth}px`,
        '--prism-h': `${geometry.prismHeight}px`,
        '--trim': `${trim}px`,
        '--outer-trim': `${wallTrim}px`,
        '--stile': `${stile}px`,
        '--lamp': `${lamp}px`,
        '--notch': `${NOTCH}deg`,
        '--drum': DRUM,
      }}
      onWheel={onWheel}
      onPointerDown={(event) => {
        // A click or tap during a ride finishes it. The doors are only cut
        // short when the ride ends in a room, so working them by hand from
        // inside the cab still shows them move.
        const riding = phase === 'travel' || phase === 'advance' || phase === 'pullback';
        const doors = phase === 'closing' || phase === 'opening';
        if (riding || (doors && lift.goal.inside)) lift.hurry();
        // A finger drawn up or down the cab turns the lever (see Building.jsx).
        if (touch) touch.down(event);
      }}
      onPointerMove={touch ? touch.move : undefined}
      onPointerUp={touch ? touch.up : undefined}
      onPointerCancel={touch ? touch.up : undefined}
    >
      <div className="doorway" style={{ left: doorLeft, top: doorTop, width: doorWidth, height: doorHeight }}>
        <div
          className="leaf leaf-left"
          ref={leftRef}
          style={painted ? { borderImageSource: `url("${photo.leaves[0]}")` } : undefined}
        />
        <div
          className="leaf leaf-right"
          ref={rightRef}
          style={painted ? { borderImageSource: `url("${photo.leaves[1]}")` } : undefined}
        />
        <span className="door-seam" ref={seamRef} aria-hidden="true" />
        <button
          type="button"
          className="doorway-enter"
          disabled={phase !== 'open'}
          onClick={() => lift.enter()}
          aria-label={`Step out onto ${floor.name}`}
        />
      </div>

      <canvas className="cab-photo" ref={canvasRef} aria-hidden="true" />

      <h1 className="sr-only">Thomas Zwinger: agent harnesses, SDLC orchestrators and software factories</h1>

      {showIndicator && (
        <div
          className="indicator"
          style={{ left: centerX, top: backTop + (headroom - plateHeight) / 2 - 1 }}
          data-heading={snapshot.heading}
          aria-hidden="true"
        >
          <span className="indicator-arrow indicator-down" />
          {Array.from({ length: LAMPS }, (_, bit) => bit).map((bit) => (
            <span
              className="lamp"
              key={bit}
              ref={(node) => {
                lampRefs.current[bit] = node;
                // The lamps are otherwise lit only when the car changes floor,
                // and the indicator comes and goes with the room above the
                // doorway (a phone turned on its side has none): light a lamp
                // that has just been put back.
                if (node) {
                  const at = Math.max(0, Math.min(FLOOR_COUNT - 1, Math.round(lift.values.car)));
                  node.dataset.on = FLOORS[at].code[bit];
                }
              }}
            />
          ))}
          <span className="indicator-arrow indicator-up" />
        </div>
      )}

      <Clock
        left={geometry.clockLeft}
        top={geometry.clockTop}
        size={geometry.clockSize}
        running={phase !== 'floor' && !hidden}
      />

      <button
        type="button"
        className="roller"
        style={{
          left: geometry.prismLeft,
          top: geometry.prismY,
          width: geometry.prismWidth,
          height: geometry.prismHeight,
        }}
        onClick={onDirectory}
        aria-label={`Destination: ${aimedFloor.name}. Open the building directory`}
      >
        <span className="roller-chamber" aria-hidden="true">
          <span className="roller-drum" ref={drumRef}>
            {FLOORS.map((entry, index) => (
              <span
                className="roller-face"
                key={entry.slug}
                style={{
                  '--len': entry.roller.length,
                  transform: `rotateX(${-index * NOTCH}deg) translateZ(var(--apothem))`,
                }}
              >
                {entry.roller}
              </span>
            ))}
          </span>
        </span>
        <span className="roller-glass" aria-hidden="true" />
        <span className="roller-flag" data-shown={express || undefined} aria-hidden="true">
          EXPRESS
        </span>
      </button>

      <div
        className="selector"
        ref={selectorRef}
        style={{ left: selectorX - hit / 2, top: selectorY - hit / 2, width: hit, height: hit }}
        role="group"
        aria-label="Floor selector"
      >
        <div className="selector-wheel" ref={wheelRef} onClickCapture={pick}>
          {FLOORS.map((entry, index) => {
            const angle = (angleOf(index) * Math.PI) / 180;
            return (
              <button
                type="button"
                className="selector-glyph"
                key={entry.slug}
                ref={(node) => {
                  glyphRefs.current[index] = node;
                }}
                style={{
                  left: `${50 + GLYPH_RADIUS * 100 * Math.sin(angle)}%`,
                  top: `${50 - GLYPH_RADIUS * 100 * Math.cos(angle)}%`,
                }}
                onClick={() => lift.visit(index)}
                aria-label={`${entry.key}, ${entry.name}`}
                aria-current={snapshot.goal === index ? 'true' : undefined}
              >
                {entry.key}
              </button>
            );
          })}
        </div>
        <span className="selector-standoff" aria-hidden="true" />
        <span className="selector-cast" aria-hidden="true">
          <span />
        </span>
        <div className="selector-arm">
          <span className="selector-metal" aria-hidden="true" />
          <span className="selector-window" aria-hidden="true">
            {aimedFloor.key}
          </span>
          <button
            type="button"
            className="selector-grip"
            // Where the keyboard rests in the cab (see Building.jsx): the
            // arrows turn the lever from here and Enter walks in.
            data-rest
            role="slider"
            aria-label="Elevator lever"
            aria-orientation="vertical"
            aria-valuemin={0}
            aria-valuemax={FLOOR_COUNT - 1}
            aria-valuenow={aimed}
            aria-valuetext={`${aimedFloor.key}, ${aimedFloor.name}`}
            onPointerDown={grab}
            onPointerMove={turn}
            onPointerUp={drop}
            onPointerCancel={drop}
            onKeyDown={gripKey}
          />
        </div>
      </div>

      {geometry.bellSize > 0 && (
        // What a scroll or a swipe does here, shown and not said: a mouse with
        // its wheel turning where there is a mouse, a fingertip drawn upward
        // where there is not. It stands where the original cab had a bell.
        <span
          className="cab-cue"
          data-shown={(hint && phase !== 'floor' && phase !== 'advance' && phase !== 'pull') || undefined}
          aria-hidden="true"
          style={{
            left: selectorX - geometry.bellSize / 2,
            top: geometry.bellTop,
            width: geometry.bellSize,
            height: geometry.bellSize,
          }}
        >
          <svg className="cab-cue-wheel" viewBox="0 0 24 36">
            <rect x="5.5" y="2.5" width="13" height="22" rx="6.5" />
            <circle className="cab-cue-dot" cx="12" cy="8.5" r="1.5" />
            <path d="M8.5 29.5 12 33l3.5-3.5" />
          </svg>
          <svg className="cab-cue-swipe" viewBox="0 0 24 36">
            <path d="M8.5 6.5 12 3l3.5 3.5" />
            <path className="cab-cue-track" d="M12 9v20" />
            <circle className="cab-cue-dot" cx="12" cy="28" r="3.4" />
          </svg>
        </span>
      )}

      <div
        className="rug"
        aria-hidden="true"
        style={{
          left: geometry.matLeft + (geometry.matWidth - rugWidth) / 2,
          top: geometry.matTop + (geometry.matHeight - rugHeight) / 2,
          width: rugWidth,
          height: rugHeight,
        }}
      >
        <img className="rug-art" src={rugArt} alt="" draggable="false" />
      </div>

      {express && (
        <aside
          ref={noticeRef}
          className="express"
          style={{ left: centerX, top: doorTop + doorHeight * 0.5, '--express-w': `${Math.max(250, Math.min(doorWidth * 0.9, 380))}px` }}
          role="dialog"
          aria-label="Express service"
        >
          <p className="express-title">You found the express.</p>
          <p className="express-copy">
            It runs to the one place no floor has a door to: the résumé desk. Six versions, one for each
            kind of role, and a matcher that reads your job description.
          </p>
          <div className="express-actions">
            <button type="button" className="express-go" onClick={onResume}>
              open the résumé desk
            </button>
            <button type="button" className="express-stay" onClick={onExpressClose}>
              keep riding
            </button>
          </div>
        </aside>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
