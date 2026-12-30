import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FloorShell from '../../shared/FloorShell.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { FLOORS } from '../../building/floors.js';
import { AS_OF, FIRST_YEAR, LAST_YEAR, PROJECTS, THREADS, TOTALS, byId, dateOf, formatDay, formatMonth } from './projects.js';
import { CELLS, HABITS, ORDERS, RANGES, SECTIONS, SOURCES, TOOLS, domId, shows } from './notebook.js';
import { spell } from './coil.js';
import { tokens } from './code.js';
import { useKernel } from './kernel.js';
import { reveal, scrollToNode, useCurrentSection } from './scroll.js';
import { CodeCell, Icon, Taped, TextCell } from './parts.jsx';
import Plate from './Plate.jsx';
import WindowLab from './WindowLab.jsx';
import Raster from './Raster.jsx';
import Pipeline from './Pipeline.jsx';
import StackGrid from './StackGrid.jsx';
import ProjectTable from './ProjectTable.jsx';
import indigoGarden from './assets/indigo-garden.webp';
import traxy2025 from './assets/traxy-2025.webp';
import './archive.css';

// The elements each entry of the contents row stands for, the one it goes to first.
const SECTION_NODES = SECTIONS.map((section) => [section.id, ...(section.through ? [section.through] : [])].map(domId));
const floorOf = (slug) => FLOORS.find((floor) => floor.slug === slug);
const using = (key) => THREADS.find((thread) => thread.key === key).members.length;

// Where this notebook points, and why you would go there from here.
const NEXT = [
  { slug: 'record', why: 'The employed years this notebook skips: where I worked, and what changed because I was there.' },
  { slug: 'factory', why: 'Where the pipelines went next. The first loop on that floor was pointed at Traxy, from this page.' },
  { slug: 'traxii', why: 'The personal project that followed, started in August 2026.' },
  { slug: 'machine-room', why: 'What became of the first version of this website, and how the elevator that replaced it works.' },
];

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const busiestWeekday = WEEKDAYS[dateOf(TOTALS.busiest.day).getUTCDay()];

// What cell 1 prints: a name, a value and a remark for each line.
const SUMMARY = [
  { name: 'projects', value: TOTALS.projects, remark: 'started before 2026' },
  { name: 'public repositories', value: TOTALS.linked, remark: 'one more is private' },
  { name: 'commits of mine', value: TOTALS.commits, remark: `on ${TOTALS.days} days` },
  { name: 'first commit', value: formatDay(TOTALS.first), remark: 'TCP-Sliding-Window' },
  { name: 'busiest day', value: formatDay(TOTALS.busiest.day), remark: `${TOTALS.busiest.count} commits, a ${busiestWeekday}` },
];

function Reference({ slug, children }) {
  const { ride } = useBuilding();
  const floor = floorOf(slug);
  return (
    <button type="button" className="ar-ref" onClick={() => ride(slug)}>
      {children || `floor ${floor.key}`}
    </button>
  );
}

// The Archive. What I built before 2026, kept as a lab notebook: prose cells that
// tell it in order, and code cells whose output is drawn from one data file.
export default function Archive() {
  const { floor, rest, open, ride, active } = useBuilding();
  const reduced = useReducedMotion();
  const kernel = useKernel(CELLS, { active, pace: reduced ? 0 : 340 });
  const current = useCurrentSection(SECTION_NODES);
  const contents = useRef(null);

  // Which project the plate is turned to: the one under the pointer, else the
  // one the keyboard is on in the key, else the one the plate's arrows chose.
  const [hover, setHover] = useState(null);
  const [keyed, setKeyed] = useState(null);
  const [pin, setPin] = useState(null);
  const named = byId(hover ?? pin) || null;
  const [lab, setLab] = useState({ window: 4, loss: 0.1, mode: 'gbn', seed: 11 });
  const [labRunning, setLabRunning] = useState(false);
  const [range, setRange] = useState('all');
  const [tool, setTool] = useState('all');
  const [order, setOrder] = useState('date');

  const section = SECTIONS.some((entry) => entry.id === rest[0]) ? rest[0] : null;
  const selected = section === 'projects' && byId(rest[1]) ? rest[1] : null;

  // The address can come to name a project the tool filter is hiding: Back,
  // Forward, a link. The address wins. The filter is let go, so the row it
  // asks for is in the table to be unfolded and scrolled to.
  const [addressed, setAddressed] = useState(selected);
  if (selected !== addressed) {
    setAddressed(selected);
    if (selected && !shows(tool, byId(selected))) setTool('all');
  }

  // The address can open the notebook at a cell, or at one project's row.
  // A move the visitor made on the page itself has already been scrolled to.
  const handled = useRef(null);
  const place = rest.join('/');
  useEffect(() => {
    if (!active || !section) return undefined;
    if (handled.current === place) return undefined;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        handled.current = place;
        const row = selected && document.getElementById(`ar-project-${selected}`);
        scrollToNode(row || document.getElementById(domId(section)), false);
      });
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [active, place, section, selected]);

  const go = (id) => {
    handled.current = id;
    open(id);
    const node = document.getElementById(domId(id));
    scrollToNode(node, !reduced);
    // The keyboard goes where the page went, so the next Tab starts there.
    if (node) node.focus({ preventScroll: true });
  };

  const select = (id) => {
    handled.current = id ? `projects/${id}` : 'projects';
    if (id) open('projects', id);
    else open('projects');
  };

  // From the key beside the plate: unfold that project's row and go to it.
  const lookUp = (id) => {
    setTool('all');
    handled.current = `projects/${id}`;
    open('projects', id);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const row = document.getElementById(`ar-project-${id}`);
        if (row) reveal(row, !reduced);
      });
    });
  };

  // The arrows on the plate step through the projects in the order they began.
  // One step past either end lets go, and the coil turns by itself again.
  const turn = (by) => {
    const at = pin ? PROJECTS.findIndex((project) => project.id === pin) : -1;
    let next = at + by;
    if (next < -1) next = PROJECTS.length - 1;
    if (next >= PROJECTS.length) next = -1;
    setPin(next < 0 ? null : PROJECTS[next].id);
  };

  // On a narrow screen the contents row scrolls sideways: keep the cell being
  // read in view.
  useEffect(() => {
    const row = contents.current;
    const button = row && row.querySelector('[aria-current]');
    if (!active || !button) return;
    const left = button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: reduced ? 'auto' : 'smooth' });
  }, [active, current, reduced]);

  // From the opening lines: go to the cell a visitor can break, and run it.
  const runWindow = () => {
    go('window');
    kernel.run('window');
  };
  // The call that line shows is the cell's own, with the settings it has now.
  const jump = `simulate({ window: ${lab.window}, loss: ${lab.loss.toFixed(2)} })`;
  const jumpPending = kernel.busy === 'window' || kernel.waiting.includes('window') || labRunning;

  const onLab = useCallback((next) => setLab(next), []);
  const labSource = useMemo(
    () => SOURCES.window({ ...lab, mode: lab.mode === 'gbn' ? 'go-back-n' : 'selective-repeat' }),
    [lab],
  );
  const queued = kernel.busy !== null || kernel.waiting.length > 0;
  const running = queued || labRunning;

  return (
    <FloorShell className={active ? 'archive' : 'archive archive-away'}>
      <header className="ar-bar">
        <div className="ar-bar-row">
          <p className="ar-file">
            <Icon name="book" size={15} />
            <b>archive</b>
            <span>.ipynb</span>
          </p>
          <p className="ar-kernel" data-busy={running || undefined}>
            <i aria-hidden="true" />
            <span className="ar-kernel-name">Kernel: your browser</span>
            <span role="status">
              {running ? 'busy' : 'idle'}
              {labRunning && <span className="ar-kernel-what"> · the sliding window</span>}
            </span>
          </p>
          {/* aria-disabled, not disabled: a button that goes dead while it has
              the keyboard's focus would drop that focus to the top of the page. */}
          <button
            type="button"
            className="ar-runall"
            onClick={() => {
              if (!queued) kernel.runAll();
            }}
            aria-disabled={queued || undefined}
          >
            <Icon name="all" size={12} />
            Run all
          </button>
          <nav className="ar-bar-nav" aria-label="Elsewhere in the building">
            {['record', 'machine-room'].map((slug) => (
              <button key={slug} type="button" onClick={() => ride(slug)}>
                {floorOf(slug).name}
              </button>
            ))}
          </nav>
        </div>
        <nav className="ar-toc" aria-label="Cells of this notebook">
          <div className="ar-toc-row" ref={contents}>
            {SECTIONS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-current={current === domId(entry.id) ? 'true' : undefined}
                onClick={() => go(entry.id)}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="ar-pad">
        <div className="ar-hero" id={domId('plate')} tabIndex={-1}>
          <dl className="ar-block">
            <div>
              <dt>Kept by</dt>
              <dd>T. Zwinger</dd>
            </div>
            <div data-wide>
              <dt>Subject</dt>
              <dd>What I built before 2026</dd>
            </div>
            <div>
              <dt>Period</dt>
              <dd>
                {formatMonth(TOTALS.first)} to {formatMonth(TOTALS.last)}
              </dd>
            </div>
            <div>
              <dt>As of</dt>
              <dd>{AS_OF}</dd>
            </div>
            <div>
              <dt>Sheet</dt>
              <dd>Floor {floor.key}</dd>
            </div>
          </dl>

          <div className="ar-hero-grid">
            <div className="ar-hero-text">
              <h1>Archive</h1>
              <p className="ar-lede">
                {capital(spell(TOTALS.projects))} projects of my own, {FIRST_YEAR} to {LAST_YEAR}: one piece of work
                that kept changing.
              </p>

              {/* The way on from the opening lines: the input line of the cell
                  a visitor can break. Pressing it goes there and runs it. It is
                  typed out once when the visitor walks in (the stylesheet's
                  doing) and then lies still. */}
              <button type="button" className="ar-jump" onClick={runWindow}>
                <span className="ar-jump-in" aria-hidden="true">
                  In&nbsp;[{jumpPending ? '*' : kernel.counts.window}]:
                </span>
                <span className="ar-jump-code">
                  <span className="ar-jump-note">
                    <span className="ar-visually-hidden">Cell {CELLS.indexOf('window') + 1}, the sliding window: </span>
                    <span aria-hidden="true">{'// '}</span>
                    run it, then break it
                  </span>
                  <span className="ar-jump-call" aria-hidden="true">
                    {tokens(jump).map((token, index) =>
                      token.type === 'plain' ? (
                        token.text
                      ) : (
                        <span key={index} data-token={token.type}>
                          {token.text}
                        </span>
                      ),
                    )}
                  </span>
                </span>
                <span className="ar-jump-run" aria-hidden="true">
                  <Icon name="play" size={11} />
                </span>
              </button>

              {/* What the notebook comes to, for a reader who stops here. */}
              <div className="ar-carried">
                <p className="ar-key-title">
                  <span>What carried over</span>
                  <span>three habits</span>
                </p>
                <ul>
                  {HABITS.map((habit) => (
                    <li key={habit}>
                      <Icon name="check" size={12} />
                      <span>{habit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="ar-key">
                <p className="ar-key-title">
                  <span>Key to Plate 1</span>
                  <span>press a line to open it</span>
                </p>
                <ol>
                  {PROJECTS.map((project) => (
                    <li key={project.id}>
                      <button
                        type="button"
                        onPointerEnter={(event) => {
                          if (event.pointerType === 'mouse') setHover(project.id);
                        }}
                        onPointerLeave={() => setHover(null)}
                        onFocus={() => setKeyed(project.id)}
                        onBlur={() => setKeyed(null)}
                        onClick={() => lookUp(project.id)}
                        aria-label={`${project.number}. ${project.name}, ${project.kind.toLowerCase()}, ${formatMonth(project.start)}. Show it in the table.`}
                      >
                        <b>{project.number}</b>
                        <span>{project.name}</span>
                        <em>{project.kind}</em>
                        <i>{formatMonth(project.start)}</i>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <figure className="ar-plate">
              <p className="ar-plate-head">
                <b>Plate 1</b>
                <span>Eight years, wound one turn a year</span>
              </p>
              {/* The one thing to do on the first screen, on any device. */}
              <div className="ar-tour" role="group" aria-label="Turn the plate to a project">
                <button type="button" data-way="back" onClick={() => turn(-1)} aria-label="The project before">
                  <Icon name="down" size={13} />
                </button>
                <button type="button" data-way="on" onClick={() => turn(1)} aria-label="The next project">
                  <Icon name="down" size={13} />
                </button>
                <p className="ar-tour-now" aria-live="polite" aria-atomic="true">
                  {named ? (
                    <>
                      <b>{named.number}</b>
                      <span>{named.name}</span>
                      <i>
                        {named.kind}, {formatMonth(named.start)}
                      </i>
                    </>
                  ) : (
                    <em>Turn the coil to a project</em>
                  )}
                </p>
                {pin && !hover && (
                  <button type="button" className="ar-tour-open" onClick={() => lookUp(pin)}>
                    Open its entry
                  </button>
                )}
              </div>
              <Plate focus={hover ?? keyed ?? pin} />
              <figcaption>
                <ul className="ar-legend">
                  <li>
                    <i data-mark="bead" aria-hidden="true" />
                    a day
                  </li>
                  <li>
                    <i data-mark="bar" aria-hidden="true" />
                    a day I committed; taller is more
                  </li>
                  <li>
                    <i data-mark="ring" aria-hidden="true" />
                    a repository created
                  </li>
                  <li>
                    <i data-mark="chord" aria-hidden="true" />
                    two projects sharing a tool
                  </li>
                </ul>
                <p>
                  Drawn from the data: {TOTALS.commits} commits on {TOTALS.days} days, {formatDay(TOTALS.first)} to{' '}
                  {formatDay(TOTALS.last)}. The dial underneath counts the same commits by month, one dot for every
                  eight. Only the turning and the light climbing the coil are decoration.
                </p>
              </figcaption>
            </figure>
          </div>
        </div>

        <div className="ar-cells">
          <TextCell stamp="note">
            <h2>How to read this</h2>
            <p>
              Work from my own time before 2026: the five projects the first version of this site showed, and the
              other public repositories I started on GitHub. Forks of other people’s work are left out, and work for
              an employer is on <Reference slug="record" />.
            </p>
            <p>
              A shaded cell is code and the sheet under it is what the code put out, all of it drawn from one file,{' '}
              <code>projects.js</code>. Every code cell has a run button, and one of them is a game.
            </p>
          </TextCell>

          <CodeCell id="load" kernel={kernel} source={SOURCES.load} title="Load the projects and count them">
            {/* Printed the way a notebook prints a summary: one row a line. */}
            <table className="ar-summary">
              <caption className="ar-visually-hidden">What the data file holds</caption>
              <tbody>
                {SUMMARY.map((row) => (
                  <tr key={row.name}>
                    <th scope="row">{row.name}</th>
                    <td>
                      <b>{row.value}</b>
                      <span>{row.remark}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CodeCell>

          <TextCell stamp="2018">
            <h2>A window that slides</h2>
            <p>
              The oldest thing of mine that is still public is a networking assignment from a master’s-level course,
              written in Java in the spring of 2018. It moves a file reliably over UDP, which promises nothing.
            </p>
            <p>
              It was the first program I wrote where the interesting part was what happens when something goes
              missing. The cell below is a small version of the idea, and you can break it yourself.
            </p>
          </TextCell>

          <CodeCell
            id="window"
            kernel={kernel}
            source={labSource}
            title="The sliding-window simulation"
            running={labRunning}
          >
            <WindowLab
              signal={kernel.counts.window}
              active={active}
              onSettings={onLab}
              onRunning={setLabRunning}
              onEntry={() => lookUp('tcp')}
            />
          </CodeCell>

          <TextCell stamp="2019 to 2023">
            <h2>Five bare turns</h2>
            <p>
              Then the coil is bare for five and a half years. For most of them I was working, as a developer, then a
              cloud engineer, then a site reliability engineer, and what I built belonged to the companies I built it
              for: that record is on <Reference slug="record" />.
            </p>
            <p>
              The one public side project from those years is phoneless, from the end of 2023: a React Native game
              about leaving your phone alone.
            </p>
          </TextCell>

          <CodeCell
            id="timeline"
            kernel={kernel}
            source={SOURCES.timeline({ from: RANGES.find((entry) => entry.id === range).from })}
            title="Every day I committed, by project"
          >
            <Raster range={range} onRange={setRange} />
          </CodeCell>

          <TextCell stamp="2024">
            <h2>The pipeline was the project</h2>
            <p>
              In October 2024 I started two repositories on the same day. Jenkins stands up a fully configured Jenkins
              server on EC2 from one script. cloud-agnostic is what that Jenkins deploys: one small Flask site in a
              container, stood up on AWS, Azure and Google Cloud with one DNS name in front of all three.
            </p>
            <p>
              The site itself is tiny. GitHub counts 1,686 bytes of Python in that repository and 44,135 bytes of HCL,
              the language Terraform is written in. I made 192 commits to it, all but one of them in the first five
              weeks.
            </p>
          </TextCell>

          <CodeCell id="pipeline" kernel={kernel} source={SOURCES.pipeline} title="One run of the 2024 pipeline">
            <Pipeline />
          </CodeCell>

          <TextCell stamp="2025">
            <h2>Small things, finished</h2>
            <p>
              Then a run of small complete things: flashcards from the words in my tutoring sessions, a Minecraft
              server from one command, LightsOn (pick a color for my Philips Hue lights and watch a camera snapshot of
              them change), Traxy the habit tracker, my Python notes kept as files I can run, and picasso_pet, one
              weekend of wiring uploads, payments and print-on-demand together.
            </p>
            <p>
              And two tries at a streaming site for independent film, one with a coding cohort in the spring and one
              rebuilt smaller in December. The first version of this website is from the same spring.
            </p>
            <div className="ar-album">
              <Taped
                src={indigoGarden}
                width={1280}
                height={736}
                alt="The Indigo Garden Cinema Club home page in blue and white: surprise films every Thursday at 7pm, with this week’s program of three short films listed twice beneath."
              >
                Indigo Garden Cinema Club, spring 2025. The posters are Big Buck Bunny and Sintel, two open films from
                the Blender Foundation.
              </Taped>
              <Taped
                src={traxy2025}
                width={1200}
                height={375}
                turn="right"
                alt="Traxy in 2025: a greeting, a New Tracker button, and two habit cards, Leetcode and Study, each with a week of daily counts."
              >
                Traxy, 2025. Two habits and a week of counts.
              </Taped>
            </div>
          </TextCell>

          <CodeCell id="stack" kernel={kernel} source={SOURCES.stack} title="Tools by year">
            <StackGrid />
          </CodeCell>

          <TextCell>
            <p>
              Of the fourteen, {using('python')} use Python, {using('gcp')} use Google Cloud, {using('terraform')} use
              Terraform and {using('docker')} use Docker. The table has all of it, row by row.
            </p>
          </TextCell>

          <CodeCell
            id="projects"
            kernel={kernel}
            source={SOURCES.projects({
              stack: TOOLS.find((option) => option.key === tool).code,
              order: ORDERS.find((option) => option.id === order).label,
            })}
            title="The projects, as a table"
          >
            <ProjectTable
              tool={tool}
              order={order}
              onTool={setTool}
              onOrder={setOrder}
              selected={selected}
              onSelect={select}
              onLead={ride}
            />
          </CodeCell>

          <TextCell id="carried" stamp="read back">
            <h2>What carried over</h2>
            <p>
              Reading it back, three habits were already there. {HABITS[0]} {HABITS[1]} And {lower(HABITS[2])}
            </p>
            <p>
              As a list these are fourteen small projects. The lines on the plate say something else: most of them
              carry a tool over from an earlier one, so it is one piece of work that kept changing.
            </p>
            <p>
              A Jenkins job with parameters, gates and a verification stage is a harness for a deploy. In 2026 I
              pointed the same idea at writing the software itself, and the first of those loops was pointed at Traxy,
              the habit tracker from this page.
            </p>
          </TextCell>

          <CodeCell id="next" kernel={kernel} source={SOURCES.next} title="Where this notebook points">
            <ul className="ar-next">
              {NEXT.map((entry) => {
                const floor = floorOf(entry.slug);
                return (
                  <li key={entry.slug}>
                    <button type="button" onClick={() => ride(entry.slug)}>
                      <span className="ar-next-key">{floor.key}</span>
                      <span className="ar-next-name">{floor.name}</span>
                      <span className="ar-next-genre">{floor.genre}</span>
                      <span className="ar-next-why">{entry.why}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </CodeCell>
        </div>
      </main>
    </FloorShell>
  );
}
