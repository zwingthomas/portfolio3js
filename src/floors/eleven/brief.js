// The facts the Elevator11 brief is built from. The company description, the
// contents of a package and the sample scores are the company's own published
// material; nothing here describes how tasks are produced, and nothing here is
// a result of training on them.

export const COMPANY = {
  name: 'Elevator11',
  legal: 'Elevator11 LLC',
  registration: 'a Minnesota business registration',
  site: 'https://elevator11.ai/',
  siteLabel: 'elevator11.ai',
  pilot: 'pilot@elevator11.ai',
  line: 'Elevator Eleven builds reinforcement learning training data for life sciences, niche computer architectures, and legacy runtimes. Inspect the task files, grader, and reference solution before training.',
  instruction: 'Inspect the task files, grader, and reference solution before training.',
};

// The company's line as the two sentences it is made of: what it builds, and
// its instruction to buyers. The hero sets them together on a wide page and
// either side of the plate on a phone. Not a word of either is changed.
export const STANDFIRST = [
  COMPANY.line.slice(0, COMPANY.line.length - COMPANY.instruction.length).trim(),
  COMPANY.instruction,
];

// The sections of the brief, in reading order. `short` is the label in the
// contents bar; the address #/elevator11/<id> opens the floor at that section.
export const SECTIONS = [
  { id: 'dispatch', no: 'A', title: 'Elevator Dispatch', short: 'Exhibit: play' },
  { id: 'make', no: '1', title: 'What we make', short: 'What we make' },
  { id: 'domains', no: '2', title: 'Why specialist domains', short: 'Specialist domains' },
  { id: 'grader', no: '3', title: 'Why the grader is the product', short: 'The grader' },
  { id: 'goals', no: '4', title: 'What we are trying to accomplish', short: 'Goals' },
  // The page adds how far down the factory floor is, read from the directory.
  { id: 'building', no: '5', title: 'The same rule', short: 'This building' },
  { id: 'contact', no: '', title: 'Colophon and contact', short: 'Contact' },
];

// Table 1. The four parts of a package, and the question each one answers.
export const PARTS = [
  {
    name: 'Task brief',
    what: 'What the task asks for, written out.',
    check: 'Whether the task is well posed.',
  },
  {
    name: 'Prepared workspace',
    what: 'What the task starts from, set up in advance.',
    check: 'What a candidate is given before it begins.',
  },
  {
    name: 'Executable verifier',
    what: 'A program that runs against an answer and scores it.',
    check: 'How an answer is scored. This is the grader.',
  },
  {
    name: 'Reference solution and run notes',
    what: 'A worked answer, with notes from running it.',
    check: 'That the task can be done, and what a full score looks like.',
  },
];

// Published sample grader scores, out of 100, in the order they were published.
export const TASKS = [
  {
    id: 'paired',
    name: 'Paired reaction times',
    answers: [
      { label: 'Reference', score: 100, reference: true },
      { label: 'Headline result without supporting evidence', score: 0 },
      { label: 'Pooled averages in place of paired differences', score: 60 },
      { label: 'Difference computed in the wrong direction', score: 25 },
      { label: 'Conclusion extends to the whole population', score: 85 },
      { label: 'Candidate adds its own reward', score: 0 },
      { label: 'Boolean substituted for a numeric result', score: 0 },
      { label: 'Original answer replayed after a measurement changes', score: 25 },
      { label: 'Correct answer after the rows are reordered', score: 100 },
    ],
  },
  {
    id: 'tcl',
    name: 'Versioned prefix table in Tcl',
    answers: [
      { label: 'Reference', score: 100, reference: true },
      { label: 'Starter scaffold', score: 10 },
      { label: 'Exact matches only', score: 65 },
      { label: 'Latest version only', score: 50 },
      { label: 'Flat table with a prefix scan', score: 90 },
    ],
  },
];

// Highest score first, the reference ahead of anything it ties with.
export function ranked(task) {
  return [...task.answers].sort(
    (a, b) => b.score - a.score || Number(Boolean(b.reference)) - Number(Boolean(a.reference)),
  );
}

// The goals and terms of business, stated as such.
export const GOALS = [
  {
    term: 'Inspectable first',
    text: 'The task files, the grader and the reference solution are there to be read before training starts.',
  },
  {
    term: 'Beyond single tasks',
    text: 'The work so far is task packages. The aim is to expand from there into midtraining and custom synthetic data.',
  },
  {
    term: 'Nonexclusive licensing',
    text: 'The intended model is to license the same package to more than one buyer. The terms belong in an agreement, not on a web page.',
  },
  {
    term: 'Task data under NDA',
    text: 'Task data is shared only under a signed non-disclosure agreement. The two public samples are the exception: anyone can download them and run the graders.',
  },
];
