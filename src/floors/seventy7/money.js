// The floor's arithmetic. Amounts are whole cents and shares are basis points
// (77.77% is 7777), so nothing here ever touches a rounding error.
//
// The business rounds a price to the nearest cent, halves up, and what the
// venue keeps is the rest of the bill, so the two always add back up to it.
// That is the rule that reproduces every row of the table on its own site:
// $150.00 gives $116.66 and $33.34, $250.00 gives $194.43 and $55.57.

export const WHOLE = 10000; // basis points in the whole bill

export function split(cents, share) {
  const pay = Math.floor((cents * share + WHOLE / 2) / WHOLE);
  return { pay, keep: cents - pay };
}

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

// 19443 -> "$194.43"
export const money = (cents) => USD.format(cents / 100);

// 7777 -> "77.77%", 1000 -> "10%"
export const percent = (share) => `${share % 100 === 0 ? share / 100 : (share / 100).toFixed(2)}%`;

// The dollars: plain digits, or digits grouped in threes by commas. Then the
// cents, after a period or after the comma much of the world writes instead.
const AMOUNT = /^(\d*|\d{1,3}(?:,\d{3})+)(?:[.,](\d{0,2}))?$/;

// What someone typed, as cents. Accepts "250", "249.99", "$1,000" and an
// empty field (nothing yet is nothing owed). Anything else is `null`.
//
// A comma is read by where it stands, never just dropped: before exactly
// three digits it groups thousands ("1,250.50"), and at the end with one or
// two digits after it, it is a decimal comma, the way much of the world
// writes cents ("249,99" is $249.99). Dropping it would turn "9,99" into
// $999.00 without a word. A separator with nothing after it yet ("250." or
// "250,") is an amount still being typed.
export function parseDollars(text) {
  const plain = String(text).replace(/[$\s]/g, '');
  if (plain === '') return 0;
  const match = AMOUNT.exec(plain);
  if (!match) return null;
  const [, whole, part = ''] = match;
  if (whole === '' && part === '') return null;
  return Number(whole.replace(/,/g, '') || 0) * 100 + Number(part.padEnd(2, '0'));
}

// 25000 -> "250.00": the amount as it sits in the field.
export const fieldText = (cents) => (cents / 100).toFixed(2);
