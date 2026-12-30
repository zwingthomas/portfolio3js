import { useState } from 'react';
import { Status } from '../../shared/charts.jsx';
import { HARNESS_FILES } from './data.js';
import { WATCHDOG_NOTE, runGuard } from './guard.js';
import { ExitCodes } from './Table.jsx';

// The script itself, as the harness table lists it.
const SCRIPT = HARNESS_FILES.find((file) => file.path === 'scripts/build-guard.sh');

const CODES = [
  { code: 0, tone: 'good', means: 'Both passed. The tree is green.' },
  { code: 1, tone: 'critical', means: 'Build failed.' },
  { code: 2, tone: 'serious', means: 'Lint failed.' },
  { code: 3, tone: 'critical', means: 'Both failed.' },
  { code: 64, tone: 'warning', means: 'Unknown subcommand or usage error.' },
];

function Choice({ name, legend, value, onChange, options, disabled }) {
  return (
    <fieldset className="mr-choice" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="mr-choice-row">
        {options.map((option) => (
          <label key={String(option.value)} data-checked={value === option.value || undefined}>
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// The gate, as a thing to play with: choose what the build and the linter do
// and read the exit code the loop would see.
export default function GuardExplorer() {
  const [command, setCommand] = useState('check');
  const [build, setBuild] = useState(true);
  const [lint, setLint] = useState(false);
  const result = runGuard({ command, build, lint });
  const wrong = command !== 'check';
  const outcomes = [
    { value: true, label: 'passes' },
    { value: false, label: 'fails' },
  ];

  return (
    <div className="mr-guard">
      <div className="mr-guard-main">
        <div className="mr-guard-controls">
          <Choice
            name="mr-guard-command"
            legend="Called as"
            value={command}
            onChange={setCommand}
            options={[
              { value: 'check', label: <code>check</code> },
              {
                value: 'typo',
                label: (
                  <span>
                    <code>chekc</code> (a typo)
                  </span>
                ),
              },
            ]}
          />
          <Choice
            name="mr-guard-build"
            legend={<code>npm run build</code>}
            value={build}
            onChange={setBuild}
            disabled={wrong}
            options={outcomes}
          />
          <Choice
            name="mr-guard-lint"
            legend={<code>npm run lint</code>}
            value={lint}
            onChange={setLint}
            disabled={wrong}
            options={outcomes}
          />

          <div className="mr-guard-verdict" aria-live="polite">
            <p className="mr-guard-code">
              <span>exit</span>
              <strong>{result.code}</strong>
              <Status tone={result.tone}>{result.label}</Status>
            </p>
            <p className="mr-guard-next">
              <strong>What the loop does next.</strong> {result.next}
            </p>
          </div>
        </div>
        <p className="mr-fineprint">{WATCHDOG_NOTE}</p>
      </div>

      <div className="mr-guard-side">
        <div className="mr-term" role="group" aria-label="Output of the build guard for this outcome">
          <div className="mr-term-bar">
            <span>scripts/build-guard.sh</span>
            {SCRIPT && <span>{SCRIPT.lines} lines</span>}
          </div>
          {/* The lines wrap, so there is nothing here for the keyboard to scroll. */}
          <pre>
            {result.lines.map((line, index) => (
              <span key={index} className="mr-term-line" data-kind={line.kind}>
                {line.kind === 'cmd' && <b>$ </b>}
                {line.text}
                {'\n'}
              </span>
            ))}
          </pre>
        </div>
        <div className="mr-panel mr-panel-table mr-codes-wrap">
          <ExitCodes rows={CODES} caption="Every code the guard can return" current={result.code} />
        </div>
      </div>
    </div>
  );
}
