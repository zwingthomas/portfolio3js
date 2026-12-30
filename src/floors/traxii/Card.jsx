import { DataTable, Figure, StackedBar, StatTile } from '../../shared/charts.jsx';
import { useBuilding } from '../../building/context.js';
import { AS_OF, CHANNELS, DECEMBER_BUILD, FIGURES, HOW_IT_WORKS, PARTS, RAILS, WINDOW } from './data.js';
import { APP_BOARDS, APP_SHOTS } from './gallery.js';
import { Icon, LinkButton } from './parts.jsx';

const ratioOf = (shot) => (shot.width && shot.height ? shot.width / shot.height : 1);

// Real pictures from the building's gallery, when it has any for this
// project. Each keeps its own proportions and carries the gallery's own
// caption, which says what the picture is. A wide first picture leads at the
// full width of the column; the rest follow in a row.
function Shots({ shots }) {
  const led = shots.length !== 2 && ratioOf(shots[0]) >= 1.1;
  const rest = shots.length - (led ? 1 : 0);
  const columns = rest === 4 ? 2 : Math.max(1, Math.min(3, rest));
  return (
    <div className="tx-shots" style={{ '--tx-shot-columns': columns }}>
      {shots.map((shot, index) => (
        <figure key={shot.src} className="tx-shot" data-lead={led && index === 0 ? true : undefined}>
          <img
            src={shot.src}
            alt={shot.alt || shot.caption || ''}
            width={shot.width}
            height={shot.height}
            style={{ aspectRatio: ratioOf(shot) }}
            loading={index === 0 ? 'eager' : 'lazy'}
            decoding="async"
          />
          {shot.caption && <figcaption>{shot.caption}</figcaption>}
        </figure>
      ))}
    </div>
  );
}

// The Card tab: a short account on the left, the numbers on the right. It
// shows before it tells: real pictures and what the loop has built come ahead
// of how it works, and the longer story is in the Docs tab. On a narrow screen it is one
// column, and the key figures come straight after the opening paragraph, once
// the reader knows what they count.
export default function Card({ onRequest }) {
  const { open, ride } = useBuilding();
  const missed = WINDOW.total - WINDOW.landed;

  return (
    <article className="tx-card-grid">
      <div className="tx-prose tx-card-open">
        <p className="tx-lede">
          Two things under one name: a harness that runs coding agents unattended and decides for itself whether
          their work lands, and the iPhone and Android app that harness is building. I designed the loop and I
          operate it. It repeats; what its gate lets through is the difference.
        </p>
      </div>

      <div className="tx-prose tx-card-main">
        {APP_BOARDS.length > 0 && (
          <>
            <h2>Design boards</h2>
            <Shots shots={APP_BOARDS} />
          </>
        )}

        <h2>What it has built</h2>
        {APP_SHOTS.length > 0 && <Shots shots={APP_SHOTS} />}
        <dl className="tx-roles">
          <div>
            <dt>The app</dt>
            <dd>
              The December build has:
              <ul className="tx-list">
                {DECEMBER_BUILD.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt>The RDL toolchain</dt>
            <dd>
              End to end: authoring tools in Rust, a compiler on the server, and a bytecode virtual machine in each of
              TypeScript, Swift and Kotlin, all three held to the same fixtures.
            </dd>
          </div>
          <div>
            <dt>Its own test hosts</dt>
            <dd>
              Hosts that drive an iOS simulator and an Android emulator, so it can run the native suites without me.
            </dd>
          </div>
        </dl>

        <h2>How it works</h2>
        <ol className="tx-steps">
          {HOW_IT_WORKS.map((step) => (
            <li key={step.doc}>
              <p>{step.text}</p>
              <LinkButton onClick={() => open('docs', step.doc)}>{step.link}</LinkButton>
            </li>
          ))}
        </ol>
        <p className="tx-try">
          <button type="button" className="tx-btn" onClick={() => open('runs')}>
            <Icon name="step" />
            Ride one task through the loop
          </button>
        </p>

        <h2>Intended use</h2>
        <dl className="tx-roles">
          <div>
            <dt>The app</dt>
            <dd>
              For the people testing it. If you would like to be one of them, the{' '}
              <button type="button" className="tx-inline" onClick={() => open('testflight')}>
                TestFlight tab
              </button>{' '}
              is the way in.
            </dd>
          </div>
          <div>
            <dt>The harness</dt>
            <dd>
              Built for one operator and one codebase. It is not a framework you can install, and its repositories
              are private.
            </dd>
          </div>
          <div>
            <dt>The method</dt>
            <dd>
              What carries over to other projects: a supervisor that owns the gate, tasks as typed rows, a fresh
              agent every cycle. The{' '}
              <button type="button" className="tx-inline" onClick={() => ride('factory')}>
                Software Factories floor
              </button>{' '}
              covers how I build that for other teams.
            </dd>
          </div>
        </dl>

        <h2>Limitations</h2>
        <ul className="tx-limits">
          <li>
            <b>Pre-release.</b> The app is version 0.1 and is not in a store.
          </li>
          <li>
            <b>One backend.</b> Every build talks to the same one.
          </li>
          <li>
            <b>Internal test builds only.</b> There is no public link to install it.
          </li>
          <li>
            <b>A cycle is an attempt, not a success.</b> More than 14,000 cycles means more than 14,000 attempts. In
            one window of {WINDOW.total} cycles, {WINDOW.landed} carried a landed commit.
          </li>
          <li>
            <b>The repositories are private.</b> This page describes the code. It does not link to it.
          </li>
          <li>
            <b>Nothing pages me.</b> Alerts are ranked and recorded, never sent, so I find out when I look.
          </li>
        </ul>
      </div>

      <div className="tx-rail">
        <aside className="tx-rail-top" aria-label="Key figures">
          <section className="tx-panel">
            <header className="tx-panel-head">
              <h2>Key figures</h2>
              <span>as of {AS_OF}</span>
            </header>
            <div className="tx-figures">
              {FIGURES.map((figure) => (
                <StatTile key={figure.label} {...figure} />
              ))}
            </div>
          </section>
        </aside>

        <aside className="tx-rail-rest" aria-label="Details">
          <section className="tx-panel">
            <Figure
              level={2}
              title={`One window of ${WINDOW.total} cycles`}
              note="One window from the cycle log, not an average. A cycle that lands no commit is not always a failed one: a Director review, for example, changes the board and no code."
              table={{
                columns: ['Cycles in the window', { label: 'Count', align: 'end' }],
                rows: [
                  ['Carried a landed commit', WINDOW.landed],
                  ['Did not', missed],
                ],
              }}
            >
              <StackedBar
                segments={[
                  { label: 'Carried a landed commit', value: WINDOW.landed, color: 'var(--tx-good)' },
                  { label: 'Did not', value: missed, color: 'var(--tx-rest)' },
                ]}
              />
            </Figure>
          </section>

          <section className="tx-panel">
            <header className="tx-panel-head">
              <h2>Rails on every task</h2>
            </header>
            <DataTable
              className="tx-rails"
              columns={['Rail', { label: 'Setting', align: 'end' }]}
              rows={RAILS.map((rail) => [rail.label, rail.value])}
            />
            <LinkButton onClick={() => open('docs', 'supervisor')}>How a cycle can end</LinkButton>
          </section>

          <section className="tx-panel">
            <header className="tx-panel-head">
              <h2>Test builds</h2>
            </header>
            <dl className="tx-defs">
              {CHANNELS.map((channel) => (
                <div key={channel.platform}>
                  <dt>{channel.platform}</dt>
                  <dd>{channel.channel}</dd>
                </div>
              ))}
            </dl>
            <button type="button" className="tx-btn" data-kind="primary" data-wide onClick={onRequest}>
              Request a build
            </button>
          </section>

          <section className="tx-panel">
            <header className="tx-panel-head">
              <h2>Parts</h2>
              <span className="tx-private">
                <Icon name="lock" size={13} />
                private
              </span>
            </header>
            <ul className="tx-parts">
              {PARTS.map((part) => (
                <li key={part.name}>
                  <Icon name={part.kind} />
                  <code>{part.name}</code>
                  <span>{part.about}</span>
                </li>
              ))}
            </ul>
            <p className="tx-panel-note">A map of the project, not a listing. Nothing here is a link.</p>
          </section>
        </aside>
      </div>
    </article>
  );
}
