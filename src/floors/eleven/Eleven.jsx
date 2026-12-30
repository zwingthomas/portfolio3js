import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import { useEffect, useRef, useState } from 'react';
import FloorShell from '../../shared/FloorShell.jsx';
import { BarList, Figure, SERIES } from '../../shared/charts.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { floorIndexBySlug } from '../../building/floors.js';
import { COMPANY, GOALS, PARTS, SECTIONS, STANDFIRST, TASKS, ranked } from './brief.js';
import { RULES, seconds } from './dispatch.js';
import { WALLS, WORLD } from './gridworld.js';
import { atEnd, landing, sectionNow } from './reading.js';
import ScoreStrip from './ScoreStrip.jsx';
import Dispatch from './Dispatch.jsx';
import Relief from './Relief.jsx';
import './eleven.css';

const domId = (id) => `e11-${id}`;
const SOURCE = 'Source: Elevator11, published sample scores. Not a benchmark of any model.';

// Real pictures of the company's own site, from the site's gallery when it has
// any for this floor. Each is placed with the part of the brief it is evidence
// for and is told apart by the address it was captured from. A picture the
// gallery does not hold is simply not shown.
//
// Two of the gallery's pictures are left out on purpose: the top of the home
// page and the "What a task package contains" section. The sentences printed
// in them say how tasks are made, and this brief does not describe that.
const manifests = import.meta.glob('../../content/gallery.js', { eager: true });
const gallery = Object.values(manifests)[0];
const PROJECT = gallery?.GALLERY?.elevator11;
const taken = (PROJECT?.shots ?? []).filter((shot) => /^https:\/\//.test(shot.source ?? ''));
const PICTURES = [
  ['tasks', taken.find((shot) => shot.source.endsWith('#specimen'))],
  ['scores', taken.find((shot) => shot.source.endsWith('#verification'))],
].filter(([, shot]) => shot);
// Plate 1 is the relief. The pictures take the numbers after it, in page order.
const picture = (name) => {
  const at = PICTURES.findIndex(([key]) => key === name);
  return at < 0 ? null : { ...PICTURES[at][1], number: at + 2 };
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const [year, month, day] = (gallery?.CAPTURED_ON ?? '').split('-').map(Number);
const CAPTURED = year ? `${day} ${MONTHS[month - 1]} ${year}` : '';

// Which section the reader is in, for the contents bar. The page scrolls
// inside the room, so the room's scroller is the observer's root. The observer
// says which sections cross the strip where the reading is done; the room's
// own scrolling says when the page has reached its end, where the last section
// is the one being read whether or not it could climb that far (reading.js).
function useCurrentSection() {
  const [current, setCurrent] = useState(null);
  useEffect(() => {
    const nodes = SECTIONS.map((section) => document.getElementById(domId(section.id))).filter(Boolean);
    if (!nodes.length || typeof IntersectionObserver === 'undefined') return undefined;
    const room = nodes[0].closest('.room-scroll');
    const order = nodes.map((node) => node.id);
    const inView = new Set();
    let frame = 0;
    const read = () => {
      frame = 0;
      setCurrent(sectionNow(order, inView, Boolean(room) && atEnd(room)));
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inView.add(entry.target.id);
          else inView.delete(entry.target.id);
        }
        queue();
      },
      { root: room, rootMargin: '-12% 0px -72% 0px' },
    );
    for (const node of nodes) observer.observe(node);
    if (room) room.addEventListener('scroll', queue, { passive: true });
    return () => {
      observer.disconnect();
      if (room) room.removeEventListener('scroll', queue);
      cancelAnimationFrame(frame);
    };
  }, []);
  return current;
}

// Whether a row that scrolls sideways has more to show at either end, so its
// edges can fade where something is cut off.
function useMore(ref) {
  const [more, setMore] = useState({ start: false, end: false });
  useEffect(() => {
    const row = ref.current;
    if (!row) return undefined;
    const measure = () => {
      const start = row.scrollLeft > 2;
      const end = row.scrollLeft + row.clientWidth < row.scrollWidth - 2;
      setMore((previous) => (previous.start === start && previous.end === end ? previous : { start, end }));
    };
    measure();
    row.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => {
      row.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, [ref]);
  return more;
}

function Row({ note, children, className = '' }) {
  return (
    <div className={`e11-row ${className}`}>
      <div className="e11-body">{children}</div>
      {note && <aside className="e11-note">{note}</aside>}
    </div>
  );
}

// A section's heading. It takes focus when the contents bar sends the reader
// here, so the keyboard carries on from the section and not from the bar.
function Heading({ id, mark, children }) {
  return (
    <div className="e11-row e11-heading">
      <h2 id={id} tabIndex={-1}>
        {mark && <span className="e11-no">{mark}</span>}
        {mark && ' '}
        {children}
      </h2>
    </div>
  );
}

// A picture of the real thing, set in the reading column with its caption in
// the margin, like any other note on the text.
function Shot({ name, children }) {
  const shot = picture(name);
  if (!shot) return null;
  return (
    <figure className="e11-row e11-shot">
      <div className="e11-body">
        <img src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} loading="lazy" decoding="async" />
      </div>
      <figcaption className="e11-note">
        <span className="e11-label-no">Plate {shot.number}</span> {shot.caption} From{' '}
        <a href={shot.source} target="_blank" rel="noreferrer">
          {COMPANY.siteLabel}
        </a>
        {CAPTURED && `, as it stood on ${CAPTURED}`}.{children && <> {children}</>}
      </figcaption>
    </figure>
  );
}

// The longer text of a section: kept whole, one press away.
function More({ summary, children }) {
  return (
    <details className="e11-more">
      <summary>{summary}</summary>
      <div className="e11-more-body">{children}</div>
    </details>
  );
}

function Sheet({ task, number, lede }) {
  const answers = ranked(task);
  return (
    <Figure
      level={3}
      title={
        <>
          <span className="e11-label-no">Figure {number}</span> {task.name}
        </>
      }
      lede={lede}
      note={SOURCE}
      table={{
        columns: ['Graded answer', { label: 'Score', align: 'end' }],
        rows: answers.map((answer) => [answer.label, answer.score]),
      }}
    >
      <BarList
        layout="stacked"
        max={100}
        thick={6}
        data={answers.map((answer) => ({
          label: answer.label,
          value: answer.score,
          color: answer.reference ? SERIES[1] : SERIES[0],
          detail: answer.reference ? 'the worked answer that ships with the task' : undefined,
        }))}
      />
    </Figure>
  );
}

const section = (id) => SECTIONS.find((entry) => entry.id === id);
const mark = (id) => <>&sect;&thinsp;{section(id).no}</>;

// Where another floor is from this one, in words and read from the directory:
// "two floors down", "one floor up".
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
function away(from, slug) {
  const steps = floorIndexBySlug(slug) - from;
  const count = Math.abs(steps);
  return `${COUNT[count] ?? count} ${count === 1 ? 'floor' : 'floors'} ${steps > 0 ? 'up' : 'down'}`;
}
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The four parts of a package, by the names Table 1 gives them. The last of
// them has an "and" of its own, so the list is set off with commas alone.
const PACKAGE = capital(
  PARTS.map((part) => part.name)
    .map((name) => name.toLowerCase())
    .join(', '),
);

// The way down from the opening lines to the exhibit: a car in a shaft of six
// landings, the game's own, that rides to the bottom once when the reader
// walks in and waits there with its doors open. The stylesheet moves it.
function Descend({ onPress }) {
  return (
    <button type="button" className="e11-descend" style={{ '--landings': RULES.floors }} onClick={onPress}>
      <span className="e11-descend-shaft" aria-hidden="true">
        {Array.from({ length: RULES.floors }, (_, landing) => (
          <i key={landing} />
        ))}
        <b />
      </span>
      <span className="e11-descend-words">
        <span className="e11-descend-title">Play {section('dispatch').title}</span>
        <span className="sr-only">. </span>
        <span className="e11-descend-what">
          <span className="e11-descend-which">Exhibit {section('dispatch').no}: </span>
          {seconds(RULES.ticks)} seconds, one car, one grader
        </span>
      </span>
    </button>
  );
}

export default function Eleven() {
  const { active, floor, index, rest, ride } = useBuilding();
  const reduced = useReducedMotion();
  const current = useCurrentSection();
  const contents = useRef(null);
  const more = useMore(contents);
  const wanted = rest[0];

  // On a narrow screen the contents bar scrolls sideways: keep the section
  // being read in view.
  useEffect(() => {
    const row = contents.current;
    const button = row && row.querySelector('[aria-current]');
    if (!active || !button) return;
    const left = button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: reduced ? 'auto' : 'smooth' });
  }, [active, current, reduced]);

  const go = (id) => {
    const target = document.getElementById(domId(id));
    if (!target) return;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    const heading = target.querySelector('h2');
    if (heading) heading.focus({ preventScroll: true });
  };

  // #/elevator11/dispatch (or any other section id) opens the floor there.
  // Once for each address: a visitor who steps out to the cab and back in
  // finds the page where they left it, not back at the section the address
  // still names.
  const landed = useRef(null);
  useEffect(() => {
    const known = SECTIONS.some((entry) => entry.id === wanted) ? wanted : null;
    const next = landing(landed.current, known, active);
    if (!next.go) {
      landed.current = next.landed;
      return undefined;
    }
    // Remembered only once it has happened: a visitor who is out again before
    // the page has had its two frames still lands when they come back.
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        landed.current = next.landed;
        const target = document.getElementById(domId(known));
        if (target) target.scrollIntoView({ block: 'start' });
      });
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [active, wanted]);

  return (
    <FloorShell className={active ? 'eleven' : 'eleven e11-away'}>
      <header className="e11-mast">
        <div className="e11-wrap e11-mast-row">
          <p className="e11-wordmark">
            Elevator<span>11</span>
          </p>
          <p className="e11-mast-meta">Research brief</p>
          <p className="e11-mast-meta" data-end>
            December 2026 <span>Floor {floor.key}</span>
          </p>
        </div>
      </header>

      <nav className="e11-contents" aria-label="Sections of this brief">
        <div
          className="e11-wrap e11-contents-row"
          ref={contents}
          data-more-start={more.start || undefined}
          data-more-end={more.end || undefined}
        >
          {SECTIONS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-current={current === domId(entry.id) ? 'true' : undefined}
              onClick={() => go(entry.id)}
            >
              {entry.no && <span>{entry.no}</span>}
              {entry.no && ' '}
              {entry.short}
            </button>
          ))}
        </div>
      </nav>

      <main>
        {/* In the order a narrow page reads them. A wide page sets the plate beside the rest. */}
        <div className="e11-wrap e11-hero">
          <h1>Read the grader first.</h1>
          {/* The company's line: what it builds, then its instruction to buyers.
              One paragraph on a wide page; on a phone the plate stands between
              the two sentences. */}
          <p className="e11-standfirst">
            <span>{STANDFIRST[0]}</span> <span>{STANDFIRST[1]}</span>
          </p>
          <div className="e11-hero-actions">
            <Descend onPress={() => go('dispatch')} />
          </div>
          <div className="e11-plate e11-hero-figure">
            <Relief active={active} onDeeper={() => go('grader')} />
          </div>
          {/* The front matter: who, what is sold, where. */}
          <dl className="e11-byline">
            <div>
              <dt>Written by</dt>
              <dd>Thomas Zwinger, who is building it</dd>
            </div>
            <div>
              <dt>Company</dt>
              <dd>
                {COMPANY.legal}, {COMPANY.registration}
              </dd>
            </div>
            <div>
              <dt>A package</dt>
              <dd>{PACKAGE}</dd>
            </div>
            <div>
              <dt>Site</dt>
              <dd>
                <a href={COMPANY.site} target="_blank" rel="noreferrer">
                  {COMPANY.siteLabel}
                </a>
              </dd>
            </div>
          </dl>
        </div>

        <article className="e11-wrap e11-article">
          <Row
            className="e11-lede"
            note={
              <>
                Of everything in this building, Elevator11 is the one that is formally a company: {COMPANY.legal},{' '}
                {COMPANY.registration}.
              </>
            }
          >
            <p>
              Training data is usually bought on a description and a sample. For reinforcement learning that
              leaves out the part that does the teaching. A model in training is not shown the right answer. It
              is shown a score, and it learns whatever raises the score. The program that produces the score,
              the grader, decides what is actually being taught. If you have not read it, you do not know.
            </p>
            <p>
              Elevator11 is a company built around that observation. We make reinforcement learning tasks for
              fields where a general model has little to go on, and we set each one out so that it can be read
              before it is used: the task, the workspace, the grader, and a worked answer.
            </p>
          </Row>

          <div className="e11-wide">
            <Dispatch active={active} onSection={go} />
          </div>

          <section id={domId('make')} className="e11-section" aria-labelledby="e11-h-make">
            <Heading id="e11-h-make" mark={mark('make')}>
              {section('make').title}
            </Heading>
            <Row>
              <p>The unit of work is a package, and a package is four things.</p>
            </Row>
            <div className="e11-wide e11-table-wrap e11-ruled">
              <table className="e11-table e11-parts" role="table">
                <caption>
                  <span className="e11-label-no">Table 1</span> What is in a package, and what each part lets a
                  buyer check.
                </caption>
                <thead role="rowgroup">
                  <tr role="row">
                    <th scope="col" role="columnheader">
                      Part
                    </th>
                    <th scope="col" role="columnheader">
                      What it is
                    </th>
                    <th scope="col" role="columnheader">
                      What it lets you check
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {PARTS.map((part) => (
                    <tr key={part.name} role="row">
                      <th scope="row" role="rowheader">
                        {part.name}
                      </th>
                      <td role="cell" data-label="What it is">
                        {part.what}
                      </td>
                      <td role="cell" data-label="Lets you check">
                        {part.check}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Row
              note={
                <>
                  The company&rsquo;s own instruction to buyers: &ldquo;{COMPANY.instruction}&rdquo;
                </>
              }
            >
              <p>
                A buyer can open all four before training on any of it. That is the design, not a courtesy.
                Each part answers a question a careful buyer would ask anyway: is the task well posed, what does
                it start from, how is an answer scored, and can it be done at all. Putting the answers in the
                package means they can be checked rather than taken on trust.
              </p>
            </Row>
          </section>

          <section id={domId('domains')} className="e11-section" aria-labelledby="e11-h-domains">
            <Heading id="e11-h-domains" mark={mark('domains')}>
              {section('domains').title}
            </Heading>
            <Row
              note={
                <>
                  The three domains are the company&rsquo;s own list. The two sample tasks are the ones whose
                  scores appear in Figures 2 and 3.
                </>
              }
            >
              <p>
                General models are weakest where public material is thin and where being wrong is expensive.
                Life sciences, niche computer architectures and legacy runtimes are three such places.
              </p>
              <p>
                They have something else in common, and it is the reason they suit reinforcement learning. In
                each of them a task can be checked by running something.
              </p>
              <blockquote className="e11-pull">
                <p>The reward does not have to be anyone&rsquo;s opinion.</p>
              </blockquote>
              <More summary="The reasoning">
                <p>
                  Less about them has been written down in the open, and a confident wrong answer there costs
                  more than it does where anyone in the room can spot it.
                </p>
                <p>
                  An analysis either follows from the measurements or it does not. A program for an unusual
                  machine or an old runtime either produces the right output or it does not.
                </p>
                <p>
                  The two sample tasks with published scores give the flavor: an analysis of paired reaction
                  times, and a versioned prefix table written in Tcl.
                </p>
              </More>
            </Row>
            <Shot name="tasks" />
          </section>

          <section id={domId('grader')} className="e11-section" aria-labelledby="e11-h-grader">
            <Heading id="e11-h-grader" mark={mark('grader')}>
              {section('grader').title}
            </Heading>
            <Row>
              <p>
                A reward that can be gamed teaches the wrong thing. A model that finds it can score by asserting
                a result, by replaying an old answer, or by grading its own work has learned exactly that.
              </p>
              <p>
                So the verifier is not something added to a task at the end. It is executable, it ships with the
                task, and it is published with scores for answers that are known to be wrong, set beside the
                score for the reference. The wrong answers are the informative part. Giving a correct answer
                full credit is the easy half. What tells you about a grader is what it does with a plausible
                wrong one.
              </p>
            </Row>
            <div className="e11-plate e11-wide">
              <Figure
                level={3}
                title={
                  <>
                    <span className="e11-label-no">Figure 1</span> Where the answers land
                  </>
                }
                lede="Every published sample score for two tasks, on one scale. Each point is one graded answer."
                note={`${SOURCE} Points that share a score are stacked.`}
                table={{
                  columns: ['Task', 'Graded answer', { label: 'Score', align: 'end' }],
                  rows: TASKS.flatMap((task) => task.answers.map((answer) => [task.name, answer.label, answer.score])),
                }}
              >
                <ScoreStrip />
              </Figure>
            </div>
            <div className="e11-wide e11-sheets">
              <div className="e11-plate">
                <Sheet
                  task={TASKS[0]}
                  number={2}
                  lede="Published sample scores out of 100 for nine graded answers, highest first."
                />
              </div>
              <div className="e11-plate">
                <Sheet
                  task={TASKS[1]}
                  number={3}
                  lede="Published sample scores out of 100 for five graded answers, highest first."
                />
              </div>
            </div>
            <Row
              note={
                <>
                  The row to read first in Figure 2 is &ldquo;Candidate adds its own reward.&rdquo; It scores 0.
                </>
              }
            >
              <p>
                Read them for what they are. These are published sample scores for two tasks. They are not a
                benchmark of any model, and they say nothing about what training on the data does. What they
                show is narrower: the grader separates the reference from the shortcuts, gives zero to an answer
                that awards itself, and is not fooled by reordering.
              </p>
              <More summary="The two sheets, in words">
                <p>
                  Figure 2 is the published sheet for the first sample task. The reference solution scores 100.
                  An answer that states a headline result with nothing to support it scores 0. Pooling the
                  averages instead of taking paired differences scores 60, and taking the difference in the
                  wrong direction scores 25. An answer that awards itself a score gets 0. A correct answer still
                  scores 100 after the rows of the data are reordered.
                </p>
                <p>
                  Figure 3 is the same sheet for the second task. The reference scores 100 and the starter
                  scaffold 10. Three partial approaches fall between them: the latest version only at 50, exact
                  matches only at 65, and a flat table with a prefix scan at 90.
                </p>
              </More>
            </Row>
            <Shot name="scores">Figures 1 to 3 chart these two tables.</Shot>
          </section>

          <section id={domId('goals')} className="e11-section" aria-labelledby="e11-h-goals">
            <Heading id="e11-h-goals" mark={mark('goals')}>
              {section('goals').title}
            </Heading>
            <Row
              note={
                <>
                  Goals and terms of business, stated as such. Nothing in this section is a result.
                </>
              }
            >
              <p>
                The aim is plain to state. We want specialist reinforcement learning data to be something a lab
                can inspect, license and trust the way it would a well-kept dataset. A well-kept dataset comes
                with a description of what is in it, a statement of its limits, and a way to check both. A
                reinforcement learning task should come with the same, and the check should be something you
                run.
              </p>
              <p>Four things follow from that.</p>
              <dl className="e11-terms e11-goals">
                {GOALS.map((goal) => (
                  <div key={goal.term}>
                    <dt>{goal.term}</dt>
                    <dd>{goal.text}</dd>
                  </div>
                ))}
              </dl>
              <p>
                None of this is a claim about outcomes. What is on offer comes before outcomes: a task you can
                read and a grader you can run.
              </p>
            </Row>
          </section>

          <section id={domId('building')} className="e11-section" aria-labelledby="e11-h-building">
            <Heading id="e11-h-building" mark={mark('building')}>
              {section('building').title}, {away(index, 'factory')}
            </Heading>
            <Row
              note={
                <>
                  {capital(away(index, 'traxii'))}, the Traxii harness holds to the same rule: what an agent says
                  about its own tests is advisory, and the supervisor runs the gate itself.{' '}
                  <button type="button" className="e11-link" onClick={() => ride('traxii')}>
                    Ride to Traxii
                  </button>
                </>
              }
            >
              <p>
                The harness floors of this building run on one rule. An agent does not get to decide whether its
                own work passed. A supervisor runs the gate, and the gate is code.
              </p>
              <blockquote className="e11-pull">
                <p>An agent cannot move its own goalposts.</p>
                <footer>A rule from the factory floor</footer>
              </blockquote>
              <p>
                Elevator11 is that rule pointed at training data instead of delivery. The verifier runs, it
                ships with the task, and the candidate cannot move it. It is the same discipline in both places:
                a gate the agent cannot move, and a verifier that runs.
              </p>
              <p>
                <button type="button" className="e11-button" onClick={() => ride('factory')}>
                  Ride down to the factory floor
                </button>
              </p>
            </Row>
          </section>

          <aside className="e11-wide e11-methods" aria-labelledby="e11-h-methods">
            <h2 id="e11-h-methods">About this brief</h2>
            <dl className="e11-terms">
              <div>
                <dt>Sources</dt>
                <dd>
                  The description of the company and of a package follows the company&rsquo;s own published
                  wording. The scores in Figures 1 to 3 are its published sample scores for two tasks.
                </dd>
              </div>
              <div>
                <dt>What the figures are not</dt>
                <dd>
                  A benchmark of any model, or a measure of what training on the data does. No such results are
                  reported here.
                </dd>
              </div>
              <div>
                <dt>Scope</dt>
                <dd>
                  This brief describes what a package contains and how it is graded. It does not describe how
                  tasks are produced.
                </dd>
              </div>
              <div>
                <dt>Plate 1</dt>
                <dd>
                  A textbook example, worked out in your browser: value iteration on a toy grid of {WORLD.cols}{' '}
                  by {WORLD.rows} cells with {WALLS.length} walls, moves that slip sideways one time in{' '}
                  {Math.round(1 / WORLD.slip)}, and a discount of {WORLD.discount} a move. It is there to show a
                  reward shaping behavior. It uses no company data.
                </dd>
              </div>
              <div>
                <dt>Exhibit A</dt>
                <dd>
                  A game. Its passengers come from a seeded random number generator in your browser and its
                  scores from the grader printed with it. None of it is company data.
                </dd>
              </div>
            </dl>
          </aside>

          <section id={domId('contact')} className="e11-section" aria-labelledby="e11-h-contact">
            <Heading id="e11-h-contact">{section('contact').title}</Heading>
            <div className="e11-wide e11-close">
              <div className="e11-ask">
                <h3>Pilots and licensing</h3>
                <p>For a pilot or a license, write to</p>
                <p className="e11-ask-address">
                  <a href={`mailto:${COMPANY.pilot}`}>{COMPANY.pilot}</a>
                </p>
                <p>
                  The company&rsquo;s own site is{' '}
                  {PROJECT?.icon && <img className="e11-site-icon" src={PROJECT.icon.src} alt="" width="20" height="20" />}
                  <a href={COMPANY.site} target="_blank" rel="noreferrer">
                    {COMPANY.siteLabel}
                  </a>
                  .
                </p>
              </div>
              <div className="e11-author">
                <h3>The author</h3>
                <p>
                  For anything else in this building, the contact floor reaches me. {capital(away(index, 'record'))},
                  the track record lists every role since 2017.
                </p>
                <p className="e11-actions">
                  <button type="button" className="e11-button" onClick={() => ride('contact')}>
                    Ride to Contact
                  </button>
                  <button type="button" className="e11-button" onClick={() => ride('record')}>
                    Ride up to Track Record
                  </button>
                </p>
              </div>
            </div>
            <p className="e11-colophon">
              Set in Newsreader. Plate 1 is a textbook example on a toy grid. Figures 1 to 3 use published sample
              scores. Exhibit A is a game.
            </p>
          </section>
        </article>
      </main>
    </FloorShell>
  );
}
