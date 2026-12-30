import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Status } from '../../shared/charts.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { FLOORS } from '../../building/floors.js';
import { FEEDS, absent, ask, localPath, size } from './metrics.js';
import {
  ENDPOINT,
  METHOD,
  READ_STATIONS,
  SAMPLES,
  STATIONS,
  STEPS,
  VISITOR,
  digest,
  journey,
  termsOf,
  toRequest,
  withoutName,
} from './lesson.js';
import { Arrow, Json, Method, Pane } from './parts.jsx';

// How an API works: one message, followed from the form to the reply.
//
// A rehearsal, in four steps, for a visitor who has never heard the word. The
// first three never leave the page: what a message would become, how it would
// be checked and what would be said back are worked out in lesson.js, and the
// route is drawn here. Nothing in this file can send a message: it has no
// form, it is handed no way to send, and the one request it makes is a read
// of this site's own metrics.json, through the floor's metrics client.

// How long the light takes to cross one stretch of the route, and how long an
// answer takes to come back along it, in milliseconds. lesson.css moves the
// light over the same times (--hop and --back).
const HOP = 620;
const BACK = 760;

const FEED = FEEDS[0];
const REST = { at: 0, tone: 'message', back: 'none' };

// The two floors the last line of the walkthrough rides to.
const ONWARD = ['factory', 'record'].map((slug) => FLOORS.find((floor) => floor.slug === slug)).filter(Boolean);

const tabId = (uid, step) => `${uid}-tab-${step.id}`;
const panelId = (uid, step) => `${uid}-panel-${step.id}`;
const titleId = (uid, step) => `${uid}-title-${step.id}`;

function Tick() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
      <path d="m3.2 8.4 3 3 6.6-6.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Cross() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
      <path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// The route as a line of stops, with the light on whichever one the message
// has reached, and the answer coming back along the lane under it. It repeats
// for the eye what the step beside it says in words, so it is hidden from a
// screen reader, which is told the same thing by the status line.
function Route({ stations, track, shown }) {
  const last = stations.length - 1;
  return (
    <div
      className="api-route"
      data-tone={track.tone}
      data-back={track.back}
      data-shown={shown || undefined}
      style={{ '--at': track.at / last }}
      aria-hidden="true"
    >
      <div className="api-route-rail">
        <span className="api-route-done" />
        <span className="api-route-reply" />
        <span className="api-route-light">
          <i />
        </span>
        <span className="api-route-answer">
          <i />
        </span>
      </div>
      <ol className="api-route-stops">
        {stations.map((station, index) => (
          <li
            key={station.id}
            data-stop={station.id}
            data-here={index === track.at || undefined}
            data-passed={index < track.at || undefined}
            data-end={index === 0 ? 'first' : index === last ? 'last' : undefined}
          >
            <i />
            <span>{station.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// One word of the walkthrough, said once: the piece of the picture it names,
// what that piece is called, and a line about it.
function Term({ entry }) {
  return (
    <div>
      <dt>
        {entry.mark && <code>{entry.mark}</code>}
        <span className="api-type">{entry.term}</span>
      </dt>
      <dd>{entry.says}</dd>
    </div>
  );
}

function Chip({ response }) {
  return (
    <span className="api-status" data-ok={response.ok ? 'true' : 'false'}>
      {response.status} {response.title}
    </span>
  );
}

export default function Lesson({ sectionRef, onJump }) {
  const { active, ride } = useBuilding();
  const reduced = useReducedMotion();
  const uid = useId();
  const [at, setAt] = useState(0);
  const [draft, setDraft] = useState({ name: VISITOR, message: '' });
  // What the last Send in step two came to, and the last hand-over in step three.
  const [checked, setChecked] = useState(null);
  const [handed, setHanded] = useState(null);
  // The one real request, and what came back.
  const [real, setReal] = useState(null);
  const [track, setTrack] = useState(REST);
  const [readTrack, setReadTrack] = useState(REST);
  const [spoken, setSpoken] = useState('');
  const frame = useRef(null);
  const tabs = useRef(null);
  const alive = useRef(true);
  const asking = useRef(false);
  const serial = useRef(0);

  const step = STEPS[at];
  const request = useMemo(() => toRequest(draft), [draft]);

  // ----- the light takes a moment to cross each stretch of the route. With
  // motion turned down, or once the visitor has stepped out of the room,
  // nothing waits: each change is made at once.
  const queue = useRef([]);
  const hurry = useRef(false);
  const instant = reduced || !active;
  hurry.current = instant;

  const wait = useCallback((ms, next) => {
    if (hurry.current) {
      next();
      return;
    }
    const entry = { next, timer: 0 };
    entry.timer = setTimeout(() => {
      queue.current = queue.current.filter((other) => other !== entry);
      next();
    }, ms);
    queue.current.push(entry);
  }, []);

  // What was still to come is forgotten: the request it belonged to has changed.
  const drop = useCallback(() => {
    queue.current.forEach((entry) => clearTimeout(entry.timer));
    queue.current = [];
  }, []);

  useEffect(() => {
    if (!instant) return;
    while (queue.current.length) {
      const entry = queue.current.shift();
      clearTimeout(entry.timer);
      entry.next();
    }
  }, [instant]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      drop();
    };
  }, [drop]);

  const sending = Boolean(checked && checked.state === 'going');
  const handing = Boolean(handed && handed.state === 'going');
  const busy = sending || handing;
  const fetching = Boolean(real && real.state === 'asking');

  // A change to the message starts the route over: what was checked or handed
  // on was another request.
  const startOver = () => {
    drop();
    setChecked(null);
    setHanded(null);
    setTrack(REST);
    setSpoken('');
  };

  const change = (key) => (event) => {
    const value = event.target.value;
    setDraft((previous) => ({ ...previous, [key]: value }));
    startOver();
  };

  const pick = (sample) => {
    setDraft((previous) => ({ ...previous, message: sample.message }));
    startOver();
  };

  // ----- step two: the check. `bare` sends the same request with its name
  // left off, to see one turned back.
  const send = (bare) => {
    if (busy) return;
    const run = journey(bare ? withoutName(request.body) : request.body);
    setHanded(null);
    setChecked({ run, bare, state: 'going' });
    setTrack({ at: 1, tone: 'message', back: 'none' });
    setSpoken('Checking the request.');
    wait(HOP, () => {
      if (run.passed) {
        setTrack({ at: 1, tone: 'ok', back: 'none' });
        setChecked({ run, bare, state: 'done' });
        setSpoken('Passed the check. Nothing has been passed on yet.');
        return;
      }
      setTrack({ at: 1, tone: 'bad', back: 'going' });
      wait(BACK, () => {
        setTrack({ at: 1, tone: 'bad', back: 'home' });
        setChecked({ run, bare, state: 'done' });
        setSpoken(`${run.response.status} ${run.response.title}. ${run.response.said} Nothing was passed on.`);
      });
    });
  };

  // ----- step three: the hand-over. It starts from the check, and a request
  // that would not pass gets no further than that.
  const hand = () => {
    if (busy) return;
    const run = journey(request.body);
    const waiting = Boolean(checked && checked.state === 'done' && !checked.bare && checked.run.passed);
    setHanded({ run, state: 'going' });
    setTrack({ at: 1, tone: 'message', back: 'none' });
    setSpoken(run.passed ? 'Handing the message to the relay.' : 'Checking the request.');
    wait(waiting ? 0 : HOP, () => {
      if (!run.passed) {
        setTrack({ at: 1, tone: 'bad', back: 'going' });
        wait(BACK, () => {
          setTrack({ at: 1, tone: 'bad', back: 'home' });
          setHanded({ run, state: 'done' });
          setSpoken(`${run.response.status} ${run.response.title}. ${run.response.said} Nothing was handed on.`);
        });
        return;
      }
      setTrack({ at: 2, tone: 'message', back: 'none' });
      wait(HOP, () => {
        setTrack({ at: 3, tone: 'message', back: 'none' });
        wait(HOP, () => {
          setTrack({ at: 3, tone: 'ok', back: 'going' });
          wait(BACK, () => {
            setTrack({ at: 3, tone: 'ok', back: 'home' });
            setHanded({ run, state: 'done' });
            setSpoken(`${run.response.status} ${run.response.title}. ${run.response.said}`);
          });
        });
      });
    });
  };

  // ----- step four: the one real request. A read of a file this site
  // publishes about itself, made exactly as the console further down makes it.
  const askForReal = async () => {
    if (asking.current) return;
    asking.current = true;
    setReal({ state: 'asking' });
    setReadTrack({ at: 1, tone: 'message', back: 'none' });
    setSpoken(`Asking for ${FEED.file}.`);
    let answer = null;
    try {
      answer = await ask(FEED);
    } catch {
      answer = null;
    }
    asking.current = false;
    if (!alive.current) return;
    const told = digest(answer);
    serial.current += 1;
    setReal({ state: 'answered', serial: serial.current, answer, told });
    setReadTrack({ at: 1, tone: told.state === 'found' ? 'ok' : 'bad', back: 'going' });
    wait(BACK, () => setReadTrack((previous) => ({ ...previous, back: 'home' })));
    if (told.state === 'found') setSpoken(`${told.label}. ${FEED.file}, ${size(told.bytes)} in ${told.ms} milliseconds.`);
    else if (told.state === 'absent') setSpoken(absent(answer, FEED.file));
    else if (told.state === 'broken') setSpoken(`${FEED.file} came back, and it is not JSON.`);
    else setSpoken('The request did not complete.');
  };

  // ----- getting about
  const done = {
    write: Boolean(request.body.message && request.body.name),
    check: Boolean(checked && checked.state === 'done' && !checked.bare && checked.run.passed),
    relay: Boolean(handed && handed.state === 'done' && handed.run.passed),
    real: Boolean(real && real.state === 'answered' && real.told.state === 'found'),
  };

  // Brings the top of the walkthrough back under the bar when a shorter step
  // has left it out of sight, and puts the keyboard on the step's heading.
  const settle = (index) => {
    requestAnimationFrame(() => {
      const box = frame.current;
      if (!box) return;
      const room = box.closest('.room-scroll');
      if (room) {
        const top = box.getBoundingClientRect().top - room.getBoundingClientRect().top;
        const margin = parseFloat(getComputedStyle(box).scrollMarginTop) || 0;
        if (top < margin) room.scrollBy({ top: top - margin, behavior: reduced ? 'auto' : 'smooth' });
      }
      const heading = document.getElementById(titleId(uid, STEPS[index]));
      if (heading) heading.focus({ preventScroll: true });
    });
  };

  const go = (index) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, index));
    setAt(next);
    settle(next);
  };

  const again = () => {
    startOver();
    setDraft({ name: VISITOR, message: '' });
    setReal(null);
    setReadTrack(REST);
    go(0);
  };

  const onTabKeys = (event) => {
    let next = at;
    if (event.key === 'ArrowRight') next = (at + 1) % STEPS.length;
    else if (event.key === 'ArrowLeft') next = (at - 1 + STEPS.length) % STEPS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = STEPS.length - 1;
    else return;
    event.preventDefault();
    event.stopPropagation();
    setAt(next);
    const buttons = tabs.current ? tabs.current.querySelectorAll('[role="tab"]') : [];
    if (buttons[next]) buttons[next].focus();
  };

  const live = step.id === 'real';
  const wants = !request.body.name ? 'name' : !request.body.message ? 'message' : null;
  // The line under the route is the request as it last went to the check:
  // with its name left off, if that is how it was sent.
  const carried = step.id === 'check' && checked && checked.bare ? withoutName(request.body) : request.body;
  const preview = JSON.stringify(carried);

  // The row of two buttons that ends every step.
  const nav = (index) => (
    <div className="api-lesson-nav">
      {index > 0 && (
        <button type="button" className="api-button" onClick={() => go(index - 1)}>
          Back
        </button>
      )}
      {index < STEPS.length - 1 ? (
        <button
          type="button"
          className={done[STEPS[index].id] ? 'api-button api-button-solid' : 'api-button'}
          onClick={() => go(index + 1)}
        >
          Next: {STEPS[index + 1].title.replace(/^./, (letter) => letter.toLowerCase())}
          <Arrow />
        </button>
      ) : (
        <button type="button" className="api-button" onClick={again}>
          Start over
        </button>
      )}
    </div>
  );

  // ----- what each step shows for its result
  const checkRun = checked && checked.state === 'done' ? checked.run : null;
  const handRun = handed && handed.state === 'done' ? handed.run : null;
  const told = real && real.state === 'answered' ? real.told : null;

  let checkFoot = 'Not sent yet. Send looks at these two fields before anything else happens.';
  if (sending) checkFoot = 'Checking\u2026';
  else if (checkRun && checkRun.passed) checkFoot = 'Passed: the name and the message are both there. It has not gone anywhere yet.';
  else if (checkRun && checked.bare) checkFoot = 'Turned back, and it says why. Nothing was passed on. Now send the rehearsal with the name in place.';
  else if (checkRun) checkFoot = `Turned back, and it says why. Nothing was passed on. Go back a step, add a ${checkRun.verdict.field}, and send it again.`;

  const panels = {
    write: (
      <>
        <div className="api-lesson-words api-prose">
          <h3 id={titleId(uid, STEPS[0])} tabIndex={-1}>
            {STEPS[0].title}
          </h3>
          <p>{STEPS[0].says}</p>
          <div className="api-lesson-picks" role="group" aria-label="Messages to pick from">
            {SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className="api-lesson-pick"
                aria-pressed={draft.message === sample.message}
                onClick={() => pick(sample)}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
        <div className="api-lesson-side">
          <Pane title="Request" badge={<Method verb={METHOD} />} className="api-lesson-show">
            <pre className="api-code api-lesson-request">
              <code>
                <span className="tok-line">{request.line}</span>
                {'\n'}
                <Json text={request.text} />
              </code>
            </pre>
            <p className="api-pane-foot">
              <span>
                <b>A request.</b> {termsOf('write')[0].says}
              </span>
            </p>
          </Pane>
          <dl className="api-lesson-terms">
            {termsOf('write')
              .slice(1)
              .map((entry) => (
                <Term key={entry.id} entry={entry} />
              ))}
          </dl>
        </div>
        <div className="api-lesson-more">
          <div className="api-lesson-own">
            <div className="api-field">
              <label htmlFor={`${uid}-message`}>
                <span>Message</span>
                <code aria-hidden="true">message</code>
              </label>
              <input
                id={`${uid}-message`}
                type="text"
                autoComplete="off"
                placeholder="Pick one above, or type your own"
                value={draft.message}
                onChange={change('message')}
              />
            </div>
            <div className="api-field">
              <label htmlFor={`${uid}-name`}>
                <span>Your name</span>
                <code aria-hidden="true">name</code>
              </label>
              <input id={`${uid}-name`} type="text" autoComplete="off" value={draft.name} onChange={change('name')} />
            </div>
          </div>
          <p className="api-lesson-aside">No email address is asked for here. The real form needs one, so that I can reply.</p>
        </div>
        {nav(0)}
      </>
    ),

    check: (
      <>
        <div className="api-lesson-words api-prose">
          <h3 id={titleId(uid, STEPS[1])} tabIndex={-1}>
            {STEPS[1].title}
          </h3>
          <p>{STEPS[1].says}</p>
          {/* aria-disabled, not disabled: a button that goes dead while it has
              the keyboard's focus would drop that focus to the top of the page.
              A second press is turned away in `send`. */}
          <div className="api-lesson-actions">
            <button type="button" className="api-send" onClick={() => send(false)} aria-disabled={busy || undefined}>
              Send the rehearsal
            </button>
            <button type="button" className="api-button" onClick={() => send(true)} aria-disabled={busy || undefined}>
              Send it with the name missing
            </button>
          </div>
        </div>
        <div className="api-lesson-side">
          <Pane className="api-lesson-show" title="Check" badge={checkRun && (checkRun.passed ? <span className="api-status">Passed</span> : <Chip response={checkRun.response} />)}>
            <div className={checkRun ? 'api-arrival' : undefined} key={checkRun ? `${checked.bare}-${checkRun.passed}` : 'none'} data-ok={checkRun && !checkRun.passed ? 'false' : 'true'}>
              <ul className="api-lesson-fields" aria-label="What the check looks at">
                {(checkRun ? checkRun.verdict.fields : [{ field: 'name' }, { field: 'message' }]).map((entry) => (
                  <li key={entry.field} data-ok={entry.ok === undefined ? undefined : String(entry.ok)}>
                    <span className="api-lesson-mark">{entry.ok === undefined ? null : entry.ok ? <Tick /> : <Cross />}</span>
                    <code>{entry.field}</code>
                    <span>{entry.ok === undefined ? 'required' : entry.ok ? 'present' : 'missing'}</span>
                  </li>
                ))}
              </ul>
              {checkRun && !checkRun.passed && (
                <pre className="api-code api-lesson-reply">
                  <code>
                    <Json text={checkRun.response.text} />
                  </code>
                </pre>
              )}
              <p className="api-pane-foot">{checkFoot}</p>
            </div>
          </Pane>
          <dl className="api-lesson-terms">
            {termsOf('check').map((entry) => (
              <Term key={entry.id} entry={entry} />
            ))}
          </dl>
        </div>
        {nav(1)}
      </>
    ),

    relay: (
      <>
        <div className="api-lesson-words api-prose">
          <h3 id={titleId(uid, STEPS[2])} tabIndex={-1}>
            {STEPS[2].title}
          </h3>
          <p>{STEPS[2].says}</p>
          <div className="api-lesson-actions">
            <button type="button" className="api-send" onClick={hand} aria-disabled={busy || undefined}>
              Hand it to the relay
            </button>
          </div>
        </div>
        <div className="api-lesson-side">
          <Pane className="api-lesson-show" title="Response" badge={handRun && <Chip response={handRun.response} />}>
            {handRun ? (
              <div className="api-arrival" key={handRun.response.text} data-ok={handRun.passed ? 'true' : 'false'}>
                <pre className="api-code api-lesson-reply">
                  <code>
                    <Json text={handRun.response.text} />
                  </code>
                </pre>
                <p className="api-pane-foot">
                  {handRun.passed
                    ? 'Rehearsed: the relay and the inbox were drawn, not contacted. On the real form, this is the moment a message lands in my inbox.'
                    : `It did not pass the check, so nothing was handed on. Go back to the first step and add a ${handRun.verdict.field}.`}
                </p>
              </div>
            ) : (
              <p className="api-pane-empty">
                {handing ? 'On its way\u2026' : wants ? `The request has no ${wants} yet. Hand it over anyway and see what comes back.` : 'Nothing has been handed over yet. The reply shows up here.'}
              </p>
            )}
          </Pane>
        </div>
        {nav(2)}
      </>
    ),

    real: (
      <>
        <div className="api-lesson-words api-prose">
          <h3 id={titleId(uid, STEPS[3])} tabIndex={-1}>
            {STEPS[3].title}
          </h3>
          <p>{STEPS[3].says}</p>
          <div className="api-lesson-actions">
            <button type="button" className="api-button api-button-solid" onClick={askForReal} aria-disabled={fetching || undefined}>
              {fetching ? 'Asking\u2026' : real ? 'Ask again' : 'Send the real request'}
            </button>
          </div>
        </div>
        <div className="api-lesson-side">
          <Pane
            className="api-lesson-show"
            title="Response"
            badge={
              told &&
              told.label && (
                <span className="api-status" data-ok={told.state === 'found' ? 'true' : 'false'}>
                  {told.label}
                </span>
              )
            }
          >
            {told ? (
              <div className="api-arrival" key={real.serial} data-ok={told.state === 'found' ? 'true' : 'false'}>
                {told.state === 'found' && (
                  <p className="api-answer">
                    <code>{FEED.file}</code>
                    <span>
                      {size(told.bytes)} in {told.ms} ms
                    </span>
                  </p>
                )}
                {told.rows.length > 0 && (
                  <dl className="api-params api-lesson-glance">
                    {told.rows.map((row) => (
                      <div key={row.name}>
                        <dt>
                          <code>{row.name}</code>
                          <span className="api-peek">{row.value}</span>
                        </dt>
                        <dd>{row.says}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <p className="api-pane-foot">
                  {told.state === 'found' && (
                    <span>
                      A real request and a real reply: your browser asked, and the server this site is served from answered.
                      {told.rows.length > 0 && ' These lines are read out of it.'}
                    </span>
                  )}
                  {told.state === 'absent' && (
                    <span>
                      {absent(real.answer, FEED.file)} A real request all the same, with a real answer: the file is not there.
                    </span>
                  )}
                  {told.state === 'broken' && <span>Something came back under that name, and it is not JSON.</span>}
                  {told.state === 'failed' && <span>The request did not complete. Check the connection and ask again.</span>}
                  {told.state === 'found' && (
                    <button type="button" className="api-text-button" data-toward="down" onClick={() => onJump('get-metrics')}>
                      The whole reply
                      <Arrow />
                    </button>
                  )}
                </p>
              </div>
            ) : (
              <p className="api-pane-empty">{fetching ? `Asking for ${FEED.file}\u2026` : `${FEED.what} Nothing has been asked for yet.`}</p>
            )}
          </Pane>
        </div>
        {nav(3)}
      </>
    ),
  };

  return (
    <section className="api-section api-lesson" ref={sectionRef} data-section="lesson" aria-labelledby="api-lesson-title">
      <div className="api-prose">
        <h2 id="api-lesson-title" tabIndex={-1}>
          How an API works
        </h2>
        <p className="api-lead">Follow one message from the form to the reply.</p>
        <p>
          An API is how one program asks another to do something. This is a rehearsal: nothing you type here leaves the
          page, and the real form is further down.
        </p>
      </div>

      <div className="api-lesson-frame" ref={frame} data-step={step.id}>
        <div className="api-lesson-bar">
          <div className="api-lesson-tabs" role="tablist" aria-label="Steps of the walkthrough" ref={tabs} onKeyDown={onTabKeys}>
            {STEPS.map((entry, index) => (
              <button
                key={entry.id}
                type="button"
                role="tab"
                id={tabId(uid, entry)}
                aria-selected={index === at}
                aria-controls={panelId(uid, entry)}
                tabIndex={index === at ? 0 : -1}
                data-done={done[entry.id] || undefined}
                onClick={(event) => {
                  // Safari and Firefox on a Mac do not give a clicked button
                  // the keyboard, and the arrow keys work from the tab that has it.
                  event.currentTarget.focus({ preventScroll: true });
                  setAt(index);
                }}
              >
                <span className="api-lesson-no">{done[entry.id] ? <Tick /> : index + 1}</span>
                <span>
                  <span className="sr-only">Step {index + 1}: </span>
                  {entry.tab}
                  {done[entry.id] && <span className="sr-only">, done</span>}
                </span>
              </button>
            ))}
          </div>
          <Status tone={live ? 'good' : 'idle'} className="api-lesson-mode">
            {live ? 'Live: one read of this site' : 'Rehearsal: nothing is sent'}
          </Status>
        </div>

        <div className="api-lesson-route">
          <div className="api-lesson-tracks">
            <Route stations={STATIONS} track={track} shown={!live} />
            <Route stations={READ_STATIONS} track={readTrack} shown={live} />
          </div>
          <p className="api-lesson-envelope">
            <Method verb={live ? 'GET' : METHOD} />
            <code>{live ? localPath(FEED.file) : ENDPOINT}</code>
            {!live && (
              <span className="api-lesson-load">
                <Json text={preview} />
              </span>
            )}
          </p>
        </div>

        <div className="api-lesson-panels">
          {STEPS.map((entry, index) => (
            <div
              key={entry.id}
              role="tabpanel"
              id={panelId(uid, entry)}
              aria-labelledby={tabId(uid, entry)}
              className="api-lesson-panel"
              data-current={index === at || undefined}
            >
              {panels[entry.id]}
            </div>
          ))}
        </div>
        <p className="sr-only" role="status">
          {spoken}
        </p>
      </div>

      <div className="api-lesson-after">
        <p>
          <b>That is the first rung:</b> one request, one check, one reply. The reference below documents every endpoint
          on this floor the same way, and the build&rsquo;s own numbers are there to poll or subscribe to. The larger
          systems are a ride away.
        </p>
        <ul className="api-lesson-onward">
          <li>
            <button type="button" className="api-text-button" data-toward="down" onClick={() => onJump('post-contact')}>
              The real form: POST /contact
              <Arrow />
            </button>
          </li>
          <li>
            <button type="button" className="api-text-button" data-toward="down" onClick={() => onJump('get-metrics')}>
              Numbers to subscribe to: GET /metrics.json
              <Arrow />
            </button>
          </li>
        </ul>
        <ul className="api-lesson-rides">
          {ONWARD.map((floor) => (
            <li key={floor.slug}>
              <button type="button" onClick={() => ride(floor.slug)} aria-label={`Ride to ${floor.name}, floor ${floor.key}. ${floor.blurb}`}>
                <span className="api-key" aria-hidden="true">
                  {floor.key}
                </span>
                <span className="api-request-text">
                  <b>{floor.name}</b>
                  <span>{floor.blurb}</span>
                </span>
                <span className="api-lesson-ride">
                  Ride
                  <Arrow />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
