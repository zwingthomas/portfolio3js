import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CASES,
  DIALS,
  FINISHES,
  GROUNDS,
  HANDS,
  HAND_FINISHES,
  INKS,
  LUME,
  LUMES,
  MARKERS,
  MARKER_FINISHES,
  METALS,
  MOVEMENTS,
  NEEDLES,
  NUMERALS,
  SECONDS,
  STYLES,
  TRACKS,
  hourName,
  previewHour,
  styleForHour,
} from '../clockStyles.js';
import { FACE, OPENING, at, darkDial, layoutFor } from '../clockLayout.js';
import { REFERENCE_NEW_MOON, SYNODIC_MONTH, moonPhase, siderealTurn } from '../clockSky.js';
import { NORTHERN_STARS, STAR_LIMIT } from '../clockStars.js';

// ---------- the table ----------

test('there is a clock for every hour of the day, in order', () => {
  assert.equal(STYLES.length, 24);
  STYLES.forEach((style, hour) => assert.equal(style.hour, hour, `${style.name} is filed under its own hour`));
});

test('every clock has its own name, and a few words to say what it is', () => {
  const names = STYLES.map((style) => style.name);
  assert.equal(new Set(names).size, 24);
  for (const style of STYLES) {
    assert.ok(style.name.length >= 3 && style.name.length <= 24, `${style.name} is a short name`);
    assert.ok(typeof style.about === 'string' && style.about.length > 5, `${style.name} says what it is`);
    assert.ok(style.about.split(' ').length <= 8, `${style.name} says it in a few words`);
  }
});

test('every clock names only parts the kit has', () => {
  for (const style of STYLES) {
    const where = `${style.hour} ${style.name}`;
    assert.ok(CASES.includes(style.case.profile), `${where}: case profile`);
    assert.ok(METALS.includes(style.case.metal), `${where}: case metal`);
    assert.ok(DIALS.includes(style.dial.kind), `${where}: dial kind`);
    assert.ok(MARKERS.includes(style.markers.shape), `${where}: marker shape`);
    assert.ok(MARKER_FINISHES.includes(style.markers.finish), `${where}: marker finish`);
    assert.ok(HANDS.includes(style.hands.shape), `${where}: hand shape`);
    assert.ok(HAND_FINISHES.includes(style.hands.finish), `${where}: hand finish`);
    assert.ok(SECONDS.includes(style.hands.seconds), `${where}: seconds`);
    if (style.hands.seconds === 'centre') assert.ok(NEEDLES.includes(style.hands.needle), `${where}: seconds needle`);
    if (style.hands.finish === 'lume') assert.ok(METALS.includes(style.hands.frame), `${where}: the frame of a luminous hand`);
    if (style.markers.finish === 'lume' && style.markers.shape !== 'none') assert.ok(METALS.includes(style.markers.frame), `${where}: the frame of a luminous marker`);
    assert.ok(MOVEMENTS.includes(style.movement), `${where}: movement`);
    assert.ok(typeof style.glass === 'number' && style.glass > 0 && style.glass <= 1, `${where}: glass`);
  }
});

test('a solid or open-heart dial has a ground, a finish and its printing', () => {
  for (const style of STYLES.filter((entry) => entry.dial.kind !== 'skeleton')) {
    const where = `${style.hour} ${style.name}`;
    assert.ok(GROUNDS.includes(style.dial.ground), `${where}: ground`);
    assert.ok(FINISHES.includes(style.dial.finish), `${where}: finish`);
    assert.ok(TRACKS.includes(style.dial.track), `${where}: minute track`);
    assert.ok(NUMERALS.includes(style.dial.numerals), `${where}: numerals`);
    assert.ok(INKS.includes(style.dial.ink), `${where}: ink`);
  }
});

test('a dial that shows the movement has one, and a solid dial has none', () => {
  for (const style of STYLES) {
    const open = style.dial.kind !== 'solid';
    assert.equal(style.movement !== 'none', open, `${style.hour} ${style.name}`);
    if (style.dial.kind === 'skeleton') {
      assert.ok(style.dial.inner > 0.5 && style.dial.inner < OPENING, `${style.name}: the chapter ring has an inner edge`);
    }
    if (style.dial.kind === 'heart') {
      const { window } = style.dial;
      assert.ok(window && window.radius > 0.1 && window.reach + window.radius < 0.8, `${style.name}: the window sits inside the numerals`);
    }
  }
});

test('anything luminous says what colour it glows', () => {
  for (const style of STYLES) {
    const luminous = style.hands.finish === 'lume' || style.markers.finish === 'lume' || style.dial.ink === 'lume';
    if (luminous) assert.ok(LUMES.includes(style.lume), `${style.hour} ${style.name} names its lume`);
  }
  for (const name of LUMES) {
    assert.match(LUME[name].paint, /^#[0-9a-f]{6}$/);
    assert.match(LUME[name].glow, /^#[0-9a-f]{6}$/);
    assert.ok(LUME[name].power > 0);
  }
});

test('nothing on a dial is for show: every subdial has a hand to work it', () => {
  for (const style of STYLES) {
    const plan = layoutFor(style);
    assert.equal(Boolean(plan.sub), style.hands.seconds === 'sub', `${style.name}: a seconds ring only where a small seconds hand runs`);
    assert.equal(Boolean(plan.top), style.hands.hours === 'sub', `${style.name}: an hours ring only on a regulator`);
    if (plan.sub) assert.ok(Math.hypot(plan.sub.x, plan.sub.y) + plan.sub.radius < plan.track.inner, `${style.name}: the seconds dial clears the minute track`);
  }
});

test('the brass skeleton clock, the one for five in the afternoon, is as it was built', () => {
  const style = STYLES[17];
  assert.equal(style.name, 'Skeleton brass');
  assert.deepEqual(style.case, { profile: 'stepped', metal: 'brass', coin: true });
  assert.deepEqual(style.dial, { kind: 'skeleton', ring: 'champagne', inner: 0.72 });
  assert.deepEqual(style.hands, { shape: 'dauphine', finish: 'blued', seconds: 'centre', needle: 'vermilion' });
  assert.equal(style.movement, 'brass');
  assert.equal(style.glass, 1);
  const plan = layoutFor(style);
  assert.deepEqual([plan.hour.length, plan.minute.length, plan.second.length], [0.44, 0.69, 0.8]);
  assert.deepEqual([plan.hour.z, plan.minute.z, plan.second.z, plan.cap.z], [0.066, 0.1, 0.134, 0.14]);
  assert.equal(darkDial(style), false);
});

test('the day keeps its arc: dark and luminous at night, pale by day', () => {
  const night = [21, 22, 23, 0, 1, 2, 3];
  for (const hour of night) assert.ok(darkDial(STYLES[hour]), `${STYLES[hour].name} is a dark dial`);
  const morning = [4, 5, 6, 8, 9, 10];
  for (const hour of morning) assert.equal(darkDial(STYLES[hour]), false, `${STYLES[hour].name} is a pale dial`);
});

// ---------- choosing a clock ----------

test('the hour picks the clock', () => {
  for (let hour = 0; hour < 24; hour += 1) assert.equal(styleForHour(hour).hour, hour);
  assert.equal(styleForHour(17).name, 'Skeleton brass');
  assert.equal(styleForHour(17.99).hour, 17, 'the clock stays until the hour turns');
  assert.equal(styleForHour(24).hour, 0, 'midnight comes round');
  assert.equal(styleForHour(-1).hour, 23);
  assert.equal(styleForHour('6').hour, 6);
  assert.equal(styleForHour(undefined).hour, 17, 'without an hour, the brass skeleton');
  assert.equal(styleForHour(NaN).hour, 17);
});

test('?clock=N in the address forces a style, and nothing else does', () => {
  assert.equal(previewHour('?clock=6'), 6);
  assert.equal(previewHour('?clock=0'), 0);
  assert.equal(previewHour('?clock=23'), 23);
  assert.equal(previewHour('?a=1&clock=12&b=2'), 12);
  assert.equal(previewHour(''), null);
  assert.equal(previewHour(undefined), null);
  assert.equal(previewHour('?clock=24'), null);
  assert.equal(previewHour('?clock=-1'), null);
  assert.equal(previewHour('?clock=six'), null);
  assert.equal(previewHour('?clock=6pm'), null);
  assert.equal(previewHour('?clockwise=6'), null);
  assert.equal(previewHour('?myclock=6'), null);
});

test('an hour is named the way the tooltip says it', () => {
  assert.equal(hourName(0), '12 AM');
  assert.equal(hourName(5), '5 AM');
  assert.equal(hourName(12), '12 PM');
  assert.equal(hourName(17), '5 PM');
  assert.equal(hourName(23), '11 PM');
});

// ---------- where things go ----------

test('clock positions run clockwise from twelve', () => {
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is ${b}`);
  close(at(12, 1).x, 0);
  close(at(12, 1).y, 1);
  close(at(3, 1).x, 1);
  close(at(6, 0.5).y, -0.5);
  close(at(9, 1).x, -1);
  assert.ok(OPENING < FACE, 'the dial runs a little under the case');
});

// ---------- the Moon ----------

// How far two phases are apart, as a share of the month, the short way round.
const apart = (a, b) => Math.abs(((a - b + 1.5) % 1) - 0.5);
// Three hours, as a share of the month.
const HOURS3 = 3 / 24 / SYNODIC_MONTH;

test('the Moon is new at a solar eclipse and full at a lunar one', () => {
  // The total solar eclipses of 21 August 2017 and 8 April 2024.
  assert.ok(apart(moonPhase(new Date('2017-08-21T18:30:00Z')).turn, 0) < HOURS3);
  assert.ok(apart(moonPhase(new Date('2024-04-08T18:21:00Z')).turn, 0) < HOURS3);
  // The total lunar eclipses of 8 November 2022 and 14 March 2025.
  assert.ok(apart(moonPhase(new Date('2022-11-08T11:02:00Z')).turn, 0.5) < HOURS3);
  assert.ok(apart(moonPhase(new Date('2025-03-14T06:55:00Z')).turn, 0.5) < HOURS3);
});

test('the Moon is right at the new moon of 6 January 2000 and at the quarters', () => {
  // The new moon of 2000 January 6, 18:14 UTC: four hours after the mean new
  // moon the count starts from, which is what the periodic terms are for.
  assert.equal(new Date(REFERENCE_NEW_MOON).toISOString(), '2000-01-06T14:20:37.000Z');
  assert.ok(apart(moonPhase(new Date('2000-01-06T18:14:00Z')).turn, 0) < HOURS3);
  // First quarter on 15 April 2024 at 19:13 UTC, last on 2 April at 03:15.
  const first = moonPhase(new Date('2024-04-15T19:13:00Z'));
  const last = moonPhase(new Date('2024-04-02T03:15:00Z'));
  assert.ok(apart(first.turn, 0.25) < HOURS3);
  assert.ok(apart(last.turn, 0.75) < HOURS3);
  assert.ok(Math.abs(first.lit - 0.5) < 0.02 && Math.abs(last.lit - 0.5) < 0.02, 'half the disc is lit at a quarter');
});

test('the Moon waxes and wanes through a month', () => {
  const start = new Date('2026-12-09T00:52:00Z').getTime(); // the new moon of December 2026
  assert.ok(apart(moonPhase(new Date(start)).turn, 0) < HOURS3);
  let previous = 0;
  for (let day = 1; day <= 28; day += 1) {
    const now = moonPhase(new Date(start + day * 86400000));
    assert.ok(now.turn > previous, `the phase moves on, day ${day}`);
    assert.ok(now.lit >= 0 && now.lit <= 1);
    assert.ok(Math.abs(now.age - day) < 1.2, `the age is about ${day} days`);
    previous = now.turn;
  }
  assert.ok(moonPhase(new Date('2026-12-24T01:28:00Z')).lit > 0.995, 'full on Christmas Eve 2026');
});

// ---------- the stars ----------

test('the stars turn once in a sidereal day', () => {
  // Greenwich mean sidereal time at the start of the year 2000 epoch.
  const epoch = new Date('2000-01-01T12:00:00Z');
  assert.ok(Math.abs(siderealTurn(epoch) * 24 - 18.697374558) < 1e-6);
  // A sidereal day later the same stars are overhead.
  const day = 86164.0905 * 1000;
  const later = new Date(epoch.getTime() + day);
  assert.ok(apart(siderealTurn(later), siderealTurn(epoch)) < 1e-6);
  // Going west, the stars come later: 15 degrees is an hour.
  assert.ok(Math.abs(apart(siderealTurn(epoch, -15), siderealTurn(epoch)) - 1 / 24) < 1e-9);
});

test('the star chart is the sky that never sets over Minnesota', () => {
  assert.equal(STAR_LIMIT, 45);
  assert.equal(NORTHERN_STARS.length, 91);
  for (const [ra, dec, magnitude] of NORTHERN_STARS) {
    assert.ok(ra >= 0 && ra < 24);
    assert.ok(dec >= STAR_LIMIT && dec <= 90);
    assert.ok(magnitude < 4.3);
  }
  // Polaris is within a degree of the pole, and the Plough is all there.
  const near = (ra, dec) => NORTHERN_STARS.some(([a, d]) => Math.abs(a - ra) < 0.02 && Math.abs(d - dec) < 0.05);
  assert.ok(NORTHERN_STARS.some(([, dec]) => dec > 89));
  [
    [11.062, 61.751], // Dubhe
    [11.031, 56.383], // Merak
    [11.897, 53.695], // Phecda
    [12.257, 57.033], // Megrez
    [12.9, 55.96], // Alioth
    [13.399, 54.925], // Mizar
    [13.792, 49.313], // Alkaid
  ].forEach(([ra, dec]) => assert.ok(near(ra, dec), `a star of the Plough at ${ra}h ${dec}°`));
});
