import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WHOLE, fieldText, money, parseDollars, percent, split } from '../money.js';
import { BEHIND, EXAMPLES, PLACES, PLATFORMS, RANGE, RULE } from '../facts.js';

// What the business's own site prints, copied from it on 28 December 2026.
// The floor works these figures out instead of storing them, so this is the
// check that its arithmetic is the site's arithmetic, to the cent.
const TABLE = {
  10000: ['$77.77', '$22.23'],
  15000: ['$116.66', '$33.34'],
  25000: ['$194.43', '$55.57'],
  35000: ['$272.20', '$77.80'],
  50000: ['$388.85', '$111.15'],
};
const ESTIMATES = {
  popmenu: ['$123.65'],
  spothopper: ['$193.65'],
  owner: ['$193.65', '$388.07'],
};

test('the rule is 77.77%, and a venue keeps 22.23%', () => {
  assert.equal(percent(RULE), '77.77%');
  assert.equal(percent(WHOLE - RULE), '22.23%');
});

test('every row of the site’s pricing table comes out the same', () => {
  assert.deepEqual(EXAMPLES, Object.keys(TABLE).map(Number));
  for (const cents of EXAMPLES) {
    const { pay, keep } = split(cents, RULE);
    assert.deepEqual([money(pay), money(keep)], TABLE[cents], `for ${money(cents)}`);
  }
});

test('every estimate the site gives for a named platform comes out the same', () => {
  for (const platform of PLATFORMS) {
    const worked = platform.list.map((cents) => money(split(cents, RULE).pay));
    assert.deepEqual(worked, ESTIMATES[platform.id], platform.name);
  }
});

test('the first five places pay 10% to 50%, and everyone after pays the rule', () => {
  assert.deepEqual(
    PLACES.map((place) => percent(place.share)),
    ['10%', '20%', '30%', '40%', '50%', '77.77%'],
  );
});

test('what is paid and what is kept always add back up to the bill', () => {
  for (const place of PLACES) {
    for (let cents = RANGE.min; cents <= RANGE.max; cents += 1) {
      const { pay, keep } = split(cents, place.share);
      assert.ok(pay >= 0 && keep >= 0 && pay + keep === cents, `${cents} at ${place.share}`);
    }
  }
});

test('the calculator opens on a row of the site’s table', () => {
  assert.ok(EXAMPLES.includes(RANGE.start));
});

test('typed amounts are read as dollars and cents, or refused', () => {
  const read = { 250: 25000, '249.99': 24999, '$1,000': 100000, '': 0, '0.5': 50, '.5': 50, ' 300 ': 30000, '250.': 25000 };
  for (const [typed, cents] of Object.entries(read)) assert.equal(parseDollars(typed), cents, JSON.stringify(typed));
  for (const typed of ['.', '12.345', 'abc', '1e3', '-5', '1,2.3.4']) assert.equal(parseDollars(typed), null, typed);
  assert.equal(fieldText(25000), '250.00');
  assert.equal(money(100000), '$1,000.00');
});

test('a comma is read by where it stands, never just dropped', () => {
  // Before exactly three digits it groups thousands.
  const grouped = { '1,000': 100000, '$1,000.00': 100000, '1,250.50': 125050, '12,345': 1234500, '1,234,567.8': 123456780, '1,000.': 100000 };
  for (const [typed, cents] of Object.entries(grouped)) assert.equal(parseDollars(typed), cents, JSON.stringify(typed));
  // At the end, with one or two digits after it, it is a decimal comma.
  const decimal = { '9,99': 999, '1,5': 150, '249,99': 24999, '250,00': 25000, '49,9': 4990, ',5': 50, '$ 250,50': 25050, '1 000,50': 100050, '1,250,50': 125050 };
  for (const [typed, cents] of Object.entries(decimal)) assert.equal(parseDollars(typed), cents, JSON.stringify(typed));
  // Still being typed: nothing after the separator yet.
  assert.equal(parseDollars('250,'), 25000);
  assert.equal(parseDollars('1,'), 100);
  assert.equal(parseDollars('1,000,'), 100000);
  // Anything else is refused, so the field can say so.
  for (const typed of [',', '$,', '1,00,0', '1,2,3', '12,3456', '1234,567', ',500', '1,,000', '1.000,50', '1,5.0', '1.5,0', '9,99.5', '1,23,456']) {
    assert.equal(parseDollars(typed), null, JSON.stringify(typed));
  }
  // The slip that started this: 9,99 was read as $999.00.
  assert.notEqual(parseDollars('9,99'), 99900);
});

test('every cent of the range is read back the same, however it is written', () => {
  const group = (dollars) => String(dollars).replace(/\B(?=(\d{3})+$)/g, ',');
  for (let cents = RANGE.min; cents <= 2 * RANGE.max; cents += 1) {
    const dollars = Math.floor(cents / 100);
    const part = String(cents % 100).padStart(2, '0');
    const forms = [
      `${dollars}.${part}`,
      `$${group(dollars)}.${part}`,
      ` ${dollars}.${part} `,
      // the decimal comma, with and without grouped thousands
      `${dollars},${part}`,
      `${group(dollars)},${part}`,
      fieldText(cents),
    ];
    if (cents % 10 === 0) forms.push(`${dollars}.${part[0]}`, `${dollars},${part[0]}`);
    if (cents % 100 === 0) forms.push(String(dollars), group(dollars), `${dollars}.`, `${dollars},`);
    if (dollars === 0) forms.push(`.${part}`, `,${part}`);
    for (const typed of forms) {
      if (parseDollars(typed) !== cents) assert.fail(`${JSON.stringify(typed)} was read as ${parseDollars(typed)}, not ${cents}`);
    }
  }
});

test('$250.00 gives $194.43 and $55.57, typed either way', () => {
  for (const typed of ['250', '250.00', '$250', '250,00', '250,0', '250,']) {
    const { pay, keep } = split(parseDollars(typed), RULE);
    assert.deepEqual([money(pay), money(keep)], ['$194.43', '$55.57'], typed);
  }
});

test('who is behind it is the site’s own figure, kept with the other facts', () => {
  // The home page, under "Who's behind this": "20 Combined Years of
  // Professional Reliability and Software Engineering".
  assert.equal(BEHIND.years, 20);
  assert.equal(BEHIND.of, 'professional reliability and software engineering');
  // The page reads the figure from facts.js and does not spell it out again.
  const page = readFileSync(new URL('../Seventy7.jsx', import.meta.url), 'utf8');
  assert.ok(page.includes('{BEHIND.years} combined years of {BEHIND.of}'));
  assert.equal(/\d+\s+combined years/i.test(page), false);
});
