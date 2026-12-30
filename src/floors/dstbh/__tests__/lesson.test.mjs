// node --test src/floors/dstbh/__tests__/lesson.test.mjs
//
// The first lesson on the lineage, the cue under the title that leads to it,
// and the room the wide canvas gives a step where there is little of it. The
// lesson listens to which step is selected and to nothing else, so it is
// walked here with the ids of the steps.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CALL_CHECKS, CYCLE_KINDS, RELEASES, ROLES } from '../facts.js';
import { LESSON, OPENING, advance, closing, coach } from '../lesson.js';
import { HARNESS_PARTS, ROWS, STEPS, layout, stepById } from '../steps.js';

const source = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const COUNTS = { steps: STEPS.length, roles: ROLES.length, cycles: CYCLE_KINDS, checks: CALL_CHECKS.length };

test('every step of the lesson is a step of the lineage, taken in the lineage’s own order', () => {
  assert.equal(LESSON.length, 4);
  const places = LESSON.map((entry) => STEPS.findIndex((step) => step.id === entry.step));
  places.forEach((place, index) => {
    assert.ok(place >= 0, `${LESSON[index].step} is a step`);
    if (index > 0) assert.ok(place > places[index - 1], 'further down the lineage than the one before');
  });
  // It starts at the first step, and is about the harness and the cycles that read it.
  assert.equal(places[0], 0);
  assert.equal(stepById(LESSON[1].step).parts, true, 'the second is the step that is a harness');
  assert.equal(stepById(LESSON[2].step).reads, true, 'the third is a cycle that reads it');
  assert.equal(stepById(LESSON[3].step).kind, 'decision');
});

test('only the step being asked for moves the lesson on, and it never goes back', () => {
  assert.equal(advance(0, 'harness'), 0, 'the step selected when the page opens is not the first one asked for');
  assert.equal(advance(0, 'url'), 1);
  assert.equal(advance(1, 'url'), 1);
  assert.equal(advance(1, 'crawl'), 1);
  assert.equal(advance(1, 'harness'), 2);
  assert.equal(advance(2, 'intake'), 3);
  assert.equal(advance(3, 'golive'), 3);
  assert.equal(advance(3, 'review'), 4);
  assert.equal(advance(4, 'url'), 4, 'done stays done');
  assert.equal(advance(99, 'url'), 4);
  assert.equal(advance(-2, 'url'), 1);
  assert.equal(advance(NaN, 'nope'), 0);
  // Walking the whole lineage with the arrow keys, first step to last, passes
  // every step it asks for in the order it asks. Walked backwards, it meets
  // only the first, at the very end.
  const forwards = ROWS.flat();
  assert.equal(forwards.reduce((reached, id) => advance(reached, id), 0), 4);
  assert.equal([...forwards].reverse().reduce((reached, id) => advance(reached, id), 0), 1);
});

test('the coach says what the last step showed and which to select next, and at the end only the closing', () => {
  const first = coach(0, 'graph');
  assert.deepEqual([first.step, first.total, first.notice, first.finished], [1, 4, null, false]);
  assert.equal(first.next.step, 'url');
  const third = coach(2, 'graph');
  assert.match(third.notice, /^A harness is what an agent works under\./);
  assert.equal(third.next.step, 'intake');
  const end = coach(4, 'graph');
  assert.deepEqual([end.step, end.next, end.finished], [null, null, true]);
  assert.match(end.notice, /never the person who asked/);
  for (const entry of LESSON) {
    for (const mode of ['graph', 'list']) {
      assert.ok(entry.notice(mode).split(/[.!?] /).length <= 4, `${entry.step}: a few short sentences`);
    }
    assert.ok(entry.ask.length < 50);
  }
});

test('the dotted line is spoken of only where it is drawn', () => {
  const said = (mode) => LESSON.map((entry) => entry.notice(mode)).join(' ');
  assert.match(said('graph'), /dotted line/);
  assert.equal(/dotted line/.test(said('list')), false);
  // Both say the thing itself.
  for (const mode of ['graph', 'list']) assert.match(said(mode), /a harness making a harness/);
  // What a step showed stays up while other steps are selected, so no line points at "this" step.
  for (const mode of ['graph', 'list']) assert.equal(/\bThis is\b|\bthis step\b|\bselected\b/i.test(said(mode)), false);
});

test('what the lesson says of the harness is what the floor lists in it', () => {
  const harness = LESSON.find((entry) => entry.step === 'harness').notice('graph');
  assert.match(harness, /ten parts/);
  assert.equal(HARNESS_PARTS.length, 10);
  const names = HARNESS_PARTS.map((part) => part.name.toLowerCase());
  for (const [word, part] of [
    ['knowledge', 'knowledge'],
    ['checks', 'check profile'],
    ['allowlists', 'tool and network allowlists'],
    ['budget', 'budget'],
    ['risk rules', 'risk rules'],
  ]) {
    assert.ok(harness.includes(word), `the lesson names ${word}`);
    assert.ok(names.includes(part), `and ${part} is one of the ten`);
  }
  // The first and last steps are told as the lineage tells them.
  assert.match(stepById('url').summary, /only read, never changed/);
  assert.match(LESSON[0].notice('list'), /only read, never changed/);
  assert.match(stepById('review').summary, /Never the person who asked/);
});

test('the closing is the tip of the iceberg, counted in the floor’s own figures', () => {
  const text = closing(COUNTS);
  assert.equal(text, 'That is the simple version: 4 of the 15 steps, for one site. Behind them are 11 roles, 13 kinds of cycle and 5 checks before every call to a model.');
  assert.match(OPENING, /four steps/);
  const view = source('LineageView.jsx');
  assert.match(view, /steps: STEPS\.length,\s*roles: ROLES\.length,\s*cycles: CYCLE_KINDS,\s*checks: CALL_CHECKS\.length,/);
  // It points on to the Docs tab of this floor, where those are set out.
  assert.match(view, /className="ds-textlink ds-coach-on" onClick=\{\(\) => onTab && onTab\('docs'\)\}/);
  const docs = source('DocsView.jsx');
  assert.match(docs, /Every model call passes five checks/);
  assert.match(docs, /There are eleven roles and four tiers/);
  assert.match(source('Dstbh.jsx'), /<LineageView walk=\{walk\} onTab=\{openTab\} lesson=\{lesson\} onLesson=\{setLesson\} \/>/);
});

test('the three things under the title are said elsewhere on the floor, and the settled lines hold', () => {
  const page = source('Dstbh.jsx');
  const point = /<p className="ds-point">([\s\S]*?)<\/p>/.exec(page);
  assert.ok(point);
  const said = point[1].replace(/\s+/g, ' ');
  assert.match(said, /<b>\{RELEASES\.total\} releases<\/b> in under a month\./);
  assert.equal(RELEASES.total, 14);
  assert.match(page, /lede: 'Fourteen releases in under a month\.'/);
  assert.match(said, /<b>One harness<\/b> for every site it looks after\./);
  assert.match(page, /It makes a harness for every site it looks after/);
  assert.match(said, /<b>Nobody<\/b> approves their own request\./);
  assert.match(source('DocsView.jsx'), /<h3>Nobody approves their own request<\/h3>/);
  assert.equal(/\d/.test(said.replace(/\{[^}]*\}/g, '')), false, 'no figure is typed in');
  // The name is never spelled out, no employer is named, nothing private is linked.
  const added = [page, source('LineageCue.jsx'), source('lesson.js'), source('LineageView.jsx')].join('\n');
  for (const never of [/CHRH/i, /fifty-?five/i, /stands for/i, /short for/i, /github\.com/i, /href=/]) {
    assert.equal(never.test(added), false, `${never} does not appear`);
  }
});

test('the cue is a real button that walks down to the lineage, and holds still when asked to', () => {
  const cue = source('LineageCue.jsx');
  assert.match(cue, /<button type="button" className="ds-deep" onClick=\{onWalk\} onPointerEnter=\{pointed\} onFocus=\{again\}>/);
  // Its picture is the lineage's own first row, and its count the lineage's own.
  assert.match(cue, /STEPS\.filter\(\(step\) => step\.stage === 'onboard'\)/);
  assert.match(cue, /\{STEPS\.length\} steps, from a URL to a roll back\./);
  assert.equal(STEPS[0].id, 'url');
  assert.equal(STEPS[STEPS.length - 1].id, 'rollback');
  assert.match(source('Dstbh.jsx'), /<LineageCue onWalk=\{\(\) => setWalk\(\(count\) => count \+ 1\)\} \/>/);
  const view = source('LineageView.jsx');
  const walk = /const walked = useRef\(walk\);\s*useEffect\(\(\) => \{([\s\S]*?)\}, \[walk\]\);/.exec(view);
  assert.ok(walk, 'only a new press walks');
  assert.match(walk[1], /if \(walk === walked\.current\) return;/);
  assert.match(walk[1], /scrollRoomTo\(section\.current/);
  assert.match(walk[1], /focus\(\{ preventScroll: true \}\)/);
  const css = source('dstbh.css');
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /\.ds-deep-step,\s*\.ds-deep-part,\s*\.ds-deep-reads,\s*\.ds-coach-turn,\s*\.ds-node\[data-next\]::after \{\s*animation: none;/);
  assert.equal(/ds-deep[^;{]*infinite/.test(css), false, 'nothing about the cue repeats for ever');
  // Nor does it play while the page is only seen through the cab's doors.
  assert.match(cue, /className="ds-deep-art"\s+data-still=\{active \? undefined : ''\}/);
  assert.match(css, /\.ds-deep-art\[data-still\] \* \{\s*animation: none;/);
  assert.equal(/ds-next[^;{]*infinite/.test(css), false, 'nor does the mark on the step being asked for');
});

test('five steps abreast keep their width on a narrow canvas, and stay inside it', () => {
  assert.equal(layout(700).fit, 'snug');
  assert.equal(layout(779).fit, 'snug');
  assert.equal(layout(780).fit, 'close');
  assert.equal(layout(899).fit, 'close');
  assert.equal(layout(900).fit, 'roomy');
  assert.equal(layout(1200).fit, 'roomy');
  // At the narrowest the canvas is drawn at, a step is wide enough for its tag.
  assert.ok(layout(700).boxes.url.width >= 120, `${layout(700).boxes.url.width}px`);
  // A wide canvas is laid out as it always was.
  const wide = layout(1000);
  assert.deepEqual([wide.groups.onboard.x, wide.boxes.url.x, wide.inset], [16, 30, 14]);
  for (const width of [700, 709, 756, 780, 852, 900, 1034, 1150]) {
    const plan = layout(width);
    const boxes = Object.values(plan.boxes);
    assert.equal(boxes.length, STEPS.length);
    for (const box of boxes) {
      assert.ok(box.x >= plan.groups.onboard.x + plan.inset - 1, `${width}: a step starts inside its group`);
      assert.ok(box.x + box.width <= width - plan.groups.onboard.x - plan.inset + 1, `${width}: and ends inside it`);
      assert.ok(box.y + box.height <= plan.height);
    }
    // Steps in a row never touch: there is always the gap the arrows are drawn in.
    ROWS.forEach((row) => {
      for (let at = 1; at < row.length; at += 1) {
        const before = plan.boxes[row[at - 1]];
        assert.ok(plan.boxes[row[at]].x - (before.x + before.width) >= plan.gap - 2, `${width}: ${row[at]}`);
      }
    });
  }
});

test('the panel goes beside the canvas only where the graph still fits beside it', () => {
  const css = source('dstbh.css');
  const view = source('LineageView.jsx');
  const graphMin = Number(/const GRAPH_MIN = (\d+);/.exec(view)[1]);
  const beside = [...css.matchAll(/@media \(min-width: (\d+)px\) \{\s*\.ds-lineage\[data-mode='graph'\]/g)].map((found) => Number(found[1]));
  assert.equal(beside.length, 2, 'the columns and the panel’s border change together');
  assert.equal(beside[0], beside[1]);
  // What is left for the canvas at that width: the page less its gutters at
  // their widest, the lineage's two borders and the panel, with a scrollbar's
  // width to spare. Less than the graph needs, and the lineage would be drawn
  // as a list, whose canvas is wide enough for the graph, and so on in turns.
  const rem = 16;
  const panel = Number(/grid-template-columns: minmax\(0, 1fr\) ([\d.]+)rem;/.exec(css)[1]) * rem;
  const gutter = Number(/--ds-gutter: clamp\([^)]*, ([\d.]+)rem\);/.exec(css)[1]) * rem;
  const scrollbar = 17;
  assert.ok(beside[0] - scrollbar - 2 * gutter - 2 - panel >= graphMin, `${beside[0]}px leaves ${beside[0] - scrollbar - 2 * gutter - 2 - panel}px for a canvas that needs ${graphMin}px`);
});
