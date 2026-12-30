import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOVE } from '../facts.js';
import { FRESH, LESSON, answers, landed, press } from '../lesson.js';

test('the lesson has one turn for each step of moving, in the same order', () => {
  assert.deepEqual(
    LESSON.map((turn) => turn.id),
    MOVE.map((step) => step.id),
  );
  for (const turn of LESSON) {
    assert.ok(turn.ask.length > 0 && turn.see.length > 0, turn.id);
    assert.doesNotMatch(`${turn.ask} ${turn.see}`, /undefined|null/);
  }
});

test('the address answers from the platform until the last step, and from the copy after it', () => {
  const last = MOVE.length - 1;
  for (let index = 0; index < last; index += 1) assert.equal(answers(index), 'old', MOVE[index].id);
  assert.equal(answers(last), 'new');
  // What the visitor is told to notice says the same thing as the drawing.
  for (let index = 0; index < last; index += 1) assert.match(LESSON[index].see, /your platform/i, MOVE[index].id);
  assert.match(LESSON[last].see, /lands on the copy/);
});

test('what to notice is said in the lesson’s own words, not the step’s sentence over again', () => {
  // The step's sentence stands beside the lesson on the page: said twice, it
  // would only be read twice.
  LESSON.forEach((turn, index) => {
    const step = MOVE[index];
    const own = step.quote ?? step.text;
    assert.equal(turn.see.includes(own), false, turn.id);
    assert.equal(turn.ask.includes(own), false, turn.id);
  });
  // The last one still says the two things the step is there to say.
  assert.match(LESSON[LESSON.length - 1].see, /same address/);
  assert.match(LESSON[LESSON.length - 1].see, /old platform is still standing/);
});

test('each step is tried for itself: moving on leaves the last answer behind', () => {
  assert.equal(landed(FRESH, 0), false);
  const once = press(FRESH, 0);
  assert.deepEqual(once, { at: 0, run: 1 });
  assert.equal(landed(once, 0), true);
  assert.equal(landed(once, 1), false);
  const twice = press(once, 1);
  assert.deepEqual(twice, { at: 1, run: 2 });
  assert.equal(landed(twice, 1), true);
  assert.equal(landed(twice, 0), false);
  // Going back to a step that was tried earlier asks for the try again.
  assert.equal(landed(press(twice, 3), 1), false);
});

test('the lesson adds no figure of its own', () => {
  // Every number the floor states is in facts.js. The lesson's own lines carry
  // none, and the one figure its closing line gives is read from there.
  for (const turn of LESSON) {
    assert.doesNotMatch(`${turn.ask} ${turn.see}`, /\d/, turn.id);
  }
  const moving = readFileSync(new URL('../Moving.jsx', import.meta.url), 'utf8');
  assert.ok(moving.includes('{BEHIND.years} combined years of {BEHIND.of}'));
  assert.equal(/\d+\s+combined years/i.test(moving), false);
});
