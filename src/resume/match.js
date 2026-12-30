// The job-description matcher.
//
// A visitor pastes a posting; this reads it in the browser (nothing is sent
// anywhere), picks out the requirements it recognizes, and answers each one
// honestly: direct evidence, adjacent evidence, or not claimed. It also says
// which version of the résumé leads with the most relevant work.
//
// The list below is the whole of what it knows. A requirement it does not
// recognize is simply not listed, and the desk says so.
//
// A wrong answer in front of a recruiter is worse than no answer, so the
// reading is a careful one:
//
//   - A phrase is read once. Where two aliases overlap, the longer one has the
//     words: "security clearance" is a clearance, not a mention of security.
//   - An alias written with a capital is read only as written. `Spark` is the
//     engine; "spark" is a verb.
//   - inAi(...) holds words with an everyday meaning ("agent", "evaluation").
//     They count only in a posting that talks about AI.
//   - asRole(...) holds job titles. They count only where the posting names
//     the job it is filling, not somebody that job reports to.
//   - PASSED_OVER holds phrases that contain one of those words and mean
//     something else.
//
// Every other alias is written lower-case, with plain apostrophes and hyphens:
// the posting is tidied the same way before it is read.

const ALWAYS = 'always';
const IN_AI = 'ai';
const AS_ROLE = 'role';

const inAi = (...aliases) => aliases.map((text) => ({ text, when: IN_AI }));
const asRole = (...aliases) => aliases.map((text) => ({ text, when: AS_ROLE }));
const term = (label, aliases, level, evidence, fit = {}) => ({
  label,
  aliases: aliases.map((alias) => (typeof alias === 'string' ? { text: alias, when: ALWAYS } : alias)),
  level,
  evidence,
  fit,
});

export const DIRECT = 'direct';
export const ADJACENT = 'adjacent';
export const GAP = 'gap';

export const TERMS = [
  // ---- agents and LLM systems
  term(
    'Autonomous agents',
    ['agentic', 'multi-agent', 'multiagent', 'autonomous agent', 'autonomous agents', 'ai agent', 'ai agents', 'coding agent', 'coding agents', ...inAi('agent', 'agents')],
    DIRECT,
    'Traxii has run more than 14,000 autonomous agent cycles; software factories built for several Fortune 500 companies and several startups; DSTBH.',
    { 'ai-harness': 3, 'forward-deployed': 2, 'ai-enablement': 1, leadership: 1 },
  ),
  term(
    'Agent harnesses and orchestration',
    [
      'agent harness',
      'agent harnesses',
      'agent orchestration',
      'agent orchestrator',
      'agent orchestrators',
      'sdlc orchestration',
      'sdlc orchestrator',
      'sdlc orchestrators',
      'software factory',
      'software factories',
      'agent framework',
      'agent platform',
      ...inAi('harness', 'harnesses', 'orchestration', 'orchestrator', 'orchestrators', 'sdlc', 'workflow automation'),
    ],
    DIRECT,
    'The core of my work: supervisors that own the gate, the commit, the timeout and the retry, around fresh-context agents.',
    { 'ai-harness': 4, leadership: 1 },
  ),
  term(
    'LLMs in production',
    ['llm', 'llms', 'large language model', 'large language models', 'generative ai', 'genai', 'gen ai', 'foundation model', 'foundation models'],
    DIRECT,
    'Daily production use across Claude Code, OpenAI Codex and local models, with routing by task difficulty.',
    { 'ai-harness': 2, 'forward-deployed': 2, 'ai-enablement': 1 },
  ),
  term(
    'Claude and Claude Code',
    ['claude', 'claude code', 'anthropic'],
    DIRECT,
    'Built and rolled out a team-wide Claude Code harness: six skills, 14 slash commands, seven subagents, 19 hooks, MCP integrations.',
    { 'ai-enablement': 3, 'ai-harness': 2 },
  ),
  term(
    'OpenAI models',
    ['openai', 'gpt', 'gpt-4', 'gpt-5', 'chatgpt', 'codex'],
    DIRECT,
    'OpenAI Codex is one of the providers Traxii routes work to.',
    { 'ai-harness': 1 },
  ),
  term(
    'AI coding assistants',
    ['copilot', 'Cursor', 'coding assistant', 'coding assistants', 'ai-assisted development', 'ai assisted development', 'ai coding'],
    ADJACENT,
    'Daily AI-assisted development with Claude Code, rolled out to a whole team. A harness in development for a regulated Fortune 500 company uses per-employee seats on GitHub Copilot CLI and SDK. Cursor is not claimed.',
    { 'ai-enablement': 3 },
  ),
  term(
    'Model Context Protocol',
    ['mcp', 'model context protocol'],
    DIRECT,
    'MCP integrations for Linear, GitHub, Slack and live library docs in the team harness.',
    { 'ai-enablement': 2, 'ai-harness': 1 },
  ),
  term(
    'Retrieval-augmented generation',
    ['rag', 'retrieval-augmented', 'retrieval augmented', ...inAi('retrieval')],
    DIRECT,
    'Won a company-wide AI hackathon with a retrieval-augmented system that writes Dynatrace Query Language from plain English.',
    { 'forward-deployed': 1, 'ai-harness': 1 },
  ),
  term(
    'Prompt and context engineering',
    ['prompt engineering', 'prompting', 'prompt design', 'context engineering', 'system prompts'],
    DIRECT,
    'Prompts assembled from a database per cycle; seed prompts and seed packages are the start of every factory.',
    { 'ai-harness': 2 },
  ),
  term(
    'Evaluation',
    [
      'evals',
      'eval',
      'model evaluation',
      'model evaluations',
      'evaluation harness',
      'evaluation harnesses',
      'eval harness',
      'eval harnesses',
      'grader',
      'graders',
      ...inAi('evaluation', 'evaluations', 'benchmark', 'benchmarks', 'verifier', 'verifiers'),
    ],
    DIRECT,
    'Supervisor-run test gates decide what lands; Elevator11 ships executable graders with published scores for known-bad answers.',
    { 'ai-harness': 2 },
  ),
  term(
    'Guardrails and AI governance',
    ['ai governance', 'responsible ai', 'ai safety', 'ai policy', 'ai guardrails', ...inAi('guardrails', 'guardrail', 'governance')],
    DIRECT,
    'Deny hooks on secrets, an audit log, read-only agents with allowlists, and the AI guidance and review policy the team works by.',
    { 'ai-enablement': 3, leadership: 1, 'ai-harness': 1 },
  ),
  term(
    'Tool calling',
    ['tool calling', 'tool-calling', 'function calling', 'function-calling', ...inAi('tool use')],
    DIRECT,
    'Tool-calling agents with command allowlists and two-step confirmation before any mutation.',
    { 'ai-harness': 1 },
  ),
  term(
    'Reinforcement learning',
    ['reinforcement learning', 'rl environment', 'rl environments'],
    ADJACENT,
    'Elevator11 builds reinforcement learning task packages and graders. I am not claiming RL research.',
    { 'ai-harness': 1 },
  ),
  term(
    'Model training',
    ['fine-tuning', 'fine tuning', 'finetuning', 'model training', 'training models', 'pytorch', 'tensorflow', 'jax', 'deep learning', 'ml research', 'machine learning research'],
    GAP,
    'Not claimed. I build the systems around models; I do not train them.',
  ),
  term(
    'Machine learning engineering',
    ['machine learning', 'ml engineer', 'mlops', 'ml platform', 'ml infrastructure'],
    ADJACENT,
    'Three years with AI and LLM systems in production. Classical ML modeling is not claimed.',
  ),
  term(
    'Agent frameworks',
    ['langchain', 'langgraph', 'llamaindex', 'crewai', 'autogen', 'semantic kernel'],
    GAP,
    'Not claimed. My harnesses are hand-built supervisors rather than framework applications.',
  ),
  term(
    'Vector search',
    ['vector database', 'vector db', 'vector store', 'embeddings', 'pinecone', 'weaviate', 'pgvector', 'chroma'],
    ADJACENT,
    'Built a retrieval-augmented system grounded on internal documentation. No specific vector database is claimed.',
  ),
  term('Managed model platforms', ['Bedrock', 'amazon bedrock', 'aws bedrock', 'vertex ai', 'azure openai', 'sagemaker'], GAP, 'Not claimed.'),

  // ---- languages
  term('Python', ['python'], DIRECT, 'Primary language for 8+ years, in every role.'),
  term(
    'TypeScript and JavaScript',
    ['typescript', 'javascript', 'node.js', 'nodejs'],
    DIRECT,
    'TypeScript and React on the front end; a 1,100-line VS Code extension; Next.js with the coding cohort.',
    { 'forward-deployed': 1 },
  ),
  term(
    'React and front end',
    ['React', 'react.js', 'reactjs', 'next.js', 'nextjs', 'frontend', 'front-end', 'front end', 'full-stack', 'full stack', 'fullstack'],
    DIRECT,
    'Solo-built a full-stack FastAPI and React application that replaced a full-day manual workflow.',
    { 'forward-deployed': 1 },
  ),
  term(
    'SQL and relational databases',
    ['sql', 'postgresql', 'postgres', 'bigquery', 'mysql', 'sql server', 'aurora', 'rds'],
    DIRECT,
    'PostgreSQL, Aurora, BigQuery and SQL Server: three-plus years, including HADR tooling.',
  ),
  term('Go', ['golang'], ADJACENT, 'On my skills list, not a primary language.'),
  term('Shell scripting', ['bash', 'shell scripting', 'powershell'], DIRECT, 'Bash and PowerShell automations across four roles.'),
  // The next three are in the track record and on none of these résumés, so
  // each is answered with where it was used and nothing more.
  term(
    'Java',
    ['java'],
    ADJACENT,
    'Programmed mainly in PowerShell, Java and Python at Thomson Reuters (October 2019 to January 2021), and tutored computer science in Java, C and Python. Not a language on these résumés.',
  ),
  term(
    'C# and .NET',
    ['c#', '.net', 'asp.net', 'dotnet'],
    ADJACENT,
    'At UTC Aerospace Systems (May 2017 to January 2019): a front end programmed in .NET, JavaScript, Razor and C#, and an analytics tool for an internal part scanner in .NET and C#. Not languages on these résumés.',
  ),
  term('Rust', ['Rust'], ADJACENT, 'Rust is in the stack of Traxii, the harness I created and operate. Not a language on these résumés.'),
  term('Other languages', ['c++', 'scala', 'ruby', 'php'], GAP, 'Not claimed.'),
  term(
    'Native mobile',
    ['Swift', 'swiftui', 'kotlin', 'ios', 'android', 'mobile app', 'mobile apps', 'mobile application', 'mobile applications', 'mobile development', 'mobile engineer', 'mobile engineering', 'native mobile'],
    ADJACENT,
    'Traxii ships native iOS and Android apps with Swift and Kotlin runtimes. That code is written by the harness I designed and operate.',
  ),
  term(
    'Embedded software',
    ['embedded software', 'embedded systems', 'embedded system', 'embedded c', 'embedded development', 'embedded engineer', 'firmware'],
    ADJACENT,
    'Wrote the verification tool for aviation embedded C software. Writing firmware is not claimed.',
  ),

  // ---- building software
  term(
    'APIs',
    ['fastapi', 'rest api', 'rest apis', 'restful', 'api design', 'apis', 'pydantic', 'graphql'],
    DIRECT,
    'FastAPI and Pydantic services, REST API design, a v2 API extension for device status.',
  ),
  term(
    'Distributed systems',
    [
      'microservices',
      'distributed systems',
      'distributed system',
      'scalable systems',
      'scalable services',
      'scalable architecture',
      'scalable infrastructure',
      'scalable backend',
      'scalability',
      'high availability',
      'asynchronous processing',
      'asynchronous workflows',
      'asynchronous tasks',
      'asynchronous jobs',
      'task queue',
      'task queues',
    ],
    DIRECT,
    'About 100 microservices across a dozen-plus clusters; task-queue workflows with native backoff; fleet accounts of about 60,000 vehicles.',
    { platform: 1, sre: 1 },
  ),
  term(
    'Automated testing',
    [
      'pytest',
      'playwright',
      'test automation',
      'automated testing',
      'automated tests',
      'unit tests',
      'unit testing',
      'tdd',
      'end-to-end tests',
      'end-to-end testing',
      'end to end tests',
      'end to end testing',
      'e2e',
      'test harness',
      'test harnesses',
    ],
    DIRECT,
    'Cut a test gate from about six minutes to about 30 seconds with 3,605 tests green; gates are the center of every harness.',
    { 'ai-enablement': 1, platform: 1 },
  ),

  // ---- cloud and platform
  term(
    'Google Cloud',
    ['gcp', 'google cloud', 'cloud run', 'app engine', 'gke', 'cloud build'],
    DIRECT,
    'Four years; Google Cloud Professional Cloud Architect (April 2025).',
    { platform: 2, sre: 1 },
  ),
  term(
    'AWS',
    ['aws', 'amazon web services', 'lambda', 'ec2', 's3', 'secrets manager'],
    DIRECT,
    'Lambda, IAM, RDS and Aurora, Secrets Manager at Thomson Reuters.',
    { platform: 2, sre: 1 },
  ),
  term('Azure', ['azure', 'aks'], DIRECT, 'Terraform-provisioned Azure infrastructure at C.H. Robinson.', { platform: 1, sre: 1 }),
  term(
    'Infrastructure as code',
    ['terraform', 'infrastructure as code', 'infrastructure-as-code', 'iac', 'ansible'],
    DIRECT,
    'Terraform for three years, including a deploy and access layer with least-privilege service accounts.',
    { platform: 3, sre: 1 },
  ),
  term('Other IaC tools', ['pulumi', 'cloudformation', 'cdk', 'crossplane'], GAP, 'Not claimed. Terraform is my tool.'),
  term(
    'Kubernetes and containers',
    ['kubernetes', 'k8s', 'openshift', 'Helm', 'helm chart', 'helm charts', 'docker', 'containers', 'containerization', 'containerized', 'container orchestration'],
    DIRECT,
    'Five-plus years: a dozen-plus clusters at C.H. Robinson; OpenShift subject-matter expert at Kohl’s.',
    { platform: 2, sre: 3 },
  ),
  term(
    'CI/CD',
    [
      'ci/cd',
      'cicd',
      'ci / cd',
      'continuous integration',
      'continuous delivery',
      'continuous deployment',
      'github actions',
      'jenkins',
      'gitlab ci',
      'azure devops',
      'devops',
      'devsecops',
      'build pipelines',
      'deployment pipelines',
    ],
    DIRECT,
    'Six years. Migrated delivery off Jenkins to GitHub and Cloud Build; stood up CI and code quality from zero.',
    { platform: 3, 'ai-enablement': 1, sre: 1 },
  ),
  term(
    'Platform engineering',
    ['platform engineering', 'platform engineer', 'platform team', 'infrastructure engineer', 'infrastructure engineering', 'internal developer platform', 'cloud infrastructure', 'cloud engineer'],
    DIRECT,
    'Owns the platform surface end to end; four platform proposals now on an engineering roadmap.',
    { platform: 4 },
  ),
  term(
    'Observability',
    ['observability', 'monitoring', 'dynatrace', 'grafana', 'prometheus', 'datadog', 'datadog agent', 'splunk', 'elasticsearch', 'elastic stack', 'elk', 'opentelemetry', 'alerting', 'logging'],
    DIRECT,
    'Four-plus years with Dynatrace, Grafana, Prometheus, Datadog, Splunk and Elastic.',
    { sre: 3, platform: 1 },
  ),
  term(
    'Incident response',
    ['incident', 'incidents', 'incident response', 'incident management', 'on-call', 'on call', 'postmortem', 'post-mortem', 'postmortems', 'post-mortems', 'root cause'],
    DIRECT,
    'Resolved a Black Friday incident that would have halted all order flow; led blameless post-mortems.',
    { sre: 4 },
  ),
  term(
    'Site reliability',
    ['sre', 'site reliability', 'reliability engineer', 'reliability engineering', 'slo', 'slos', 'sli', 'slis', 'error budget', 'error budgets', 'toil'],
    DIRECT,
    'Four-plus years in dedicated SRE roles at Fortune 500 scale, with error-budget alerting and “Reliability-as-a-Service”.',
    { sre: 4, platform: 1 },
  ),
  term(
    'Reliability and availability',
    ['reliability', 'uptime', 'system availability', 'service availability', 'resiliency', 'resilient systems', 'resilient infrastructure', 'system resilience'],
    DIRECT,
    'Peak-season retail order flow, HADR tooling for Aurora and PostgreSQL, and supervisors built so a dead agent costs one cycle.',
    { sre: 1 },
  ),
  term(
    'Security',
    ['security', 'vault', 'okta', 'oauth', 'oauth2', 'sso', 'secrets management', 'cve', 'vulnerability', 'vulnerabilities', 'iam', 'least privilege', 'least-privilege'],
    DIRECT,
    'Vault, Okta and OAuth2; patched Airflow CVEs across shared instances; least-privilege IAM in Terraform.',
    { platform: 1, sre: 1 },
  ),
  term(
    'Compliance programs',
    ['soc 2', 'soc2', 'hipaa', 'pci', 'fedramp', 'iso 27001', 'gdpr'],
    ADJACENT,
    'My regulated-industry work is aviation software compliance. SOC 2, HIPAA, PCI and FedRAMP programs are not claimed.',
  ),
  term(
    'FinOps',
    ['finops', 'cost optimization', 'cost optimisation', 'cloud cost', 'cloud costs', 'cost management', 'cost savings'],
    DIRECT,
    'Started a Fortune 500 retailer’s first FinOps effort: $36K+ a month, growing to about $500K a year and a department.',
    { sre: 2, platform: 2, leadership: 1 },
  ),
  term(
    'Data pipelines',
    ['airflow', 'etl', 'data pipeline', 'data pipelines'],
    DIRECT,
    'Three years with Airflow and ETL pipelines, including keeping business-critical DAGs reliable.',
  ),
  term('Streaming and warehouse platforms', ['kafka', 'Spark', 'apache spark', 'pyspark', 'databricks', 'snowflake', 'dbt', 'flink'], GAP, 'Not claimed.'),
  term(
    'Caches and document stores',
    ['redis', 'mongodb', 'nosql', 'firestore', 'datastore', 'memorystore'],
    DIRECT,
    'Redis (including the right-sizing that started the FinOps work), Firestore and MongoDB.',
  ),
  term(
    'Networking',
    ['networking', 'dns', 'tls', 'ssl', 'load balancing', 'load balancer', 'load balancers', 'vpc'],
    DIRECT,
    'DNS, TLS, VPC and load balancing: four-plus years, including gateways and GSLBs for HADR.',
    { sre: 1, platform: 1 },
  ),

  // ---- ways of working
  term(
    'Customer-facing work',
    ['customer-facing', 'customer facing', 'client-facing', 'client facing', 'forward deployed', 'forward-deployed', 'solutions engineer', 'solutions engineering', 'deployment engineer', 'pre-sales', 'presales', 'consulting', 'embedded with', 'on-site with', 'onsite with'],
    DIRECT,
    'At my best embedded with the people who own the problem: software factories built inside other companies, and a three-engineer, full-day workflow turned into a 20-minute run.',
    { 'forward-deployed': 4 },
  ),
  term(
    'Working with stakeholders',
    ['stakeholders', 'stakeholder', 'requirements gathering', 'directly with customers', 'directly with clients', 'closely with customers', 'closely with clients', 'customer requirements', 'client requirements', 'ambiguity', 'ambiguous'],
    DIRECT,
    'Turns ambiguous asks into specs and shipped behavior; built a coalition across VPs and staff engineers.',
    { 'forward-deployed': 1 },
  ),
  term(
    'Developer productivity',
    [
      'developer productivity',
      'developer experience',
      'devex',
      'engineering productivity',
      'developer enablement',
      'engineering enablement',
      'ai enablement',
      'ai adoption',
      'internal tools',
      'internal tooling',
      'developer tools',
      'developer tooling',
      'inner loop',
      ...inAi('enablement', 'adoption'),
    ],
    DIRECT,
    'A team-wide agent harness, a 12x faster test gate, CI and quality tooling from zero, and the weekly AI session.',
    { 'ai-enablement': 4, platform: 1 },
  ),
  term(
    'Mentoring and training',
    ['mentor', 'mentoring', 'mentorship', 'coaching', 'workshops', 'workshop', 'teach', 'teaching', 'upskill', 'upskilling'],
    DIRECT,
    'Runs the weekly AI session for an engineering organization; four-plus years mentoring; university student mentor.',
    { 'ai-enablement': 2, leadership: 2 },
  ),
  term(
    'Technical leadership',
    ['leadership', 'lead a team', 'leading a team', 'team lead', 'tech lead', 'technical lead', 'cross-functional', 'roadmap', 'technical strategy', 'engineering strategy', 'technical direction'],
    DIRECT,
    'Led nine engineers to a hackathon win; four platform proposals on the roadmap; an AI policy the team ratified.',
    { leadership: 1 },
  ),
  term(
    'People management',
    [
      'people management',
      'direct reports',
      'managing engineers',
      'manage a team',
      'managing a team',
      'manage engineers',
      'performance reviews',
      'headcount',
      'build a team',
      'building a team',
      'grow the team',
      ...asRole('people manager', 'engineering manager'),
    ],
    ADJACENT,
    'I lead through ownership: a hackathon team of nine and a community of more than 20 engineers. Formal direct reports are not claimed.',
    { leadership: 4 },
  ),
  term(
    'Engineering leadership title',
    asRole('vp of engineering', 'vp engineering', 'vp, engineering', 'vice president of engineering', 'director of engineering', 'head of engineering', 'head of ai', 'head of platform', 'cto', 'chief technology officer'),
    ADJACENT,
    'Built a coalition across VPs and staff engineers for the FinOps program, and leads an organization’s AI adoption. I have not held a director or VP title.',
    { leadership: 5 },
  ),
  term(
    'Startups',
    ['startup', 'startups', 'early-stage', 'early stage', 'zero to one', '0 to 1', 'founder', 'founding'],
    DIRECT,
    'Building Elevator11; factories for several startups; founded a community of more than 20 engineers.',
    { 'forward-deployed': 1, leadership: 1, 'ai-harness': 1 },
  ),
  term(
    'Regulated industries',
    ['regulated', 'regulatory', 'fda', 'medical device', 'medical devices', 'healthcare industry', 'healthcare technology', 'healthcare software', 'healthcare data', 'healthtech', 'health tech', 'digital health', 'aviation', 'aerospace', 'do-178', 'do-178b', 'do-178c'],
    ADJACENT,
    'Regulated aviation software compliance at UTC Aerospace Systems. Healthcare and FDA work are not claimed.',
    { 'forward-deployed': 1 },
  ),
  term(
    'Specs and technical writing',
    ['technical writing', 'documentation', 'specs', 'specifications', 'design docs', 'design documents', 'rfc', 'rfcs', 'architecture'],
    DIRECT,
    'Specs are the product of my method: seed packages, architecture blueprints, platform proposals, guidance documents.',
    { 'ai-harness': 1, leadership: 1 },
  ),
  term('Agile delivery', ['agile', 'scrum', 'kanban', 'jira'], DIRECT, 'Agile delivery with Linear and quarterly goals.'),
  term(
    'Computer science degree',
    ["bachelor's", 'bachelors', 'bachelor', 'b.s.', 'bs degree', 'degree in computer science', 'computer science degree', 'computer science'],
    DIRECT,
    'B.S. Computer Science with a minor in Mathematics, University of Wisconsin – Madison.',
  ),
  term(
    'Graduate degree',
    ["master's", 'masters', 'm.s.', 'msc', 'master of science', 'graduate degree', 'advanced degree', 'phd', 'ph.d', 'doctorate'],
    GAP,
    'B.S. Computer Science. No graduate degree.',
  ),
  term('Security clearance', ['security clearance', 'secret clearance', 'top secret', 'ts/sci', 'active clearance', 'clearance required', 'public trust'], GAP, 'Not held.'),
];

// Read, so that the words in them are spoken for, and then dropped.
const PASSED_OVER = [
  // security that is not the kind on the list
  'social security',
  'job security',
  // networking over coffee, not over TLS
  'networking event',
  'networking events',
  'networking opportunities',
  // people, and one part of a browser, called agents
  'customer service agent',
  'customer service agents',
  'call center agent',
  'call center agents',
  'contact center agent',
  'contact center agents',
  'insurance agent',
  'insurance agents',
  'real estate agent',
  'real estate agents',
  'travel agent',
  'travel agents',
  'human agent',
  'human agents',
  'live agent',
  'live agents',
  'user agent',
  'user agents',
  'change agent',
  'change agents',
  // what a posting about AI may still mean by these
  'performance evaluation',
  'performance evaluations',
  'customer adoption',
  'user adoption',
  'product adoption',
  'sales enablement',
  'customer enablement',
  'partner enablement',
  'data governance',
  'corporate governance',
];

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const asWritten = (alias) => /[A-Z]/.test(alias.text);
const whole = (aliases, flags) =>
  aliases.length ? new RegExp(`(?<![A-Za-z0-9])(${aliases.map((alias) => escape(alias.text)).join('|')})(?![A-Za-z0-9])`, flags) : null;

// One reader for each term: its aliases longest first, so that a hit is as
// long as the term can make it at that place.
function reader(entry, aliases) {
  const longestFirst = [...aliases].sort((a, b) => b.text.length - a.text.length);
  return {
    entry,
    when: new Map(aliases.map((alias) => [alias.text, alias.when])),
    tests: [whole(longestFirst.filter((alias) => !asWritten(alias)), 'gi'), whole(longestFirst.filter(asWritten), 'g')].filter(Boolean),
  };
}

const READERS = [
  ...TERMS.map((entry) => reader(entry, entry.aliases)),
  reader(
    null,
    PASSED_OVER.map((text) => ({ text, when: ALWAYS })),
  ),
];

const AI_POSTING =
  /(?<![A-Za-z0-9])(?:ai|a\.i\.|artificial intelligence|llms?|genai|gen ai|generative ai|agentic|language models?|foundation models?|gpt(?:-\d)?|chatgpt|claude|anthropic|openai|copilot|machine learning|ml)(?![A-Za-z0-9])/i;

// A title in a posting is either the job being filled or somebody that job
// answers to. It is read as the job straight after words such as "hiring a",
// "experience as an" or "Role:", at the very start of what was pasted, and in
// a first line short enough to be a heading; never after "report to the" or
// "with our".
const HIRING =
  /(?:\b(?:hiring|seeking|looking for|searching for|recruiting|role of|position of|as)\s|\b(?:title|role|position)\s?:\s?)(?:(?:a|an|the|our|its|their|your)\s)?(?:(?:first|new|next|founding|hands-on|interim|fractional|senior)\s)*$/i;
const SOMEBODY = /(?:\b(?:to|into|with|by|from|alongside|under|and)\s(?:(?:the|our|a|an|your|their)\s)?|\b(?:our|their|your)\s)$/i;
const HEADING = 80;

function namesTheRole(source, start) {
  const before = source.slice(Math.max(0, start - 60), start);
  if (HIRING.test(before)) return true;
  if (SOMEBODY.test(before)) return false;
  if (start === 0) return true;
  const firstLine = source.indexOf('\n');
  return firstLine > 0 && firstLine <= HEADING && start < firstLine;
}

// Which terms the posting mentions, and by which words. Every hit is gathered
// first; then the longest takes its words, and any hit that overlaps one
// already taken is dropped.
function mentions(source) {
  const aboutAi = AI_POSTING.test(source);
  const hits = [];
  for (const { entry, when, tests } of READERS) {
    for (const test of tests) {
      test.lastIndex = 0;
      for (let hit = test.exec(source); hit; hit = test.exec(source)) {
        const text = test.ignoreCase ? hit[1].toLowerCase() : hit[1];
        const rule = when.get(text);
        if (rule === IN_AI && !aboutAi) continue;
        if (rule === AS_ROLE && !namesTheRole(source, hit.index)) continue;
        hits.push({ entry, text, start: hit.index, end: hit.index + hit[1].length });
      }
    }
  }
  hits.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  // A hit placed earlier is at least as long as this one, so if the two
  // overlap it covers this one's first or last character.
  const taken = new Uint8Array(source.length);
  const read = new Map();
  for (const hit of hits) {
    if (taken[hit.start] || taken[hit.end - 1]) continue;
    taken.fill(1, hit.start, hit.end);
    if (!hit.entry) continue;
    if (!read.has(hit.entry)) read.set(hit.entry, new Set());
    read.get(hit.entry).add(hit.text);
  }
  return read;
}

const MY_YEARS = 8;

// "5+ years", "5-7 years", "5 to 7 yrs", "5 or more years", "5 years+": the
// number, the top of a range if there is one, and a plus on either side.
const YEARS = /(?<![\w.,$#/-])(\d{1,2})(?:\s?(?:-|to)\s?(\d{1,2}))?\s?(\+)?\s?(or more\s)?(?:years?|yrs?)(?![A-Za-z])\.?(\+)?/gi;
// What follows when the number is an age, a date, or the length of something.
const NOT_EXPERIENCE =
  /^[\s-]?(?:old|of age|ago|degree|college|university|program|contract|term|extension|option|plan|warranty|vesting|commitment|roadmap|strategy|vision|anniversary|history|tradition|in business)\b/i;
const EXPERIENCE_AFTER = /^(?:'|s')?\s?(?:of\s)?(?:[\w/#.&+-]+\s){0,5}?(?:experience|exp\b)/i;
const EXPERIENCE_BEFORE = /(?:experience|exp)\s?(?:of|[:(,-])?\s?(?:(?:at least|a minimum of|minimum of|minimum|min\.?|over|more than)\s)?$/i;
const AT_LEAST = /(?:at least|a minimum of|minimum of|minimum|min\.?|no less than)\s$/i;
const BULLET = /^[\s\u2022\u00b7\u25cf\u25e6\u25aa\u2023*>-]*(?:\d{1,2}[.)]\s)?$/;
// Words that make a sentence a requirement, and the looser set that only make
// it a sentence about the applicant ("you will join a team with 25 years...").
const REQUIRES =
  /\b(?:requires?|required|requirements?|must|should|minimum|at least|qualifications?|you have|you've|you bring|candidates?|applicants?|looking for|seeking|seeks?|bachelor'?s?|master'?s?|degree|preferred|ideally|ideal)\b/i;
const ABOUT_YOU = /\b(?:you|your|you'll|needs?)\b/i;
const SENTENCE_END = /[.!?;](?:\s|$)|\n/;
const CLAUSE_END = /[,.;!?\n]/;
const NEAR = 240;
// How close to the number such a word has to be for the number to be its
// subject: "you have 10+ years", not "you have the chance to join a company
// with 20 years of experience".
const CLOSE = 28;

// How many years of experience the posting asks for, or 0 when it does not say
// or cannot be read with confidence.
//
// A posting is full of other numbers of years: how long the employer has been
// in business, how old an applicant must be, how long a contract runs. A
// number counts only where it reads as a bar for the applicant: marked as a
// minimum, tied to the word "experience", or in a sentence that is asking. One
// that would put me short of the bar has to be plainer still: at the head of
// a line or right beside a word such as "requires", and either a minimum or
// tied to "experience". A large number that might be the bar and might be the
// employer talking about itself is never reported; and with one of those in
// the posting, a lower bar is not reported either, since it may not be the
// whole of what is asked.
function yearsAsked(source) {
  let asked = 0;
  let unsure = false;
  YEARS.lastIndex = 0;
  for (let hit = YEARS.exec(source); hit; hit = YEARS.exec(source)) {
    const end = hit.index + hit[0].length;
    const before = source.slice(Math.max(0, hit.index - NEAR), hit.index);
    const after = source.slice(end, end + NEAR);
    // A range asks for its lower end.
    const years = hit[2] ? Math.min(Number(hit[1]), Number(hit[2])) : Number(hit[1]);
    if (years < 1 || years > 30 || NOT_EXPERIENCE.test(after)) continue;

    const minimum = Boolean(hit[3] || hit[4] || hit[5]) || AT_LEAST.test(before);
    const experience = EXPERIENCE_AFTER.test(after) || EXPERIENCE_BEFORE.test(before);
    // The sentence up to the number, and what is left of its clause after it.
    const lead = before.split(SENTENCE_END).pop();
    const rest = after.split(CLAUSE_END)[0];
    const plainly = BULLET.test(before.split('\n').pop()) || REQUIRES.test(lead.slice(-CLOSE)) || REQUIRES.test(rest.slice(0, CLOSE + 12));

    if (years <= MY_YEARS) {
      if (minimum || experience || plainly || REQUIRES.test(lead) || ABOUT_YOU.test(lead)) asked = Math.max(asked, years);
    } else if (plainly && (minimum || experience)) {
      asked = Math.max(asked, years);
    } else if (plainly || minimum || experience) {
      unsure = true;
    }
  }
  return unsure && asked <= MY_YEARS ? 0 : asked;
}

// The posting as typed, with the marks a word processor or a web page puts in
// turned into the plain ones the aliases are written with.
const tidy = (text) =>
  String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2018\u2019\u02bc\u2032]/g, "'")
    .replace(/[\u201c\u201d\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[ \t\u00a0\u2000-\u200a\u202f\u3000]+/g, ' ')
    .trim();

const ORDER = { [DIRECT]: 0, [ADJACENT]: 1, [GAP]: 2 };

// Returns null when there is too little text to say anything: fewer than a
// dozen words, unless it is a long passage in a script that does not put
// spaces between words.
export function matchJob(text, versionIds) {
  const source = tidy(text);
  const words = source.split(/\s+/).filter(Boolean).length;
  if (words < 12 && source.replace(/\s+/g, '').length < 80) return null;

  const scores = Object.fromEntries(versionIds.map((id) => [id, 0]));
  const read = mentions(source);
  const found = [];
  for (const entry of TERMS) {
    if (!read.has(entry)) continue;
    found.push({ label: entry.label, level: entry.level, evidence: entry.evidence, hits: [...read.get(entry)] });
    for (const [id, weight] of Object.entries(entry.fit)) {
      if (id in scores) scores[id] += weight;
    }
  }
  found.sort((a, b) => ORDER[a.level] - ORDER[b.level]);

  let best = null;
  for (const id of versionIds) {
    if (scores[id] >= 3 && (best === null || scores[id] > scores[best])) best = id;
  }

  // My years are years of this kind of work. They are set beside the posting's
  // only when it is a posting for this kind of work: a version was picked, or
  // at least three of its requirements were recognized.
  const asked = best !== null || found.length >= 3 ? yearsAsked(source) : 0;
  const count = (level) => found.filter((item) => item.level === level).length;
  return {
    words,
    found,
    counts: { direct: count(DIRECT), adjacent: count(ADJACENT), gap: count(GAP) },
    scores,
    best,
    years: asked ? { asked, mine: MY_YEARS, met: asked <= MY_YEARS } : null,
  };
}
