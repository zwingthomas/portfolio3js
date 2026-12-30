import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { RESUME_ROLES } from '../../content/resumeRoles.js';
import { RESUMES, resumeById, resumeText } from '../../content/resumes.js';
import { TERMS } from '../match.js';

test('a version is found by its id, however the address was typed', () => {
  assert.equal(resumeById('sre').id, 'sre');
  assert.equal(resumeById('SRE').id, 'sre');
  assert.equal(resumeById('Platform').id, 'platform');
  assert.equal(resumeById(' forward-deployed ').id, 'forward-deployed');
});

test('an address that names no version gets the first one', () => {
  for (const id of [undefined, null, '', 'nope', '__proto__', 'constructor']) assert.equal(resumeById(id).id, RESUMES[0].id);
});

test('the desk lists every version once, and each has its PDF', () => {
  assert.deepEqual(
    RESUME_ROLES.map((role) => role.id),
    RESUMES.map((resume) => resume.id),
  );
  for (const resume of RESUMES) {
    // Only that the file is there: the desk links to it by name.
    assert.ok(existsSync(new URL(`../../../public/resumes/${resume.file}`, import.meta.url)), `${resume.file} is missing from public/resumes`);
  }
});

test('what the matcher says is on no résumé is on no résumé', () => {
  const written = RESUMES.map(resumeText).join('\n');
  for (const entry of TERMS.filter((term) => /Not (?:a language|languages) on these résumés/.test(term.evidence))) {
    for (const alias of entry.aliases) {
      const word = new RegExp(`(?<![A-Za-z0-9])${alias.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`, 'i');
      assert.doesNotMatch(written, word, `${entry.label}: a résumé mentions “${alias.text}”`);
    }
  }
});
