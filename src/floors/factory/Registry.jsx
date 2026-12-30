import { useEffect, useMemo, useRef, useState } from 'react';
import { BarList, DataTable, Figure, Meter, StackedBar, StatRow, StatTile, Status } from '../../shared/charts.jsx';
import Code from '../../shared/Code.jsx';
import { useBuilding } from '../../building/context.js';
import { useReducedMotion } from '../../shared/hooks.js';
import { GALLERY } from '../../content/gallery.js';
import { GUARD_EXCERPT, HUMAN_QUEUE, KINDS, RATCHET, SYSTEMS, WATCHDOG } from './data.js';
import { Arrow, KindTag, MarkBars, RunsTable } from './parts.jsx';

const NUMBER = new Intl.NumberFormat('en-US');
const FILTERS = [['all', 'All'], ...Object.entries(KINDS)];

// What the curated gallery holds for a system: the project's icon, and the
// shots chosen for it (data.js says which, and what each one is).
function picturesOf(system) {
  const project = system.gallery ? GALLERY[system.gallery.project] : null;
  if (!project) return { icon: null, shots: [] };
  return {
    icon: project.icon || null,
    shots: system.gallery.shots.map((index) => project.shots[index]).filter(Boolean),
  };
}
const WITH_FIGURES = new Set(['traxy-loop', 'zubie-harness', 'site-loop', 'packs', 'dstbh']);

const ratchetTable = (rows) => ({
  columns: ['Suite', { label: 'At the start', align: 'end' }, { label: 'Latest count', align: 'end' }],
  rows: rows.map((row) => [row.label, NUMBER.format(row.start), NUMBER.format(row.end)]),
});

const EXIT_CODES = {
  columns: [{ label: 'Exit' }, 'Meaning'],
  rows: [
    ['0', 'Build and lint both passed. The tree is green.'],
    ['1', 'The build failed.'],
    ['2', 'Lint failed.'],
    ['3', 'Both failed.'],
    ['64', 'Unknown subcommand.'],
  ],
};

// The figures that belong to one system. Only measured numbers.
function Figures({ system }) {
  switch (system.id) {
    case 'traxy-loop':
      return (
        <>
          <Figure level={3} title="Productive ledger rows" lede="Rows in the loop’s ledger that produced work.">
            <Meter
              value={3498}
              max={4633}
              label="Productive ledger rows"
              format={(value, max) => `${NUMBER.format(value)} of ${NUMBER.format(max)}`}
            />
          </Figure>
          <Figure level={3}
            title="Unit and API tests"
            lede="Tests in each suite when the loop started, and at the latest count."
            table={ratchetTable(RATCHET.large)}
          >
            <MarkBars rows={RATCHET.large} label="pytest grew from 2,049 to 7,008 tests; jest from 0 to 4,967" />
          </Figure>
          <Figure level={3}
            title="Device and end-to-end tests"
            lede="Its own chart, on its own scale: these suites count in tens, not thousands."
            table={ratchetTable(RATCHET.small)}
          >
            <MarkBars rows={RATCHET.small} label="Maestro grew from 0 to 90 flows; end-to-end from 5 to 35" />
          </Figure>
          <Figure level={3}
            title="Watchdog script, in lines"
            lede="The supervisor script at three points in the loop’s life."
            table={{
              columns: ['Snapshot', { label: 'Lines', align: 'end' }],
              rows: WATCHDOG.map((row) => [row.label, row.value]),
            }}
          >
            <BarList data={WATCHDOG} />
          </Figure>
        </>
      );
    case 'zubie-harness':
      return (
        <Figure level={3}
          title="What is in the harness"
          lede="Components by count."
          table={{
            columns: ['Component', { label: 'Count', align: 'end' }],
            rows: system.parts.map((row) => [row.label, row.value]),
          }}
        >
          <BarList data={system.parts} />
        </Figure>
      );
    case 'site-loop':
      return (
        <>
          <div className="fx-excerpt">
            <Code title="scripts/build-guard.sh, trimmed">{GUARD_EXCERPT}</Code>
            <DataTable {...EXIT_CODES} caption="The gate answers with one number." />
          </div>
          <p className="fx-caveat">
            <Status tone="serious">What went wrong</Status>
            {system.caveat}
          </p>
        </>
      );
    case 'packs':
      return (
        <Figure level={3}
          title="Human queue, first pack"
          lede="136 questions that needed a person. The loop kept working while they waited."
          table={{
            columns: ['State', { label: 'Entries', align: 'end' }],
            rows: HUMAN_QUEUE.map((row) => [row.label, row.value]),
          }}
        >
          <StackedBar segments={HUMAN_QUEUE} />
        </Figure>
      );
    case 'dstbh':
      return (
        <Figure level={3}
          title="Releases by maturity"
          lede="0.1.0 on 28 November to 0.14.0 on 23 December 2026."
          table={{
            columns: ['Maturity', { label: 'Releases', align: 'end' }],
            rows: system.maturity.map((row) => [row.label, row.value]),
          }}
        >
          <StackedBar segments={system.maturity} />
        </Figure>
      );
    default:
      return null;
  }
}

function sortRows(rows, sort) {
  const sign = sort.direction === 'asc' ? 1 : -1;
  const key = (system) =>
    sort.by === 'name' ? system.name.toLowerCase() : sort.by === 'kind' ? KINDS[system.kind] : system.started;
  return [...rows].sort((a, b) => {
    // A row with nothing to sort on (a withheld date) always goes last.
    if (!key(a) || !key(b)) return key(a) ? -1 : key(b) ? 1 : 0;
    return key(a).localeCompare(key(b)) * sign || a.name.localeCompare(b.name);
  });
}

export default function Registry() {
  const { rest, open, ride } = useBuilding();
  const reduced = useReducedMotion();
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState({ by: 'started', direction: 'asc' });
  const detail = useRef(null);
  const asked = SYSTEMS.some((entry) => entry.id === rest[1]);
  const system = SYSTEMS.find((entry) => entry.id === (asked ? rest[1] : SYSTEMS[0].id));
  const { icon, shots } = picturesOf(system);
  // An address that names a system the registry does not hold.
  const unknown = rest[1] && !asked ? String(rest[1]).slice(0, 48) : null;

  const rows = useMemo(
    () => sortRows(SYSTEMS.filter((entry) => filter === 'all' || entry.kind === filter), sort),
    [filter, sort],
  );

  const reveal = (smooth) => {
    requestAnimationFrame(() => {
      if (detail.current) {
        detail.current.scrollIntoView({ behavior: smooth && !reduced ? 'smooth' : 'auto', block: 'start' });
      }
    });
  };

  // Arriving with a system already named in the address: show its panel.
  const arriving = useRef(asked);
  useEffect(() => {
    if (!arriving.current) return undefined;
    const timer = setTimeout(() => {
      arriving.current = false;
      if (detail.current) detail.current.scrollIntoView({ block: 'start' });
    }, 80);
    return () => clearTimeout(timer);
  }, []);

  const select = (id) => {
    open('registry', id);
    reveal(true);
  };

  // A filter that hides the open system opens the first one it shows instead.
  const choose = (kind) => {
    setFilter(kind);
    const shown = sortRows(SYSTEMS.filter((entry) => kind === 'all' || entry.kind === kind), sort);
    if (!shown.some((entry) => entry.id === system.id)) open('registry', shown[0].id);
  };

  const onSort = (by) =>
    setSort((current) => ({
      by,
      direction: current.by === by && current.direction === 'asc' ? 'desc' : 'asc',
    }));

  return (
    <>
      <section className="fx-card fx-runs" aria-labelledby="fx-registry-title">
        <header className="fx-card-head">
          <h2 id="fx-registry-title">Registry</h2>
          <span className="fx-count">
            {rows.length} of {SYSTEMS.length}
          </span>
          <div className="fx-filters" role="group" aria-label="Filter by kind">
            {FILTERS.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => choose(id)}>
                {label}
                <span>{id === 'all' ? SYSTEMS.length : SYSTEMS.filter((entry) => entry.kind === id).length}</span>
              </button>
            ))}
          </div>
        </header>
        <RunsTable
          rows={rows}
          selected={system.id}
          onOpen={select}
          sort={sort}
          onSort={onSort}
          label="Harnesses, orchestrators and factories. Choose one to see its detail."
        />
      </section>

      <section className="fx-card fx-detail" ref={detail} aria-labelledby="fx-detail-title">
        {unknown && (
          <p className="fx-notice" role="status">
            <Status tone="warning">Not in the registry</Status>
            <span>
              There is no system at <code>registry/{unknown}</code>. This is the first one instead.
            </span>
          </p>
        )}
        <header className="fx-detail-head" data-icon={icon ? '' : undefined}>
          {icon && <img className="fx-detail-icon" src={icon.src} alt={icon.alt} width="44" height="44" />}
          <h2 id="fx-detail-title">{system.name}</h2>
          <p className="fx-detail-meta">
            <KindTag kind={system.kind} />
            <Status tone={system.status.tone}>{system.status.label}</Status>
            {system.startedLabel && <span>Started: {system.startedLabel}</span>}
            <span className="fx-detail-id">registry/{system.id}</span>
          </p>
        </header>

        <p className="fx-flow">
          <span>
            <b>Takes in</b>
            {system.takes}
          </span>
          <Arrow />
          <span>
            <b>Puts out</b>
            {system.gives}
          </span>
        </p>

        <p className="fx-detail-summary">{system.summary}</p>

        {shots.length > 0 && (
          <figure className="fx-shots">
            <div className="fx-shots-row">
              {shots.map((shot) => (
                <img
                  key={shot.src}
                  src={shot.src}
                  alt={shot.alt}
                  width={shot.width}
                  height={shot.height}
                  loading="lazy"
                  decoding="async"
                  style={{ '--ratio': shot.width / shot.height }}
                />
              ))}
            </div>
            <figcaption>
              <strong>{system.gallery.lead}</strong> From the left. {shots.map((shot) => shot.caption).join(' ')}
            </figcaption>
          </figure>
        )}

        {system.tiles && (
          <StatRow className="fx-detail-tiles">
            {system.tiles.map((tile) => (
              <StatTile key={tile.label} {...tile} />
            ))}
          </StatRow>
        )}

        <div className="fx-detail-grid" data-solo={WITH_FIGURES.has(system.id) ? undefined : ''}>
          <div className="fx-config">
            <h3>Config</h3>
            <dl>
              {system.config.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="fx-detail-links">
              {system.ride && (
                <button type="button" className="fx-button" onClick={() => ride(system.ride.slug)}>
                  {system.ride.label} <Arrow />
                </button>
              )}
              {system.tab && (
                <button type="button" className="fx-button" onClick={() => open(system.tab.id)}>
                  {system.tab.label} <Arrow />
                </button>
              )}
              {system.links &&
                system.links.map((link) => (
                  <a key={link.href} className="fx-file-link" href={link.href} target="_blank" rel="noreferrer">
                    {link.label}
                  </a>
                ))}
            </div>
          </div>
          {WITH_FIGURES.has(system.id) && (
            <div className="fx-detail-figures">
              <Figures system={system} />
            </div>
          )}
        </div>
      </section>
    </>
  );
}
