import { FLOORS } from '../../building/floors.js';
import { PROFILE } from '../../content/profile.js';
import { lineDots } from './dots.js';

// Everything the lobby says, kept apart from how it is drawn.

const floorOf = (slug) => FLOORS.find((candidate) => candidate.slug === slug);

// How many notes the journal on the roof holds: its files are counted by name,
// the way the journal itself finds them, and none of them is loaded here.
const NOTES = Object.keys(import.meta.glob('../../content/journal/*.md', { query: '?raw', import: 'default' })).filter(
  (file) => /\/\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*\.md$/i.test(file),
).length;

// What each of the other floors holds, in the lobby's own words. `groups` are
// the filter chips a floor answers to; `inside` is what a visitor finds there;
// `keywords` are extra words the search matches but the card does not show.
// `picture` picks a real screenshot from the site's gallery for the card, by
// its place in that project's list of shots, and says which part of it to
// show. A project with no shots keeps its drawn picture.
// Which floors there are, their keys and their order come from the building's
// own directory: a floor that is not described here still gets a card.
const DETAILS = {
  factory: {
    groups: ['harnesses', 'play', 'hire'],
    inside: ['docs', 'charts', 'game'],
    fact: 'Several Fortune 500 companies · several startups',
    keywords:
      'harness harnesses sdlc orchestrator orchestrators software factory factories seed prompt seed package gate loop agents autonomous simulation method hire hiring consulting engagement enterprise',
  },
  traxii: {
    groups: ['harnesses', 'projects'],
    inside: ['docs', 'charts', 'form'],
    fact: '14,000+ agent cycles · internal test builds',
    keywords:
      'traxii harness supervisor multi-agent personal project app ios android testflight test flight build request rdl',
  },
  dstbh: {
    groups: ['harnesses', 'projects', 'play'],
    inside: ['docs', 'charts', 'game'],
    fact: '14 releases · 11 roles · 13 gate checks',
    keywords:
      'dstbh harness of harnesses makes harnesses website sites crawl approvals audit roles releases personal project clone copy preview',
  },
  seventy7: {
    groups: ['business', 'projects'],
    inside: ['calculator', 'the four steps of moving'],
    fact: 'Hosting and upkeep for venues · DSTBH does the copying',
    picture: { shot: 0, at: '0% 0%' },
    keywords:
      'seventy7seventy7 seventy7 77 77.77 hosting host website web site venue restaurant bar cheaper price cost rate bill white glove spothopper move switch migrate business',
  },
  elevator11: {
    groups: ['business', 'play'],
    inside: ['brief', 'charts', 'game'],
    fact: 'Elevator11 LLC · RL training data',
    picture: { shot: 0, at: '0% 12%' },
    keywords:
      'elevator11 elevator eleven company startup llc reinforcement learning rl training data grader verifier specialist domains goals business',
  },
  record: {
    groups: ['hire', 'play'],
    inside: ['console', 'charts', 'challenges'],
    fact: 'Roles · results · skills · recommendations',
    keywords:
      'record experience career history jobs work sql query console skills results impact recommendations testimonials sre platform cloud hire hiring play game puzzle',
  },
  archive: {
    groups: ['projects', 'play'],
    inside: ['notebook', 'charts', 'game'],
    fact: '14 projects · 2018 to 2025',
    keywords:
      'archive notebook lab earlier older previous projects before 2026 2025 2024 2023 2018 timeline history tcp sliding window simulation packets game play jenkins cloud agnostic terraform ansible advent of code phoneless translate cards indigo garden cinema club lightson minecraft python picasso first portfolio old site',
  },
  contact: {
    groups: ['hire'],
    inside: ['docs', 'form'],
    fact: 'One endpoint · a real form',
    keywords: 'contact api reference message email write reach hire hiring talk linkedin github metrics feed',
  },
  roof: {
    groups: [],
    inside: ['sky', 'log', 'feed'],
    fact: `${NOTES} ${NOTES === 1 ? 'note' : 'notes'}`,
    keywords: 'roof journal blog notes posts writing essays technology philosophy reading sky stars log feed',
  },
  'machine-room': {
    groups: ['harnesses', 'play'],
    inside: ['docs', 'live readings', 'game'],
    fact: '713-line watchdog · 162 arcade tests',
    keywords:
      'machine room control room colophon how this site works build log ralph loop watchdog harness arcade 3d basement metrics readings',
  },
};

const normalize = (text) =>
  String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// The floors above this one in rising order, then the ones below it.
const HERE = FLOORS.findIndex((floor) => floor.slug === 'lobby');
const OTHERS = [...FLOORS.slice(HERE + 1), ...FLOORS.slice(0, HERE).reverse()];

export const CATALOG = OTHERS.map((floor) => {
  const entry = { groups: [], inside: [], fact: '', keywords: '', ...DETAILS[floor.slug] };
  return {
    ...entry,
    slug: floor.slug,
    key: floor.key,
    code: floor.code,
    name: floor.name,
    genre: floor.genre,
    blurb: floor.blurb,
    haystack: normalize(
      [floor.name, floor.genre, floor.blurb, floor.key, floor.code, entry.inside.join(' '), entry.fact, entry.keywords].join(' '),
    ),
  };
});

export const CHIPS = [
  { id: 'all', label: 'All' },
  { id: 'harnesses', label: 'Harnesses' },
  { id: 'projects', label: 'Projects' },
  { id: 'business', label: 'Businesses' },
  { id: 'play', label: 'Play' },
  { id: 'hire', label: 'Hire me' },
];

// Every word of the query has to appear somewhere in the floor's text, and the
// floor has to belong to the chosen chip.
export function searchCatalog(items, query, chip = 'all') {
  const words = normalize(query).split(' ').filter(Boolean);
  return items.filter((item) => {
    if (chip !== 'all' && !item.groups.includes(chip)) return false;
    return words.every((word) => item.haystack.includes(word));
  });
}

// "8+ years" in the shared profile becomes the figure 8 and the unit "+ years".
const EXPERIENCE = /^(\d+)\s*(.*)$/.exec(PROFILE.experience) ?? [PROFILE.experience, PROFILE.experience, ''];

// The four counts beside the chart. Each one is a door: `slug` is the floor
// that holds the evidence for it.
export const FIGURES = [
  { label: 'Agent cycles on Traxii', value: '14,000', unit: '+', note: 'Since August 2026', slug: 'traxii' },
  { label: 'DSTBH releases', value: '14', note: '0.1.0 to 0.14.0, in under a month', slug: 'dstbh' },
  { label: 'A venue’s hosting bill', value: '77.77', unit: '%', note: 'Of what it paid before, with Seventy7Seventy7', slug: 'seventy7' },
  {
    label: 'In production engineering',
    value: EXPERIENCE[1],
    unit: EXPERIENCE[2],
    note: 'Reliability, cloud, platform, backend',
    slug: 'record',
  },
].map((figure) => {
  const floor = floorOf(figure.slug);
  return { ...figure, key: floor.key, name: floor.name };
});

// Whole-repository commit counts as of December 2026. Traxy's is the count its
// own loop ledger recorded.
// `art` is the project's name in the site's gallery, for its icon.
export const COMMITS = [
  { label: 'DSTBH', detail: 'since 27 Nov 2026', since: '27 Nov 2026', value: 14173, art: 'dstbh' },
  { label: 'Traxii', detail: 'since 15 Aug 2026', since: '15 Aug 2026', value: 11409, art: 'traxii' },
  { label: 'Traxy', detail: 'first loop, June 2026', since: 'June 2026', value: 3145, art: 'traxy' },
];

export const COMMIT_TOTAL = COMMITS.reduce((sum, row) => sum + row.value, 0);

// What the hero's 3D figure is handed: one wheel of dots per repository.
export const WHEELS = { counts: COMMITS.map((row) => row.value) };

// The figure's two clouds: software factories built for other companies. They
// carry a name and nothing else, and show it only while one is pointed at.
// There is no count to show, here or anywhere.
export const CLOUDS = ['Fortune 500s', 'Startups'];

export const ESSAY = {
  title: 'The line between a side project and a startup has all but dissolved',
  minutes: 2,
  paragraphs: [
    'For most of my career the difference was easy to see. A side project was one person on evenings, few tests, and a release whenever it happened. A startup had a process: specs, reviews, a test gate, a release schedule, somebody watching it. The process took headcount, and headcount took funding.',
    'A harness changes who can afford the process. Traxii started as a personal project, an app for iOS and Android. What it became first was the harness that builds the app: a supervisor that runs the test gate, makes the commit, enforces the timeout and retries the task, so an agent saying the tests pass is only advice. That loop has now run more than 14,000 cycles and sends out an internal test build every hour. The only hobby-like thing left about it is that one person owns it.',
    'DSTBH went the same way. It is a harness that makes harnesses, one for each website it looks after. In under a month it shipped fourteen releases, with roles, approvals that the person who asked can never give, and an audit trail. It is also what copies a venue’s website into a private preview for Seventy7Seventy7.',
    'Elevator11 is the one that is formally a company: Elevator11 LLC, which builds reinforcement learning training data for specialist domains. What makes it the company of the three is a registration and a product built to be licensed.',
    'The same method is what I deliver for other people, as software factories for several Fortune 500 companies and several startups. I write a seed prompt, it produces a seed package, and then I go over that package line by line until it can be trusted to run without me.',
    'So what is left of the distinction? Intent, customers and a registered entity. Those still matter. But process, release discipline and the output of a small team no longer separate the two, because a harness supplies them to one person. This building is laid out that way: the personal projects, the company and the work for other companies sit on neighboring floors.',
  ],
};

// The introduction as a table: what a process needs, who used to have it, and
// what a harness gives one person. Every cell is something the essay above
// says in full; `slug` is the floor whose project that cell describes.
export const LINE = [
  { what: 'People', startup: 'Headcount, and the funding for it', then: 'One person, on evenings', now: 'One person' },
  { what: 'Specs', startup: true, then: false, now: 'A seed package, read line by line', slug: 'factory' },
  { what: 'Reviews', startup: true, then: false, now: 'Approvals the asker can never give', slug: 'dstbh' },
  { what: 'A test gate', startup: true, then: 'Few tests', now: 'A supervisor runs the gate', slug: 'traxii' },
  { what: 'A release schedule', startup: true, then: 'Whenever it happened', now: 'A test build every hour', slug: 'traxii' },
  { what: 'Somebody watching', startup: true, then: false, now: 'The supervisor: timeouts and retries', slug: 'traxii' },
  { what: 'Customers, a registered entity', startup: true, then: false, now: false, still: 'Still the difference' },
].map((row) => (row.slug ? { ...row, where: floorOf(row.slug).name } : row));

// The same table as a row of dots, for the cue under the headline that leads
// down to it (dots.js says how a row becomes a dot).
export const LINE_DOTS = lineDots(LINE);

// The floor that holds the method the others were built by.
export const METHOD_FLOOR = floorOf('factory').key;

// The sidebar beside the essay: which floor holds which kind of thing.
export const WHERE = [
  { kind: 'Personal project', slug: 'traxii' },
  { kind: 'Personal project', slug: 'dstbh' },
  { kind: 'Hosting business, on DSTBH', slug: 'seventy7' },
  { kind: 'Company', slug: 'elevator11' },
  { kind: 'For other companies', slug: 'factory' },
].map((row) => {
  const floor = floorOf(row.slug);
  return { ...row, key: floor.key, name: floor.name };
});

// One starting point per kind of visitor. `go` is where the lift takes them:
// a floor's slug, then anything that floor does with the rest of the address.
// A path with one way in also carries the key of the floor it leads to.
export const PATHS = [
  {
    id: 'hiring',
    who: 'You are hiring',
    text: 'Every role and result since 2017, as a database you can query.',
    actions: [{ label: 'Query the track record', go: ['record'] }],
  },
  {
    id: 'engineer',
    who: 'You build with agents',
    text: 'How the harnesses work: the seed package, the loop, the gate, and what goes wrong without them.',
    actions: [{ label: 'Ride to the factory floor', go: ['factory'] }],
  },
  {
    id: 'venue',
    who: 'You run a venue',
    text: 'Keep your website and pay 77.77% of what you pay now: white-glove hosting, for a venue moving off a platform such as SpotHopper.',
    actions: [{ label: 'See the rate card', go: ['seventy7'] }],
  },
  {
    id: 'app',
    who: 'You want the app',
    text: 'Traxii is in internal testing on iOS and Android. There is no public link, so ask to be added.',
    actions: [{ label: 'Request a test build', go: ['traxii', 'testflight'] }],
  },
  {
    id: 'data',
    who: 'You buy training data',
    text: 'What Elevator11 makes for reinforcement learning, and how to inspect a package before you train on it.',
    actions: [{ label: 'Read the Elevator11 brief', go: ['elevator11'] }],
  },
  {
    id: 'play',
    who: 'You are here to play',
    text: 'Things to play with, each on a different floor. None of them needs an account.',
    actions: [
      { label: 'Run a factory', go: ['factory', 'run'] },
      { label: 'Add a site', go: ['dstbh', 'play'] },
      { label: 'Dispatch an elevator', go: ['elevator11', 'dispatch'] },
      { label: 'Solve a query', go: ['record'] },
      { label: 'Drop a packet', go: ['archive', 'window'] },
      { label: 'The arcade', go: ['machine-room', 'exhibit'] },
    ],
  },
].map((path) => (path.actions.length === 1 ? { ...path, key: floorOf(path.actions[0].go[0]).key } : path));
