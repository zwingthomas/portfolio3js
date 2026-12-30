import { useState } from 'react';
import { Meter, Status } from '../../shared/charts.jsx';
import { CHALLENGES } from './queries.js';

// Optional play: each challenge ticks off when a query returns the right rows,
// however it was written.
export default function Challenges({ model, onShow }) {
  const [hints, setHints] = useState(() => new Set());
  const done = CHALLENGES.filter((entry) => model.solved.includes(entry.id)).length;
  const toggle = (id) =>
    setHints((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className="rec-challenges" aria-labelledby="rec-challenges-title">
      <div className="rec-section-head">
        <div>
          <h2 id="rec-challenges-title">Five small challenges</h2>
          <p>Write a query that returns the right rows. However you get there counts.</p>
        </div>
        <div className="rec-tally">
          <Meter
            value={done}
            max={CHALLENGES.length}
            label="Challenges solved"
            format={(value, max) => `${value} of ${max} solved`}
          />
          {done > 0 && (
            <button type="button" className="rec-link" onClick={model.forget}>
              Start over
            </button>
          )}
        </div>
      </div>
      <ol className="rec-challenge-list">
        {CHALLENGES.map((entry, index) => {
          const solved = model.solved.includes(entry.id);
          const hinted = hints.has(entry.id);
          return (
            <li key={entry.id} className="rec-challenge" data-solved={solved || undefined}>
              <div className="rec-challenge-top">
                <span className="rec-challenge-n" aria-hidden="true">
                  {index + 1}
                </span>
                <Status tone={solved ? 'good' : 'idle'}>{solved ? 'Solved' : 'Open'}</Status>
              </div>
              <p className="rec-challenge-ask">{entry.ask}</p>
              {hinted && (
                <p className="rec-challenge-hint">
                  {entry.hint}
                </p>
              )}
              <div className="rec-challenge-actions">
                <button
                  type="button"
                  className="rec-link"
                  aria-expanded={hinted}
                  aria-label={`${hinted ? 'Hide the hint' : 'Hint'} for challenge ${index + 1}`}
                  onClick={() => toggle(entry.id)}
                >
                  {hinted ? 'Hide the hint' : 'Hint'}
                </button>
                <button
                  type="button"
                  className="rec-link"
                  aria-label={`Show the answer to challenge ${index + 1}`}
                  onClick={(event) => onShow(entry.answer, event)}
                >
                  Show the answer
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
