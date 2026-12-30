import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  ENDPOINT,
  METHOD,
  READ_STATIONS,
  SAMPLES,
  STATIONS,
  STEPS,
  TERMS,
  VISITOR,
  check,
  digest,
  glance,
  journey,
  refusal,
  reply,
  termsOf,
  toRequest,
  withoutName,
} from '../lesson.js';
import * as lesson from '../lesson.js';
import { ERRORS, NAV, NAV_GROUPS } from '../reference.js';

// The walkthrough rehearses the route of a message. These tests pin down the
// three things it must get right: what a message becomes, what is turned back
// and why, and that nothing in it can reach the function that sends real mail.

const sentence = (code) => ERRORS.find((entry) => entry.code === code);
const source = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('a message becomes a request: a verb, an address, and a body of what was typed', () => {
  const request = toRequest({ name: '  Ada  ', message: ' Hello from the ninth floor. ' });
  assert.equal(request.method, 'POST');
  assert.equal(request.endpoint, '/contact');
  assert.equal(request.line, 'POST /contact');
  assert.deepEqual(request.body, { name: 'Ada', message: 'Hello from the ninth floor.' });
  assert.deepEqual(JSON.parse(request.text), request.body);
  assert.equal(METHOD, 'POST');
  assert.equal(ENDPOINT, '/contact');

  // A field left blank is left out, never filled in with a default.
  assert.deepEqual(toRequest({ name: '', message: 'Hi' }).body, { message: 'Hi' });
  assert.deepEqual(toRequest({ name: '   ', message: '   ' }).body, {});
  assert.deepEqual(toRequest({}).body, {});
  assert.deepEqual(toRequest().body, {});
});

test('an email address never goes into the rehearsal, even one handed in by mistake', () => {
  const request = toRequest({ name: 'Ada', email: 'ada@example.com', topic: 'Hiring', message: 'Hi', trap: 'x' });
  assert.deepEqual(Object.keys(request.body).sort(), ['message', 'name']);
  assert.ok(!request.text.includes('@'));
  // And nothing the walkthrough shows by itself holds one.
  for (const sample of SAMPLES) assert.ok(!sample.message.includes('@'), sample.id);
  assert.ok(!VISITOR.includes('@'));
});

test('every sample is a complete request once it has a name', () => {
  assert.ok(SAMPLES.length >= 3);
  assert.equal(new Set(SAMPLES.map((sample) => sample.id)).size, SAMPLES.length);
  for (const sample of SAMPLES) {
    assert.ok(sample.label && sample.message, sample.id);
    const run = journey(toRequest({ name: VISITOR, message: sample.message }).body);
    assert.equal(run.passed, true, sample.id);
  }
});

test('a request with its name missing is turned back with 400, in the real form\u2019s own words', () => {
  const verdict = check({ message: 'Hi' });
  const rule = sentence('name_required');
  assert.equal(verdict.ok, false);
  assert.equal(verdict.status, 400);
  assert.equal(verdict.title, 'Bad Request');
  assert.equal(verdict.code, 'name_required');
  assert.equal(verdict.field, 'name');
  assert.equal(verdict.message, rule.message);
  assert.deepEqual(
    verdict.fields.map((entry) => [entry.field, entry.ok]),
    [
      ['name', false],
      ['message', true],
    ],
  );

  const answer = refusal(verdict);
  assert.equal(answer.ok, false);
  assert.equal(answer.status, 400);
  assert.deepEqual(JSON.parse(answer.text), { error: 'name_required', message: rule.message, field: 'name' });
});

test('so is one with no message, and the name is looked at first', () => {
  const empty = check({ name: 'Ada' });
  assert.equal(empty.status, 400);
  assert.equal(empty.code, 'message_required');
  assert.equal(empty.message, sentence('message_required').message);
  assert.equal(empty.field, 'message');

  // Both missing: the first one missing decides, as on the real form.
  for (const nothing of [{}, undefined, null, { name: '   ', message: '' }, { name: 7, message: ['x'] }]) {
    const verdict = check(nothing);
    assert.equal(verdict.ok, false);
    assert.equal(verdict.code, 'name_required');
    assert.deepEqual(
      verdict.fields.map((entry) => entry.ok),
      [false, false],
    );
  }
});

test('a complete request passes, and the walkthrough can take its name off again', () => {
  const body = toRequest({ name: 'Ada', message: 'Hi' }).body;
  const verdict = check(body);
  assert.equal(verdict.ok, true);
  assert.deepEqual(
    verdict.fields.map((entry) => entry.ok),
    [true, true],
  );
  assert.equal(verdict.status, undefined);

  const bare = withoutName(body);
  assert.deepEqual(bare, { message: 'Hi' });
  assert.deepEqual(body, { name: 'Ada', message: 'Hi' }, 'the request itself is left as it was');
  assert.equal(check(bare).code, 'name_required');
});

test('a request that passes goes the whole way round and comes back 201, marked as a rehearsal', () => {
  const body = toRequest({ name: 'Ada', message: 'Hello there' }).body;
  const run = journey(body);
  assert.equal(run.passed, true);
  assert.deepEqual(run.hops, ['you', 'check', 'relay', 'inbox']);
  assert.equal(run.reached, 'inbox');
  assert.equal(run.response.ok, true);
  assert.equal(run.response.status, 201);
  assert.equal(run.response.title, 'Created');
  assert.deepEqual(JSON.parse(run.response.text), { accepted: true, from: 'Ada', characters: 11, rehearsal: true });
  assert.deepEqual(run.response, reply(body));
  // The same request always gives the same run: it depends on nothing else.
  assert.deepEqual(journey(body), run);
});

test('one that fails the check is turned back there: there is no way past the check to the relay', () => {
  for (const body of [{}, { message: 'Hi' }, { name: 'Ada' }, { name: ' ', message: ' ' }]) {
    const run = journey(body);
    assert.equal(run.passed, false);
    assert.deepEqual(run.hops, ['you', 'check']);
    assert.equal(run.reached, 'check');
    assert.ok(!run.hops.includes('relay') && !run.hops.includes('inbox'));
    assert.equal(run.response.ok, false);
    assert.equal(run.response.status, 400);
    assert.equal(JSON.parse(run.response.text).rehearsal, undefined);
  }
});

test('the route is the one the figure draws, with the check put in', () => {
  assert.deepEqual(
    STATIONS.map((station) => station.id),
    ['you', 'check', 'relay', 'inbox'],
  );
  // The three places carry the names the globe's labels give them.
  const names = Object.fromEntries(STATIONS.map((station) => [station.id, station.label]));
  assert.equal(names.you, 'You');
  assert.equal(names.relay, 'Mail relay');
  assert.equal(names.inbox, 'My inbox');
  const page = source('Contact.jsx');
  for (const label of [names.you, names.relay, names.inbox]) assert.ok(page.includes(`label: '${label}'`), label);
  // Every stop a run can name is on the route.
  const ids = new Set(STATIONS.map((station) => station.id));
  for (const hop of journey({ name: 'Ada', message: 'Hi' }).hops) assert.ok(ids.has(hop), hop);
  assert.deepEqual(
    READ_STATIONS.map((station) => station.id),
    ['you', 'site'],
  );
});

test('three to five steps, each with a sentence or two to read before acting', () => {
  assert.ok(STEPS.length >= 3 && STEPS.length <= 5);
  assert.equal(new Set(STEPS.map((step) => step.id)).size, STEPS.length);
  for (const step of STEPS) {
    assert.ok(step.tab && step.title && step.says, step.id);
    const sentences = step.says.split(/(?<=[.?!])\s+/).filter(Boolean);
    assert.ok(sentences.length <= 2, `${step.id} asks for ${sentences.length} sentences of reading`);
  }
});

test('each of the six words is explained once, in one line, at the step where it turns up', () => {
  // Five are lines of their own, beside the piece of the picture they name.
  assert.deepEqual(
    TERMS.map((entry) => entry.term),
    ['request', 'method', 'endpoint', 'JSON', 'status code'],
  );
  const steps = new Set(STEPS.map((step) => step.id));
  for (const entry of TERMS) {
    assert.ok(steps.has(entry.step), entry.term);
    assert.ok(entry.says.length > 20 && entry.says.length < 140, entry.term);
    assert.ok(entry.says.endsWith('.'), entry.term);
  }
  assert.deepEqual(
    termsOf('write').map((entry) => entry.term),
    ['request', 'method', 'endpoint', 'JSON'],
  );
  assert.deepEqual(
    termsOf('check').map((entry) => entry.term),
    ['status code'],
  );
  assert.deepEqual(termsOf('relay'), []);

  // The sixth, server, opens its own step, and says what a backend is: it
  // waits, it checks, it does one job, it answers. Then what this floor has.
  const relay = STEPS.find((step) => step.id === 'relay').says;
  assert.ok(relay.startsWith('A server is '), relay);
  for (const part of ['another computer', 'waits for requests', 'checks them', 'does one job', 'answers', 'backend', 'none of its own', 'mail relay', 'one inbox']) {
    assert.ok(relay.includes(part), part);
  }
  // No step uses the word before the one that says what it means.
  const before = STEPS.slice(0, STEPS.findIndex((step) => step.id === 'relay'));
  for (const step of before) assert.ok(!/\bserver\b/i.test(`${step.title} ${step.says}`), step.id);
  for (const entry of TERMS) assert.ok(!/\bserver\b/i.test(entry.says), entry.term);
});

test('a few fields are read out of a real reply, and none is made up', () => {
  const data = {
    schema: 1,
    build: { at: '2026-12-28T23:51:30Z', commit: 'abc1234' },
    floors: [{ key: 'B' }, { key: 'L' }, { key: '2' }],
    tests: { files: 3, tests: 40, pass: 39, fail: 1 },
  };
  assert.deepEqual(
    glance(data).map((row) => [row.name, row.value]),
    [
      ['build.at', '2026-12-28T23:51:30Z'],
      ['floors', '3 entries'],
      ['tests', '39 of 40 passed'],
    ],
  );
  for (const row of glance(data)) assert.ok(row.says.endsWith('.'), row.name);
  assert.equal(glance({ floors: [{}] })[0].value, '1 entry');

  // A field the reply does not hold is left out, whatever else is there.
  assert.deepEqual(glance({}), []);
  assert.deepEqual(glance(null), []);
  assert.deepEqual(glance('metrics'), []);
  assert.deepEqual(glance({ build: {}, floors: 'eleven', tests: null }), []);
  assert.deepEqual(glance({ build: { at: '' }, tests: { pass: '39', tests: 40 } }), []);
});

test('what came back from the real request is told as it is: found, absent, broken or failed', () => {
  const text = JSON.stringify({ build: { at: '2026-12-28T23:51:30Z' }, floors: [1, 2] });
  const found = digest({ found: true, stray: false, status: 200, reason: 'OK', text, bytes: text.length, ms: 12 });
  assert.equal(found.state, 'found');
  assert.equal(found.label, '200 OK');
  assert.equal(found.ms, 12);
  assert.equal(found.bytes, text.length);
  assert.deepEqual(
    found.rows.map((row) => row.name),
    ['build.at', 'floors'],
  );

  // A development server answers a path it does not know with the app's own
  // page and calls that a 200: the floor's metrics client marks it `stray`.
  const stray = digest({ found: false, stray: true, status: 200, reason: 'OK', text: '<!doctype html>', bytes: 15, ms: 4 });
  assert.equal(stray.state, 'absent');
  assert.equal(stray.stray, true);
  assert.equal(stray.label, 'Not published');
  assert.deepEqual(stray.rows, []);

  const missing = digest({ found: false, stray: false, status: 404, reason: 'Not Found', text: '', bytes: 0, ms: 9 });
  assert.equal(missing.state, 'absent');
  assert.equal(missing.stray, false);
  assert.equal(missing.label, '404 Not Found');

  const broken = digest({ found: true, stray: false, status: 200, reason: '', text: '{ not json', bytes: 10, ms: 3 });
  assert.equal(broken.state, 'broken');
  assert.equal(broken.label, '200');

  assert.equal(digest(null).state, 'failed');
  assert.equal(digest(undefined).state, 'failed');
});

test('nothing in the walkthrough can reach the function that sends real mail', async () => {
  // 1. Its logic is handed no way to send, and takes none: every export is
  //    data, or a function of plain data that answers at once.
  for (const [name, value] of Object.entries(lesson)) {
    if (typeof value !== 'function') continue;
    const result = value({ name: 'Ada', message: 'Hi', found: true, status: 200, text: '{}' });
    assert.ok(!(result instanceof Promise), `${name} does not wait on anything`);
  }

  // 2. Run every step for every sample with the network watched: nothing is asked for.
  const real = globalThis.fetch;
  const asked = [];
  globalThis.fetch = (...args) => {
    asked.push(args);
    return Promise.reject(new Error('the walkthrough asked for something'));
  };
  try {
    for (const sample of SAMPLES) {
      const request = toRequest({ name: VISITOR, message: sample.message });
      check(request.body);
      journey(request.body);
      journey(withoutName(request.body));
      refusal(check(withoutName(request.body)));
      reply(request.body);
    }
    digest({ found: true, status: 200, reason: 'OK', text: '{}', bytes: 2, ms: 1 });
    await new Promise((resolve) => setTimeout(resolve, 5));
  } finally {
    globalThis.fetch = real;
  }
  assert.deepEqual(asked, []);

  // 3. Neither the logic nor the page that draws it imports the mail helper,
  //    the mail library or the outbox that follows a real send.
  const files = readdirSync(new URL('../', import.meta.url)).filter((name) => /^[Ll]esson.*\.(js|jsx)$/.test(name));
  assert.ok(files.includes('lesson.js') && files.includes('Lesson.jsx'), files.join(', '));
  for (const name of files) {
    const text = source(name);
    const imports = [...text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((match) => match[1]);
    for (const path of imports) {
      assert.ok(!/email|outbox/i.test(path), `${name} imports ${path}`);
    }
    for (const word of ['sendMail', 'emailjs', 'keepDraft', 'requestSubmit', 'XMLHttpRequest', 'sendBeacon', 'WebSocket']) {
      assert.ok(!text.includes(word), `${name} mentions ${word}`);
    }
  }

  // 4. The logic asks nobody for anything; the page asks for one thing, and
  //    only through the floor's read-only metrics client.
  assert.ok(!/\bfetch\s*\(/.test(source('lesson.js')));
  assert.ok(!/import\s*\(/.test(source('lesson.js')));
  const page = source('Lesson.jsx');
  assert.ok(!/\bfetch\s*\(/.test(page), 'the page makes no request of its own');
  assert.ok(/import \{[^}]*\bask\b[^}]*\} from '\.\/metrics\.js'/.test(page), 'the page uses the metrics client');
  assert.ok(!/<form\b/.test(page), 'the walkthrough has no form to submit');
});

test('the metrics client the walkthrough borrows only reads, from this site', () => {
  const client = source('metrics.js');
  // One line of that file is a sample for visitors to copy, kept as text. It
  // is not a request the page makes.
  const lines = client.split('\n').filter((line) => /\bfetch\s*\(/.test(line));
  const calls = lines.filter((line) => !/^\s*[`'"]/.test(line));
  assert.equal(calls.length, 1, calls.join(' | '));
  assert.ok(calls[0].includes('fetch(localPath('), 'it asks for a path on this site');
  assert.ok(!/method\s*:/.test(client), 'with the method a read has by default');
  assert.ok(!/\bbody\s*:/.test(client), 'and nothing to hand over');
});

test('the walkthrough has its place in the reference: after the introduction, before the endpoints', () => {
  const ids = NAV.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length, 'every section has its own id');
  assert.equal(ids.indexOf('lesson'), ids.indexOf('intro') + 1);
  assert.ok(ids.indexOf('lesson') < ids.indexOf('post-contact'), 'it comes before the real form');
  const start = NAV_GROUPS.find((group) => group.items.some((entry) => entry.id === 'lesson'));
  assert.equal(start.title, 'Start');
  assert.equal(start.items.find((entry) => entry.id === 'lesson').label, 'How an API works');
  // The page puts the section where the list says it is, and leads to it from the introduction.
  const page = source('Contact.jsx');
  assert.ok(page.includes("<Lesson sectionRef={register('lesson')}"));
  assert.ok(page.indexOf('<Lesson ') < page.indexOf("ref={register('auth')}"));
  assert.ok(page.includes('sections.current.lesson'));
  assert.ok(source('Lesson.jsx').includes('data-section="lesson"'));
});
