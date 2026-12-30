// The lineage of one site, as data: every step from a URL to a change that can
// be undone. The graph, the details drawer, the table under it and the first
// chapter of the docs are all drawn from this one list.
//
// A `quote` is DSTBH's own wording. Everything else is my description of it.

export const KINDS = {
  // Somebody's say-so: an authorization, a request, an approval.
  decision: { label: 'A decision', short: 'Decision', color: 'var(--series-1)' },
  run: { label: 'An automated run', short: 'Run', color: 'var(--series-2)' },
  asset: { label: 'A stored asset', short: 'Asset', color: 'var(--series-3)' },
  release: { label: 'A release action', short: 'Release', color: 'var(--series-4)' },
};

export const KIND_ORDER = ['decision', 'run', 'asset', 'release'];

export const STAGES = {
  onboard: { label: 'Onboard a site', note: 'once per site' },
  change: { label: 'Change a site', note: 'every request' },
};

export const HARNESS_PARTS = [
  { name: 'Site profile', note: 'The one step that needs a model.' },
  { name: 'Knowledge', note: 'Site map, notes, saved queries.' },
  { name: 'Check profile' },
  { name: 'Steering statements' },
  { name: 'Tool and network allowlists' },
  { name: 'Budget' },
  { name: 'Risk rules' },
  { name: 'Shared parts' },
  { name: 'Connectors' },
  { name: 'Pinned reference documents' },
];

export const STEPS = [
  {
    id: 'url',
    stage: 'onboard',
    kind: 'decision',
    title: 'URL and authorization',
    tag: 'read only',
    summary:
      'A site comes in as a URL and its owner’s authorization. From here on the original is only read, never changed.',
    guard: 'The original is only read, never changed.',
  },
  {
    id: 'crawl',
    stage: 'onboard',
    kind: 'run',
    title: 'Crawl',
    tag: 'no model',
    summary:
      'Plain HTTP first. A headless browser is used only for pages that are built by script. No model is involved, and the limits are hard ones.',
    limits: [
      ['Pages', '5,000'],
      ['Depth', '25'],
      ['In total', '2 GB'],
      ['One file', '25 MB'],
      ['Time', '6 hours'],
    ],
    guard: 'Hard limits: 5,000 pages, depth 25, 2 GB, 25 MB a file, 6 hours.',
  },
  {
    id: 'repo',
    stage: 'onboard',
    kind: 'asset',
    title: 'Site repository',
    tag: 'static · Git',
    summary:
      'The crawl is written out as a static site and kept in a Git repository. The original is never changed, so the work has to happen somewhere else. This is where.',
    guard: 'A static site, kept in Git.',
  },
  {
    id: 'qa',
    stage: 'onboard',
    kind: 'asset',
    title: 'QA copy',
    tag: 'protected',
    summary: 'A protected copy of the site to check work against. It never sends mail or takes payment.',
    facts: [
      'A fidelity report for every page',
      'Screenshots at 1440 and 390 px',
      'Features are found by rules, not by a model',
      'Only forms and search are rebuilt',
    ],
    guard: 'Never sends mail or takes payment.',
  },
  {
    id: 'harness',
    stage: 'onboard',
    kind: 'asset',
    title: 'Site harness',
    tag: '10 parts',
    summary:
      'This is what DSTBH makes: a harness tailored to one site. It is data, not a separate program, so one DSTBH serves every site.',
    parts: true,
    guard: 'Data, not a program. The same profile always gives the same harness.',
  },
  {
    id: 'request',
    stage: 'change',
    kind: 'decision',
    title: 'Change request',
    tag: 'someone asks',
    summary:
      'A person asks for a change to the site. Who asked is kept, because it matters at the end: the person who asked can never give the approval.',
    guard: 'The person who asked can never give the approval.',
  },
  {
    id: 'ticket',
    stage: 'change',
    kind: 'asset',
    title: 'Ticket',
    tag: 'filed',
    summary:
      'The request becomes a ticket. From here the work is done in cycles, and every cycle acts on behalf of exactly one named person.',
    guard: 'Every cycle acts on behalf of exactly one named person.',
  },
  {
    id: 'intake',
    stage: 'change',
    kind: 'run',
    title: 'Intake cycle',
    tag: 'intake',
    code: true,
    reads: true,
    summary: 'The first cycle plans the change and asks its questions before anything is built.',
    guard: 'Plans and asks questions before anything is built.',
  },
  {
    id: 'plan',
    stage: 'change',
    kind: 'decision',
    title: 'Plan approval',
    tag: 'by tier',
    summary:
      'The plan is approved before any work starts. There are four tiers, and the tier decides what approval a plan needs.',
    guard: 'Approved by tier, before work starts.',
  },
  {
    id: 'test_design',
    stage: 'change',
    kind: 'run',
    title: 'Test design cycle',
    tag: 'test_design',
    code: true,
    reads: true,
    summary:
      'Before the change is made, a cycle writes the checks for it. They have to fail on the page as it is, or they prove nothing.',
    guard: 'The checks must fail on the page as it is.',
  },
  {
    id: 'implement',
    stage: 'change',
    kind: 'run',
    title: 'Implement cycles',
    tag: 'implement',
    code: true,
    reads: true,
    summary:
      'Cycles make the change and keep going until the gate passes. Each cycle runs in a container: non-root, read-only root, no credential, default-deny network.',
    guard: 'Runs until the gate passes, inside a locked-down container.',
  },
  {
    id: 'preview',
    stage: 'change',
    kind: 'run',
    title: 'Preview and full gate',
    tag: 'full gate',
    summary: 'The finished change is put up as a preview, and the full gate is run against it.',
    guard: 'The full gate runs on the preview.',
  },
  {
    id: 'review',
    stage: 'change',
    kind: 'decision',
    title: 'Review and approval',
    tag: 'a person',
    summary:
      'A reviewer cohort looks at the preview, and a person approves it. Never the person who asked for the change.',
    quote: 'The person who asked can never give the approval.',
    guard: 'A person approves, and never the requester.',
  },
  {
    id: 'golive',
    stage: 'change',
    kind: 'release',
    title: 'Go-live',
    tag: 'all or nothing',
    summary: 'The change goes live all at once or not at all. There is no half-shipped state to clean up.',
    guard: 'All or nothing.',
  },
  {
    id: 'rollback',
    stage: 'change',
    kind: 'release',
    title: 'Roll back',
    tag: 'one action',
    summary:
      'One action rolls the latest go-live back. This is the “reversible” in the rule the whole system is built on.',
    quote: 'Correct, auditable and reversible beats fast.',
    guard: 'One action rolls the latest go-live back.',
  },
];

// from, to, and how the two are related. 'reads' edges are the site harness
// being read by the cycles of a change; 'undo' is the way back.
export const EDGES = [
  ['url', 'crawl', 'flow'],
  ['crawl', 'repo', 'flow'],
  ['repo', 'qa', 'flow'],
  ['qa', 'harness', 'flow'],
  ['harness', 'intake', 'reads'],
  ['harness', 'test_design', 'reads'],
  ['harness', 'implement', 'reads'],
  ['request', 'ticket', 'flow'],
  ['ticket', 'intake', 'flow'],
  ['intake', 'plan', 'flow'],
  ['plan', 'test_design', 'flow'],
  ['test_design', 'implement', 'flow'],
  ['implement', 'preview', 'flow'],
  ['preview', 'review', 'flow'],
  ['review', 'golive', 'flow'],
  ['golive', 'rollback', 'undo'],
];

// How the steps sit on the wide canvas: three rows of five.
export const ROWS = [
  ['url', 'crawl', 'repo', 'qa', 'harness'],
  ['request', 'ticket', 'intake', 'plan', 'test_design'],
  ['implement', 'preview', 'review', 'golive', 'rollback'],
];

export function stepById(id) {
  return STEPS.find((step) => step.id === id);
}

export function upstreamOf(id) {
  return EDGES.filter((edge) => edge[1] === id).map((edge) => stepById(edge[0]));
}

export function downstreamOf(id) {
  return EDGES.filter((edge) => edge[0] === id).map((edge) => stepById(edge[1]));
}

// Positions for the wide canvas, in pixels, from the width it has to fill.
// Returns the boxes of the two groups and of every step, plus the canvas height.
//
// `fit` says how much room five steps abreast have: 'roomy', 'close' or, on a
// canvas about as narrow as they can be read in, 'snug'. There the margins
// give way first, so that the steps keep what width there is, and the
// stylesheet draws a step's own edges closer to what is in it.
export function layout(width) {
  const fit = width >= 900 ? 'roomy' : width >= 780 ? 'close' : 'snug';
  const pad = fit === 'snug' ? 10 : 16;
  const inner = fit === 'snug' ? 10 : 14;
  const columns = 5;
  const gap = width >= 900 ? 28 : width >= 780 ? 20 : 14;
  const nodeWidth = (width - 2 * pad - 2 * inner - (columns - 1) * gap) / columns;
  const nodeHeight = 76;
  const head = 34; // room for a group's label
  const foot = 16;
  const bridge = 62; // between the two groups: the harness's connector
  const wrap = 40; // between the two rows of a change

  const x = (column) => Math.round(pad + inner + column * (nodeWidth + gap));
  const first = { x: pad, y: 12, width: width - 2 * pad, height: head + nodeHeight + foot };
  const second = {
    x: pad,
    y: first.y + first.height + bridge,
    width: width - 2 * pad,
    height: head + nodeHeight + wrap + nodeHeight + foot,
  };
  const rowY = [first.y + head, second.y + head, second.y + head + nodeHeight + wrap];
  const boxes = {};
  ROWS.forEach((row, rowIndex) => {
    row.forEach((id, column) => {
      boxes[id] = { x: x(column), y: rowY[rowIndex], width: Math.floor(nodeWidth), height: nodeHeight };
    });
  });
  return {
    width,
    height: second.y + second.height + 12,
    groups: { onboard: first, change: second },
    boxes,
    gap,
    fit,
    inset: inner,
  };
}
