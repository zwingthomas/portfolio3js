// The message a visitor is writing, and what became of the last one they
// sent, kept in this page's memory for as long as the page is open.
//
// The floor is taken down when the lift leaves it, and a message can still be
// on its way to the mail relay at that moment. So the send is followed from
// here and not from the floor: when the answer comes back with nobody on the
// floor to be told, it waits here for the next visit. A message that went is
// taken out of the kept draft at once, so that coming back to a form that
// still held it could not send it a second time.
//
// Nothing is stored and nothing goes anywhere until Send. This module sends
// nothing itself: it is handed the function that does.
import { classifyError, requestJson, successBody } from './reference.js';

export const EMPTY = { name: '', email: '', topic: '', message: '', trap: '' };

let draft = EMPTY;
// A send still on its way: the promise of what it will come to.
let flight = null;
// What a send came to while nobody was on the floor, until someone is.
let waiting = null;
// The floor, while it is up.
const attending = new Set();

// What the visitor has typed, so that a ride to another floor and back does
// not lose a half-written message. The honeypot is never kept.
export const keptDraft = () => draft;

export function keepDraft(form) {
  draft = { ...form, trap: '' };
}

// True from Send until the answer: one message at a time.
export const inFlight = () => flight !== null;

// The floor asks to be told what a send comes to. Returns the way to stop.
export function attend(tell) {
  attending.add(tell);
  return () => {
    attending.delete(tell);
  };
}

// What came back while nobody was there to be told, without taking it.
export const waitingOutcome = () => waiting;

// The same, taken: it is told once.
export function collectOutcome() {
  const outcome = waiting;
  waiting = null;
  return outcome;
}

// The mail helper said yes. `sent` is the request as it was written down.
function accepted(sent, started, result) {
  const dryRun = Boolean(result && result.dryRun);
  return {
    ok: true,
    sent,
    dryRun,
    failure: null,
    response: {
      at: started,
      ok: true,
      status: 201,
      title: 'Created',
      field: null,
      ms: Math.round(performance.now() - started),
      dryRun,
      said: dryRun ? 'This was a rehearsal. Nothing was sent.' : 'The message is on its way to me.',
      text: requestJson(successBody(sent, result)),
    },
  };
}

// It said no: a field to go back to, or a service that did not take it.
function refused(sent, started, error) {
  const message = String((error && error.message) || 'The request was rejected.');
  const kind = classifyError(message);
  const answer = { error: kind.code, message };
  if (kind.field) answer.field = kind.field;
  return {
    ok: false,
    sent,
    dryRun: false,
    failure: { field: kind.field, message },
    response: {
      at: started,
      ok: false,
      status: kind.status,
      title: kind.title,
      field: kind.field,
      ms: Math.round(performance.now() - started),
      dryRun: false,
      said: message,
      text: requestJson(answer),
    },
  };
}

// Hands one message to `deliver` (the mail helper) and follows it until it is
// answered. `sent` is the request as the page shows it and `fields` is what
// the helper is given. Returns the promise of the outcome, or null when a
// message is already on its way: a second press, or a visitor back on the
// floor before the first answer, cannot send it twice.
//
// The outcome is { ok, sent, dryRun, failure, response }, and the promise
// never rejects: a message that did not go is an outcome too.
export function send(deliver, sent, fields) {
  if (flight) return null;
  const started = performance.now();
  const journey = Promise.resolve()
    .then(() => deliver(fields))
    .then(
      (result) => accepted(sent, started, result),
      (error) => refused(sent, started, error),
    )
    .then((outcome) => {
      flight = null;
      // It went, whoever is or is not looking: it is no longer a draft.
      if (outcome.ok) draft = { ...draft, topic: '', message: '' };
      if (attending.size > 0) attending.forEach((tell) => tell(outcome));
      else waiting = outcome;
      return outcome;
    });
  flight = journey;
  return journey;
}
