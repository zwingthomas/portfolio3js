// The twenty-four clocks. The wall clock is a different clock for each hour of
// the day: whichever hour it shows picks the style, so a visitor at nine in
// the morning meets a silver sector dial and one at midnight a diver glowing
// blue. This file is the table and nothing else: plain data, with no three.js
// and no canvas, so Node can read it and the tests can check it.
//
// A style is put together from the kit of parts in clockParts.js (cases,
// hands, applied markers, the movement, the glass) and clockDial.js (the dial
// artwork). Every field below names one of those parts; the lists at the top
// are the whole kit.

// ---------- the kit ----------

// Case profiles, turned on a lathe.
export const CASES = ['stepped', 'fluted', 'dome', 'thin', 'flat', 'diver'];

// What a case, a hand or an applied marker can be made of.
export const METALS = [
  'brass',
  'yellowGold',
  'roseGold',
  'steel',
  'blasted', // bead-blasted steel
  'nickel',
  'bronze',
  'black', // blackened steel
];

// A dial is a chapter ring over the visible movement (skeleton), a solid dial
// with a round window over the balance (heart), or solid.
export const DIALS = ['skeleton', 'heart', 'solid'];

export const GROUNDS = [
  'enamel',
  'white',
  'cream',
  'salmon',
  'silver',
  'champagne',
  'glossBlack',
  'matteBlack',
  'navy',
  'green',
  'olive',
  'burgundy',
  'smokedBrown',
  'smokedAmber',
];

export const FINISHES = ['none', 'grain', 'sunburst', 'guilloche'];
export const TRACKS = ['none', 'railroad', 'ticks', 'dots'];
export const NUMERALS = ['none', 'roman', 'sans', 'italic', 'cardinals', 'california', 'pilot'];
export const INKS = ['black', 'charcoal', 'white', 'cream', 'gilt', 'silver', 'lume'];

export const MARKERS = ['none', 'batons', 'dots', 'wedges'];
export const MARKER_FINISHES = [...METALS, 'blued', 'lume'];

export const HANDS = ['dauphine', 'leaf', 'sword', 'baton', 'breguet', 'syringe', 'spade', 'alpha'];
export const HAND_FINISHES = [...METALS, 'blued', 'grey', 'ink', 'white', 'lume'];
export const SECONDS = ['none', 'centre', 'sub'];
// A centre seconds hand can also be lacquered vermilion, to be found at once.
export const NEEDLES = [...HAND_FINISHES, 'vermilion'];

// The going train, wherever the dial is open: brass and red gold, rhodium, or
// blackened with rose-gold wheels.
export const MOVEMENTS = ['none', 'brass', 'rhodium', 'black'];

// Luminous paint: the colour it is by lamplight (`paint`), the colour it gives
// off (`glow`), and how strongly.
export const LUME = {
  blue: { paint: '#b9dcea', glow: '#3aaeff', power: 1.5 },
  green: { paint: '#d3e6ae', glow: '#86ff52', power: 1.15 },
  radium: { paint: '#e0cf98', glow: '#b4e06a', power: 0.5 },
  ice: { paint: '#e4eff0', glow: '#a4e6ff', power: 1.05 },
  vintage: { paint: '#ecd7a0', glow: '#ffc060', power: 0.5 },
};
export const LUMES = Object.keys(LUME);

// ---------- the twenty-four ----------
//
// Lengths are in the clock's own units, where the glass of the brass skeleton
// clock has a radius of a little under 1.

export const STYLES = [
  {
    hour: 0,
    name: 'Nocturne',
    about: 'a diver, glowing blue',
    case: { profile: 'diver', metal: 'steel', insert: 'black' },
    dial: { kind: 'solid', ground: 'matteBlack', finish: 'grain', track: 'ticks', numerals: 'none', ink: 'white' },
    markers: { shape: 'dots', finish: 'lume', frame: 'steel', twelve: 'triangle', quarters: 'bars' },
    hands: { shape: 'sword', finish: 'lume', frame: 'steel', seconds: 'centre', needle: 'steel', pip: true },
    lume: 'blue',
    movement: 'none',
    glass: 0.5,
  },
  {
    hour: 1,
    name: 'Observatory',
    about: 'the northern stars and the Moon',
    case: { profile: 'thin', metal: 'steel' },
    dial: { kind: 'solid', ground: 'navy', finish: 'sunburst', track: 'dots', numerals: 'none', ink: 'silver', sky: true, moon: true },
    markers: { shape: 'batons', finish: 'steel', skip: [12] },
    hands: { shape: 'leaf', finish: 'steel', seconds: 'centre', needle: 'steel' },
    movement: 'none',
    glass: 0.55,
  },
  {
    hour: 2,
    name: 'Radium',
    about: 'a military dial in aged lume',
    case: { profile: 'dome', metal: 'blasted' },
    dial: { kind: 'solid', ground: 'matteBlack', finish: 'grain', track: 'railroad', numerals: 'sans', ink: 'lume', weight: 600 },
    markers: { shape: 'none', finish: 'lume' },
    hands: { shape: 'syringe', finish: 'lume', frame: 'steel', seconds: 'sub' },
    lume: 'radium',
    movement: 'none',
    glass: 0.5,
  },
  {
    hour: 3,
    name: 'Black skeleton',
    about: 'the movement, blackened',
    case: { profile: 'thin', metal: 'black' },
    dial: { kind: 'skeleton', ring: 'black', inner: 0.86 },
    markers: { shape: 'batons', finish: 'lume', frame: 'steel' },
    hands: { shape: 'baton', finish: 'lume', frame: 'steel', broad: true, seconds: 'centre', needle: 'roseGold' },
    lume: 'ice',
    movement: 'black',
    glass: 0.7,
  },
  {
    hour: 4,
    name: 'Regulator',
    about: 'hours, minutes and seconds apart',
    case: { profile: 'dome', metal: 'steel' },
    dial: { kind: 'solid', ground: 'silver', finish: 'grain', track: 'railroad', numerals: 'none', ink: 'black', layout: 'regulator' },
    markers: { shape: 'none', finish: 'steel' },
    hands: { shape: 'leaf', finish: 'blued', seconds: 'sub', hours: 'sub' },
    movement: 'none',
    glass: 0.7,
  },
  {
    hour: 5,
    name: 'Dawn',
    about: 'a salmon sector dial',
    case: { profile: 'thin', metal: 'steel' },
    dial: { kind: 'solid', ground: 'salmon', finish: 'grain', track: 'railroad', numerals: 'cardinals', ink: 'charcoal', sector: true, crosshair: true },
    markers: { shape: 'none', finish: 'steel' },
    hands: { shape: 'leaf', finish: 'grey', seconds: 'centre', needle: 'grey' },
    movement: 'none',
    glass: 0.75,
  },
  {
    hour: 6,
    name: 'Enamel',
    about: 'white enamel and Breguet hands',
    case: { profile: 'stepped', metal: 'roseGold', coin: true },
    dial: { kind: 'solid', ground: 'enamel', finish: 'none', track: 'railroad', numerals: 'roman', ink: 'black' },
    markers: { shape: 'none', finish: 'roseGold' },
    hands: { shape: 'breguet', finish: 'blued', seconds: 'sub' },
    movement: 'none',
    glass: 0.7,
  },
  {
    hour: 7,
    name: 'Field',
    about: 'an olive field dial',
    case: { profile: 'flat', metal: 'blasted' },
    dial: { kind: 'solid', ground: 'olive', finish: 'grain', track: 'ticks', numerals: 'sans', ink: 'white', inner24: 'white', weight: 600 },
    markers: { shape: 'none', finish: 'steel' },
    hands: { shape: 'sword', finish: 'white', seconds: 'centre', needle: 'vermilion' },
    movement: 'none',
    glass: 0.6,
  },
  {
    hour: 8,
    name: 'Bauhaus',
    about: 'thin lines on white',
    case: { profile: 'thin', metal: 'steel', slim: true },
    dial: { kind: 'solid', ground: 'white', finish: 'none', track: 'ticks', numerals: 'none', ink: 'black', hairline: true },
    markers: { shape: 'none', finish: 'steel' },
    hands: { shape: 'baton', finish: 'ink', slim: true, seconds: 'centre', needle: 'ink' },
    movement: 'none',
    glass: 0.65,
  },
  {
    hour: 9,
    name: 'Sector',
    about: 'a two-tone silver sector dial',
    case: { profile: 'stepped', metal: 'steel' },
    dial: { kind: 'solid', ground: 'silver', finish: 'grain', track: 'railroad', numerals: 'none', ink: 'black', sector: true, twoTone: true },
    markers: { shape: 'none', finish: 'steel' },
    hands: { shape: 'leaf', finish: 'blued', seconds: 'sub' },
    movement: 'none',
    glass: 0.75,
  },
  {
    hour: 10,
    name: 'Guilloché',
    about: 'an engine-turned center',
    case: { profile: 'stepped', metal: 'steel', coin: true },
    dial: { kind: 'solid', ground: 'silver', finish: 'guilloche', track: 'dots', numerals: 'roman', ink: 'black' },
    markers: { shape: 'none', finish: 'steel' },
    hands: { shape: 'breguet', finish: 'blued', seconds: 'centre', needle: 'blued' },
    movement: 'none',
    glass: 0.75,
  },
  {
    hour: 11,
    name: 'Tuxedo',
    about: 'black ring, white center',
    case: { profile: 'dome', metal: 'steel' },
    dial: { kind: 'solid', ground: 'white', finish: 'grain', track: 'ticks', numerals: 'sans', ink: 'white', tuxedo: true, weight: 500 },
    markers: { shape: 'none', finish: 'steel' },
    hands: { shape: 'dauphine', finish: 'steel', lift: 0.2, seconds: 'centre', needle: 'blued' },
    movement: 'none',
    glass: 0.6,
  },
  {
    hour: 12,
    name: 'Noon',
    about: 'champagne sunburst and a fluted bezel',
    case: { profile: 'fluted', metal: 'yellowGold' },
    dial: { kind: 'solid', ground: 'champagne', finish: 'sunburst', track: 'ticks', numerals: 'none', ink: 'charcoal' },
    markers: { shape: 'wedges', finish: 'yellowGold' },
    hands: { shape: 'dauphine', finish: 'yellowGold', seconds: 'centre', needle: 'yellowGold' },
    movement: 'none',
    glass: 0.85,
  },
  {
    hour: 13,
    name: 'Open heart',
    about: 'a window on the balance',
    case: { profile: 'dome', metal: 'steel' },
    dial: { kind: 'heart', ground: 'cream', finish: 'grain', track: 'railroad', numerals: 'italic', ink: 'black', window: { at: 9, reach: 0.4, radius: 0.275 } },
    markers: { shape: 'none', finish: 'steel' },
    hands: { shape: 'leaf', finish: 'blued', seconds: 'centre', needle: 'blued' },
    movement: 'rhodium',
    glass: 0.75,
  },
  {
    hour: 14,
    name: 'Verdigris',
    about: 'green sunburst and gold',
    case: { profile: 'dome', metal: 'yellowGold' },
    dial: { kind: 'solid', ground: 'green', finish: 'sunburst', track: 'ticks', numerals: 'none', ink: 'gilt' },
    markers: { shape: 'batons', finish: 'yellowGold' },
    hands: { shape: 'alpha', finish: 'yellowGold', seconds: 'centre', needle: 'yellowGold' },
    movement: 'none',
    glass: 0.7,
  },
  {
    hour: 15,
    name: 'Marine chronometer',
    about: 'bold numerals and a seconds dial',
    case: { profile: 'stepped', metal: 'brass' },
    dial: { kind: 'solid', ground: 'white', finish: 'grain', track: 'railroad', numerals: 'roman', ink: 'black', bold: true, sub: 0.3 },
    markers: { shape: 'none', finish: 'brass' },
    hands: { shape: 'spade', finish: 'blued', seconds: 'sub' },
    movement: 'none',
    glass: 0.7,
  },
  {
    hour: 16,
    name: 'Railroad',
    about: 'a railroad pocket watch',
    case: { profile: 'stepped', metal: 'nickel', coin: true, pendant: true },
    dial: { kind: 'solid', ground: 'enamel', finish: 'none', track: 'railroad', numerals: 'sans', ink: 'black', inner24: 'red', bold: true, weight: 700 },
    markers: { shape: 'none', finish: 'nickel' },
    hands: { shape: 'spade', finish: 'ink', seconds: 'centre', needle: 'ink' },
    movement: 'none',
    glass: 0.7,
  },
  {
    hour: 17,
    name: 'Skeleton brass',
    about: 'the movement, in brass',
    case: { profile: 'stepped', metal: 'brass', coin: true },
    dial: { kind: 'skeleton', ring: 'champagne', inner: 0.72 },
    markers: { shape: 'batons', finish: 'blued' },
    hands: { shape: 'dauphine', finish: 'blued', seconds: 'centre', needle: 'vermilion' },
    movement: 'brass',
    glass: 1,
  },
  {
    hour: 18,
    name: 'Bronze',
    about: 'bronze and smoked brown',
    case: { profile: 'diver', metal: 'bronze', insert: 'bronze' },
    dial: { kind: 'solid', ground: 'smokedBrown', finish: 'grain', track: 'ticks', numerals: 'none', ink: 'cream' },
    markers: { shape: 'batons', finish: 'lume', frame: 'bronze' },
    hands: { shape: 'sword', finish: 'lume', frame: 'bronze', seconds: 'centre', needle: 'bronze' },
    lume: 'vintage',
    movement: 'none',
    glass: 0.55,
  },
  {
    hour: 19,
    name: 'Fumé',
    about: 'smoked amber',
    case: { profile: 'thin', metal: 'steel' },
    dial: { kind: 'solid', ground: 'smokedAmber', finish: 'sunburst', track: 'none', numerals: 'none', ink: 'silver' },
    markers: { shape: 'batons', finish: 'steel' },
    hands: { shape: 'leaf', finish: 'steel', seconds: 'centre', needle: 'steel' },
    movement: 'none',
    glass: 0.6,
  },
  {
    hour: 20,
    name: 'Burgundy',
    about: 'burgundy lacquer and gold',
    case: { profile: 'stepped', metal: 'yellowGold' },
    dial: { kind: 'solid', ground: 'burgundy', finish: 'none', track: 'dots', numerals: 'italic', ink: 'gilt' },
    markers: { shape: 'none', finish: 'yellowGold' },
    hands: { shape: 'leaf', finish: 'yellowGold', seconds: 'centre', needle: 'yellowGold' },
    movement: 'none',
    glass: 0.55,
  },
  {
    hour: 21,
    name: 'California',
    about: 'Roman above, Arabic below',
    case: { profile: 'dome', metal: 'steel' },
    dial: { kind: 'solid', ground: 'matteBlack', finish: 'grain', track: 'railroad', numerals: 'california', ink: 'lume' },
    markers: { shape: 'none', finish: 'lume' },
    hands: { shape: 'sword', finish: 'lume', frame: 'steel', seconds: 'centre', needle: 'steel' },
    lume: 'green',
    movement: 'none',
    glass: 0.5,
  },
  {
    hour: 22,
    name: 'Pilot',
    about: 'a pilot’s minutes ring',
    case: { profile: 'flat', metal: 'steel' },
    dial: { kind: 'solid', ground: 'matteBlack', finish: 'grain', track: 'ticks', numerals: 'pilot', ink: 'lume' },
    markers: { shape: 'none', finish: 'lume' },
    hands: { shape: 'sword', finish: 'lume', frame: 'black', seconds: 'centre', needle: 'white' },
    lume: 'ice',
    movement: 'none',
    glass: 0.5,
  },
  {
    hour: 23,
    name: 'Onyx',
    about: 'black gloss and twelve dots',
    case: { profile: 'thin', metal: 'roseGold' },
    dial: { kind: 'solid', ground: 'glossBlack', finish: 'none', track: 'none', numerals: 'none', ink: 'gilt' },
    markers: { shape: 'dots', finish: 'roseGold' },
    hands: { shape: 'dauphine', finish: 'roseGold', seconds: 'centre', needle: 'roseGold' },
    movement: 'none',
    glass: 0.6,
  },
];

// ---------- choosing one ----------

// The style for an hour of the day. Anything that is not a whole hour from 0
// to 23 is folded into the day, so 24 is midnight and -1 is eleven at night.
export function styleForHour(hour) {
  const whole = Math.floor(Number(hour));
  if (!Number.isFinite(whole)) return STYLES[17];
  return STYLES[((whole % 24) + 24) % 24];
}

// `?clock=N` in the page address forces a style, so each can be looked at.
// Returns the hour, or null when the address does not ask for one.
export function previewHour(search) {
  if (!search) return null;
  const match = /[?&]clock=(\d{1,2})(?:&|$)/.exec(String(search));
  if (!match) return null;
  const hour = Number(match[1]);
  return hour >= 0 && hour <= 23 ? hour : null;
}

// "5 PM" for 17, as the tooltip says it.
export function hourName(hour) {
  const whole = ((Math.floor(hour) % 24) + 24) % 24;
  const twelve = whole % 12 === 0 ? 12 : whole % 12;
  return `${twelve} ${whole < 12 ? 'AM' : 'PM'}`;
}
