import { useMemo } from 'react';
import { Status } from '../../shared/charts.jsx';
import Bar from './Bar.jsx';
import Grid from './Grid.jsx';
import Head from './Head.jsx';
import Plate from './Plate.jsx';
import Sql from './Sql.jsx';
import { ArrowIcon, FileIcon } from './icons.jsx';
import { count } from './cells.js';
import { elapsed, execute } from './execute.js';
import { CHALLENGE_COUNT } from './lesson.js';
import { readAnswer } from './map.js';
import { present, questionOf } from './present.js';
import { SAVED } from './queries.js';
import { ROW_TOTAL, TABLE_NAMES } from './tables.js';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = (number) => WORDS[number] ?? String(number);

// What both doors show: one saved query, run once when the floor opens.
const SHOWN = SAVED.find((entry) => entry.id === 'headline') ?? SAVED[0];

// The same answer as the console returns it: the query, then the grid.
function Peek({ outcome }) {
  const lines = outcome.text.split('\n').length;
  const rows = outcome.result.rows.length;
  return (
    <div className="rec-console rec-peek">
      <div className="rec-console-bar">
        <span className="rec-console-tab">
          <FileIcon />
          worksheet.sql
        </span>
      </div>
      <div className="rec-editor">
        <div className="rec-editor-gutter">
          {Array.from({ length: lines }, (_, index) => (
            <span key={index}>{index + 1}</span>
          ))}
        </div>
        <div className="rec-editor-scroll">
          <pre className="rec-editor-paint">
            <Sql text={outcome.text} />
          </pre>
        </div>
      </div>
      <div className="rec-tools">
        <div className="rec-status">
          <Status tone="good">
            {rows} {rows === 1 ? 'row' : 'rows'}
          </Status>
          <span>{elapsed(outcome.ms)}</span>
          <span className="rec-status-from">from {outcome.result.tables.join(', ')}</span>
        </div>
      </div>
      <Grid result={outcome.result} />
      <p className="rec-console-foot">
        <span>SELECT · JOIN · WHERE · GROUP BY · HAVING · ORDER BY · LIMIT</span>
        <span>Parsed and run in your browser. No server.</span>
      </p>
    </div>
  );
}

// The floor's first page: one record, and a choice between its two sites. Each
// door shows the same answer the way its site would: the story sets it as a
// page, the console returns it as a grid. Both are drawn from one run of one
// saved query, so they are the same rows.
export default function Arrival({ bar, titleRef, onStory, onConsole }) {
  const shown = useMemo(() => {
    const outcome = execute(SHOWN.sql);
    return {
      outcome,
      plate: outcome.ok ? present(outcome.result) : { kind: 'none' },
      answer: readAnswer(outcome),
      question: questionOf(SHOWN.sql) ?? SHOWN.label,
    };
  }, []);
  const lit = shown.answer.rows.length;
  const rows = shown.outcome.ok ? shown.outcome.result.rows.length : 0;
  const drawn = shown.plate.kind !== 'none';
  // What the record holds: the console's own answer to SHOW TABLES.
  const holds = useMemo(() => {
    const outcome = execute('SHOW TABLES;');
    return outcome.ok ? present(outcome.result) : { kind: 'none' };
  }, []);

  return (
    <>
      <Bar {...bar} />
      <main className="rec-main rec-arrive">
        <Head
          title="Track record"
          titleRef={titleRef}
          lede={
            <>
              My career as {word(TABLE_NAMES.length)} tables. Ask it what you would ask me in an interview: where I have
              worked, what changed because I was there, and who will vouch for it.
            </>
          }
          answer={shown.answer}
          note={
            lit > 0
              ? `Lit: the ${count(lit)} rows the answer below came from.`
              : 'A query lights the rows its answer came from.'
          }
          short={lit > 0 ? `${count(lit)} of ${ROW_TOTAL} rows lit` : 'One dot per row'}
        />

        <section className="rec-choose" aria-labelledby="rec-choose-title">
          <div className="rec-choose-head">
            <h2 id="rec-choose-title">Two ways to read it</h2>
            <p>
              The same {count(ROW_TOTAL)} rows either way. Start with whichever suits you: the switch in the bar at the
              top changes sides at any time.
            </p>
          </div>

          <div className="rec-doors">
            <article className="rec-door" data-site="story">
              <div className="rec-door-say">
                <h3>The story</h3>
                <p className="rec-door-for">In plain words, for anyone.</p>
                <p>
                  The questions an interviewer asks, answered with figures, a timeline and recommendations. No code to
                  read, and a short lesson in how a query works.
                </p>
                <button type="button" className="rec-run rec-door-go" onClick={onStory}>
                  Read the story
                  <ArrowIcon />
                </button>
              </div>
              {drawn && (
                <div className="rec-door-view" aria-hidden="true" inert>
                  <p className="rec-door-cap">
                    <span>{shown.question}</span> As the story sets it.
                  </p>
                  <Plate plate={shown.plate} notes={false} />
                </div>
              )}
            </article>

            <article className="rec-door" data-site="console">
              <div className="rec-door-say">
                <h3>The console</h3>
                <p className="rec-door-for">In SQL, for engineers.</p>
                <p>
                  The same rows as a database you can query: a schema, an editor, results, and {word(CHALLENGE_COUNT)}{' '}
                  challenges to solve.
                </p>
                <button type="button" className="rec-run rec-door-go" onClick={onConsole}>
                  Open the console
                  <ArrowIcon />
                </button>
              </div>
              {drawn && (
                <div className="rec-door-view" aria-hidden="true" inert>
                  <p className="rec-door-cap">
                    <span>The same {word(rows)} rows.</span> As the console returns them.
                  </p>
                  <Peek outcome={shown.outcome} />
                </div>
              )}
            </article>
          </div>
        </section>

        {holds.kind !== 'none' && (
          <section className="rec-holds" aria-labelledby="rec-holds-title">
            <div className="rec-holds-say">
              <h2 id="rec-holds-title">What is in it</h2>
              <p>
                The {word(TABLE_NAMES.length)} tables and how many rows each one holds. This is the answer the console
                gives to <code>SHOW TABLES;</code> set the way the story sets an answer.
              </p>
            </div>
            <Plate plate={holds} />
          </section>
        )}
      </main>
    </>
  );
}
