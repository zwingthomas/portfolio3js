// The walkthrough on the Contact floor: one message, followed from the form to
// the reply, for a visitor who has never heard the word API.
//
// Everything in this file is a rehearsal and a description. It works out what
// a message would become and what would be said back, as plain data for the
// page to draw. It sends nothing and it cannot: it is handed no way to send,
// it imports neither the mail helper nor the outbox, and it asks nobody for
// anything. The one real request the walkthrough makes (a read of this site's
// own metrics.json) is made by the page, with the floor's own metrics client;
// what came back is only read here.
//
// The rules a message is checked by are the real form's, in the real form's
// words (ERRORS in reference.js), less the one about an email address: the
// walkthrough does not ask for one.
import { ERRORS, buildRequest, requestJson } from './reference.js';

export const METHOD = 'POST';
export const ENDPOINT = '/contact';

// Who is writing, until the visitor says otherwise.
export const VISITOR = 'A visitor';

// Three messages worth picking. They are a visitor's words, not mine.
export const SAMPLES = [
  { id: 'hello', label: 'Say hello', message: 'Hello from the ninth floor.' },
  { id: 'role', label: 'Ask about a role', message: 'We are hiring. Do you have time to talk?' },
  { id: 'how', label: 'Ask how this works', message: 'How does this form reach you?' },
];

// The stops of the route, in the order a message meets them. The three places
// carry the names the figure at the top of the floor gives them; the check is
// the one stop that is not a place.
export const STATIONS = [
  { id: 'you', label: 'You' },
  { id: 'check', label: 'Check' },
  { id: 'relay', label: 'Mail relay' },
  { id: 'inbox', label: 'My inbox' },
];

// The other route: a read of one of this site's own files.
export const READ_STATIONS = [
  { id: 'you', label: 'You' },
  { id: 'site', label: 'This site' },
];

// The four things to do, in order.
export const STEPS = [
  {
    id: 'write',
    tab: 'Write',
    title: 'Write a message',
    says: 'Start the way a person would, with a message. Pick one, or write your own.',
  },
  {
    id: 'check',
    tab: 'Check',
    title: 'Check it',
    says: 'Nothing is passed on until it has been checked, and on this floor the page makes that first check itself. Send yours, then send it with the name missing.',
  },
  {
    id: 'relay',
    tab: 'Relay',
    title: 'Pass it on',
    says: 'A server is a program on another computer that waits for requests, checks them, does one job, and answers: the backend. This site has none of its own, so it borrows a mail relay, whose one job is to pass a message on to one inbox.',
  },
  {
    id: 'real',
    tab: 'For real',
    title: 'Now a real one',
    says: 'Reading is harmless, so this one really goes. Ask this site for the numbers its last build published.',
  },
];

// The words the walkthrough uses, each said once, in one line, at the step
// where it first turns up. `mark` is the piece of the picture the line belongs
// to; the request has none, being the whole picture. The sixth word, server,
// is said in the sentence that opens the step it belongs to (see STEPS).
export const TERMS = [
  {
    id: 'request',
    term: 'request',
    step: 'write',
    says: 'What your message becomes on the way out: one program asking another to do something.',
  },
  {
    id: 'method',
    term: 'method',
    mark: METHOD,
    step: 'write',
    says: 'The verb. POST hands something over; GET asks for something back.',
  },
  {
    id: 'endpoint',
    term: 'endpoint',
    mark: ENDPOINT,
    step: 'write',
    says: 'The address a request is sent to.',
  },
  {
    id: 'json',
    term: 'JSON',
    mark: '{ }',
    step: 'write',
    says: 'How the message is written down: names and values, in plain text.',
  },
  {
    id: 'status',
    term: 'status code',
    mark: '400',
    step: 'check',
    says: 'The answer in one number. 2xx means done, 4xx means fix the request and try again, 5xx means the far side failed.',
  },
];

export const termsOf = (step) => TERMS.filter((entry) => entry.step === step);

// ---------- a message becomes a request ----------

// What a draft becomes on the way out: a verb, an address and a body. Only
// what was typed goes into the body, and only a name and a message can: an
// email address handed in by mistake is left behind.
export function toRequest(draft) {
  const { name, message } = draft || {};
  const body = buildRequest({ name, message });
  return { method: METHOD, endpoint: ENDPOINT, line: `${METHOD} ${ENDPOINT}`, body, text: requestJson(body) };
}

// The same request with its name left off, for seeing one turned back.
export function withoutName(body) {
  const rest = { ...body };
  delete rest.name;
  return rest;
}

// ---------- the check ----------

// What the real form insists on, in the order it looks, less the address.
const REQUIRED = [
  { field: 'name', code: 'name_required' },
  { field: 'message', code: 'message_required' },
];

const ruleFor = (code) => ERRORS.find((entry) => entry.code === code);

// Looks a request over. Every field is reported, present or missing; the
// first one missing decides the answer, as it does on the real form.
export function check(body) {
  const fields = REQUIRED.map(({ field, code }) => ({
    field,
    code,
    ok: typeof (body && body[field]) === 'string' && body[field].trim() !== '',
  }));
  const missing = fields.find((entry) => !entry.ok);
  if (!missing) return { ok: true, fields };
  const rule = ruleFor(missing.code);
  return {
    ok: false,
    fields,
    status: rule.status,
    title: rule.title,
    code: rule.code,
    field: rule.field,
    message: rule.message,
  };
}

// What is said back to a request that was turned back.
export function refusal(verdict) {
  return {
    ok: false,
    status: verdict.status,
    title: verdict.title,
    field: verdict.field,
    said: verdict.message,
    text: requestJson({ error: verdict.code, message: verdict.message, field: verdict.field }),
  };
}

// And to one that went the whole way round. It says, in the reply itself,
// that this was a rehearsal.
export function reply(body) {
  return {
    ok: true,
    status: 201,
    title: 'Created',
    field: null,
    said: 'Rehearsed. Nothing was sent.',
    text: requestJson({ accepted: true, from: body.name, characters: body.message.length, rehearsal: true }),
  };
}

// ---------- the whole way round ----------

// Everything a request does once it is sent: the stops it reaches, in order,
// and what comes back. One that fails the check is turned back there and gets
// no further: there is no way past the check to the relay.
export function journey(body) {
  const verdict = check(body);
  if (!verdict.ok) {
    return { passed: false, verdict, hops: ['you', 'check'], reached: 'check', response: refusal(verdict) };
  }
  return { passed: true, verdict, hops: ['you', 'check', 'relay', 'inbox'], reached: 'inbox', response: reply(body) };
}

// ---------- the one real request ----------

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// A few things worth pointing at in metrics.json, in a visitor's words. Every
// value is read out of the reply itself, and a field the reply does not hold
// is left out: nothing here is a number of my own.
export function glance(data) {
  const rows = [];
  if (data === null || typeof data !== 'object') return rows;
  const { build, floors, tests } = data;
  if (build && typeof build.at === 'string' && build.at) {
    rows.push({ name: 'build.at', value: build.at, says: 'When this copy of the site was built, in UTC.' });
  }
  if (Array.isArray(floors)) {
    rows.push({ name: 'floors', value: count(floors.length, 'entry', 'entries'), says: 'One entry for each stop of the elevator.' });
  }
  if (tests && Number.isFinite(tests.pass) && Number.isFinite(tests.tests)) {
    rows.push({ name: 'tests', value: `${tests.pass} of ${tests.tests} passed`, says: 'The test run made for that build.' });
  }
  return rows;
}

// What became of the real request, for showing. `answer` is what the floor's
// metrics client hands back (see `ask` in metrics.js), or nothing at all when
// the request could not be made.
//
//   found    the file came back: its status, and a few rows out of it
//   absent   it is not there (a development server answers with the app's own
//            page, which `stray` marks)
//   broken   something came back under that name that is not JSON
//   failed   the request did not complete
export function digest(answer) {
  if (!answer) return { state: 'failed', label: '', rows: [] };
  const label = `${answer.status} ${answer.reason || ''}`.trim();
  if (!answer.found) return { state: 'absent', stray: Boolean(answer.stray), label: answer.stray ? 'Not published' : label, rows: [] };
  let data;
  try {
    data = JSON.parse(answer.text);
  } catch {
    return { state: 'broken', label, rows: [] };
  }
  return { state: 'found', label, ms: answer.ms, bytes: answer.bytes, rows: glance(data) };
}
