import { useId } from 'react';
import { Figure, Meter, StackedBar, StatRow, StatTile } from '../../shared/charts.jsx';
import { COUNTED_ON, PLAN, RELEASES, REPO_STATS } from './facts.js';
import { Arrow } from './parts.jsx';

const NUMBER = new Intl.NumberFormat('en-US');

// The stages come in order, so they share one hue and darken.
const STAGE_RAMP = ['var(--ds-ramp-1)', 'var(--ds-ramp-2)', 'var(--ds-ramp-3)'];

export default function StatusView({ onTab, onRide }) {
  const repoId = useId();
  const open = PLAN.total - PLAN.done;
  return (
    <div className="ds-status">
      <section className="ds-card ds-status-releases" aria-label="Releases">
        <Figure
          level={2}
          title={`${RELEASES.total} releases, by stage`}
          lede={`${RELEASES.first.version} on ${RELEASES.first.date} to ${RELEASES.latest.version} on ${RELEASES.latest.date}.`}
          note="The stage names are the project’s own."
          table={{
            columns: ['Stage', { label: 'Releases', align: 'end' }],
            rows: [...RELEASES.stages.map((stage) => [stage.label, stage.value]), ['All', RELEASES.total]],
          }}
        >
          <StackedBar segments={RELEASES.stages.map((stage, index) => ({ ...stage, color: STAGE_RAMP[index] }))} />
        </Figure>
        <table className="ds-release-log">
          <caption>First and latest</caption>
          <tbody>
            <tr>
              <th scope="row">First release</th>
              <td>
                <code>{RELEASES.first.version}</code>
              </td>
              <td>{RELEASES.first.date}</td>
            </tr>
            <tr>
              <th scope="row">Latest release</th>
              <td>
                <code>{RELEASES.latest.version}</code>
              </td>
              <td>{RELEASES.latest.date}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="ds-card ds-status-progress" aria-label="Progress">
        <div className="ds-progress">
          <h2 className="ds-progress-label">Plan</h2>
          <p className="ds-progress-value">
            {NUMBER.format(PLAN.done)} <span>of {NUMBER.format(PLAN.total)} tasks done</span>
          </p>
          <Meter value={PLAN.done} max={PLAN.total} label="Plan tasks done" color="var(--ds-accent)" />
          <p className="ds-progress-note">{NUMBER.format(open)} still open.</p>
        </div>
      </section>

      <section className="ds-card ds-status-repo" aria-labelledby={repoId}>
        <div className="ds-card-head">
          <h2 id={repoId}>What is in the repository</h2>
          <p>Counted on {COUNTED_ON}. The repository is private, so these are the figures without the link.</p>
        </div>
        <StatRow>
          {REPO_STATS.map((stat) => (
            <StatTile key={stat.label} label={stat.label} value={stat.value} unit={stat.unit} note={stat.note} />
          ))}
        </StatRow>
      </section>

      <div className="ds-status-links">
        <button type="button" className="ds-button" onClick={() => onTab('docs', 'built')}>
          How DSTBH itself is built
          <Arrow />
        </button>
        <button type="button" className="ds-button ds-button-quiet" onClick={() => onRide('factory')}>
          The method, on the factory floor
          <Arrow />
        </button>
      </div>
    </div>
  );
}
