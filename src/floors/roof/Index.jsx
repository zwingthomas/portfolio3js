import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useBuilding } from '../../building/context.js';
import { floorHref } from '../../building/floors.js';
import { formatDate } from '../../content/journal/read.js';
import { Chart, Sky } from './Sky.jsx';
import { fixedId, noteId } from './sky.js';
import { Arrow, Outward, Point, Rays, ReadingTime } from './parts.jsx';
import { hostOf, plural } from './words.js';

const shelfDomId = (id) => `roof-shelf-${id}`;

// How long the falling star at the foot of the sky takes to come down, in
// milliseconds (see rf-fall in roof.css).
const FALLS = 1900;

// The way down from the sky: a falling star that lands as a note, beside the
// name of what is under the sky. It is a real link to the log (to the shelf,
// while there are no notes), so it works in a new tab too; within the journal
// Roof.jsx takes the visitor there and puts the keyboard on that part.
function Deeper({ here, posts, fresh, ref }) {
  // The id React hands out carries marks that a url() reference need not
  // accept in every browser: the letters and digits of it are enough.
  const tail = `rf-tail-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const to = posts.length ? 'log' : 'shelf';
  return (
    <a className="rf-deeper" href={here} data-go={to} data-fresh={fresh || undefined} ref={ref}>
      <svg className="rf-deeper-sky" viewBox="0 0 52 36" width="52" height="36" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={tail} gradientUnits="userSpaceOnUse" x1="5" y1="3" x2="36" y2="24">
            <stop offset="0" stopColor="currentColor" stopOpacity="0" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <path className="rf-deeper-tail" d="M5 3 36 24" fill="none" stroke={`url(#${tail})`} strokeWidth="1.5" strokeLinecap="round" />
        <g className="rf-deeper-note">
          <circle cx="38" cy="25.4" r="8" opacity="0.2" />
          <circle cx="38" cy="25.4" r="3.2" />
        </g>
      </svg>
      <span className="rf-deeper-words">
        <b>{posts.length ? 'Down to the log' : 'Down to the shelf'}</b>
        <span>
          {posts.length === 0 ? 'What the journal steers by' : posts.length === 1 ? 'One note so far' : `${plural(posts.length, 'note')}, newest first`}
        </span>
      </span>
    </a>
  );
}

// What the panel under the sky says about a note.
function NoteInView({ post }) {
  const to = floorHref('roof', post.slug);
  return (
    <>
      <h2 className="rf-view-title">
        <a href={to}>{post.title}</a>
      </h2>
      <ul className="rf-view-meta">
        <li>
          <Point size={11} />
          <time dateTime={post.date}>{formatDate(post.date)}</time>
        </li>
        <li>
          <ReadingTime minutes={post.minutes} long />
        </li>
      </ul>
      {post.summary && <p className="rf-view-text">{post.summary}</p>}
      <a className="rf-btn" href={to}>
        Read this note
        <Arrow />
      </a>
    </>
  );
}

// And about a work on the shelf. The way out goes to wherever it is published.
function WorkInView({ entry, count }) {
  return (
    <>
      <h2 className="rf-view-title">
        <cite>{entry.title}</cite>
      </h2>
      <ul className="rf-view-meta">
        <li>
          <Rays size={11} />
          {entry.author}
        </li>
        <li>{entry.year}</li>
        <li>Not written here</li>
      </ul>
      <p className="rf-view-text">{entry.about}</p>
      {entry.url ? (
        <a className="rf-btn rf-btn-cool" href={entry.url} target="_blank" rel="noreferrer">
          Open it on {hostOf(entry.url)}
          <Outward />
        </a>
      ) : (
        <p className="rf-view-none">No public page is linked for this one.</p>
      )}
      <p className="rf-view-foot">{count ? `${plural(count, 'note')} ${count === 1 ? 'steers' : 'steer'} by it.` : 'No note steers by it yet.'}</p>
    </>
  );
}

function NothingInView({ steering }) {
  return (
    <>
      <h2 className="rf-view-title">Nothing logged yet</h2>
      <p className="rf-view-text">
        The first note has not been written. {steering.length > 0 && 'The named stars are already up: they are what the journal will steer by.'}
      </p>
      {steering.length > 0 && (
        <a className="rf-btn rf-btn-cool" href={floorHref('roof')} data-go="shelf">
          See what it steers by
          <Arrow way="down" />
        </a>
      )}
    </>
  );
}

function Entry({ post, canFilter, onTag, onFocus, here }) {
  const to = floorHref('roof', post.slug);
  const watch = { onPointerEnter: () => onFocus(noteId(post.slug)), onPointerLeave: () => onFocus(null) };
  return (
    <li className="rf-entry" id={`roof-entry-${post.slug}`} {...watch}>
      <p className="rf-entry-date">
        <time dateTime={post.date}>
          <span>{formatDate(post.date, 'short') || 'Undated'}</span>
          {post.year && <span className="rf-entry-year">{post.year}</span>}
        </time>
      </p>
      <div className="rf-entry-main">
        <h3>
          <a href={to} onFocus={() => onFocus(noteId(post.slug))} onBlur={() => onFocus(null)}>
            {post.title}
          </a>
        </h3>
        {post.summary && <p>{post.summary}</p>}
      </div>
      <div className="rf-entry-side">
        {post.tags.length > 0 && (
          <ul className="rf-entry-tags" aria-label="Tags">
            {post.tags.map((tag) => (
              <li key={tag}>
                {canFilter ? (
                  <button type="button" onClick={() => onTag(tag)} aria-label={`Show only notes tagged ${tag}`}>
                    {tag}
                  </button>
                ) : (
                  <span>{tag}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {post.stars.length > 0 && (
          <ul className="rf-entry-stars" aria-label="Steers by">
            {post.stars.map((star) => (
              <li key={star.id}>
                <a href={here} data-go={`work:${star.id}`}>
                  <Rays size={10} />
                  {star.author}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="rf-entry-time">
        <ReadingTime minutes={post.minutes} />
      </p>
    </li>
  );
}

// The roof's front page: the sky, the log of notes under it, and the shelf of
// what they steer by. `posts` is newest first.
export default function Index({ posts, steering, chart }) {
  const here = floorHref('roof');
  const { active } = useBuilding();
  // The falling star comes down once each time the visitor steps onto the
  // roof, and then rests. In a short window it sits below the first screen,
  // so it waits to be seen: it falls when it first comes into view.
  const deeper = useRef(null);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (!active) return undefined;
    let timer = 0;
    let watcher = null;
    const fall = () => {
      setFresh(true);
      timer = setTimeout(() => setFresh(false), FALLS);
    };
    const node = deeper.current;
    if (node && typeof IntersectionObserver === 'function') {
      watcher = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          watcher.disconnect();
          fall();
        },
        { threshold: 0.9 },
      );
      watcher.observe(node);
    } else {
      fall();
    }
    return () => {
      if (watcher) watcher.disconnect();
      clearTimeout(timer);
      setFresh(false);
    };
  }, [active]);
  // The star the pointer or the keyboard is on, and the fixed star last picked.
  const [looking, setLooking] = useState(null);
  const [picked, setPicked] = useState(null);
  const [tag, setTag] = useState(null);

  const tags = useMemo(() => {
    const counts = new Map();
    for (const post of posts) for (const name of post.tags) counts.set(name, (counts.get(name) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [posts]);
  const canFilter = posts.length > 1 && tags.length > 0;
  const shown = tag && canFilter ? posts.filter((post) => post.tags.includes(tag)) : posts;

  const steeredBy = useMemo(() => {
    const found = new Map(steering.map((entry) => [entry.id, []]));
    for (const post of posts) for (const star of post.stars) if (found.has(star.id)) found.get(star.id).push(post);
    return found;
  }, [posts, steering]);

  // The panel shows what is being looked at; failing that the star last
  // picked; failing that the newest note.
  const inView = looking || picked || (posts[0] ? noteId(posts[0].slug) : null);
  const viewPost = inView && inView.startsWith('note:') ? posts.find((post) => noteId(post.slug) === inView) : null;
  const viewWork = inView && inView.startsWith('fixed:') ? steering.find((entry) => fixedId(entry.id) === inView) : null;

  const span =
    posts.length > 1 && posts[posts.length - 1].date && posts[0].date
      ? `, ${formatDate(posts[posts.length - 1].date)} to ${formatDate(posts[0].date)}`
      : '';

  return (
    <main className="rf-index">
      <section className="rf-hero" aria-labelledby="roof-title">
        <Sky
          chart={chart}
          posts={posts}
          steering={steering}
          focus={looking || picked}
          held={looking !== null}
          picked={picked}
          onFocus={setLooking}
          onPick={(id) => setPicked((now) => (now === id ? null : id))}
        />
        <div className="rf-wrap rf-hero-inner">
          <div className="rf-sky-window" data-sky-window>
            {/* Shown only if the live sky has still not arrived after a moment. */}
            <div className="rf-sky-fallback">
              <Chart chart={chart} steering={steering} labels="all" title="The sky, drawn still: notes as round points, the works they steer by as four-rayed stars, and the lines between them." />
            </div>
          </div>
          <div className="rf-hero-text">
            {/* The name, and in one line what is kept here: what a visitor
                takes away who reads nothing else. How the sky is read comes after. */}
            <div className="rf-hero-head">
              <h1 id="roof-title" tabIndex={-1} data-view-title>
                Notes from the roof
              </h1>
              <p className="rf-gist">On technology, philosophy and all sorts of things.</p>
            </div>
            <div className="rf-hero-words">
              <p className="rf-lede">Each note is a star you can open; the named stars are other people’s work that the notes steer by.</p>
              <p className="rf-way">
                An arrangement, not a star chart: only the lines mean anything. The log runs by date; the sky does not, so start
                anywhere.
              </p>
            </div>
          </div>
          <aside className="rf-view" aria-label="The star in view" data-kind={viewWork ? 'work' : viewPost ? 'note' : 'none'}>
            {viewPost ? (
              <NoteInView post={viewPost} />
            ) : viewWork ? (
              <WorkInView entry={viewWork} count={steeredBy.get(viewWork.id).length} />
            ) : (
              <NothingInView steering={steering} />
            )}
          </aside>
          {(posts.length > 0 || steering.length > 0) && <Deeper here={here} posts={posts} fresh={fresh} ref={deeper} />}
        </div>
      </section>

      <section className="rf-wrap rf-log" id="roof-log" aria-labelledby="roof-log-title" tabIndex={-1}>
        <header className="rf-head">
          <h2 id="roof-log-title">Log</h2>
          <p className="rf-head-note">
            {posts.length === 0 ? 'No notes yet.' : posts.length === 1 ? 'One note so far.' : `${plural(posts.length, 'note')}${span}. Newest first.`}
          </p>
          {canFilter && (
            <div className="rf-filter" role="group" aria-label="Show notes tagged">
              <button type="button" aria-pressed={!tag} onClick={() => setTag(null)}>
                All
              </button>
              {tags.map(([name, count]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={tag === name}
                  aria-label={`${name}, ${plural(count, 'note')}`}
                  onClick={() => setTag(tag === name ? null : name)}
                >
                  {name}
                  <span className="rf-filter-count">{count}</span>
                </button>
              ))}
            </div>
          )}
        </header>
        {posts.length === 0 ? (
          <div className="rf-empty">
            <Point size={18} />
            <p>
              <b>The log is empty.</b> When the first note is written it gets a line here, a page of its own, and a star overhead.
            </p>
          </div>
        ) : (
          <>
            <p className="sr-only" role="status">
              {tag ? `${plural(shown.length, 'note')} tagged ${tag}.` : ''}
            </p>
            <ol className="rf-entries">
              {shown.map((post) => (
                <Entry key={post.slug} post={post} canFilter={canFilter} onTag={setTag} onFocus={setLooking} here={here} />
              ))}
            </ol>
          </>
        )}
      </section>

      <section className="rf-shelf" id="roof-shelf" aria-labelledby="roof-shelf-title" tabIndex={-1}>
        <div className="rf-wrap">
          <header className="rf-head">
            <h2 id="roof-shelf-title">Inspirations</h2>
            <p className="rf-head-note">
              Other people’s work, which the notes steer by. None of it was written here and none of it is reproduced here: each entry leads out, to where it is published.
            </p>
          </header>
          {steering.length === 0 ? (
            <div className="rf-empty">
              <Rays size={18} />
              <p>
                <b>The shelf is empty.</b> Nothing is listed yet.
              </p>
            </div>
          ) : (
            <ul className="rf-works">
              {steering.map((entry) => {
                const notes = steeredBy.get(entry.id);
                const star = fixedId(entry.id);
                return (
                  <li
                    key={entry.id}
                    className="rf-work"
                    id={shelfDomId(entry.id)}
                    tabIndex={-1}
                    onPointerEnter={() => setLooking(star)}
                    onPointerLeave={() => setLooking(null)}
                  >
                    <p className="rf-work-author">
                      <Rays size={13} />
                      {entry.author}
                    </p>
                    <div className="rf-work-main">
                      <h3>
                        {entry.url ? (
                          <a href={entry.url} target="_blank" rel="noreferrer">
                            <cite>{entry.title}</cite>
                            <Outward />
                            <span className="sr-only"> (opens {hostOf(entry.url)} in a new tab)</span>
                          </a>
                        ) : (
                          <cite>{entry.title}</cite>
                        )}
                      </h3>
                      <p className="rf-work-where">
                        {entry.where}, {entry.year}
                        {entry.url && <span className="rf-work-host">{hostOf(entry.url)}</span>}
                      </p>
                      <p className="rf-work-about">{entry.about}</p>
                    </div>
                    <div className="rf-work-notes">
                      {notes.length ? (
                        <>
                          <p>Steered by in</p>
                          <ul>
                            {notes.map((post) => (
                              <li key={post.slug}>
                                <a href={floorHref('roof', post.slug)}>
                                  <Point size={10} />
                                  {post.title}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <p>No note steers by it yet.</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
