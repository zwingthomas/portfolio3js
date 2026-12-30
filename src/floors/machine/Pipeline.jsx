import { useRef, useState } from 'react';
import { Status } from '../../shared/charts.jsx';
import { STAGES } from './data.js';
import { ArrowIcon, FileIcon } from './icons.jsx';

const tabId = (stage) => `mr-pipe-tab-${stage.id}`;

// The six stages of a ride, drawn the way a build viewer draws a pipeline: a
// row of jobs with the chosen job's detail underneath. To a keyboard and a
// screen reader it is a set of tabs: one stop, and the arrow keys move along it.
export default function Pipeline() {
  const [selected, setSelected] = useState(0);
  const row = useRef(null);
  const stage = STAGES[selected];

  const onKeyDown = (event) => {
    let next = selected;
    if (event.key === 'ArrowRight') next = (selected + 1) % STAGES.length;
    else if (event.key === 'ArrowLeft') next = (selected - 1 + STAGES.length) % STAGES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = STAGES.length - 1;
    else return;
    event.preventDefault();
    event.stopPropagation();
    setSelected(next);
    const tab = row.current ? row.current.querySelector(`#${tabId(STAGES[next])}`) : null;
    if (tab) tab.focus();
  };

  return (
    <div className="mr-pipe">
      <div className="mr-pipe-row" role="tablist" aria-label="Stages of a ride, in the order they run" ref={row} onKeyDown={onKeyDown}>
        {STAGES.map((entry, at) => (
          <div key={entry.id} className="mr-pipe-item" role="presentation">
            <button
              type="button"
              role="tab"
              id={tabId(entry)}
              className="mr-pipe-job"
              aria-selected={at === selected}
              aria-controls="mr-pipe-detail"
              tabIndex={at === selected ? 0 : -1}
              onClick={() => setSelected(at)}
            >
              <span className="mr-pipe-top">
                <Status tone="good">
                  <span className="mr-pipe-num">{String(at + 1).padStart(2, '0')}</span>
                </Status>
              </span>
              <span className="mr-pipe-name">{entry.id}</span>
              <span className="mr-pipe-title">{entry.title}</span>
            </button>
            {at < STAGES.length - 1 && (
              <span className="mr-pipe-link" aria-hidden="true">
                <ArrowIcon />
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="mr-pipe-detail" id="mr-pipe-detail" role="tabpanel" aria-labelledby={tabId(stage)} tabIndex={0}>
        <div className="mr-pipe-detail-head">
          <h3>{stage.title}</h3>
          <p className="mr-path">
            <FileIcon />
            {stage.file}
          </p>
        </div>
        <ul className="mr-pipe-facts">
          {stage.facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
