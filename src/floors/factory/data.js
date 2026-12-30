// Everything this floor says, as data. The figures come from my own
// repositories and ledgers. Work for other companies is described by shape only.

const REPO = 'https://github.com/zwingthomas/portfolio3js/blob/main/';

export const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'method', label: 'Method' },
  { id: 'registry', label: 'Registry' },
  { id: 'run', label: 'Run one' },
];

// ---- three words, three scopes ----------------------------------------------

export const SCOPES = [
  {
    id: 'harness',
    term: 'Harness',
    scope: 'The loop around one agent',
    definition:
      'Everything around one coding agent that makes its work repeatable: the prompt it starts from, the tools it may use, the gate that decides whether the work counts, and the supervisor that starts it again.',
    parts: ['A fresh context every iteration', 'A gate the agent cannot move', 'A timeout', 'A retry'],
  },
  {
    id: 'orchestrator',
    term: 'SDLC orchestrator',
    scope: 'The system around many agents',
    definition:
      'A system that moves work through the software lifecycle across many agents. It scopes tasks, routes each one to a role, keeps the state outside any one context, reviews the work and integrates it.',
    parts: ['Typed tasks', 'Roles', 'State', 'Review', 'Integration'],
  },
  {
    id: 'factory',
    term: 'Software factory',
    scope: 'The whole thing, delivered to a company',
    definition:
      'A harness and an orchestrator fitted to one company’s code, rules and risks, so that a plan goes in and tested, reviewed software comes out with very little human attention.',
    parts: ['A seed package goes in', 'Working software comes out'],
  },
];

// ---- headline figures ---------------------------------------------------------

// The five numbers the floor leads with. Each was measured on one system in
// the registry, and opens it. `project` is the project in the curated gallery
// whose icon, if it has one, stands beside the source's name.
export const HEADLINES = [
  {
    metric: 'Agent cycles',
    source: 'Traxii',
    system: 'traxii',
    project: 'traxii',
    value: '14,000',
    unit: '+',
    note: 'since August 2026',
  },
  {
    metric: 'Commits landed',
    source: 'Traxii',
    system: 'traxii',
    project: 'traxii',
    value: '11,409',
    note: 'since 15 August 2026',
  },
  {
    metric: 'Loop hours',
    source: 'Traxy',
    system: 'traxy-loop',
    project: 'traxy',
    value: '526',
    note: '121,027 agent turns',
  },
  { metric: 'Releases', source: 'DSTBH', system: 'dstbh', project: 'dstbh', value: '14', note: 'in under a month' },
  {
    metric: 'Checks',
    source: 'First pack',
    system: 'packs',
    value: '183',
    note: '33 faults found in review, all fixed',
  },
];

// ---- the registry ---------------------------------------------------------------

export const KINDS = {
  harness: 'Harness',
  orchestrator: 'Orchestrator',
  factory: 'Factory',
  team: 'Team harness',
};

// `started` sorts the table; `at` places the system on the timeline as a
// fraction of the way from 1 June to 31 December 2026 (null: not shown).
// `takes` and `gives` say what goes into a system and what comes out of it.
// `gallery` names the project in the curated gallery (src/content/gallery.js)
// whose icon stands beside the system, the shots to show for it, by position,
// and a line saying what they are. Each shot was looked at before it was
// listed: for Traxy, 2 is the demo dashboard in five themes, 1 the iOS
// dashboard in demo mode, 5 the web app's Trackers tab with a test account.
// A value this page does not publish is left empty, never guessed at.
export const SYSTEMS = [
  {
    id: 'traxy-loop',
    gallery: { project: 'traxy', shots: [2, 1, 5], lead: 'Traxy, the app this loop built.' },
    name: 'Traxy loop',
    kind: 'harness',
    started: '2026-06-10',
    startedLabel: 'Jun 2026',
    at: 0.07,
    supervisor: 'Bash watchdog',
    state: 'Ledger file',
    gate: 'Four test suites',
    scale: '3,145 commits',
    status: { tone: 'idle', label: 'First generation' },
    takes: "One app's repository",
    gives: 'Commits and TestFlight builds',
    change: 'A bash loop and a watchdog.',
    summary:
      'The first one. A bash loop wrapped around a coding agent, pointed at Traxy, a habit tracker of mine, with a watchdog script standing over it. Most of what the later systems do started here as a line added to that script.',
    config: [
      ['Supervisor', 'A bash watchdog script'],
      ['Record', 'A ledger: 4,633 rows, 3,498 of them productive'],
      ['Gate', 'pytest, jest, end-to-end and Maestro suites'],
      ['Shipped', 'TestFlight builds 13 to 158'],
    ],
    tiles: [
      { label: 'Ledger rows', value: '4,633', note: '3,498 productive' },
      { label: 'Agent turns', value: '121,027' },
      { label: 'Loop hours', value: '526' },
      { label: 'Commits', value: '3,145' },
    ],
  },
  {
    id: 'zubie-harness',
    name: 'Team harness at Zubie',
    kind: 'team',
    started: '2026-06-15',
    startedLabel: 'Jun 2026',
    at: 0.07,
    supervisor: 'Engineer in the loop',
    state: 'The repository',
    gate: 'Hooks and an audit log',
    scale: '81 files',
    status: { tone: 'good', label: 'In use' },
    takes: "An engineer's session",
    gives: 'Changes under hooks and an audit log',
    change: 'The same discipline, for a team of engineers.',
    summary:
      'A Claude Code harness for the core production repository at Zubie, where I work. It is not an unattended loop: an engineer drives, and the harness supplies the contract, the tools and the guardrails. It was merged in June 2026 after a two-round security review.',
    config: [
      ['Contract', 'CLAUDE.md'],
      ['Tools', 'Six skills, 14 slash commands, seven subagents'],
      ['Rails', '19 lifecycle hooks: deny hooks on .env and secrets, a two-strike coding-standards hook'],
      ['Record', 'An audit log written after every tool use'],
      ['Integrations', 'MCP servers for the tracker, source control, chat and live library docs'],
      ['HUD', 'A VS Code status-bar extension: model, context, cache hit rate, tokens, with a spend cap'],
    ],
    tiles: [
      { label: 'Files in the harness', value: '81' },
      { label: 'Security review', value: '2', unit: 'rounds' },
    ],
    parts: [
      { label: 'Lifecycle hooks', value: 19 },
      { label: 'Slash commands', value: 14 },
      { label: 'Subagents', value: 7 },
      { label: 'Skills', value: 6 },
    ],
  },
  {
    id: 'site-loop',
    name: "This site's loop",
    kind: 'harness',
    started: '2026-06-26',
    startedLabel: '26 Jun 2026',
    at: 0.12,
    supervisor: 'ralph-watchdog.sh',
    state: 'PROGRESS.md and sentinels',
    gate: 'Build and lint',
    scale: '13 commits',
    status: { tone: 'good', label: 'Done' },
    takes: 'A prompt with eleven milestones',
    gives: 'A 3D arcade, in 13 commits',
    change: 'The same loop, stripped down and made finite.',
    summary:
      'The Traxy loop cut down to a finite job: build a 3D arcade into the previous version of this site. A prompt with a milestone plan, a watchdog, a build gate, and sentinel files that stop it. It is public, in this site’s repository, and the machine room downstairs takes it apart.',
    config: [
      ['Prompt', 'PROMPT.md, 178 lines: an operating contract and milestones M0 to M10, each with an acceptance line'],
      ['Supervisor', 'ralph-watchdog.sh, 713 lines; every iteration starts with a fresh context'],
      ['Gate', 'scripts/build-guard.sh: the production build and the linter must both pass'],
      ['Stops', 'Exit 0 when done, 2 at the iteration cap, 3 when blocked or after three stalls in a row, 4 on the kill file'],
      ['Stall rule', '300 seconds of silence and the watchdog restarts the iteration'],
      ['Steering', '.ralph/STEER.md re-ranks the work and can never weaken a gate'],
    ],
    tiles: [
      { label: 'Working iterations', value: '10', note: '449 turns' },
      { label: 'Loop time', value: '3.74', unit: 'hours' },
      { label: 'Commits', value: '13', note: '55 files, 12,704 lines' },
      { label: 'Tests passing', value: '162' },
    ],
    links: [
      { label: 'PROMPT.md', href: `${REPO}PROMPT.md` },
      { label: 'ralph-watchdog.sh', href: `${REPO}ralph-watchdog.sh` },
      { label: 'scripts/build-guard.sh', href: `${REPO}scripts/build-guard.sh` },
    ],
    caveat:
      'The instructive failure: when the session hit its limit, the loop did not stop. It started 101 more iterations, and each came back in about six seconds having done nothing. Failover did not work here. Traxii’s supervisor now reads quota messages and cools a provider down, doubling the wait on each repeat.',
    ride: { slug: 'machine-room', label: 'See it in the machine room' },
  },
  {
    id: 'traxii',
    gallery: { project: 'traxii', shots: [] },
    name: 'Traxii',
    kind: 'orchestrator',
    started: '2026-08-15',
    startedLabel: 'Aug 2026',
    at: 0.35,
    supervisor: 'Python supervisor',
    state: 'SQLite',
    gate: 'Six suites, supervisor-run',
    scale: '14,000+ cycles',
    status: { tone: 'good', label: 'Running' },
    takes: 'Typed tasks',
    gives: 'Commits that pass six suites',
    change: 'A Python supervisor, SQLite state, role prompts, a supervisor-run gate, worktrees.',
    summary:
      'Where the loop became an orchestrator. A Python supervisor owns the gate check, the commit, the timeout and the retry. Tasks are typed, state lives in SQLite, and each agent’s prompt is assembled from the database for the role it is playing. It builds a native iOS and Android app, and after a hand-built first phase the loop built most of the rest of itself.',
    config: [
      ['Supervisor', 'Python, with a watchdog and a crash-loop guard'],
      ['State', 'SQLite; every prompt is assembled from the database'],
      ['Tasks', 'Research and Implementation, moving Scoping → Test engineering → Implementation → Completed or Blocked'],
      ['Roles', 'Set by task type and status: Scoper, Researcher, Test Engineer, Implementer, plus a Director and a Verifier'],
      ['Gate', 'Six suites, run by the supervisor; the agent’s claim that tests pass is advisory'],
      ['Limits', 'A 45-minute timeout, three retries, eight cycles a task'],
      ['Parallel work', 'Each agent in its own worktree and branch, integrated one at a time'],
      ['Providers', 'Adapters with quota rotation and cooldowns, routed by effort band'],
    ],
    tiles: [
      { label: 'Agent cycles', value: '14,000', unit: '+' },
      { label: 'Commits', value: '11,409', note: 'since 15 August 2026' },
      { label: 'Gate suites', value: '6' },
      { label: 'Timeout', value: '45', unit: 'min' },
    ],
    ride: { slug: 'traxii', label: 'Go to the Traxii floor' },
  },
  {
    id: 'packs',
    name: 'Instruction packs',
    kind: 'factory',
    started: '2026-11-10',
    startedLabel: 'Nov 2026',
    at: 0.77,
    supervisor: 'loop.sh',
    state: 'tasks.json via plan.py',
    gate: 'gate.sh, self-tested',
    scale: '159 seeded tasks',
    status: { tone: 'good', label: 'In use' },
    takes: 'A seed prompt',
    gives: 'A pack that runs unattended',
    change: 'Rails in code, a plan tool, model routing, lanes.',
    summary:
      'The factory in a folder. A seed prompt produces a whole instruction pack: the procedure, the supervisor, the plan, the gate and the specs. I go over it by hand, then it runs. One task per iteration, every iteration in a fresh agent context, with the rails in code instead of in the prompt.',
    config: [
      ['Supervisor', 'loop.sh'],
      ['State', 'plan/tasks.json, read and written only through tools/plan.py'],
      ['Gate', 'tools/gate.sh, with a self-test that plants five defects'],
      ['Routing', 'A model route on every task'],
      ['Parallel work', 'Up to seven lanes'],
      ['Questions', 'plan/HUMAN_QUEUE.md'],
    ],
    tiles: [
      { label: 'Seeded tasks, first pack', value: '159', note: 'in twelve milestones' },
      { label: 'Mechanical checks', value: '183' },
      { label: 'Faults found and fixed', value: '33' },
      { label: 'Still open, and listed', value: '25' },
    ],
    tab: { id: 'method', label: 'Read the method' },
  },
  {
    id: 'dstbh',
    gallery: { project: 'dstbh', shots: [] },
    name: 'DSTBH',
    kind: 'factory',
    started: '2026-11-27',
    startedLabel: '27 Nov 2026',
    at: 0.84,
    supervisor: 'The platform itself',
    state: 'PostgreSQL',
    gate: 'Check profile and a person',
    scale: '14 releases',
    status: { tone: 'good', label: 'In use' },
    takes: 'A request to change a site',
    gives: 'A preview a person approves',
    change: 'A harness that makes harnesses.',
    summary:
      'A harness that makes harnesses: one tailored site harness for every website it looks after. A site harness is data, not a separate program, so one DSTBH serves every site. Every change runs request, ticket, plan, failing checks, implementation, preview, review, and a person’s approval before go-live. It is what copies a venue’s website into a private preview for Seventy7Seventy7.',
    config: [
      ['Makes', 'One site harness per website: profile, checks, steering, allowlists, budget, risk rules'],
      ['State', 'PostgreSQL'],
      ['Gate', 'The site’s check profile, a reviewer cohort, then a person approves'],
      ['Rule', 'The person who asked can never give the approval'],
      ['Undo', 'Go-live is all or nothing, and one action rolls the latest one back'],
    ],
    tiles: [
      { label: 'Releases', value: '14', note: '0.1.0 to 0.14.0' },
      { label: 'First to latest', value: '25', unit: 'days' },
    ],
    maturity: [
      { label: 'Preview', value: 7 },
      { label: 'Pilot', value: 6 },
      { label: 'Production candidate', value: 1 },
    ],
    ride: { slug: 'dstbh', label: 'Go to the DSTBH floor' },
  },
  {
    id: 'qarness',
    name: 'QArness',
    kind: 'harness',
    started: '',
    startedLabel: '',
    at: null,
    supervisor: '',
    state: '',
    gate: '',
    scale: '',
    status: { tone: 'good', label: 'Proven in Traxii' },
    takes: 'A change',
    gives: 'The tests that must run',
    change: '',
    summary:
      'A harness for testing. It builds the test pipelines, and for any given change it decides which tests have to run. It was first proven inside the Traxii harness.',
    config: [
      ['Builds', 'Test pipelines'],
      ['Decides', 'Which tests must run for a given change'],
      ['First proven', 'Inside the Traxii harness'],
    ],
    ride: { slug: 'traxii', label: 'Go to the Traxii floor' },
  },
  {
    id: 'zubie-ops',
    name: 'Operations harness at Zubie',
    kind: 'harness',
    started: '',
    startedLabel: '',
    at: null,
    supervisor: '',
    state: '',
    gate: '',
    scale: '',
    status: { tone: 'good', label: 'In use' },
    takes: 'Linear tickets, Slack alerts',
    gives: 'A loop of automation',
    change: '',
    summary:
      'At Zubie, where I work. It takes in Linear tickets and alerting Slack messages and turns them into a loop of automation and continual improvement.',
    config: [
      ['Tickets', 'From Linear'],
      ['Alerts', 'Alerting messages from Slack'],
      ['Loop', 'Automation and continual improvement'],
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise harness',
    kind: 'harness',
    started: '',
    startedLabel: '',
    at: null,
    supervisor: '',
    state: '',
    gate: '',
    scale: '',
    status: { tone: 'warning', label: 'In development' },
    takes: 'Tagged Azure DevOps tickets',
    gives: 'GitHub pull requests',
    change: '',
    summary:
      'For a regulated Fortune 500 company, which is not named here. A ticket tagged for the harness in Azure DevOps comes out the other end as a GitHub pull request. It is in development. Alert in, supervised remediation out is in its early stages.',
    config: [
      ['For', 'A regulated Fortune 500 company, not named here'],
      ['Stack', 'Python and React'],
      ['Agents', 'A seat for each employee on the GitHub Copilot CLI and SDK'],
      ['Planned', 'An internal LLM gateway'],
      ['Early stages', 'Alert in, supervised remediation out'],
    ],
    tab: { id: 'method', label: 'Read the method' },
  },
  {
    id: 'companies',
    name: 'Factories for other companies',
    kind: 'factory',
    started: '',
    startedLabel: 'Withheld',
    at: null,
    supervisor: 'Withheld',
    state: 'Withheld',
    gate: 'Withheld',
    scale: 'Withheld',
    status: { tone: 'idle', label: 'Not shown here' },
    takes: 'Withheld',
    gives: 'Withheld',
    change: '',
    summary:
      'Factories built for several Fortune 500 companies and several startups. A different one for each, because each company’s code, rules and risks are different, and each made by the same method. Those companies are not named here: this row holds no names, no dates and no figures.',
    config: [
      ['For', 'Several Fortune 500 companies and several startups'],
      ['Shape', 'A different factory for each'],
      ['Method', 'Seed prompt, seed package, the going-over, then the run'],
    ],
    tab: { id: 'method', label: 'Read the method' },
  },
];

export const MONTHS = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Traxy loop: tests in each suite at the start and at the latest count.
export const RATCHET = {
  large: [
    { label: 'pytest', start: 2049, end: 7008 },
    { label: 'jest', start: 0, end: 4967 },
  ],
  small: [
    { label: 'Maestro', start: 0, end: 90 },
    { label: 'End-to-end', start: 5, end: 35 },
  ],
};

export const WATCHDOG = [
  { label: 'First snapshot', value: 283 },
  { label: 'Second snapshot', value: 364 },
  { label: 'Third snapshot', value: 718 },
];

// From scripts/build-guard.sh in this site's repository, trimmed.
export const GUARD_EXCERPT = `run_step build "Vite production build" || build_rc=1
run_step lint  "ESLint"                || lint_rc=1

if [ "$build_rc" -eq 0 ] && [ "$lint_rc" -eq 0 ]; then
  return 0
fi

# Distinct exit codes so callers can tell which leg failed.
if [ "$build_rc" -ne 0 ] && [ "$lint_rc" -ne 0 ]; then
  return 3
elif [ "$build_rc" -ne 0 ]; then
  return 1
else
  return 2
fi`;

// ---- the method -----------------------------------------------------------------

export const STEPS = [
  {
    id: 'seed-prompt',
    step: '01',
    title: 'Seed prompt',
    line: 'One prompt that asks for the package, not the product.',
    body: [
      'I do not ask a model to build the software. I ask it to write everything a loop will need in order to build the software without me: the procedure, the plan, the gate, the specs.',
      'What the prompt cannot know, it has to ask or admit. On the first pack, four questions were asked, and 21 assumptions were written down.',
    ],
    figures: [
      { value: '4', label: 'questions asked' },
      { value: '21', label: 'assumptions written down' },
    ],
  },
  {
    id: 'seed-package',
    step: '02',
    title: 'Seed package',
    line: 'An instruction pack: everything the loop needs, in one folder.',
    body: [
      'What comes back is a folder, not an app. A launcher, the per-iteration procedure, a supervisor, a plan that can only be touched through a tool, a gate that tests itself, numbered specs, and the assumptions in a file of their own.',
      'The first pack seeded 159 tasks in twelve milestones, each with an acceptance line, its dependencies and a model route.',
    ],
    figures: [
      { value: '159', label: 'seeded tasks' },
      { value: '12', label: 'milestones' },
    ],
  },
  {
    id: 'going-over',
    step: '03',
    title: 'The going-over',
    line: 'Every file argued, checked and attacked, by hand.',
    body: [
      'This is the slow part, and it is the part that makes the rest work. A generated package reads as finished long before it is. So every file is argued, checked and attacked, and every claim in it is graded by how it is known, from T1, a deduction, down to T6, an assumption.',
      'The first pack went through 183 mechanical checks. The going-over turned up 33 faults, and all 33 were fixed. Twenty-five things were still open afterwards, and they are listed as open, not hidden. A person then rewrote every spec and the plan to match.',
    ],
    figures: [
      { value: '183', label: 'mechanical checks' },
      { value: '33', label: 'faults, all fixed' },
      { value: '25', label: 'still open, listed' },
    ],
  },
  {
    id: 'the-run',
    step: '04',
    title: 'The run',
    line: 'One task per iteration, each in a fresh context, until the plan is done.',
    body: [
      'Then it runs unattended. One task per iteration, every iteration in a fresh agent context. The rails are in code, not in the prompt: the supervisor starts each iteration, the plan tool is the only way to touch the plan, and the gate decides what counts as done. Up to seven lanes work at once.',
      'When a task needs something only a person has, it goes to the human queue and the loop carries on. The first pack’s queue took 136 entries, and 123 of them are closed.',
    ],
    figures: [
      { value: '7', label: 'lanes at most' },
      { value: '136', label: 'human-queue entries' },
      { value: '123', label: 'of them closed' },
    ],
  },
];

// What the harnesses have in common, whoever they are for. `system` is the
// registry entry that shows the trait at work.
export const FAMILY = [
  {
    id: 'cycles',
    trait: 'Runs made of cycles, operated from the web',
    line: 'A run is a shared process the whole team can see, not one developer’s terminal session.',
  },
  {
    id: 'ticket',
    trait: 'Ticket in, pull request out',
    line: 'The enterprise harness takes Azure DevOps tickets tagged for it and returns GitHub pull requests.',
    system: 'enterprise',
  },
  {
    id: 'alert',
    trait: 'Alert in, supervised remediation out',
    line: 'An alert starts a remediation that a person supervises. At Zubie, alerting messages already feed the operations harness. In the enterprise harness this is in its early stages.',
    system: 'zubie-ops',
  },
  {
    id: 'generated',
    trait: 'The harness is generated too',
    line: 'An enterprise harness can be assembled by a single prompt, run in a Ralph loop. That makes building the harness repeatable, measurable and improvable.',
  },
  {
    id: 'tests',
    trait: 'A harness that decides what to test',
    line: 'QArness builds the test pipelines and decides which tests must run for a given change. It was first proven inside the Traxii harness.',
    system: 'qarness',
  },
];

export const HUMAN_QUEUE = [
  { label: 'Closed', value: 123 },
  { label: 'Open', value: 13 },
];

// The anatomy of a seed package. `depth` indents the tree.
export const PACKAGE = [
  {
    path: 'README.md',
    depth: 0,
    name: 'README.md',
    role: 'The map',
    what: 'What the package builds, how the folder is laid out, and how to start it.',
    why: 'A person has to be able to audit the pack before it runs. This is where they start.',
  },
  {
    path: 'INITIATE.md',
    depth: 0,
    name: 'INITIATE.md',
    role: 'The launcher',
    what: 'A one-word launcher. That word starts the run.',
    why: 'Starting a factory should not depend on someone retyping a long prompt correctly. Everything else is already written down in the files beside it.',
  },
  {
    path: 'PROMPT.md',
    depth: 0,
    name: 'PROMPT.md',
    role: 'The per-iteration procedure',
    what: 'What one iteration does, read from the top every time: one task, start to finish, then stop.',
    why: 'Every iteration starts in a fresh agent context, so the procedure cannot live in anyone’s memory. It lives here.',
  },
  {
    path: 'loop.sh',
    depth: 0,
    name: 'loop.sh',
    role: 'The supervisor',
    what: 'The script that starts each iteration, one task at a time, and keeps going until the plan is done or something stops it.',
    why: 'The rails belong in code, not in the prompt. An agent can talk itself out of an instruction. It cannot talk a shell script out of a loop.',
    sketch: {
      title: 'A sketch of the idea, not a real file',
      code: `while task=$(tools/plan.py next); do    # one task per iteration
  start_agent --fresh-context PROMPT.md   # nothing carried over
  tools/gate.sh && tools/plan.py done "$task" \\
                || tools/plan.py failed "$task"
done`,
    },
  },
  {
    path: 'tools/',
    depth: 0,
    name: 'tools/',
    dir: true,
  },
  {
    path: 'tools/plan.py',
    depth: 1,
    name: 'plan.py',
    role: 'The only interface to the plan',
    what: 'Agents read the next task and report on it through this tool. Nothing edits the plan file directly.',
    why: 'An agent cannot move its own goalposts. If the plan’s rules are code, a task cannot be quietly marked done, reordered or rewritten.',
  },
  {
    path: 'tools/gate.sh',
    depth: 1,
    name: 'gate.sh',
    role: 'The gate',
    what: 'The checks that decide whether an iteration’s work counts. It comes with a self-test that plants five defects and expects the gate to catch them.',
    why: 'A gate that has gone soft passes everything. The self-test fails first, before the gate is trusted with real work.',
  },
  {
    path: 'specs/',
    depth: 0,
    name: 'specs/',
    dir: true,
  },
  {
    path: 'specs/numbered',
    depth: 1,
    name: '01 … numbered requirements',
    role: 'The requirements',
    what: 'Numbered requirements, so a task, a test and a review comment can all point at the same sentence.',
    why: 'Prefer a spec change to a longer prompt. When the output is wrong, this is the file that changes.',
  },
  {
    path: 'specs/ASSUMPTIONS.md',
    depth: 1,
    name: 'ASSUMPTIONS.md',
    role: 'What was assumed instead of asked',
    what: 'Every assumption the package rests on, written down. The first pack has 21.',
    why: 'An assumption nobody wrote down turns into a requirement nobody agreed to. Here a person can strike it out.',
  },
  {
    path: 'plan/',
    depth: 0,
    name: 'plan/',
    dir: true,
  },
  {
    path: 'plan/tasks.json',
    depth: 1,
    name: 'tasks.json',
    role: 'The plan',
    what: 'Every task, each with an acceptance line, its dependencies and a model route. The first pack seeded 159 of them in twelve milestones.',
    why: 'The acceptance line is what the gate holds the work to. The route sends each task to a model that fits it.',
    sketch: {
      title: 'Shape of one task. The values are illustrative',
      code: `{
  "id": "M03-T07",
  "title": "Rate-limit the public API",
  "acceptance": "A 61st request inside a minute gets a 429, proven by a test",
  "depends_on": ["M03-T02"],
  "route": "small"
}`,
    },
  },
  {
    path: 'plan/HUMAN_QUEUE.md',
    depth: 1,
    name: 'HUMAN_QUEUE.md',
    role: 'Questions for a person',
    what: 'Where a task goes when it needs a credential or a decision. On the first pack: 136 entries, 123 closed.',
    why: 'A credential or decision gap blocks one task, not the loop. The loop files the question and works on something else.',
  },
  {
    path: 'seed/',
    depth: 0,
    name: 'seed/',
    dir: true,
  },
  {
    path: 'seed/AGENTS.md',
    depth: 1,
    name: 'AGENTS.md, CLAUDE.md',
    role: 'Standing instructions',
    what: 'The instruction files the agents load, seeded into the project the factory builds.',
    why: 'Conventions belong where every agent will read them at the start of every context, not in whichever prompt happened to mention them.',
  },
  {
    path: 'proofs/',
    depth: 0,
    name: 'proofs/',
    role: 'The going-over, kept',
    what: 'The record of the review: each file argued, checked and attacked, each claim with its evidence tier from T1 to T6.',
    why: 'Anyone can ask why a line in the pack is believed. The answer is on file, and so is the list of what is still open.',
  },
  {
    path: 'costs/',
    depth: 0,
    name: 'costs/',
    role: 'What the run spends',
    what: 'A record of what the iterations cost.',
    why: 'Routing is a spending decision. It should rest on a record, not a feeling. The figures themselves stay private.',
  },
];

// Rules written into the harnesses, quoted from my own files.
export const PRINCIPLES = [
  {
    quote: 'Enforce in code whatever must always hold; keep the prompt for what code cannot check.',
    gloss: 'A rule in a prompt is a request. A rule in the supervisor is a fact.',
  },
  {
    quote: 'An agent cannot move its own goalposts.',
    gloss: 'The gate, the acceptance line and the plan sit where the agent cannot edit them.',
  },
  {
    quote: 'Any operation an agent performs twice must become a script.',
    gloss: 'Repeated steps are where drift starts. A script does the same thing the hundredth time.',
  },
  {
    quote: 'Prefer a spec change to a longer prompt.',
    gloss: 'When the output is wrong, fix what it was told to build, not how loudly it was told.',
  },
  {
    quote: 'A credential/decision gap blocks ONE task, not the loop.',
    gloss: 'The question goes to the human queue. Everything else keeps moving.',
  },
  {
    quote: 'A halted loop found at 7am beats a machine that crash-cycled for four hours.',
    gloss: 'Stopping is a feature. Three stalls in a row and this site’s watchdog exits instead of burning the night.',
  },
  {
    quote: 'The build/lint gate is necessary but NOT sufficient; a browser render smoke is the real proof.',
    gloss: 'Green checks say the code compiles. Only running the thing says it works.',
  },
];

// Where this floor sends a visitor next. The floor's own key and name are
// read from the building's directory, so they are never out of date here.
export const NEXT = [
  {
    slug: 'traxii',
    line: 'The orchestrator, up close: supervisor, task ontology, gate, and the app it builds.',
  },
  {
    slug: 'dstbh',
    line: 'The harness that makes harnesses, one for every site it looks after.',
  },
  {
    slug: 'machine-room',
    line: 'The loop that built part of this site, with its prompt, watchdog and gate in the open.',
  },
  {
    slug: 'archive',
    line: 'What I built before 2026, kept as a lab notebook.',
  },
];
