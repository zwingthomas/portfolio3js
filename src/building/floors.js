// The building directory.
//
// One entry per stop of the elevator, bottom to top. `key` is the single glyph
// engraved on the selector wheel, `code` is the same floor in binary (the cab's
// four indicator lamps), and `roller` is the name on the brass destination roller.
//
// An elevator needs its stops in an order; the work does not have one. So each
// floor also names one floor that is not next to it (`across`) and why a
// visitor would go there. The landing at the foot of every floor offers that
// ride beside "up" and "down", and the directory draws all of them as a map.
//
// Each floor is its own lazily loaded page with its own stylesheet, so a visit
// only downloads the floors it actually stops at.

export const FLOORS = [
  {
    key: 'B',
    code: '0000',
    slug: 'machine-room',
    roller: 'MACHINERY',
    name: 'Machine Room',
    genre: 'Control room',
    blurb: 'Live readings from this page, and how the elevator is built.',
    across: { slug: 'archive', why: 'The first version of this site, and everything else from before 2026.' },
    theme: '#0c1017',
    load: () => import('../floors/machine/Machine.jsx'),
  },
  {
    key: 'L',
    code: '0001',
    slug: 'lobby',
    roller: 'LOBBY',
    name: 'Lobby',
    genre: 'Catalog',
    blurb: 'Who I am, and why side projects and startups now look alike.',
    across: { slug: 'record', why: 'The same career, as five tables you can query.' },
    theme: '#f6f8fb',
    load: () => import('../floors/lobby/Lobby.jsx'),
  },
  {
    key: '2',
    code: '0010',
    slug: 'factory',
    roller: 'FACTORIES',
    name: 'Software Factories',
    genre: 'Run tracker',
    blurb: 'Harnesses, SDLC orchestrators and software factories.',
    across: { slug: 'archive', why: 'The 2024 pipeline these loops grew out of.' },
    theme: '#14161a',
    load: () => import('../floors/factory/Factory.jsx'),
  },
  {
    key: '3',
    code: '0011',
    slug: 'traxii',
    roller: 'TRAXII',
    name: 'Traxii',
    genre: 'Model card',
    blurb: 'An autonomous multi-agent engineering harness, and the app it builds.',
    across: { slug: 'archive', why: 'Traxy, the habit tracker the first loop was pointed at.' },
    theme: '#fffdf7',
    load: () => import('../floors/traxii/Traxii.jsx'),
  },
  {
    key: '4',
    code: '0100',
    slug: 'dstbh',
    roller: 'DSTBH',
    name: 'DSTBH',
    genre: 'Lineage graph',
    blurb: 'A harness that makes harnesses, one for every site it looks after.',
    across: { slug: 'factory', why: 'The method behind it, and the other systems built the same way.' },
    theme: '#f4f2fb',
    load: () => import('../floors/dstbh/Dstbh.jsx'),
  },
  {
    key: '5',
    code: '0101',
    slug: 'seventy7',
    roller: '77.77',
    name: 'Seventy7Seventy7',
    genre: 'Rate card',
    blurb: 'A venue keeps its website and pays 77.77% of what it paid before.',
    across: { slug: 'record', why: 'My half of the experience behind it.' },
    theme: '#f7f3ea',
    load: () => import('../floors/seventy7/Seventy7.jsx'),
  },
  {
    key: '6',
    code: '0110',
    slug: 'elevator11',
    roller: 'ELEVATOR11',
    name: 'Elevator11',
    genre: 'Research brief',
    blurb: 'The company: reinforcement learning data for specialist domains.',
    across: { slug: 'factory', why: 'The other half of the work: the systems that build software.' },
    theme: '#f3ecdf',
    load: () => import('../floors/eleven/Eleven.jsx'),
  },
  {
    key: '7',
    code: '0111',
    slug: 'record',
    roller: 'RECORD',
    name: 'Track Record',
    genre: 'Query console',
    blurb: 'Every role since 2017, as a database you can query.',
    across: { slug: 'factory', why: 'The work the newest rows describe, in detail.' },
    theme: '#ffffff',
    load: () => import('../floors/record/Record.jsx'),
  },
  {
    key: '8',
    code: '1000',
    slug: 'archive',
    roller: 'ARCHIVE',
    name: 'Archive',
    genre: 'Notebook',
    blurb: 'What I built before 2026, kept as a lab notebook.',
    across: { slug: 'factory', why: 'Where the pipelines went next.' },
    theme: '#eef2e4',
    load: () => import('../floors/archive/Archive.jsx'),
  },
  {
    key: '9',
    code: '1001',
    slug: 'contact',
    roller: 'CONTACT',
    name: 'Contact',
    genre: 'API reference',
    blurb: 'One endpoint. It reaches me.',
    across: { slug: 'lobby', why: 'The introduction, if you came in from the top.' },
    theme: '#0f1720',
    load: () => import('../floors/contact/Contact.jsx'),
  },
  {
    key: 'R',
    code: '1010',
    slug: 'roof',
    roller: 'ROOF',
    name: 'Roof',
    genre: 'Journal',
    blurb: 'Notes on technology and philosophy, and what they steer by.',
    across: { slug: 'factory', why: 'The work these notes think about.' },
    theme: '#0b0e17',
    load: () => import('../floors/roof/Roof.jsx'),
  },
];

export const LOBBY_INDEX = 1;
export const FLOOR_COUNT = FLOORS.length;

export function floorIndexBySlug(slug) {
  // An address typed by hand may carry capitals: #/Lobby is the lobby.
  const wanted = String(slug || '').toLowerCase();
  return FLOORS.findIndex((floor) => floor.slug === wanted);
}

// Every sideways ride in the building, once each, as pairs of floor indexes.
export const CROSSINGS = (() => {
  const seen = new Set();
  const pairs = [];
  FLOORS.forEach((floor, index) => {
    const to = floorIndexBySlug(floor.across.slug);
    const id = [Math.min(index, to), Math.max(index, to)].join('-');
    if (seen.has(id)) return;
    seen.add(id);
    pairs.push([index, to]);
  });
  return pairs;
})();

// Whether a floor's page is light or dark, read from its theme colour. The
// room tells the browser (see Building.jsx), so the page's scrollbar and any
// native control on it, a slider or a select, are drawn to suit the floor and
// not whichever of light and dark the visitor's system happens to be set to.
export function schemeOf(theme) {
  const hex = String(theme).replace('#', '');
  const [red, green, blue] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 128 ? 'dark' : 'light';
}

export function floorHref(slug, ...rest) {
  return '#/' + [slug, ...rest].filter(Boolean).map(encodeURIComponent).join('/');
}

const loaded = new Map();

// Starts (or reuses) the download of a floor's chunk. The cab calls this as
// soon as a destination is chosen so the page is ready when the doors open.
export function preloadFloor(index) {
  const floor = FLOORS[index];
  if (!floor) return Promise.resolve();
  if (!loaded.has(index)) {
    const request = floor.load();
    request.catch(() => loaded.delete(index));
    loaded.set(index, request);
  }
  return loaded.get(index);
}
