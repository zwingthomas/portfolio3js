import { count } from './cells.js';
import { execute } from './execute.js';
import { present, questionOf } from './present.js';
import { SAVED } from './queries.js';
import { markLabel } from './timeline.js';

// The story: the record in plain words, for a visitor who does not read SQL.
//
// It is a walk through six of the console's saved queries. Each chapter is
// one of them, run through the same engine (execute.js) when the page is
// drawn, and set by the same rule the console's Display view uses
// (present.js). So a figure in the story is a cell of an answer the console
// would give to the same query, and the link under a chapter opens the
// console on that query. Nothing here is typed in by hand but the words
// around the answers, and those say how to read an answer, not what is in it.

const savedBy = (id) => SAVED.find((entry) => entry.id === id);
const columnOf = (result, name) => result.columns.findIndex((column) => column.name === name);
const some = (number, one, many) => (number === 1 ? one : many);

// What stands beside a question on the story's first screen: how many rows
// its answer has, and a few words on what they are. Any figure in those words
// is read out of the answer itself.
const PREVIEWS = {
  worked: (result) => {
    const at = columnOf(result, 'start');
    const starts = at < 0 ? [] : result.rows.map((row) => row[at]).filter((value) => value !== null).sort();
    const stops = some(result.rows.length, 'stop', 'stops');
    return starts.length > 0 ? `${stops}, the first in ${markLabel(starts[0])}` : stops;
  },
  headline: (result) =>
    `${some(result.rows.length, 'result', 'results')} counted in money, hours or percent, or measured before and after`,
  harness: (result) => `${some(result.rows.length, 'result', 'results')} filed under the agent-harness work`,
  skills: (result) => {
    const at = columnOf(result, 'years');
    const years = at < 0 ? [] : result.rows.map((row) => row[at]).filter((value) => typeof value === 'number');
    const skills = some(result.rows.length, 'skill', 'skills');
    if (years.length === 0) return skills;
    const most = Math.max(...years);
    return `${skills}, the longest at ${count(most)} ${some(most, 'year', 'years')}`;
  },
  vouch: (result) => `${some(result.rows.length, 'recommendation', 'recommendations')}, word for word`,
  credentials: (result) => `${some(result.rows.length, 'credential', 'credentials')} on file`,
};

// The chapters, in the order they are read. `says` is how to read the answer;
// `fold` is how many rows of a long answer show before a button asks for the
// rest (the rest are on the page, behind the button).
const PLAN = [
  {
    id: 'worked',
    says: 'One bar for each stop, the newest at the top. A bar that fades at one end is dated to the year only, and a bar that reaches the right-hand edge is still going.',
  },
  {
    id: 'headline',
    says: 'The results on file that are counted in money, hours or percent, or that were measured before and after. Each figure is printed as the record holds it, beside the sentence it came from.',
  },
  {
    id: 'harness',
    says: 'Every result filed under the agent-harness work, under the stop where it was done.',
    fold: 6,
  },
  {
    id: 'skills',
    says: 'One line for each skill, the longest first. The years are my own count, rounded down.',
    fold: 10,
  },
  {
    id: 'vouch',
    says: 'Word for word, as they were written.',
    fold: 3,
  },
  {
    id: 'credentials',
    says: 'Degree and certification.',
  },
];

// Every chapter with its answer. A chapter whose query did not run is left
// out, so the page never shows a question it cannot answer.
export function readStory() {
  const chapters = [];
  for (const entry of PLAN) {
    const saved = savedBy(entry.id);
    if (!saved) continue;
    const outcome = execute(saved.sql);
    if (!outcome.ok) continue;
    const plate = present(outcome.result);
    if (plate.kind === 'none') continue;
    chapters.push({
      id: saved.id,
      question: questionOf(saved.sql) ?? saved.label,
      says: entry.says,
      fold: entry.fold ?? null,
      sql: saved.sql,
      outcome,
      plate,
      rows: outcome.result.rows.length,
      preview: PREVIEWS[saved.id](outcome.result),
    });
  }
  return chapters;
}

export const STORY_IDS = PLAN.map((entry) => entry.id);
