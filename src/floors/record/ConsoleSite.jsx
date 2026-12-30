import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { FLOORS } from '../../building/floors.js';
import { PROFILE } from '../../content/profile.js';
import Bar from './Bar.jsx';
import Challenges from './Challenges.jsx';
import Console from './Console.jsx';
import Display from './Display.jsx';
import Head from './Head.jsx';
import Views from './Views.jsx';
import { ArrowIcon } from './icons.jsx';
import { readAnswer } from './map.js';
import { present } from './present.js';
import { pretty } from './queries.js';
import { consolePath } from './route.js';
import { ROW_TOTAL, TABLE_NAMES } from './tables.js';

const floorBySlug = (slug) => FLOORS.find((entry) => entry.slug === slug);

// The console: the technical site. A career kept as five tables, a console
// that really queries them, five challenges, and a set of saved views drawn
// from the same rows.
export default function ConsoleSite({ model, route, bar, titleRef, now }) {
  const { open, ride, gauge } = useBuilding();
  // The rows the last answer came from, for the dots beside the title.
  const outcome = model.session.outcome;
  const answer = useMemo(() => readAnswer(outcome), [outcome]);
  const lit = answer.rows.length;
  const reduced = useReducedMotion();
  const consoleRef = useRef(null);
  const viewsRef = useRef(null);
  const viewsTitleRef = useRef(null);
  const inputRef = useRef(null);
  const nearby = ['factory', 'contact'].map(floorBySlug);

  // Brings a part of the page to the top. `focus` is what the keyboard should
  // be holding afterwards; without it the next Tab would start from the button
  // that was pressed and pull the page back.
  const jump = (ref, focus) => {
    if (ref.current) ref.current.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    if (focus && focus.current) focus.current.focus({ preventScroll: true });
  };
  // To the console. A press that came from the keyboard (a click with no
  // pointer behind it) lands in the editor, ready to type; a tap does not, so
  // a phone's keyboard stays down and the rows stay in view.
  const toConsole = (event) => jump(consoleRef, event && event.detail === 0 ? inputRef : null);
  // The page's own answer is shown and run, and that is all: a challenge is
  // ticked off by a query the visitor ran, so typing this one in still counts.
  const showAnswer = (sql, event) => {
    model.runText(sql, { judged: false });
    toConsole(event);
  };
  const openView = (sql, event) => {
    model.runText(pretty(sql), { judged: false });
    toConsole(event);
  };

  // ---- the Display view ---------------------------------------------------
  //
  // What the last answer looks like set as a page, and whether there is
  // anything to set. Whether the view is open is said by the address
  // (…/display), so Back closes it, and it is only ever drawn while the
  // visitor is standing in the room: seen from the cab, the floor is the
  // console with its grid.
  const plate = useMemo(() => (outcome.ok ? present(outcome.result) : { kind: 'none', why: 'error' }), [outcome]);
  const standing = useSyncExternalStore(gauge.subscribe, () => gauge.getSnapshot().phase === 'floor');
  const showing = route.display && plate.kind !== 'none' && standing;
  const displayButton = useRef(null);
  // Whether the view was opened by a press here, which makes closing it a
  // step back and not a step on; and whether that step back is under way.
  const pressed = useRef(false);
  const leaving = useRef(false);
  const openDisplay = () => {
    pressed.current = true;
    open(...consolePath(model.at, true));
  };
  const closeDisplay = () => {
    if (leaving.current) return;
    if (pressed.current) {
      leaving.current = true;
      window.setTimeout(() => {
        leaving.current = false;
      }, 800);
      window.history.back();
    } else {
      open(...consolePath(model.at));
    }
  };
  useEffect(() => {
    if (showing) return undefined;
    pressed.current = false;
    leaving.current = false;
    return undefined;
  }, [showing]);
  // Closed, the view leaves the keyboard on the button that opens it, however
  // it was opened (a press, an address, the browser's Forward) and however it
  // was closed. If the console is no longer the page on show, it stays put.
  const wasShowing = useRef(showing);
  useEffect(() => {
    const was = wasShowing.current;
    wasShowing.current = showing;
    if (!was || showing) return;
    const button = displayButton.current;
    if (button && button.getClientRects().length > 0) button.focus({ preventScroll: true });
  }, [showing]);

  return (
    <>
      <Bar
        {...bar}
        jumps={[
          { label: 'Worksheet', onPress: toConsole },
          { label: 'Saved views', onPress: () => jump(viewsRef, viewsTitleRef) },
        ]}
      />

      <main className="rec-main">
        <div className="rec-top">
          <Head
            title="Track record"
            titleRef={titleRef}
            lede={
              <>
                My career as {TABLE_NAMES.length === 5 ? 'five' : TABLE_NAMES.length} tables. Ask it what you would ask
                me in an interview: where I have worked, what changed because I was there, and who will vouch for it.
              </>
            }
            answer={answer}
            note={
              lit > 0
                ? `Lit: the ${lit === 1 ? 'one row' : `${lit} rows`} your last answer came from.`
                : 'A query lights the rows its answer came from.'
            }
            short={lit > 0 ? `${lit} of ${ROW_TOTAL} rows lit` : 'One dot per row'}
          />

          <section className="rec-console-wrap" ref={consoleRef} aria-labelledby="rec-console-title">
            <h2 id="rec-console-title" className="sr-only">
              Query console
            </h2>
            <Console
              model={model}
              inputRef={inputRef}
              onReveal={() => jump(consoleRef)}
              display={{
                ready: plate.kind !== 'none',
                single: plate.kind === 'none' && plate.why === 'single',
                open: openDisplay,
                button: displayButton,
              }}
            />
          </section>
        </div>

        <Challenges model={model} onShow={showAnswer} />

        <section className="rec-views" ref={viewsRef} aria-labelledby="rec-views-title">
          <div className="rec-section-head">
            <div>
              <h2 id="rec-views-title" ref={viewsTitleRef} tabIndex={-1}>
                Saved views
              </h2>
              <p>
                One record, and a different cut of it for every question. The query above each view is the one that
                drew it; open it in the console to change the question.
              </p>
            </div>
          </div>
          <Views onOpen={openView} now={now} />
        </section>

        <section className="rec-next" aria-labelledby="rec-next-title">
          <div className="rec-section-head">
            <div>
              <h2 id="rec-next-title">Where to next</h2>
            </div>
          </div>
          <div className="rec-next-grid">
            {nearby.map((next) => (
              <button key={next.slug} type="button" className="rec-next-card" onClick={() => ride(next.slug)}>
                <span className="rec-next-name">
                  {next.name} <ArrowIcon />
                </span>
                <span className="rec-next-blurb">{next.blurb}</span>
                <span className="rec-next-where">
                  Floor {next.key} · {next.genre}
                </span>
              </button>
            ))}
          </div>
          <p className="rec-elsewhere">
            Elsewhere:{' '}
            <a href={PROFILE.linkedin} target="_blank" rel="noreferrer">
              {PROFILE.linkedinLabel}
            </a>{' '}
            and{' '}
            <a href={PROFILE.github} target="_blank" rel="noreferrer">
              {PROFILE.githubLabel}
            </a>
          </p>
        </section>
      </main>

      {showing && <Display outcome={outcome} plate={plate} now={now} onClose={closeDisplay} />}
    </>
  );
}
