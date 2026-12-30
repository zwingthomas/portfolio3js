import { DEFAULT_SEED, PRESETS } from './sim.js';
import { createLesson } from './lesson.js';

// What the visitor has set up and run so far in the Run one tab. The tab
// unmounts whenever another tab opens, so its state is kept here: it lasts
// for the visit, not across a reload. Only the best score, and whether the
// guided run has ever been finished, are stored.
export const memory = {
  config: PRESETS.vibes,
  seed: DEFAULT_SEED,
  run: null,
  runs: [],
  counter: 0,
  recorded: null,
  // The guided first run: whether it is on, the step it has reached, and what
  // each step's run showed (lesson.js).
  lesson: createLesson(),
};
