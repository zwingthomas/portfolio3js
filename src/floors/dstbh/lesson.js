// A first lesson on the lineage: four steps to select, and what each one is
// there to show. It teaches one idea to a visitor who has never met the word:
// what a harness is, and what it means for a harness to make another.
//
// Pure, so the path can be walked in a test. The lesson only listens to which
// step the visitor selects. The lineage works the same with it, without it,
// or with its steps taken out of order.
//
// Every line is the floor's own account of that step (steps.js), put in plain
// words, and names nothing the floor does not. `step` is the id of the step
// to select; `ask` says, after its name, why that one. What a step showed
// stays up until the next one is done, whatever else is selected meanwhile,
// so no line leans on which step is selected as it is read.

export const LESSON = [
  {
    step: 'url',
    ask: 'the first step',
    notice: () =>
      'A website comes in as its address and its owner’s authorization. From here on the original is only read, never changed.',
  },
  {
    step: 'harness',
    ask: 'what the first four steps were for',
    notice: () =>
      'A harness is what an agent works under. The one made for this site has ten parts, among them its knowledge, its checks, its allowlists, its budget and its risk rules. All of it is data.',
  },
  {
    step: 'intake',
    ask: 'the first cycle of a change',
    // The wide canvas draws the harness being read as a dotted line; the list
    // says it in a sentence between its two stages.
    notice: (mode) =>
      `${mode === 'graph' ? 'The dotted line lit up: every' : 'Every'} cycle of a change, each one a run of an agent, reads that site’s harness. DSTBH is a harness too, and it made this one. That is a harness making a harness.`,
  },
  {
    step: 'review',
    ask: 'the last say before a change goes live',
    notice: () => 'Agents build the change. A person gives the approval, and never the person who asked for it.',
  },
];

// How far the lesson has got, given the step the visitor has just selected:
// the number of its steps that are done. Only the step being asked for moves
// it on, and it never goes back.
export function advance(reached, picked) {
  const at = Math.max(0, Math.min(LESSON.length, Math.floor(reached) || 0));
  return at < LESSON.length && LESSON[at].step === picked ? at + 1 : at;
}

// What the coach shows: what the last step selected was there to show, and
// which step to select next. After the last there is only the closing.
// `mode` is how the lineage is drawn, 'graph' or 'list'.
export function coach(reached, mode) {
  const at = Math.max(0, Math.min(LESSON.length, Math.floor(reached) || 0));
  return {
    step: at < LESSON.length ? at + 1 : null,
    total: LESSON.length,
    notice: at > 0 ? LESSON[at - 1].notice(mode) : null,
    next: at < LESSON.length ? LESSON[at] : null,
    finished: at >= LESSON.length,
  };
}

// What the lesson is, said before its first step.
export const OPENING = 'A first lesson, in four steps: what a harness is, and what it means for one to make another.';

// What the lesson says when its last step is done: that this was the simple
// version, and how much of the floor stands behind it. The counts are handed
// in, so they are the floor's own.
export function closing({ steps, roles, cycles, checks }) {
  return `That is the simple version: ${LESSON.length} of the ${steps} steps, for one site. Behind them are ${roles} roles, ${cycles} kinds of cycle and ${checks} checks before every call to a model.`;
}
