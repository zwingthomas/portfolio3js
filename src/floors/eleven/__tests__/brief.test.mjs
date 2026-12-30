import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COMPANY, PARTS, SECTIONS, STANDFIRST } from '../brief.js';
import { RULES, seconds } from '../dispatch.js';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('the standfirst is the company’s line, cut between its two sentences and nowhere else', () => {
  assert.equal(STANDFIRST.length, 2);
  assert.equal(STANDFIRST.join(' '), COMPANY.line);
  assert.equal(STANDFIRST[1], COMPANY.instruction);
  assert.match(STANDFIRST[0], /\.$/);
  assert.doesNotMatch(STANDFIRST[0], /Inspect/);
});

test('the front matter says what a package is in the names Table 1 uses', () => {
  // The hero lists the four parts by reading PARTS, so the two cannot drift.
  const page = read('Eleven.jsx');
  assert.ok(page.includes('PARTS.map((part) => part.name)'), 'the hero no longer reads the parts from brief.js');
  assert.equal(PARTS.length, 4);
  // And who the company is, from the same two facts the first note gives.
  assert.ok(page.includes('{COMPANY.legal}, {COMPANY.registration}'));
});

test('the way down to the exhibit says what the exhibit’s own rules say', () => {
  // The line under "Play Elevator Dispatch" is worked out from the game's rules.
  assert.equal(seconds(RULES.ticks), 75);
  const page = read('Eleven.jsx');
  assert.ok(page.includes('seconds(RULES.ticks)'), 'the length of an episode is typed in, not read from the rules');
  const exhibit = SECTIONS.find((section) => section.id === 'dispatch');
  assert.equal(exhibit.no, 'A');
  assert.equal(exhibit.title, 'Elevator Dispatch');
});

test('both toys close by sending the reader on to the sections with the real material', () => {
  const ids = SECTIONS.map((section) => section.id);
  for (const id of ['make', 'grader']) assert.ok(ids.includes(id), `${id} is not a section`);
  // The plate points at the grader's section; the game at the package and the grader.
  assert.match(read('Relief.jsx'), /onDeeper/);
  assert.match(read('Dispatch.jsx'), /onSection\('make'\)/);
  assert.match(read('Dispatch.jsx'), /onSection\('grader'\)/);
});

test('the brief gives its author no title at the company, and no address but the company’s own', () => {
  const page = read('Eleven.jsx');
  assert.ok(page.includes('Thomas Zwinger, who is building it'));
  assert.doesNotMatch(page, /\b(founder|co-founder|CEO|CTO|chief|president|owner)\b/i);
  const addresses = [...`${page}${read('brief.js')}${read('Dispatch.jsx')}${read('Relief.jsx')}`.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)].map((match) => match[0]);
  assert.deepEqual([...new Set(addresses)], [COMPANY.pilot]);
});
