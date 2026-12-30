// The résumé desk: six versions of one record, each ordered and worded for a
// kind of role. Every fact comes from the owner's own résumés and projects;
// a version only chooses what leads and what is left out.
//
// The file is plain data so the desk, the plain-text copy, the job-description
// matcher and the PDF script can all read it.

import { PROFILE } from './profile.js';

export const CONTACT_LINE = [
  `${PROFILE.location} (${PROFILE.timezone})`,
  PROFILE.linkedinLabel,
  PROFILE.githubLabel,
  PROFILE.siteLabel,
];

// ---- where the work was done -------------------------------------------------

const AT = {
  factories: {
    org: 'Software Factories & SDLC Orchestrators',
    title: 'Designer and builder',
    dates: '',
    context: 'Autonomous delivery systems, a different one for each company. Company names are withheld.',
  },
  traxii: {
    org: 'Traxii',
    title: 'Creator, Architect & Operator',
    dates: 'August 2026 to Present',
    context:
      'Autonomous multi-agent engineering harness, and the native iOS and Android app it builds: Python supervisor and FastAPI, React / TypeScript dashboard, SQLite state, pytest and Playwright gates.',
  },
  dstbh: {
    org: 'DSTBH',
    title: 'Creator',
    dates: 'November 2026 to Present',
    context:
      'A harness that makes harnesses, one for every website it looks after: FastAPI, SQLAlchemy / PostgreSQL, React, Anthropic SDK.',
  },
  eleven: {
    org: 'Elevator11 LLC',
    title: '',
    dates: '',
    context:
      'Reinforcement learning training data for life sciences, niche computer architectures and legacy runtimes (elevator11.ai).',
  },
  zubie: {
    org: 'Zubie',
    title: 'Backend Software Engineer',
    dates: '2025 to Present',
    context:
      'Vehicle telematics SaaS: Python on Google App Engine and Cloud Run, Cloud Tasks, Firestore; fleet accounts up to about 60,000 vehicles; OEM and billing integrations.',
  },
  kohls: {
    org: "Kohl's",
    title: 'Site Reliability Engineer II',
    dates: 'March 2022 to 2025',
    context: 'Fortune 500 retailer: OpenShift, Kubernetes, Airflow, Dynatrace; peak-season order flow at national scale.',
  },
  chr: {
    org: 'C.H. Robinson',
    title: 'Site Reliability Engineer',
    dates: 'January 2021 to March 2022',
    context: 'Global logistics and supply chain: Azure, Kubernetes, Terraform, Vault; about 100 microservices across a dozen-plus clusters.',
  },
  tr: {
    org: 'Thomson Reuters',
    title: 'Cloud Engineer',
    dates: 'October 2019 to January 2021',
    context: 'AWS-centric cloud automation and database platform engineering.',
  },
  utas: {
    org: 'UTC Aerospace Systems',
    title: 'Systems / Application Developer',
    dates: 'May 2017 to January 2019',
    context: 'Regulated aviation systems: embedded software compliance and test automation.',
  },
  community: {
    org: 'The Community: A Coding Cohort',
    title: 'Founder & Engineer',
    dates: 'August 2022 to Present',
    context: '',
  },
};

// ---- the bullets --------------------------------------------------------------

const B = {
  // Software factories
  factoriesDelivered:
    'Delivered software factories for several Fortune 500 companies and several startups: SDLC orchestrators that take a seed package and deliver working, tested software unattended. Each one is built for that company’s codebase, toolchain and review process.',
  factoriesMethod:
    'Method: write the seed prompt, generate the seed package (numbered specs; a task plan with an acceptance line, dependencies and a model route per task; a gate; a supervisor loop), then go over every file by hand until the package can run on its own. Rails are enforced in code, not asked for in a prompt.',
  factoriesProof:
    'Proof before the first run. For one pack: 159 seeded tasks in twelve milestones, 183 mechanical checks, 33 faults found and fixed, a gate self-test that plants five defects, and a human queue for the decisions only a person can make.',
  factoriesShort:
    'Design and deliver software factories for several Fortune 500 companies and several startups: agent harnesses and SDLC orchestrators that take a reviewed seed package and deliver tested software unattended, with the gate, the timeout and the retry enforced by a supervisor in code.',

  // Traxii
  traxiiOntology:
    'Designed the loop as an ontology, not a prompt: typed tasks (Research, Implementation) linked by cycle-safe blocking edges move through Scoping → Test Engineering → Implementation → Completed or Blocked, and the agent’s role is a function of type and status. Every cycle is a fresh-context agent whose prompt is assembled from the database; the Python supervisor, not the agent, runs the test gate, commits, enforces the timeout and retries with prior attempts in context, so a dead agent costs at most one cycle.',
  traxiiScale:
    'Runs unattended: more than 14,000 agent cycles and 11,000 commits since August 2026, with parallel agents in isolated git worktrees and serialized integration, across Claude Code, OpenAI Codex and local models, with quota and cooldown handling and effort-band routing that sends each task to the least powerful model able to do it.',
  traxiiRails:
    'Self-modifying with rails: the loop edits its own supervisor behind a self-check, a hot restart and a last-known-good revert; a director agent re-prioritizes the board every ten cycles and writes a status report; steering statements redirect the loop without code changes.',
  traxiiBootstrap:
    'Bootstrapped by hand, then built by itself: wrote the architecture blueprint (adversarially reviewed by five independent agents) and hand-built the first supervisor, schema and scripts. The loop built most of the rest, including its dashboard, remote iOS Simulator and Android emulator hosts, 13,000+ API tests and 2,300+ end-to-end tests, and now builds a server that compiles a declarative UI language to bytecode for native Swift and Kotlin runtimes, shipping hourly internal test builds.',
  traxiiShort:
    'Created Traxii, an autonomous multi-agent engineering harness (more than 14,000 agent cycles since August 2026): a typed task ontology, fresh-context agents, and a Python supervisor that owns the test gate, the commit, the timeout and the retry.',

  // DSTBH
  dstbhWhat:
    'Built a harness that makes harnesses: one URL and the owner’s authorization become a crawled static copy, a protected QA copy and a tailored site harness (profile, checks, allowlists, budget, risk rules). Tailoring is code and data, not a model call, so the same profile always yields the same harness.',
  dstbhChange:
    'Every change runs request → plan approval → checks written to fail first → implementation until the gate passes → a person’s sign-off → an all-or-nothing go-live with one-action rollback. Eleven roles in four approval tiers; the requester can never approve their own change; every agent cycle runs in a non-root, default-deny container on behalf of one named person, with a hash-chained audit log.',
  dstbhPace:
    'Fourteen releases in under a month, from 0.1.0 to a production candidate, built by a separate build harness behind a 13-check gate with a 100% line and branch coverage floor.',
  dstbhShort:
    'Built DSTBH, a harness that makes harnesses: it turns a website into a tailored, auditable site harness with role-based approvals, containerized agent cycles and one-action rollback. Fourteen releases in under a month.',

  // Elevator11
  elevenWhat:
    'Building reinforcement learning task packages for specialist domains, each with a task brief, a prepared workspace, an executable verifier and a reference solution. Grader scores for known-bad answers are published so a buyer can inspect the grader before training.',

  // Zubie
  zubieHarness:
    'Built and rolled out the engineering organization’s Claude Code harness for the core production repository (merged June 2026 after a two-round security review; 81 files): a CLAUDE.md contract, six repo-specific skills with scaffolding scripts, 14 slash commands, seven specialized subagents (security reviewer, test writer, route tracer), 19 lifecycle hooks, MCP integrations for Linear, GitHub, Slack and live library docs, and a VS Code extension showing live model, context, cache hit rate, tokens and cost with a spend cap. Ported it to the admin repository.',
  zubieGuardrails:
    'Engineered the guardrails that make agents safe near production: configuration-enforced session policies (deny hooks on .env and secrets, a two-strike coding-standards hook), a PostToolUse audit log adopted across the team, and read-only data-explorer and log-inspector agents with command allowlists, dry-run-first BigQuery with byte caps, READ ONLY SQL transactions and two-step confirmation before any mutation.',
  zubieEnablement:
    'AI enablement and governance lead: run the weekly team session on capabilities, limits and safe-use patterns; facilitated the organization’s first AI Open Session; drafted the Organization AI Guidance document and the large-PR review policy (least-privilege agent access, human approval on destructive actions).',
  zubieProduct:
    'Translate ambiguous product asks into shipped behavior, end to end in Python: designed the tailgating-detection event (one logical event derived from a multi-report device stream, with threshold alerting) and the device-status event with its v2 API; relaxed the billing SKU-to-partner model from 1:1 to 1:N with no invoicing side effects.',
  zubieOem:
    'Re-architected a 9,700-line OEM partner integration into modular, independently testable services behind a stable facade (62-file refactor); replaced a hand-rolled retry loop with Cloud Tasks-native exponential backoff, fixing a swallowed exception that recorded failed device repairs as successful.',
  zubieSupport:
    'Production support at fleet scale: eliminated N+1 datastore queries and redundant round-trips on the highest-traffic device endpoints for accounts of about 60,000 vehicles; diagnosed a silent, self-sustaining task loop (about 4,700 no-op tasks a day, all HTTP 200, zero alerting).',
  zubieCicd:
    'Architected and delivered the CI/CD migration off Jenkins to GitHub and Cloud Build, with the deploy and access layer defined in Terraform: least-privilege deployer service accounts, scoped IAM bindings and a gated manual approval before any promoted deploy.',
  zubieQuality:
    'Stood up CI and code quality from zero (GitHub Actions test gating, versioned pre-commit and pre-push hooks, Ruff, uv) and cut the developer inner-loop test gate from about 6 minutes to about 30 seconds (12x) by profiling out hidden sleeps and shared state, then parallelizing with pytest-xdist; 3,605 tests green.',
  zubieEstate:
    'Authored a read-only survey of the entire GCP estate (about 150 hand-created Cloud Tasks queues, about 196 Firestore indexes with no source of truth, IAM drift) and the Terraform migration strategy: one of four platform proposals now on the engineering roadmap, alongside secrets-management remediation, error tracking with correlation IDs and dependency vulnerability scanning in CI.',
  zubieBuyBuild:
    'Disciplined buy-versus-build calls: managed Secret Manager over self-hosted Vault, Cloud Build over Jenkins; built the FastAPI and Pydantic proof of concept that charts the path off legacy App Engine APIs.',

  // Kohl's
  kohlsHackathon:
    'Won the company-wide AI hackathon leading a team of nine engineers: a retrieval-augmented system that generates Dynatrace Query Language from plain-English questions, grounded on internal documentation with Dynatrace API feedback for self-correction, first applied to point-of-sale logs.',
  kohlsParcel:
    'Embedded with the parcel and logistics team to replace a manual shipping-price workflow: solo-built (code review only) a highly available full-stack application (FastAPI, React / Nginx, a Redis-backed OAuth2 token microservice, CI/CD to OpenShift via Helm, Vault and Docker, Okta SSO) that turned a full day of work for three engineers into a run of about 20 minutes, roughly 2,000 engineer-hours a year.',
  kohlsFinops:
    'Sparked the company’s first cohesive FinOps effort: identified roughly 10x over-provisioning on Redis / Memorystore, built a coalition across VPs and staff engineers and produced per-team right-sizing plans. $36K+ a month captured with zero user impact, growing into a program of about $500K a year and a dedicated FinOps department.',
  kohlsOpenshift:
    'OpenShift subject-matter expert and on-call responder: resolved a Black Friday production incident that would otherwise have halted all order flow (called in while off-call); led blameless post-mortems and a recurring “proactive post-mortems” forum.',
  kohlsSecurity:
    'Security and compliance: patched Airflow CVEs across all SRE-shared instances while keeping business-critical DAGs reliable; implemented Okta authentication to move instances off default credentials; ran the managed-versus-self-hosted evaluation of Cloud Composer on cost grounds.',
  kohlsAutomation:
    'Wrote more than 15 automations in 2024 (Python, PowerShell, Bash) against toil across the SRE organization; supported the wholesale Splunk to Dynatrace APM migration.',

  // C.H. Robinson
  chrRaas:
    'Implemented “Reliability-as-a-Service”: standardized alerting, dashboards and gateway primitives as a consumable offering for application teams, acting as the liaison between SRE and application development.',
  chrInfra:
    'Provisioned Azure infrastructure as code with Terraform (application gateways, Blob storage, Vault, Okta, SSL-secured Nginx URLs, F5 GSLBs for HADR) and operated a dozen-plus Kubernetes clusters running about 100 microservices, with preventative alerting on saturation and error-budget burn via Prometheus, Grafana and Elastic.',

  // Thomson Reuters
  trCicd:
    'Enhanced the CI/CD pipeline with dynamic templates and cross-account credential management (Lambda, IAM, VPC, Security Groups, Secrets Manager); automated database key rotation with AWS Lambda.',
  trHadr:
    'Built a Python tooling layer that deploys HADR for Aurora, Aurora Serverless and PostgreSQL RDS (multi-AZ failover, replication, automated backups); automated validation and reporting across the SQL Server estate; built Datadog maintenance windows so planned work stopped paging on-call.',
  trShort:
    'Enhanced the CI/CD pipeline with dynamic templates and cross-account credential management, automated database key rotation, and built a Python tooling layer that deploys HADR for Aurora and PostgreSQL RDS.',

  // UTC Aerospace Systems
  utasVerify:
    'Wrote a Python verification tool that validated all of the company’s aviation embedded C software against industry regulatory standards (static analysis and compliance); led QA for the team and built air-data relay tooling for control towers and pilots.',

  // The Community
  communityGrow:
    'Grew a self-organized engineering community from three people to more than 20 engineers building together, currently a streaming platform for independent film producers (Next.js, TypeScript, GraphQL, Terraform). Practice in leading without formal authority.',
};

const entry = (at, ...bullets) => ({ ...AT[at], id: at, bullets });
// The same, without the line of context: for older roles on a full page.
const brief = (at, ...bullets) => ({ ...AT[at], id: at, context: '', bullets });

const EDUCATION = [
  'University of Wisconsin – Madison: B.S. Computer Science, Minor in Mathematics (completed in two years; student mentor for a year and a half)',
  'Google Cloud Professional Cloud Architect, certified April 2025',
];

// ---- skills lines, reused across versions ---------------------------------------

const S = {
  languages: ['Languages', 'Python (primary, 8+ years), TypeScript / JavaScript, SQL, Bash, PowerShell, Go'],
  agents: [
    'Agents & harnesses',
    'Agent harness and supervisor design, SDLC orchestration, seed packages, typed task ontologies and state machines, test-gated evaluation, multi-provider adapters (Claude Code, OpenAI Codex, Ollama), model routing, prompt and context engineering, guardrails and audit logging',
  ],
  claude: [
    'Claude Code',
    'Skills, hooks, subagents, MCP servers, slash commands, session policies, VS Code extension development, Claude Cowork automations',
  ],
  aiShort: [
    'AI engineering',
    'LLM agents and harnesses, Claude Code (skills, hooks, subagents, MCP), retrieval-augmented generation, tool-calling agents, agent guardrails and audit logging, AI governance policy',
  ],
  web: ['Web, API & tooling', 'FastAPI + Pydantic, REST API design, React (Vite), Next.js, Node.js, GraphQL, Playwright, pytest, CLI tooling'],
  data: ['Data', 'PostgreSQL, Aurora, BigQuery, SQLite, Firestore / Datastore, Redis, SQL Server, MySQL, MongoDB'],
  cloud: [
    'Cloud & platform',
    'Google Cloud (Cloud Run, App Engine, Cloud Tasks, Cloud Build, IAM), AWS (Lambda, IAM, RDS / Aurora, Secrets Manager), Azure, Terraform, Docker, Kubernetes / OpenShift, Helm, GitHub Actions, HashiCorp Vault',
  ],
  cloudDeep: [
    'Cloud & serverless',
    'Google Cloud (Cloud Run, App Engine, Cloud Tasks, Cloud Build, Firestore, IAM, VPC, Cloud Scheduler), AWS (Lambda, EC2, RDS / Aurora, IAM, VPC, Secrets Manager), Azure (Application Gateways, AKS, Blob Storage)',
  ],
  iac: ['Infrastructure as code', 'Terraform (modules, per-environment variables, least-privilege IAM), Ansible, Helm, Docker, HashiCorp Vault, uv'],
  cicd: [
    'CI/CD & DevSecOps',
    'GitHub Actions, Cloud Build, Jenkins, branch protection and gated promotions, pre-commit and pre-push gating, Ruff, dependency vulnerability scanning, CVE remediation, secrets management, Okta / OAuth2, TLS',
  ],
  containers: ['Containers', 'Kubernetes, Red Hat OpenShift, Docker, Helm'],
  reliability: [
    'Observability & reliability',
    'Dynatrace (including DQL), Grafana, Prometheus, Splunk, Elastic, Datadog, structured logging, correlation IDs, preventative and error-budget alerting, on-call incident response, blameless post-mortems, HADR design',
  ],
  delivery: [
    'Delivery',
    'Requirements to technical specs, pre-review PR documents, architecture blueprints, UAT and production validation, on-call incident response, blameless post-mortems, agile delivery with Linear',
  ],
  finops: ['FinOps', 'Cloud spend analysis, workload right-sizing, cost governance'],
  leadership: [
    'Leadership',
    'Organization-wide AI adoption and policy, buy-versus-build and vendor evaluation, roadmap proposals, mentoring, coalition-building across VPs and staff engineers, community building',
  ],
};

// ---- the six versions -------------------------------------------------------------

export const RESUMES = [
  {
    id: 'ai-harness',
    file: 'Thomas-Zwinger-AI-Engineer-Agent-Harnesses.pdf',
    headline: 'AI Engineer  |  Agent Harnesses, SDLC Orchestrators & Software Factories  |  Python · TypeScript',
    titles: [
      'AI Engineer',
      'Agentic AI Engineer',
      'Applied AI Engineer',
      'AI Platform Engineer',
      'Staff Software Engineer, AI Agents',
      'Member of Technical Staff, Agents',
    ],
    summary:
      'Software engineer with 8+ years in production systems who now builds the systems that build software: agent harnesses, SDLC orchestrators and software factories. A seed package goes in and tested software comes out, and a supervisor in code, not the agent, owns the gate, the commit, the timeout and the retry. Delivered factories for several Fortune 500 companies and several startups; built Traxii (more than 14,000 autonomous agent cycles) and DSTBH (a harness that makes harnesses); rolled out a team-wide Claude Code harness with guardrails for a production engineering organization. Fortune 500 SRE background, Google Cloud Professional Cloud Architect, B.S. Computer Science.',
    skills: [S.agents, S.claude, S.languages, S.web, S.cloud, S.data],
    sections: [
      {
        title: 'Agent systems',
        entries: [
          entry('factories', B.factoriesDelivered, B.factoriesMethod, B.factoriesProof),
          entry('traxii', B.traxiiOntology, B.traxiiScale, B.traxiiRails, B.traxiiBootstrap),
          entry('dstbh', B.dstbhWhat, B.dstbhChange, B.dstbhPace),
          entry('eleven', B.elevenWhat),
        ],
      },
      {
        title: 'Professional experience',
        entries: [
          entry('zubie', B.zubieHarness, B.zubieGuardrails, B.zubieEnablement),
          entry('kohls', B.kohlsHackathon, B.kohlsFinops),
          brief('chr', B.chrRaas),
          brief('tr', B.trShort),
          brief('utas', B.utasVerify),
        ],
      },
    ],
  },
  {
    id: 'forward-deployed',
    file: 'Thomas-Zwinger-Forward-Deployed-AI-Engineer.pdf',
    headline: 'Forward Deployed AI Engineer  |  LLM Agents & Developer Tooling  |  Python · TypeScript / React  |  Cloud & Platform',
    titles: [
      'Forward Deployed Engineer',
      'Forward Deployed AI Engineer',
      'AI Solutions Engineer',
      'AI Deployment Engineer',
      'Customer Engineer, AI',
      'Applied AI Engineer',
    ],
    summary:
      'Software engineer with 8+ years shipping production systems on Google Cloud, AWS and Azure (Python primary, TypeScript / React on the front end), at his best embedded with the people who own the problem: hear the operational pain, turn it into a spec and a prototype, harden what proves out. Hands-on with LLMs and agents in production: delivered software factories for several Fortune 500 companies and several startups, built and rolled out a team-wide Claude Code harness for a telematics engineering organization, and designed Traxii, an autonomous multi-agent engineering harness with more than 14,000 agent cycles on a typed task ontology with supervisor-owned test gates. Fortune 500 SRE background, regulated-industry rigor (aviation embedded-software compliance), Google Cloud Professional Cloud Architect, B.S. Computer Science.',
    skills: [S.languages, S.agents, S.web, S.data, S.cloud, S.delivery],
    sections: [
      {
        title: 'Selected work: AI agent systems',
        entries: [
          entry('factories', B.factoriesDelivered, B.factoriesMethod),
          entry('traxii', B.traxiiOntology, B.traxiiScale),
          entry('dstbh', B.dstbhShort),
        ],
      },
      {
        title: 'Professional experience',
        entries: [
          entry('zubie', B.zubieHarness, B.zubieGuardrails, B.zubieProduct, B.zubieOem, B.zubieSupport),
          entry('kohls', B.kohlsParcel, B.kohlsHackathon, B.kohlsFinops, B.kohlsOpenshift),
          entry('chr', B.chrRaas),
          entry('tr', B.trShort),
          entry('utas', B.utasVerify),
          entry('community', B.communityGrow),
        ],
      },
    ],
  },
  {
    id: 'ai-enablement',
    file: 'Thomas-Zwinger-AI-Developer-Productivity-Enablement.pdf',
    headline: 'AI Developer Productivity & Enablement Lead  |  Coding Agents, Guardrails & Governance  |  Developer Experience',
    titles: [
      'AI Enablement Lead',
      'Developer Productivity Engineer',
      'Developer Experience Engineer',
      'AI Tooling Engineer',
      'Engineering Productivity Lead',
      'AI Transformation Lead, Engineering',
    ],
    summary:
      'Engineer who makes coding agents safe and useful for a whole engineering organization. Built and rolled out a team-wide Claude Code harness (skills, hooks, subagents, MCP integrations, a VS Code extension with a spend cap) through a two-round security review; wrote the guardrails, the audit logging and the AI guidance the team works by; and runs the weekly session where engineers learn what the tools can and cannot do. Also designs autonomous software factories and SDLC orchestrators for several Fortune 500 companies and several startups. 8+ years in software, most of it platform and reliability engineering, so the developer inner loop is home ground: a test gate cut from six minutes to thirty seconds. Google Cloud Professional Cloud Architect, B.S. Computer Science.',
    skills: [S.claude, S.agents, S.cicd, S.languages, S.cloud, S.leadership],
    sections: [
      {
        title: 'Professional experience',
        entries: [
          entry('zubie', B.zubieHarness, B.zubieGuardrails, B.zubieEnablement, B.zubieQuality, B.zubieCicd, B.zubieEstate),
          entry('kohls', B.kohlsHackathon, B.kohlsParcel, B.kohlsAutomation, B.kohlsFinops),
          entry('chr', B.chrRaas),
          entry('tr', B.trShort),
          entry('utas', B.utasVerify),
        ],
      },
      {
        title: 'Agent systems',
        entries: [
          entry('factories', B.factoriesDelivered, B.factoriesMethod),
          entry('traxii', B.traxiiShort, B.traxiiRails),
          entry('dstbh', B.dstbhShort),
          entry('community', B.communityGrow),
        ],
      },
    ],
  },
  {
    id: 'platform',
    file: 'Thomas-Zwinger-Senior-Platform-Engineer.pdf',
    headline: 'Platform & Infrastructure Engineering  |  CI/CD & DevSecOps  |  Site Reliability  |  FinOps',
    titles: [
      'Senior Platform Engineer',
      'Cloud Infrastructure Engineer',
      'Senior DevOps Engineer',
      'Infrastructure Engineer',
      'Cloud Engineer (GCP)',
      'AI Platform Engineer',
    ],
    summary:
      'Platform and infrastructure engineer with 8+ years across AWS, Google Cloud and Azure, Python throughout, including 4+ years in dedicated site reliability roles at Fortune 500 scale. Google Cloud Professional Cloud Architect. Owns the full platform surface: CI/CD pipelines, Terraform, security and compliance, asynchronous and serverless workflows, observability and incident response, and cost. Drives adoption, not just implementation: stood up a CI/CD and quality stack from zero, architected a deployment-pipeline migration with the access layer in Terraform, authored four platform proposals now on an engineering roadmap, and sparked a Fortune 500 retailer’s first FinOps practice (about $500K a year). Builds the same discipline into AI: agent harnesses and software factories whose gates are enforced in code.',
    skills: [S.languages, S.cloudDeep, S.iac, S.cicd, S.containers, S.reliability, S.data, S.aiShort],
    sections: [
      {
        title: 'Professional experience',
        entries: [
          entry('zubie', B.zubieCicd, B.zubieQuality, B.zubieOem, B.zubieSupport, B.zubieEstate, B.zubieEnablement),
          entry('kohls', B.kohlsFinops, B.kohlsOpenshift, B.kohlsSecurity, B.kohlsParcel, B.kohlsHackathon),
          entry('chr', B.chrInfra, B.chrRaas),
          entry('tr', B.trCicd, B.trHadr),
          entry('utas', B.utasVerify),
        ],
      },
      {
        title: 'Agent platforms',
        entries: [
          entry('factories', B.factoriesShort),
          entry('traxii', B.traxiiShort),
          entry('dstbh', B.dstbhShort),
          entry('community', B.communityGrow),
        ],
      },
    ],
  },
  {
    id: 'sre',
    file: 'Thomas-Zwinger-Senior-Site-Reliability-Engineer.pdf',
    headline: 'Senior Site Reliability Engineer  |  Kubernetes / OpenShift  |  Observability & Incident Response  |  Automation',
    titles: [
      'Senior Site Reliability Engineer',
      'Site Reliability Engineer',
      'Reliability Engineer',
      'Production Engineer',
      'Platform Reliability Engineer',
      'SRE, AI Infrastructure',
    ],
    summary:
      'Site reliability engineer with 8+ years across AWS, Google Cloud and Azure, including 4+ years in dedicated SRE roles at Fortune 500 scale: a dozen-plus Kubernetes clusters, peak-season retail order flow, on-call and blameless post-mortems. Known for removing toil with software (more than 15 automations in one year, one worth about 2,000 engineer-hours annually), for finding what monitoring missed (a silent loop of about 4,700 no-op tasks a day), and for cost work that became a FinOps department. Brings the same failure-first thinking to AI agents: supervisors that own the gate, the timeout and the retry, so a dead agent costs one cycle. Google Cloud Professional Cloud Architect, B.S. Computer Science.',
    skills: [S.reliability, S.containers, S.cloudDeep, S.iac, S.cicd, S.languages, S.data, S.finops, S.aiShort],
    sections: [
      {
        title: 'Professional experience',
        entries: [
          entry('kohls', B.kohlsOpenshift, B.kohlsFinops, B.kohlsParcel, B.kohlsSecurity, B.kohlsAutomation, B.kohlsHackathon),
          entry('zubie', B.zubieSupport, B.zubieOem, B.zubieQuality, B.zubieCicd, B.zubieEstate),
          entry('chr', B.chrInfra, B.chrRaas),
          entry('tr', B.trCicd, B.trHadr),
          entry('utas', B.utasVerify),
        ],
      },
      {
        title: 'Reliability for agent systems',
        entries: [
          entry('traxii', B.traxiiShort, B.traxiiRails),
          entry('factories', B.factoriesShort),
          entry('community', B.communityGrow),
        ],
      },
    ],
  },
  {
    id: 'leadership',
    file: 'Thomas-Zwinger-Head-of-Engineering-AI-Native.pdf',
    headline: 'Head of Engineering, AI-Native Delivery  |  Software Factories  |  Cloud Modernization  |  Hands-On',
    titles: [
      'Head of Engineering',
      'Director of Engineering',
      'VP of Engineering (early stage)',
      'Engineering Manager, AI Platform',
      'Founding Engineer',
      'Head of AI Engineering',
    ],
    summary:
      'Hands-on engineering leader with 8+ years modernizing platforms across Google Cloud, AWS and Azure, now building AI-native delivery: software factories and SDLC orchestrators for several Fortune 500 companies and several startups, and an organization-wide rollout of AI-assisted development. A record of organization-level outcomes from individual initiative: a FinOps program of about $500K a year that became a department, an AI engineering policy the team ratified, four platform proposals on a roadmap, and a community of more than 20 engineers founded and led since 2022. Disciplined buy-versus-build judgment; leads through ownership and mentoring. Google Cloud Professional Cloud Architect, B.S. Computer Science.',
    skills: [S.leadership, S.agents, S.cloud, S.cicd, S.reliability, S.languages],
    sections: [
      {
        title: 'AI-native delivery',
        entries: [
          entry('factories', B.factoriesDelivered, B.factoriesMethod),
          entry('traxii', B.traxiiShort, B.traxiiScale),
          entry('dstbh', B.dstbhShort),
          entry('eleven', B.elevenWhat),
        ],
      },
      {
        title: 'Professional experience',
        entries: [
          entry('zubie', B.zubieEnablement, B.zubieHarness, B.zubieEstate, B.zubieBuyBuild),
          entry('kohls', B.kohlsFinops, B.kohlsHackathon, B.kohlsParcel, B.kohlsOpenshift),
          brief('chr', B.chrRaas),
          brief('tr', B.trShort),
          brief('utas', B.utasVerify),
          entry('community', B.communityGrow),
        ],
      },
    ],
  },
];

export const EDUCATION_LINES = EDUCATION;

// An address typed by hand may carry capitals: #/resume/SRE is the SRE
// version. One that names no version gets the first.
export function resumeById(id) {
  const wanted = String(id ?? '').trim().toLowerCase();
  return RESUMES.find((resume) => resume.id === wanted) || RESUMES[0];
}

// The whole résumé as plain text, for pasting into an application form.
export function resumeText(resume) {
  const lines = [PROFILE.name.toUpperCase(), resume.headline.replace(/\s+\|\s+/g, ' | '), CONTACT_LINE.join(' · '), ''];
  lines.push('SUMMARY', resume.summary, '');
  lines.push('SKILLS');
  for (const [label, items] of resume.skills) lines.push(`${label}: ${items}`);
  lines.push('');
  for (const section of resume.sections) {
    lines.push(section.title.toUpperCase());
    for (const item of section.entries) {
      const head = [item.org.toUpperCase(), item.title].filter(Boolean).join(' | ');
      lines.push(item.dates ? `${head} (${item.dates})` : head);
      if (item.context) lines.push(item.context);
      for (const bullet of item.bullets) lines.push(`- ${bullet}`);
      lines.push('');
    }
  }
  lines.push('EDUCATION & CERTIFICATION');
  for (const line of EDUCATION) lines.push(line);
  return lines.join('\n');
}
