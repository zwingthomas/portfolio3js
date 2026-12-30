import test from 'node:test';
import assert from 'node:assert/strict';
import { atEnd, landing, sectionAt } from '../reading.js';
import { DOC_SECTIONS } from '../facts.js';

const ids = DOC_SECTIONS.map((section) => section.id);
const first = ids[0];
// The sections laid one under another, each `height` tall, with the page
// scrolled so that the first one's top is at `top`.
const page = (top, height = 600) => ids.map((id, index) => ({ id, top: top + index * height }));
const LINE = 104; // a little under the bar

test('the section being read is the last one whose top has reached the line', () => {
  assert.equal(sectionAt(page(300), LINE, { first }), first, 'above the first section it is the first');
  assert.equal(sectionAt(page(100), LINE, { first }), 'lifecycle');
  assert.equal(sectionAt(page(100 - 600), LINE, { first }), 'parts');
  assert.equal(sectionAt(page(105 - 600), LINE, { first }), 'lifecycle', 'one pixel short of the line');
  assert.equal(sectionAt(page(100 - 5 * 600), LINE, { first }), 'built');
});

test('at the end of the page, a last section that could not reach the line is still the one being read', () => {
  // A 1440 px window. The page ends with "built" 640 px down it: too little
  // page is left under that section for it to climb to the line.
  const tops = [
    { id: 'lifecycle', top: -3200 },
    { id: 'parts', top: -1400 },
    { id: 'roles', top: -800 },
    { id: 'kinds', top: -400 },
    { id: 'safety', top: -60 },
    { id: 'built', top: 640 },
  ];
  assert.equal(sectionAt(tops, LINE, { first }), 'safety', 'before the fix this is what stayed marked');
  assert.equal(sectionAt(tops, LINE, { first, ended: true }), 'built');
  assert.equal(sectionAt(tops, LINE, { first, ended: true, asked: 'built' }), 'built');
  // The address names a section that did reach the line: the end still belongs to the last.
  assert.equal(sectionAt(tops, LINE, { first, ended: true, asked: 'safety' }), 'built');
  assert.equal(sectionAt(tops, LINE, { first, ended: true, asked: 'nope' }), 'built');
});

test('on a window so tall that several sections cannot reach the line, the one asked for is the one marked', () => {
  const tops = [
    { id: 'lifecycle', top: -2600 },
    { id: 'parts', top: -800 },
    { id: 'roles', top: -200 },
    { id: 'kinds', top: 250 },
    { id: 'safety', top: 500 },
    { id: 'built', top: 1200 },
  ];
  assert.equal(sectionAt(tops, LINE, { first, ended: true }), 'built');
  assert.equal(sectionAt(tops, LINE, { first, ended: true, asked: 'kinds' }), 'kinds');
  assert.equal(sectionAt(tops, LINE, { first, ended: true, asked: 'safety' }), 'safety');
  // One that is being read anyway, or was read long ago, changes nothing.
  assert.equal(sectionAt(tops, LINE, { first, ended: true, asked: 'roles' }), 'built');
  assert.equal(sectionAt(tops, LINE, { first, ended: true, asked: 'lifecycle' }), 'built');
  // Away from the end the line decides, whatever was asked for.
  assert.equal(sectionAt(tops, LINE, { first, asked: 'kinds' }), 'roles');
});

test('a last section that did reach the line needs no help', () => {
  const tops = page(100 - 5 * 600);
  assert.equal(sectionAt(tops, LINE, { first, ended: true }), 'built');
  assert.equal(sectionAt(tops, LINE, { first, ended: true, asked: 'parts' }), 'built');
  assert.equal(sectionAt([], LINE, { first, ended: true }), first);
});

test('the end of a page is the end of its scrolling, not a page that cannot scroll', () => {
  assert.equal(atEnd({ scrollTop: 0, scrollHeight: 5000, clientHeight: 1440 }), false);
  assert.equal(atEnd({ scrollTop: 3560, scrollHeight: 5000, clientHeight: 1440 }), true);
  assert.equal(atEnd({ scrollTop: 3558.5, scrollHeight: 5000, clientHeight: 1440 }), true);
  assert.equal(atEnd({ scrollTop: 3557, scrollHeight: 5000, clientHeight: 1440 }), false);
  assert.equal(atEnd({ scrollTop: 0, scrollHeight: 800, clientHeight: 800 }), false);
});

test('the page goes to the section its address names once, and not again on a return from the cab', () => {
  // The effect in DocsView.jsx, as a walk: what it is told, and whether it scrolls.
  let landed = null;
  const told = (wanted, active) => {
    const next = landing(landed, wanted, active);
    landed = next.landed;
    return next.go;
  };
  assert.equal(told('safety', false), false, 'seen through the doors: not yet');
  assert.equal(told('safety', true), true, 'the visitor walks in');
  assert.equal(told('safety', true), false, 'nothing changed');
  // Out to the cab and back in, twice: the address still names the section.
  for (let visit = 0; visit < 2; visit += 1) {
    assert.equal(told('safety', false), false);
    assert.equal(told('safety', true), false, 'the page stays where the reader left it');
  }
  // Another section is asked for: that is a new address.
  assert.equal(told('built', true), true);
  assert.equal(told('built', true), false);
  // The address stops naming a section, then names the same one again.
  assert.equal(told(null, true), false);
  assert.equal(told('built', true), true);
  // Asked for from the cab: it waits for the visitor.
  assert.equal(told('parts', false), false);
  assert.equal(told('parts', false), false);
  assert.equal(told('parts', true), true);
});
