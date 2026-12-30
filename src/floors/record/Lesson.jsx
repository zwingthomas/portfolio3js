import { useMemo, useState } from 'react';
import { Status } from '../../shared/charts.jsx';
import Grid from './Grid.jsx';
import Sql from './Sql.jsx';
import { ArrowIcon, PlayIcon } from './icons.jsx';
import { count } from './cells.js';
import { execute } from './execute.js';
import { CHALLENGE_COUNT, LESSON_STEPS, LESSON_TABLE, ORDERS, lessonCategories, lessonClauses, lessonQuery } from './lesson.js';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = (number) => WORDS[number] ?? String(number);

// One clause of the query with the same thing in plain words under it. The
// word the visitor chose is set apart, and marked again each time it changes.
function Clause({ clause, last }) {
  const at = clause.word ? clause.sql.lastIndexOf(clause.word) : -1;
  return (
    <li className="rec-lesson-clause">
      <code>
        {at < 0 ? (
          <Sql text={clause.sql} />
        ) : (
          <>
            <Sql text={clause.sql.slice(0, at)} />
            <mark key={clause.word}>
              <Sql text={clause.word} />
            </mark>
            <Sql text={clause.sql.slice(at + clause.word.length)} />
          </>
        )}
        {last && ';'}
      </code>
      <span className="rec-lesson-gloss">{clause.gloss}</span>
    </li>
  );
}

// The lesson: how a question becomes a query and a query an answer, in four
// moves on the table of skills. Every state of it is a real query run by the
// console's engine (lesson.js), and the rows that light up are the rows the
// engine says the answer came from.
export default function Lesson({ titleRef, onConsole }) {
  const categories = useMemo(() => lessonCategories(), []);
  // Every row of the table, in the table's own order.
  const table = useMemo(() => execute(lessonQuery()), []);
  // How many of the four moves have been made.
  const [done, setDone] = useState(0);
  const [category, setCategory] = useState(null);
  const [order, setOrder] = useState(null);
  // Counts the runs, so the table answers afresh each time.
  const [beat, setBeat] = useState(0);

  const sql = lessonQuery({ category, order });
  const outcome = useMemo(() => execute(sql), [sql]);
  const clauses = lessonClauses({ category, order });
  const ran = done > 0;
  const total = table.ok ? table.result.rows.length : 0;
  const kept = outcome.ok ? outcome.result.rows.length : 0;

  // The rows of the table the answer came from, as the engine reports them.
  const lit = useMemo(() => {
    const rows = new Set();
    if (outcome.ok) for (const origin of outcome.result.origins) for (const source of origin) rows.add(source.row);
    return rows;
  }, [outcome]);

  // The table as slips, under the category each row carries.
  const shelves = useMemo(() => {
    const out = [];
    if (!table.ok) return out;
    table.result.rows.forEach((row, at) => {
      const source = table.result.origins[at][0].row;
      const last = out[out.length - 1];
      const slip = { skill: row[0], years: row[2], source };
      if (last && last.category === row[1]) last.slips.push(slip);
      else out.push({ category: row[1], slips: [slip] });
    });
    return out;
  }, [table]);

  const run = () => {
    setBeat((value) => value + 1);
    if (done === 0) setDone(1);
  };
  const filter = (next) => {
    if (done === 1) setDone(2);
    else if (done === 2 && next !== category) setDone(3);
    setCategory(next);
    setBeat((value) => value + 1);
  };
  const sort = (next) => {
    if (done === 3) setDone(4);
    setOrder(next);
    setBeat((value) => value + 1);
  };
  const restart = () => {
    setDone(0);
    setCategory(null);
    setOrder(null);
  };

  const step = LESSON_STEPS[done] ?? null;

  return (
    <section className="rec-lesson" aria-labelledby="rec-lesson-title">
      <div className="rec-lesson-head">
        <h2 id="rec-lesson-title" ref={titleRef} tabIndex={-1}>
          How a question becomes an answer
        </h2>
        <p>
          Every figure on this page is the answer to a query: a question written so that a database can read it. This
          is how one is put together, in four moves, on the real table of my skills.
        </p>
      </div>

      <div className="rec-lesson-box">
        <ol className="rec-lesson-rail" aria-label="The four moves">
          {LESSON_STEPS.map((entry, at) => (
            <li
              key={entry.id}
              data-state={at < done ? 'done' : at === done ? 'now' : 'todo'}
              aria-current={at === done ? 'step' : undefined}
            >
              <span className="rec-lesson-n" aria-hidden="true">
                {at + 1}
              </span>
              <span className="rec-lesson-move">{entry.name}</span>
              {at < done && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ol>

        <div className="rec-lesson-stage">
          <div className="rec-lesson-do">
            <div className="rec-lesson-say" aria-live="polite">
              {step ? (
                <>
                  <p className="rec-lesson-ask">
                    <b>
                      {done + 1}. {step.name}.
                    </b>{' '}
                    {step.ask}
                  </p>
                  <p className="rec-lesson-means">{step.means}</p>
                </>
              ) : (
                <>
                  <p className="rec-lesson-ask">
                    <b>That is the first rung:</b> one table, one test, one sort.
                  </p>
                  <p className="rec-lesson-means">
                    The console asks the same record harder things: two tables joined, rows grouped and counted, text
                    searched. Its {word(CHALLENGE_COUNT)} challenges start where this stops.
                  </p>
                </>
              )}
            </div>

            <div className="rec-lesson-query">
              <p className="rec-lesson-label">The query</p>
              <ol>
                {clauses.map((clause, at) => (
                  <Clause key={clause.id} clause={clause} last={at === clauses.length - 1} />
                ))}
              </ol>
            </div>

            <div className="rec-lesson-controls">
              <div className="rec-lesson-row">
                <button type="button" className="rec-run" onClick={run}>
                  <PlayIcon />
                  Run
                </button>
                {ran && (
                  <div className="rec-status" role="status">
                    <Status tone="good">
                      {count(kept)} {kept === 1 ? 'row' : 'rows'}
                    </Status>
                    {kept < total && <span>of {count(total)}</span>}
                  </div>
                )}
              </div>
              {done >= 1 && (
                <div className="rec-lesson-pick" role="group" aria-label="Category">
                  <span className="rec-saved-label">Category</span>
                  <div className="rec-lesson-chips">
                    {categories.map((entry) => (
                      <button
                        key={entry}
                        type="button"
                        className="rec-chip"
                        aria-pressed={category === entry}
                        onClick={() => filter(entry)}
                      >
                        {entry}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {done >= 3 && (
                <div className="rec-lesson-pick" role="group" aria-label="Order">
                  <span className="rec-saved-label">Order</span>
                  <div className="rec-lesson-chips">
                    {ORDERS.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        className="rec-chip"
                        aria-pressed={order === entry.id}
                        onClick={() => sort(entry.id)}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {done >= 4 && (
                <div className="rec-lesson-row rec-lesson-next">
                  <button type="button" className="rec-run" onClick={onConsole}>
                    Open this table in the console
                    <ArrowIcon />
                  </button>
                  <button type="button" className="rec-link" onClick={restart}>
                    Start again
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="rec-lesson-see">
            <figure className="rec-lesson-table" data-ran={ran || undefined}>
              <figcaption className="rec-lesson-label">
                The table: {LESSON_TABLE}, {count(total)} rows
              </figcaption>
              <ul className="rec-lesson-shelves" key={beat}>
                {shelves.map((shelf) => (
                  <li key={shelf.category}>
                    <span className="rec-lesson-cat">{shelf.category}</span>
                    <ul>
                      {shelf.slips.map((slip, at) => (
                        <li key={slip.skill} data-lit={(ran && lit.has(slip.source)) || undefined} style={{ '--i': at }}>
                          {slip.skill}
                          <b>{slip.years}</b>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </figure>

            <div className="rec-lesson-answer">
              <p className="rec-lesson-label">
                The answer{ran ? `: ${count(kept)} ${kept === 1 ? 'row' : 'rows'}` : ''}
              </p>
              {ran && outcome.ok ? (
                <Grid key={outcome.serial} result={outcome.result} />
              ) : (
                <p className="rec-lesson-wait">Nothing has run yet. The rows the query keeps will be listed here.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
