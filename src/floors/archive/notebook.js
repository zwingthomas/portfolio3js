// The notebook's outline: its code cells in running order, the places an
// address can open it at, and the source shown in each code cell.
//
// The sources are honest about what they are. The outputs under them are drawn
// by this floor's components from projects.js, and the calls shown are the
// names of those drawings, not a second copy of their code.

import { THREADS, dayOf, dayOfYear } from './projects.js';

export const CELLS = ['load', 'window', 'timeline', 'pipeline', 'stack', 'projects', 'next'];

// What the notebook comes to, read back: the three habits that were already
// there. They are stated once, here. The opening lines list them and the last
// prose cell, "What carried over", says them in a sentence.
export const HABITS = [
  'One command stands the whole thing up.',
  'Nothing counts as done until a verification stage says so.',
  'The pipeline, more than the app, is where the time goes.',
];

// #/archive/<id> opens the floor at that cell. #/archive/projects/<project>
// also unfolds one project's row.
//
// Each entry is named after the cell it goes to. The last goes to the prose
// under the heading "What carried over", not to a code cell, and `through`
// says the section runs on through the cell that follows it: the contents row
// keeps the entry marked while either is being read.
export const SECTIONS = [
  { id: 'plate', label: 'Plate 1' },
  { id: 'window', label: 'Sliding window' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'stack', label: 'Stack' },
  { id: 'projects', label: 'Projects' },
  { id: 'carried', label: 'What carried over', through: 'next' },
];

export const domId = (id) => `ar-${id}`;

export const SOURCES = {
  load: `import { PROJECTS, ACTIVITY } from './projects.js'

// one row per project, and every day I committed to one of them
summary(PROJECTS, ACTIVITY)`,

  window: ({ window, loss, mode, seed }) => `// a small simulation written for this page, not the 2018 Java
simulate({ segments: 16, window: ${window}, loss: ${loss.toFixed(2)}, recovery: '${mode}', seed: ${seed} })`,

  timeline: ({ from }) => `raster(PROJECTS, { mark: 'a day with a commit', from: '${from}', to: '2025-12' })`,

  pipeline: `// one run of the cloud-agnostic pipeline, read off an old screenshot
bars(PIPELINE_RUN, { by: 'seconds' })
tally(LOOKUPS)`,

  stack: `tally(PROJECTS, { rows: 'tool', columns: 'year' })`,

  projects: ({ stack, order }) => `viewof tool = select(TOOLS)      // ${stack}
viewof order = radio(ORDERS)    // ${order}

PROJECTS.filter(uses(tool)).sort(by(order))`,

  next: `crossReference(ARCHIVE, BUILDING)`,
};

// The two views of the timeline.
export const RANGES = [
  { id: 'all', label: '2018 to 2025', from: '2018-01', start: dayOfYear(2018) },
  { id: 'recent', label: 'Oct 2024 to Dec 2025', from: '2024-10', start: dayOf('2024-10-01') },
];

// Whether the projects table, filtered to one tool, still has a project's row.
export const shows = (tool, project) => tool === 'all' || project.stack.includes(tool);

// The two inputs of the projects table.
export const TOOLS = [{ key: 'all', label: 'every tool', code: 'any' }].concat(
  THREADS.map((thread) => ({ key: thread.key, label: `${thread.label} (${thread.members.length})`, code: thread.label })),
);

export const ORDERS = [
  { id: 'date', label: 'date' },
  { id: 'commits', label: 'commits' },
  { id: 'name', label: 'name' },
];
