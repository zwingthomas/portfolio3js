import { useState } from 'react';
import { Status } from '../../shared/charts.jsx';
import Code from '../../shared/Code.jsx';
import { RUN_STEPS } from './data.js';
import { ChevronIcon } from './icons.jsx';

const TONE_WORD = {
  good: 'passed',
  warning: 'passed with a warning',
  serious: 'needed a fix',
  critical: 'failed',
  idle: 'not run',
};

function kindOf(line) {
  if (line.startsWith('✓') || line.startsWith('✅') || line.includes('tree is GREEN')) return 'ok';
  if (line.includes('WARN')) return 'warn';
  if (line.includes('(exit 1)')) return 'fail';
  if (line.trim().startsWith('…')) return 'quiet';
  return 'out';
}

// The run as a build log: one collapsible step per stretch, each with the
// watchdog's own lines.
export default function RunSteps() {
  const [open, setOpen] = useState(() => new Set(['limit']));
  const sync = (id, isOpen) =>
    setOpen((previous) => {
      if (previous.has(id) === isOpen) return previous;
      const next = new Set(previous);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  const all = open.size === RUN_STEPS.length;

  return (
    <div className="mr-steps-wrap">
      <div className="mr-steps-bar">
        <p>
          <strong>Steps</strong>
          <span>{RUN_STEPS.length} · the watchdog’s own log lines, paths shortened, cost omitted</span>
        </p>
        <button
          type="button"
          className="mr-link"
          onClick={() => setOpen(all ? new Set() : new Set(RUN_STEPS.map((step) => step.id)))}
        >
          {all ? 'Collapse all' : 'Expand all'}
        </button>
      </div>
      <ol className="mr-steps">
        {RUN_STEPS.map((step) => (
          <li key={step.id}>
            <details open={open.has(step.id)} onToggle={(event) => sync(step.id, event.currentTarget.open)}>
              <summary>
                <ChevronIcon className="mr-step-chevron" />
                <Status tone={step.tone}>
                  <span className="mr-step-name">{step.name}</span>
                  <span className="sr-only">, {TONE_WORD[step.tone]}</span>
                </Status>
                <span className="mr-step-meta">{step.meta}</span>
              </summary>
              <div className="mr-step-body">
                <p>{step.note}</p>
                <Code title="run.log" className="mr-log" wrap>
                  {step.log.map((line, index) => (
                    <span key={index} className="mr-log-line" data-kind={kindOf(line)}>
                      {line}
                      {'\n'}
                    </span>
                  ))}
                </Code>
                {step.after && <p className="mr-lesson">{step.after}</p>}
              </div>
            </details>
          </li>
        ))}
      </ol>
    </div>
  );
}
