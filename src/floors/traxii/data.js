// Facts for the Traxii floor. Every figure comes from the project itself (its
// loop blueprint, its board and its git history) as of December 2026. The
// repositories are private, so the floor describes them and links to nothing.

export const TABS = [
  { id: 'card', label: 'Card' },
  { id: 'docs', label: 'Docs', count: 12 },
  { id: 'runs', label: 'Runs' },
  { id: 'testflight', label: 'TestFlight' },
];

export const AS_OF = 'December 2026';

export const TAGS = [
  { group: 'kind', label: 'personal project' },
  { group: 'kind', label: 'agent harness' },
  { group: 'lang', label: 'Python' },
  { group: 'lang', label: 'Swift' },
  { group: 'lang', label: 'Kotlin' },
  { group: 'lang', label: 'TypeScript' },
  { group: 'lang', label: 'Rust' },
];

// The numbers in the rail. `note` is the caveat that belongs with the number.
export const FIGURES = [
  { label: 'Agent cycles', value: '14,000', unit: '+', note: 'attempts, not successes' },
  { label: 'Commits', value: '11,409', note: 'since 15 August 2026' },
  { label: 'Python test files', value: '1,248' },
  { label: 'Steering statements', value: '59', note: 'standing instructions' },
  { label: 'Suites in the gate', value: '6', note: 'run by the supervisor' },
  { label: 'Internal test builds', value: '130', note: 'cut hourly' },
];

export const RAILS = [
  { label: 'Timeout for one cycle', value: '45 min' },
  { label: 'Failed attempts before a task is Blocked', value: '3' },
  { label: 'Cycle budget for one task', value: '8' },
  { label: 'Completed work cycles between Director reviews', value: '10' },
];

// One window of the cycle log. Not an average.
export const WINDOW = { total: 100, landed: 38 };

export const DECEMBER_BUILD = [
  'Phone sign-in with a six-digit code',
  'Live chat',
  'Profiles you restyle by dragging “Gorp” onto the page',
];

// A map of the project, by role. Not a file listing: nothing here is a link.
export const PARTS = [
  { name: 'harness/', kind: 'folder', about: 'Python supervisor, scripts, the board, the dashboard, the tests' },
  { name: 'app/', kind: 'folder', about: 'The app itself, written in RDL: screens, components, themes' },
  { name: 'app-server/', kind: 'folder', about: 'TypeScript server that compiles RDL to IR and bytecode' },
  { name: 'ios/', kind: 'folder', about: 'Swift runtime: runs the bytecode, draws the screens' },
  { name: 'android/', kind: 'folder', about: 'Kotlin runtime: runs the bytecode, draws the screens' },
  { name: 'LOOP.md', kind: 'file', about: 'The loop’s blueprint, 1,143 lines' },
  { name: 'PLAN.md', kind: 'file', about: 'What to build; imported into the board at seed time' },
];

export const HOW_IT_WORKS = [
  {
    text: 'A task is a typed row in a database, not a paragraph in a prompt. Its type and its status pick the role that works on it.',
    doc: 'tasks',
    link: 'Tasks and roles',
  },
  {
    text: 'Every cycle starts a fresh agent. Its prompt is assembled from the database at that moment, so there are no context files to drift.',
    doc: 'prompt',
    link: 'Prompt assembly',
  },
  {
    text: 'The agent works in its own worktree. When it stops, the supervisor runs the gate itself. What the agent says about its tests is advisory.',
    doc: 'gate',
    link: 'The gate',
  },
  {
    text: 'A green gate and real movement on the board: the supervisor commits and lands the branch. A red gate: the code goes back to the last green commit. Every failed attempt is written down, and the next cycle on that task starts with the record in its prompt.',
    doc: 'supervisor',
    link: 'The supervisor',
  },
  {
    text: 'Every ten completed work cycles, a Director that does no work itself reads the whole board and re-orders it.',
    doc: 'director',
    link: 'The Director',
  },
];

// Documentation sections. The first one is the bare #/traxii/docs address.
export const DOC_GROUPS = [
  {
    title: 'The harness',
    sections: [
      { id: 'overview', title: 'Overview' },
      { id: 'supervisor', title: 'The supervisor' },
      { id: 'tasks', title: 'Tasks and roles' },
      { id: 'prompt', title: 'Prompt assembly' },
      { id: 'gate', title: 'The gate' },
      { id: 'worktrees', title: 'Parallel agents' },
      { id: 'providers', title: 'Providers and routing' },
      { id: 'director', title: 'The Director' },
      { id: 'steering', title: 'Steering' },
      { id: 'self-modification', title: 'Self-modification' },
      { id: 'alerts', title: 'Alerts' },
    ],
  },
  {
    title: 'The app',
    sections: [{ id: 'rdl', title: 'RDL' }],
  },
];

export const DOC_SECTIONS = DOC_GROUPS.flatMap((group) => group.sections);

export const LOOP_STEPS = [
  { who: 'supervisor', title: 'Pick', text: 'The ready task with the highest priority.' },
  { who: 'supervisor', title: 'Assemble', text: 'A prompt, built from the database.' },
  { who: 'agent', title: 'Work', text: 'A fresh agent, in its own worktree, on a timer.' },
  { who: 'supervisor', title: 'Gate', text: 'The suites, run by the supervisor.' },
  { who: 'supervisor', title: 'Land or record', text: 'A commit, or an attempt record.' },
];

export const CYCLE_KINDS = [
  { kind: 'work', when: 'A task is ready', who: 'Scoper, Researcher, Test Engineer or Implementer' },
  { kind: 'directional', when: 'Every 10 completed work cycles, by default', who: 'Director' },
  { kind: 'verification', when: 'No task is left in a working status', who: 'Verifier' },
];

export const DUTIES = [
  { who: 'Agent', does: 'Reads its prompt. Edits code in its own worktree. Moves its task on the board through scripts. Reports a result and exits.' },
  { who: 'Supervisor', does: 'Picks the task. Assembles the prompt. Starts and times the agent. Runs the gate. Commits. Records failed attempts. Blocks tasks that keep failing. Raises alerts.' },
];

// How a cycle can end, and what each ending costs the task.
export const OUTCOMES = [
  { outcome: 'success', tone: 'good', when: 'The agent finished, the gate is green and the board moved', task: 'Committed and landed', counts: 'No' },
  { outcome: 'failure', tone: 'critical', when: 'A red gate, or a green one with nothing changed on the board', task: 'Attempt recorded; after a red gate the code goes back to the last green commit', counts: 'Yes' },
  { outcome: 'timeout', tone: 'serious', when: 'No result after 45 minutes', task: 'Process group killed; attempt recorded', counts: 'Yes' },
  { outcome: 'crash', tone: 'serious', when: 'The agent process died', task: 'Attempt recorded', counts: 'Yes' },
  { outcome: 'quota', tone: 'warning', when: 'The provider account ran out', task: 'Account cools down; task goes back in the queue', counts: 'No' },
  { outcome: 'auth', tone: 'warning', when: 'The provider rejected the credentials', task: 'Account disabled and alerted; task goes back in the queue', counts: 'No' },
];

export const STATUSES = ['Scoping', 'TestEngineering', 'ImplementationEngineering'];

// Role selection is a total function of (type, status). Research tasks have no
// test or implementation phase, so those two cells do not exist.
export const ROLE_TABLE = [
  { type: 'Implementation', roles: ['Scoper', 'Test Engineer', 'Implementer'] },
  { type: 'Research', roles: ['Researcher', null, null] },
];

export const ROLES = [
  { role: 'Scoper', does: 'Turns an idea into a spec: concrete sub-tasks with blocking edges, pointers into the code, effort estimates, and the spec sections later cycles will need.' },
  { role: 'Researcher', does: 'Implements nothing. Produces findings and the new tasks that follow from them, writes a report, and completes.' },
  { role: 'Test Engineer', does: 'Writes adversarial end-to-end and API tests. They become the task’s acceptance criteria and stay in the regression suite for good. They must fail before the implementation exists.' },
  { role: 'Implementer', does: 'Implements to the scoped spec until the gate passes. Work it discovers on the way becomes a child task. Writes a completion report.' },
  { role: 'Director', does: 'Outside the table. Does no work; tends the board every ten completed work cycles.' },
  { role: 'Verifier', does: 'Outside the table. Audits every acceptance criterion in the plan against the running system and the full gate. A failure becomes a fix task; a pass ends the run.' },
];

export const PROMPT_LAYERS = [
  { name: 'Steering statements', about: 'Every enabled one, in order.', kept: true },
  { name: 'Role instructions', about: 'One template per reachable type × status.', kept: true },
  { name: 'The task', about: 'Title, bodies, ancestry, children, blockers, and its last three attempt records.' },
  { name: 'Spec sections', about: 'The ones the Scoper attached, plus a small core that is always there.' },
  { name: 'Tools', about: 'The enabled tools, each with its note.' },
  { name: 'Conventions', about: 'Repository conventions and the contract for finishing a cycle.' },
];

export const ADAPTERS = [
  { name: 'claude_code', drives: 'Claude Code' },
  { name: 'codex', drives: 'OpenAI Codex' },
  { name: 'kimi', drives: 'Kimi' },
  { name: 'ollama', drives: 'Local models served by Ollama' },
  { name: 'opencode', drives: 'OpenCode' },
  { name: 'mock', drives: 'An offline stand-in the tests use to exercise rotation and cooldown' },
];

export const ADAPTER_DUTIES = [
  'Build the command. The prompt goes in on standard input, never as an argument.',
  'Set the environment.',
  'Classify how the run ended: ok, quota, auth or crash.',
  'Parse the usage the provider reported.',
];

// The six suites of the gate, by the names the gate script gives them.
export const GATE_SUITES = [
  { name: 'api', checks: 'The harness API and database, in pytest' },
  { name: 'e2e', checks: 'The dashboard in a real browser, in Playwright' },
  { name: 'typecheck', checks: 'Static type checks' },
  { name: 'rdl', checks: 'The app server and its RDL compiler, in Vitest' },
  { name: 'ios', checks: 'The iOS test suite' },
  { name: 'android', checks: 'The Android test suite' },
];

export const SELFMOD_RAILS = [
  { title: 'Self-check before finishing', text: 'A cycle that edits the supervisor or its scripts must pass a self-check before it may finish: imports, schema integrity, adapter loading, the settings inventory, and a dry-run prompt assembly against a real ready task.' },
  { title: 'Restart, never reload', text: 'The running supervisor never re-imports edited code. Once the change is committed it exits with code 42, and the run script starts it again on the new code. That exit does not count as a crash.' },
  { title: 'The good tag moves only at boot', text: 'A freshly started supervisor that passes the self-check and writes its first heartbeat moves the last-known-good tag. Nothing else can, so the tag never points at code that has not actually booted.' },
  { title: 'Three crashes, one revert', text: 'Three crashes inside five minutes put the supervisor and its scripts back to the last-known-good tag, commit the revert and restart. The task whose change was reverted is marked Blocked, with the crash log attached.' },
  { title: 'A second crash loop halts', text: 'If it crash-loops again within half an hour of a revert, the cause is not the supervisor’s code, so it stops restarting and waits for me.' },
  { title: 'The scripts have a failsafe of their own', text: 'If the supervisor’s own calls into its scripts fail two cycles running, it puts the scripts back to the last-known-good tag without stopping.' },
];

export const RDL_STAGES = [
  { stage: 'Source', where: 'app/', text: 'Screens, components and themes written in RDL, with authoring tools in Rust.' },
  { stage: 'Compiler', where: 'server', text: 'The server compiles RDL to a versioned IR and stack bytecode.' },
  { stage: 'Runtimes', where: 'phone', text: 'Swift draws it with CALayer and Core Graphics. Kotlin draws it with Canvas and RenderNode.' },
];

export const RDL_FIGURES = [
  { label: 'Symbols in the language', value: '934', note: 'up from 682' },
  { label: 'Opcodes in the bytecode', value: '52', note: 'up from 43' },
  { label: 'Components', value: '13' },
  { label: 'Themes', value: '42' },
];

export const CHANNELS = [
  { platform: 'iPhone', channel: 'TestFlight internal testing', needs: 'iOS 18 or later' },
  { platform: 'Android', channel: 'Firebase App Distribution', needs: 'Invitation by email' },
];
