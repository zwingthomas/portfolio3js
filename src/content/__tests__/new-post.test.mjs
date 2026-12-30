import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { draft, slugOf, takenBy, today } from '../../../scripts/new-post.mjs';
import { POST_FILE, readPost } from '../journal/read.js';

test('a title becomes an address the journal can read', () => {
  assert.equal(slugOf('What a loop is for'), 'what-a-loop-is-for');
  assert.equal(slugOf('Why K? (again)'), 'why-k-again');
  assert.equal(slugOf('  Déjà vu: the gate’s second pass  '), 'deja-vu-the-gates-second-pass');
  assert.equal(slugOf('???'), '');
  const name = `${today(new Date(2027, 0, 5))}-${slugOf('Why K? (again)')}.md`;
  assert.equal(name, '2027-01-05-why-k-again.md');
  assert.ok(POST_FILE.test(name), 'and the reader accepts the file name');
});

test('a started note reads back with its title and date', () => {
  for (const title of ['A plain title', 'Repetition: what differs', '"Quoted" at the start']) {
    const post = readPost(`2027-01-05-${slugOf(title)}.md`, draft(title, '2027-01-05'));
    assert.ok(post, `${title}: the reader takes it`);
    assert.equal(post.date, '2027-01-05');
    assert.equal(post.slug, slugOf(title));
    assert.ok(post.title.replace(/[“”]/g, '"').includes(title.replace(/^"|"$/g, '').split('"')[0].trim().slice(0, 6)), `${title}: the title survives (${post.title})`);
  }
});

test('an address is taken only by a post, whatever else is in the folder', () => {
  const folder = ['media', 'read.js', 'steering.js', 'README.md', '2026-12-28-what-a-loop-is-for.md', '2027-01-05-Upper-Case.md'];
  assert.equal(takenBy('media', folder), undefined, 'a note cannot be called “Media”');
  assert.equal(takenBy('readme', folder), undefined);
  assert.equal(takenBy('read', folder), undefined);
  assert.equal(takenBy('what-a-loop-is-for', folder), '2026-12-28-what-a-loop-is-for.md');
  assert.equal(takenBy('what-a-loop', folder), undefined);
  // The reader lower-cases a slug, so this file already has the address.
  assert.equal(takenBy('upper-case', folder), '2027-01-05-Upper-Case.md');
  // And against the folder as it is.
  const journal = fileURLToPath(new URL('../journal/', import.meta.url));
  assert.equal(takenBy('media', readdirSync(journal)), undefined);
});

test('the script runs when its folder is reached through a link', (t) => {
  const scripts = fileURLToPath(new URL('../../../scripts/', import.meta.url));
  const dir = mkdtempSync(path.join(tmpdir(), 'new-post-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const link = path.join(dir, 'scripts');
  try {
    symlinkSync(scripts, link, 'dir');
  } catch {
    t.skip('this system would not make a link');
    return;
  }
  // No title: it says how to give one and writes nothing. Before, started by
  // a path with a link in it, it said nothing and stopped with success.
  for (const script of [path.join(scripts, 'new-post.mjs'), path.join(link, 'new-post.mjs')]) {
    const run = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    assert.equal(run.status, 1, script);
    assert.match(run.stderr, /Give the note a title/, script);
  }
});
