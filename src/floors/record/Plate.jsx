import { useMemo } from 'react';
import Quotes from './Quotes.jsx';
import Sql from './Sql.jsx';
import Timeline from './Timeline.jsx';
import { ArrowIcon } from './icons.jsx';
import { count } from './cells.js';
import { drawn } from './present.js';

// A plate: the rows of one answer set as a page. present.js decides what is
// on it; this draws what it decided, and adds nothing of its own. The console
// opens one over the results grid (Display), and the story is a walk through
// six of them.
//
// `play` runs the entrance once, as the plate is put up: each line is written
// across the page in turn, the way the grid filled a moment before. Without
// it, or where a visitor has asked for less motion, the plate is simply there.

const Null = () => <span className="rec-null">NULL</span>;

// Long text, a comma-separated cell as a list, or a query set as code.
function Bodies({ bodies }) {
  return bodies.map((body, at) => {
    if (body.kind === 'list') {
      return (
        <ul className="rec-plate-list" key={at}>
          {body.parts.map((part, index) => (
            <li key={index}>{part}</li>
          ))}
        </ul>
      );
    }
    if (body.kind === 'code') {
      return (
        <code className="rec-plate-code" key={at}>
          <Sql text={body.text} />
        </code>
      );
    }
    return (
      <p className="rec-plate-text" key={at}>
        {body.text}
      </p>
    );
  });
}

function Tags({ tags, extras = [] }) {
  if (tags.length === 0 && extras.length === 0) return null;
  return (
    <span className="rec-plate-tags">
      {tags.map((tag, at) => (
        <span className="rec-area" key={at}>
          {tag}
        </span>
      ))}
      {extras.map((extra) => (
        <span className="rec-plate-extra" key={extra.name}>
          {extra.name} <b>{extra.text}</b>
        </span>
      ))}
    </span>
  );
}

function Heading({ group }) {
  if (!group.held) return null;
  return <h3 className="rec-plate-org">{group.name ?? <Null />}</h3>;
}

// A ledger: the figure leads each line. A measured change keeps both of its
// sides; figures on one scale get a bar.
function Ledger({ plate, notes, from }) {
  const shared = plate.scale === 'shared';
  const noted = notes && !shared && plate.groups.some((group) => group.rows.some((row) => row.bodies.length > 0));
  let order = from;
  return (
    <div className="rec-ledger" data-scale={plate.scale} data-noted={noted || undefined}>
      {plate.measure && plate.groups.length > 0 && <p className="rec-ledger-measure">{plate.measure}</p>}
      {plate.groups.map((group, at) => (
        <section className="rec-ledger-group" key={at}>
          <Heading group={group} />
          <ul className="rec-ledger-rows">
            {group.rows.map((row) => {
              const step = order;
              order += 1;
              return (
                <li className="rec-ledger-row" key={row.at} data-top={row.top || undefined} style={{ '--i': step }}>
                  <div className="rec-ledger-figure">
                    {row.beforeText !== null && (
                      <>
                        <span className="sr-only">from </span>
                        <span className="rec-ledger-before">{row.beforeText}</span>
                        <ArrowIcon className="rec-ledger-to" />
                        <span className="sr-only"> to </span>
                      </>
                    )}
                    {row.valueText !== null ? <span className="rec-ledger-value">{row.valueText}</span> : <Null />}
                  </div>
                  <div className="rec-ledger-unit">{row.unit}</div>
                  <div className="rec-ledger-what">
                    {row.title !== null && <strong>{row.title}</strong>}
                    {row.sub && <span className="rec-ledger-sub">{row.sub}</span>}
                    <Tags tags={row.tags} extras={row.extras} />
                    {notes && shared && row.bodies.length > 0 && <Bodies bodies={row.bodies} />}
                  </div>
                  {shared && (
                    <div className="rec-ledger-track" aria-hidden="true">
                      {row.share !== undefined && (
                        <i style={{ left: `${row.from * 100}%`, width: `${row.share * 100}%` }} />
                      )}
                    </div>
                  )}
                  {noted && (
                    <div className="rec-ledger-note">
                      <Bodies bodies={row.bodies} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Entries: a name for each row, its other short values as tags, and its long
// text beside it.
function Entries({ groups, tokens = false, named = true, from }) {
  let order = from;
  return (
    <div className="rec-entries" data-tokens={tokens || undefined} data-named={named || undefined}>
      {groups.map((group, at) => (
        <section className="rec-entries-group" key={at}>
          <Heading group={group} />
          <ul className="rec-entries-rows">
            {group.rows.map((row) => {
              const step = order;
              order += 1;
              const bare = row.bodies.length === 0;
              return (
                <li className="rec-entry" key={row.at} data-bare={bare || undefined} style={{ '--i': step }}>
                  {named && (
                    <div className="rec-entry-head">
                      {row.title !== null ? <strong>{row.title}</strong> : <Null />}
                      <Tags tags={row.tags} />
                    </div>
                  )}
                  {!bare && (
                    <div className="rec-entry-body">
                      <Bodies bodies={row.bodies} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

const listed = (names) => {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};

const held = (groups) => groups.reduce((sum, group) => sum + group.rows.length, 0);

export default function Plate({ plate, now, play = false, notes = true }) {
  const quotes = useMemo(
    () =>
      plate.kind === 'quotes'
        ? plate.rows.map((row) => ({ name: row.name, role: row.tags.join(' · '), quote: row.quote }))
        : null,
    [plate],
  );
  if (plate.kind === 'none') return null;

  let body = null;
  if (plate.kind === 'timeline') {
    body = (
      <>
        <Timeline rows={plate.rows} now={now} />
        {plate.undated.length > 0 && (
          <p className="rec-plate-aside">
            Not on the axis, with no start date in {plate.undated.length === 1 ? 'its row' : 'their rows'}:{' '}
            {listed(plate.undated)}.
          </p>
        )}
      </>
    );
  } else if (plate.kind === 'quotes') {
    body = <Quotes rows={quotes} signed={plate.signed} />;
  } else if (plate.kind === 'ledger') {
    const figured = held(plate.groups);
    const bare = held(plate.rest);
    body = (
      <>
        {figured > 0 && <Ledger plate={plate} notes={notes} from={0} />}
        {bare > 0 && (
          <>
            {figured > 0 && (
              <p className="rec-plate-rest">{bare === 1 ? 'The row with no figure:' : 'The rows with no figure:'}</p>
            )}
            <Entries groups={plate.rest} from={figured} />
          </>
        )}
      </>
    );
  } else {
    body = <Entries groups={plate.groups} tokens={plate.tokens} named={plate.named} from={0} />;
  }

  return (
    <div className="rec-plate" data-kind={plate.kind} data-play={play ? 'now' : undefined}>
      {body}
      {plate.left > 0 && (
        <p className="rec-plate-more">
          These are the first {count(drawn(plate))} of {count(plate.count)} rows. The table behind this page has the
          rest.
        </p>
      )}
    </div>
  );
}
