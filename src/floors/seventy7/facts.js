// Everything this floor states about the business.
//
// Each figure and each quoted sentence is from the business's own public site,
// seventy7seventy7.com, as it read on 28 December 2026. Nothing is added to
// it: no client counts, no savings totals, no uptime. Where the floor shows a
// number that is not in this file, it is arithmetic on an amount the visitor
// typed, and the page says so beside it.
//
// Amounts are whole cents; shares are basis points (see money.js).

export const SITE = 'https://seventy7seventy7.com/';
export const CONSULTATION = 'https://seventy7seventy7.com/consultation/';
export const TAGLINE = 'Website hosting and upkeep for bars, breweries and venues';

// The rule: a venue pays 77.77% of what it pays now.
export const RULE = 7777;

// The first five clients pay less, and keep that rate for as long as they stay.
export const PLACES = [
  { id: '1', label: '1st', who: 'The 1st client', share: 1000 },
  { id: '2', label: '2nd', who: 'The 2nd client', share: 2000 },
  { id: '3', label: '3rd', who: 'The 3rd client', share: 3000 },
  { id: '4', label: '4th', who: 'The 4th client', share: 4000 },
  { id: '5', label: '5th', who: 'The 5th client', share: 5000 },
  { id: 'after', label: 'After', who: 'Everyone after the fifth', share: RULE },
];

export const placeById = (id) => PLACES.find((place) => place.id === id) ?? PLACES[PLACES.length - 1];

// The calculator runs from $0 to $1,000 and opens on $250.00, a row of the
// site's own table, so the first answer a visitor sees can be checked there.
export const RANGE = { min: 0, max: 100000, start: 25000 };

// The rows of the pricing table on the business's site.
export const EXAMPLES = [10000, 15000, 25000, 35000, 50000];

export const PROMISES = [
  {
    id: 'price',
    title: 'You pay 77.77%.',
    text: 'Whatever your platform charges you today, you pay 77.77% of it. The first five clients pay less.',
    proof: 'Work it out',
  },
  {
    id: 'person',
    title: 'A person, every time.',
    text: 'You text one number and a person answers. No phone tree, and no bot pretending to be a person.',
    proof: 'See a text answered',
  },
  {
    id: 'checked',
    title: 'Changes, checked.',
    text: 'Send new hours, prices, a tap list or Friday’s band in plain words. It is made on a preview, and a person checks it before it goes live.',
    proof: 'See a change checked',
  },
];

// Moving. `quote` is the site's own sentence where it has one.
export const MOVE = [
  {
    id: 'address',
    title: 'Send us your address.',
    text: 'One form, with the address of the website you have now.',
  },
  {
    id: 'rebuild',
    title: 'We rebuild it, privately.',
    quote: 'Our platform copies your site page by page into a private preview only you and our team can see.',
    platform: true,
  },
  {
    id: 'check',
    title: 'You check it on your phone.',
    text: 'The preview is yours to go through before anything about your live site changes.',
  },
  {
    id: 'switch',
    title: 'We switch over together.',
    quote: 'Your old platform stays until you cancel it, so nothing goes dark.',
  },
];

// After the move: what happens to a change, in order.
export const CHANGE = [
  'You text the change in plain words.',
  'It is made on a preview.',
  'A person checks it, and you approve it.',
  'It goes live. The version before stays one step away.',
];

// The three example exchanges printed on the business's site, word for word.
export const TEXTS = [
  { id: 'trivia', said: 'trivia moved to thursday 7pm', reply: 'On it — here’s the preview. Look right?', kind: 'change' },
  { id: 'burger', said: 'burger is $16 now', reply: 'Updated on your menu page preview. Approve and it’s live.', kind: 'change' },
  { id: 'power', said: 'power’s out, site says we’re open', reply: 'Calling you now.', kind: 'call' },
];

// What a venue's website costs today. The business names these three
// platforms only by their list prices; so does this floor.
export const CHECKED = 'November 27, 2026';

export const CONTEXT = [
  {
    id: 'upkeep',
    label: 'Keeping a small-business website up',
    detail: 'commonly, a month',
    range: [5000, 50000],
    source: 'GoDaddy’s 2026 guide',
  },
  {
    id: 'platforms',
    label: 'Website platforms built for restaurants and bars',
    detail: 'list prices, a month',
    range: [15900, 49900],
    source: `List prices of Popmenu, SpotHopper and Owner, checked ${CHECKED}`,
  },
];

export const PLATFORMS = [
  { id: 'popmenu', name: 'Popmenu', plan: 'Starter plan', list: [15900], source: `List price, checked ${CHECKED}` },
  {
    id: 'spothopper',
    name: 'SpotHopper',
    plan: 'plans from',
    list: [24900],
    source: `From a third-party tracker, checked ${CHECKED}`,
  },
  { id: 'owner', name: 'Owner', plan: 'Flex plan to flat plan', list: [24900, 49900], source: `List prices, checked ${CHECKED}` },
];

export const RISE = {
  text: 'Squarespace raised its prices by up to 26% in July 2026.',
  source: 'PetaPixel',
};

export const BUNDLE =
  'Those platforms bundle ordering and marketing tools, and we count the part of your bill that pays for your website and its upkeep.';

export const COUNTS = {
  counted: 'Your platform’s plan, plus any help you pay for to keep the site up, taken from your own bills.',
  not: 'Ordering, reservations and point-of-sale fees are not counted, and not changed.',
  fit: 'We don’t take on every site: if 77.77% of your bill doesn’t work for both of us, we’ll tell you after the consultation and it costs you nothing.',
};

export const VENUES = [
  'breweries and taprooms',
  'distilleries',
  'cideries',
  'bars',
  'restaurants',
  'music and concert venues',
  'entertainment venues',
  'event spaces',
  'clubs and social gatherings',
];

export const NOT_YET = ['online ordering', 'reservations', 'point of sale'];

// Who is behind it. On the home page, under "Who's behind this", the site
// reads "20 Combined Years of Professional Reliability and Software
// Engineering" (checked on 29 December 2026). The floor says it in a sentence.
export const BEHIND = {
  years: 20,
  of: 'professional reliability and software engineering',
};

// "a, b and c", with a capital to start a sentence.
export function listed(items) {
  const text = items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items.join('');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
