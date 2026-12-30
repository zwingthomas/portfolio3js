// node --test src/floors/traxii/__tests__/lesson.test.mjs
//
// The first lesson on the Runs tab, walked the way a visitor walks it, and
// the cue in the card's header that leads to it. The lesson only reads the
// run, so each path here is a run played with loop.js and nothing else.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIGURES, TABS } from '../data.js';
import { CLOSING, LESSON, OPENING, advance, coach } from '../lesson.js';
import { createRun, reduce, stepsFor } from '../loop.js';
import { CYCLE, trace } from '../trace.js';

const source = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const step = (run, times = 1) => {
  let next = run;
  for (let n = 0; n < times; n += 1) next = reduce(next, { type: 'step' });
  return next;
};
const press = (run, kind) => reduce(run, { type: 'fault', kind });
// The lesson as the page keeps it: how far it has got never goes back.
const follow = (runs) => runs.reduce((reached, run) => advance(reached, run), 0);

test('the lesson is four steps, each with something to try and something to notice', () => {
  assert.equal(LESSON.length, 4);
  const fresh = createRun();
  for (const entry of LESSON) {
    assert.equal(typeof entry.try(fresh), 'string');
    assert.ok(entry.try(fresh).length > 8 && entry.try(fresh).length < 90, `${entry.id}: one short thing to do`);
    assert.ok(entry.notice.split(/[.!?] /).length <= 3, `${entry.id}: no more than three sentences to read`);
    assert.equal(entry.done(fresh), false, `${entry.id} is not done before anything is pressed`);
  }
  assert.equal(advance(0, fresh), 0);
  assert.deepEqual(coach(0, fresh), { step: 1, total: 4, notice: null, try: 'Press Step.', finished: false });
});

test('a visitor who follows it is taken through one clean cycle and then one broken one', () => {
  let run = createRun();
  let reached = 0;
  const walk = (next) => {
    run = next;
    reached = advance(reached, run);
    return reached;
  };
  assert.equal(walk(step(run)), 1, 'one press: the supervisor has picked the task');
  assert.match(coach(reached, run).notice, /supervisor/);
  assert.equal(walk(step(run, 3)), 1, 'the agent is still working');
  assert.equal(walk(step(run)), 2, 'the agent has reported');
  assert.equal(run.log[run.log.length - 1].id, 'claim');
  assert.match(coach(reached, run).notice, /advice/);
  assert.equal(walk(step(run)), 2, 'the gate has run, and the cycle is not over');
  assert.equal(walk(step(run)), 3, 'the cycle is over');
  assert.equal(run.history[0].outcome, 'success');
  assert.match(coach(reached, run).notice, /ran the tests itself/);
  assert.match(coach(reached, run).try, /red button/);
  // Either red button does it.
  for (const kind of ['lie', 'kill']) {
    let broken = press(run, kind);
    assert.equal(advance(reached, broken), 3, 'arming a fault is not yet a failed cycle');
    broken = step(broken, 7);
    assert.equal(broken.attempts.length, 1);
    assert.equal(advance(reached, broken), 4, `${kind}: the lesson is done`);
    const end = coach(4, broken);
    assert.deepEqual([end.step, end.try, end.finished], [null, null, true]);
    assert.match(end.notice, /failed, and nothing bad landed/);
  }
});

test('left alone, a ride finishes and the lesson still waits for a cycle to be broken', () => {
  const done = reduce(createRun(), { type: 'finish' });
  assert.equal(done.status, 'Completed');
  assert.equal(advance(0, done), 3);
  // The red buttons are out of use on a finished ride, so the lesson says how to get them back.
  assert.match(coach(3, done).try, /press Reset/);
  assert.equal(/Reset/.test(coach(3, createRun()).try), false);
});

test('a cycle broken before the lesson asks for one finishes the lesson when it ends', () => {
  // The agent is killed in the very first cycle: it never reports.
  let run = step(press(createRun(), 'kill'), 5);
  assert.equal(run.log[run.log.length - 1].id, 'hang');
  assert.equal(advance(0, run), 1, 'an agent that went silent has not reported');
  run = step(run, 2);
  assert.equal(run.history[0].outcome, 'timeout');
  assert.equal(advance(0, run), 4);
  // What is then shown is true of a cycle that timed out, too.
  assert.match(coach(4, run).notice, /or its timer/);
  // A lie in the first cycle: reported, then failed.
  const lied = step(press(createRun(), 'lie'), 7);
  assert.equal(follow([step(press(createRun(), 'lie'), 5), lied]), 4);
});

test('what a step showed is said only while the ride on the page still shows it', () => {
  const broken = step(press(createRun(), 'lie'), 7);
  assert.match(coach(4, broken).notice, /That cycle failed/);
  // The same lesson, done, over a ride that has started afresh: only the closing is left to say.
  const fresh = coach(4, createRun());
  assert.deepEqual([fresh.notice, fresh.try, fresh.finished], [null, null, true]);
  // Part way through, after a Reset: no step of this ride has shown anything yet, and what to try still makes sense.
  const reset = reduce(step(createRun(), 5), { type: 'reset' });
  const middle = coach(2, reset);
  assert.equal(middle.notice, null);
  assert.equal(middle.try, 'Keep pressing Step to the end of the cycle.');
  assert.equal(coach(2, step(createRun(), 5)).try, 'Press Step twice more.');
  // An agent that went silent has not reported, so two presses are still what ends its cycle.
  const silent = step(press(createRun(), 'kill'), 5);
  assert.equal(coach(2, silent).try, 'Keep pressing Step to the end of the cycle.');
  assert.equal(step(silent, 2).history.length, 1);
});

test('the lesson never goes back, whatever is done to the ride', () => {
  const reset = reduce(step(createRun(), 7), { type: 'reset' });
  assert.equal(advance(3, reset), 3, 'a reset starts the ride again, not the lesson');
  assert.equal(advance(4, createRun()), 4);
  assert.equal(advance(99, createRun()), 4);
  assert.equal(advance(-3, createRun()), 0);
  assert.equal(advance(NaN, createRun()), 0);
  // Every state a visitor can reach moves it forward or leaves it.
  let seed = 7;
  const pick = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let game = 0; game < 200; game += 1) {
    let run = createRun();
    let reached = 0;
    for (let move = 0; move < 60; move += 1) {
      const roll = pick();
      if (roll < 0.7) run = step(run);
      else if (roll < 0.82) run = press(run, 'lie');
      else if (roll < 0.94) run = press(run, 'kill');
      else run = reduce(run, { type: 'reset' });
      const next = advance(reached, run);
      assert.ok(next >= reached && next <= LESSON.length);
      reached = next;
    }
  }
});

test('the lesson says what it is first, and ends by saying how much more there is', () => {
  assert.match(OPENING, /four steps/);
  assert.match(CLOSING.text, /^That is the first rung/);
  // What it points on to is on this floor: the Docs tab, with its sections on each of these.
  assert.match(CLOSING.link, /Docs/);
  assert.ok(TABS.some((tab) => tab.id === 'docs'));
  const docs = source('DocSection.jsx');
  for (const [said, section] of [
    [/agents in parallel/, '<h2>Parallel agents</h2>'],
    [/routes between model providers/, '<h2>Providers and routing</h2>'],
    [/tends its own board/, '<h2>The Director</h2>'],
    [/guards its own code/, '<h2>Self-modification</h2>'],
  ]) {
    assert.match(CLOSING.text, said);
    assert.ok(docs.includes(section), `the docs have ${section}`);
  }
  const runs = source('Runs.jsx');
  assert.match(runs, /lesson\.finished && <LinkButton onClick=\{\(\) => open\('docs'\)\}>\{CLOSING\.link\}<\/LinkButton>/);
  // The lesson can be put away and brought back, and the stepper never waits on it.
  assert.match(runs, /onClick=\{\(\) => showCoach\(false\)\}/);
  assert.match(runs, /onClick=\{\(\) => showCoach\(true\)\}/);
  assert.equal(/dispatch\([^)]*lesson/.test(runs), false, 'the lesson sends the stepper nothing');
  // How far it has got is kept above the tabs, so the docs it ends by pointing to do not start it again.
  const floor = source('Traxii.jsx');
  assert.match(floor, /const \[lesson, setLesson\] = useState\(\{ reached: 0, shown: true \}\);/);
  assert.match(floor, /<Runs lesson=\{lesson\} onLesson=\{setLesson\} \/>/);
  assert.match(runs, /const reached = advance\(kept\.reached, run\);/);
});

test('nothing new is claimed: the header counts are the card’s own, and the words stay inside the lines', () => {
  const page = source('Traxii.jsx');
  // The three counts come from the rail's key figures by name.
  for (const label of ['Agent cycles', 'Commits', 'Internal test builds']) {
    assert.ok(FIGURES.some((entry) => entry.label === label), label);
    assert.ok(page.includes(`figure('${label}')`), `the header reads ${label} from the card`);
  }
  assert.equal(FIGURES.find((entry) => entry.label === 'Agent cycles').value, '14,000');
  assert.match(page, /<b>More than \{CYCLES\.value\} cycles<\/b>/);
  const proof = /<p className="tx-proof">([\s\S]*?)<\/p>/.exec(page)[1];
  assert.equal(/\d/.test(proof.replace(/\{[^}]*\}/g, '')), false, 'no figure is typed into the header');
  // The card's one line is the card's own opening sentence, shortened.
  const card = source('Card.jsx').replace(/\s+/g, ' ');
  assert.ok(card.includes('a harness that runs coding agents unattended and decides for itself whether their work lands'));
  assert.match(page.replace(/\s+/g, ' '), /it runs coding agents unattended and decides for itself whether their work lands/);
  // What this floor does not say, the new words do not say either.
  const said = [page, source('LoopCue.jsx'), source('lesson.js'), OPENING, CLOSING.text, ...LESSON.map((entry) => entry.notice)].join('\n');
  for (const never of [/\bSMS\b/i, /\bMIT\b/, /open[- ]source/i, /traxi\.org/i, /five parallel/i, /seven provider/i, /14,000\+/]) {
    assert.equal(never.test(said), false, `${never} is not said`);
  }
});

test('the cue draws the cycle the stepper plays, as one line through two lanes', () => {
  const steps = stepsFor(createRun());
  assert.deepEqual(CYCLE.stations.map((station) => station.id), steps.map((entry) => entry.id));
  assert.deepEqual(
    CYCLE.stations.map((station) => station.lane[0]).join(''),
    'sssaass',
    'three of the supervisor’s, two of the agent’s, then the supervisor’s gate and landing',
  );
  // The agent's lane is the lower one, as the agent's column is the second.
  const lane = (name) => new Set(CYCLE.stations.filter((station) => station.lane === name).map((station) => station.y));
  assert.equal(lane('supervisor').size, 1);
  assert.equal(lane('agent').size, 1);
  assert.ok([...lane('agent')][0] > [...lane('supervisor')][0]);
  // The pen reaches the steps in order, the gate before the landing, and runs on past the last.
  const at = CYCLE.stations.map((station) => station.at);
  assert.equal(at[0], 0);
  at.forEach((value, index) => index > 0 && assert.ok(value > at[index - 1]));
  assert.ok(at[at.length - 1] < 1);
  assert.equal(CYCLE.stations[5].id, 'gate');
  assert.ok(CYCLE.end.x > CYCLE.stations[6].x);
  // One path: a start, a line to each further step, and the run-out.
  assert.equal((CYCLE.path.match(/M/g) || []).length, 1);
  assert.equal((CYCLE.path.match(/L/g) || []).length, steps.length);
  assert.ok(CYCLE.path.startsWith(`M${CYCLE.stations[0].x} ${CYCLE.stations[0].y}`));
  assert.ok(CYCLE.path.endsWith(`L${CYCLE.end.x} ${CYCLE.end.y}`));
  // Everything drawn is inside the drawing.
  for (const point of [...CYCLE.stations, CYCLE.end]) {
    assert.ok(point.x > 0 && point.x < CYCLE.width && point.y > 0 && point.y < CYCLE.height);
  }
  // A cycle with a fault in it is still seven steps, and still one line.
  const broken = trace(stepsFor(press(createRun(), 'kill')));
  assert.equal(broken.stations.length, 7);
  assert.equal(broken.stations[4].id, 'hang');
});

test('the cue is a real button that ends at the stepper, and holds still when asked to', () => {
  const page = source('Traxii.jsx');
  const cue = source('LoopCue.jsx');
  assert.match(cue, /<button type="button" className="tx-deep" onClick=\{onRide\} onPointerEnter=\{pointed\} onFocus=\{again\}>/);
  assert.match(page, /<LoopCue onRide=\{rideTheLoop\} \/>/);
  const to = /const toStepper = useCallback\(\(\) => \{([\s\S]*?)\}, \[reduced\]\);/.exec(page);
  assert.ok(to);
  assert.match(to[1], /scrollIntoView\(\{ block: 'start', behavior: reduced \? 'auto' : 'smooth' \}\)/);
  assert.match(to[1], /\.tx-controls button:not\(:disabled\)/);
  assert.match(to[1], /focus\(\{ preventScroll: true \}\)/);
  assert.match(page, /open\('runs'\)/);
  const css = source('traxii.css');
  const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /\.tx-deep-line,\s*\.tx-deep-station,\s*\.tx-deep-hoop,\s*\.tx-deep-rider \{\s*animation: none;/);
  assert.match(reduced, /\.tx-coach-turn \{\s*animation: none;/);
  assert.equal(/tx-deep[^;{]*infinite/.test(css), false, 'nothing about the cue repeats for ever');
  // Nor is it drawn while the page is only seen through the cab's doors.
  assert.match(cue, /className="tx-deep-art"\s+data-still=\{active \? undefined : ''\}/);
  assert.match(css, /\.tx-deep-art\[data-still\] \* \{\s*animation: none;/);
  // In a narrow window the two smallest sizes go up, and a wide one keeps them.
  assert.match(css, /--tx-t-micro: 0\.6875rem;/);
  assert.match(css, /@media \(max-width: 62rem\) \{[\s\S]*?--tx-t-micro: 0\.78125rem;\s*--tx-t-xs: 0\.8125rem;/);
});
