import { BarList, DataTable, Figure, Legend, SERIES } from '../../shared/charts.jsx';
import { BUNDLE, CHECKED, CONTEXT, COUNTS, EXAMPLES, PLACES, PLATFORMS, RISE, RULE, SITE, placeById } from './facts.js';
import { WHOLE, money, percent, split } from './money.js';

const END = { align: 'end' };
const span = (range, tell = money) => range.map(tell).join(' to ');
const estimate = (range) => range.map((cents) => split(cents, RULE).pay);

// ---------- the ladder ----------

function Ladder({ cents, placeId }) {
  const picked = placeById(placeId);
  return (
    <Figure
      level={3}
      className="s7-figure"
      title="The first five clients pay less"
      lede="And keep that rate for as long as they stay. Everyone after pays 77.77%."
      note={`Share of the bill each place pays. The dollar figures are example arithmetic on ${money(cents)}, the amount in the calculator, not a quote.`}
      table={{
        className: 's7-table-names',
        caption: `Each place in line, worked out on ${money(cents)}`,
        columns: ['Place', { label: 'Pays', ...END }, { label: `Of ${money(cents)}`, ...END }, { label: 'Keeps', ...END }],
        rows: PLACES.map((place) => {
          const { pay, keep } = split(cents, place.share);
          return [place.who, percent(place.share), money(pay), money(keep)];
        }),
      }}
    >
      <BarList
        data={PLACES.map((place) => ({
          label: place.who,
          value: place.share,
          detail: `${money(split(cents, place.share).pay)}${place.id === picked.id ? ', your pick' : ''}`,
          tip: `${place.who} pays ${percent(place.share)}: ${money(split(cents, place.share).pay)} of ${money(cents)}`,
        }))}
        max={WHOLE}
        format={percent}
        label={PLACES.map((place) => `${place.who} pays ${percent(place.share)}`).join(', ')}
      />
    </Figure>
  );
}

// ---------- the site's own table ----------

function Examples({ cents, placeId, onChange }) {
  const picked = placeById(placeId);
  const mine = split(cents, picked.share);
  return (
    <Figure
      level={3}
      className="s7-figure"
      title="The arithmetic, on five bills"
      lede="The rows of the pricing table on the business’s site. You pay 77.77% and keep 22.23%."
      note="Rounded to the cent. Example arithmetic, not a quote."
    >
      <DataTable
        caption="What a venue pays now, pays with Seventy7Seventy7, and keeps"
        columns={['You pay now', { label: 'With us', ...END }, { label: 'You keep', ...END }]}
        rows={EXAMPLES.map((amount) => {
          const { pay, keep } = split(amount, RULE);
          return [money(amount), money(pay), money(keep)];
        })}
      />
      <p className="s7-mine">
        <span>
          Yours, from the calculator{picked.share === RULE ? '' : ` (${picked.who.toLowerCase()}, ${percent(picked.share)})`}:{' '}
          <b>{money(cents)}</b> now, <b>{money(mine.pay)}</b> with Seventy7Seventy7, <b>{money(mine.keep)}</b> kept.
        </span>
        <button type="button" className="s7-link" onClick={onChange}>
          Change the amount
        </button>
      </p>
    </Figure>
  );
}

// ---------- what a website costs today ----------

// The axis runs to $500 a month: the top of every range the site gives.
const TOP = 50000;
const TICKS = [0, 10000, 20000, 30000, 40000, 50000];
const along = (cents) => `${(cents / TOP) * 100}%`;

// One mark: a dot for a single price, a bar for a range of them.
function Mark({ range, series, tip }) {
  const [low, high = low] = range;
  const style = { left: along(low), width: high > low ? along(high - low) : undefined, background: SERIES[series] };
  return <span className="s7-cost-mark" data-kind={high > low ? 'range' : 'point'} data-tip={tip} style={style} />;
}

function CostChart() {
  const rows = [
    ...CONTEXT.map((entry) => ({ ...entry, name: entry.label, now: entry.range })),
    ...PLATFORMS.map((entry) => ({ ...entry, detail: entry.plan, now: entry.list, then: estimate(entry.list) })),
  ];
  const summary = rows
    .map((row) => `${row.name}, ${row.detail}: ${span(row.now)}${row.then ? `, ${span(row.then)} at 77.77%` : ''}`)
    .join('. ');
  return (
    <div className="s7-cost">
      <Legend
        items={[
          { label: 'Price today', color: SERIES[0] },
          { label: '77.77% of it', color: SERIES[1] },
        ]}
      />
      <div className="s7-cost-plot" role="img" aria-label={summary}>
        <div className="s7-cost-grid" aria-hidden="true">
          {TICKS.map((tick) => (
            <i key={tick} style={{ left: along(tick) }} />
          ))}
        </div>
        {rows.map((row) => (
          <div className="s7-cost-row" key={row.id} data-pair={row.then ? '' : undefined}>
            <p className="s7-cost-name">
              {row.name}
              <small>{row.detail}</small>
            </p>
            <div className="s7-cost-track" aria-hidden="true">
              <Mark range={row.now} series={0} tip={`${row.name}, ${row.detail}: ${span(row.now)}`} />
              {row.then && <Mark range={row.then} series={1} tip={`${row.name} at 77.77%: ${span(row.then)}, an estimate`} />}
            </div>
            <p className="s7-cost-value" aria-hidden="true">
              {span(row.now, (cents) => money(cents).replace('.00', ''))}
              {row.then && <b>{span(row.then)}</b>}
            </p>
          </div>
        ))}
        <div className="s7-cost-axis" aria-hidden="true">
          {TICKS.map((tick) => (
            <span key={tick} style={{ left: along(tick) }}>
              {money(tick).replace('.00', '')}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Costs() {
  return (
    <Figure
      level={3}
      className="s7-figure s7-figure-wide"
      title="What a venue’s website costs today"
      lede="Dollars a month. Where the business’s site works out 77.77% of a list price, that is drawn beside it."
      note={
        <>
          <span className="s7-note-line">
            <b>Estimates, not quotes. Your own bills decide your price.</b> {BUNDLE}
          </span>
          <span className="s7-note-line">
            Sources, as the business’s site gives them: {CONTEXT[0].source} for what upkeep commonly costs; the list
            prices of Popmenu, SpotHopper and Owner, checked {CHECKED}, SpotHopper’s from a third-party tracker.{' '}
            {RISE.text.replace(/\.$/, '')} ({RISE.source}).{' '}
            <a className="s7-link" href={SITE} target="_blank" rel="noreferrer">
              seventy7seventy7.com
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </span>
        </>
      }
      table={{
        className: 's7-table-names s7-table-sources',
        caption: 'Monthly prices today, and 77.77% of them where the business’s site gives an estimate',
        columns: ['What', { label: 'Today', ...END }, { label: 'At 77.77%', ...END }, 'Source'],
        rows: [
          ...CONTEXT.map((entry) => [`${entry.label}, ${entry.detail}`, span(entry.range), 'not estimated', entry.source]),
          ...PLATFORMS.map((entry) => [`${entry.name}, ${entry.plan}`, span(entry.list), span(estimate(entry.list)), entry.source]),
        ],
      }}
    >
      <CostChart />
    </Figure>
  );
}

// The rate card itself: every table behind the calculator, with its sources.
export default function Numbers({ cents, placeId, onChange }) {
  return (
    <div className="s7-numbers">
      <Examples cents={cents} placeId={placeId} onChange={onChange} />
      <Ladder cents={cents} placeId={placeId} />
      <Costs />
      <div className="s7-counts">
        <h3>What counts as what you pay now</h3>
        <p>{COUNTS.counted}</p>
        <p>{COUNTS.not}</p>
      </div>
    </div>
  );
}
