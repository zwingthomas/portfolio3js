import { FLOORS } from '../../building/floors.js';
import { useLiftSnapshot, useLiftValues } from './liftAdapter.js';
import { FRAME_HISTORY, size, span, summarise, useFrameRate, useHeap, usePageClock, useResources } from './telemetry.js';

// Full height of the frame-rate strip: the display's rate, to the usual steps.
const PEAKS = [60, 75, 90, 120, 144, 165, 240];

// Half-second windows of frame rate, oldest on the left: one thin bar each.
function Strip({ history }) {
  const top = Math.max(60, ...history);
  const peak = PEAKS.find((value) => value >= top - 2) || Math.ceil(top / 60) * 60;
  const slot = 100 / FRAME_HISTORY;
  const first = FRAME_HISTORY - history.length;
  return (
    <span className="mr-strip">
      <svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
        {history.map((fps, index) => {
          const tall = Math.max(0.6, Math.min(1, fps / peak) * 24);
          return <rect key={index} x={(first + index) * slot + slot * 0.18} y={24 - tall} width={slot * 0.64} height={tall} />;
        })}
      </svg>
      <small>Half-second bars, oldest on the left. Full height is {peak}.</small>
    </span>
  );
}

const pause = <span className="mr-reading-wait">Measured while you stand in the room.</span>;

// The wall of live readings beside the hoist. Every value comes from the
// browser, about this page, and is only measured while the visitor is in the
// room (`active`). What cannot be measured here says so.
export default function Readings({ active }) {
  const frames = useFrameRate(active);
  const clock = usePageClock(active);
  const heap = useHeap(active);
  const files = useResources(active);
  const lift = useLiftSnapshot();
  const values = useLiftValues(active);
  const loaded = files ? summarise(files) : null;
  const here = lift.floor !== null ? FLOORS[lift.floor] : null;
  const goal = lift.goal !== null && lift.goal !== lift.floor ? FLOORS[lift.goal] : null;

  return (
    <section className="mr-readings" aria-labelledby="mr-readings-title">
      <h2 id="mr-readings-title">Live readings</h2>
      <dl>
        <div>
          <dt>Frame rate</dt>
          <dd>
            {frames === undefined && <span className="mr-reading-none">Not reported by this browser.</span>}
            {frames === null && (active ? <span className="mr-reading-wait">Counting…</span> : pause)}
            {frames && (
              <>
                <span className="mr-reading-value">
                  <b>{Math.round(frames.fps)}</b> frames a second
                </span>
                <Strip history={frames.history} />
                <small>Slowest frame in the last 10 s: {Math.round(frames.slowest)} ms.</small>
              </>
            )}
          </dd>
        </div>

        <div>
          <dt>Lift</dt>
          <dd>
            <span className="mr-reading-value">
              {lift.phase ? <code>{lift.phase}</code> : <span className="mr-reading-none">Phase not reported</span>}
              {here && (
                <>
                  {' '}
                  at <b>{here.key}</b> · {here.name}
                </>
              )}
            </span>
            {goal && (
              <small>
                Making for {goal.key} · {goal.name}
                {lift.heading ? (lift.heading > 0 ? ', going up.' : ', going down.') : '.'}
              </small>
            )}
            {values ? (
              <small>
                Doors {Math.round(values.door * 100)}% open. You are {values.cam > 0.5 ? 'in the cab' : 'in the room'}. Car at{' '}
                {values.car.toFixed(2)} floors.
              </small>
            ) : (
              <small>
                {lift.wired
                  ? 'Doors, camera and car are read while you stand in the room.'
                  : 'Doors, camera and car are not reported by this build.'}
              </small>
            )}
          </dd>
        </div>

        <div>
          <dt>Page open</dt>
          <dd>
            <span className="mr-reading-value">
              <b>{span(clock.page)}</b>
            </span>
            <small>{active ? `In this room for ${span(clock.floor)}.` : 'Since the browser began loading it.'}</small>
          </dd>
        </div>

        <div>
          <dt>Loaded</dt>
          <dd>
            {loaded ? (
              <>
                <span className="mr-reading-value">
                  <b>{loaded.files}</b> files, <b>{size(loaded.size)}</b>
                </span>
                <small>
                  {loaded.transferred > 0 ? `${size(loaded.transferred)} came over the network.` : 'All of it came from the browser’s cache.'}
                </small>
              </>
            ) : (
              <span className="mr-reading-none">Not reported by this browser.</span>
            )}
          </dd>
        </div>

        <div>
          <dt>Memory</dt>
          <dd>
            {heap ? (
              <>
                <span className="mr-reading-value">
                  <b>{size(heap.used)}</b> in use
                </span>
                <small>JavaScript heap. The tab may take {size(heap.limit)}.</small>
              </>
            ) : (
              <span className="mr-reading-none">Not reported: only Chromium browsers tell a page what it uses.</span>
            )}
          </dd>
        </div>
      </dl>
      <p className="mr-readings-foot">Read by your browser, about this page. None of it is sent anywhere.</p>
    </section>
  );
}
