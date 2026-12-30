import { useCallback, useEffect, useRef, useState } from 'react';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/figtree';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import FloorShell from '../../shared/FloorShell.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { BEHIND, CONSULTATION, COUNTS, NOT_YET, PROMISES, RANGE, SITE, TAGLINE, TEXTS, VENUES, listed, placeById } from './facts.js';
import { money, split } from './money.js';
import { Icon, Ride, Slip, Wordmark } from './parts.jsx';
import TwinFigure from './TwinFigure.jsx';
import Calculator from './Calculator.jsx';
import Moving from './Moving.jsx';
import Texting from './Texting.jsx';
import Numbers from './Numbers.jsx';
import './seventy7.css';

// Pictures of the real site, from the building's gallery. The manifest is
// kept by someone else: if it is missing, or has nothing for this business,
// the floor simply leaves the pictures out.
const found = Object.values(import.meta.glob('../../content/gallery.js', { eager: true }))[0];
const PICTURES = found?.GALLERY?.seventy7 ?? {};
const MARK = PICTURES.icon ?? null;
// The home page first, then whatever was captured upright: the business's own
// receipt, and the site on a phone.
const SHOTS = (PICTURES.shots ?? []).filter((shot, index) => index === 0 || shot.height > shot.width).slice(0, 3);
const CAPTURED = found?.CAPTURED_ON
  ? new Date(`${found.CAPTURED_ON}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  : '';
const isAddress = (text) => typeof text === 'string' && text.startsWith('https://');

// The box a part of the page scrolls in. The page is moved by scrolling that
// box and nothing outside it: the building keeps a scroller of its own round
// the room, and a jump within the floor must not turn it.
function scrollerOf(node) {
  for (let box = node.parentElement; box; box = box.parentElement) {
    const flow = getComputedStyle(box).overflowY;
    if (flow === 'auto' || flow === 'scroll') return box;
  }
  return null;
}

// The one way out of the floor: the consultation page on the business's own
// site. `short` gives it a one-word label where there is no room for four.
function Consult({ kind = 'solid', className = '', short = false }) {
  return (
    <a className={`s7-btn ${className}`} data-kind={kind} href={CONSULTATION} target="_blank" rel="noreferrer">
      {short ? (
        <>
          <span className="s7-when-wide">Ask for a consultation</span>
          <span className="s7-when-narrow">Consultation</span>
        </>
      ) : (
        'Ask for a consultation'
      )}
      <Icon name="out" />
      <span className="sr-only"> (opens seventy7seventy7.com in a new tab)</span>
    </a>
  );
}

// The way on from the opening lines into the calculator: a stub of till roll
// with the figure left blank, hung on the end of the sentence. It prints once
// when the visitor walks in (the stylesheet's doing) and then lies still.
function Stub({ onPress }) {
  return (
    <button type="button" className="s7-stub" onClick={onPress}>
      <span className="s7-stub-paper">
        <span className="s7-stub-line" aria-hidden="true">
          <span>Your bill</span>
          <i />
          <b>$</b>
          <span className="s7-stub-caret" />
        </span>
        <span className="s7-stub-say">
          Work it out
          <Icon name="arrow" size={14} className="s7-stub-across" />
          <Icon name="down" size={14} className="s7-stub-down" />
          <span className="sr-only"> on your own bill, in the calculator</span>
        </span>
      </span>
    </button>
  );
}

// A rate card for a business I run with my brother: one rule, the
// arithmetic it leads to, and the way a venue's site gets from where it is to
// where we look after it.
export default function Seventy7() {
  const { ride, rest, active } = useBuilding();
  const reduced = useReducedMotion();
  const [cents, setCents] = useState(RANGE.start);
  const [placeId, setPlaceId] = useState('after');
  const [cue, setCue] = useState({ id: TEXTS[0].id, run: 0 });
  // How many times the stub has sent the visitor to the till: the till
  // answers each one with a feed of its paper.
  const [fed, setFed] = useState(0);
  const share = placeById(placeId).share;
  const mine = split(cents, share);

  const till = useRef(null);
  const field = useRef(null);
  const moving = useRef(null);
  const texting = useRef(null);
  const behind = useRef(null);

  // Brings a part of the page to the top of the window, `air` pixels clear of it.
  const reach = useCallback(
    (node, focus, air = 0, glide = true) => {
      if (!node) return;
      const box = scrollerOf(node);
      if (box) {
        const top = node.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - air;
        box.scrollTo({ top: Math.max(0, top), behavior: glide && !reduced ? 'smooth' : 'auto' });
      }
      // With a keyboard to type on, land in the field; a phone is left alone
      // so its keyboard does not jump up over the page.
      if (focus && window.matchMedia('(hover: hover) and (pointer: fine)').matches) focus.focus({ preventScroll: true });
    },
    [reduced],
  );

  const play = useCallback((id) => setCue((last) => ({ id, run: last.run + 1 })), []);

  // An address that names a part of the floor (#/seventy7/moving, /texting,
  // /price) lands on that part once the visitor is standing in the room. It
  // waits a frame, until the building has put the room at the top of its page.
  const arrived = useRef(false);
  useEffect(() => {
    if (!active || arrived.current) return undefined;
    const frame = requestAnimationFrame(() => {
      arrived.current = true;
      const part = { moving, texting, price: till }[rest[0]];
      if (part) reach(part.current, null, rest[0] === 'price' ? 20 : 0, false);
    });
    return () => cancelAnimationFrame(frame);
  }, [active, rest, reach]);

  // A jump takes the keyboard with it: to the field, the text that was sent,
  // or the step that is showing.
  const within = (part, selector) => (part.current ? part.current.querySelector(selector) : null);
  const send = (id) => {
    play(id);
    reach(texting.current, within(texting, `input[value="${id}"]`));
  };
  const prove = {
    price: () => reach(till.current, field.current, 20),
    person: () => send('power'),
    checked: () => send('trivia'),
  };

  // From the stub into the calculator. Where the field is already on show,
  // beside the opening lines on a wide page, the page stays where it is and
  // only the keyboard moves; anywhere else the till is brought up first.
  const workItOut = () => {
    const box = till.current && scrollerOf(till.current);
    if (!box) return;
    const frame = box.getBoundingClientRect();
    const slot = (field.current || till.current).getBoundingClientRect();
    // Clear of the building's dock, which lies over the foot of the window.
    if (slot.top >= frame.top && slot.bottom <= frame.bottom - 96) {
      if (field.current && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        field.current.focus({ preventScroll: true });
      }
    } else {
      prove.price();
    }
    setFed((count) => count + 1);
  };

  // From the end of the lesson to who is behind the business, in the small
  // print: the row with the rides to the platform and to my own record.
  const whoIsBehind = () => reach(behind.current, within(behind, '.s7-ride'), 96);

  return (
    <FloorShell className="seventy7">
      <header className="s7-bar">
        <div className="s7-wrap s7-bar-inner">
          <p className="s7-brand">
            {MARK && <img className="s7-brand-mark" src={MARK.src} alt="" width="28" height="28" />}
            <Wordmark />
            <span className="s7-brand-what">{TAGLINE}</span>
          </p>
          <nav className="s7-bar-nav" aria-label="On this floor and beyond">
            <button
              type="button"
              className="s7-bar-link"
              onClick={() => reach(moving.current, within(moving, '[role="tab"][aria-selected="true"]'))}
            >
              How moving works
            </button>
            <Consult kind="ink" short />
          </nav>
        </div>
      </header>

      <main className="s7-main" data-doorway={active ? undefined : ''}>
        <section className="s7-band s7-hero" aria-labelledby="s7-title">
          <div className="s7-wrap">
            <h1 id="s7-title" className="s7-display">
              <span>Same site.</span> <span>77.77% of the price.</span>
            </h1>
            <div className="s7-hero-grid">
              <div className="s7-hero-show">
                <p className="s7-lede">
                  Seventy7Seventy7 is a business I run with my brother. We take over a venue’s website, keep it
                  looking the same, and charge 77.77% of what its platform charged. <Stub onPress={workItOut} />
                </p>
                <TwinFigure share={share} />
              </div>
              <div className="s7-hero-till" ref={till} data-fed={fed ? fed % 2 : undefined}>
                <Calculator cents={cents} onCents={setCents} placeId={placeId} onPlace={setPlaceId} fieldRef={field} />
              </div>
            </div>
          </div>
        </section>

        <section className="s7-band s7-promises" aria-labelledby="s7-promises-title">
          <div className="s7-wrap">
            <h2 id="s7-promises-title" className="s7-heading">
              Three promises
            </h2>
            <ol className="s7-terms">
              {PROMISES.map((promise) => (
                <li key={promise.id} className="s7-term">
                  <h3 className="s7-term-title">{promise.title}</h3>
                  <p className="s7-term-text">{promise.text}</p>
                  <button type="button" className="s7-jump" onClick={prove[promise.id]}>
                    {promise.proof}
                    <Icon name={promise.id === 'price' ? 'up' : 'down'} size={15} />
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="s7-band s7-for" aria-labelledby="s7-for-title">
          <div className="s7-wrap s7-for-inner">
            <h2 id="s7-for-title" className="s7-for-title">
              Who it is for
            </h2>
            <ul className="s7-for-list" role="list">
              {VENUES.map((venue) => (
                <li key={venue}>{venue}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="s7-band s7-moving" aria-labelledby="s7-moving-title" ref={moving}>
          <div className="s7-wrap">
            <div className="s7-band-head">
              <h2 id="s7-moving-title" className="s7-heading">
                Moving takes four steps
              </h2>
              <p className="s7-band-lede">
                This is the path for a venue moving off a platform such as SpotHopper. One form starts it.
              </p>
            </div>
            <Moving onBehind={whoIsBehind} />
          </div>
        </section>

        <section className="s7-band s7-texting" aria-labelledby="s7-texting-title" ref={texting}>
          <div className="s7-wrap">
            <div className="s7-band-head">
              <h2 id="s7-texting-title" className="s7-heading">
                After the move, a change is a text
              </h2>
              <p className="s7-band-lede">
                You text it in plain words, the way you would say it across the bar, and a person takes it from there.
              </p>
            </div>
            <Texting cue={cue} onCue={play} />
          </div>
        </section>

        <section className="s7-band s7-rate" aria-labelledby="s7-rate-title">
          <div className="s7-wrap">
            <div className="s7-band-head">
              <h2 id="s7-rate-title" className="s7-heading">
                One rule, no plans to compare
              </h2>
              <p className="s7-band-lede">
                You pay 77.77% of what you pay now, and keep 22.23%. No onboarding fee. No minimum price.
              </p>
            </div>
            <Numbers cents={cents} placeId={placeId} onChange={prove.price} />
          </div>
        </section>

        <section className="s7-band s7-close" aria-labelledby="s7-close-title">
          <div className="s7-wrap s7-close-grid">
            <div className="s7-close-print">
              <h2 id="s7-close-title" className="s7-heading">
                The small print
              </h2>
              <dl className="s7-print">
                <div>
                  <dt>What it does not do, yet</dt>
                  <dd>
                    {listed(NOT_YET)}. Those keep working where they are, and the site keeps linking to them.
                  </dd>
                </div>
                <div>
                  <dt>When it is not a fit</dt>
                  <dd>“{COUNTS.fit}”</dd>
                </div>
                <div ref={behind}>
                  <dt>Who is behind it</dt>
                  <dd>
                    My brother and I, with {BEHIND.years} combined years of {BEHIND.of} experience.
                    <span className="s7-print-rides">
                      <Ride to="record" onRide={ride}>
                        My half of those years
                      </Ride>
                      <Ride to="dstbh" onRide={ride}>
                        The platform that copies a site
                      </Ride>
                    </span>
                  </dd>
                </div>
              </dl>
            </div>

            <div className="s7-close-act">
              <Slip className="s7-ask">
                <h2 className="s7-ask-title">The next step is a consultation</h2>
                <p className="s7-ask-sum">
                  From the calculator: <b>{money(cents)}</b> now, <b>{money(mine.pay)}</b> with Seventy7Seventy7,{' '}
                  <b>{money(mine.keep)}</b> kept. Example arithmetic, not a quote.
                </p>
                <Consult kind="ink" className="s7-ask-btn" />
                <p className="s7-ask-note">
                  The form is on the business’s own site. This page collects nothing.{' '}
                  <a className="s7-link" href={SITE} target="_blank" rel="noreferrer">
                    seventy7seventy7.com
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </p>
              </Slip>
            </div>
          </div>

          {SHOTS.length > 0 && (
            <div className="s7-wrap s7-site">
              <div className="s7-site-head">
                {MARK && <img src={MARK.src} alt={MARK.alt} width="44" height="44" loading="lazy" decoding="async" />}
                <div>
                  <h3 className="s7-site-title">The business’s own site</h3>
                  <p className="s7-site-note">
                    Pictures of seventy7seventy7.com{CAPTURED && ` as it was on ${CAPTURED}`}. The site changes; these
                    pictures do not.
                  </p>
                </div>
              </div>
              <ul className="s7-shots">
                {SHOTS.map((shot) => (
                  <li key={shot.src} style={{ '--s7-ratio': shot.width / shot.height }}>
                    <figure className="s7-shot">
                      <img src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} loading="lazy" decoding="async" />
                      <figcaption>
                        {shot.caption}
                        {isAddress(shot.source) && (
                          <a className="s7-link" href={shot.source} target="_blank" rel="noreferrer">
                            Open it
                            <span className="sr-only"> on seventy7seventy7.com (opens in a new tab)</span>
                          </a>
                        )}
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </main>
    </FloorShell>
  );
}
