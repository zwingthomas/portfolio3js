import test from 'node:test';
import assert from 'node:assert/strict';
import { CELLS, SECTIONS, TOOLS, shows } from '../notebook.js';
import { MARKS, PLATE_LABEL, TURNS, spell } from '../coil.js';
import { FIRST_YEAR, LAST_YEAR, PROJECTS, THREADS, byId } from '../projects.js';

// What the notebook says about its own data, and where its contents row and
// its addresses lead.

test('the plate, put in words, counts the rings and the numbers that are on it', () => {
  // One ring for each day a repository was created; a project's number at its ring.
  const days = new Set(PROJECTS.map((project) => project.start));
  assert.equal(MARKS.length, days.size);
  assert.equal(MARKS.reduce((sum, mark) => sum + mark.projects.length, 0), PROJECTS.length);

  const shared = MARKS.filter((mark) => mark.projects.length > 1);
  if (shared.length === 0) {
    assert.match(PLATE_LABEL, new RegExp(`${spell(PROJECTS.length)} numbered rings mark the day each project’s repository was created\\.`, 'i'));
  } else {
    // Fewer rings than projects: the sentence must not count a ring for each project.
    assert.ok(MARKS.length < PROJECTS.length);
    assert.match(PLATE_LABEL, new RegExp(`${spell(MARKS.length)} rings carry the numbers of the ${spell(PROJECTS.length)} projects`, 'i'));
    assert.doesNotMatch(PLATE_LABEL, new RegExp(`${spell(PROJECTS.length)} numbered rings`, 'i'));
    for (const mark of shared) {
      const numbers = mark.projects.map((project) => project.number);
      assert.match(PLATE_LABEL, new RegExp(`numbers ${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}\\b[^.]*share a ring`, 'i'));
    }
  }
  assert.match(PLATE_LABEL, new RegExp(`A coil of ${spell(TURNS)} turns, one for each year from ${FIRST_YEAR} to ${LAST_YEAR}`));
  assert.equal(TURNS, LAST_YEAR - FIRST_YEAR + 1);
  assert.doesNotMatch(PLATE_LABEL, /undefined|NaN/);
  assert.equal(spell(13), 'thirteen');
  assert.equal(spell(21), '21');
});

test('every entry of the contents row leads to a place of its own', () => {
  const ids = SECTIONS.map((section) => section.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const section of SECTIONS) {
    // An entry goes to the plate, to a code cell, or to a prose cell of its own.
    if (section.through) {
      // A prose cell: it must not borrow a code cell's place, and the cell it
      // runs on through must be a real one that no other entry claims.
      assert.ok(!CELLS.includes(section.id), `${section.id} is a code cell`);
      assert.ok(CELLS.includes(section.through), `${section.through} is not a code cell`);
      assert.ok(!ids.includes(section.through), `${section.through} has an entry of its own`);
    } else {
      assert.ok(section.id === 'plate' || CELLS.includes(section.id), `${section.id} leads nowhere`);
    }
  }
  // "What carried over" is the heading of the prose before the last cell: the
  // entry goes to that prose, and stays marked through the cell after it.
  const carried = SECTIONS.find((section) => section.label === 'What carried over');
  assert.ok(carried, 'no entry called "What carried over"');
  assert.notEqual(carried.id, 'next');
  assert.equal(carried.through, CELLS[CELLS.length - 1]);
});

test('the tool filter says which rows it hides, so an address can ask for one back', () => {
  for (const project of PROJECTS) assert.equal(shows('all', project), true, project.id);
  for (const tool of TOOLS.filter((option) => option.key !== 'all')) {
    const thread = THREADS.find((entry) => entry.key === tool.key);
    assert.ok(thread, `${tool.key} is not a tool two projects share`);
    const kept = PROJECTS.filter((project) => shows(tool.key, project)).map((project) => project.id);
    assert.deepEqual(kept, thread.members.map((project) => project.id), tool.key);
  }
  // The case that opened nothing: the table filtered to one tool, and the
  // address naming a project that does not use it.
  const tool = TOOLS.find((option) => option.key !== 'all').key;
  const hidden = PROJECTS.find((project) => !project.stack.includes(tool));
  const kept = PROJECTS.find((project) => project.stack.includes(tool));
  assert.ok(hidden && kept, `every project uses ${tool}, so this no longer tests the filter`);
  assert.equal(shows(tool, byId(hidden.id)), false);
  assert.equal(shows(tool, byId(kept.id)), true);
  assert.equal(shows('all', byId(hidden.id)), true);
});
