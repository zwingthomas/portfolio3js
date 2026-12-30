import { useEffect, useMemo, useRef, useState } from 'react';
import FloorShell from '../../shared/FloorShell.jsx';
import { BarList, Figure, StatRow, StatTile } from '../../shared/charts.jsx';
import Stage from '../../shared/stage/Stage.jsx';
import { useBuilding } from '../../building/context.js';
import { useReducedMotion } from '../../shared/hooks.js';
import { PROFILE } from '../../content/profile.js';
import {
  CATALOG,
  CHIPS,
  CLOUDS,
  COMMITS,
  COMMIT_TOTAL,
  ESSAY,
  FIGURES,
  LINE,
  LINE_DOTS,
  METHOD_FLOOR,
  PATHS,
  WHEELS,
  WHERE,
  searchCatalog,
} from './catalog.js';
import { turning } from './dots.js';
import Thumb from './Thumb.jsx';
import './lobby.css';

const COUNT = new Intl.NumberFormat('en-US');

// Real screenshots and icons, once the site's gallery has them. The manifest
// is looked for rather than imported, so the floor builds before it exists.
const GALLERY = Object.values(import.meta.glob('../../content/gallery.js', { eager: true }))[0]?.GALLERY ?? {};

// The hero's figure: one dot for every commit. Loaded after the page is up.
const scene = () => import('./scene.js');
const WHEELS_LABEL = `Three turning domes of dots on one belt. Every dot is one commit: ${COMMITS.map(
  (row) => `${row.label} ${COUNT.format(row.value)}`,
).join(', ')}. Small loops inside the first dome stand for the harnesses it makes. Two drifting clouds, ${CLOUDS.join(
  ' and ',
)}, stand for software factories built for other companies, and are drawn without a count.`;

// How long a touch keeps the clouds' names up, as scene.js keeps a touched
// cloud's.
const NAMED_FOR = 6000;

// The frame the hero's figure is drawn in. While the figure is there,
// scene.js names a cloud for as long as that cloud is pointed at. Where the
// figure cannot be drawn there is no cloud to point at, so pointing at the
// picture, or touching it, names the two, and nothing names them at rest.
// The stage lets the pointer through to the page (stage.css), so it can be
// neither hovered nor touched: this frame is what listens. lobby.css shows
// the names on its mark, and only while the figure is not there.
function WheelsFrame({ children }) {
  const { active } = useBuilding();
  const frame = useRef(null);
  const hold = useRef(0);
  const [named, setNamed] = useState(false);

  // Seen from the cab, nothing is pointed at, and the one timer here (a touch
  // keeping the names up) does not outlast the visit to the room.
  if (named && !active) setNamed(false);
  useEffect(() => () => window.clearTimeout(hold.current), [active]);

  // A touch anywhere else puts the names away.
  useEffect(() => {
    if (!named) return undefined;
    const away = (event) => {
      if (event.pointerType === 'touch' && frame.current && !frame.current.contains(event.target)) setNamed(false);
    };
    window.addEventListener('pointerdown', away, { passive: true });
    return () => window.removeEventListener('pointerdown', away);
  }, [named]);

  const onEnter = (event) => {
    if (event.pointerType !== 'touch') setNamed(true);
  };
  // A lifted finger also "leaves", and that must not put the names away.
  const onLeave = (event) => {
    if (event.pointerType !== 'touch') setNamed(false);
  };
  // A finger cannot hover. A touch names the two for a while.
  const onDown = (event) => {
    if (event.pointerType !== 'touch') return;
    window.clearTimeout(hold.current);
    setNamed(true);
    hold.current = window.setTimeout(() => setNamed(false), NAMED_FOR);
  };

  return (
    <div
      className="lobby-wheels-view"
      ref={frame}
      data-named={named || undefined}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onPointerDown={onDown}
    >
      {children}
    </div>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path d="M3 8h9.5M8.5 3.8 12.7 8l-4.2 4.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Outward() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
      <path d="M5.5 3.5h7v7M12.2 3.8 4 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// The four kinds of mark in the hero's figure, small, for its legend.
function Mark({ kind }) {
  return (
    <svg className="lobby-mark" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
      {kind === 'dot' && <circle cx="10" cy="10" r="2.6" fill="var(--accent-ink)" />}
      {kind === 'loop' && (
        <>
          <circle cx="10" cy="10" r="6" fill="none" stroke="var(--accent)" strokeOpacity="0.55" strokeWidth="1.2" />
          <path d="M10 4a6 6 0 0 1 6 6" fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {kind === 'cloud' && (
        <>
          <ellipse cx="10" cy="10" rx="9" ry="7" fill="var(--accent)" fillOpacity="0.14" />
          <ellipse cx="9.4" cy="10.4" rx="5.6" ry="4" fill="var(--accent)" fillOpacity="0.22" />
          <path d="M5.2 11.4c1.6-2.6 3.4-.4 5-2.2s2.8-.6 4.2-1.6" fill="none" stroke="var(--accent-ink)" strokeOpacity="0.75" strokeWidth="1.1" strokeLinecap="round" />
        </>
      )}
      {kind === 'belt' && (
        <>
          <path d="M2 10h16" fill="none" stroke="var(--accent)" strokeOpacity="0.6" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="10" cy="10" r="2.1" fill="var(--accent-ink)" />
        </>
      )}
    </svg>
  );
}

// Which of the table's dots the switch changes, and in what order.
const TURNING = turning(LINE_DOTS);
const SWITCH = 26; // the small switch's width in the drawing
const PITCH = 10; // from one dot to the next

// The way down the page from the headline: the introduction's table and the
// switch on it, drawn small, with one dot for each of its rows. The drawing
// turns the switch once when the visitor walks in, and again whenever it is
// pointed at or takes the focus; then it rests, showing the table as it
// stands. With motion turned off, and while the page is only seen through
// the cab's doors, it only rests. Pressing it goes to the table.
function Deeper({ active, onGo }) {
  // Counting up draws the picture afresh, which plays it from the start.
  const [turn, setTurn] = useState(0);
  const [wasActive, setWasActive] = useState(false);
  if (wasActive !== active) {
    setWasActive(active);
    if (active) setTurn(turn + 1);
  }
  const again = () => setTurn((count) => count + 1);
  // A finger does not point before it presses: only a pointer that can hover plays it.
  const pointed = (event) => {
    if (event.pointerType !== 'touch') again();
  };
  return (
    <button type="button" className="lobby-deeper" onClick={onGo} onPointerEnter={pointed} onFocus={again}>
      <svg
        key={turn}
        className="lobby-deeper-art"
        data-still={active ? undefined : ''}
        viewBox={`0 0 ${SWITCH + 6 + LINE_DOTS.length * PITCH} 16`}
        width={SWITCH + 6 + LINE_DOTS.length * PITCH}
        height="16"
        aria-hidden="true"
        focusable="false"
      >
        <rect className="lobby-deeper-track" x="0.5" y="2.5" width={SWITCH - 1} height="11" rx="5.5" />
        <circle className="lobby-deeper-thumb" cx="6.5" cy="8" r="3.5" />
        {LINE_DOTS.map((dot, index) => (
          <g key={dot.what} transform={`translate(${SWITCH + 6 + PITCH / 2 + index * PITCH} 8)`}>
            <circle className="lobby-deeper-ring" r="3" />
            {dot.now !== 'none' && (
              <circle
                className="lobby-deeper-dot"
                r="3"
                data-from={TURNING[index] === null ? undefined : dot.then}
                style={TURNING[index] === null ? undefined : { '--order': TURNING[index] }}
              />
            )}
          </g>
        ))}
      </svg>
      <span className="lobby-deeper-words">See what a harness changes</span>
      <svg className="lobby-deeper-way" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
        <path d="M8 3v9.5M3.8 8.5 8 12.7l4.2-4.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

// A floor's key, as the elevator engraves it. Read aloud as "Floor 3".
function Key({ floor }) {
  return (
    <span className="lobby-key">
      <span className="sr-only">Floor </span>
      {floor}
    </span>
  );
}

// The floor in binary, drawn as the four lamps over the cab's doors show it.
function Lamps({ code }) {
  return (
    <span className="lobby-lamps" aria-hidden="true">
      {code.split('').map((bit, index) => (
        <i key={index} data-lit={bit === '1' || undefined} />
      ))}
    </span>
  );
}

// The catalog entry for one floor. The whole card is the way in: its Ride
// button's hit area is stretched over it.
function Entry({ item, onOpen }) {
  // A real screenshot of the floor's project where the gallery holds one for
  // it, and the drawn stand-in where it does not. The project's own icon
  // stands beside its name.
  const art = GALLERY[item.slug];
  const shot = item.picture ? art?.shots?.[item.picture.shot] : null;
  return (
    <li className="lobby-item">
      <article className="lobby-card lobby-entry">
        {shot ? (
          <img
            className="lobby-thumb lobby-shot"
            src={shot.src}
            alt={`${item.name}. ${shot.caption}`}
            width={shot.width}
            height={shot.height}
            style={{ objectPosition: item.picture.at }}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <Thumb slug={item.slug} floor={item.key} />
        )}
        <div className="lobby-entry-body">
          <p className="lobby-entry-meta">
            <Key floor={item.key} />
            <Lamps code={item.code} />
            <span className="lobby-genre">{item.genre}</span>
          </p>
          <h3>
            {art?.icon && <img className="lobby-icon" src={art.icon.src} alt="" width="22" height="22" loading="lazy" decoding="async" />}
            {item.name}
          </h3>
          <p className="lobby-entry-blurb">{item.blurb}</p>
          <p className="lobby-entry-fact">{item.fact}</p>
          <div className="lobby-entry-foot">
            <p className="lobby-entry-inside">
              <span>Inside</span> {item.inside.join(' · ')}
            </p>
            <button
              type="button"
              className="lobby-btn lobby-btn-ride"
              onClick={() => onOpen(item)}
              aria-label={`Ride to ${item.name}`}
            >
              Ride
              <Arrow />
            </button>
          </div>
        </div>
      </article>
    </li>
  );
}

// One cell of the introduction's table: had it, did not, or had this much.
function Had({ value, now = false }) {
  if (value === false) {
    return (
      <>
        <svg className="lobby-line-mark" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
          <path d="M4 8h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span className="sr-only">No</span>
      </>
    );
  }
  const tick = (
    <svg className="lobby-line-mark" data-yes viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path d="m3.2 8.4 3.1 3.1 6.5-7" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (value === true) {
    return (
      <>
        {tick}
        <span className="sr-only">Yes</span>
      </>
    );
  }
  return (
    <>
      {now && tick}
      <span>{value}</span>
    </>
  );
}

// Words the empty state offers to search for instead.
const TRY = ['harness', 'game', 'docs'];

export default function Lobby() {
  const { active, ride } = useBuilding();
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState('all');
  // The introduction's table shows the side project with its harness, or as
  // it was before one.
  const [era, setEra] = useState('now');
  const search = useRef(null);
  const catalog = useRef(null);
  const essay = useRef(null);
  const paths = useRef(null);

  const results = useMemo(() => searchCatalog(CATALOG, query, chip), [query, chip]);
  const counts = useMemo(
    () => Object.fromEntries(CHIPS.map((entry) => [entry.id, searchCatalog(CATALOG, query, entry.id).length])),
    [query],
  );
  const filtered = query.trim() !== '' || chip !== 'all';
  // The figure is told when the visitor is standing in the room. Under reduced
  // motion it is one still frame, and that frame is drawn again on the way in.
  const wheels = useMemo(() => ({ ...WHEELS, inside: active }), [active]);

  const scrollTo = (target) => {
    if (target.current) target.current.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  // "/" jumps to the search field, the way catalog sites do.
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event) => {
      if (event.key !== '/' || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('.overlay')) return;
      const target = event.target;
      if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      if (search.current) search.current.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  // Typing in the top bar filters the catalog, so bring the catalog into view
  // if it is not on screen. The bar is sticky, so the field stays put.
  const showCatalog = () => {
    const node = catalog.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    if (box.top > window.innerHeight * 0.55 || box.bottom < 160) scrollTo(catalog);
  };

  const onQuery = (event) => {
    setQuery(event.target.value);
    if (event.target.value.trim()) showCatalog();
  };

  const onSearchKey = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      scrollTo(catalog);
    } else if (event.key === 'Escape' && query) {
      event.preventDefault();
      event.stopPropagation();
      setQuery('');
    }
  };

  const clear = () => {
    setQuery('');
    setChip('all');
  };

  // From the empty state: one of the words it suggests, across every filter.
  const searchFor = (term) => {
    setQuery(term);
    setChip('all');
  };

  // From the cue under the headline: down to the introduction's table, with
  // the keyboard on the half of its switch that is not pressed, so that Enter
  // turns it. The page is moved by scrollTo alone; taking the focus moves
  // nothing.
  const seeTheTable = () => {
    scrollTo(essay);
    const turnTo = essay.current ? essay.current.querySelector('.lobby-line-switch [aria-pressed="false"]') : null;
    if (turnTo) turnTo.focus({ preventScroll: true });
  };

  const openItem = (item) => ride(item.slug);

  const surprise = () => {
    const pool = results.length ? results : CATALOG;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) ride(pick.slug);
  };

  return (
    <FloorShell className="lobby">
      <header className="lobby-bar">
        <div className="lobby-wrap lobby-bar-inner">
          <p className="lobby-brand">
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
              <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="var(--accent)" />
              <path d="M7.2 7.2h9.6v9.6H7.2Z M12 7.2v9.6" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
            <span className="lobby-brand-name">zwinger</span>
          </p>
          <nav className="lobby-nav" aria-label="On this floor">
            <button type="button" onClick={() => scrollTo(essay)}>
              Essay
            </button>
            <button type="button" onClick={() => scrollTo(paths)}>
              Paths
            </button>
            <button type="button" onClick={() => scrollTo(catalog)}>
              Catalog
            </button>
          </nav>
          <div className="lobby-search" role="search">
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" focusable="false">
              <circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
              <path d="m10.6 10.6 3.2 3.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            <input
              ref={search}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck="false"
              value={query}
              onChange={onQuery}
              onKeyDown={onSearchKey}
              placeholder="Search the building"
              aria-label="Search the building"
            />
            {query ? (
              <button type="button" className="lobby-search-clear" onClick={() => setQuery('')} aria-label="Clear the search">
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
                  <path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </button>
            ) : (
              <kbd aria-hidden="true">/</kbd>
            )}
          </div>
          <div className="lobby-actions">
            <button type="button" className="lobby-btn lobby-btn-line" onClick={() => ride('contact')}>
              Contact
            </button>
          </div>
        </div>
      </header>

      <main className="lobby-main">
        <section className="lobby-wrap lobby-hero">
          <div className="lobby-hero-text">
            <h1>I build software factories.</h1>
            <p className="lobby-lede">
              Agent harnesses, SDLC orchestrators and software factories: a seed package goes in and working software
              comes out.
            </p>
            {/* What the figure beside the words counts, said once in a line: the headline's evidence. */}
            <p className="lobby-proof">
              <Mark kind="dot" />
              <span>
                <strong>{COUNT.format(COMMIT_TOTAL)} commits</strong> in three harness-built repositories, and software
                factories <strong>in production at other companies</strong>.
              </span>
            </p>
            <div className="lobby-hero-actions">
              <button type="button" className="lobby-btn lobby-btn-solid lobby-btn-large" onClick={() => ride('factory')}>
                Ride to the factory floor
                <Arrow />
              </button>
              <button type="button" className="lobby-btn lobby-btn-line lobby-btn-large" onClick={() => ride('contact')}>
                Get in touch
              </button>
              <Deeper active={active} onGo={seeTheTable} />
            </div>
            <p className="lobby-who">
              <span>
                <strong>{PROFILE.name}</strong> · {PROFILE.location} · {PROFILE.timezone}
              </span>
              <span className="lobby-who-links">
                <a href={PROFILE.linkedin} target="_blank" rel="noreferrer">
                  LinkedIn
                  <Outward />
                </a>
                <a href={PROFILE.github} target="_blank" rel="noreferrer">
                  GitHub
                  <Outward />
                </a>
              </span>
            </p>
          </div>
          <figure className="lobby-wheels">
            <WheelsFrame>
              <Stage className="lobby-stage" load={scene} params={wheels} label={WHEELS_LABEL}>
                {COMMITS.map((row, index) => (
                  <span key={row.label} className="lobby-stage-tag" data-wheel={index}>
                    {GALLERY[row.art]?.icon && <img className="lobby-icon" src={GALLERY[row.art].icon.src} alt="" width="16" height="16" />}
                    <strong>{row.label}</strong>
                    <span>{COUNT.format(row.value)}</span>
                  </span>
                ))}
                {CLOUDS.map((name, index) => (
                  <span key={name} className="lobby-stage-tag" data-wheel={COMMITS.length + index} data-cloud>
                    <strong>{name}</strong>
                  </span>
                ))}
              </Stage>
            </WheelsFrame>
            <figcaption className="lobby-stage-caption">
              <ul className="lobby-legend">
                <li>
                  <Mark kind="dot" />
                  <span>
                    <strong>A dot</strong> is one commit: {COUNT.format(COMMIT_TOTAL)} in three repositories.
                  </span>
                </li>
                <li>
                  <Mark kind="loop" />
                  <span>
                    <strong>A loop</strong> is a harness that {COMMITS[0].label} makes.
                  </span>
                </li>
                <li>
                  <Mark kind="cloud" />
                  <span>
                    <strong>A cloud</strong> is software factories running in production at other companies, drawn
                    without a count. Hover over one, or tap it, to see whose.
                  </span>
                </li>
                <li>
                  <Mark kind="belt" />
                  <span>
                    <strong>The belt</strong> is the one method behind all five.
                  </span>
                </li>
              </ul>
            </figcaption>
          </figure>
        </section>

        <section className="lobby-wrap lobby-glance" aria-label="At a glance">
          <div className="lobby-card lobby-feature">
            <Figure
              level={2}
              title="Commits landed in harness-built repositories"
              lede="Three codebases where a harness, not a person, runs the loop."
              note="Whole-repository commits since each start date, as of December 2026. Traxy's count is from its own loop ledger."
              table={{
                columns: ['Repository', 'Since', { label: 'Commits', align: 'end' }],
                rows: COMMITS.map((row) => [row.label, row.since, COUNT.format(row.value)]),
              }}
            >
              <BarList data={COMMITS} thick={16} label="Commits landed in harness-built repositories" />
            </Figure>
          </div>
          <StatRow className="lobby-card lobby-figures">
            {FIGURES.map((figure) => (
              <StatTile key={figure.label} label={figure.label} value={figure.value} unit={figure.unit} note={figure.note}>
                <button
                  type="button"
                  className="lobby-figure-go"
                  onClick={() => ride(figure.slug)}
                  aria-label={`Ride to floor ${figure.key}, ${figure.name}`}
                >
                  <span className="lobby-key">{figure.key}</span>
                  <Arrow />
                </button>
              </StatTile>
            ))}
          </StatRow>
        </section>

        <section className="lobby-wrap lobby-read" ref={essay} aria-labelledby="lobby-essay-title">
          <article className="lobby-card lobby-essay">
            <h2 id="lobby-essay-title">{ESSAY.title}</h2>
            <p className="lobby-byline">
              <span className="lobby-avatar" aria-hidden="true">
                TZ
              </span>
              <span className="lobby-byline-text">
                <strong>{PROFILE.name}</strong>
                <span>{PROFILE.location}</span>
              </span>
              <span className="lobby-pinned">
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
                  <path d="M9.6 1.8 14.2 6.4 11.4 7.2 8.9 9.7 8.6 12.6 3.4 7.4 6.3 7.1 8.8 4.6Z M5.9 10.1 2 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
                Pinned
              </span>
            </p>

            <div className="lobby-line" role="table" aria-label="What it takes to ship: what a startup had, and what a side project has">
              <div className="lobby-line-row lobby-line-top" role="row">
                <span role="columnheader">What it takes</span>
                <span role="columnheader">A startup had</span>
                <span role="columnheader">
                  A side project
                  <span className="lobby-line-switch" role="group" aria-label="A side project">
                    <button type="button" aria-pressed={era === 'then'} onClick={() => setEra('then')}>
                      Then
                    </button>
                    <button type="button" aria-pressed={era === 'now'} onClick={() => setEra('now')}>
                      With a harness
                    </button>
                  </span>
                </span>
              </div>
              {LINE.map((row) => (
                <div key={row.what} className="lobby-line-row" role="row">
                  <span role="rowheader">{row.what}</span>
                  <span role="cell">
                    <Had value={row.startup} />
                  </span>
                  <span role="cell" key={era} data-era={era}>
                    <Had value={row[era]} now={era === 'now'} />
                    {era === 'now' && row.where && <span className="lobby-line-where">{row.where}</span>}
                    {era === 'now' && row.still && <span className="lobby-line-where">{row.still}</span>}
                  </span>
                </div>
              ))}
            </div>

            <p className="lobby-line-close">
              <strong>A harness supplies the process to one person.</strong> So what is on these floors is not a side
              project or a company or a factory. It is a side project and a company and a factory, built one way.
            </p>

            <details className="lobby-full">
              <summary>
                Read it as an essay
                <span>{ESSAY.minutes} minutes</span>
              </summary>
              <div className="lobby-prose">
                {ESSAY.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 32)}>{paragraph}</p>
                ))}
              </div>
            </details>
          </article>

          <aside className="lobby-card lobby-where" aria-labelledby="lobby-where-title">
            <h3 id="lobby-where-title">Where each thing lives</h3>
            <p className="lobby-where-note">What the essay names, and the floor each one is on.</p>
            <ul>
              {WHERE.map((row) => (
                <li key={row.slug}>
                  <button type="button" onClick={() => ride(row.slug)} aria-label={`${row.name}, ${row.kind}. Ride to floor ${row.key}`}>
                    <span className="lobby-key">{row.key}</span>
                    <span className="lobby-where-text">
                      <strong>{row.name}</strong>
                      <span>{row.kind}</span>
                    </span>
                    <Arrow />
                  </button>
                </li>
              ))}
            </ul>
            <p className="lobby-where-foot">
              They were built the same way, which is the point. The method itself is on floor {METHOD_FLOOR}.
            </p>
          </aside>
        </section>

        <section className="lobby-wrap lobby-paths" ref={paths} aria-labelledby="lobby-paths-title">
          <div className="lobby-section-head">
            <div>
              <h2 id="lobby-paths-title">Pick a path</h2>
              <p className="lobby-section-sub">Each kind of visitor who comes through here has a shorter way in.</p>
            </div>
          </div>
          <ul className="lobby-card lobby-directory">
            {PATHS.map((path) => (
              <li key={path.id} className="lobby-path" data-many={path.actions.length > 1 || undefined}>
                <span className="lobby-path-key">{path.key && <Key floor={path.key} />}</span>
                <h3>{path.who}</h3>
                <p className="lobby-path-text">{path.text}</p>
                <div className="lobby-path-actions">
                  {path.actions.map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      className={path.actions.length > 1 ? 'lobby-btn lobby-btn-line' : 'lobby-link lobby-path-go'}
                      onClick={() => ride(...action.go)}
                    >
                      {action.label}
                      <Arrow />
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="lobby-wrap lobby-catalog" ref={catalog} aria-labelledby="lobby-catalog-title">
          <div className="lobby-section-head">
            <div>
              <h2 id="lobby-catalog-title">Catalog</h2>
              <p className="lobby-section-sub">
                Behind each set of doors is a different kind of data site about one part of the work.
              </p>
            </div>
            <button type="button" className="lobby-btn lobby-btn-line" onClick={surprise}>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
                <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="5.6" cy="5.6" r="1" fill="currentColor" />
                <circle cx="8" cy="8" r="1" fill="currentColor" />
                <circle cx="10.4" cy="10.4" r="1" fill="currentColor" />
              </svg>
              Surprise me
            </button>
          </div>

          <div className="lobby-filters">
            <div className="lobby-chips" role="group" aria-label="Filter the catalog">
              {CHIPS.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="lobby-chip"
                  aria-pressed={chip === entry.id}
                  // A filter that would show nothing cannot be chosen.
                  disabled={counts[entry.id] === 0 && chip !== entry.id}
                  onClick={() => setChip(entry.id)}
                >
                  {entry.label}
                  <span className="lobby-chip-count">{counts[entry.id]}</span>
                </button>
              ))}
            </div>
            <p className="lobby-count" role="status">
              {results.length === CATALOG.length && !filtered
                ? `${CATALOG.length} entries`
                : `Showing ${results.length} of ${CATALOG.length}`}
              {query.trim() && (
                <>
                  {' '}
                  for <q>{query.trim()}</q>
                </>
              )}
              {filtered && (
                <button type="button" className="lobby-link" onClick={clear}>
                  Clear
                </button>
              )}
            </p>
          </div>

          {results.length > 0 ? (
            <ul className="lobby-grid" data-lead={!filtered || undefined}>
              {results.map((item) => (
                <Entry key={item.slug} item={item} onOpen={openItem} />
              ))}
            </ul>
          ) : (
            <div className="lobby-card lobby-empty">
              <p className="lobby-empty-title">Nothing in the building matches that.</p>
              <p>
                The search reads each floor’s name, its genre and what is inside. Try{' '}
                {TRY.map((term, index) => (
                  <span key={term}>
                    {index === TRY.length - 1 ? ' or ' : index > 0 ? ', ' : ''}
                    <button type="button" className="lobby-link" onClick={() => searchFor(term)}>
                      {term}
                    </button>
                  </span>
                ))}
                .
              </p>
              <div className="lobby-empty-actions">
                <button type="button" className="lobby-btn lobby-btn-line" onClick={clear}>
                  Show everything
                </button>
                <button type="button" className="lobby-btn lobby-btn-quiet" onClick={() => ride('contact')}>
                  Ask me instead
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </FloorShell>
  );
}
