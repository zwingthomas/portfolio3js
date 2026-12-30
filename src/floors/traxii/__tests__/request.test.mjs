import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMPTY, LIMIT, compose, withField } from '../request.js';

const source = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('the request the floor keeps holds what a visitor types, and never the trap field', () => {
  assert.deepEqual(Object.keys(EMPTY).sort(), ['device', 'email', 'name', 'platform', 'why']);
  assert.equal('website' in EMPTY, false);
  for (const value of Object.values(EMPTY)) assert.equal(value, '');
  // Every field with a limit is one of the kept fields.
  for (const field of Object.keys(LIMIT)) assert.ok(field in EMPTY, field);
});

test('changing a field changes that field and lets nothing else in', () => {
  const typed = withField(withField(EMPTY, 'name', 'Ada'), 'why', 'A note.');
  assert.deepEqual(typed, { ...EMPTY, name: 'Ada', why: 'A note.' });
  assert.deepEqual(EMPTY, { name: '', email: '', platform: '', device: '', why: '' }, 'the empty request is not written to');
  // The trap is not a field of the request, so it cannot be kept by this route.
  assert.equal(withField(typed, 'website', 'https://spam.example'), typed);
  assert.equal(withField(typed, 'constructor', 'x'), typed);
});

test('the message says the platform, the device and the reason, and nothing from the trap', () => {
  const form = { ...EMPTY, name: 'Ada', email: 'ada@example.com', platform: 'iPhone', device: ' iPhone 15, iOS 18.2 ', why: '' };
  assert.equal(compose(form), 'Platform: iPhone\nDevice and OS: iPhone 15, iOS 18.2\nWhy: not given');
  assert.equal(compose({ ...form, website: 'https://spam.example' }), compose(form));
  assert.equal(compose({ ...form, platform: 'Android', device: '', why: ' To test chat. ' }), 'Platform: Android\nDevice and OS: not given\nWhy: To test chat.');
});

test('the floor keeps the request above its tabs, and the form keeps the trap to itself', () => {
  const floor = source('Traxii.jsx');
  assert.match(floor, /const \[request, setRequest\] = useState\(EMPTY\);/);
  assert.match(floor, /<TestFlight form=\{request\} onForm=\{setRequest\} \/>/);
  const form = source('TestFlight.jsx');
  // The trap has state of its own in the tab and goes to the mail helper as `trap` only.
  assert.match(form, /const \[website, setWebsite\] = useState\(''\);/);
  assert.match(form, /trap: website,/);
  assert.equal(/form\.website/.test(form), false);
  assert.equal(/onForm\([^)]*website/.test(form), false);
});

test('Enter in the name and the address goes on to the next field, and the button is never made dead', () => {
  const form = source('TestFlight.jsx');
  // Both fields whose key a phone labels "next" hand Enter to `onward`.
  const hinted = [...form.matchAll(/enterKeyHint="next"/g)].length;
  const handled = [...form.matchAll(/onKeyDown=\{onward\(/g)].length;
  assert.equal(hinted, 2);
  assert.equal(handled, hinted);
  // The submit button is marked unavailable while a request is on its way, not disabled.
  assert.match(form, /type="submit"[^>]*aria-disabled=\{sending \|\| undefined\}/);
  assert.equal(/type="submit"[^>]*\sdisabled=/.test(form), false);
  // And a failure offers the ride to the Contact floor.
  assert.match(form, /ride\('contact'\)/);
});
