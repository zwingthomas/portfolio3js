import { useMemo, useState } from 'react';
import { BarList, Figure } from '../../shared/charts.jsx';
import Quotes from './Quotes.jsx';
import Sql from './Sql.jsx';
import Timeline from './Timeline.jsx';
import { ArrowIcon } from './icons.jsx';
import { execute, records } from './execute.js';
import { VIEWS, resultsQuery, tallyQuery } from './queries.js';
import { markLabel } from './timeline.js';

const NUMBER = new Intl.NumberFormat('en-US');

// "Every result on file" shows this many rows until it is asked for the rest.
const FOLD = 10;

// Every view below is drawn from the rows its query returns, through the same
// engine the console uses.
function useRows(sql) {
  return useMemo(() => {
    const outcome = execute(sql);
    return outcome.ok ? records(outcome.result) : [];
  }, [sql]);
}

function View({ slot, name, sql, onOpen, children }) {
  return (
    <article className="rec-view" data-slot={slot} aria-label={name}>
      <div className="rec-view-query">
        <span className="rec-view-tag">view</span>
        <code>
          <Sql text={sql} />
        </code>
        <button
          type="button"
          className="rec-view-open"
          aria-label={`Open in console: ${name}`}
          onClick={(event) => onOpen(sql, event)}
        >
          Open in console
          <ArrowIcon />
        </button>
      </div>
      <div className="rec-view-body">{children}</div>
    </article>
  );
}

function TimelineView({ onOpen, now }) {
  const rows = useRows(VIEWS.timeline);
  const first = rows.length ? String(rows[0].start).slice(0, 4) : '';
  return (
    <View slot="timeline" name="Career timeline" sql={VIEWS.timeline} onOpen={onOpen}>
      <Figure
        level={3}
        title="Career timeline"
        lede={`Every dated row of roles on one axis, from ${first} to today.`}
        note="Where only the year is on record, the bar starts or ends at the start of that year and fades out at that end. Rows with no end date run to today. The factories built for other companies are not on the axis: their dates are withheld."
        table={{
          columns: ['Organization', 'Title', 'Kind', 'Start', 'End'],
          rows: rows.map((row) => [row.org, row.title, row.kind, markLabel(row.start), markLabel(row.end)]),
        }}
      >
        <Timeline rows={rows} now={now} />
      </Figure>
    </View>
  );
}

function SkillsView({ onOpen }) {
  const rows = useRows(VIEWS.skills);
  const top = Math.max(1, ...rows.map((row) => row.years));
  const groups = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last && last.category === row.category) last.rows.push(row);
    else groups.push({ category: row.category, rows: [row] });
  }
  return (
    <View slot="skills" name="Skills, by years" sql={VIEWS.skills} onOpen={onOpen}>
      <Figure
        level={3}
        title="Skills, by years"
        lede="One bar per skill, all on the same scale."
        note="Years are my own count, rounded down."
        table={{
          columns: ['Category', 'Skill', { label: 'Years', align: 'end' }],
          rows: rows.map((row) => [row.category, row.skill, row.years]),
        }}
      >
        <div className="rec-skill-groups">
          {groups.map((group) => (
            <div key={group.category} className="rec-skill-group">
              <p className="rec-skill-category">{group.category}</p>
              <BarList
                data={group.rows.map((row) => ({ label: row.skill, value: row.years }))}
                max={top}
                unit=" yr"
                thick={12}
              />
            </div>
          ))}
        </div>
      </Figure>
    </View>
  );
}

function PairsView({ onOpen }) {
  const rows = useRows(VIEWS.pairs);
  return (
    <View slot="pairs" name="Measured, before and after" sql={VIEWS.pairs} onOpen={onOpen}>
      <Figure
        level={3}
        title="Measured, before and after"
        lede="The results where both sides were written down. Each has its own unit, so each has its own scale."
        table={{
          columns: [
            'Organization',
            'What',
            'Metric',
            'Unit',
            { label: 'Before', align: 'end' },
            { label: 'After', align: 'end' },
          ],
          rows: rows.map((row) => [
            row.org,
            row.what,
            row.metric,
            row.unit,
            NUMBER.format(row.before),
            NUMBER.format(row.after),
          ]),
        }}
      >
        <div className="rec-pairs">
          {rows.map((row) => (
            <div key={row.what} className="rec-pair">
              <div className="rec-pair-head">
                <p className="rec-pair-what">{row.what}</p>
                <span className="rec-pair-unit">{row.unit}</span>
              </div>
              <p className="rec-pair-meta">
                {row.org}
                {row.metric && row.metric !== row.unit ? ` · ${row.metric}` : ''}
              </p>
              <BarList
                data={[
                  { label: 'Before', value: row.before, tip: `Before: ${NUMBER.format(row.before)} ${row.unit}` },
                  { label: 'After', value: row.after, tip: `After: ${NUMBER.format(row.after)} ${row.unit}` },
                ]}
                max={Math.max(row.before, row.after)}
                thick={12}
                label={`${row.what}: before ${NUMBER.format(row.before)} ${row.unit}, after ${NUMBER.format(row.after)} ${row.unit}`}
              />
            </div>
          ))}
        </div>
      </Figure>
    </View>
  );
}

function CredentialsView({ onOpen }) {
  const rows = useRows(VIEWS.credentials);
  return (
    <View slot="credentials" name="Credentials" sql={VIEWS.credentials} onOpen={onOpen}>
      <h3 className="rec-view-title">Credentials</h3>
      <ul className="rec-creds">
        {rows.map((row) => (
          <li key={row.name} className="rec-cred">
            <p className="rec-cred-name">{row.name}</p>
            <p className="rec-cred-issuer">{row.issuer}</p>
            <p className="rec-cred-detail">{row.detail}</p>
          </li>
        ))}
      </ul>
    </View>
  );
}

// One bar for each row of roles: how many results are on file for it.
function StopsView({ onOpen }) {
  const rows = useRows(VIEWS.stops);
  return (
    <View slot="stops" name="Results at each stop" sql={VIEWS.stops} onOpen={onOpen}>
      <Figure
        level={3}
        title="Results at each stop"
        lede="How many rows of impact point at each row of roles."
        note="A count of rows, not of weight: the most recent work is on file in the most detail."
        table={{
          columns: ['Organization', { label: 'Results', align: 'end' }],
          rows: rows.map((row) => [row.org, row.results]),
        }}
      >
        <div className="rec-stops">
          <BarList data={rows.map((row) => ({ label: row.org, value: row.results }))} thick={12} />
        </div>
      </Figure>
    </View>
  );
}

// One row of filter chips. Every value keeps its place whatever the other
// filter says; a value the other filter leaves nothing in cannot be pressed.
function Filter({ id, label, values, counts, chosen, onChoose }) {
  const all = values.reduce((sum, value) => sum + (counts.get(value) ?? 0), 0);
  return (
    <div className="rec-filter">
      <span className="rec-saved-label" id={id}>
        {label}
      </span>
      <div className="rec-area-chips" role="group" aria-labelledby={id}>
        <button type="button" className="rec-chip" aria-pressed={chosen === null} onClick={() => onChoose(null)}>
          All <span>{all}</span>
        </button>
        {values.map((value) => {
          const count = counts.get(value) ?? 0;
          return (
            <button
              key={value}
              type="button"
              className="rec-chip"
              aria-pressed={chosen === value}
              disabled={count === 0}
              onClick={() => onChoose(value)}
            >
              {value} <span>{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ResultsView({ onOpen }) {
  const [area, setArea] = useState(null);
  const [org, setOrg] = useState(null);
  const [unfolded, setUnfolded] = useState(false);
  // Every area and every organisation, in the order of the whole table.
  const areas = useRows(tallyQuery('area', null, null));
  const orgs = useRows(tallyQuery('org', null, null));
  // What each holds once the other filter is on.
  const inArea = useRows(tallyQuery('area', null, org));
  const atOrg = useRows(tallyQuery('org', area, null));
  const sql = resultsQuery(area, org);
  const rows = useRows(sql);
  const total = areas.reduce((sum, entry) => sum + entry.results, 0);
  // Two rows past the fold are not worth a button.
  const folds = rows.length > FOLD + 2;
  const shown = folds && !unfolded ? rows.slice(0, FOLD) : rows;
  const choose = (set) => (value) => {
    set(value);
    setUnfolded(false);
  };
  return (
    <View slot="results" name="Every result on file" sql={sql} onOpen={onOpen}>
      <h3 className="rec-view-title">Every result on file</h3>
      <p className="rec-view-lede">
        {rows.length} of {total} rows of impact, each joined to the organization it belongs to.
      </p>
      <div className="rec-filters">
        <Filter
          id="rec-filter-area"
          label="Area"
          values={areas.map((entry) => entry.area)}
          counts={new Map(inArea.map((entry) => [entry.area, entry.results]))}
          chosen={area}
          onChoose={choose(setArea)}
        />
        <Filter
          id="rec-filter-org"
          label="Organization"
          values={orgs.map((entry) => entry.org)}
          counts={new Map(atOrg.map((entry) => [entry.org, entry.results]))}
          chosen={org}
          onChoose={choose(setOrg)}
        />
      </div>
      <table className="rec-results">
        <thead>
          <tr>
            <th scope="col">Area</th>
            <th scope="col">What</th>
            <th scope="col">Result</th>
            <th scope="col">Organization</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={`${row.org}:${row.what}`}>
              <td>
                <span className="rec-area">{row.area}</span>
              </td>
              <th scope="row">{row.what}</th>
              <td>{row.result}</td>
              <td>{row.org}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {folds && (
        <button
          type="button"
          className="rec-link rec-results-more"
          aria-expanded={unfolded}
          onClick={() => setUnfolded((value) => !value)}
        >
          {unfolded ? `Show the first ${FOLD} only` : `Show all ${rows.length}`}
        </button>
      )}
    </View>
  );
}

function TestimonialsView({ onOpen }) {
  const rows = useRows(VIEWS.testimonials);
  const quotes = useMemo(() => rows.map((row) => ({ ...row, role: `${row.title} · ${row.org}` })), [rows]);
  return (
    <View slot="testimonials" name="Recommendations" sql={VIEWS.testimonials} onOpen={onOpen}>
      <h3 className="rec-view-title">Recommendations</h3>
      <p className="rec-view-lede">Word for word, as they were written.</p>
      <Quotes rows={quotes} />
    </View>
  );
}

export default function Views({ onOpen, now }) {
  return (
    <div className="rec-view-grid">
      <TimelineView onOpen={onOpen} now={now} />
      <SkillsView onOpen={onOpen} />
      <PairsView onOpen={onOpen} />
      <StopsView onOpen={onOpen} />
      <CredentialsView onOpen={onOpen} />
      <ResultsView onOpen={onOpen} />
      <TestimonialsView onOpen={onOpen} />
    </div>
  );
}
