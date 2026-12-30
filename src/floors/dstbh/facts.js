// Facts about DSTBH used outside the lineage graph: the documentation chapters
// and the status page. Counts were taken from the repository on 28 December
// 2026. A `quote` is DSTBH's own wording.

export const RULE = 'Correct, auditable and reversible beats fast.';

export const STACK = ['FastAPI', 'SQLAlchemy', 'PostgreSQL', 'React', 'Anthropic SDK'];

export const PRINCIPLES = [
  {
    title: 'A harness is data',
    quote: 'A site harness is data, not a separate program: one DSTBH serves every site.',
    gloss: 'Adding a site adds data, not another program to deploy and keep running.',
  },
  {
    title: 'Tailoring is repeatable',
    quote: 'Tailoring is code and data, not a model call, so the same profile always gives the same harness.',
    gloss: 'A model is needed for the site profile and for nothing else on the way in. What is made from the profile is ordinary code.',
  },
  {
    title: 'Claims need evidence',
    quote: 'A statement without evidence is dropped by code.',
    gloss: 'Not flagged for someone to catch later. Dropped, and by code rather than by a prompt asking nicely.',
  },
];

export const ROLES = [
  'Viewer',
  'Contributor',
  'Reviewer',
  'Run Author',
  'Run Operator',
  'Site Admin',
  'Budget Admin',
  'Security Admin',
  'Compliance Auditor',
  'Platform Admin',
  'Break Glass',
];

// The kinds of cycle DSTBH names, and the ones every change runs.
export const CYCLE_KINDS = 13;
export const CYCLES_OF_EVERY_CHANGE = ['intake', 'test_design', 'implement'];

export const COUNTS = [
  { value: 9, label: 'site kinds' },
  { value: CYCLE_KINDS, label: 'cycle kinds', note: 'Three are in the lifecycle of every change: intake, test_design and implement.' },
  { value: 8, label: 'check suites' },
];

export const CONTAINER = ['Non-root', 'Read-only root', 'No credential', 'Default-deny network'];

// Everything a model call has to get past, in the order DSTBH lists them.
export const CALL_CHECKS = [
  { name: 'Kill switch', note: 'Is the system allowed to call a model at all right now?' },
  { name: 'Rights', note: 'The rights of the person and of the site.' },
  { name: 'Cooldown', note: 'The credential’s cooldown.' },
  { name: 'Rate caps', note: 'How fast calls may be made.' },
  { name: 'Budget', note: 'What may still be spent.' },
];

export const DOC_SECTIONS = [
  { id: 'lifecycle', label: 'Lifecycle' },
  { id: 'parts', label: 'The ten parts' },
  { id: 'roles', label: 'Roles and approvals' },
  { id: 'kinds', label: 'Kinds and suites' },
  { id: 'safety', label: 'Safety' },
  { id: 'built', label: 'How it is built' },
];

// ---- status ------------------------------------------------------------------

export const COUNTED_ON = '28 December 2026';

export const RELEASES = {
  total: 14,
  first: { version: '0.1.0', date: '28 November 2026' },
  latest: { version: '0.14.0', date: '23 December 2026' },
  stages: [
    { label: 'Preview', value: 7 },
    { label: 'Pilot', value: 6 },
    { label: 'Production candidate', value: 1 },
  ],
};

export const PLAN = { done: 1679, total: 2191 };

export const REPO_STATS = [
  { label: 'Commits', value: '14,173', note: 'since 27 November 2026' },
  { label: 'Python test files', value: '2,172' },
  { label: 'Decision records', value: '822' },
  { label: 'API paths', value: '492' },
  { label: 'Backend modules', value: '59' },
  { label: 'Runbooks', value: '30' },
  { label: 'Gate checks', value: '13' },
  { label: 'Coverage floor', value: '100', unit: '%', note: 'of lines and of branches' },
];
