import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import FloorShell from '../../shared/FloorShell.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import { useBuilding } from '../../building/context.js';
import { floorHref } from '../../building/floors.js';
import { POSTS, STEERING } from '../../content/journal.js';
import { PROFILE } from '../../content/profile.js';
import { chartOf } from './sky.js';
import Index from './Index.jsx';
import Note from './Note.jsx';
import { Arrow, FeedMark, Rays } from './parts.jsx';
import './roof.css';

const FEED = `${import.meta.env.BASE_URL}feed.xml`;

// The build writes an Atom feed beside the page. A development server has
// none, so the link is only offered once the file has been seen to exist.
function useFeed() {
  const [found, setFound] = useState(false);
  useEffect(() => {
    let gone = false;
    fetch(FEED, { method: 'HEAD' })
      .then((response) => {
        const type = response.headers.get('content-type') || '';
        if (!gone && response.ok && /xml/i.test(type)) setFound(true);
      })
      .catch(() => {
        // No feed here: the journal is complete without the link.
      });
    return () => {
      gone = true;
    };
  }, []);
  return found;
}

function Missing({ slug, posts }) {
  return (
    <main className="rf-wrap rf-missing">
      <h1 tabIndex={-1} data-view-title>
        No note at this address
      </h1>
      <p>
        Nothing in the journal is filed under <q>{slug}</q>. It may have been renamed, or never written.
      </p>
      <p>
        <a className="rf-btn" href={floorHref('roof')} data-go="top">
          <Arrow way="up" />
          Back to the sky
        </a>
      </p>
      {posts.length > 0 && (
        <p className="rf-missing-latest">
          The newest note is <a href={floorHref('roof', posts[0].slug)}>{posts[0].title}</a>.
        </p>
      )}
    </main>
  );
}

// The roof: a journal. Its front page is the sky, the log and the shelf; a
// note has a page of its own at #/roof/<slug>.
function Journal({ posts, steering }) {
  const { floor, rest, open, active } = useBuilding();
  const reduced = useReducedMotion();
  const feed = useFeed();
  const root = useRef(null);
  const chart = useMemo(() => chartOf(posts, steering), [posts, steering]);

  const slug = rest[0] ? rest[0].toLowerCase() : '';
  const post = slug ? posts.find((entry) => entry.slug === slug) || null : null;
  const view = !slug ? 'index' : post ? 'note' : 'missing';

  const room = () => (root.current ? root.current.closest('.room-scroll') : null);

  // Moving within the front page: the top, the log, the shelf, one work on it.
  const settle = useCallback(
    (where, smooth) => {
      const scroller = root.current ? root.current.closest('.room-scroll') : null;
      if (!scroller) return;
      const behavior = smooth && !reduced ? 'smooth' : 'auto';
      if (where === 'top') {
        scroller.scrollTo({ top: 0, behavior });
        const title = root.current.querySelector('[data-view-title]');
        if (title) title.focus({ preventScroll: true });
        return;
      }
      const id = where.startsWith('work:') ? `roof-shelf-${where.slice(5)}` : `roof-${where}`;
      const node = document.getElementById(id);
      if (!node) return;
      node.scrollIntoView({ block: where.startsWith('work:') ? 'center' : 'start', behavior });
      node.focus({ preventScroll: true });
    },
    [reduced],
  );

  // Where the front page was left, so coming back from a note returns there.
  const indexTop = useRef(0);
  const shown = useRef(view);
  useEffect(() => {
    const scroller = room();
    if (!scroller) return undefined;
    const onScroll = () => {
      if (shown.current === 'index') indexTop.current = scroller.scrollTop;
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);

  // A move from one page of the journal to another: put the visitor at the
  // top of what they asked for, and the keyboard with them.
  const intent = useRef(null);
  const last = useRef(slug);
  const from = useRef('');
  useLayoutEffect(() => {
    shown.current = view;
    if (last.current === slug) return;
    from.current = last.current;
    last.current = slug;
    const scroller = room();
    if (!scroller) return;
    const wanted = intent.current;
    intent.current = null;
    if (view !== 'index') {
      scroller.scrollTop = 0;
      const title = root.current.querySelector('[data-view-title]');
      if (title && active) title.focus({ preventScroll: true });
      return;
    }
    if (wanted && wanted !== 'back') {
      settle(wanted, false);
      return;
    }
    // Back from a note: the log is where it was, and the keyboard is on the
    // line for the note just read.
    scroller.scrollTop = indexTop.current;
    const entry = document.getElementById(`roof-entry-${from.current}`);
    const link = entry ? entry.querySelector('a') : null;
    if (active) (link || root.current.querySelector('[data-view-title]'))?.focus({ preventScroll: true });
  }, [slug, view, active, settle]);

  // A note has its own name in the tab. The building names the floor when the
  // visitor arrives; this runs after that.
  useEffect(() => {
    if (!active) return undefined;
    const name = post ? `${post.title} · ${floor.name} · ${PROFILE.name}` : `${floor.name} · ${PROFILE.name}`;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) document.title = name;
    });
    return () => {
      cancelled = true;
    };
  }, [active, post, floor]);

  const go = useCallback(
    (where) => {
      if (view === 'index') {
        settle(where === 'back' ? 'top' : where, true);
        return;
      }
      intent.current = where;
      open();
    },
    [view, settle, open],
  );

  // Links that only move within the journal carry data-go; they are real
  // links to the front page, so opening one in a new tab still works.
  const onClick = (event) => {
    const link = event.target.closest('[data-go]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    go(link.dataset.go);
  };

  const home = floorHref('roof');
  return (
    <div className="rf-root" ref={root} data-view={view} data-inside={active || undefined} onClick={onClick}>
      <header className="rf-bar">
        <div className="rf-wrap rf-bar-row">
          <a className="rf-brand" href={home} data-go="top" aria-label="Roof, the journal: front page">
            <Rays size={15} />
            <b>Roof</b>
            <span>Journal</span>
          </a>
          <nav className="rf-nav" aria-label="In the journal">
            <a href={home} data-go="top" aria-current={view === 'index' ? 'page' : undefined}>
              Sky
            </a>
            <a href={home} data-go="log">
              Log
            </a>
            <a href={home} data-go="shelf">
              Inspirations
            </a>
          </nav>
          {feed && (
            <a className="rf-feed" href={FEED} type="application/atom+xml">
              <FeedMark />
              Feed
            </a>
          )}
        </div>
      </header>

      {view === 'index' && <Index posts={posts} steering={steering} chart={chart} />}
      {view === 'note' && <Note key={post.slug} post={post} posts={posts} steering={steering} chart={chart} />}
      {view === 'missing' && <Missing slug={rest[0]} posts={posts} />}
    </div>
  );
}

export default function Roof() {
  return (
    <FloorShell className="roof" viz="dark">
      <Journal posts={POSTS} steering={STEERING} />
    </FloorShell>
  );
}
