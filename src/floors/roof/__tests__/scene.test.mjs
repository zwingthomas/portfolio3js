// The roof's scene, run without a browser: three.js does the same arithmetic in
// Node, and the few things the scene asks of the page (the sky's window, the
// list of names Sky.jsx writes) are stood in for here. Nothing is drawn; what
// is checked is where the scene puts each name and which names it leaves up.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { devicePixelRatio: 2 };
globalThis.document = { fonts: null };
globalThis.ResizeObserver = class {
  observe() {}
  disconnect() {}
};

const { PerspectiveCamera, Scene, Color } = await import('three');
const { default: figure } = await import('../scene.js');
const { chartOf } = await import('../sky.js');

// A list item as Sky.jsx writes it: marked data-named when its name is always
// up, holding a name of a given size.
function nameOf(star, [width, height]) {
  const attributes = new Map(star.named ? [['data-named', 'true']] : []);
  const tag = { offsetWidth: width, offsetHeight: height, style: {} };
  return {
    star,
    tag,
    dataset: { star: star.id },
    style: {},
    querySelector: () => tag,
    hasAttribute: (name) => attributes.has(name),
    getAttribute: (name) => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, String(value)),
    removeAttribute: (name) => attributes.delete(name),
  };
}

// The scene on a stage of a given size, with the sky's window at `frame`.
function sky({ chart, stage, frame, size, inside = true }) {
  const names = chart.stars.map((star) => nameOf(star, size(star)));
  const window = { offsetWidth: frame.width, offsetHeight: frame.height, offsetLeft: frame.left, offsetTop: frame.top };
  const hero = { querySelector: () => window };
  window.offsetParent = hero;
  const host = {
    closest: () => hero,
    parentElement: { querySelectorAll: () => names },
    getBoundingClientRect: () => ({ width: stage.width * (inside ? 1 : 0.31) }),
  };
  const measured = { width: stage.width, height: stage.height, dpr: 2, aspect: stage.width / stage.height };
  const scene = figure({
    scene: new Scene(),
    camera: new PerspectiveCamera(32, measured.aspect, 0.1, 400),
    host,
    size: measured,
    pointer: { x: 0, y: 0 },
    color: () => new Color(1, 1, 1),
    params: { chart, focus: null, held: false, inside },
    invalidate() {},
  });
  scene.resize(measured);
  return { scene, names, chart, inside, narrow: stage.width < 640 };
}

const numbers = (text) => (text.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);

// Where a name is on the stage, from the two transforms the scene wrote.
function boxOf(name) {
  const [x, y, , grow] = numbers(name.style.transform);
  const [dx, dy] = numbers(name.tag.style.transform);
  return { name, left: x + dx * grow, top: y + dy * grow, right: x + (dx + name.tag.offsetWidth) * grow, bottom: y + (dy + name.tag.offsetHeight) * grow };
}

// The names a visitor sees without touching anything: the stylesheet shows a
// name for data-named (on a narrow stage, of the notes, only the newest), and
// for the star being looked at.
function up(view, focus = null) {
  return view.names.filter((name) => name.star.id === focus || (name.hasAttribute('data-named') && (name.star.kind === 'fixed' || !view.narrow || name.star.newest)));
}

function overlapping(boxes) {
  const pairs = [];
  for (let a = 0; a < boxes.length; a += 1) {
    for (let b = a + 1; b < boxes.length; b += 1) {
      const across = Math.min(boxes[a].right, boxes[b].right) - Math.max(boxes[a].left, boxes[b].left);
      const down = Math.min(boxes[a].bottom, boxes[b].bottom) - Math.max(boxes[a].top, boxes[b].top);
      if (across > 0.5 && down > 0.5) pairs.push(`${boxes[a].name.star.id} over ${boxes[b].name.star.id}`);
    }
  }
  return pairs;
}

const laptop = { stage: { width: 1440, height: 900 }, frame: { left: 144, top: 72, width: 1152, height: 514 } };
const phone = { stage: { width: 390, height: 1100 }, frame: { left: 20, top: 64, width: 350, height: 388 } };

// ---------- the journal as it is today: nothing moves ----------

// One note steering by the second of two works, and names of about the size
// the page gives them. The numbers were written down from the scene as it was
// before names could be taken down.
const today = chartOf([{ slug: 'what-a-loop-is-for', steers: ['fisher-why-k'] }], [{ id: 'land-dark-enlightenment' }, { id: 'fisher-why-k' }]);
const todaySizes = { 'note:what-a-loop-is-for': [168, 43], 'fixed:land-dark-enlightenment': [196, 43], 'fixed:fisher-why-k': [92, 43] };
const BEFORE = {
  laptop: {
    still: [
      ['translate3d(645.8px, 297.5px, 0) scale(1.000)', 'translate(-183.0px, -21.5px)'],
      ['translate3d(522.6px, 421.6px, 0) scale(1.000)', 'translate(20.0px, -21.5px)'],
      ['translate3d(905.7px, 387.1px, 0) scale(1.000)', 'translate(19.1px, -1.1px)'],
    ],
    turned: [
      ['translate3d(643.8px, 302.8px, 0) scale(1.000)', 'translate(-183.0px, -21.5px)'],
      ['translate3d(529.5px, 435.1px, 0) scale(1.000)', 'translate(20.0px, -21.5px)'],
      ['translate3d(909.3px, 374.0px, 0) scale(1.000)', 'translate(19.5px, -5.9px)'],
    ],
    looked: [
      ['translate3d(643.8px, 302.9px, 0) scale(1.000)', 'translate(-183.0px, -21.5px)'],
      ['translate3d(529.7px, 435.5px, 0) scale(1.000)', 'translate(20.0px, -21.5px)'],
      ['translate3d(909.4px, 373.7px, 0) scale(1.000)', 'translate(19.5px, -6.1px)'],
    ],
  },
  phone: {
    still: [
      ['translate3d(147.7px, 237.9px, 0) scale(1.000)', 'translate(-84.0px, -58.0px)'],
      ['translate3d(69.2px, 317.0px, 0) scale(1.000)', 'translate(20.0px, -21.5px)'],
      ['translate3d(313.3px, 295.0px, 0) scale(1.000)', 'translate(-46.0px, -63.0px)'],
    ],
    turned: [
      ['translate3d(146.5px, 241.3px, 0) scale(1.000)', 'translate(-84.0px, -58.0px)'],
      ['translate3d(73.6px, 325.6px, 0) scale(1.000)', 'translate(20.0px, -21.5px)'],
      ['translate3d(315.6px, 286.7px, 0) scale(1.000)', 'translate(-46.0px, -63.0px)'],
    ],
    looked: [
      ['translate3d(146.4px, 241.4px, 0) scale(1.000)', 'translate(-84.0px, -58.0px)'],
      ['translate3d(73.8px, 325.8px, 0) scale(1.000)', 'translate(20.0px, -21.5px)'],
      ['translate3d(315.7px, 286.5px, 0) scale(1.000)', 'translate(-46.0px, -63.0px)'],
    ],
  },
  // Seen through the cab's doors, where the page is shown small and the names are drawn larger.
  doors: {
    still: [
      ['translate3d(645.8px, 297.5px, 0) scale(1.904)', 'translate(-183.0px, -21.5px)'],
      ['translate3d(522.6px, 421.6px, 0) scale(1.904)', 'translate(-216.0px, -21.5px)'],
      ['translate3d(905.7px, 387.1px, 0) scale(1.904)', 'translate(19.1px, -1.1px)'],
    ],
    turned: [
      ['translate3d(643.8px, 302.8px, 0) scale(1.904)', 'translate(-183.0px, -21.5px)'],
      ['translate3d(529.5px, 435.1px, 0) scale(1.904)', 'translate(-216.0px, -21.5px)'],
      ['translate3d(909.3px, 374.0px, 0) scale(1.904)', 'translate(19.5px, -5.9px)'],
    ],
    looked: [
      ['translate3d(643.8px, 302.9px, 0) scale(1.904)', 'translate(-183.0px, -21.5px)'],
      ['translate3d(529.7px, 435.5px, 0) scale(1.904)', 'translate(-216.0px, -21.5px)'],
      ['translate3d(909.4px, 373.7px, 0) scale(1.904)', 'translate(19.5px, -6.1px)'],
    ],
  },
};

test('today’s sky is placed exactly as it was: every name up, each where it stood', () => {
  const cases = { laptop: { ...laptop }, phone: { ...phone }, doors: { ...laptop, inside: false } };
  for (const [which, layout] of Object.entries(cases)) {
    const view = sky({ chart: today, size: (star) => todaySizes[star.id], ...layout });
    const check = (moment) => {
      view.names.forEach((name, at) => {
        const [star, label] = BEFORE[which][moment][at];
        const where = `${which}, ${moment}, ${name.star.id}`;
        numbers(name.style.transform).forEach((value, n) => assert.ok(Math.abs(value - numbers(star)[n]) < 0.15, `${where}: star at ${name.style.transform}, was ${star}`));
        numbers(name.tag.style.transform).forEach((value, n) => assert.ok(Math.abs(value - numbers(label)[n]) < 0.15, `${where}: name at ${name.tag.style.transform}, was ${label}`));
        assert.ok(name.hasAttribute('data-named'), `${where}: its name was taken down`);
      });
    };
    // One frame drawn on its own, as it is with motion turned off.
    view.scene.update(60, 0);
    check('still');
    let time = 60;
    for (let frame = 0; frame < 600; frame += 1) {
      time += 1 / 60;
      view.scene.update(time, 1 / 60);
    }
    check('turned');
    view.scene.setParams({ chart: today, focus: 'note:what-a-loop-is-for', held: true, inside: view.inside });
    for (let frame = 0; frame < 60; frame += 1) {
      time += 1 / 60;
      view.scene.update(time, 1 / 60);
    }
    check('looked');
    view.scene.dispose();
  }
});

// ---------- a shelf that has grown ----------

const shelf = (count) => Array.from({ length: count }, (unused, at) => ({ id: `work-${at}` }));
const notes = (count, works) => Array.from({ length: count }, (unused, at) => ({ slug: `note-${count - at}`, steers: [`work-${(count - at) % works}`] }));
const crowded = () => sky({ chart: chartOf(notes(3, 8), shelf(8)), ...phone, size: (star) => (star.kind === 'fixed' ? [150, 40] : [160, 40]) });

// Lets the sky turn for `seconds`, stopping every so often to look at it the
// way a single drawn frame shows it: every name at rest where it belongs.
function watch(view, seconds, look, focus = null) {
  let time = 0;
  for (let step = 0; step < seconds * 20; step += 1) {
    time += 0.05;
    view.scene.update(time, 0.05);
    if (step % 10) continue;
    view.scene.update(time, 0);
    look(up(view, focus), time);
  }
  return time;
}

test('on a phone with eight works, no two names that are up lie over each other', () => {
  const view = crowded();
  const always = view.names.filter((name) => name.star.kind === 'fixed' || name.star.newest);
  let fewest = always.length;
  watch(view, 120, (shown, time) => {
    assert.deepEqual(overlapping(shown.map(boxOf)), [], `at ${time.toFixed(1)} s`);
    fewest = Math.min(fewest, shown.length);
    // The works are placed first, so the first of them always has room.
    assert.ok(shown.some((name) => name.star.id === 'fixed:work-0'));
  });
  assert.ok(fewest < always.length, 'nothing was ever taken down, so this sky was not crowded after all');
  assert.ok(fewest >= 2, 'nearly every name was taken down');
  view.scene.dispose();
});

test('a name that was taken down comes up for the star being looked at, and what is in its way goes down', () => {
  const view = crowded();
  let time = 0;
  let down = null;
  for (let step = 0; step < 4000 && !down; step += 1) {
    time += 0.05;
    view.scene.update(time, 0.05);
    view.scene.update(time, 0);
    down = view.names.find((name) => name.star.kind === 'fixed' && !name.hasAttribute('data-named')) || null;
  }
  assert.ok(down, 'no work ever lost its name');
  view.scene.setParams({ chart: view.chart, focus: down.star.id, held: true, inside: true });
  view.scene.update(time, 0);
  assert.ok(down.hasAttribute('data-named'), 'the star being looked at has no name');
  const shown = up(view, down.star.id);
  assert.ok(shown.includes(down));
  assert.deepEqual(overlapping(shown.map(boxOf)), []);
  // Looking away gives the others their room back.
  view.scene.setParams({ chart: view.chart, focus: null, held: false, inside: true });
  view.scene.update(time, 0);
  assert.deepEqual(overlapping(up(view).map(boxOf)), []);
  view.scene.dispose();
});

test('every name is handed back as Sky.jsx wrote it: on dispose, and before the list is read again', () => {
  const view = crowded();
  const marked = view.names.filter((name) => name.star.named);
  const allMarked = () => marked.every((name) => name.hasAttribute('data-named'));
  const turnUntilCrowded = () => {
    let time = 0;
    for (let step = 0; step < 4000 && allMarked(); step += 1) {
      time += 0.05;
      view.scene.update(time, 0.05);
    }
    assert.ok(!allMarked(), 'nothing was taken down');
  };
  turnUntilCrowded();
  // A new chart: the scene reads the list of names off the page again.
  view.scene.setParams({ chart: chartOf(notes(3, 8), shelf(8)), focus: null, held: false, inside: true });
  assert.ok(allMarked(), 'a name was still down when the list was read again');
  turnUntilCrowded();
  view.scene.dispose();
  assert.ok(allMarked(), 'a name was left down after the scene was disposed of');
  for (const name of view.names) assert.deepEqual([name.style.transform, name.tag.style.transform], ['', '']);
  // A name that was never marked is not given the mark.
  assert.ok(view.names.filter((name) => !name.star.named).every((name) => !name.hasAttribute('data-named')));
});

test('with room for every name, none is taken down', () => {
  const view = sky({ chart: chartOf(notes(3, 4), shelf(4)), ...laptop, size: (star) => (star.kind === 'fixed' ? [190, 44] : [200, 44]) });
  const marked = view.names.filter((name) => name.star.named);
  watch(view, 60, (shown, time) => {
    assert.equal(shown.length, marked.length, `at ${time.toFixed(1)} s`);
    assert.deepEqual(overlapping(shown.map(boxOf)), []);
  });
  view.scene.dispose();
});
