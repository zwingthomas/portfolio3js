import { useMemo } from 'react';
import Stage from '../../shared/stage/Stage.jsx';
import { useBuilding } from '../../building/context.js';
import { floorHref } from '../../building/floors.js';
import { formatDate } from '../../content/journal/read.js';

const scene = () => import('./scene.js');

const count = (n, one, many) => `${n === 1 ? 'One' : n} ${n === 1 ? one : many}`;

function describe(posts, steering, lines) {
  const parts = ['A night sky, turning slowly about one point.'];
  if (posts.length) parts.push(`${count(posts.length, 'lamp-colored star is a note', 'lamp-colored stars are notes')} in the journal.`);
  if (steering.length) parts.push(`${count(steering.length, 'cool star with four rays is a work', 'cool stars with four rays are works')} by other people.`);
  if (lines) parts.push(`${count(lines, 'fine line joins a note', 'fine lines join notes')} to what they steer by.`);
  parts.push('The stars are listed after this picture, and again in the log and the shelf below.');
  return parts.join(' ');
}

// The live sky and the names laid over it.
//
// The canvas is a picture; the names are a list of real links placed on top of
// it by the scene, so each star can be reached with the keyboard and is read
// out by name. `focus` is the id of the star that is lit, `held` says the sky
// should stop turning while it is being looked at, and `onFocus` is told when
// the pointer or the keyboard moves to another.
export function Sky({ chart, posts, steering, focus, held, picked, onFocus, onPick }) {
  const { active } = useBuilding();
  const params = useMemo(() => ({ chart, focus, held, inside: active }), [chart, focus, held, active]);
  const bySlug = useMemo(() => new Map(posts.map((post) => [post.slug, post])), [posts]);
  const byId = useMemo(() => new Map(steering.map((entry) => [entry.id, entry])), [steering]);
  const label = useMemo(() => describe(posts, steering, chart.lines.length), [posts, steering, chart]);

  const watch = (id) => ({
    onPointerEnter: () => onFocus(id),
    onPointerLeave: () => onFocus(null),
    onFocus: () => onFocus(id),
    onBlur: () => onFocus(null),
  });

  return (
    <div className="rf-sky">
      <Stage className="rf-sky-stage" load={scene} params={params} label={label} />
      <nav className="rf-stars" aria-label="Stars in this sky">
        <ul>
          {chart.stars.map((star) => {
            const on = focus === star.id || undefined;
            if (star.kind === 'note') {
              const post = bySlug.get(star.key);
              return (
                <li
                  key={star.id}
                  className="rf-star"
                  data-star={star.id}
                  data-kind="note"
                  data-named={star.named || undefined}
                  data-newest={star.newest || undefined}
                  data-on={on}
                >
                  {/* Past the newest few, a note's star is for the pointer: the
                      log below lists every one of them for the keyboard. */}
                  <a
                    href={floorHref('roof', post.slug)}
                    tabIndex={star.named ? undefined : -1}
                    aria-label={`${post.title}, a note from ${formatDate(post.date) || 'an unknown day'}`}
                    {...watch(star.id)}
                  >
                    <span className="rf-star-hit" />
                    <span className="rf-star-label">
                      <b>{post.title}</b>
                      <span>{formatDate(post.date, 'medium')}</span>
                    </span>
                  </a>
                </li>
              );
            }
            const entry = byId.get(star.key);
            return (
              <li key={star.id} className="rf-star" data-star={star.id} data-kind="fixed" data-named data-on={on}>
                <button
                  type="button"
                  aria-pressed={picked === star.id}
                  aria-label={`${entry.title}, by ${entry.author}: not written here. Show what it is.`}
                  onClick={() => onPick(star.id)}
                  {...watch(star.id)}
                >
                  <span className="rf-star-hit" />
                  <span className="rf-star-label">
                    <i>{entry.title}</i>
                    <span>{entry.author}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

// The same sky drawn flat and still, in SVG: beside a note, where it shows
// what that note steers by, and in the hero if the live figure cannot be
// drawn. `lit` is the id of the star to pick out; with none, every line shows.
export function Chart({ chart, steering, lit = null, labels = 'lit', title }) {
  const byKey = new Map(steering.map((entry) => [entry.id, entry]));
  const at = new Map(chart.stars.map((star) => [star.id, star]));
  const joined = new Set();
  const shown = chart.lines.filter((line) => !lit || line.from === lit || line.to === lit);
  for (const line of shown) {
    joined.add(line.from);
    joined.add(line.to);
  }
  const scale = 100;
  // y runs up on the chart and down in SVG.
  const px = (star) => [star.x * scale, -star.y * scale];
  return (
    <svg className="rf-chart" viewBox="-150 -128 300 256" role="img" aria-label={title}>
      <circle className="rf-chart-rim" r="112" />
      <path className="rf-chart-pole" d="M-4 0h8M0-4v8" />
      {shown.map((line) => {
        const [x1, y1] = px(at.get(line.from));
        const [x2, y2] = px(at.get(line.to));
        return <line key={`${line.from}-${line.to}`} className="rf-chart-line" x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      {chart.stars.map((star) => {
        const [x, y] = px(star);
        const strong = lit ? star.id === lit || joined.has(star.id) : true;
        if (star.kind === 'note') {
          return (
            <g key={star.id} className="rf-chart-note" data-lit={star.id === lit || undefined} data-dim={!strong || undefined}>
              {star.id === lit && <circle cx={x} cy={y} r="9" className="rf-chart-ring" />}
              <circle cx={x} cy={y} r={star.id === lit ? 3.6 : 2.4} />
            </g>
          );
        }
        const entry = byKey.get(star.key);
        const named = labels === 'all' || (labels === 'lit' && strong);
        const side = x >= 0 ? 1 : -1;
        return (
          <g key={star.id} className="rf-chart-fixed" data-dim={!strong || undefined}>
            <path transform={`translate(${x} ${y}) scale(0.82)`} d="M0-8C.5-2.8 2.8-.5 8 0 2.8.5.5 2.8 0 8-.5 2.8-2.8.5-8 0-2.8-.5-.5-2.8 0-8Z" />
            {named && entry && (
              <text x={x + side * 11} y={y + 3.5} textAnchor={side > 0 ? 'start' : 'end'}>
                {entry.author.split(' ').pop()}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
