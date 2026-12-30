import test from 'node:test';
import assert from 'node:assert/strict';
import { atEnd, landing, sectionNow } from '../reading.js';
import { SECTIONS } from '../brief.js';

const order = SECTIONS.map((section) => `e11-${section.id}`);
const band = (...ids) => new Set(ids.map((id) => `e11-${id}`));

test('the section being read is the first one crossing the reading strip', () => {
  assert.equal(sectionNow(order, band('grader')), 'e11-grader');
  // The end of one section and the start of the next are both in the strip.
  assert.equal(sectionNow(order, band('goals', 'grader')), 'e11-grader');
  // Over the title, or over the note between two sections: none.
  assert.equal(sectionNow(order, band()), null);
});

test('a page scrolled to its end is at its last section', () => {
  // A tall window: the last section sits far below the strip and nothing crosses it.
  assert.equal(sectionNow(order, band(), true), 'e11-contact');
  // A taller one still: an earlier section is in the strip, and the last can never be.
  assert.equal(sectionNow(order, band('building'), true), 'e11-contact');
  // An ordinary window, where it did climb into the strip: the same answer.
  assert.equal(sectionNow(order, band('contact'), true), 'e11-contact');
  // Not at the end: the strip decides, as before.
  assert.equal(sectionNow(order, band('building'), false), 'e11-building');
  assert.equal(sectionNow([], band(), true), null);
});

test('the end of a page is the end of its scrolling, not a page that cannot scroll', () => {
  // 1440 px of window on a page 6000 px long.
  assert.equal(atEnd({ scrollTop: 0, scrollHeight: 6000, clientHeight: 1440 }), false);
  assert.equal(atEnd({ scrollTop: 4000, scrollHeight: 6000, clientHeight: 1440 }), false);
  assert.equal(atEnd({ scrollTop: 4560, scrollHeight: 6000, clientHeight: 1440 }), true);
  // Browsers report fractions of a pixel: within two is the end.
  assert.equal(atEnd({ scrollTop: 4558.4, scrollHeight: 6000, clientHeight: 1440 }), true);
  assert.equal(atEnd({ scrollTop: 4557, scrollHeight: 6000, clientHeight: 1440 }), false);
  // A page that fits in the window is all in view from the top.
  assert.equal(atEnd({ scrollTop: 0, scrollHeight: 900, clientHeight: 900 }), false);
  assert.equal(atEnd({ scrollTop: 0, scrollHeight: 901, clientHeight: 900 }), false);
});

test('the page goes to the section its address names once, and not again on a return from the cab', () => {
  // The effect in Eleven.jsx, as a walk. It lands two frames after it is
  // told to, and remembers the landing only once it has happened.
  let landed = null;
  const told = (wanted, active, { framesRun = true } = {}) => {
    const next = landing(landed, wanted, active);
    if (!next.go) {
      landed = next.landed;
      return false;
    }
    if (framesRun) landed = next.landed;
    return framesRun;
  };
  // As the lobby sends a visitor: #/elevator11/dispatch.
  assert.equal(told('dispatch', false), false, 'seen through the doors: not yet');
  assert.equal(told('dispatch', true), true, 'the visitor walks in');
  for (let visit = 0; visit < 2; visit += 1) {
    assert.equal(told('dispatch', false), false);
    assert.equal(told('dispatch', true), false, 'back from the cab: the page stays where the reader left it');
  }
  assert.equal(told('grader', true), true, 'a new address');
  assert.equal(told(null, true), false);
  assert.equal(told('grader', true), true, 'named again after naming none');
  // In and straight out again, before the page had its two frames: nothing
  // is remembered, so the next walk in still lands.
  assert.equal(told('goals', true, { framesRun: false }), false);
  assert.equal(told('goals', false), false);
  assert.equal(told('goals', true), true);
  assert.equal(told('goals', true), false);
});
