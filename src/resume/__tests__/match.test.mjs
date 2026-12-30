import test from 'node:test';
import assert from 'node:assert/strict';
import { ADJACENT, DIRECT, GAP, TERMS, matchJob } from '../match.js';
import * as record from '../../content/record.js';
import { RESUMES } from '../../content/resumes.js';

const IDS = RESUMES.map((resume) => resume.id);
// Enough ordinary words that one test sentence is long enough to be read. It
// names no skill, no number of years and no job title.
const PAD = 'This line is here so that the one after it has plenty of plain words in front of it. ';
const read = (text) => matchJob(PAD + text, IDS);
// The same, in a posting the matcher knows is about this kind of work (it
// picks the platform version), which is when it will speak about years.
const ask = (text) => read(`Python, Terraform and Kubernetes. ${text}`);
const labels = (result, level) => result.found.filter((row) => !level || row.level === level).map((row) => row.label);
const row = (result, label) => result.found.find((entry) => entry.label === label);

// ---------- how many years a posting asks for ----------

test('years: the employer’s own history is not the bar', () => {
  const result = matchJob(
    [
      'About us: For over 25 years, Acme Retail has served customers in 40 countries. We are an equal opportunity employer.',
      'Senior Site Reliability Engineer. You will own reliability for our order platform on Kubernetes.',
      'Requirements: 5+ years of experience in SRE or DevOps roles; strong Python; Terraform; on-call experience.',
      'Benefits: 401(k), 4 weeks PTO, 12 weeks parental leave.',
    ].join('\n'),
    IDS,
  );
  assert.deepEqual(result.years, { asked: 5, mine: 8, met: true });
});

test('years: ages, the age of a company, contracts and degrees are not experience', () => {
  assert.equal(ask('We are a 10 year old company. Requires 3 years of Python.').years.asked, 3);
  assert.equal(ask('Must be 18 years of age or older. 2+ yrs Python.').years.asked, 2);
  assert.equal(ask('We launched 12 years ago. You have 4+ years of experience with Terraform.').years.asked, 4);
  assert.equal(ask('This is a 12 month contract with a 3 year extension option. Requires 2 years of experience.').years.asked, 2);
  assert.equal(ask('A 4 year degree is required, and 3+ years of Python.').years.asked, 3);
  assert.equal(ask('Python on a 15 year roadmap, with nothing said about experience.').years, null);
});

test('years: a range asks for its lower end, however the dash is typed', () => {
  for (const range of ['5-7 years', '5 - 7 years', '5\u20137 years', '5\u20147 years', '5 to 7 years', '5-7+ yrs']) {
    assert.deepEqual(ask(`Requires ${range} of experience with Python.`).years, { asked: 5, mine: 8, met: true }, range);
  }
  assert.deepEqual(ask('6\u201310 years of experience in software engineering.').years, { asked: 6, mine: 8, met: true });
});

test('years: a bar above mine is reported only when the posting plainly sets it', () => {
  assert.deepEqual(matchJob(['Requirements', '- 10+ years of software engineering experience', '- Python and Terraform, and a habit of writing things down'].join('\n'), IDS).years, {
    asked: 10,
    mine: 8,
    met: false,
  });
  assert.equal(ask('You have at least 12 years of experience building platforms.').years.asked, 12);
  assert.equal(ask('We are looking for someone with 9+ years of experience in Python.').years.met, false);
  assert.deepEqual(ask('Requires 9+ years of Python.').years, { asked: 9, mine: 8, met: false });
  assert.equal(ask('A degree and 10 years of relevant experience.').years.asked, 10);
  assert.equal(ask('10 years of experience required, most of it in Python.').years.asked, 10);
  assert.equal(ask('Requires 8+ years of experience.').years.met, true);
});

test('years: where a large number may be about the employer, nothing is said', () => {
  assert.equal(ask('With 20+ years of experience, our firm helps clients modernize. You have 5+ years of Python.').years, null);
  assert.equal(ask('Acme brings 30 years of experience in logistics. You have 4+ years of Python.').years, null);
  assert.equal(ask('Acme has 12+ years of experience building payment systems. You have 4+ years of Python.').years, null);
  assert.equal(ask('You will join a team with 25 years of experience in logistics, and you have 3+ years of Python.').years, null);
  assert.equal(ask('Our founders have 15+ years of experience in fintech. Requires 5 years of Python.').years, null);
  assert.equal(ask('You have the chance to join a company with 20 years of experience. Requires 5+ years of Python.').years, null);
  assert.equal(ask('We are looking for people who want to learn from a team with 15+ years of experience. Python.').years, null);
  // A requirement, and too loosely put to quote a number from.
  assert.equal(ask('Requires 10 years in backend roles and 3+ years of Python.').years, null);
  // Plainly not experience at all: passed over, and the real bar is read.
  assert.equal(ask('Acme has 12+ years in business. You have 4+ years of Python.').years.asked, 4);
});

test('years: a plainly stated bar above mine is reported even beside the employer’s own', () => {
  const result = matchJob(
    [
      'ABOUT ACME: For more than 30 years Acme has been the trusted name in logistics software, with 20+ years of experience serving the Fortune 500.',
      'Staff Site Reliability Engineer',
      'What we are looking for:',
      '* 10+ years of experience operating large-scale distributed systems',
      '* Deep Kubernetes and Terraform knowledge',
    ].join('\n'),
    IDS,
  );
  assert.deepEqual(result.years, { asked: 10, mine: 8, met: false });
});

test('years: nothing is said about a posting for another kind of work', () => {
  const nurse = matchJob(
    'Registered Nurse, Med-Surg. Requirements: active RN license, 2+ years of acute care experience, BLS certification. You will coordinate with physicians and mentor new graduates.',
    IDS,
  );
  assert.deepEqual(labels(nurse), ['Mentoring and training']);
  assert.equal(nurse.best, null);
  assert.equal(nurse.years, null);
  // Three requirements recognized is enough, with or without a version picked.
  const backend = read('Backend Engineer. 5+ years of Python, PostgreSQL and REST APIs.');
  assert.equal(backend.best, null);
  assert.equal(backend.years.asked, 5);
});

test('years: no number, no claim', () => {
  assert.equal(ask('Requires eight years of Python.').years, null);
  assert.equal(ask('Python, Terraform and Kubernetes.').years, null);
  assert.equal(ask('A 100 years tradition of Python.').years, null);
});

test('years: a number followed by a long run of spaces is read at once', () => {
  const started = performance.now();
  const result = matchJob(`${PAD}Python, Terraform and Kubernetes 5${' '.repeat(100000)}x and 3+ years of experience`, IDS);
  assert.ok(performance.now() - started < 1000, 'the reading took more than a second');
  assert.equal(result.years.asked, 3);
});

// ---------- one phrase, one reading ----------

test('a clearance is not a mention of security', () => {
  const result = read('Candidates must hold an active security clearance (TS/SCI).');
  assert.deepEqual(labels(result), ['Security clearance']);
  assert.equal(row(result, 'Security clearance').level, GAP);
  assert.deepEqual([result.scores.platform, result.scores.sre], [0, 0]);
  assert.deepEqual(labels(read('Security reviews are part of the job, and a secret clearance is required.')), ['Security', 'Security clearance']);
});

test('Azure OpenAI is the managed platform, not Azure and OpenAI', () => {
  const result = read('Experience deploying models on Azure OpenAI is required.');
  assert.deepEqual(labels(result), ['Managed model platforms']);
  assert.deepEqual(labels(read('Azure OpenAI for the models and Azure for everything else.'), DIRECT), ['Azure']);
});

test('the longer phrase has the words', () => {
  assert.deepEqual(labels(read('You will be embedded with our customers’ teams.')), ['Customer-facing work']);
  assert.deepEqual(labels(read('We need a site reliability engineer.')), ['Site reliability']);
  assert.deepEqual(labels(read('This is a machine learning research position training models in PyTorch.')), ['Model training']);
  assert.deepEqual(labels(read('A customer-facing role with high availability targets.')), ['Distributed systems', 'Customer-facing work']);
  assert.deepEqual(labels(read('Infrastructure as code on our cloud infrastructure.')), ['Infrastructure as code', 'Platform engineering']);
  // Two aliases that share a word: the longer of the two is the one meant.
  assert.deepEqual(labels(read('We keep our cloud infrastructure as code.')), ['Infrastructure as code']);
});

test('everyday words are not requirements', () => {
  assert.deepEqual(labels(read('A strong foundation in linear algebra and linear regression is required.')), []);
  assert.deepEqual(labels(read('You will receive an annual performance evaluation. Customer adoption and sales enablement matter to us.')), []);
  assert.deepEqual(labels(read('Reliable transportation and weekend availability are required. Benefits include healthcare and social security contributions.')), []);
  assert.deepEqual(labels(read('Comfortable with asynchronous communication and end-to-end ownership of a scalable business.')), []);
  assert.deepEqual(labels(read('Our clients are travel agents, and customs clearance is part of the workflow automation we sell.')), []);
  assert.deepEqual(labels(read('Good data governance and a clear pricing strategy, with real influence over both.')), []);
});

test('a word with an everyday meaning counts where the posting is about AI', () => {
  const plain = read('Container orchestration with Kubernetes, the Datadog agent on every host, and a test harness for the API.');
  assert.deepEqual(labels(plain), ['Automated testing', 'Kubernetes and containers', 'Observability']);
  const ai = read('We build LLM products. You will design agents, their orchestration and their evaluation.');
  assert.deepEqual(labels(ai), ['Autonomous agents', 'Agent harnesses and orchestration', 'LLMs in production', 'Evaluation']);
  assert.deepEqual(labels(read('An AI product for contact center agents and insurance agents.')), []);
});

test('an alias written with a capital is read only as written', () => {
  assert.deepEqual(labels(read('We want people who spark joy and react quickly, with a swift hand at the helm and no rust.')), []);
  assert.deepEqual(labels(read('Experience with Spark, React, Swift and Helm.')).sort(), [
    'Kubernetes and containers',
    'Native mobile',
    'React and front end',
    'Streaming and warehouse platforms',
  ]);
});

test('Rust is answered as Rust', () => {
  const result = read('You must have 3+ years of Rust in production.');
  assert.deepEqual(labels(result), ['Rust']);
  assert.equal(row(result, 'Rust').level, ADJACENT);
  assert.match(row(result, 'Rust').evidence, /Traxii/);
  assert.ok(record.ROLES.find((role) => role.id === 'traxii').stack.includes('Rust'), 'the record lists Rust for Traxii');
});

// ---------- job titles ----------

test('a title the job reports to is not the job', () => {
  const founding = read('Founding engineer. You will report to the CTO and build our product in Python, React and PostgreSQL at an early-stage startup.');
  assert.ok(!labels(founding).includes('Engineering leadership title'));
  assert.notEqual(founding.best, 'leadership');
  const senior = read('Senior Engineer. You will report to the VP of Engineering, pair with our engineering manager and work closely with the Head of Platform.');
  assert.deepEqual(labels(senior), []);
  assert.equal(senior.scores.leadership, 0);
});

test('a title the posting is filling is read', () => {
  const heading = matchJob(['Chief Technology Officer (CTO)', 'You will set technical direction for a company of forty and own the roadmap, hiring and delivery across three product teams.'].join('\n'), IDS);
  assert.ok(labels(heading).includes('Engineering leadership title'));
  assert.equal(heading.best, 'leadership');
  assert.ok(labels(read('After a strong year we are now hiring a Director of Engineering for the platform group.')).includes('Engineering leadership title'));
  assert.ok(labels(read('After a strong year we are looking for an Engineering Manager who has run a platform group before.')).includes('People management'));
  assert.ok(labels(read('Role: VP of Engineering. Location: remote, with a week on site each quarter.')).includes('Engineering leadership title'));
  // Pasted as one paragraph, a posting still opens with the job.
  const paragraph = matchJob('Head of Engineering. You will manage a team of engineers with direct reports, and own the roadmap and the headcount.', IDS);
  assert.ok(labels(paragraph).includes('Engineering leadership title'));
});

test('a first line that is a sentence is not a heading', () => {
  const result = matchJob(
    ['We are a company of forty, founded by an experienced CTO and a designer, building tools for field engineers.', 'You will write Python and Terraform, and keep our Kubernetes clusters healthy.'].join('\n'),
    IDS,
  );
  assert.ok(!labels(result).includes('Engineering leadership title'));
  assert.equal(result.scores.leadership, 0);
});

// ---------- what the record says ----------

const told = JSON.stringify(record);
const matcher = (alias) => new RegExp(`(?<![A-Za-z0-9])${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`, /[A-Z]/.test(alias) ? '' : 'i');

test('nothing answered “not claimed” is in the track record', () => {
  for (const entry of TERMS.filter((term) => term.level === GAP)) {
    for (const alias of entry.aliases) {
      assert.doesNotMatch(told, matcher(alias.text), `${entry.label}: the record mentions “${alias.text}”`);
    }
  }
});

test('Java, C# and .NET are answered from the record', () => {
  const orgOf = (id) => record.ROLES.find((role) => role.id === id).org;
  const rolesWith = (word) => new Set(record.IMPACT.filter((item) => matcher(word).test(item.result)).map((item) => item.role));

  const java = read('Senior Backend Engineer. We need 6+ years of Java.');
  assert.equal(row(java, 'Java').level, ADJACENT);
  assert.ok(rolesWith('java').has('tr'));
  assert.ok(row(java, 'Java').evidence.includes(orgOf('tr')));

  const dotnet = read('Experience with C# and .NET (ASP.NET Core) is required.');
  assert.deepEqual(labels(dotnet), ['C# and .NET']);
  assert.equal(row(dotnet, 'C# and .NET').level, ADJACENT);
  assert.ok(rolesWith('c#').has('utas') && rolesWith('.net').has('utas'));
  assert.ok(row(dotnet, 'C# and .NET').evidence.includes(orgOf('utas')));
});

test('Copilot is answered from the record', () => {
  const evidence = row(read('Daily use of GitHub Copilot and Cursor.'), 'AI coding assistants').evidence;
  assert.match(evidence, /GitHub Copilot CLI and SDK/);
  assert.doesNotMatch(evidence, /Copilot[^.]*not claimed/);
  assert.ok(record.IMPACT.some((item) => item.result.includes('GitHub Copilot CLI and SDK')));
});

// ---------- how a posting is typed ----------

test('typographic apostrophes, dashes and spaces read like plain ones', () => {
  const degree = read('Bachelor\u2019s or Master\u2019s degree in Computer Science.');
  assert.deepEqual(labels(degree), ['Computer science degree', 'Graduate degree']);
  assert.deepEqual(labels(read('A customer\u2011facing role, with site\u00a0reliability work.')), ['Site reliability', 'Customer-facing work']);
  assert.deepEqual(labels(read('An M.S. or a PhD is preferred.')), ['Graduate degree']);
});

test('a posting in a script without spaces is read, not sent back for more', () => {
  const posting = 'Pythonとクラウドの経験が必要です。Kubernetesの運用経験も歓迎します。'.repeat(4);
  const result = matchJob(posting, IDS);
  assert.ok(result, 'a long posting without spaces was read as too short');
  assert.deepEqual(labels(result), ['Python', 'Kubernetes and containers']);
});

test('too little text is still too little', () => {
  for (const text of ['', '   \n\t  ', 'Python', 'one two three four five six seven eight nine ten eleven', undefined, null]) assert.equal(matchJob(text, IDS), null);
  assert.ok(matchJob('one two three four five six seven eight nine ten eleven twelve', IDS));
});

// ---------- the six versions still find their postings ----------

test('each version is picked for a posting written for it', () => {
  const postings = {
    'ai-harness':
      'AI Engineer, Agent Harnesses. Build autonomous coding agents and the harness around them: agent orchestration, evals, prompt engineering and tool calling with LLMs such as Claude and GPT.',
    'forward-deployed':
      'Forward Deployed Engineer. You will work directly with customers, scoping problems with stakeholders and deploying LLM agents into their workflows. Python, TypeScript and React.',
    'ai-enablement':
      'AI Enablement Lead. Roll out Claude Code and Copilot across engineering: developer productivity, guardrails, AI governance, MCP integrations, and workshops for the team.',
    platform:
      'Senior Platform Engineer. Own our internal developer platform on Google Cloud: Terraform, CI/CD with GitHub Actions, Kubernetes, and cloud cost.',
    sre: 'Senior Site Reliability Engineer. On-call incident response, postmortems, SLOs and error budgets, observability with Prometheus and Grafana, and Kubernetes.',
    leadership:
      'Head of Engineering. You will manage a team of engineers with direct reports, own the roadmap and headcount, and mentor the technical leads who run each group.',
  };
  assert.deepEqual(Object.keys(postings), IDS);
  for (const [id, posting] of Object.entries(postings)) assert.equal(matchJob(posting, IDS).best, id, posting);
});

test('a posting with nothing recognized picks nothing', () => {
  const result = read('We bake bread every morning and deliver it by bicycle before the shops open.');
  assert.deepEqual([result.found.length, result.best, result.years], [0, null, null]);
  assert.deepEqual(result.counts, { direct: 0, adjacent: 0, gap: 0 });
});

// ---------- the list itself ----------

test('the list: every alias is read as itself, and belongs to one term', () => {
  const owner = new Map();
  for (const entry of TERMS) {
    assert.ok(entry.evidence && [DIRECT, ADJACENT, GAP].includes(entry.level), entry.label);
    for (const id of Object.keys(entry.fit)) assert.ok(IDS.includes(id), `${entry.label} weighs a version that does not exist: ${id}`);
    for (const alias of entry.aliases) {
      const key = alias.text.toLowerCase();
      assert.ok(!owner.has(key), `“${alias.text}” is listed under ${owner.get(key)} and ${entry.label}`);
      owner.set(key, entry.label);
    }
  }
  assert.equal(new Set(TERMS.map((entry) => entry.label)).size, TERMS.length);
  // Each alias, written alone in a posting about AI that names the job in its
  // first line, must come back under its own term.
  for (const entry of TERMS) {
    for (const alias of entry.aliases) {
      const result = matchJob(`${alias.text}\n${PAD}This posting is about AI.`, IDS);
      assert.ok(labels(result).includes(entry.label), `“${alias.text}” was not read as ${entry.label}`);
    }
  }
});
