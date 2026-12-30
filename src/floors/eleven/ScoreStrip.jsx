import { TASKS } from './brief.js';

const TICKS = [0, 25, 50, 75, 100];
const STEP = 15; // pixels between marks that share a score

// Where each answer sits: its score along the axis, and its place in the
// stack of answers that share that score (the reference first).
function place(task) {
  const groups = new Map();
  for (const answer of task.answers) {
    if (!groups.has(answer.score)) groups.set(answer.score, []);
    groups.get(answer.score).push(answer);
  }
  const marks = [];
  for (const [score, members] of groups) {
    const ordered = [...members].sort((a, b) => Number(Boolean(b.reference)) - Number(Boolean(a.reference)));
    ordered.forEach((answer, slot) => {
      marks.push({ ...answer, score, lift: (slot - (ordered.length - 1) / 2) * STEP });
    });
  }
  return { marks, groups };
}

// Two direct labels a row: the lowest score on the left, the reference on the
// right. Everything else is read from the hover readout or the table.
function notes(task, groups) {
  const lowest = Math.min(...groups.keys());
  const members = groups.get(lowest);
  const low = members.length > 1 ? `${members.length} answers score ${lowest}` : `${members[0].label} ${lowest}`;
  const reference = task.answers.find((answer) => answer.reference);
  return { low, high: `Reference ${reference.score}` };
}

const summary = TASKS.map(
  (task) => `${task.name}: ${task.answers.map((answer) => `${answer.label} ${answer.score}`).join(', ')}`,
).join('. ');

// Figure 1: every published sample score on one 0 to 100 scale, one row per
// task. Two kinds of point, told apart by shape as well as color.
export default function ScoreStrip() {
  return (
    <div className="strip" role="img" aria-label={`Scores out of 100. ${summary}.`}>
      <ul className="strip-key">
        <li>
          <span className="strip-mark" data-kind="reference" />
          Reference solution
        </li>
        <li>
          <span className="strip-mark" />
          Other graded answer
        </li>
      </ul>
      <div className="strip-plot">
        <div className="strip-grid">
          {TICKS.map((tick) => (
            <span key={tick} style={{ left: `${tick}%` }} />
          ))}
        </div>
        {TASKS.map((task) => {
          const { marks, groups } = place(task);
          const note = notes(task, groups);
          return (
            <div className="strip-row" key={task.id}>
              <p className="strip-name">{task.name}</p>
              <p className="strip-notes">
                <span>{note.low}</span>
                <span>{note.high}</span>
              </p>
              <div className="strip-lane">
                {marks.map((mark) => (
                  <span
                    key={mark.label}
                    className="strip-dot"
                    data-kind={mark.reference ? 'reference' : undefined}
                    data-edge={mark.score < 25 ? 'start' : mark.score > 75 ? 'end' : undefined}
                    data-tip={`${mark.label}: ${mark.score}`}
                    style={{ left: `${mark.score}%`, '--lift': `${mark.lift}px` }}
                  >
                    <i />
                  </span>
                ))}
              </div>
            </div>
          );
        })}
        <div className="strip-axis">
          {TICKS.map((tick) => (
            <span key={tick} style={{ left: `${tick}%` }}>
              {tick}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
