import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { POST_FILE, comparePosts, formatDate, isDate, linkedSlug, readPost } from '../journal/read.js';
import { STEERING } from '../journal/steering.js';

const post = (file, lines) => readPost(file, lines.join('\n'));

test('a post: slug from the file name, the rest from its front matter', () => {
  const read = post('./journal/2026-12-28-what-a-loop-is.md', [
    '---',
    'title: What a loop is',
    'date: 2026-12-28',
    'summary: One sentence for the list and the feed.',
    'tags: [harnesses, philosophy]',
    'steers: [fisher-why-k]',
    '---',
    '',
    'Four words of body.',
  ]);
  assert.equal(read.file, '2026-12-28-what-a-loop-is.md');
  assert.equal(read.slug, 'what-a-loop-is');
  assert.equal(read.date, '2026-12-28');
  assert.equal(read.year, 2026);
  assert.equal(read.title, 'What a loop is');
  assert.equal(read.summary, 'One sentence for the list and the feed.');
  assert.deepEqual(read.tags, ['harnesses', 'philosophy']);
  assert.deepEqual(read.steers, ['fisher-why-k']);
  assert.equal(read.body, 'Four words of body.');
  assert.equal(read.words, 4);
  assert.equal(read.minutes, 1);
});

test('a post with nothing but a name still reads', () => {
  const read = readPost('2027-01-03-a-bare-note.md', 'Only text.');
  assert.equal(read.title, 'A bare note');
  assert.equal(read.date, '2027-01-03');
  assert.equal(read.summary, '');
  assert.deepEqual(read.tags, []);
  assert.deepEqual(read.steers, []);
});

test('the date in the front matter wins, and an impossible date is no date', () => {
  assert.equal(post('2026-12-28-a.md', ['---', 'date: 2026-12-30', '---', 'x']).date, '2026-12-30');
  assert.equal(post('2026-12-28-a.md', ['---', 'date: soon', '---', 'x']).date, '2026-12-28');
  assert.equal(readPost('0000-00-00-sample.md', 'x').date, '');
  assert.equal(isDate('2026-02-30'), false);
  assert.equal(isDate('2028-02-29'), true);
});

test('tags may be a comma list, and repeats are dropped', () => {
  const read = post('2026-12-28-a.md', ['---', 'tags: one, Two, one', 'steers: a', '---', 'x']);
  assert.deepEqual(read.tags, ['one', 'Two']);
  assert.deepEqual(read.steers, ['a']);
});

test('titles and summaries are typeset', () => {
  const read = post('2026-12-28-a.md', ['---', 'title: The gate\'s "difference"', 'summary: Wait -- what...', '---', 'x']);
  assert.equal(read.title, 'The gate\u2019s \u201cdifference\u201d');
  assert.equal(read.summary, 'Wait \u2013 what\u2026');
});

test('a title or a summary that only looks quoted, or looks like a list, is kept as typed', () => {
  const quoted = post('2026-12-28-a.md', ['---', 'title: "Repetition" and "difference"', 'summary: "Done" is a decision, not a "state"', '---', 'x']);
  assert.equal(quoted.title, '\u201cRepetition\u201d and \u201cdifference\u201d');
  assert.equal(quoted.summary, '\u201cDone\u201d is a decision, not a \u201cstate\u201d');
  const bracketed = post('2026-12-28-a.md', ['---', 'title: [WIP] The gate [draft]', 'summary: [Part 2] of the series', '---', 'x']);
  assert.equal(bracketed.title, '[WIP] The gate [draft]');
  assert.equal(bracketed.summary, '[Part 2] of the series');
  // The front matter reader makes a list of the first and a boolean of the
  // second; as a title each is the words that were typed.
  assert.equal(post('2026-12-28-a.md', ['---', 'title: [WIP]', '---', 'x']).title, '[WIP]');
  assert.equal(post('2026-12-28-a.md', ['---', 'title: true', '---', 'x']).title, 'true');
  assert.equal(post('2026-12-28-some-note.md', ['---', 'title: ""', '---', 'x']).title, 'Some note');
  // Tags and steers are still lists, written either way.
  const listed = post('2026-12-28-a.md', ['---', 'tags: [one, "two, three"]', 'steers:', '  - fisher-why-k', '---', 'x']);
  assert.deepEqual([listed.tags, listed.steers], [['one', 'two, three'], ['fisher-why-k']]);
});

test('a link from one post to another names its file; the slug is read off it', () => {
  assert.equal(linkedSlug('2026-12-28-what-a-loop-is-for.md'), 'what-a-loop-is-for');
  assert.equal(linkedSlug('./2026-12-28-what-a-loop-is-for.md#the-gate'), 'what-a-loop-is-for');
  assert.equal(linkedSlug('../journal/2026-12-28-What-A-Loop-Is-For.md?x=1'), 'what-a-loop-is-for');
  for (const href of ['', null, undefined, 'notes.md', 'media/loop.webp', '2026-12-28.md', '#/roof/what-a-loop-is-for', '/portfolio3js/2026-12-28-a.md', 'https://example.com/2026-12-28-a.md']) {
    assert.equal(linkedSlug(href), null, String(href));
  }
});

test('files that are not named like a post are not posts', () => {
  assert.equal(readPost('README.md', '# Notes'), null);
  assert.equal(readPost('./journal/notes.md', 'x'), null);
  assert.equal(readPost('./journal/2026-12-28.md', 'x'), null);
  assert.ok(POST_FILE.test('2026-12-28-x.md'));
});

test('newest first, and a day with two posts keeps a steady order', () => {
  const posts = [
    readPost('2026-12-28-b.md', 'x'),
    readPost('2027-01-02-c.md', 'x'),
    readPost('2026-12-28-a.md', 'x'),
    readPost('0000-00-00-undated.md', 'x'),
  ].sort(comparePosts);
  assert.deepEqual(
    posts.map((entry) => entry.slug),
    ['c', 'b', 'a', 'undated'],
  );
});

test('dates as the pages print them', () => {
  assert.equal(formatDate('2026-12-28'), '28 December 2026');
  assert.equal(formatDate('2026-12-08', 'short'), '8 Dec');
  assert.equal(formatDate('2026-12-08', 'medium'), '8 Dec 2026');
  assert.equal(formatDate('not a date'), '');
});

// ---------- what is actually in the folder ----------

test('the shelf: every entry is complete, described in one sentence, and unique', () => {
  const ids = new Set();
  for (const entry of STEERING) {
    assert.match(entry.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(!ids.has(entry.id), `${entry.id} is listed twice`);
    ids.add(entry.id);
    for (const field of ['author', 'title', 'where', 'about']) assert.ok(entry[field], `${entry.id} has ${field}`);
    assert.ok(Number.isInteger(entry.year));
    assert.ok(entry.url === '' || /^https:\/\//.test(entry.url), `${entry.id} links to an https page or to nothing`);
    assert.equal(entry.about.split(/[.!?](?:\s|$)/).filter(Boolean).length, 1, `${entry.id} is described in one sentence`);
    assert.doesNotMatch(entry.about, /\b(?:I|my|me|we|our)\b/, `${entry.id} is described without a first person`);
    assert.doesNotMatch(entry.about, /["\u201c\u201d]/, `${entry.id} quotes nothing`);
  }
});

test('every post in the folder reads, has a date, and steers only by what is on the shelf', () => {
  const folder = new URL('../journal/', import.meta.url);
  const ids = new Set(STEERING.map((entry) => entry.id));
  const slugs = new Set();
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.md'))) {
    const read = readPost(file, readFileSync(new URL(file, folder), 'utf8'));
    assert.ok(read, `${file} is named YYYY-MM-DD-slug.md`);
    assert.ok(read.date, `${file} has a real date`);
    assert.ok(read.title, `${file} has a title`);
    assert.ok(!slugs.has(read.slug), `${file} shares its slug with another post`);
    slugs.add(read.slug);
    for (const id of read.steers) assert.ok(ids.has(id), `${file} steers by ${id}, which is not on the shelf`);
  }
});
