import { useEffect, useMemo, useRef, useState } from 'react';
import '@fontsource-variable/figtree';
import FloorShell from '../../shared/FloorShell.jsx';
import { Status } from '../../shared/charts.jsx';
import { useBuilding } from '../../building/context.js';
import { FLOORS } from '../../building/floors.js';
import { useInterval } from '../../shared/hooks.js';
import { looksLikeEmail, mailConfigured, mailLive, sendMail } from '../../shared/email.js';
import { PROFILE } from '../../content/profile.js';
import Stage from '../../shared/stage/Stage.jsx';
import { sketch } from './globe.js';
import {
  ERRORS,
  EXAMPLES,
  EXPRESS_KEYS,
  EXPRESS_PARAMS,
  EXPRESS_REQUEST,
  EXPRESS_RESPONSES,
  NAV,
  NAV_GROUPS,
  PARAMS,
  TOPICS,
  buildRequest,
  curlLine,
  requestJson,
} from './reference.js';
import { attend, collectOutcome, inFlight, keepDraft, keptDraft, send, waitingOutcome } from './outbox.js';
import { Arrow, CodeScroll, Json, Method, Outward, Pane } from './parts.jsx';
import Metrics from './Metrics.jsx';
import Lesson from './Lesson.jsx';
import './contact.css';
// The walkthrough's own rules, after the floor's: it is built from the floor's
// panes, chips and fields, and only says where it differs from them.
import './lesson.css';

const CLOCK = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

// The sentence for an address that is not one, exactly as the mail helper says it.
const EMAIL_INVALID = ERRORS.find((entry) => entry.code === 'email_invalid').message;

// The key that sends with Enter: Command on Apple keyboards, Control elsewhere.
const APPLE =
  typeof navigator !== 'undefined' &&
  /mac|iphone|ipad/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '');

// The globe in the introduction. three.js and the figure arrive after the page;
// until they do, and wherever there is no WebGL, a line sketch holds the place.
const scene = () => import('./scene.js');
const SKETCH = sketch();
const NO_SHOT = {};

// The three ends of the route the globe draws, in a visitor's words.
const GLOBE_ENDS = [
  { id: 'you', label: 'You' },
  { id: 'relay', label: 'Mail relay' },
  { id: 'inbox', label: 'My inbox' },
];

// The way down into the walkthrough, as the four stops of the route it follows.
const TRACE = ['request', 'check', 'relay', 'reply'];
// How long that line takes to play once, in milliseconds (see contact.css).
const TRACE_PLAYS = 2600;

// Smooth scrolling, unless the visitor has asked for less motion.
function glide() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

// An example message, with the parts to replace picked out.
function Template({ text }) {
  return text.split(/(\[[^\]]+\])/).map((part, index) =>
    part.startsWith('[') ? (
      <span key={index} className="tok-slot">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function Endpoint({ verb, path, id }) {
  return (
    <h2 className="api-endpoint" id={id}>
      <Method verb={verb} />
      <span>{path}</span>
    </h2>
  );
}

// The sentence under a field that the last request was turned back for.
function FieldError({ failure, field }) {
  if (!failure || failure.field !== field) return null;
  return (
    <p className="api-field-error" id={`api-error-${field}`}>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M8 4.6v4M8 11v.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      {failure.message}
    </p>
  );
}

// A response as the floor shows it when it came back while the visitor was on
// another floor: marked, so the page does not move the visitor to it as it
// would to one they had just waited for.
const whileAway = (outcome) => ({ ...outcome.response, away: true });

// And the sentence beside Send that says so, until the form is used again.
function awayNote(outcome) {
  if (!outcome.ok) return 'This is the answer to the message you sent before you left this floor. What you typed is still in the form.';
  if (outcome.dryRun) return 'The request you sent before you left this floor was rehearsed. Nothing was sent.';
  return 'The message you sent before you left this floor went through. It has been taken out of the form, so it cannot go twice.';
}

export default function Contact() {
  const { active, floor, ride, recall } = useBuilding();
  const [current, setCurrent] = useState(NAV[0].id);
  // What the visitor has typed, kept by the outbox for as long as the page is
  // open, so that a ride to another floor and back does not lose a
  // half-written message.
  const [form, setForm] = useState(keptDraft);
  // What a send came to while the floor was not up to be told, if one did.
  const [missed] = useState(waitingOutcome);
  // A send can outlast the floor: coming back before it is answered finds it
  // still sending.
  const [phase, setPhase] = useState(() => (inFlight() ? 'sending' : missed ? (missed.ok ? 'done' : 'failed') : 'idle'));
  const [response, setResponse] = useState(() => (missed ? whileAway(missed) : null));
  const [failure, setFailure] = useState(() => (missed ? missed.failure : null));
  // The request the last response answered, shown in place of the live one
  // until the form changes again.
  const [answered, setAnswered] = useState(() => (missed && missed.ok ? missed.sent : null));
  // The visitor's own request, for the globe to draw once it has been sent.
  const [shot, setShot] = useState(null);
  const [note, setNote] = useState(() => (missed ? awayNote(missed) : null));
  const [now, setNow] = useState(() => new Date());
  // The line under the introduction that leads into the walkthrough plays
  // once each time the visitor steps onto the floor, then rests.
  const [arrived, setArrived] = useState(false);
  const sections = useRef({});
  const fields = useRef({});
  const nav = useRef(null);
  const tryIt = useRef(null);
  const reply = useRef(null);
  // True while the page itself is moving the focus, and has already decided
  // where the field should sit.
  const guided = useRef(false);

  // The outbox follows a send to its answer and tells whoever is on the floor.
  useEffect(() => {
    const told = (outcome) => {
      setResponse(outcome.response);
      if (!outcome.ok) {
        setFailure(outcome.failure);
        setPhase('failed');
        return;
      }
      setAnswered(outcome.sent);
      setForm((previous) => ({ ...previous, topic: '', message: '' }));
      setPhase('done');
      setShot((previous) => ({
        id: previous ? previous.id + 1 : 1,
        sent: !outcome.dryRun,
        status: outcome.dryRun ? 'Rehearsal: stopped here' : 'Sent',
      }));
    };
    const stop = attend(told);
    // What waited for this visit has been shown, so it is taken. An answer
    // that landed between the first drawing and this line is told now.
    const landed = collectOutcome();
    if (landed && landed !== missed) told(landed);
    return stop;
  }, [missed]);

  useEffect(() => {
    keepDraft(form);
  }, [form]);

  useInterval(() => setNow(new Date()), active ? 30000 : null);

  useEffect(() => {
    if (!active) return undefined;
    setArrived(true);
    const timer = setTimeout(() => setArrived(false), TRACE_PLAYS);
    return () => {
      clearTimeout(timer);
      setArrived(false);
    };
  }, [active]);

  // Highlight the section being read in the navigation.
  useEffect(() => {
    if (!active || typeof IntersectionObserver === 'undefined') return undefined;
    const nodes = NAV.map((entry) => sections.current[entry.id]).filter(Boolean);
    if (!nodes.length) return undefined;
    const seen = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.dataset.section, entry.isIntersecting);
        // Where two sections share the reading band, the lower one is the
        // one arriving.
        const reading = NAV.filter((item) => seen.get(item.id)).pop();
        if (reading) setCurrent(reading.id);
      },
      { root: nodes[0].closest('.room-scroll'), rootMargin: '-16% 0px -72% 0px' },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [active]);

  // On narrow screens the navigation is a row that scrolls sideways: keep the
  // current entry in view there.
  useEffect(() => {
    const row = nav.current;
    if (!active || !row || row.scrollWidth <= row.clientWidth) return;
    const button = row.querySelector('[aria-current="true"]');
    if (!button) return;
    row.scrollTo({ left: button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2, behavior: glide() });
  }, [current, active]);

  // After a response: put the visitor in the field that was turned back, or
  // bring the response into view when it sits below the form.
  useEffect(() => {
    if (!response || response.away) return;
    const node = response.field ? fields.current[response.field] : null;
    if (node) {
      place(node);
      node.scrollIntoView({ behavior: glide(), block: 'center' });
    } else if (reply.current) {
      reply.current.scrollIntoView({ behavior: glide(), block: 'nearest' });
    }
  }, [response]);

  const register = (id) => (node) => {
    sections.current[id] = node;
  };

  const field = (key) => (node) => {
    fields.current[key] = node;
  };

  // Puts the keyboard in a field without the browser's own scroll to it.
  const place = (node) => {
    guided.current = true;
    node.focus({ preventScroll: true });
    guided.current = false;
  };

  // A text field that takes the focus is scrolled to by its caret, which can
  // leave the field under the bar at the top of the window or behind the dock
  // at the bottom. This moves it clear of both, by the margins the stylesheet
  // gives every control.
  const keepClear = (event) => {
    const node = event.target;
    if (guided.current || !node.matches('input, select, textarea')) return;
    requestAnimationFrame(() => {
      const room = node.closest('.room-scroll');
      if (!room || document.activeElement !== node) return;
      const style = getComputedStyle(node);
      const frame = room.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      const top = frame.top + (parseFloat(style.scrollMarginTop) || 0);
      const bottom = frame.bottom - (parseFloat(style.scrollMarginBottom) || 0);
      if (box.top < top) room.scrollBy({ top: box.top - top });
      else if (box.bottom > bottom) room.scrollBy({ top: Math.min(box.bottom - bottom, box.top - top) });
    });
  };

  const jump = (id) => {
    const node = sections.current[id];
    if (!node) return;
    node.scrollIntoView({ behavior: glide(), block: 'start' });
    setCurrent(id);
  };

  // Down into the walkthrough, with the keyboard on its heading, so that the
  // next Tab is its first step.
  const goDeeper = () => {
    const node = sections.current.lesson;
    if (!node) return;
    node.scrollIntoView({ behavior: glide(), block: 'start' });
    setCurrent('lesson');
    const title = node.querySelector('h2');
    if (title) title.focus({ preventScroll: true });
  };

  // Straight to the form, for a visitor who arrived by keyboard.
  const skipToForm = () => {
    if (tryIt.current) tryIt.current.scrollIntoView({ behavior: glide(), block: 'start' });
    setCurrent('post-contact');
    if (fields.current.name) place(fields.current.name);
  };

  const globe = useMemo(() => (shot ? { shot } : NO_SHOT), [shot]);
  const body = useMemo(() => answered ?? buildRequest(form), [answered, form]);
  const bodyText = useMemo(() => requestJson(body), [body]);
  const curl = useMemo(() => curlLine(body), [body]);

  const update = (key) => (event) => {
    const value = event.target.value;
    setForm((previous) => ({ ...previous, [key]: value }));
    setAnswered(null);
    setNote(null);
    if (failure && failure.field === key) setFailure(null);
  };

  // An address that is plainly not one is said so on the way out of the field,
  // before anything is sent.
  const checkEmail = () => {
    const value = form.email.trim();
    if (value && !looksLikeEmail(value)) setFailure({ field: 'email', message: EMAIL_INVALID, early: true });
  };

  // Command or Control with Enter sends, from anywhere in the form.
  const sendFromKeys = (event) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    if (tryIt.current) tryIt.current.requestSubmit();
  };

  // One message at a time. The outbox says whether one is on its way, and it
  // knows even when this floor was taken down and put up again in between.
  const submit = (event) => {
    event.preventDefault();
    if (inFlight()) return;
    const journey = send(sendMail, buildRequest(form), {
      name: form.name,
      email: form.email,
      subject: form.topic || undefined,
      message: form.message,
      trap: form.trap,
    });
    if (!journey) return;
    setPhase('sending');
    setFailure(null);
    setNote(null);
  };

  const fillFrom = (example) => {
    setForm((previous) => ({ ...previous, topic: example.topic, message: example.message }));
    setAnswered(null);
    setFailure(null);
    setNote(null);
    if (tryIt.current) tryIt.current.scrollIntoView({ behavior: glide(), block: 'start' });
    setCurrent('post-contact');
    const next = !form.name.trim() ? 'name' : !form.email.trim() ? 'email' : 'message';
    const node = fields.current[next];
    if (node) place(node);
  };

  const sending = phase === 'sending';
  const invalid = failure ? failure.field : null;
  const service = !mailLive
    ? { tone: 'idle', label: 'Dry run on the dev server' }
    : mailConfigured
      ? { tone: 'good', label: 'Accepting requests' }
      : { tone: 'warning', label: 'Mail keys missing on this build' };
  const spoken = sending
    ? 'Sending the request.'
    : failure && failure.early
      ? failure.message
      : response
        ? `${response.status} ${response.title}. ${response.said}`
        : '';

  const flag = (key) => ({
    'aria-invalid': invalid === key || undefined,
    'aria-describedby': invalid === key ? `api-error-${key}` : undefined,
  });

  return (
    <FloorShell className={active ? 'contact' : 'contact contact-doorway'} viz="dark">
      <button type="button" className="api-skip" onClick={skipToForm}>
        Skip to the form
      </button>
      <header className="api-top">
        <div className="api-top-inner">
          <p className="api-brand">
            <span className="api-brand-mark" aria-hidden="true">
              {'{ }'}
            </span>
            zwinger
            <span className="api-brand-sub">API reference</span>
            <span className="api-version">v1</span>
          </p>
          <Status tone={service.tone} className="api-service">
            {service.label}
          </Status>
          <div className="api-top-actions">
            <a className="api-top-link" href={PROFILE.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
              <Outward />
            </a>
            <a className="api-top-link" href={PROFILE.github} target="_blank" rel="noreferrer">
              GitHub
              <Outward />
            </a>
          </div>
        </div>
      </header>

      <div className="api-shell">
        <nav className="api-nav" aria-label="Reference sections" ref={nav}>
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="api-nav-group">
              <p className="api-nav-title" id={`api-nav-${group.title.toLowerCase()}`}>
                {group.title}
              </p>
              <ul aria-labelledby={`api-nav-${group.title.toLowerCase()}`}>
                {group.items.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      aria-current={current === entry.id ? 'true' : undefined}
                      data-endpoint={entry.method ? '' : undefined}
                      onClick={() => jump(entry.id)}
                    >
                      {entry.method && <Method verb={entry.method} />}
                      <span>{entry.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <main className="api-main">
          <section className="api-section api-intro" ref={register('intro')} data-section="intro" aria-labelledby="api-title">
            <div className="api-hero">
              <div className="api-prose api-hero-head">
                <h1 id="api-title">Contact API</h1>
                <p className="api-lead">One endpoint. It reaches me.</p>
              </div>
              <div className="api-prose api-hero-do">
                <div className="api-intro-actions">
                  <button type="button" className="api-button api-button-solid" onClick={() => jump('post-contact')}>
                    Write to me
                    <Arrow />
                  </button>
                  <button type="button" className="api-button" onClick={() => jump('examples')}>
                    Good first requests
                  </button>
                </div>
                <button type="button" className="api-deeper" data-live={arrived || undefined} onClick={goDeeper}>
                  <span className="api-deeper-words">New to APIs? Follow one message through.</span>
                  <span className="api-deeper-trace" aria-hidden="true">
                    {TRACE.map((stop, index) => (
                      <span key={stop} style={{ '--i': index }}>
                        {stop}
                      </span>
                    ))}
                  </span>
                  <span className="api-deeper-way" aria-hidden="true">
                    <Arrow />
                  </span>
                </button>
              </div>
              <figure className="api-figure">
                <Stage
                  className="api-globe"
                  load={scene}
                  params={globe}
                  label="Illustration of the route a message takes. A globe drawn as a grid of dots, with three marked points: you, the mail relay and my inbox. A light travels from you through the relay to the inbox, and a second light, the reply, travels back to you. It is a drawing of the route, not a map."
                >
                  <svg className="api-globe-sketch" viewBox="0 0 100 100" focusable="false">
                    <path className="api-sketch-back" d={SKETCH.back} />
                    <path className="api-sketch-front" d={SKETCH.front} />
                    <circle className="api-sketch-rim" cx="50" cy="50" r={SKETCH.rim} />
                    {SKETCH.stations.map((station) => (
                      <g key={station.name}>
                        <circle className="api-sketch-glow" cx={station.x} cy={station.y} r="2.4" />
                        <circle className="api-sketch-end" cx={station.x} cy={station.y} r="0.7" />
                      </g>
                    ))}
                  </svg>
                  {GLOBE_ENDS.map((end) => (
                    <span key={end.id} className="api-globe-tag" data-globe-tag={end.id}>
                      <span>
                        <b>{end.label}</b>
                        <i />
                      </span>
                    </span>
                  ))}
                  <span className="api-globe-tag api-globe-tag-own" data-globe-tag="own">
                    <span>
                      <b>Your message</b>
                    </span>
                  </span>
                </Stage>
                <figcaption>
                  <span className="api-globe-key">
                    <span data-kind="request">your message</span>
                    <span data-kind="response">my reply</span>
                  </span>
                  <b>Fig. 1</b> The route of a message: from you, through the mail relay, to one inbox, and a reply
                  back. A drawing, not a map. The loop is the same every time; what you write is the part that changes.
                  {shot &&
                    (shot.sent
                      ? ' The bright one was yours.'
                      : ' The bright one was your rehearsal: it stopped at the relay, because a development build sends nothing.')}
                </figcaption>
              </figure>
              <div className="api-prose api-hero-facts">
                <p>
                  It is a real form: what you send lands in my inbox. The other endpoints only read, and nothing here
                  needs an account.
                </p>
                <h2 className="api-sub">At a glance</h2>
                <dl className="api-facts">
                  <div>
                    <dt>Transport</dt>
                    <dd>A form on this page, relayed by EmailJS</dd>
                  </div>
                  <div>
                    <dt>Authentication</dt>
                    <dd>None</dd>
                  </div>
                  <div>
                    <dt>Format</dt>
                    <dd>Plain text</dd>
                  </div>
                  <div>
                    <dt>Served from</dt>
                    <dd>
                      {PROFILE.location} · {PROFILE.timezone}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>

          <Lesson sectionRef={register('lesson')} onJump={jump} />

          <section className="api-section" ref={register('auth')} data-section="auth" aria-labelledby="api-auth">
            <div className="api-split">
              <div className="api-prose">
                <h2 id="api-auth">Authentication</h2>
                <p className="api-lead">None. Say who you are.</p>
                <p>
                  There is no key to request and nothing to sign up for. The name and email fields do the work a
                  credential would: they tell me who is asking and where a reply should go.
                </p>
              </div>
              <Pane title="Headers">
                <pre className="api-code">
                  <code>
                    <span className="tok-comment"># No key. No OAuth. No sign-up.</span>
                    {'\n'}
                    <span className="tok-key">Authorization</span>
                    <span className="tok-punct">: </span>
                    <span className="tok-string">none</span>
                    {'\n'}
                    <span className="tok-key">From</span>
                    <span className="tok-punct">: </span>
                    <span className="tok-string">a person, with a name</span>
                  </code>
                </pre>
              </Pane>
            </div>
          </section>

          <section
            className="api-section"
            ref={register('post-contact')}
            data-section="post-contact"
            aria-labelledby="api-post"
          >
            <div className="api-split api-split-console">
              <div className="api-prose api-area-head">
                <Endpoint verb="POST" path="/contact" id="api-post" />
                <p>
                  Sends me a message. It is the only endpoint that writes anything, and the console below is the real
                  client for it: what you send from here goes to my inbox.
                </p>
              </div>

              <form
                className="api-console api-area-form"
                ref={tryIt}
                onSubmit={submit}
                onKeyDown={sendFromKeys}
                onFocus={keepClear}
                noValidate
                aria-labelledby="api-try"
              >
                <div className="api-console-head">
                  <h3 id="api-try">Try it</h3>
                  <p className="api-console-keys">
                    <span className="sr-only">{APPLE ? 'Command' : 'Control'} and Enter send the request.</span>
                    <span className="api-keys" aria-hidden="true">
                      <kbd>{APPLE ? '⌘' : 'Ctrl'}</kbd>
                      <kbd>Enter</kbd>
                      sends
                    </span>
                  </p>
                </div>

                <div className="api-fields">
                  <div className="api-field">
                    <label htmlFor="api-name">
                      <span>Your name</span>
                      <code aria-hidden="true">name</code>
                    </label>
                    <input
                      id="api-name"
                      ref={field('name')}
                      type="text"
                      name="name"
                      autoComplete="name"
                      required
                      value={form.name}
                      onChange={update('name')}
                      {...flag('name')}
                    />
                    <FieldError failure={failure} field="name" />
                  </div>
                  <div className="api-field">
                    <label htmlFor="api-email">
                      <span>Your email</span>
                      <code aria-hidden="true">email</code>
                    </label>
                    <input
                      id="api-email"
                      ref={field('email')}
                      type="email"
                      name="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="off"
                      spellCheck="false"
                      placeholder="Where I can reply"
                      required
                      value={form.email}
                      onChange={update('email')}
                      onBlur={checkEmail}
                      {...flag('email')}
                    />
                    <FieldError failure={failure} field="email" />
                  </div>
                  <div className="api-field api-field-wide">
                    <label htmlFor="api-topic">
                      <span>
                        Topic <span className="api-optional">optional</span>
                      </span>
                      <code aria-hidden="true">topic</code>
                    </label>
                    <select id="api-topic" name="topic" value={form.topic} onChange={update('topic')}>
                      <option value="">Choose a topic</option>
                      {TOPICS.map((topic) => (
                        <option key={topic} value={topic}>
                          {topic}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="api-field api-field-wide">
                    <label htmlFor="api-message">
                      <span>Message</span>
                      <code aria-hidden="true">message</code>
                    </label>
                    <textarea
                      id="api-message"
                      ref={field('message')}
                      name="message"
                      rows={7}
                      required
                      value={form.message}
                      onChange={update('message')}
                      {...flag('message')}
                    />
                    <FieldError failure={failure} field="message" />
                    <p className="api-field-hint">
                      <button
                        type="button"
                        className="api-text-button"
                        data-toward="down"
                        onClick={() => jump('examples')}
                      >
                        Start from an example
                        <Arrow />
                      </button>
                    </p>
                  </div>
                  <div className="api-trap" aria-hidden="true">
                    <label htmlFor="api-leave-blank">Leave this field empty</label>
                    <input
                      id="api-leave-blank"
                      type="text"
                      name="leave_blank"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.trap}
                      onChange={update('trap')}
                    />
                  </div>
                </div>

                <div className="api-console-foot">
                  {/* aria-disabled, not disabled: a button that goes dead while it
                      has the keyboard's focus would drop that focus to the top of
                      the page. A second press is turned away in `submit`. */}
                  <button
                    type="submit"
                    className="api-send"
                    aria-disabled={sending || undefined}
                    aria-keyshortcuts="Meta+Enter Control+Enter"
                  >
                    {sending ? 'Sending…' : 'Send request'}
                  </button>
                  {failure && !failure.field ? (
                    <p className="api-form-error">
                      {note && `${note} `}
                      {failure.message}{' '}
                      <a href={PROFILE.linkedin} target="_blank" rel="noreferrer">
                        Open LinkedIn
                      </a>
                    </p>
                  ) : note ? (
                    <p className="api-form-note">{note}</p>
                  ) : (
                    <p>
                      {mailLive
                        ? 'This site has no server of its own. The form hands your message to a mail relay, which forwards it to me.'
                        : 'This is the development server: Send rehearses the request and delivers nothing.'}
                    </p>
                  )}
                </div>
                <p className="sr-only" role="status" aria-live="polite">
                  {spoken}
                </p>
              </form>

              <div className="api-stack api-area-stack">
                <Pane title="Request" badge={<Method verb="POST" />} copy={bodyText}>
                  <CodeScroll
                    className="api-code-body"
                    label={answered ? 'The request body that was answered' : 'The request body, as typed so far'}
                  >
                    <Json text={bodyText} />
                  </CodeScroll>
                  <CodeScroll className="api-code-curl" label="The same request as a curl command">
                    {curl}
                  </CodeScroll>
                  <p className="api-pane-foot">
                    {answered
                      ? 'This is the request that got that response. Typing in the form starts a new one.'
                      : 'A picture of the request, built from what is in the form. Only the Send button actually sends.'}
                  </p>
                </Pane>

                <Pane
                  title="Response"
                  className="api-pane-response"
                  paneRef={reply}
                  badge={
                    response &&
                    !sending && (
                      <span className="api-status" data-ok={response.ok ? 'true' : 'false'}>
                        {response.status} {response.title}
                      </span>
                    )
                  }
                >
                  {sending ? (
                    <p className="api-pane-empty">Sending…</p>
                  ) : response ? (
                    <div className="api-arrival" key={response.at} data-ok={response.ok ? 'true' : 'false'}>
                      <pre className="api-code">
                        <code>
                          <Json text={response.text} />
                        </code>
                      </pre>
                      <p className="api-pane-foot">
                        {response.ok
                          ? response.dryRun
                            ? `Rehearsed in ${response.ms} ms. Nothing was sent.`
                            : `Handed to the mail relay in ${response.ms} ms. Thank you.`
                          : 'Nothing was sent. What you typed is still in the form.'}
                        {response.ok && !response.away && (
                          <button
                            type="button"
                            className="api-text-button"
                            data-toward="up"
                            onClick={() => jump('intro')}
                          >
                            {response.dryRun ? 'Watch the rehearsal on the globe' : 'Watch it travel on the globe'}
                            <Arrow />
                          </button>
                        )}
                      </p>
                    </div>
                  ) : (
                    <p className="api-pane-empty">No response yet. Send a request and it shows up here.</p>
                  )}
                </Pane>
              </div>

              <div className="api-prose api-area-params">
                <h3 className="api-sub">Body parameters</h3>
                <dl className="api-params">
                  {PARAMS.map((param) => (
                    <div key={param.name}>
                      <dt>
                        <code>{param.name}</code>
                        <span className="api-type">{param.type}</span>
                        <span className="api-need" data-required={param.required || undefined}>
                          {param.required ? 'required' : 'optional'}
                        </span>
                      </dt>
                      <dd>
                        {param.text}
                        {param.values && (
                          <span className="api-enum">
                            {param.values.map((value) => (
                              <code key={value}>{value}</code>
                            ))}
                          </span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </section>

          <Metrics active={active} sectionRef={register('get-metrics')} />

          <section
            className="api-section"
            ref={register('get-express')}
            data-section="get-express"
            aria-labelledby="api-express"
          >
            <div className="api-split">
              <div className="api-prose">
                <Endpoint verb="GET" path="/express" id="api-express" />
                <p className="api-lead">Not on any floor. Earned at the lever.</p>
                <p>
                  Returns the résumé desk: a version of my résumé for each kind of role, and a matcher that reads a
                  job description. It is the one stop that <code>/floors</code> does not list, and nothing in the
                  building links to it. This page documents the request and cannot make it. It is made by hand, in the
                  elevator.
                </p>
                <h3 className="api-sub">Request</h3>
                <p>
                  Go back to the elevator and turn the lever, fast. Dragging the lever and scrolling over the cab both
                  count.
                </p>
                <dl className="api-params">
                  {EXPRESS_PARAMS.map((param) => (
                    <div key={param.name}>
                      <dt>
                        <code>{param.name}</code>
                        <span className="api-type">{param.type}</span>
                        <span className="api-value">{param.value}</span>
                      </dt>
                      <dd>{param.text}</dd>
                    </div>
                  ))}
                </dl>
                <h3 className="api-sub">From a keyboard</h3>
                <p>
                  A keyboard has nothing to whirl, so there the same request is {EXPRESS_KEYS.presses} quick presses of
                  the same arrow key, inside {EXPRESS_KEYS.within}.
                </p>
              </div>
              <Pane title="By hand" badge={<Method verb="GET" />} className="api-pane-express">
                <pre className="api-code">
                  <code>
                    <span className="tok-line">GET /express</span>
                    {'\n'}
                    {EXPRESS_REQUEST.map(([key, value]) => (
                      <span key={key}>
                        <span className="tok-key">{key}</span>
                        <span className="tok-punct">: </span>
                        <span className="tok-string">{value}</span>
                        {'\n'}
                      </span>
                    ))}
                  </code>
                </pre>
                <ul className="api-answers" aria-label="What the lever answers">
                  {EXPRESS_RESPONSES.map((answer) => (
                    <li key={answer.status}>
                      <span className="api-status" data-ok={answer.ok ? 'true' : 'false'}>
                        {answer.status} {answer.title}
                      </span>
                      <span>{answer.text}</span>
                    </li>
                  ))}
                </ul>
                <div className="api-pane-action">
                  <button type="button" className="api-button api-button-solid" onClick={() => recall()}>
                    Back to the elevator
                    <Arrow />
                  </button>
                  <p>This page cannot turn the lever for you.</p>
                </div>
              </Pane>
            </div>
          </section>

          <section
            className="api-section"
            ref={register('get-profiles')}
            data-section="get-profiles"
            aria-labelledby="api-profiles"
          >
            <div className="api-split">
              <div className="api-prose">
                <h2 className="api-endpoint" id="api-profiles">
                  <Method verb="GET" />
                  <span>/linkedin</span>
                  <span className="api-endpoint-and">and</span>
                  <span>/github</span>
                </h2>
                <p>
                  Redirects to my profiles. LinkedIn has the work history and is the other way to reach me. GitHub has
                  the public code, this site included.
                </p>
              </div>
              <Pane
                title="Redirects"
                badge={
                  <span className="api-status" data-ok="true">
                    302 Found
                  </span>
                }
              >
                <ul className="api-requests">
                  <li>
                    <a href={PROFILE.linkedin} target="_blank" rel="noreferrer">
                      <Method verb="GET" />
                      <span className="api-request-text">
                        <code>/linkedin</code>
                        <span>Location: {PROFILE.linkedinLabel}</span>
                      </span>
                      <Outward />
                    </a>
                  </li>
                  <li>
                    <a href={PROFILE.github} target="_blank" rel="noreferrer">
                      <Method verb="GET" />
                      <span className="api-request-text">
                        <code>/github</code>
                        <span>Location: {PROFILE.githubLabel}</span>
                      </span>
                      <Outward />
                    </a>
                  </li>
                </ul>
              </Pane>
            </div>
          </section>

          <section className="api-section" ref={register('get-floors')} data-section="get-floors" aria-labelledby="api-floors">
            <div className="api-prose">
              <Endpoint verb="GET" path="/floors" id="api-floors" />
              <p>Lists the building. Each row is a stop of the elevator, top floor first. Ride takes you there.</p>
            </div>
            <Pane
              title="Response"
              badge={
                <span className="api-status" data-ok="true">
                  200 OK
                </span>
              }
              className="api-pane-table"
            >
              <div className="api-table-wrap">
                <table className="api-table api-table-floors" role="table" aria-labelledby="api-floors">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader" className="api-col-key">
                        Key
                      </th>
                      <th scope="col" role="columnheader" className="api-col-code">
                        Code
                      </th>
                      <th scope="col" role="columnheader" className="api-col-name">
                        Name
                      </th>
                      <th scope="col" role="columnheader" className="api-col-genre">
                        Genre
                      </th>
                      <th scope="col" role="columnheader" className="api-col-what">
                        What is there
                      </th>
                      <th scope="col" role="columnheader" className="api-col-ride">
                        <span className="sr-only">Ride</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {[...FLOORS].reverse().map((entry) => (
                      <tr key={entry.slug} role="row" data-here={entry.slug === floor.slug || undefined}>
                        <td role="cell" className="api-col-key">
                          <span className="api-key">{entry.key}</span>
                        </td>
                        <td role="cell" className="api-col-code">
                          <code>{entry.code}</code>
                        </td>
                        <th scope="row" role="rowheader" className="api-col-name">
                          {entry.name}
                        </th>
                        <td role="cell" className="api-col-genre">
                          {entry.genre}
                        </td>
                        <td role="cell" className="api-col-what">
                          {entry.blurb}
                        </td>
                        <td role="cell" className="api-col-ride">
                          {entry.slug === floor.slug ? (
                            <span className="api-here">You are here</span>
                          ) : (
                            <button
                              type="button"
                              className="api-ride"
                              onClick={() => ride(entry.slug)}
                              aria-label={`Ride to ${entry.name}`}
                            >
                              Ride
                              <Arrow />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Pane>
          </section>

          <section className="api-section" ref={register('errors')} data-section="errors" aria-labelledby="api-errors">
            <div className="api-prose">
              <h2 id="api-errors">Errors</h2>
              <p>
                An error is a status and one sentence. The form keeps what you typed and puts you back in the field that
                needs attention.
              </p>
            </div>
            <div className="api-table-card">
              <table className="api-table api-table-errors" role="table" aria-labelledby="api-errors">
                <thead role="rowgroup">
                  <tr role="row">
                    <th scope="col" role="columnheader">
                      Status
                    </th>
                    <th scope="col" role="columnheader">
                      Code
                    </th>
                    <th scope="col" role="columnheader">
                      When
                    </th>
                    <th scope="col" role="columnheader">
                      What it says
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {ERRORS.map((entry) => (
                    <tr key={entry.code} role="row">
                      <td role="cell" className="api-error-status">
                        <span className="api-status" data-ok="false">
                          {entry.status}
                          <span className="api-error-title"> {entry.title}</span>
                        </span>
                      </td>
                      <td role="cell" className="api-error-code">
                        <code>{entry.code}</code>
                      </td>
                      <td role="cell" className="api-error-when">
                        {entry.when}
                      </td>
                      <td role="cell" className="api-error-text">
                        {entry.message}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="api-section" ref={register('limits')} data-section="limits" aria-labelledby="api-limits">
            <div className="api-split">
              <div className="api-prose">
                <h2 id="api-limits">Rate limits</h2>
                <p className="api-lead">One person, on Central Time.</p>
                <p>
                  There is one of me, in Minnesota. Every request is read by a person, so one message that says what you
                  need is worth more than three short ones.
                </p>
              </div>
              <Pane title="Response headers">
                <pre className="api-code">
                  <code>
                    {[
                      ['X-RateLimit-Limit', '1 person'],
                      ['X-RateLimit-Policy', 'one request is plenty'],
                      ['X-Server-Timezone', 'America/Chicago'],
                      ['X-Server-Time', CLOCK.format(now)],
                    ].map(([key, value]) => (
                      <span key={key}>
                        <span className="tok-key">{key}</span>
                        <span className="tok-punct">: </span>
                        <span className="tok-string">{value}</span>
                        {'\n'}
                      </span>
                    ))}
                  </code>
                </pre>
              </Pane>
            </div>
          </section>

          <section className="api-section" ref={register('examples')} data-section="examples" aria-labelledby="api-examples">
            <div className="api-prose">
              <h2 id="api-examples">Good first requests</h2>
              <p>
                Three requests that are easy to answer. Use one to fill in the console, then replace the parts in square
                brackets.
              </p>
            </div>
            <ul className="api-examples">
              {EXAMPLES.map((example) => (
                <li key={example.id}>
                  <Pane title={example.title} heading className="api-pane-example">
                    <pre className="api-code">
                      <code>
                        <span className="tok-key">topic</span>
                        <span className="tok-punct">: </span>
                        <span className="tok-string">{example.topic}</span>
                        {'\n\n'}
                        <Template text={example.message} />
                      </code>
                    </pre>
                    <div className="api-pane-action">
                      <button
                        type="button"
                        className="api-button"
                        onClick={() => fillFrom(example)}
                        aria-label={`Use this request: ${example.title}`}
                      >
                        Use this request
                        <Arrow />
                      </button>
                    </div>
                  </Pane>
                </li>
              ))}
            </ul>
          </section>
        </main>
      </div>
    </FloorShell>
  );
}
