import { useState } from 'react';
import { Tabs, TabPanel } from '../../shared/Tabs.jsx';
import { useBuilding } from '../../building/context.js';
import { BEHIND, CONSULTATION, MOVE } from './facts.js';
import { FRESH, LESSON, answers, landed, press } from './lesson.js';
import { Icon, Ride } from './parts.jsx';

const TABS = MOVE.map((step, index) => ({ id: step.id, label: step.title, n: index + 1 }));

// A web page, small: the same drawing for the site as it is and for its copy.
function Page({ filled = true }) {
  return (
    <svg className="s7-map-page" viewBox="0 0 96 124" aria-hidden="true">
      <rect className="s7-map-sheet" x="1.5" y="1.5" width="93" height="121" />
      <path className="s7-map-sheet" d="M1.5 13.5h93" />
      {filled && (
        <g className="s7-map-print">
          <rect className="s7-map-wash" x="10" y="22" width="76" height="34" />
          <path className="s7-map-beer" d="M60 27h18l-3 25H63z" />
          <path d="M16 32h30M16 40h22M10 66h28M10 78h50M10 88h58M10 98h44M10 108h52" />
          <path className="s7-map-strong" d="M72 78h14M72 88h14M72 98h14M72 108h14" />
        </g>
      )}
    </svg>
  );
}

// What the four steps look like from above: the site where it is, the copy
// where it will be, and which of the two the venue's address points at. It
// is a drawing of the order of things; it carries no figures.
//
// `visit` is the lesson's: once the visitor has gone to the address at this
// step, a dot runs from the sign down the wire that is live and stops on the
// site it leads to. `run` counts the tries, so each one is drawn afresh.
function MoveMap({ step, visit }) {
  const at = step + 1;
  const live = answers(step);
  const there = landed(visit, step) ? live : null;
  const visitor = (side) =>
    there === side && <i className="s7-map-runner" key={visit.run} />;
  const arrival = (side) =>
    there === side && <span className="s7-map-ping" key={visit.run} />;
  return (
    <div className="s7-map" data-step={at} data-landed={there ?? undefined} aria-hidden="true">
      <p className="s7-map-sign" key={there ? visit.run : 'still'} data-go={there ? '' : undefined}>
        Your address
      </p>
      <span className="s7-map-wire" data-to="old">
        {visitor('old')}
      </span>
      <span className="s7-map-wire" data-to="new">
        {visitor('new')}
      </span>

      <div className="s7-map-site" data-side="old">
        <span className="s7-map-sheet-box">
          <Page />
          {arrival('old')}
        </span>
        <p className="s7-map-name">Your platform today</p>
        <p className="s7-map-state">{at < 4 ? 'Live' : 'Stays until you cancel it'}</p>
      </div>

      <div className="s7-map-mid">
        <span className="s7-map-act" data-show="1">
          <span className="s7-map-form">
            <i />
            <i />
            <b />
          </span>
          One form
        </span>
        <span className="s7-map-act" data-show="2">
          <span className="s7-map-flow">
            <i />
            <i />
            <i />
          </span>
          Copied page by page
        </span>
        <span className="s7-map-act" data-show="3">
          <span className="s7-map-phone">
            <Page />
          </span>
          Checked on your phone
        </span>
        <span className="s7-map-act" data-show="4">
          <span className="s7-map-swap">
            <Icon name="arrow" size={30} />
          </span>
          Switched together
        </span>
      </div>

      <div className="s7-map-site" data-side="new">
        <span className="s7-map-sheet-box">
          <Page filled={at > 1} />
          {arrival('new')}
        </span>
        <p className="s7-map-name">Seventy7Seventy7</p>
        <p className="s7-map-state">
          {at === 1 && 'Nothing here yet'}
          {(at === 2 || at === 3) && (
            <>
              <Icon name="lock" size={13} />
              Private preview
            </>
          )}
          {at === 4 && 'Live'}
        </p>
      </div>
    </div>
  );
}

// The lesson's turn for the step that is showing: what to try, the address
// bar to try it with, and what to notice once it has been tried.
function Try({ index, visit, onGo }) {
  const turn = LESSON[index];
  const done = landed(visit, index);
  return (
    <div className="s7-try">
      {/* Both lines are set in the one place and the one not showing is hidden,
          not removed, so the place is as tall as the taller of them. */}
      <div className="s7-try-lines">
        <p className="s7-try-line" data-show={done ? undefined : ''}>
          <span className="s7-try-tag">Try it</span> {turn.ask}
        </p>
        <p className="s7-try-line" data-kind="see" data-show={done ? '' : undefined} key={done ? visit.run : 'wait'} aria-hidden="true">
          <span className="s7-try-tag">Notice</span> {turn.see}
        </p>
        <p className="sr-only" role="status">
          {done ? `Notice: ${turn.see}` : ''}
        </p>
      </div>
      <button type="button" className="s7-go" onClick={onGo}>
        <span className="s7-go-bar" aria-hidden="true">
          your address
        </span>
        <span className="s7-go-press">
          Go
          <Icon name="arrow" size={15} />
        </span>
        <span className="sr-only"> to your address, as a visitor would</span>
      </button>
    </div>
  );
}

// How the lesson closes, under the last step: this was the first rung, and
// where on the floor the rest of the work is.
function Beyond({ onBehind }) {
  return (
    <p className="s7-try-more">
      <span>
        That is the simple version: one page and one sign. The real move copies a site page by page on a platform I
        built, and my brother and I have {BEHIND.years} combined years of {BEHIND.of} behind it.
      </span>
      <button type="button" className="s7-jump" onClick={onBehind}>
        Who is behind it
        <Icon name="down" size={15} />
      </button>
    </p>
  );
}

// Moving, as four steps to go through one at a time, and a lesson to go
// through them with: at each step the visitor goes to the address and sees
// where it leads.
export default function Moving({ onBehind }) {
  const { ride } = useBuilding();
  const [current, setCurrent] = useState(MOVE[0].id);
  const [visit, setVisit] = useState(FRESH);
  const index = MOVE.findIndex((step) => step.id === current);
  const step = MOVE[index];
  const before = MOVE[index - 1];
  const after = MOVE[index + 1];

  return (
    <div className="s7-move">
      <Tabs
        className="s7-steps"
        label="The four steps of moving"
        tabs={TABS.map((tab) => ({
          id: tab.id,
          label: (
            <>
              <span className="s7-step-n" aria-hidden="true">
                {tab.n}
              </span>
              <span className="s7-step-name">
                <span className="sr-only">Step {tab.n}: </span>
                {tab.label}
              </span>
            </>
          ),
        }))}
        current={current}
        onSelect={(next) => setCurrent(next ?? MOVE[0].id)}
      />

      <TabPanel id={current} className="s7-move-panel">
        <div className="s7-move-show">
          <MoveMap step={index} visit={visit} />
          <Try index={index} visit={visit} onGo={() => setVisit((last) => press(last, index))} />
        </div>
        <div className="s7-move-say">
          <h3 className="s7-move-title">{step.title}</h3>
          {step.quote ? (
            <blockquote className="s7-quote">
              <p>{step.quote}</p>
              <footer>From the business’s site</footer>
            </blockquote>
          ) : (
            <p className="s7-move-text">{step.text}</p>
          )}
          {step.platform && (
            <p className="s7-move-aside">
              That platform is DSTBH, a harness I built. It is what lets us copy a site and look after it at this
              price.
              <Ride to="dstbh" onRide={ride}>
                See how it copies a site
              </Ride>
            </p>
          )}
          <div className="s7-move-turn">
            <button type="button" className="s7-btn" data-kind="quiet" disabled={!before} onClick={() => setCurrent(before.id)}>
              <Icon name="back" />
              Back
            </button>
            {after ? (
              <button type="button" className="s7-btn" data-kind="solid" onClick={() => setCurrent(after.id)}>
                Next: {after.title.replace(/\.$/, '')}
                <Icon name="arrow" />
              </button>
            ) : (
              <a className="s7-btn" data-kind="solid" href={CONSULTATION} target="_blank" rel="noreferrer">
                Ask for a consultation
                <Icon name="out" />
                <span className="sr-only"> (opens seventy7seventy7.com in a new tab)</span>
              </a>
            )}
            <span className="s7-move-count">
              {index + 1} of {MOVE.length}
            </span>
          </div>
        </div>
        {!after && <Beyond onBehind={onBehind} />}
      </TabPanel>
    </div>
  );
}
