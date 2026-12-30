import { BarList } from '../../shared/charts.jsx';
import { TASK_COUNT } from './sim.js';
import { INVITE, LESSON } from './lesson.js';
import { Arrow } from './parts.jsx';

// The lesson's mark: four stops on one line. The stop the lesson is at is
// lit, and the ones behind it are filled in.
function RailGlyph({ at = 0 }) {
  return (
    <svg className="fx-lesson-glyph" viewBox="0 0 38 10" width="38" height="10" aria-hidden="true">
      <path d="M5 5h28" />
      {LESSON.map((step, index) => (
        <circle
          key={step.id}
          cx={5 + index * 9.33}
          cy="5"
          r={index === at ? 3.4 : 2.4}
          data-lit={index === at ? '' : undefined}
          data-done={index < at ? '' : undefined}
        />
      ))}
    </svg>
  );
}

// The way into the guided first run, under the game's introduction. While the
// lesson is on it says where the lesson has got to, and finds the step again
// for a visitor who has scrolled away from it.
export function LessonInvite({ lesson, taken, buttonRef, onStart, onResume, onShow }) {
  const total = LESSON.length;
  const paused = !lesson.on && lesson.step < total && (lesson.step > 0 || lesson.records.length > 0);
  if (lesson.on) {
    return (
      <div className="fx-lesson-invite" data-on="">
        <p>
          <RailGlyph at={lesson.step} />
          {lesson.step < total ? `Guided run: step ${lesson.step + 1} of ${total}.` : 'Guided run: finished.'}
        </p>
        <button type="button" className="fx-textlink" ref={buttonRef} onClick={onShow}>
          {lesson.step < total ? 'Show me the step' : 'Show me the summary'}
        </button>
      </div>
    );
  }
  return (
    <div className="fx-lesson-invite">
      <button
        type="button"
        className="fx-button"
        data-fresh={taken || paused ? undefined : ''}
        ref={buttonRef}
        onClick={paused ? onResume : onStart}
      >
        <RailGlyph at={paused ? lesson.step : 0} />
        {paused ? 'Resume the guided run' : taken ? 'Take the guided run again' : 'Start the guided run'}
      </button>
      <p>
        {paused
          ? `Paused at step ${lesson.step + 1} of ${total}.`
          : taken
            ? INVITE
            : `New here? ${INVITE} A couple of minutes.`}
      </p>
      {paused && (
        <button type="button" className="fx-textlink" onClick={onStart}>
          Start over
        </button>
      )}
    </div>
  );
}

// Where the lesson has got to: one stop a step, the current one lit.
function Rail({ index, records }) {
  return (
    <ol className="fx-lesson-rail">
      {LESSON.map((step, at) => {
        const state = at < index || records[at] ? 'done' : at === index ? 'now' : 'next';
        return (
          <li key={step.id} data-state={state} data-here={at === index ? '' : undefined} aria-current={at === index ? 'step' : undefined}>
            <span className="fx-lesson-node">
              {state === 'done' ? (
                <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
                  <path d="M2.6 6.4 5 8.8 9.6 3.6" />
                </svg>
              ) : (
                <span aria-hidden="true">{at + 1}</span>
              )}
              <span className="sr-only">
                Step {at + 1} of {LESSON.length}
                {state === 'done' ? ', done' : ''}:
              </span>
            </span>
            <span className="fx-lesson-name">{step.short}</span>
          </li>
        );
      })}
    </ol>
  );
}

// The figures in a sentence stand out, so it can be taken in at a glance.
function Figures({ text }) {
  return text.split(/(\d+(?:,\d{3})*)/).map((part, index) => (index % 2 ? <b key={index}>{part}</b> : part));
}

function Pointer() {
  return (
    <svg className="fx-lesson-pointer" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
      <path d="M2.5 1.5v9l8-4.5z" fill="currentColor" />
    </svg>
  );
}

// The guided first run. It sits between the settings and the run controls,
// says which one control to use next, and after each run says in one sentence
// what that run showed. `view` is everything it says, worked out in lesson.js
// from the visitor's own settings and runs; `live` is true while a run is
// playing in front of the visitor.
export function LessonCard({ view, lesson, ids, live, cardRef, endRef, onNext, onReset, onHide, onOpen }) {
  const done = view.phase === 'done';
  return (
    <section className="fx-card fx-lesson" ref={cardRef} aria-labelledby={ids.title} data-phase={view.phase}>
      <header className="fx-card-head">
        <h3 id={ids.title}>Guided first run</h3>
        <span className="figure-flag">Simulated</span>
        <button type="button" className="fx-textlink fx-card-more" onClick={onHide}>
          <span>
            {done ? 'Close' : 'Hide'}
            <span className="fx-lesson-wide"> the lesson</span>
          </span>
        </button>
      </header>

      <Rail index={view.index} records={lesson.records} />

      {/* Said aloud when a run's result comes in, wherever the keyboard is. */}
      <p className="sr-only" role="status">
        {view.phase === 'seen' ? view.finding : ''}
      </p>

      {done ? (
        <div className="fx-lesson-body">
          <h4 className="fx-lesson-title" tabIndex={-1} ref={endRef}>
            {view.title}
          </h4>
          {view.recap.length > 0 && (
            <div className="fx-lesson-recap">
              <p className="fx-lesson-lead">Tasks that pass the real gate after each of your runs.</p>
              <BarList data={view.recap} max={TASK_COUNT} unit={` of ${TASK_COUNT}`} />
            </div>
          )}
          <p className="fx-lesson-finding">
            <Figures text={view.closing.line} />
          </p>
          <div className="fx-lesson-actions">
            <button type="button" className="fx-button" onClick={() => onOpen('method')}>
              {view.closing.method} <Arrow />
            </button>
            <button type="button" className="fx-button" onClick={() => onOpen('registry')}>
              {view.closing.registry} <Arrow />
            </button>
          </div>
        </div>
      ) : (
        <div className="fx-lesson-body">
          <h4 className="fx-lesson-title">{view.title}</h4>

          {view.phase === 'seen' && (
            <>
              <p className="fx-lesson-finding">
                <Figures text={view.finding} />
              </p>
              <p className="fx-lesson-rule">
                From the Method tab: <q>{view.rule}</q>
              </p>
              <div className="fx-lesson-actions">
                <button type="button" className="fx-button" data-coach="" onClick={onNext}>
                  {view.next} <Arrow />
                </button>
              </div>
            </>
          )}

          {view.phase === 'astray' && (
            <>
              <p className="fx-lesson-do" id={ids.todo}>
                <Pointer />
                {view.instruction}
              </p>
              <p className="fx-lesson-lead">{view.lead}</p>
              <div className="fx-lesson-actions">
                <button type="button" className="fx-button" data-coach="" onClick={onReset}>
                  {view.reset}
                </button>
              </div>
            </>
          )}

          {(view.phase === 'set' || view.phase === 'run' || view.phase === 'running') && (
            <>
              <p className="fx-lesson-lead">{view.lead}</p>
              <p className="fx-lesson-do" id={ids.todo} data-live={live ? '' : undefined}>
                {live ? <i className="fx-lesson-live" aria-hidden="true" /> : <Pointer />}
                {view.instruction}
              </p>
              {view.watch && <p className="fx-lesson-watch">{view.watch}</p>}
              <dl className="fx-lesson-terms">
                {view.terms.map(([term, line]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{line}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </div>
      )}
    </section>
  );
}
