// A first lesson on the Runs tab: four things to try on the stepper, and what
// each of them shows. It teaches one idea to a visitor who has never met an
// agent loop: what a cycle is, and why the check at the end of it is not left
// to the agent.
//
// Pure functions of the run (loop.js), so the whole path can be walked in a
// test. The lesson only ever reads the run. The stepper works exactly the same
// with it, without it, or with its steps done out of order.
//
// Nothing here is said that the Docs tab does not say at more length. A word
// the floor uses in its own sense (supervisor, agent, gate) is glossed in a
// few plain words the first time it comes up.

// The agent of the cycle on show has said how its work went. An agent that
// went silent has said nothing: its cycle is over when the timer says so.
const reported = (run) => run.log.some((step) => step.id === 'claim');
const cyclesOver = (run) => run.history.length;

export const LESSON = [
  {
    id: 'start',
    try: () => 'Press Step.',
    notice:
      'The supervisor, the program in charge of the loop, picked a task. A cycle is one attempt at one task, and it starts here, not with the agent.',
    done: (run) => run.log.length > 0 || cyclesOver(run) > 0,
  },
  {
    id: 'report',
    try: () => 'Keep pressing Step until the agent reports.',
    notice:
      'The agent, an AI that writes the code, has said how its work went. That is advice. Nothing has been accepted yet.',
    done: (run) => reported(run) || cyclesOver(run) > 0,
  },
  {
    id: 'check',
    // After a Reset the ride is back at its start, and two presses are not enough.
    try: (run) => (reported(run) ? 'Press Step twice more.' : 'Keep pressing Step to the end of the cycle.'),
    notice:
      'The supervisor ran the tests itself (the gate) and only then committed the work. That check, at the end of every cycle, is what the design rests on.',
    done: (run) => cyclesOver(run) > 0,
  },
  {
    id: 'break',
    // The red buttons are out of use once a ride is over.
    try: (run) =>
      run.done
        ? 'Break one: press Reset, then a red button, then Step through the cycle.'
        : 'Break one: press a red button, then Step through the cycle.',
    notice:
      'That cycle failed, and nothing bad landed. The supervisor’s own check, or its timer, caught it and wrote the attempt down.',
    done: (run) => run.attempts.length > 0,
  },
];

// What the lesson is, said before its first step.
export const OPENING = 'A first lesson, in four steps: what one cycle is, and why the check at its end is not left to the agent.';

// What the lesson says once its last step is done: that this was the short
// version, and where on this floor the long one is.
export const CLOSING = {
  text: 'That is the first rung: one task, one agent, one fault at a time. The loop itself also runs agents in parallel, routes between model providers, tends its own board and guards its own code.',
  link: 'The Docs tab has the rest',
};

// How far the lesson has got: the number of its steps that are done, counting
// on from `reached`. It never goes back, so a Reset in the middle of the
// lesson starts the ride again and not the lesson.
export function advance(reached, run) {
  let next = Math.max(0, Math.min(LESSON.length, Math.floor(reached) || 0));
  while (next < LESSON.length && LESSON[next].done(run)) next += 1;
  return next;
}

// What the coach shows: what the last step done was there to show, and what to
// try next. After the last step there is nothing to try, only the closing.
//
// What a step showed is said only while the ride on the page still shows it.
// A ride that has been reset, or started afresh by a look at another tab, has
// no failed cycle in it to point at.
export function coach(reached, run) {
  const at = Math.max(0, Math.min(LESSON.length, Math.floor(reached) || 0));
  const shown = at > 0 && LESSON[at - 1].done(run);
  return {
    step: at < LESSON.length ? at + 1 : null,
    total: LESSON.length,
    notice: shown ? LESSON[at - 1].notice : null,
    try: at < LESSON.length ? LESSON[at].try(run) : null,
    finished: at >= LESSON.length,
  };
}
