import { BarList, Figure } from '../../shared/charts.jsx';
import { LOOKUPS, PIPELINE_RUN } from './projects.js';
import { Taped } from './parts.jsx';
import stages from './assets/jenkins-stages.webp';

const TOTAL = PIPELINE_RUN.reduce((sum, row) => sum + row.seconds, 0);

function clock(seconds) {
  if (seconds < 1) return `${Math.round(seconds * 1000)} ms`;
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds - minutes * 60);
  return `${minutes} min ${String(rest).padStart(2, '0')} s`;
}

const CLOUDS = ['Azure', 'AWS', 'GCP'];
const COUNTS = CLOUDS.map((cloud) => ({ cloud, count: LOOKUPS.filter((entry) => entry === cloud).length }));
const terraform = PIPELINE_RUN.find((row) => row.stage.startsWith('Terraform'));

// What the 2024 pipeline looked like from the outside: where one run spent its
// time, and which cloud answered when you asked for the site.
export default function Pipeline() {
  return (
    <div className="ar-pipeline">
      <Figure
        className="ar-figure"
        level={3}
        title="Where one run of the pipeline spent its time"
        lede={`Nine stages, ${clock(TOTAL)} in all. ${clock(terraform.seconds)} of it, about four fifths, is the Terraform stage.`}
        note="Read off the stage view in the screenshot shown with this chart, from the first version of this site: its lower row, the latest run. The row above that is the average over the runs before it."
        table={{
          caption: 'Seconds in each stage of one pipeline run',
          columns: ['Stage', { label: 'Time', align: 'end' }, { label: 'Share of the run', align: 'end' }],
          rows: PIPELINE_RUN.map((row) => [row.stage, clock(row.seconds), `${((row.seconds / TOTAL) * 100).toFixed(1)}%`]),
        }}
      >
        <BarList
          thick={10}
          color="var(--ar-ink)"
          format={clock}
          data={PIPELINE_RUN.map((row) => ({ label: row.stage, value: row.seconds }))}
          label={`Time in each of the nine stages. ${PIPELINE_RUN.map((row) => `${row.stage}: ${clock(row.seconds)}`).join('. ')}.`}
        />
      </Figure>

      <div className="ar-pipeline-side">
        <Taped
          src={stages}
          width={1400}
          height={300}
          turn="right"
          alt="The Jenkins stage view of the pipeline: nine stages from Checkout SCM to Post Actions, each with its average time and the time of the latest run. Terraform Init and Apply/Destroy is the longest, at 24 minutes 4 seconds."
        >
          The pipeline’s stage view, 2024. From the first version of this site.
        </Taped>

        <figure className="ar-lookups">
          <h3 className="ar-lookups-title">Which cloud answered</h3>
          <ol className="ar-lookups-strip" aria-label={`Thirteen lookups in order: ${LOOKUPS.join(', ')}.`}>
            {LOOKUPS.map((cloud, index) => (
              <li key={index} data-cloud={cloud} data-tip={`Lookup ${index + 1}: ${cloud}`}>
                <span aria-hidden="true">{cloud === 'Azure' ? 'Az' : cloud === 'AWS' ? 'Aw' : 'G'}</span>
              </li>
            ))}
          </ol>
          <ul className="ar-lookups-key">
            {COUNTS.map((entry) => (
              <li key={entry.cloud}>
                <i data-cloud={entry.cloud} aria-hidden="true" />
                {entry.cloud} <b>{entry.count}</b>
              </li>
            ))}
          </ul>
          <figcaption>
            Thirteen lookups of the site’s one name, two seconds apart, and the cloud each answer came from. Typed out
            from the terminal screenshot on the first version of this site.
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
