import test from 'node:test';
import assert from 'node:assert/strict';
import { attend, collectOutcome, inFlight, keepDraft, keptDraft, send, waitingOutcome } from '../outbox.js';
import { ERRORS, buildRequest } from '../reference.js';

// The outbox follows a message from Send to its answer, whether or not the
// floor is still up when the answer comes. Nothing here sends anything: each
// test hands the outbox a stand-in for the mail helper and watches what the
// outbox does with what the stand-in says.

const typed = { name: 'Ada', email: 'ada@example.com', topic: 'Hiring', message: 'A real message', trap: '' };
const fields = (form) => ({ name: form.name, email: form.email, subject: form.topic || undefined, message: form.message, trap: form.trap });
const sentence = (code) => ERRORS.find((entry) => entry.code === code).message;

// A stand-in for the mail helper that answers when the test says so.
function relay() {
  const calls = [];
  let settle;
  const deliver = (given) => {
    calls.push(given);
    return new Promise((resolve, reject) => {
      settle = { resolve, reject };
    });
  };
  return { calls, deliver, accept: (result = { ok: true, dryRun: false }) => settle.resolve(result), refuse: (message) => settle.reject(new Error(message)) };
}

test('whoever is on the floor is told what a send came to', async () => {
  keepDraft(typed);
  const told = [];
  const stop = attend((outcome) => told.push(outcome));
  const mail = relay();
  const journey = send(mail.deliver, buildRequest(typed), fields(typed));
  assert.ok(journey, 'the message was not taken');
  assert.equal(inFlight(), true);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(mail.calls, [fields(typed)]);
  mail.accept();
  const outcome = await journey;
  stop();

  assert.equal(inFlight(), false);
  assert.deepEqual(told, [outcome]);
  assert.equal(outcome.ok, true);
  assert.equal(outcome.dryRun, false);
  assert.deepEqual(outcome.sent, { name: 'Ada', email: 'ada@example.com', topic: 'Hiring', message: 'A real message' });
  assert.equal(outcome.response.status, 201);
  assert.equal(outcome.response.said, 'The message is on its way to me.');
  assert.deepEqual(JSON.parse(outcome.response.text), { accepted: true, from: 'Ada', topic: 'Hiring', characters: 14 });
  // The floor was there to be told, so nothing waits for a later visit.
  assert.equal(waitingOutcome(), null);
});

test('an answer that comes back to an empty floor waits for the next visit, and the message leaves the draft', async () => {
  // The visitor presses Send and rides to another floor before the answer.
  keepDraft(typed);
  const mail = relay();
  const journey = send(mail.deliver, buildRequest(typed), fields(typed));
  await Promise.resolve();
  await Promise.resolve();
  mail.accept();
  const outcome = await journey;

  // It went: coming back must not find it in the form, ready to go again.
  assert.deepEqual(keptDraft(), { name: 'Ada', email: 'ada@example.com', topic: '', message: '', trap: '' });
  // And the visitor is told on the next visit, once.
  assert.equal(waitingOutcome(), outcome);
  assert.equal(waitingOutcome(), outcome, 'looking must not take it');
  assert.equal(collectOutcome(), outcome);
  assert.equal(collectOutcome(), null);
  assert.equal(waitingOutcome(), null);
});

test('a message that did not go is kept as it was typed, and says why', async () => {
  keepDraft(typed);
  const mail = relay();
  const journey = send(mail.deliver, buildRequest(typed), fields(typed));
  await Promise.resolve();
  await Promise.resolve();
  mail.refuse(sentence('relay_failed'));
  const outcome = await journey;

  assert.equal(outcome.ok, false);
  assert.equal(outcome.response.status, 502);
  assert.deepEqual(outcome.failure, { field: null, message: sentence('relay_failed') });
  assert.deepEqual(JSON.parse(outcome.response.text), { error: 'relay_failed', message: sentence('relay_failed') });
  assert.deepEqual(keptDraft(), typed);
  assert.equal(collectOutcome(), outcome);

  // A field the helper turns back names the field to go back to.
  const second = relay();
  const again = send(second.deliver, buildRequest(typed), fields(typed));
  await Promise.resolve();
  await Promise.resolve();
  second.refuse(sentence('email_invalid'));
  const turned = await again;
  assert.equal(turned.response.status, 422);
  assert.equal(turned.failure.field, 'email');
  assert.equal(JSON.parse(turned.response.text).field, 'email');
  assert.equal(collectOutcome(), turned);

  // A helper that throws on the spot is an answer too, not a crash.
  const thrown = await send(() => {
    throw new Error(sentence('name_required'));
  }, buildRequest(typed), fields(typed));
  assert.equal(thrown.ok, false);
  assert.equal(thrown.failure.field, 'name');
  assert.equal(inFlight(), false);
  collectOutcome();
});

test('one message at a time: a second press, or a visitor back before the answer, cannot send it twice', async () => {
  keepDraft(typed);
  const mail = relay();
  const journey = send(mail.deliver, buildRequest(typed), fields(typed));
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(mail.calls.length, 1);

  // The floor is taken down and put up again; the form still holds the message.
  assert.equal(inFlight(), true);
  assert.equal(keptDraft().message, 'A real message');
  const other = relay();
  assert.equal(send(other.deliver, buildRequest(typed), fields(typed)), null);
  assert.equal(send(mail.deliver, buildRequest(typed), fields(typed)), null);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(other.calls.length, 0);
  assert.equal(mail.calls.length, 1);

  // Back on the floor before the answer: it is told when the answer comes.
  const told = [];
  const stop = attend((outcome) => told.push(outcome));
  mail.accept();
  const outcome = await journey;
  stop();
  assert.deepEqual(told, [outcome]);
  assert.equal(waitingOutcome(), null);
  assert.equal(inFlight(), false);

  // And once it has been answered, the next message goes as usual.
  keepDraft({ ...typed, message: 'Another' });
  const next = relay();
  const third = send(next.deliver, buildRequest({ ...typed, message: 'Another' }), fields({ ...typed, message: 'Another' }));
  assert.ok(third);
  await Promise.resolve();
  await Promise.resolve();
  next.accept();
  await third;
  assert.equal(next.calls.length, 1);
  collectOutcome();
});

test('a rehearsal is said to be one, and the honeypot is never kept', async () => {
  keepDraft({ ...typed, trap: 'filled in by a script' });
  assert.equal(keptDraft().trap, '');

  const mail = relay();
  const journey = send(mail.deliver, buildRequest(typed), fields(typed));
  await Promise.resolve();
  await Promise.resolve();
  mail.accept({ ok: true, dryRun: true });
  const outcome = await journey;
  assert.equal(outcome.ok, true);
  assert.equal(outcome.dryRun, true);
  assert.equal(outcome.response.dryRun, true);
  assert.equal(outcome.response.said, 'This was a rehearsal. Nothing was sent.');
  assert.equal(JSON.parse(outcome.response.text).dry_run, true);
  collectOutcome();
});
