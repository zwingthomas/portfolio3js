import Stage from '../../shared/stage/Stage.jsx';
import { PROFILE } from '../../content/profile.js';
import { MAP_LABEL, MAP_LINES, MAP_TABLES } from './map.js';
import { ROW_TOTAL, TABLE_NAMES } from './tables.js';

const scene = () => import('./scene.js');

// The head of every page on the floor: its title, the record's vital figures,
// and the record itself as dots, one for each row. `answer` (map.js,
// readAnswer) is which rows are lit; `note` and `short` say why, in a full
// line and in a few words for a phone.
export default function Head({ title, lede, titleRef, answer, note, short }) {
  return (
    <section className="rec-head">
      <div className="rec-head-main">
        <h1 ref={titleRef} tabIndex={-1}>
          {title}
        </h1>
        <p className="rec-lede">{lede}</p>
      </div>
      <dl className="rec-facts">
        <div>
          <dt>Tables</dt>
          <dd>{TABLE_NAMES.length}</dd>
        </div>
        <div>
          <dt>Rows</dt>
          <dd>{ROW_TOTAL}</dd>
        </div>
        <div className="rec-fact-access">
          <dt>Access</dt>
          <dd>read-only</dd>
        </div>
        <div>
          <dt>Kept in</dt>
          <dd>
            {PROFILE.location} · {PROFILE.timezone}
          </dd>
        </div>
      </dl>
      <figure className="rec-map">
        <Stage load={scene} params={answer} label={MAP_LABEL} className="rec-map-stage">
          {MAP_TABLES.map((table, line) => (
            <span
              key={table}
              className="rec-map-name"
              style={{ '--rec-map-line': `${MAP_LINES[line]}rem` }}
              data-read={answer.tables.includes(table) || undefined}
            >
              {table}
            </span>
          ))}
        </Stage>
        <figcaption className="rec-map-note">
          <span className="rec-map-long">One dot per row, each result under its role. {note}</span>
          <span className="rec-map-short">{short}</span>
        </figcaption>
      </figure>
    </section>
  );
}
