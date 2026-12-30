import Markdown from '../../shared/Markdown.jsx';
import { floorHref } from '../../building/floors.js';
import { PROFILE } from '../../content/profile.js';
import { postBySlug, resolveImage, treeOf } from '../../content/journal.js';
import { formatDate, linkedSlug } from '../../content/journal/read.js';
import { Chart } from './Sky.jsx';
import { noteId } from './sky.js';
import { Arrow, Outward, Rays, ReadingTime } from './parts.jsx';
import { hostOf, listed } from './words.js';

// A link from one note to another names the other note's file
// (`[earlier](2026-12-28-what-a-loop-is-for.md)`), which is how it reads in the
// repository too. Here it becomes that note's own address on the roof.
const noteLink = (href) => {
  const slug = linkedSlug(href);
  return slug && postBySlug(slug) ? floorHref('roof', slug) : null;
};

function Turn({ post, way }) {
  const older = way === 'older';
  return (
    <a className="rf-turn-link" data-way={way} href={floorHref('roof', post.slug)} rel={older ? 'prev' : 'next'}>
      <span className="rf-turn-way">
        {older && <Arrow way="left" />}
        {older ? 'The note before' : 'The note after'}
        {!older && <Arrow />}
      </span>
      <span className="rf-turn-title">{post.title}</span>
      <time dateTime={post.date}>{formatDate(post.date, 'medium')}</time>
    </a>
  );
}

// One note, set for reading. `posts` is the whole journal, newest first, so
// the page can offer the notes either side of this one.
export default function Note({ post, posts, steering, chart }) {
  const here = floorHref('roof', post.slug);
  const at = posts.indexOf(post);
  const newer = at > 0 ? posts[at - 1] : null;
  const older = at >= 0 && at < posts.length - 1 ? posts[at + 1] : null;
  const stars = post.stars;
  const chartTitle = stars.length
    ? `This note’s place in the sky, joined to ${listed(stars.map((star) => `${star.title} by ${star.author}`))}.`
    : 'This note’s place in the sky. It is joined to nothing on the shelf.';

  return (
    <main className="rf-note">
      <article className="rf-wrap rf-article" aria-labelledby="roof-note-title">
        <header className="rf-note-head">
          <h1 id="roof-note-title" tabIndex={-1} data-view-title>
            {post.title}
          </h1>
          {post.summary && <p className="rf-note-summary">{post.summary}</p>}
          <ul className="rf-note-meta">
            <li>{PROFILE.name}</li>
            {post.date && (
              <li>
                <time dateTime={post.date}>{formatDate(post.date)}</time>
              </li>
            )}
            <li>
              <ReadingTime minutes={post.minutes} long />
            </li>
            {post.tags.length > 0 && (
              <li>
                <span className="sr-only">Tagged </span>
                {post.tags.join(', ')}
              </li>
            )}
          </ul>
        </header>

        <Markdown className="rf-prose" tree={treeOf(post)} images={resolveImage} links={noteLink} prefix={`note-${post.slug}`} here={here} />

        <aside className="rf-note-side" aria-labelledby="roof-note-steers">
          <Chart chart={chart} steering={steering} lit={noteId(post.slug)} title={chartTitle} />
          <h2 id="roof-note-steers">This note steers by</h2>
          {stars.length ? (
            <ul className="rf-note-stars">
              {stars.map((star) => (
                <li key={star.id}>
                  <Rays size={12} />
                  <p>
                    {star.url ? (
                      <a href={star.url} target="_blank" rel="noreferrer">
                        <cite>{star.title}</cite>
                        <Outward />
                        <span className="sr-only"> (opens {hostOf(star.url)} in a new tab)</span>
                      </a>
                    ) : (
                      <cite>{star.title}</cite>
                    )}
                    <span>
                      {star.author}, {star.year}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rf-note-nostars">Nothing on the shelf. It stands on its own.</p>
          )}
          <p className="rf-note-shelf">
            <a href={floorHref('roof')} data-go="shelf">
              The whole shelf
              <Arrow />
            </a>
          </p>
        </aside>
      </article>

      <nav className="rf-wrap rf-turn" aria-label="Other notes">
        {older ? <Turn post={older} way="older" /> : <span className="rf-turn-gap" />}
        <a className="rf-turn-sky" href={floorHref('roof')} data-go="back">
          <Arrow way="up" />
          Back to the sky
        </a>
        {newer ? <Turn post={newer} way="newer" /> : <span className="rf-turn-gap" />}
      </nav>
    </main>
  );
}
