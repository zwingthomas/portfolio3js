import { useEffect, useMemo, useState } from 'react';
import Stage from '../shared/stage/Stage.jsx';
import { RoomVisibleContext } from './context.js';
import { hourName, previewHour, styleForHour } from './clockStyles.js';

const scene = () => import('./clockScene.js');

const ZONE = 'America/Chicago';
const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  hourCycle: 'h23',
});
const spoken = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hour: 'numeric',
  minute: '2-digit',
});

function read(date) {
  const values = { hour: 0, minute: 0, second: 0 };
  parts.formatToParts(date).forEach((part) => {
    if (part.type in values) values[part.type] = Number(part.value);
  });
  return values;
}

// The time where the clock is kept, for the movement to run on:
//
//   now()   seconds since the last twelve o'clock, to the millisecond
//   hour()  the hour of the day, 0 to 23
//
// The zone's offset is looked up when the minute turns: it only ever changes
// at a daylight-saving switch, and a switch falls on the minute, so the hands
// are never an hour out even for a moment. Between lookups the fractions come
// straight from the browser's clock, so the movement can run on every frame.
function zoneClock() {
  let checked = -1;
  let offset = 0;
  // Seconds since midnight in Greenwich, plus the zone's offset.
  const there = () => {
    const now = Date.now();
    // Which minute since 1970 this is: the lookup is made once in each.
    const stamp = Math.floor(now / 60000);
    if (stamp !== checked) {
      const date = new Date(now);
      const { hour, minute, second } = read(date);
      const local = hour * 3600 + minute * 60 + second;
      const utc = date.getUTCHours() * 3600 + date.getUTCMinutes() * 60 + date.getUTCSeconds();
      offset = local - utc;
      checked = stamp;
    }
    const seconds = (now / 1000) % 86400;
    return seconds + offset;
  };
  return {
    now: () => ((there() % 43200) + 43200) % 43200,
    hour: () => Math.floor((((there() % 86400) + 86400) % 86400) / 3600),
  };
}

// `?clock=N` in the page address (N from 0 to 23) hangs that hour's clock
// whatever the time, so each of the twenty-four can be looked at.
const preview = typeof window === 'undefined' ? null : previewHour(window.location.search);

// The clock on the wall keeps the time where I am, so a visitor can see at a
// glance whether it is a reasonable hour to expect an answer. It is a
// different clock for each hour of the day: the hour it shows picks which of
// the twenty-four in clockStyles.js hangs there. The clock is drawn by
// clockScene.js; the plain face underneath is what shows until that has
// loaded, and all there is in a browser without WebGL.
export default function Clock({ left, top, size, running }) {
  const [now, setNow] = useState(() => new Date());
  // The words under the clock give the hour and the minute, so they are read
  // again just after each minute turns. That is also when the hour turns and
  // the clock on the wall becomes the next one, so the name changes with it.
  useEffect(() => {
    if (!running) return undefined;
    let timer = 0;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 80);
    };
    tick();
    return () => clearTimeout(timer);
  }, [running]);
  // Without WebGL (or if the clock could not be built) the plain face is what
  // hangs there, and it is not one of the twenty-four.
  const [plain, setPlain] = useState(false);

  const params = useMemo(() => {
    const zone = zoneClock();
    return { now: zone.now, hour: preview === null ? zone.hour : () => preview };
  }, []);
  const { hour, minute, second } = read(now);
  const label = `${spoken.format(now)} in Minnesota (Central Time)`;
  const shown = preview === null ? hour : preview;
  const wearing = plain ? '' : `The ${hourName(shown)} clock: ${styleForHour(shown).name}`;

  return (
    <button
      type="button"
      className="clock"
      style={{ left, top, width: size, height: size }}
      aria-label={`My local time: ${label}.${wearing ? ` ${wearing}.` : ''}`}
    >
      <RoomVisibleContext.Provider value={running}>
        <Stage className="clock-stage" load={scene} params={params} onFail={() => setPlain(true)} />
      </RoomVisibleContext.Provider>
      <span className="clock-face" aria-hidden="true">
        <span className="clock-hand clock-hour" style={{ transform: `rotate(${(hour % 12) * 30 + minute * 0.5}deg)` }} />
        <span className="clock-hand clock-minute" style={{ transform: `rotate(${minute * 6 + second * 0.1}deg)` }} />
        <span className="clock-pin" />
      </span>
      <span className="clock-time" aria-hidden="true">
        {label}
        {wearing && (
          <span className="clock-style" style={{ display: 'block' }}>
            {wearing}
          </span>
        )}
      </span>
    </button>
  );
}
