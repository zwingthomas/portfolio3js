import { useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '../../shared/hooks.js';
import { PROFILE } from '../../content/profile.js';
import Bar from './Bar.jsx';
import Head from './Head.jsx';
import Lesson from './Lesson.jsx';
import Plate from './Plate.jsx';
import { ArrowIcon, LessonIcon } from './icons.jsx';
import { count } from './cells.js';
import { LESSON_SAVED } from './lesson.js';
import { readAnswer } from './map.js';
import { drawn, fold } from './present.js';
import { readStory } from './story.js';
import { ROW_TOTAL } from './tables.js';

// No query has been pointed at yet: every dot at rest.
const AT_REST = { ran: false, rows: [], tables: [] };

// One question of the story: the question and how to read its answer on one
// side, the answer on the other, and the way to the SQL behind it. A long
// answer shows its first rows until it is asked for the rest.
function Chapter({ chapter, now, headingRef, onSql }) {
  const [unfolded, setUnfolded] = useState(false);
  const total = drawn(chapter.plate);
  const folds = chapter.fold !== null && total > chapter.fold + 2;
  const plate = useMemo(
    () => (folds && !unfolded ? fold(chapter.plate, chapter.fold) : chapter.plate),
    [chapter, folds, unfolded],
  );
  const id = `rec-chapter-${chapter.id}`;
  return (
    <section className="rec-chapter" aria-labelledby={id}>
      <div className="rec-chapter-ask">
        <h2 id={id} ref={headingRef} tabIndex={-1}>
          {chapter.question}
        </h2>
        <p>{chapter.says}</p>
        <button
          type="button"
          className="rec-link rec-chapter-sql"
          aria-label={`See the SQL behind this: ${chapter.question}`}
          onClick={() => onSql(chapter.id)}
        >
          See the SQL behind this
          <ArrowIcon />
        </button>
      </div>
      <div className="rec-chapter-answer">
        <Plate plate={plate} now={now} />
        {folds && (
          <button
            type="button"
            className="rec-link rec-chapter-more"
            aria-expanded={unfolded}
            onClick={() => setUnfolded((value) => !value)}
          >
            {unfolded ? `Show the first ${chapter.fold} only` : `Show all ${count(total)}`}
          </button>
        )}
      </div>
    </section>
  );
}

// The story: the nontechnical site. The questions an interviewer asks, each
// answered by one of the console's saved queries (story.js) and set as a page,
// then a short lesson in how a query works.
export default function StorySite({ model, bar, titleRef, now }) {
  const story = useMemo(() => readStory(), []);
  const answers = useMemo(
    () => Object.fromEntries(story.map((chapter) => [chapter.id, readAnswer(chapter.outcome)])),
    [story],
  );
  // The question last pointed at: its rows are lit on the dots beside the title.
  const [pointed, setPointed] = useState(null);
  const answer = pointed ? answers[pointed] : AT_REST;
  const lit = answer.rows.length;
  const reduced = useReducedMotion();
  const indexRef = useRef(null);
  const lessonRef = useRef(null);
  const headings = useRef({});

  const reach = (node) => {
    if (!node) return;
    node.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    node.focus({ preventScroll: true });
  };

  return (
    <>
      <Bar
        {...bar}
        jumps={[
          { label: 'Questions', onPress: () => reach(indexRef.current) },
          { label: 'Lesson', onPress: () => reach(lessonRef.current) },
        ]}
      />

      <main className="rec-main rec-story">
        <div className="rec-top">
          <Head
            title="Track record, in plain words"
            titleRef={titleRef}
            lede={
              <>
                The questions an interviewer asks, each answered from the same rows the console queries. Every figure
                on this page is the result of a real query, and the link with each answer shows the SQL.
              </>
            }
            answer={answer}
            note={
              lit > 0
                ? `Lit: the ${lit === 1 ? 'one row' : `${count(lit)} rows`} that answer came from.`
                : 'Point at a question to light the rows its answer comes from.'
            }
            short={lit > 0 ? `${count(lit)} of ${ROW_TOTAL} rows lit` : 'One dot per row'}
          />

          <nav className="rec-index" aria-labelledby="rec-index-title">
            <h2 id="rec-index-title" ref={indexRef} tabIndex={-1} className="sr-only">
              The questions
            </h2>
            <ul>
              {story.map((chapter) => (
                <li key={chapter.id}>
                  <button
                    type="button"
                    className="rec-index-row"
                    onPointerEnter={() => setPointed(chapter.id)}
                    onFocus={() => setPointed(chapter.id)}
                    onClick={() => reach(headings.current[chapter.id])}
                  >
                    <span className="rec-index-q">{chapter.question}</span>
                    <span className="rec-index-a">
                      <b className="rec-index-n">{count(chapter.rows)}</b>
                      <span>{chapter.preview}</span>
                    </span>
                    <ArrowIcon className="rec-index-go" />
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className="rec-index-row" data-kind="lesson" onClick={() => reach(lessonRef.current)}>
                  <span className="rec-index-q">How does a question become an answer?</span>
                  <span className="rec-index-a">
                    <span className="rec-index-n">
                      <LessonIcon />
                    </span>
                    <span>a short lesson, on the real table of skills</span>
                  </span>
                  <ArrowIcon className="rec-index-go" />
                </button>
              </li>
            </ul>
          </nav>
        </div>

        {story.map((chapter) => (
          <Chapter
            key={chapter.id}
            chapter={chapter}
            now={now}
            headingRef={(node) => {
              headings.current[chapter.id] = node;
            }}
            onSql={model.show}
          />
        ))}

        <Lesson titleRef={lessonRef} onConsole={() => model.show(LESSON_SAVED)} />

        <section className="rec-close" aria-labelledby="rec-close-title">
          <h2 id="rec-close-title">The same record, in SQL</h2>
          <p>
            That is the record in plain words. The console holds the same rows, the query behind every figure above,
            and room to ask a question of your own.
          </p>
          <button type="button" className="rec-run" onClick={bar.onConsole}>
            Open the console
            <ArrowIcon />
          </button>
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
    </>
  );
}
