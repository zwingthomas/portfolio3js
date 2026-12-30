// The track record, as plain rows. The Record floor loads these into its query
// console; the résumé desk draws its job-description matcher from them.
//
// Every figure here comes from the owner's own résumés and repositories, and a
// few rows from the experience list of the previous version of this site, his
// own published account of the same work; the line above such a row says so.
// Dates are 'YYYY-MM' where the month is known, 'YYYY' where only the year is,
// and null for "present". The work for other companies has no start date
// either: those dates are withheld, and the companies are not named.

export const ROLES = [
  {
    id: 'traxii',
    kind: 'project',
    org: 'Traxii',
    title: 'Creator, Architect & Operator',
    start: '2026-08',
    end: null,
    sector: 'Agent harness',
    summary:
      'An autonomous multi-agent engineering harness, and the native iOS and Android app it builds.',
    stack: ['Python', 'FastAPI', 'SQLite', 'React', 'TypeScript', 'Swift', 'Kotlin', 'Rust', 'pytest', 'Playwright'],
  },
  {
    id: 'dstbh',
    kind: 'project',
    org: 'DSTBH',
    title: 'Creator',
    start: '2026-11',
    end: null,
    sector: 'Agent harness',
    summary: 'A harness that makes harnesses: one tailored site harness for every website it looks after.',
    stack: ['Python', 'FastAPI', 'SQLAlchemy', 'PostgreSQL', 'React', 'Anthropic SDK'],
  },
  {
    id: 'factories',
    kind: 'factory',
    org: 'Software factories',
    title: 'Builder',
    start: null,
    end: null,
    sector: 'Agent harness',
    summary:
      'Harnesses and software factories built for other companies: several Fortune 500 companies and several startups, a different one for each. The companies are not named and the dates are withheld.',
    stack: [],
  },
  {
    id: 'zubie',
    kind: 'role',
    org: 'Zubie',
    title: 'Backend Software Engineer',
    start: '2025',
    end: null,
    sector: 'Vehicle telematics SaaS',
    summary:
      'Python on Google App Engine and Cloud Run, Cloud Tasks, Firestore; fleet accounts up to about 60,000 vehicles; OEM and billing integrations.',
    stack: [
      'Python',
      'Google Cloud',
      'App Engine',
      'Cloud Run',
      'Cloud Tasks',
      'Cloud Build',
      'Firestore',
      'Datastore',
      'BigQuery',
      'Terraform',
      'GitHub Actions',
      'Ruff',
      'uv',
      'Claude Code',
    ],
  },
  {
    id: 'kohls',
    kind: 'role',
    org: "Kohl's",
    title: 'Site Reliability Engineer II',
    start: '2022-03',
    end: '2025',
    sector: 'Fortune 500 retail',
    summary:
      'OpenShift, Kubernetes, Airflow, Dynatrace; peak-season order flow at national scale. The team’s goal: reduce MTTR and MTTD.',
    stack: [
      'OpenShift',
      'Kubernetes',
      'Airflow',
      'Dynatrace',
      'Splunk',
      'Prometheus',
      'Grafana',
      'Python',
      'FastAPI',
      'Gunicorn',
      'pytest',
      'React',
      'Bootstrap',
      'Nginx',
      'Redis',
      'Memorystore',
      'Helm',
      'Vault',
      'Docker',
      'GitLab CI',
      'Okta',
      'PowerShell',
      'Bash',
      'Spring',
      'JavaScript',
      'Selenium',
      'Google Cloud',
    ],
  },
  {
    id: 'chr',
    kind: 'role',
    org: 'C.H. Robinson',
    title: 'Site Reliability Engineer',
    start: '2021-01',
    end: '2022-03',
    sector: 'Global logistics (3PL)',
    summary: 'Azure, Kubernetes, Terraform, Vault; about 100 microservices across a dozen-plus clusters.',
    stack: [
      'Azure',
      'Kubernetes',
      'Terraform',
      'Vault',
      'Helm',
      'Prometheus',
      'Grafana',
      'Elastic',
      'Nginx',
      'F5 GSLB',
      'Jenkins',
      'Okta',
      'Python',
      'Linux',
    ],
  },
  {
    id: 'tr',
    kind: 'role',
    org: 'Thomson Reuters',
    title: 'Cloud Engineer',
    start: '2019-10',
    end: '2021-01',
    sector: 'Information services',
    summary: 'AWS platform tooling: CI/CD templates, credential management, database resilience.',
    stack: [
      'AWS',
      'Lambda',
      'IAM',
      'VPC',
      'Security Groups',
      'EC2',
      'Amazon Machine Images',
      'RDS',
      'Aurora',
      'PostgreSQL',
      'SQL Server',
      'Secrets Manager',
      'Python',
      'Bash',
      'PowerShell',
      'Java',
      'Datadog',
      'Azure',
    ],
  },
  {
    id: 'travelers',
    kind: 'role',
    org: 'Travelers',
    title: 'Web Applications Developer',
    start: '2019-01',
    end: '2019-06',
    sector: 'Insurance',
    summary: 'An internal website for insurance claims handling, developed on an agile team.',
    stack: ['AngularJS', 'React', '.NET'],
  },
  {
    id: 'utas',
    kind: 'role',
    org: 'UTC Aerospace Systems',
    title: 'Systems / Application Developer',
    start: '2017-05',
    end: '2019-01',
    sector: 'Aviation',
    summary:
      'Regulated aviation systems: embedded tooling, test automation and software verification against regulatory standards, on an agile Scrum team.',
    stack: [
      'Python',
      'C',
      '.NET',
      'C#',
      'JavaScript',
      'Razor',
      'Java',
      'SQL',
      'REST',
      'Regex',
      'DOORS',
      'Git',
      'Tera Term',
      'TFTP',
      'Static analysis',
    ],
  },
  {
    id: 'uw',
    kind: 'role',
    org: 'University of Wisconsin – Madison',
    title: 'Computer Science Tutor',
    start: '2017-08',
    end: '2018-05',
    sector: 'Higher education',
    summary: 'Tutoring computer science while completing the degree there.',
    stack: ['Java', 'C', 'Python'],
  },
  {
    id: 'community',
    kind: 'community',
    org: 'The Community: A Coding Cohort',
    title: 'Founder & Engineer',
    start: '2022-08',
    end: null,
    sector: 'Engineering community',
    summary:
      'A self-organized group of engineers building together; currently a streaming platform for independent film producers.',
    stack: [
      'Next.js',
      'TypeScript',
      'JavaScript',
      'GraphQL',
      'Terraform',
      'Ansible',
      'Jenkins',
      'Figma',
      'Dart',
      'Flutter',
      'Go',
      'MySQL',
      'MongoDB',
      'PostgreSQL',
      'SQLite',
    ],
  },
];

// One row per result that a résumé or a repository states, with its figures
// as written there. `area` groups them. `before` and `after` hold the two
// sides of a measured change; where a result is one figure, `after` holds it
// and `before` is null. `year` is set only where the result itself carries a
// date; otherwise the role's dates apply (join to ROLES on `role`). The line
// above each row says where it was read from. Where two résumés give different
// figures for the same thing, the row keeps the more conservative one; where a
// résumé and the previous site both cover something, the résumé's wording and
// number stand. An
// employer's partner goes unnamed, and so does every company the factories
// were built for.
export const IMPACT = [
  // From the repositories.
  {
    id: 1,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Autonomous engineering loop',
    result:
      'More than 14,000 agent cycles run by a supervisor that owns the test gate, the commit, the timeout and the retry.',
    metric: 'agent cycles',
    before: null,
    after: 14000,
    unit: 'cycles',
    year: null,
  },
  // From the repositories.
  {
    id: 2,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Landed work',
    result:
      'More than 11,000 commits since August 2026. The supervisor, not the agent, runs the gate of six suites before a commit lands.',
    metric: 'commits',
    before: null,
    after: 11409,
    unit: 'commits',
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 3,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Task ontology',
    result:
      'Designed the loop as an ontology, not a prompt: typed tasks (Research or Implementation), joined by cycle-safe blocking edges, move through Scoping, Test Engineering and Implementation to Completed or Blocked. The agent’s role is a total function of task type and status, and priority is effort-weighted by the work each task unblocks.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 4,
    role: 'traxii',
    area: 'Agent harness',
    what: 'A fresh agent every cycle',
    result:
      'Each cycle is a fresh-context agent that assembles its prompt from the database through scripts. The supervisor enforces process-group timeouts, retries with the earlier attempts in context and alerts by SMS, so a dead agent costs at most one cycle.',
    metric: 'cycles a dead agent can cost, at most',
    before: null,
    after: 1,
    unit: 'cycles',
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 5,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Parallel agents',
    result: 'Agents work in parallel in isolated git worktrees, with serialized integration.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 6,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Provider routing',
    result:
      'Runs across several model providers (Claude Code, OpenAI Codex, OpenRouter, and local models through Ollama) with weighted rotation, quota and cooldown parsing, and effort-band routing that sends each task to the least powerful model able to do it.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 7,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Self-modification, with rails',
    result:
      'Edits its own supervisor behind a self-check, a hot restart and a revert to the last known good version.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 8,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Director',
    result:
      'A director agent re-prioritizes the board every ten cycles and writes a status report. Steering statements redirect the loop without code changes.',
    metric: 'cycles between director passes',
    before: null,
    after: 10,
    unit: 'cycles',
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 9,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Blueprint and bootstrap',
    result:
      'Wrote the architecture blueprint after adversarial review by five independent agents, then built the Phase-0 supervisor, schema and scripts layer by hand.',
    metric: 'independent review agents',
    before: null,
    after: 5,
    unit: 'agents',
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 10,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Built by the loop',
    result:
      'The loop built most of the rest: the dashboard (Kanban, providers, settings, runs, status reports), remote iOS Simulator and Android emulator hosts, and native XCUITest and UI Automator suites.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 11,
    role: 'traxii',
    area: 'Agent harness',
    what: 'API tests',
    result: '13,000+ API tests, built by the loop.',
    metric: 'API tests',
    before: null,
    after: 13000,
    unit: 'tests',
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 12,
    role: 'traxii',
    area: 'Agent harness',
    what: 'End-to-end tests',
    result: '2,300+ Playwright end-to-end tests, built by the loop.',
    metric: 'Playwright end-to-end tests',
    before: null,
    after: 2300,
    unit: 'tests',
    year: null,
  },
  // Résumé: the newest, on the harness family.
  {
    id: 13,
    role: 'traxii',
    area: 'Agent harness',
    what: 'Testing harness (QArness)',
    result:
      'A testing harness that builds test pipelines and decides which tests must run for a given change. First proven inside the Traxii harness.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 14,
    role: 'traxii',
    area: 'Architecture',
    what: 'Native app toolchain',
    result:
      'The loop now builds a TypeScript app server that compiles a declarative UI language, RDL, to bytecode for native Swift / SwiftUI and Kotlin / Compose runtimes.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },

  // From the repositories.
  {
    id: 15,
    role: 'dstbh',
    area: 'Agent harness',
    what: 'Harness that makes harnesses',
    result:
      'Fourteen releases in under a month, from 0.1.0 to a production candidate, built by a separate build harness.',
    metric: 'releases',
    before: null,
    after: 14,
    unit: 'releases',
    year: null,
  },

  // Résumé: the newest, on the harness family.
  {
    id: 16,
    role: 'factories',
    area: 'Agent harness',
    what: 'Runs anyone can watch',
    result:
      'Work is run as runs made of cycles, operated from the web: a shared, visible process, not one developer’s terminal session.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: the newest, on the harness family.
  {
    id: 17,
    role: 'factories',
    area: 'Agent harness',
    what: 'Ticket in, pull request out',
    result: 'Ticket in, pull request out. Alert in, supervised remediation out.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: the newest, on the harness family.
  {
    id: 18,
    role: 'factories',
    area: 'Agent harness',
    what: 'A harness built by one prompt',
    result:
      'An enterprise harness assembled by a single prompt run in a Ralph loop, so building a harness is itself repeatable, measurable and improvable.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: the newest, on the harness family.
  {
    id: 19,
    role: 'factories',
    area: 'Agent harness',
    what: 'Enterprise harness, in development',
    result:
      'For a regulated Fortune 500 company, in development: tickets tagged for the harness in Azure DevOps come out as GitHub pull requests. Python and React, with per-employee seats on GitHub Copilot CLI and SDK. An internal LLM gateway is planned, and alert-driven supervised remediation is in its early stages.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },

  // Résumé: forward-deployed.
  {
    id: 20,
    role: 'zubie',
    area: 'AI enablement',
    what: 'Team-wide Claude Code harness',
    result:
      'Built and rolled out the engineering org’s Claude Code harness for the core production repository, merged in June 2026 after a two-round security review: a CLAUDE.md contract, six repo-specific skills with scaffolding scripts, 14 slash commands, seven specialized subagents, 19 lifecycle hooks, and MCP integrations for Linear, GitHub, Slack and live library docs.',
    metric: 'files in the harness',
    before: null,
    after: 81,
    unit: 'files',
    year: 2026,
  },
  // Résumé: forward-deployed.
  {
    id: 21,
    role: 'zubie',
    area: 'AI enablement',
    what: 'Status-bar HUD',
    result:
      'A VS Code extension: a 1,100-line status-bar HUD showing the live model, context use, cache hit rate, tokens, and cost, with a spend cap.',
    metric: 'lines in the HUD',
    before: null,
    after: 1100,
    unit: 'lines',
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 22,
    role: 'zubie',
    area: 'AI enablement',
    what: 'Harness in a second repository',
    result: 'Ported the harness to the admin repository.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: forward-deployed, general, platform, reliability, leadership.
  {
    id: 23,
    role: 'zubie',
    area: 'AI enablement',
    what: 'Session policies',
    result:
      'Session policies enforced through configuration: deny hooks on .env files and secrets, and a two-strike coding-standards hook.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: forward-deployed, general, platform, reliability.
  {
    id: 24,
    role: 'zubie',
    area: 'AI enablement',
    what: 'Audit log',
    result: 'A PostToolUse audit log, adopted across the team.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 25,
    role: 'zubie',
    area: 'AI enablement',
    what: 'Logged operations scripts',
    result: 'Auditable execution logging for operations scripts run against production.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 26,
    role: 'zubie',
    area: 'AI enablement',
    what: 'Read-only agents',
    result:
      'Read-only GCP data-explorer and log-inspector agents: command allowlists, dry-run-first BigQuery with byte caps, READ ONLY SQL transactions, and a two-step confirmation before any mutation.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: general, senior SRE. And the previous version of this site.
  {
    id: 27,
    role: 'zubie',
    area: 'AI enablement',
    what: 'AI-integration initiative',
    result:
      'AI subject-matter expert for the engineering organization: owns the team’s AI-integration initiative.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: forward-deployed, general, platform, reliability, leadership.
  {
    id: 28,
    role: 'zubie',
    area: 'AI enablement',
    what: 'Weekly AI session',
    result:
      'Leads the weekly team session on the capabilities, limitations and safe-use patterns of Claude Chat, Claude Cowork and Claude Code.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 29,
    role: 'zubie',
    area: 'AI enablement',
    what: 'First AI Open Session',
    result: 'Facilitated the organization’s first AI Open Session.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: forward-deployed, leadership.
  {
    id: 30,
    role: 'zubie',
    area: 'AI enablement',
    what: 'AI engineering policy',
    result:
      'Drafted the team’s Organization AI Guidance document and its large-PR review policy. The AI engineering policy the team ratified sets least-privilege agent access, human-approval gates on destructive actions, and PR-review standards.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 31,
    role: 'zubie',
    area: 'AI enablement',
    what: 'My own operating loop',
    result:
      'Automated my own operating loop with Claude Cowork scheduled tasks: daily summaries, 1:1 briefs, and nightly de-duplicated Linear ticket drafts.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: the newest, on the harness family.
  {
    id: 32,
    role: 'zubie',
    area: 'Agent harness',
    what: 'Operations harness',
    result:
      'An operations harness that takes in Linear tickets and alerting Slack messages and turns them into a loop of automation and continual improvement.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: forward-deployed, platform, reliability, general, senior SRE, leadership.
  {
    id: 33,
    role: 'zubie',
    area: 'Developer experience',
    what: 'Inner-loop test gate',
    result:
      'Cut the developer test gate from about six minutes to about 30 seconds (about 12x): profiled out hidden blocking sleeps and shared module-level state, then ran the suite in parallel with pytest-xdist, so all 3,605 tests run before every push.',
    metric: 'test gate duration',
    before: 360,
    after: 30,
    unit: 'seconds',
    year: null,
  },
  // Résumés: platform, forward-deployed, general, reliability, leadership.
  {
    id: 34,
    role: 'zubie',
    area: 'Developer experience',
    what: 'CI and quality stack',
    result:
      'Stood up the team’s CI and code-quality stack from zero: GitHub Actions test gating, versioned pre-commit and pre-push hooks, Ruff lint and format, and dependency management moved to uv. 3,605 tests run green in CI.',
    metric: 'tests green in CI',
    before: null,
    after: 3605,
    unit: 'tests',
    year: null,
  },
  // Résumés: platform, forward-deployed, cloud and infrastructure.
  {
    id: 35,
    role: 'zubie',
    area: 'Platform',
    what: 'CI/CD migration',
    result:
      'Architected and delivered the move off Jenkins to GitHub and Cloud Build for App Engine deployment, replacing a manual, tribal-knowledge deploy process: a QA promotion path, second-generation build triggers, enforced branch protection, and a deploy and access layer defined entirely in Terraform, with least-privilege deployer service accounts, scoped IAM bindings and a gated manual approval before any promoted deploy.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, reliability, leadership, general, cloud and infrastructure.
  {
    id: 36,
    role: 'zubie',
    area: 'Platform',
    what: 'GCP estate survey',
    result:
      'A read-only survey of the entire GCP estate (production, QA and integration) found about 150 hand-created Cloud Tasks queues, about 196 Firestore composite indexes with no source of truth, and IAM drift. Wrote the Terraform plan to end the drift; recommended to lead the migration.',
    metric: 'hand-created task queues found',
    before: null,
    after: 150,
    unit: 'queues',
    year: null,
  },
  // Résumés: platform, forward-deployed, cloud and infrastructure.
  {
    id: 37,
    role: 'zubie',
    area: 'Platform',
    what: 'Platform proposals',
    result:
      'Authored four platform proposals now on the engineering roadmap: the Terraform migration, secrets-management remediation, error tracking with task-queue correlation IDs, and dependency vulnerability scanning in CI.',
    metric: 'proposals on the roadmap',
    before: null,
    after: 4,
    unit: 'proposals',
    year: null,
  },
  // Résumé: cloud and infrastructure.
  {
    id: 38,
    role: 'zubie',
    area: 'FinOps',
    what: 'Logging spend',
    result: 'Alongside the four proposals, a FinOps effort against GCP logging spend.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, general, leadership.
  {
    id: 39,
    role: 'zubie',
    area: 'Platform',
    what: 'Path off legacy APIs',
    result:
      'Built the FastAPI and Pydantic proof of concept that charts the migration path off the legacy App Engine APIs.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: leadership.
  {
    id: 40,
    role: 'zubie',
    area: 'Leadership',
    what: 'Buy-versus-build calls',
    result:
      'Made the buy-versus-build calls: managed Secret Manager against self-hosted Vault, Cloud Build against Jenkins.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: forward-deployed, platform, reliability, general, senior SRE, leadership.
  {
    id: 41,
    role: 'zubie',
    area: 'Architecture',
    what: 'OEM partner integration',
    result:
      'Re-architected a 9,700-line monolith into modular, independently testable services behind a stable facade: a 62-file refactor.',
    metric: 'files in the refactor',
    before: null,
    after: 62,
    unit: 'files',
    year: null,
  },
  // Résumés: forward-deployed, platform, reliability.
  {
    id: 42,
    role: 'zubie',
    area: 'Reliability',
    what: 'Retry path',
    result:
      'Replaced a hand-rolled retry loop with Cloud Tasks-native exponential backoff, fixing a swallowed exception that had recorded failed device repairs as successful.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 43,
    role: 'zubie',
    area: 'Reliability',
    what: 'Root-cause template',
    result: 'Wrote the root-cause analysis of the 403 anti-pattern as a template for future retrospectives.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: forward-deployed, platform, reliability, general.
  {
    id: 44,
    role: 'zubie',
    area: 'Reliability',
    what: 'API performance',
    result:
      'Eliminated N+1 datastore queries and redundant round-trips on the highest-traffic device endpoints, for fleet accounts of up to about 60,000 vehicles.',
    metric: 'vehicles in a fleet account, at most',
    before: null,
    after: 60000,
    unit: 'vehicles',
    year: null,
  },
  // Résumés: forward-deployed, platform.
  {
    id: 45,
    role: 'zubie',
    area: 'Reliability',
    what: 'Silent task loop',
    result:
      'Diagnosed a silent, self-sustaining task loop: about 4,700 no-op tasks a day, every one returning HTTP 200, with zero alerting.',
    metric: 'no-op tasks per day',
    before: null,
    after: 4700,
    unit: 'tasks/day',
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 46,
    role: 'zubie',
    area: 'Reliability',
    what: 'False successes',
    result: 'Diagnosed deprovision tasks that returned HTTP 200 while failing.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 47,
    role: 'zubie',
    area: 'Reliability',
    what: 'Production support',
    result: 'Led an ingestion-outage investigation, and ran down duplicate-entity and display defects.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 48,
    role: 'zubie',
    area: 'Product',
    what: 'Tailgating detection',
    result:
      'Designed the tailgating-detection event: one logical event derived from a multi-report device stream, with start and end timestamps and threshold-based alerting.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 49,
    role: 'zubie',
    area: 'Product',
    what: 'Device-status event',
    result: 'Designed the device-status event and its v2 API extension.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: forward-deployed.
  {
    id: 50,
    role: 'zubie',
    area: 'Product',
    what: 'Billing model',
    result:
      'Relaxed the billing SKU-to-partner model from 1:1 to 1:N, so one SKU serves fleet and rental channels with no invoicing side effects.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },

  // Résumés: forward-deployed, platform, leadership, cloud and infrastructure, May 2025 (tailored), May 2025 (general). And the previous version of this site.
  {
    id: 51,
    role: 'kohls',
    area: 'AI',
    what: 'Company-wide AI hackathon',
    result:
      'Ideated the winning project and won the company-wide ChatGPT hackathon, leading a team of nine engineers: a retrieval-augmented system that writes Dynatrace Query Language from plain-English questions, grounded on tokenized internal documentation, with Dynatrace API feedback for self-correction. First applied to point-of-sale logs.',
    metric: 'engineers led',
    before: null,
    after: 9,
    unit: 'engineers',
    year: null,
  },
  // Résumé: May 2025 (tailored).
  {
    id: 52,
    role: 'kohls',
    area: 'AI',
    what: 'Query generation time',
    result:
      'The hackathon’s LLM-powered log-query interface cut Dynatrace query generation time by more than 80%.',
    metric: 'reduction in query generation time',
    before: null,
    after: 80,
    unit: 'percent',
    year: null,
  },
  // Résumés: forward-deployed, platform, reliability, leadership, general.
  {
    id: 53,
    role: 'kohls',
    area: 'Automation',
    what: 'Parcel pricing workflow',
    result:
      'Replaced a recurring full day of manual work for three engineers with a run of about 20 minutes: on the order of 2,000 engineer-hours a year. It shipped in under two weeks.',
    metric: 'engineer-hours saved per year',
    before: null,
    after: 2000,
    unit: 'hours/year',
    year: null,
  },
  // Résumés: forward-deployed, platform, reliability, general, senior SRE, leadership, May 2025 (general), May 2025 (tailored).
  {
    id: 54,
    role: 'kohls',
    area: 'Architecture',
    what: 'Self-serve platform',
    result:
      'Solo-built, with code review only, the highly available full-stack application behind that run: a FastAPI backend on Gunicorn, tested with pytest; a React and Bootstrap frontend on Nginx; a Redis-backed microservice managing OAuth2 tokens for the Dynatrace API; GitLab CI/CD to OpenShift through Helm templates, Vault and Docker; and Okta single sign-on.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, forward-deployed, reliability, leadership, cloud and infrastructure, May 2025 (tailored).
  {
    id: 55,
    role: 'kohls',
    area: 'FinOps',
    what: 'Redis right-sizing',
    result:
      'Found the technology organization about 10x over-provisioned on Redis and Memorystore, with the cost hidden from the CI/CD users generating it. Built a coalition across VPs and staff engineers and produced per-team right-sizing plans: $36K+ a month saved, with zero user impact.',
    metric: 'savings per month',
    before: null,
    after: 36000,
    unit: 'USD/month',
    year: null,
  },
  // Résumés: platform, forward-deployed, reliability, leadership, general.
  {
    id: 56,
    role: 'kohls',
    area: 'FinOps',
    what: 'FinOps program',
    result:
      'The company’s first cohesive FinOps effort: it grew into a program of about $500K a year and a dedicated FinOps department.',
    metric: 'annual savings program',
    before: null,
    after: 500000,
    unit: 'USD/year',
    year: null,
  },
  // Résumés: leadership, platform, reliability.
  {
    id: 57,
    role: 'kohls',
    area: 'FinOps',
    what: 'Cloud Composer evaluation',
    result: 'Ran the managed-versus-self-hosted evaluation of Cloud Composer on cost grounds.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: general, senior SRE, reliability, platform, leadership, forward-deployed. And the previous version of this site.
  {
    id: 58,
    role: 'kohls',
    area: 'Automation',
    what: 'Operations automations',
    result: 'Wrote 15+ automations in 2024, in Python, PowerShell and Bash, and averaged around one a month.',
    metric: 'automations',
    before: null,
    after: 15,
    unit: 'automations',
    year: 2024,
  },
  // Résumé: May 2025 (tailored). And the previous version of this site.
  {
    id: 59,
    role: 'kohls',
    area: 'Automation',
    what: 'Dashboard bucketing',
    result:
      'Wrote an automation that appends bucketing to DQL dashboard entries, in all dashboards through the Dynatrace API, saving toil and cost.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, forward-deployed, reliability, general, cloud and infrastructure, May 2025 (general).
  {
    id: 60,
    role: 'kohls',
    area: 'Reliability',
    what: 'Black Friday incident',
    result:
      'As an OpenShift subject-matter expert, resolved a Black Friday production incident that would otherwise have halted all order flow, called in while off-call for platform and network failure knowledge very few engineers in the company had.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: reliability, platform, May 2025 (tailored).
  {
    id: 61,
    role: 'kohls',
    area: 'Reliability',
    what: 'On-call and post-mortems',
    result:
      'Owned 24/7 on-call rotations as primary responder and post-mortem lead for high-priority production incidents: drove MTTR down 30% through automated runbooks on Prometheus and Grafana, and ran blameless, timeline-first reviews with owned action items.',
    metric: 'reduction in mean time to recovery',
    before: null,
    after: 30,
    unit: 'percent',
    year: null,
  },
  // Résumés: platform, reliability, leadership, forward-deployed.
  {
    id: 62,
    role: 'kohls',
    area: 'Reliability',
    what: 'Proactive post-mortems',
    result: 'Ran a recurring “proactive post-mortems” forum that spread incident lessons across teams.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, reliability, general, senior SRE, leadership, cloud and infrastructure, May 2025 (tailored).
  {
    id: 63,
    role: 'kohls',
    area: 'Reliability',
    what: 'Splunk to Dynatrace',
    result:
      'Supported the wholesale migration of application performance monitoring from Splunk to Dynatrace across the organization: authored automation scripts and ran runbook training, improving alert fidelity.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // The previous version of this site.
  {
    id: 64,
    role: 'kohls',
    area: 'Platform',
    what: 'Centralized Airflow',
    result: 'Led the push for centralized Airflow, implementing security measures and reducing toil.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, reliability, forward-deployed, general.
  {
    id: 65,
    role: 'kohls',
    area: 'Security and compliance',
    what: 'Airflow CVEs',
    result:
      'Patched Airflow CVEs across all the SRE-shared instances while keeping business-critical DAGs reliable.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, reliability.
  {
    id: 66,
    role: 'kohls',
    area: 'Security and compliance',
    what: 'Off default credentials',
    result: 'Implemented Okta authentication to move those Airflow instances off default credentials.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: May 2025 (general).
  {
    id: 67,
    role: 'kohls',
    area: 'Leadership',
    what: 'Pairing with software teams',
    result: 'Pair-programmed with software teams in Spring, JavaScript and Python.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: May 2025 (general).
  {
    id: 68,
    role: 'kohls',
    area: 'Leadership',
    what: 'One-on-one with leadership',
    result: 'Continually problem-solved, one-on-one, with VPs, staff engineers and senior managers.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // The previous version of this site.
  {
    id: 69,
    role: 'kohls',
    area: 'Leadership',
    what: 'Python courses for peers',
    result: 'Mentored peers, many of them more senior, through Python courses that often involved Selenium.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // The previous version of this site.
  {
    id: 70,
    role: 'kohls',
    area: 'Leadership',
    what: 'Cross-functional tooling',
    result:
      'Collaborated with cross-functional teams, including designers, product managers and other developers, to create automations and tooling.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },

  // Résumés: platform, forward-deployed, reliability, cloud and infrastructure, May 2025 (general).
  {
    id: 71,
    role: 'chr',
    area: 'Platform',
    what: 'Reliability-as-a-Service',
    result:
      'Implemented Reliability-as-a-Service: standardized alerting, dashboards and gateway primitives as a consumable offering, so that application teams did not each reinvent them. Represented SRE to those teams and worked with them to resolve issues.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, reliability, forward-deployed, cloud and infrastructure, May 2025 (general), May 2025 (tailored).
  {
    id: 72,
    role: 'chr',
    area: 'Reliability',
    what: 'Kubernetes fleet',
    result: 'Operated a dozen-plus Kubernetes clusters running about 100 microservices.',
    metric: 'microservices',
    before: null,
    after: 100,
    unit: 'services',
    year: null,
  },
  // Résumés: platform, reliability, forward-deployed, cloud and infrastructure, May 2025 (tailored).
  {
    id: 73,
    role: 'chr',
    area: 'Reliability',
    what: 'Preventative alerting',
    result:
      'Established preventative alerting on leading indicators (saturation and error-budget burn) through Prometheus, Grafana and Elastic.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, reliability, forward-deployed, cloud and infrastructure, May 2025 (general), May 2025 (tailored).
  {
    id: 74,
    role: 'chr',
    area: 'Platform',
    what: 'Helm charts',
    result: 'Built Helm charts that provision networking backends repeatably across clusters.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, reliability, forward-deployed, cloud and infrastructure, May 2025 (general).
  {
    id: 75,
    role: 'chr',
    area: 'Platform',
    what: 'Azure as code',
    result:
      'Provisioned Azure infrastructure as code with Terraform: application gateways, Blob storage, HashiCorp Vault and Okta integration.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, forward-deployed, cloud and infrastructure, May 2025 (general). And the previous version of this site.
  {
    id: 76,
    role: 'chr',
    area: 'Security and compliance',
    what: 'Secured API gateways',
    result:
      'Set up cloud-ready Nginx URLs and application gateways with Terraform to secure APIs with SSL certificates, automating some steps with Python scripts.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, forward-deployed, cloud and infrastructure, May 2025 (general), May 2025 (tailored).
  {
    id: 77,
    role: 'chr',
    area: 'Reliability',
    what: 'F5 global load balancing',
    result: 'Implemented F5 GSLBs that route between application gateways for HADR.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: general, senior SRE, reliability, leadership, May 2025 (general).
  {
    id: 78,
    role: 'chr',
    area: 'Platform',
    what: 'Jenkins pipelines',
    result: 'Ran and debugged the Jenkins pipelines for repository creation and application deployment.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },

  // Résumés: platform, senior SRE, forward-deployed, May 2025 (tailored).
  {
    id: 79,
    role: 'tr',
    area: 'Platform',
    what: 'Database resilience tooling',
    result:
      'Engineered a Python command-line tool that deploys HADR configurations for Aurora, Aurora Serverless and PostgreSQL RDS: multi-AZ failover, replication and automated backups, initialized programmatically, which cut provisioning time from hours to minutes.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, senior SRE, forward-deployed.
  {
    id: 80,
    role: 'tr',
    area: 'Security and compliance',
    what: 'Key rotation',
    result: 'Implemented automated database key rotation through serverless AWS Lambda.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, reliability, general.
  {
    id: 81,
    role: 'tr',
    area: 'Platform',
    what: 'CI/CD templates',
    result:
      'Enhanced the CI/CD pipeline with dynamic templates and cross-account credential management across Lambda, IAM, VPC, Security Groups and Secrets Manager.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, senior SRE, reliability, general.
  {
    id: 82,
    role: 'tr',
    area: 'Automation',
    what: 'SQL Server validation',
    result:
      'Automated validation and reporting across the SQL Server estate, in Python and Bash, for the DBA organization.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: platform, senior SRE, reliability, cloud and infrastructure, May 2025 (tailored).
  {
    id: 83,
    role: 'tr',
    area: 'Reliability',
    what: 'Maintenance windows',
    result:
      'Built alert maintenance windows with Datadog and Python, so that planned work stopped paging on-call.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // The previous version of this site.
  {
    id: 84,
    role: 'tr',
    area: 'Platform',
    what: 'Day-to-day AWS',
    result:
      'Worked primarily with Aurora, SQL, EC2 server maintenance, Amazon Machine Images and CI/CD pipelines, programming mainly in PowerShell, Java and Python.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },

  // Résumé: September 2019.
  {
    id: 85,
    role: 'travelers',
    area: 'Product',
    what: 'Claims handling website',
    result:
      'Developed on an internal claims handling website in AngularJS, React and .NET, and learned the basics of full-stack web development and agile coding practices there.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // The previous version of this site.
  {
    id: 86,
    role: 'travelers',
    area: 'Product',
    what: 'Responsive, cross-browser front end',
    result: 'Implemented responsive design and ensured cross-browser compatibility.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },

  // Résumés: forward-deployed, platform, reliability, general, May 2025 (tailored).
  {
    id: 87,
    role: 'utas',
    area: 'Security and compliance',
    what: 'Aviation software verification',
    result:
      'Wrote the Python verification tool that parsed the entire C codebase to validate all of the company’s aviation embedded software against industry regulatory standards: a static-analysis and compliance function.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: forward-deployed, platform, reliability.
  {
    id: 88,
    role: 'utas',
    area: 'Leadership',
    what: 'QA lead',
    result: 'Led QA for the team.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: general, forward-deployed, platform, reliability, September 2019, June 2019.
  {
    id: 89,
    role: 'utas',
    area: 'Product',
    what: 'Air-data relay',
    result:
      'Built tooling that relays air data between control towers and pilots: on an embedded device, in C, using Tera Term and the TFTP protocol.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // The previous version of this site.
  {
    id: 90,
    role: 'utas',
    area: 'Product',
    what: 'Tablet Interface Module front end',
    result:
      'Worked on the front end of the Tablet Interface Module and AID, programming in .NET, JavaScript, Razor and C# and implementing RESTful frameworks.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: general, platform, reliability, September 2019, June 2019.
  {
    id: 91,
    role: 'utas',
    area: 'Automation',
    what: 'Part-test integration',
    result: 'Wrote Python scripts that integrate multiple devices to test part performance, for R&D.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // The previous version of this site.
  {
    id: 92,
    role: 'utas',
    area: 'Automation',
    what: 'CFast card assessment',
    result:
      'Wrote test scripts to assess a variety of CFast cards in order to select the best memory device: the most notable of the many testing requirements scripted there.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // The previous version of this site.
  {
    id: 93,
    role: 'utas',
    area: 'Automation',
    what: 'Embedded team support',
    result:
      'Aided the embedded team by scripting data collection and analysis in Python, programming low-level systems in C, and relying on tools the team built in Java.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: September 2019, June 2019.
  {
    id: 94,
    role: 'utas',
    area: 'Product',
    what: 'Next-generation parts',
    result: 'Responsible for selecting parts for the device’s next generation.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: general, senior SRE, reliability, leadership, September 2019, June 2019.
  {
    id: 95,
    role: 'utas',
    area: 'Product',
    what: 'Part scanner analytics',
    result:
      'Created an interactive web page and analytics tool for an internal part scanner, in .NET and C# on a RESTful architecture, with SQL. It optimized a company workflow, saving over a thousand hours of work.',
    metric: 'work hours saved',
    before: null,
    after: 1000,
    unit: 'hours',
    year: null,
  },

  // Résumés: September 2019, June 2019.
  {
    id: 96,
    role: 'uw',
    area: 'Leadership',
    what: 'Computer science tutoring',
    result:
      'Taught everything from Discrete Mathematics to Advanced Data Structures, mentored in Java, C and Python, and communicated ideas and concepts to a wide range of backgrounds and abilities.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },

  // Résumés: platform, forward-deployed, general, cloud and infrastructure.
  {
    id: 97,
    role: 'community',
    area: 'Leadership',
    what: 'Coding cohort',
    result: 'Grew a self-organized engineering community from three people to 20+ engineers building together.',
    metric: 'engineers',
    before: 3,
    after: 20,
    unit: 'engineers',
    year: null,
  },
  // Résumés: May 2025 (general), cloud and infrastructure, platform.
  {
    id: 98,
    role: 'community',
    area: 'Leadership',
    what: 'Leading without authority',
    result: 'Practice in fostering a community and in leading without formal authority.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumé: May 2025 (general).
  {
    id: 99,
    role: 'community',
    area: 'Product',
    what: 'Phoneless app',
    result: 'The cohort began on a “phoneless” app, to encourage people to unplug.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: forward-deployed, platform, general, May 2025 (general), cloud and infrastructure.
  {
    id: 100,
    role: 'community',
    area: 'Product',
    what: 'Streaming platform',
    result:
      'The cohort is now building a streaming platform for independent film producers, in Next.js, TypeScript, GraphQL and Terraform.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
  // Résumés: May 2025 (general), cloud and infrastructure, platform.
  {
    id: 101,
    role: 'community',
    area: 'Product',
    what: 'Hands-on breadth',
    result:
      'Hands-on there from Figma designs to their Next.js implementation, across GraphQL, Ansible, Terraform and Jenkins; TypeScript, JavaScript, Dart, Go and Flutter; and MySQL, MongoDB, PostgreSQL and SQLite.',
    metric: null,
    before: null,
    after: null,
    unit: null,
    year: null,
  },
];

// Years are the owner's own count from his résumé, rounded down ("8+" is 8).
// The rows marked "May 2025" are his count as of that résumé, not brought
// forward: a count is never rounded up.
export const SKILLS = [
  { skill: 'Python', category: 'Languages', years: 8 },
  { skill: 'SQL (PostgreSQL, BigQuery)', category: 'Languages', years: 3 },
  { skill: 'JavaScript', category: 'Languages', years: 2 }, // May 2025
  { skill: 'AI / LLM systems', category: 'AI engineering', years: 3 },
  { skill: 'AI-assisted development (daily)', category: 'AI engineering', years: 1 },
  { skill: 'Cloud modernization', category: 'Cloud and platform', years: 6 },
  { skill: 'CI/CD', category: 'Cloud and platform', years: 6 },
  { skill: 'Kubernetes / OpenShift', category: 'Cloud and platform', years: 5 },
  { skill: 'Google Cloud', category: 'Cloud and platform', years: 4 },
  { skill: 'Distributed systems and APIs', category: 'Cloud and platform', years: 4 },
  { skill: 'Terraform', category: 'Cloud and platform', years: 3 },
  { skill: 'AWS', category: 'Cloud and platform', years: 2 }, // May 2025
  { skill: 'Airflow', category: 'Cloud and platform', years: 2 }, // May 2025
  { skill: 'Full-stack development', category: 'Cloud and platform', years: 2 }, // May 2025
  { skill: 'Azure', category: 'Cloud and platform', years: 1 }, // May 2025
  { skill: 'Observability', category: 'Reliability', years: 4 },
  { skill: 'Incident response', category: 'Reliability', years: 4 },
  { skill: 'Security and compliance', category: 'Reliability', years: 3 },
  { skill: 'Dynatrace', category: 'Reliability', years: 2 }, // May 2025
  { skill: 'FinOps', category: 'Reliability', years: 1 },
  { skill: 'Splunk', category: 'Reliability', years: 1 }, // May 2025
  { skill: 'Team leadership and mentoring', category: 'Leadership', years: 4 },
  { skill: 'Vendor evaluation', category: 'Leadership', years: 3 },
];

export const CREDENTIALS = [
  {
    name: 'B.S. Computer Science, Minor in Mathematics',
    issuer: 'University of Wisconsin – Madison',
    detail: 'Completed in two years, graduating in May 2018; student mentor for a year and a half.',
  },
  {
    name: 'Google Cloud Professional Cloud Architect',
    issuer: 'Google Cloud',
    detail: 'Certified April 2025.',
  },
];

// Recommendations carried over word for word from the previous version of this
// site, where they were already public.
export const TESTIMONIALS = [
  {
    name: 'Dave Wallraff',
    title: 'Product Leader for Platform',
    org: "Kohl's",
    quote:
      "I hired Thomas to bring curiosity and software engineering to a team that was mostly operations driven. And he did just that. He has an enthusiasm for learning new tech stacks, and may not know it, but he's slowly becoming a full stack developer simply by just wanting to learn about everything.",
  },
  {
    name: 'Charles Havyarimana',
    title: 'Intern',
    org: "Kohl's",
    quote:
      "During my internship at Kohl’s, Thomas was an assertive voice of reason for my team. In addition, he found an opportunity to reduce Redis' costs across the company. He was generous enough to include me in the project. He was a great mentor in preparing me for meetings with senior management. Due to his proactiveness, he was able to save the company upwards of $36,000 a month. In my short time knowing him, I found him resourceful, collaborative, and consistently supportive. I have no doubt he’ll make a great addition to any team.",
  },
  {
    name: 'Matthew Switzer',
    title: 'Supply Chain Executive',
    org: "Kohl's",
    quote:
      'Thomas was an absolute pleasure to work with—smart, creative, and always ready to tackle any challenge. He brought great ideas to the table and had a knack for adapting to whatever came his way. His talent and positive energy made a real difference, and he’ll definitely be missed. Wishing him all the best in their next adventure!',
  },
  {
    name: 'Robin Pindel',
    title: 'Supply Chain SRE',
    org: "Kohl's",
    quote:
      "Thomas has a great engineering/development mind. He is incredibly focused on delivering a solution that meets his customer's needs and works hard to keep them involved every step of the way with requirements gathering, building, testing, and support. Thomas also is never afraid to share his knowledge and experience to help lift up those around him. He loves new technology, consuming information about it to improve his competency and is always offering innovative ways to tackle the problems the team is facing.",
  },
  {
    name: 'Debashish Swar',
    title: 'Supply Chain Architect',
    org: 'Manhattan',
    quote:
      'I had the pleasure of working with Thomas Zwinger for two years at Kohl’s, and he is an outstanding professional. His ability to combine Software Engineering and Reliability Engineering has greatly improved system reliability and streamlined processes. Thomas developed tools and automations that reduced manual work and minimized errors, making a real impact on our operations.\n\nA natural problem-solver, Thomas consistently identifies areas for improvement and implements strategic, high-quality solutions. He is also a fantastic team player, always ready to offer support and foster a positive, collaborative work environment.\n\nThomas is dependable, meets deadlines under pressure, and continuously seeks ways to improve. He would be a tremendous asset to any team or organization, and I highly recommend him.',
  },
  {
    name: 'Ben Jones',
    title: 'Senior Supply Chain SRE',
    org: "Kohl's",
    quote:
      'I had the pleasure of being on a site reliability team with Thomas over the last few years, and was impressed with his dedication to developing his technological skillset. He played a major role in educating several members of our team on development best-practices. Additionally, he created a full stack application that was valuable for navigating issues with one of our third party vendors, Proship (PSLG). His dedication and hard work were evident, and he would make a fantastic addition to any team.',
  },
  {
    name: 'Andrew Janosik',
    title: 'Workday SRE',
    org: "Kohl's",
    quote:
      "To whom it may concern:\nMy name is Andrew Janosik, a Site Reliability Engineer at Kohls. I have 6 years of experience working in Software Development and Automation. While I've worked with many people over the course of my career, Thomas is one individual I have worked with who uniquely stands out.\nDuring our time together, Thomas displayed great talents in programming, the ability to work on a team, and willingness to find ways to make code and infrastructures efficient. When we first met, I was immediately impressed with Thomas and his ability to quickly learn and adapt to new technologies to meet the goals set before us as Site Reliability Engineers. We often switched coding languages based on the areas we had to cover that day. \nThomas and I were on the same team for about a year. During that time Thomas and I would pair on new automations using python and javascript to help monitor websites via Selenium. I always appreciated help from Thomas when he would teach me new tricks with javascript to ensure we were using the most efficient code possible. I also found it quite admirable that Thomas would often try to find areas where the company could save money. He would take lead to ensure managers would be able to save money on their budget by cleaning up resources. One example that comes to mind is when he found our redis instances were allocating more resources than needed and Kohls could save money by lowering the overall resources for each area. \nIt's not just Thomas' technical skills that impressed me, he was a joy to work with because of his positivity and go-getter attitude. His ability to pivot during priority changes and quick learning were also necessary and valued in the constantly evolving SRE field. \nI am confident that Thomas would be a great fit for your organization. Not only will he bring the kind of skills and experiences you're looking for in an applicant, but he will also quickly become an asset and help your organization grow in any way he can.",
  },
  {
    name: 'Joe Weller',
    title: 'Senior SWE',
    org: "Kohl's",
    quote:
      "I worked closely with Thomas at Kohl's as a software engineer while he served as one of the Site Reliability Engineers for my team. Thomas brought exceptional technical expertise to our monitoring and cloud systems, while maintaining a collaborative approach to incident management. His ability to diagnose complex issues and implement effective solutions was invaluable to our team, and he frequently went above and beyond to ensure our systems' reliability. Pairing with us to find root causes of bugs. While it never surprised me (as we were always competing for the number 1 slot in Advent of Code) Thomas would often quickly find improvements to make to our code-base despite being an SRE. He would even mentor more junior developers: something I have never seen an SRE do before. Thomas's enthusiasm for sharing knowledge and learning new technologies made him an outstanding team member who elevated everyone around him, and his technical expertise would make him an excellent asset to any engineering organization.",
  },
];
