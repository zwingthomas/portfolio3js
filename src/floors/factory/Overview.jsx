import { Figure } from '../../shared/charts.jsx';
import { useBuilding } from '../../building/context.js';
import { HEADLINES, STEPS, SYSTEMS } from './data.js';
import { Arrow, NextLinks, RunsTable, Scopes, Summary, Timeline } from './parts.jsx';

const TIMELINE_TABLE = {
  columns: ['System', 'Started', 'What changed'],
  rows: SYSTEMS.filter((system) => system.at !== null).map((system) => [
    system.name,
    system.startedLabel,
    system.change,
  ]),
};

export default function Overview() {
  const { open, ride } = useBuilding();
  const openRun = (id) => open('registry', id);
  return (
    <>
      <section className="fx-strip" aria-label="Key figures, each from one system in the registry">
        <Summary items={HEADLINES} onOpen={openRun} />
      </section>

      <section className="fx-card fx-runs" aria-labelledby="fx-runs-title">
        <header className="fx-card-head">
          <h2 id="fx-runs-title">Registry</h2>
          <span className="fx-count">{SYSTEMS.length} systems</span>
          <button type="button" className="fx-textlink fx-card-more" onClick={() => open('registry')}>
            Open the registry <Arrow />
          </button>
        </header>
        <RunsTable rows={SYSTEMS} onOpen={openRun} label="Harnesses, orchestrators and factories" />
      </section>

      <div className="fx-two">
        <section className="fx-card fx-started">
          <Figure level={2}
            title="When each one started"
            lede="June to December 2026. Each system kept what worked in the one before it and added the line beside its name."
            table={TIMELINE_TABLE}
            note="Only systems with a published start date are on this chart. The dates of the factories for other companies are withheld."
          >
            <Timeline onOpen={openRun} />
          </Figure>
        </section>

        <div className="fx-stack">
          <section className="fx-card" aria-labelledby="fx-scopes-title">
            <header className="fx-card-head">
              <h2 id="fx-scopes-title">Three words, three scopes</h2>
            </header>
            <p className="fx-card-lede">Each one contains the one before it. Open any of the three.</p>
            <Scopes />
          </section>

          <section className="fx-card fx-family-card" aria-labelledby="fx-family-title">
            <header className="fx-card-head">
              <h2 id="fx-family-title">The harness family</h2>
              <button type="button" className="fx-textlink fx-card-more" onClick={() => open('method', 'family')}>
                What they share <Arrow />
              </button>
            </header>
            <ul className="fx-flows">
              <li>
                <b>Ticket</b> in <Arrow /> <b>pull request</b> out
              </li>
              <li>
                <b>Alert</b> in <Arrow /> <b>supervised remediation</b> out
              </li>
            </ul>
            <p className="fx-flows-note">
              Runs are made of cycles and operated from the web, where the whole team can see them.
            </p>
          </section>
        </div>
      </div>

      <section className="fx-delivered" aria-labelledby="fx-delivered-title">
        <div className="fx-delivered-text">
          <h2 id="fx-delivered-title">A different factory for each company. The same method every time.</h2>
          <p>
            I have built one of these for several Fortune 500 companies and for several startups. Each one is
            different, because each company’s code, rules and risks are different.
          </p>
          <p className="fx-nda">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3.5 7h9v6.5h-9z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            I do not name those companies here, and I describe that work by its shape only. Every example you
            can open on this floor is one of my own projects.
          </p>
        </div>
        <div className="fx-delivered-steps">
          <ol className="fx-pipeline">
            {STEPS.map((step) => (
              <li key={step.id}>
                <span className="fx-pipeline-step">{step.step}</span>
                <strong>{step.title}</strong>
                <span>{step.line}</span>
              </li>
            ))}
          </ol>
          <button type="button" className="fx-button fx-delivered-more" onClick={() => open('method')}>
            Read the method <Arrow />
          </button>
        </div>
      </section>

      <section aria-labelledby="fx-next-title">
        <h2 className="fx-section-title" id="fx-next-title">
          Where to go next
        </h2>
        <NextLinks onRide={ride} />
      </section>
    </>
  );
}
