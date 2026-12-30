import test from 'node:test';
import assert from 'node:assert/strict';
import { looksLikeEmail } from '../emailShape.js';

test('ordinary addresses pass', () => {
  for (const address of ['pat@example.com', 'pat.lee+work@mail.example.co.uk', '  pat@example.com  ', 'p@x.io', 'pat_lee@sub-domain.example.org', 'pat@münchen.de']) {
    assert.equal(looksLikeEmail(address), true, address);
  }
});

test('what gets pasted by mistake does not', () => {
  for (const address of [
    '',
    'pat',
    'pat@',
    '@example.com',
    'pat@example',
    'pat@example.c',
    'pat@example.com.',
    'pat@example.com,',
    'pat@example..com',
    'pat..lee@example.com',
    '<pat@example.com>',
    'Pat Lee <pat@example.com>',
    'pat@exam ple.com',
    'pat@-example.com',
    'pat@example-.com',
    'pat@@example.com',
    'pat@example.com; lee@example.com',
  ]) {
    assert.equal(looksLikeEmail(address), false, address);
  }
});

test('anything that is not text is not an address', () => {
  for (const value of [null, undefined, 0, {}, []]) assert.equal(looksLikeEmail(value), false);
});
