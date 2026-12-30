import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Stage from '../../shared/stage/Stage.jsx';
import { FLOORS, LOBBY_INDEX } from '../../building/floors.js';
import { useReducedMotion } from '../../shared/hooks.js';
import { Status } from '../../shared/charts.jsx';
import { START, called, count, stepped, triesFor } from './hoistLesson.js';
import {
  AXLE,
  CAR,
  CAR_X,
  FRAME,
  MID,
  NOTCH,
  PIT,
  R,
  RAIL,
  SLAB,
  SLAB_TOP,
  STOPS,
  WEIGHT,
  WEIGHT_RAIL,
  WEIGHT_X,
  weightAt,
  wingsFor,
} from './hoistGeometry.js';

// three.js and the drawing are fetched after the floor has rendered.
const scene = () => import('./scene.js');

const TAIL = 4;
// How long the drawing may take to report its first step before the caption
// stops promising one.
const PATIENCE = 4000;

const PARTS = `a traction wheel with the car hanging from one side and the counterweight from the other, on a shaft with ${STOPS} stops`;

// What the lift is doing, as one line of a log.
function line(step) {
  if (step.phase === 'travel') return [step.phase, `${step.from} → ${step.to}`, `${step.ms} ms`];
  if (step.phase === 'floor') return [step.phase, step.floor, 'in the room'];
  if (step.phase === 'open') return [step.phase, step.floor, 'in the cab'];
  return [step.phase, '', `${step.ms} ms`];
}

const round = (value) => Math.round(value * 1000) / 1000;

// The same hoist as a plain line plan, parked in the lobby. It is what the
// frame shows before the live drawing has arrived, in a browser that cannot
// draw it, and while the arcade has the graphics card. It is built from the
// live drawing's own measurements, so the two sit exactly over each other:
// in the middle of a stage with two wings, at the right of a stage with one.
// `label` makes it the figure's image, for when it is all there is.
function Plan({ label, wings }) {
  const width = 2 * (FRAME.half + FRAME.side) * FRAME.margin;
  const height = FRAME.h * FRAME.margin;
  const car = LOBBY_INDEX;
  const weight = weightAt(car);
  const inner = R - 0.1;
  const drum = Array.from({ length: STOPS }, (_, k) => {
    const angle = Math.PI / 2 + k * NOTCH;
    return `${round(R + Math.cos(angle) * inner)},${round(AXLE + Math.sin(angle) * inner)}`;
  }).join(' ');
  const lamps = FLOORS.flatMap((floor, i) =>
    [...floor.code].map((bit, b) => ({
      key: `${i}-${b}`,
      x: R + (b - (floor.code.length - 1) / 2) * 0.27,
      y: i + MID,
      on: bit === '1',
    })),
  );
  // The machine room floor, in three pieces: the ropes pass through the gaps.
  const slab = [
    FRAME.x - FRAME.half - 0.24,
    CAR_X - 0.17,
    CAR_X + 0.17,
    WEIGHT_X - 0.17,
    WEIGHT_X + 0.17,
    FRAME.x + FRAME.half + 0.24,
  ];
  const naming = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg
      className="mr-hoist-plan"
      viewBox={`${round(FRAME.x - width / 2)} ${round(-FRAME.y - height / 2)} ${round(width)} ${round(height)}`}
      preserveAspectRatio={wings === 1 ? 'xMaxYMid meet' : 'xMidYMid meet'}
      {...naming}
    >
      <g transform="scale(1 -1)">
        <g className="mr-hoist-plan-frame">
          {[CAR_X - RAIL, CAR_X + RAIL, WEIGHT_X - WEIGHT_RAIL, WEIGHT_X + WEIGHT_RAIL].map((x) => (
            <path key={x} d={`M${round(x)} ${PIT}V${SLAB}`} />
          ))}
          {[0, 2, 4].map((i) => (
            <path key={i} d={`M${round(slab[i])} ${SLAB}H${round(slab[i + 1])}V${SLAB_TOP}H${round(slab[i])}Z`} />
          ))}
          <path d={`M${round(slab[0])} ${PIT}H${round(slab[5])}`} />
          <circle cx={round(R)} cy={round(AXLE)} r={round(R + 0.085)} />
          <circle cx={round(R)} cy={round(AXLE)} r={round(R * 0.2)} />
          <path
            d={`M${CAR_X} ${car + CAR.h}V${round(AXLE)}A${round(R)} ${round(R)} 0 0 0 ${round(WEIGHT_X)} ${round(AXLE)}V${round(weight + WEIGHT.h)}`}
          />
        </g>
        <polygon className="mr-hoist-plan-car" points={drum} />
        <rect className="mr-hoist-plan-car" x={-CAR.w / 2} y={car} width={CAR.w} height={CAR.h} />
        <rect
          className="mr-hoist-plan-weight"
          x={round(WEIGHT_X - WEIGHT.w / 2)}
          y={round(weight)}
          width={WEIGHT.w}
          height={WEIGHT.h}
        />
        {lamps.map((lamp) => (
          <circle key={lamp.key} className="mr-hoist-plan-lamp" cx={round(lamp.x)} cy={lamp.y} r={lamp.on ? 0.045 : 0.022} />
        ))}
      </g>
    </svg>
  );
}

// The hoist as a living drawing: a working model that tours the building on
// the lift's real timings, and goes where the keys under it send it.
//
// `off` takes the drawing down, and gives its WebGL context back, while
// something else needs the graphics card. The floor gives this component a new
// key when `off` changes, so each stretch starts from nothing. `active` is the
// floor's own: the one timer here only runs while the floor is in use.
//
// The floor can also press a key from outside: `ref.current.call(index)` sends
// the model to that stop and puts the keyboard on its key, and answers false
// when there is no moving model to send. `onPlain` is told whenever the frame
// changes between the moving drawing and the plain plan. `more` is what the
// floor has to say after the things to try: where the rest of it is.
export default function Hoist({ off = false, active = true, ref, onPlain, more }) {
  const reduced = useReducedMotion();
  // 'starting' until the drawing reports its first step, 'live' from then on,
  // and 'absent' if it has kept the floor waiting.
  const [drawing, setDrawing] = useState('starting');
  // One wing or two: the drawing decides from the stage's shape, and so does
  // this, by the same rule, so the words and the plan agree with it.
  const [wings, setWings] = useState(2);
  const frame = useRef(null);
  const keys = useRef(null);
  const live = useRef(false);
  const rows = useRef([]);
  const tail = useRef([]);
  // The stop the model was last sent to: { id, floor }. A new id is a new call.
  const [call, setCall] = useState(null);
  // Which key is lit: from the call until the model moves on from that stop.
  const [lit, setLit] = useState(null);
  const sent = useRef({ key: null, arrived: false });
  // The things to try on the model, and which of them have been (see
  // hoistLesson.js). The record is kept in a ref and copied to state only
  // when a tick is made, so a ride does not render the floor again.
  const lesson = useRef(START);
  const [tried, setTried] = useState(START.tried);
  const learn = useCallback((next) => {
    const before = lesson.current;
    lesson.current = next;
    if (next.tried !== before.tried) setTried(next.tried);
  }, []);

  // The drawing calls this each time the lift changes phase. It writes the
  // log by hand: a phase lasts about half a second, and nothing on the floor
  // needs to render again because of it.
  const onStep = useCallback((step) => {
    if (!live.current) {
      live.current = true;
      setDrawing('live');
    }
    // The key stays lit while the model is on its way and while it waits there.
    if (sent.current.key !== null) {
      if (!step.moving && step.floor === sent.current.key) sent.current.arrived = true;
      else if (sent.current.arrived && step.phase === 'travel') {
        sent.current = { key: null, arrived: false };
        setLit(null);
      }
    }
    learn(stepped(lesson.current, step));
    tail.current = [...tail.current, line(step)].slice(-TAIL);
    const empty = TAIL - tail.current.length;
    rows.current.forEach((row, index) => {
      if (!row) return;
      const entry = tail.current[index - empty];
      row.hidden = !entry;
      if (!entry) return;
      row.children[0].textContent = entry[0];
      row.children[1].textContent = entry[1];
      row.children[2].textContent = entry[2];
    });
  }, [learn]);
  const params = useMemo(() => ({ onStep, call }), [onStep, call]);

  const send = useCallback(
    (index) => {
      learn(called(lesson.current, FLOORS[index].key));
      sent.current = { key: FLOORS[index].key, arrived: false };
      setLit(index);
      setCall((previous) => ({ id: (previous ? previous.id : 0) + 1, floor: index }));
    },
    [learn],
  );

  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return undefined;
    const measure = () => {
      if (node.clientWidth > 0 && node.clientHeight > 0) setWings(wingsFor(node.clientWidth / node.clientHeight, node.clientWidth));
    };
    measure();
    if (typeof ResizeObserver !== 'function') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (off || !active || drawing !== 'starting') return undefined;
    const timer = setTimeout(() => setDrawing('absent'), PATIENCE);
    return () => clearTimeout(timer);
  }, [off, active, drawing]);

  // Only the plan is on show: the drawing is switched off, or never came.
  const plain = off || drawing === 'absent';

  useEffect(() => {
    if (onPlain) onPlain(plain);
  }, [plain, onPlain]);

  useImperativeHandle(
    ref,
    () => ({
      call(index) {
        if (plain || !FLOORS[index]) return false;
        send(index);
        const key = keys.current ? keys.current.querySelectorAll('button')[index] : null;
        if (key) key.focus({ preventScroll: true });
        return true;
      },
    }),
    [plain, send],
  );

  const tries = triesFor(reduced);
  const done = count(tried, tries);

  let caption = (
    <>
      A working model of the hoist, on the lift&rsquo;s real timings. Left alone it tours every stop; the keys send it
      where you like.{reduced ? ' With reduced motion on it does not ride: a call is shown already arrived.' : ''}
    </>
  );
  if (off) {
    caption = (
      <>
        The hoist as a plain plan, parked in the lobby. The moving drawing is switched off while the arcade is on, so
        that the arcade has the graphics card to itself.
      </>
    );
  } else if (drawing === 'absent') {
    caption = (
      <>
        The hoist as a plain plan, parked in the lobby: the wheel, the car on one side and the counterweight on the
        other. The moving drawing has not started in this browser. It needs WebGL.
      </>
    );
  }

  return (
    <div className="mr-model">
      <figure className="mr-hoist">
        <div className="mr-hoist-frame" ref={frame} data-live={drawing === 'live' || undefined}>
          <Plan wings={wings} label={plain ? `Plan of the hoist, parked in the lobby: ${PARTS}.` : undefined} />
          {!off && (
            <Stage
              className="mr-hoist-stage"
              load={scene}
              params={params}
              label={
                plain
                  ? undefined
                  : `Line drawing of a working model of the hoist, ${reduced ? 'held at one moment' : 'moving'}: ${PARTS}. Left alone it tours every floor on the lift's real phase timings, and the wheel turns one notch a floor like the lever in the cab. Where the car has just been trails away to the left${
                      wings === 1 ? '' : ', and where the counterweight has been trails away to the right'
                    }.`
              }
            />
          )}
        </div>
        {/* Both of these repeat, for the eye, what the drawing and its label already say. */}
        <ol className="mr-hoist-log" aria-hidden="true">
          {Array.from({ length: TAIL }, (_, index) => (
            <li
              key={index}
              hidden
              ref={(node) => {
                rows.current[index] = node;
              }}
            >
              <b />
              <span />
              <i />
            </li>
          ))}
        </ol>
        <ul className="mr-hoist-key" aria-hidden="true">
          <li data-key="car">car</li>
          <li data-key="weight">counterweight</li>
          {!plain && <li data-key="visit">visitor in the room</li>}
        </ul>
        {!plain && (
          <div className="mr-call" role="group" aria-labelledby="mr-call-label">
            <span className="mr-call-label" id="mr-call-label">
              Send the model to
            </span>
            <span className="mr-call-keys" ref={keys}>
              {FLOORS.map((floor, index) => (
                <button key={floor.slug} type="button" aria-pressed={lit === index} title={floor.name} onClick={() => send(index)}>
                  {floor.key}
                  <span className="sr-only">, {floor.name}</span>
                </button>
              ))}
            </span>
            <span className="sr-only" role="status">
              {lit === null ? '' : `The model is called to ${FLOORS[lit].key}, ${FLOORS[lit].name}.`}
            </span>
          </div>
        )}
        <figcaption>{caption}</figcaption>
      </figure>
      {!plain && (
        <section className="mr-tries" aria-labelledby="mr-tries-title">
          <p className="mr-tries-bar">
            <strong id="mr-tries-title">{tries.length === 1 ? 'One thing to try on the model' : 'Three things to try on the model'}</strong>
            <span>
              {done} of {tries.length} done
            </span>
          </p>
          <ol>
            {tries.map((entry) => (
              <li key={entry.id} data-done={tried[entry.id] || undefined}>
                <Status tone={tried[entry.id] ? 'good' : 'idle'}>
                  <span>
                    {entry.say}
                    <span className="sr-only">{tried[entry.id] ? ' Done.' : ' Not tried yet.'}</span>
                  </span>
                </Status>
                <span className="mr-try-notice">{entry.notice}</span>
              </li>
            ))}
          </ol>
          {more}
          <span className="sr-only" role="status">
            {done > 0 ? `${done} of ${tries.length} done.` : ''}
          </span>
        </section>
      )}
    </div>
  );
}
