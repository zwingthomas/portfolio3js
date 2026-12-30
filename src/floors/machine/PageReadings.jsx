import { useBuilding } from '../../building/context.js';
import { FLOORS } from '../../building/floors.js';
import { BarList, Figure, StackedBar } from '../../shared/charts.jsx';
import Fold from './Fold.jsx';
import Table from './Table.jsx';
import { ArrowIcon, ExternalIcon } from './icons.jsx';
import { METRICS_FILES, label, layOut, metricsUrl, usePublishedMetrics } from './metrics.js';
import { KIND_NAMES, milliseconds, size, summarise, useLoadTimings, useResources } from './telemetry.js';

const LARGEST = 8;
// The size at which browsers stop adding to the list, unless a page asks for more.
const BROWSER_KEEPS = 250;

const HOW = { navigate: 'a fresh load', reload: 'a reload', back_forward: 'Back or Forward', prerender: 'a page the browser prepared ahead' };

const FILE_COLUMNS = [
  { label: 'File', head: true, className: 'mr-cell-path' },
  { label: 'Kind', className: 'mr-cell-kind' },
  { label: 'Size', end: true, className: 'mr-cell-time' },
  { label: 'Over the network', end: true, className: 'mr-cell-time' },
  { label: 'Took', end: true, className: 'mr-cell-time' },
];

const fileRows = (files) =>
  files.map((file, index) => ({
    key: `${file.path}-${index}`,
    cells: [
      <span key="path">{file.path}</span>,
      KIND_NAMES[file.kind].replace(/s$/, ''),
      file.size > 0 ? size(file.size) : 'not reported',
      file.transferred > 0 ? size(file.transferred) : 'from cache',
      milliseconds(file.ms),
    ],
  }));

function Loaded({ active }) {
  const files = useResources(active);
  if (!files) return <p className="mr-note">This browser keeps no list of what a page has loaded, so there is nothing to show here.</p>;
  const totals = summarise(files);
  const bySize = [...files].sort((a, b) => b.size - a.size);
  return (
    <>
      <div className="mr-panel">
        <p className="mr-panel-title">
          {totals.files} files, {size(totals.size)} unpacked
        </p>
        {totals.size > 0 && (
          <StackedBar
            segments={totals.kinds.map((group) => ({ label: `${KIND_NAMES[group.kind]} (${group.files})`, value: group.size }))}
            format={size}
            thick={14}
          />
        )}
        <p className="mr-fineprint">
          {totals.transferred > 0
            ? `${size(totals.transferred)} of that crossed the network on this visit; the rest was already in the browser’s cache.`
            : 'None of it crossed the network on this visit: it was all in the browser’s cache.'}
          {totals.unsized > 0 && ` ${totals.unsized} of the files came without a size.`}
          {files.length >= BROWSER_KEEPS && ` A browser keeps the first ${BROWSER_KEEPS} entries of this list, and this page has loaded at least that many.`}
        </p>
      </div>
      <div className="mr-panel mr-panel-table mr-gap">
        <Table className="mr-loaded" columns={FILE_COLUMNS} rows={fileRows(bySize.slice(0, LARGEST))} />
        {files.length > LARGEST && (
          <Fold title={`All ${files.length} files, largest first`}>
            {() => <Table className="mr-loaded" columns={FILE_COLUMNS} rows={fileRows(bySize)} />}
          </Fold>
        )}
      </div>
    </>
  );
}

function Timings({ active }) {
  const timings = useLoadTimings(active);
  if (!timings || timings.steps.length === 0) {
    return <p className="mr-note">This browser does not report how the page loaded.</p>;
  }
  return (
    <>
      <dl className="mr-facts mr-timings">
        {timings.steps.map(([name, at]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{milliseconds(at)}</dd>
          </div>
        ))}
      </dl>
      <p className="mr-fineprint">
        Counted from the moment the browser asked for the page{HOW[timings.how] ? `, which arrived by ${HOW[timings.how]}` : ''}.
      </p>
    </>
  );
}

const when = (iso) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? String(iso) : date.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
};
const zipped = (part) => (part ? `${size(part.gzip)} gzipped` : 'none');
const count = (number) => (typeof number === 'number' ? number.toLocaleString('en-US') : 'not reported');

// metrics.json as the build script writes it (its header comment gives the
// shape; `schema` is 1). Every number in it was measured from the build.
function Build({ data }) {
  const { build = {}, bundle = {}, source, tests, journal } = data;
  const floors = Array.isArray(data.floors) ? data.floors : [];
  const history = Array.isArray(data.history) ? data.history : [];
  const weight = (floor) => ['js', 'css', 'figure'].reduce((sum, part) => sum + (floor[part] ? floor[part].gzip : 0), 0);
  const facts = [
    ['Built', build.at ? `${when(build.at)}, your time` : 'not reported'],
    ['Commit', build.commit ? `${build.commit}${build.branch ? ` on ${build.branch}` : ''}` : 'not reported'],
    ['Bundle', bundle.files ? `${count(bundle.files)} files, ${size(bundle.bytes)}` : 'not reported'],
    ['First load', bundle.entry ? `${zipped(bundle.entry)}: what a first visit runs before any floor` : 'not reported'],
    ['three.js', bundle.three ? `${zipped(bundle.three)}, fetched when the first 3D figure is set up; the cab’s clock is one` : 'not reported'],
    ['Source', source ? `${count(source.files)} files, ${count(source.lines)} lines` : 'not reported'],
    ['Tests', tests ? `${count(tests.pass)} of ${count(tests.tests)} passing, in ${count(tests.files)} files` : 'not run for this build'],
    ['Journal', journal ? `${count(journal.posts)} ${journal.posts === 1 ? 'post' : 'posts'}${journal.latest ? `, the latest “${journal.latest.title}”` : ''}` : 'not reported'],
  ];
  return (
    <>
      <dl className="mr-facts mr-build mr-gap">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {floors.length > 0 && (
        <div className="mr-panel mr-gap">
          <Figure
            className="mr-figure"
            level={4}
            title="What each floor weighs"
            lede="Its page script, stylesheet and figure together, gzipped. A visit downloads only the floors it stops at."
            table={{
              columns: ['Floor', { label: 'Script', align: 'end' }, { label: 'Stylesheet', align: 'end' }, { label: 'Figure', align: 'end' }, { label: 'Together', align: 'end' }],
              rows: floors.map((floor) => [
                `${floor.key} · ${floor.name}`,
                floor.js ? size(floor.js.gzip) : 'none',
                floor.css ? size(floor.css.gzip) : 'none',
                floor.figure ? size(floor.figure.gzip) : 'none',
                size(weight(floor)),
              ]),
            }}
          >
            <BarList data={floors.map((floor) => ({ label: `${floor.key} · ${floor.name}`, value: weight(floor) }))} format={size} thick={10} />
          </Figure>
        </div>
      )}
      {history.length > 1 && (
        <div className="mr-panel mr-panel-table mr-gap">
          <Table
            className="mr-published"
            columns={[
              { label: 'Build', head: true, className: 'mr-cell-time' },
              { label: 'Commit', className: 'mr-cell-time' },
              { label: 'Files', end: true, className: 'mr-cell-time' },
              { label: 'Size', end: true, className: 'mr-cell-time' },
              { label: 'Scripts, gzipped', end: true, className: 'mr-cell-time' },
            ]}
            rows={history.slice(0, 6).map((entry, index) => ({
              key: `${entry.at}-${index}`,
              cells: [when(entry.at), entry.commit, count(entry.files), size(entry.bytes), size(entry.jsGzip)],
            }))}
          />
          {history.length > 6 && <p className="mr-table-more">And {history.length - 6} earlier builds in the file.</p>}
        </div>
      )}
      <p className="mr-fineprint">
        Every number here was measured from the build by <code>scripts/build-metrics.mjs</code>; none is typed in by hand.
      </p>
    </>
  );
}

function Published({ active }) {
  const { ride } = useBuilding();
  const metrics = usePublishedMetrics(active);
  const contact = FLOORS.find((floor) => floor.slug === 'contact');
  const known = metrics.status === 'ready' && metrics.data.schema === 1;
  // A file in a shape this floor has not met is still laid out, as it comes.
  const groups = metrics.status === 'ready' && !known ? layOut(metrics.data) : [];
  return (
    <>
      {metrics.status === 'idle' && <p className="mr-note">Fetched when you step into the room.</p>}
      {metrics.status === 'loading' && <p className="mr-note">Fetching metrics.json…</p>}
      {metrics.status === 'failed' && (
        <p className="mr-note">The request for metrics.json did not get through. Nothing else on this floor depends on it.</p>
      )}
      {metrics.status === 'missing' && (
        <p className="mr-note">
          {import.meta.env.DEV
            ? 'This is a development server, and it has no metrics.json: the production build is what writes that file, beside index.html.'
            : 'This build did not publish a metrics.json.'}
        </p>
      )}
      {known && <Build data={metrics.data} />}
      {metrics.status === 'ready' && !known && groups.length === 0 && (
        <p className="mr-note">metrics.json is there, but holds nothing this floor can lay out as a table.</p>
      )}
      {/* Two groups, or two columns, can read the same once their names are put
          into words, so each is told apart by the name the file gives it. */}
      {groups.map((group) =>
        group.columns ? (
          <div className="mr-panel mr-panel-table mr-gap" key={group.id}>
            <Table
              className="mr-published"
              columns={group.columns.map((name, index) => ({
                key: name,
                label: label(name),
                head: index === 0,
                end: index > 0 && /^[\d.,]/.test(group.rows[0][index]),
              }))}
              rows={group.rows.map((cells, index) => ({ key: `${group.id}-${index}`, cells }))}
            />
            {group.more > 0 && <p className="mr-table-more">And {group.more} more in the file.</p>}
          </div>
        ) : (
          <dl className="mr-facts mr-gap" key={group.id}>
            {group.rows.map((row) => (
              <div key={row.key}>
                <dt>{label(row.key)}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        ),
      )}
      <p className="mr-endpoints">
        {METRICS_FILES.map((file) =>
          metrics.status === 'ready' ? (
            <a key={file} href={metricsUrl(file)} target="_blank" rel="noreferrer">
              {file}
              <ExternalIcon />
            </a>
          ) : (
            <code key={file}>{file}</code>
          ),
        )}
        {contact && (
          <button type="button" className="mr-link" onClick={() => ride(contact.slug)}>
            How to subscribe: floor {contact.key}, {contact.name}
            <ArrowIcon />
          </button>
        )}
      </p>
    </>
  );
}

// The readings on the wall, in full: what the page has loaded, how it loaded,
// and what the build published about itself.
export default function PageReadings({ active }) {
  return (
    <>
      <h3 className="mr-sub">Files this page has loaded</h3>
      <Loaded active={active} />
      <h3 className="mr-sub">How it loaded</h3>
      <Timings active={active} />
      <h3 className="mr-sub">What the build published</h3>
      <Published active={active} />
    </>
  );
}
