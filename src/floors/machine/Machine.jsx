import { useCallback, useEffect, useRef, useState } from 'react';
import FloorShell from '../../shared/FloorShell.jsx';
import { useBuilding } from '../../building/context.js';
import { FLOORS } from '../../building/floors.js';
import { parseRoute, useHash } from '../../shared/route.js';
import { useReducedMotion } from '../../shared/hooks.js';
import { Figure, StackedBar, Status } from '../../shared/charts.jsx';
import Pipeline from './Pipeline.jsx';
import LiftExplorer from './LiftExplorer.jsx';
import RunTimeline from './RunTimeline.jsx';
import RunSteps from './RunSteps.jsx';
import GuardExplorer from './GuardExplorer.jsx';
import ArcadeExhibit from './ArcadeExhibit.jsx';
import Fold from './Fold.jsx';
import Hoist from './Hoist.jsx';
import PageReadings from './PageReadings.jsx';
import Readings from './Readings.jsx';
import Table, { ExitCodes } from './Table.jsx';
import { ArrowIcon, BranchIcon, ExternalIcon, FileIcon, WinchIcon } from './icons.jsx';
import {
  HARNESS_FILES,
  MILESTONES,
  PARTS,
  PRECEDENCE,
  PROMPT_PARTS,
  REPO,
  RUN_TOTALS,
  SECTIONS,
  SENTINELS,
  STAGES,
  WATCHDOG_EXITS,
  blob,
  commitUrl,
  word,
} from './data.js';
import './machine.css';

const anchor = (id) => `mr-${id}`;

function External({ href, children, className }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
      <ExternalIcon />
    </a>
  );
}

const titleOf = (id) => `${anchor(id)}-title`;

// The top stop: where the line under the introduction sends the model, the
// longest ride it can take from the lobby.
const TOP_INDEX = FLOORS.length - 1;
const TOP_STOP = FLOORS[TOP_INDEX];
// How long the little hoist on that line takes to run up and back, in
// milliseconds (see mr-deeper in machine.css).
const TRY_PLAYS = 2400;

// The job list, as the groups it is shown in: sections that follow each other
// under the same heading.
const GROUPS = SECTIONS.reduce((groups, section) => {
  const last = groups[groups.length - 1];
  if (last && last.name === section.group) last.sections.push(section);
  else groups.push({ name: section.group, sections: [section] });
  return groups;
}, []);

// Where this loop went next, by the floor it lives on.
const UPSTAIRS = [
  { slug: 'factory', what: 'The method behind this loop, and the harnesses it turned into.' },
  {
    slug: 'traxii',
    what: 'The loop later that summer: a supervisor in Python, its state in SQLite, and a gate the supervisor runs itself.',
  },
];

// A section opens with its heading and a paragraph or two. The heading can
// take focus, which is where the job list sends the keyboard.
function SectionHead({ id, title, children }) {
  return (
    <header className="mr-head">
      <h2 id={titleOf(id)} tabIndex={-1}>
        {title}
      </h2>
      {children && <div className="mr-prose">{children}</div>}
    </header>
  );
}

// The basement, as the building's control room: a working model of the hoist
// and live readings from the running page first, then how the building works,
// the loop that built what stood here before it, and the thing that loop built.
export default function Machine() {
  const { rest, active, open, ride } = useBuilding();
  const sheetOpen = parseRoute(useHash()).kind === 'sheet';
  const reduced = useReducedMotion();
  const top = useRef(null);
  const jobs = useRef(null);
  // The part of the page the address has already taken the visitor to, or
  // null when it names none.
  const landed = useRef(null);
  const [spy, setSpy] = useState('summary');
  // The arcade needs the graphics card to itself, so the hoist drawing comes
  // down while it is on.
  const [arcadeOn, setArcadeOn] = useState(false);
  // The hoist, for the line under the introduction that presses one of its
  // keys; and whether there is a moving model to send at all.
  const hoist = useRef(null);
  const [plain, setPlain] = useState(false);
  // That line's own small hoist runs once each time the visitor steps into
  // the room, and then rests.
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    if (!active) return undefined;
    setFresh(true);
    const timer = setTimeout(() => setFresh(false), TRY_PLAYS);
    return () => {
      clearTimeout(timer);
      setFresh(false);
    };
  }, [active]);

  const wanted = SECTIONS.some((section) => section.id === rest[0]) ? rest[0] : null;

  // A job in the list is a link: it moves the address and scrolls to the part.
  const go = useCallback(
    (id) => {
      const part = id === SECTIONS[0].id ? null : id;
      // The list does the scrolling itself, so the address it is about to set
      // has nothing left to do.
      landed.current = part;
      open(part ?? undefined);
      const node = document.getElementById(anchor(id));
      if (node) node.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
      // A job is a link in everything but markup, so the keyboard follows the
      // page: Tab carries on from the part that was asked for.
      const heading = document.getElementById(titleOf(id));
      if (heading) heading.focus({ preventScroll: true });
    },
    [open, reduced],
  );

  // Into the model: send it to the top stop, with the keyboard on that stop's
  // key. Where there is no moving model (no WebGL, or the arcade has the
  // graphics card), the explorer further down plans the same rides on paper.
  const tryModel = () => {
    if (hoist.current && hoist.current.call(TOP_INDEX)) return;
    go('lift');
  };

  // What the floor says after the things to try on the model: that this is
  // the small end of it, and where the rest is.
  const upstairs = FLOORS.find((entry) => entry.slug === UPSTAIRS[0].slug);
  const moreToIt = (
    <p className="mr-tries-more">
      <span>
        <b>This is the small end of it.</b> The model replays the timings of one file. How the lift decides its next
        step is further down this page, and the harnesses this floor&rsquo;s loop turned into are upstairs.
      </span>
      <span className="mr-tries-links">
        <button type="button" className="mr-link" onClick={() => go('lift')}>
          How the lift decides
          <ArrowIcon className="mr-down" />
        </button>
        {upstairs && (
          <button type="button" className="mr-link" onClick={() => ride(upstairs.slug)}>
            {upstairs.name}, floor {upstairs.key}
            <ArrowIcon />
          </button>
        )}
      </span>
    </p>
  );

  // Arriving by a link (or by Back) straight at a part of the page: the page
  // is taken there once for each time the address comes to name that part.
  // Stepping out to the cab and back in is not arriving. The address still
  // names the part, but the doors stayed open on the page as it was left, and
  // that is where the visitor has to find it.
  useEffect(() => {
    if (!wanted) {
      landed.current = null;
      return undefined;
    }
    if (!active || landed.current === wanted) return undefined;
    const frame = requestAnimationFrame(() => {
      landed.current = wanted;
      const node = document.getElementById(anchor(wanted));
      if (node) node.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [active, wanted]);

  // The job list follows the scroll position.
  useEffect(() => {
    const host = top.current && top.current.closest('.room-scroll');
    if (!host || typeof IntersectionObserver !== 'function') return undefined;
    const seen = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting);
        const current = SECTIONS.find((section) => seen.get(anchor(section.id)));
        if (current) setSpy(current.id);
      },
      { root: host, rootMargin: '-18% 0px -70% 0px' },
    );
    for (const section of SECTIONS) {
      const node = document.getElementById(anchor(section.id));
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, []);

  // On a narrow screen the job list is a strip; keep the current job in view.
  useEffect(() => {
    const strip = jobs.current;
    if (!strip || strip.scrollWidth <= strip.clientWidth) return;
    const chip = strip.querySelector('[aria-current="true"]');
    if (!chip) return;
    const box = strip.getBoundingClientRect();
    const at = chip.getBoundingClientRect();
    strip.scrollLeft += at.left - box.left - (box.width - at.width) / 2;
  }, [spy]);

  return (
    <FloorShell className="mr" viz="dark">
      <div className="mr-top" ref={top}>
        <div className="mr-top-inner">
          <span className="mr-brand">
            <WinchIcon />
            winch
          </span>
          <span className="mr-crumbs">
            <span>zwinger</span>
            <i>/</i>
            <span>elevator</span>
            <i>/</i>
            <span className="mr-crumb-branch">
              <BranchIcon />
              main
            </span>
          </span>
          <span className="mr-top-run">run B</span>
          <External href={REPO} className="mr-top-link">
            source
          </External>
        </div>
      </div>

      {/* While the room is only seen through the doors, nothing in it shows a scrollbar. */}
      <div className="mr-shell" data-idle={!active || undefined}>
        <nav className="mr-jobs" aria-label="Parts of this page">
          <div className="mr-jobs-list" ref={jobs}>
            {GROUPS.map((group, at) => (
              <div className="mr-jobs-group" key={group.name ?? 'summary'}>
                {group.name && (
                  <p className="mr-jobs-title" id={`mr-jobs-${at}`}>
                    {group.name}
                  </p>
                )}
                <ul aria-labelledby={group.name ? `mr-jobs-${at}` : undefined}>
                  {group.sections.map((section) => (
                    <li key={section.id}>
                      <button
                        type="button"
                        aria-current={spy === section.id ? 'true' : undefined}
                        onClick={() => go(section.id)}
                      >
                        <Status tone={section.id === 'exhibit' ? 'idle' : 'good'}>
                          <span className="mr-job-name">{section.job}</span>
                        </Status>
                        <span className="sr-only">: {section.label}, </span>
                        <span className="mr-job-meta">{section.meta}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mr-jobs-foot">
            Every job here links to its part of the page. The last one stays idle until you power it on.
          </p>
        </nav>

        <main className="mr-main">
          <header className="mr-run" id={anchor('summary')}>
            <h1 id={titleOf('summary')} tabIndex={-1}>
              Machine room
            </h1>
            {/* The run's own line, the way a build viewer puts it under the title. */}
            <dl className="mr-run-meta">
              <div>
                <dt className="sr-only">Status</dt>
                <dd>
                  <Status tone="good">In service</Status>
                </dd>
              </div>
              <div>
                <dt>Floor</dt>
                <dd>{FLOORS[0].code}</dd>
              </div>
              <div>
                <dt>Branch</dt>
                <dd>main</dd>
              </div>
              <div>
                <dt>Runner</dt>
                <dd>your browser</dd>
              </div>
              <div>
                <dt>Backend</dt>
                <dd>none</dd>
              </div>
            </dl>
            <p className="mr-lede">
              The building&rsquo;s control room: a working model of the hoist, and readings taken from this page as
              it runs. They never leave your browser.
            </p>
            <p className="mr-try">
              <button type="button" className="mr-deeper" data-fresh={fresh || undefined} onClick={tryModel}>
                <svg className="mr-deeper-hoist" viewBox="0 0 40 40" width="36" height="36" aria-hidden="true" focusable="false">
                  <path className="mr-deeper-rope" d="M13 9v17M27 9v13" />
                  <g className="mr-deeper-wheel">
                    <circle cx="20" cy="9" r="7" />
                    <path d="M20 2.6v12.8M13.6 9h12.8" />
                    <circle className="mr-deeper-mark" cx="20" cy="2.6" r="1.6" />
                  </g>
                  <rect className="mr-deeper-car" x="7.5" y="24" width="11" height="10" rx="1.4" />
                  <rect className="mr-deeper-weight" x="24.25" y="14" width="5.5" height="10" rx="1.4" />
                </svg>
                <span className="mr-deeper-words">
                  {plain ? 'Plan a ride in the explorer' : `Send the model to the ${TOP_STOP.name.toLowerCase()}`}
                </span>
                {!plain && (
                  <span className="mr-deeper-key" aria-hidden="true">
                    {TOP_STOP.key}
                  </span>
                )}
              </button>
            </p>
            <div className="mr-wall">
              <Hoist
                key={arcadeOn ? 'plan' : 'drawing'}
                ref={hoist}
                onPlain={setPlain}
                off={arcadeOn}
                active={active}
                more={moreToIt}
              />
              <Readings active={active} />
            </div>
          </header>

          <section className="mr-section" id={anchor('page')} aria-labelledby={titleOf('page')}>
            <SectionHead id="page" title="What this page is doing">
              <p>The readings on the wall, in full. Your browser takes them while you stand here, and they stay in it.</p>
            </SectionHead>
            <PageReadings active={active} />
          </section>

          <section className="mr-section" id={anchor('pipeline')} aria-labelledby={`${anchor('pipeline')}-title`}>
            <SectionHead id="pipeline" title="How the elevator works">
              <p>
                The whole site is one building. Nothing scrolls from one subject to the next: a small state
                machine carries you between {word(FLOORS.length)} separate pages, and the cab you ride in is a
                photograph fitted to your screen. Its {word(STAGES.length)} stages, in the order they run. Pick one.
              </p>
            </SectionHead>
            <Pipeline />
          </section>

          <section className="mr-section" id={anchor('lift')} aria-labelledby={`${anchor('lift')}-title`}>
            <SectionHead id="lift" title="The lift never plays a scripted animation">
              <p>
                A request only sets a goal. After each step the lift reads the latest goal and takes the next
                step toward it. Choose where you are and what you ask for, and this shows the phases it will
                pass through. The timings are the ones in the source.
              </p>
            </SectionHead>
            <LiftExplorer />
          </section>

          <section className="mr-section" id={anchor('parts')} aria-labelledby={`${anchor('parts')}-title`}>
            <SectionHead id="parts" title="Moving parts">
              <p>The rest of what is in the cab and around it, and the file each part lives in.</p>
            </SectionHead>
            <div className="mr-panel mr-panel-table">
              <Fold
                title={`All ${PARTS.length} parts`}
                meta={PARTS.map((row) => row.part).join(', ')}
                open={wanted === 'parts'}
              >
                <Table
                  className="mr-parts"
                  columns={[
                    { label: 'Part', head: true, className: 'mr-cell-name' },
                    { label: 'What it does' },
                    { label: 'Where', className: 'mr-cell-path' },
                  ]}
                  rows={PARTS.map((row) => ({
                    key: row.part,
                    cells: [
                      row.part,
                      row.what,
                      row.link ? <External href={blob(row.where)}>{row.where}</External> : <span>{row.where}</span>,
                    ],
                  }))}
                />
              </Fold>
            </div>
          </section>

          <section className="mr-section" id={anchor('loop')} aria-labelledby={`${anchor('loop')}-title`}>
            <SectionHead id="loop" title="The loop that built the arcade">
              <p>
                Before the elevator, this address was a 3D arcade. I did not build it by hand. I wrote a
                prompt, a watchdog and a gate, started the loop on the afternoon of 26 June 2026, and it built
                the arcade one fresh-context iteration at a time. All of it is in this repository.
              </p>
              <p>
                It finished the plan. It also failed twice in ways worth keeping, and both are in the log
                below.
              </p>
            </SectionHead>

            {/* The run's totals as one ruled ledger: a figure, what it counts, and its small print. */}
            <ul className="mr-ledger" aria-label="The run in numbers">
              {RUN_TOTALS.map((total) => (
                <li key={total.label}>
                  <p className="mr-ledger-figure">
                    <b>
                      {total.value}
                      {total.unit && <small> {total.unit}</small>}
                    </b>{' '}
                    {total.label.toLowerCase()}
                  </p>
                  <p className="mr-ledger-note">{total.note}</p>
                </li>
              ))}
            </ul>

            <div className="mr-panel">
              <RunTimeline />
            </div>

            <RunSteps />

            <div className="mr-panel mr-panel-table mr-gap">
              <Fold
                title="Milestones, and the commits that landed each"
                meta={`${MILESTONES.length} milestones`}
              >
                <Table
                  className="mr-miles"
                  columns={[
                    { label: 'Id', className: 'mr-cell-id' },
                    { label: 'Milestone', head: true, className: 'mr-cell-name' },
                    { label: 'Commits', className: 'mr-cell-commits' },
                    { label: 'First commit', end: true, className: 'mr-cell-time' },
                  ]}
                  rows={MILESTONES.map((row) => ({
                    key: row.id,
                    cells: [
                      <Status key="id" tone="good">
                        <code>{row.id}</code>
                      </Status>,
                      <>
                        {row.name}
                        <small>{row.what}</small>
                      </>,
                      row.commits.length === 0 ? (
                        <span className="mr-dim">by hand</span>
                      ) : (
                        row.commits.map((hash) => (
                          <External key={hash} href={commitUrl(hash)}>
                            {hash}
                          </External>
                        ))
                      ),
                      row.at ?? '—',
                    ],
                  }))}
                />
              </Fold>
            </div>
          </section>

          <section className="mr-section" id={anchor('files')} aria-labelledby={`${anchor('files')}-title`}>
            <SectionHead id="files" title="What the loop is made of">
              <p>
                Four files and a state directory. The watchdog is adapted from the loop I was already running
                on Traxy, cut down to a finite job: it works a plan with an end, then stops.
              </p>
            </SectionHead>

            <div className="mr-panel mr-panel-table">
              <Table
                className="mr-files"
                columns={[
                  { label: 'File', head: true, className: 'mr-cell-path' },
                  { label: 'Lines', end: true, className: 'mr-cell-time' },
                  { label: 'Role', className: 'mr-cell-role' },
                  { label: 'What it holds' },
                ]}
                rows={HARNESS_FILES.map((file) => ({
                  key: file.path,
                  cells: [
                    <External key="file" href={blob(file.path)}>
                      <FileIcon className="mr-file-icon" />
                      {file.path}
                    </External>,
                    file.lines,
                    file.role,
                    file.what,
                  ],
                }))}
              />
            </div>

            <div className="mr-pair">
              <div className="mr-panel">
                <Figure
                  className="mr-figure"
                  title="Where the 178 lines of PROMPT.md go"
                  lede="Lines per part. More than half the prompt is the plan and its acceptance lines."
                  table={{
                    columns: ['Part', { label: 'Lines', align: 'end' }],
                    rows: PROMPT_PARTS.map((part) => [part.label, part.value]),
                  }}
                >
                  <StackedBar segments={PROMPT_PARTS} unit=" lines" thick={18} />
                </Figure>
              </div>
              <div className="mr-panel">
                <p className="mr-panel-title">When sources disagree, the higher one wins</p>
                <ol className="mr-ladder">
                  {PRECEDENCE.map((rung, index) => (
                    <li key={rung.name}>
                      <span className="mr-ladder-rank">{index + 1}</span>
                      <code>{rung.name}</code>
                      <span>{rung.detail}</span>
                    </li>
                  ))}
                </ol>
                <p className="mr-fineprint">
                  The agent reads the steering file first and obeys it last. An owner nudge can change what is
                  worked on next. It cannot turn a red gate green.
                </p>
              </div>
            </div>

            <div className="mr-panel mr-panel-table mr-gap">
              <Fold title="The state directory" meta={`${SENTINELS.length} files`}>
                <p className="mr-fold-note">
                  These live in <code>.ralph/</code> on the machine that runs the loop, not in the repository. They
                  are the only way the loop, the agent and I talk to each other.
                </p>
                <Table
                  className="mr-sentinels"
                  columns={[
                    { label: 'File', head: true, className: 'mr-cell-path' },
                    { label: 'Written by', className: 'mr-cell-role' },
                    { label: 'Effect' },
                  ]}
                  rows={SENTINELS.map((row) => ({
                    key: row.file,
                    cells: [<span key="file">{row.file}</span>, row.by, row.effect],
                  }))}
                />
              </Fold>
            </div>

            <h3 className="mr-sub">How the watchdog itself ends</h3>
            <div className="mr-panel mr-panel-table">
              <ExitCodes rows={WATCHDOG_EXITS} label="How the watchdog itself ends" />
            </div>
          </section>

          <section className="mr-section" id={anchor('guard')} aria-labelledby={`${anchor('guard')}-title`}>
            <SectionHead id="guard" title="The gate is one exit code">
              <p>
                A loop only repeats; what the gate lets through is the difference. The agent is told to run
                the build guard before it calls any step done. It runs the production build and the linter and
                answers with a number. Break it and see what the loop is told.
              </p>
            </SectionHead>
            <GuardExplorer />
          </section>

          <section className="mr-section" id={anchor('exhibit')} aria-labelledby={`${anchor('exhibit')}-title`}>
            <SectionHead id="exhibit" title="What was here before">
              <p>
                The arcade the loop built is still in the building, kept as an exhibit. It is a 3D room you
                walk around in, with four original games in it. It is nothing like the rest of this site,
                which is the point of keeping it.
              </p>
            </SectionHead>
            <ArcadeExhibit available={active && !sheetOpen} onPower={setArcadeOn} />
          </section>

          <section className="mr-section" aria-labelledby="mr-up-title">
            <header className="mr-head">
              <h2 id="mr-up-title">Up the building</h2>
              <div className="mr-prose">
                <p>This loop was four files and a state directory. The same idea, grown up, is upstairs.</p>
              </div>
            </header>
            <ul className="mr-up">
              {UPSTAIRS.map((stop) => {
                const floor = FLOORS.find((entry) => entry.slug === stop.slug);
                if (!floor) return null;
                return (
                  <li key={stop.slug}>
                    <button type="button" onClick={() => ride(stop.slug)}>
                      <span className="mr-up-key" aria-hidden="true">
                        {floor.key}
                      </span>
                      <span className="mr-up-name">
                        {floor.name}
                        <span className="sr-only">, floor {floor.key}.</span>
                      </span>
                      <span className="mr-up-what">{stop.what}</span>
                      <ArrowIcon />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </main>
      </div>
    </FloorShell>
  );
}
