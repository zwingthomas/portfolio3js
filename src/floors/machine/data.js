// Facts shown on the machine-room floor. Everything here was read out of this
// repository: the building's own source, the loop's scripts, its commit
// history and the run log it left behind. Nothing is estimated.

import { FLOORS, FLOOR_COUNT } from '../../building/floors.js';
import { STYLES } from '../../building/clockStyles.js';
import { SCROLL_PHASE } from './liftPlan.js';

export const REPO = 'https://github.com/zwingthomas/portfolio3js';
export const blob = (path) => `${REPO}/blob/main/${path}`;
export const commitUrl = (hash) => `${REPO}/commit/${hash}`;

// ---- the building, counted --------------------------------------------------
//
// Nothing below states how many floors there are, how far apart the lever's
// stops sit or which keys call them: all of it is read from the directory.

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'];
export const word = (count) => WORDS[count] ?? String(count);
const Word = (count) => word(count).replace(/^./, (letter) => letter.toUpperCase());

// "B, L, 2 to 9, R": a run of numbered floors is given by its ends.
function keyList(keys) {
  const parts = [];
  for (let at = 0; at < keys.length; ) {
    let end = at;
    while (/^\d+$/.test(keys[end]) && Number(keys[end + 1]) === Number(keys[end]) + 1) end += 1;
    if (end - at >= 2) {
      parts.push(`${keys[at]} to ${keys[end]}`);
      at = end + 1;
    } else {
      parts.push(keys[at]);
      at += 1;
    }
  }
  return parts.join(', ');
}

export const FLOOR_WORD = word(FLOOR_COUNT);
const NOTCH = 360 / FLOOR_COUNT;
const NOTCH_WORDS = Number.isInteger(NOTCH) ? `${NOTCH} degrees` : `about ${Math.round(NOTCH)} degrees`;
const TOP_FLOOR = FLOORS[FLOOR_COUNT - 1];

// Every phase the lift publishes: where it rests, what moves it, and the one a
// scroll drives.
const LIFT_PHASES = ['parked', 'closing', 'travel', 'opening', 'open', 'advance', 'floor', 'pullback', SCROLL_PHASE];

// ---- how the elevator works ------------------------------------------------

export const STAGES = [
  {
    id: 'measure',
    title: 'One calculation sizes the cab',
    file: 'src/building/geometry.js',
    facts: [
      'A single pure function takes the viewport width, height and root font size and returns every position in the cab: the doorway, the wall pier beside it, the selector wheel at hand height, the clock and destination roller above it, the rug, and the camera move through the door.',
      'The same three numbers always give the same cab, which is what lets the photograph be fitted again after every resize.',
      'When the screen is too small for a wall and a doorway (narrower than 258 pixels, or no room for the controls), it returns a plain directory page instead of a cramped cab.',
    ],
  },
  {
    id: 'register',
    title: 'The photograph is fitted to the doorway',
    file: 'src/building/cabPhoto.js',
    facts: [
      'The cab is a photograph, one per orientation: 1586 by 992 for wide screens, 852 by 1846 for tall ones. It is a port of the original Elevator Eleven cab.',
      'The back wall, the doorway and the lamp were marked once, in image pixels. On every resize the photograph is drawn again onto a canvas, wall by wall, so those marks land on the doorway that was just measured.',
      'The door opening is then cleared, so the floor behind it shows through. The two door leaves are separate images layered over the opening; they are what slides.',
      'It is always painted at the full pixel density of the display. The only ceiling is 16 million canvas pixels, the size at which browsers stop allocating a canvas at all.',
    ],
  },
  {
    id: 'route',
    title: 'The address says where you are',
    file: 'src/shared/route.js',
    facts: [
      'The hash is the router. #/ is the cab, and #/traxii/docs is a floor plus whatever that floor does with the rest.',
      'Every floor and every tab therefore has a link, and Back and Forward ride the elevator.',
      'A sheet, such as the résumé desk, is laid over wherever you already are. It never moves the lift: close it and you are on the floor you were on.',
    ],
  },
  {
    id: 'lift',
    title: 'A state machine moves you',
    file: 'src/building/lift.js',
    facts: [
      'It keeps four continuous values: the door (0 closed to 1 open), the camera (1 in the cab to 0 in the room), the lever in notches, and the car in floors.',
      'A request is only ever a goal, such as "be inside floor 4". After each step the lift reads the latest goal and takes the next step toward it.',
      'So changing your mind mid-ride needs no special handling. The doors finish what they were doing and the plan changes.',
      'A click or tap on the cab during a ride finishes it at once. Nothing is skipped: the remaining steps run in order and take no time.',
      `${Word(LIFT_PHASES.length)} phases are published to the page: ${LIFT_PHASES.join(', ')}. The last is you, scrolling past the end of a floor.`,
    ],
  },
  {
    id: 'load',
    title: 'Each floor is its own chunk',
    file: 'src/building/floors.js',
    facts: [
      `${Word(FLOOR_COUNT)} floors, each a separate lazily loaded page with its own stylesheet, and most with a typeface of their own. A visit downloads only the floors it stops at.`,
      'The download starts as the cab leaves. The room behind the doors is swapped at that moment, so the page has the whole ride to load and lay itself out.',
      'The doors stay shut until the page behind them has arrived.',
    ],
  },
  {
    id: 'show',
    title: 'The room is live behind the doors',
    file: 'src/building/Building.jsx',
    facts: [
      'What you see through the open doors is not a thumbnail. It is the real page, laid out at the full width of the screen and scaled to the width of the doorway.',
      'Walking in scales the cab up through the doorway while the room grows to fill the screen; the two stay registered the whole way.',
      'While you stand in the cab the room is inert: it cannot take focus or clicks, and a floor runs its timers only once you are standing in it.',
    ],
  },
];

export const PARTS = [
  {
    part: 'Selector wheel',
    what: `A lever on a wheel with ${FLOOR_WORD} stops, ${NOTCH_WORDS} apart, that wraps all the way round. Drag it, scroll over the cab, use the arrow keys, or press a floor’s key: ${keyList(FLOORS.map((floor) => floor.key))}.`,
    where: 'src/building/Cab.jsx',
  },
  {
    part: 'Indicator lamps',
    what: `${Word(FLOORS[0].code.length)} lamps above the doorway show the car’s floor in binary, from ${FLOORS[0].code} in this basement to ${TOP_FLOOR.code} at the top.`,
    where: 'src/building/Cab.jsx',
  },
  {
    part: 'Destination roller',
    what: `A drum with ${FLOOR_WORD} sides, behind glass, that turns with the lever and names the floor it points at. Press it for the directory.`,
    where: 'src/building/Cab.jsx',
  },
  {
    part: 'Clock',
    what: `${STYLES.length} clocks, one for each hour of the day: the hour where I am picks which one hangs there, and on the hour it turns over on the wall and comes round as the next. Each is drawn in three.js as a working picture of a mechanical clock. Where a dial is open, the going train turns at real ratios (the center wheel once an hour, the fourth wheel once a minute), the escape wheel is let through six times a second and the balance swings three times a second, so a seconds hand steps the way a mechanical one does. It keeps Central time, tilts slightly toward the pointer, and reflects a small model of the cab (dark oak, the lamp, the doorway). The plain face underneath is what shows before it loads, without WebGL, or while the browser has taken its drawing away.`,
    where: 'src/building/clockScene.js',
  },
  {
    part: 'Floor mat',
    what: 'Not a photograph. A deep-pile mat with ‘thomas’ over ‘zwinger’ tufted in gold, path-marched in a fragment shader: 64 passes over a pile of separate tufts that gather into clumps, a map of how the nap lies, and a lamp whose light has to find its way down between the fibers. It does not lie quite flat: a ripple runs through it, its edges waver and one corner has curled up off the floor. One picture, 2272 by 536, for every screen.',
    where: 'scripts/rug/render.js',
  },
  {
    part: 'Door leaves',
    what: 'Two photographed leaves that slide apart over the cleared opening. They open by themselves a beat after you first arrive.',
    where: 'src/building/Cab.jsx',
  },
  {
    part: 'Express service',
    what: 'The résumé desk is not on any floor and nothing in the building links to it. Whirl the lever four full turns inside two seconds, all one way and without easing off (every 0.4 seconds of that has to carry at least 0.6 of a turn), and the cab offers the desk instead of a ride. Dragging the lever and scrolling over the cab both count. On a keyboard, ten quick presses of the same arrow key inside a second and a half do it. It works as often as you like.',
    where: 'src/building/spin.js',
  },
  {
    part: 'Résumé desk',
    what: 'A sheet laid over wherever you are: one résumé per kind of role, and a job-description matcher that reads a posting in the browser and sends it nowhere. The express service is the way in.',
    where: 'src/resume/',
  },
  {
    part: 'Dock',
    what: 'The pill that floats at the bottom of every floor: back to the elevator, or straight to another floor. It stays centered in the window, and its floor menu opens centered over it, so neither can hang off the side of a phone. It tucks under the edge of the window while you read down, and comes back only for your own scrolling: when a floor moves the page itself, as a jump to a section does, the dock stays where it was.',
    where: 'src/building/Dock.jsx',
  },
  {
    part: '3D stages',
    what: 'Each living figure is one WebGL canvas. three.js is fetched when the first one is set up, after the page around it has rendered; that is usually the cab’s wall clock. A floor’s figure is drawn at the display’s full pixel density, and pauses when it is scrolled out of sight, when the doors are shut and when the tab is hidden. Reduced motion gets one still frame. The context is released when you leave the floor, and on this floor also while the arcade is switched on.',
    where: 'src/shared/stage/',
  },
  {
    part: 'Reduced motion',
    what: 'With reduced motion on, every move becomes a cut. The phases are the same; none of them takes any time.',
    where: 'src/building/lift.js',
  },
  {
    part: 'Forms',
    what: 'There is no backend. The contact form and the TestFlight request are sent from the browser through EmailJS.',
    where: 'src/shared/email.js',
  },
  {
    part: 'Typefaces',
    what: 'Every typeface is bundled with the site, and most floors bring one of their own. Nothing is fetched from a font service.',
    where: 'package.json',
  },
  {
    part: 'Walking out',
    what: 'Scroll past the end of any floor and you walk back into the cab. The room sits inside a second scroller with a stretch of empty runway under it; while the page can still scroll, that outer one never moves. The runway’s position is only ever an input: it is read as how far back you have pulled, handed to the lift as a camera position, and dropped the moment the lift takes over. Pull far enough and the lift finishes the move; stop short and it puts you back in the room. Once out, the doors stay open on the page as you left it: scroll back up at once and you are walked back in, scroll on down and the lever turns. With reduced motion on, it is switched off.',
    where: 'src/building/pullback.js',
  },
  {
    part: 'Building map',
    what: 'Every floor’s landing offers a third ride, across the building as well as up and down: one floor that is never the one next door, and why you might go there. The directory draws those rides as a map beside its list. The idea of a map with many ways in is borrowed from Deleuze and Guattari’s rhizome.',
    where: 'src/building/floors.js',
  },
  {
    part: 'Control room',
    what: 'The readings on this floor are taken from the running page by the browser’s Performance API: frame rate, the files it has loaded, how long it has been open and, where the browser offers it, memory. They are shown and dropped. None of them is sent anywhere.',
    where: 'src/floors/machine/telemetry.js',
  },
  {
    part: 'Public metrics',
    what: 'After every build a script measures what was built and writes four files beside the page: metrics.json, metrics.prom (the same numbers for Prometheus), metrics.txt (that file again, under a name a static host serves as plain text) and feed.xml (an Atom feed with an entry for each build and each journal post, which the page itself links). The Contact floor documents them, and this floor reads the first.',
    where: 'scripts/build-metrics.mjs',
  },
  {
    part: 'Site icon',
    what: 'Two doors parting on a lit floor, three lamps above.',
    where: 'public/favicon.svg',
  },
  {
    part: 'Design review',
    what: 'A vetted, guidance-only copy of the Impeccable design skill (Apache-2.0), used for a critique, audit and polish pass on every floor. Its launcher, hooks, engine and network features were left out.',
    where: '.claude/skills/impeccable/',
  },
  {
    part: 'Deploy',
    what: 'A push to main runs one workflow: install, build with Vite, publish the static files to GitHub Pages.',
    where: '.github/workflows/deployment.yml',
    link: true,
  },
];

// ---- the loop run of 26 June 2026 ------------------------------------------
//
// Times are local (Central), read from the watchdog's run log. `launch` is which
// start of the watchdog the stretch belongs to (the second numbers its
// iterations from 1 again). `kind` is the state of the stretch: worked,
// stalled, limit (no-op iterations after the session limit) or stopped.

export const RUN_INTERVALS = [
  { launch: 1, n: '1', start: '14:49:37', end: '15:14:13', kind: 'worked', turns: 62, landed: 'M1: the walkable world and its touch fallback.' },
  { launch: 1, n: '2', start: '15:14:21', end: '15:30:45', kind: 'worked', turns: 29, landed: 'M2: the loader.' },
  { launch: 1, n: '3', start: '15:30:53', end: '15:40:31', kind: 'stalled', turns: 0, landed: 'Nothing. Silent for 300 seconds, then killed and restarted.' },
  { launch: 1, n: '4', start: '15:40:40', end: '16:10:46', kind: 'worked', turns: 89, landed: 'M3: the rhythm cabinet.' },
  { launch: 1, n: '5', start: '16:10:54', end: '16:31:18', kind: 'worked', turns: 26, landed: 'M4: the crossing cabinet.' },
  { launch: 1, n: '6', start: '16:31:26', end: '17:04:12', kind: 'worked', turns: 52, landed: 'M5: the stack cabinet.' },
  { launch: 1, n: '7', start: '17:04:20', end: '17:29:00', kind: 'worked', turns: 67, landed: 'M6: death and respawn, then a commit of review fixes.' },
  { launch: 1, n: '8', start: '17:29:08', end: '17:45:12', kind: 'worked', turns: 70, landed: 'No commit. It ended on the session limit.' },
  { launch: 1, n: '9–109', start: '17:45:20', end: '18:08:43', kind: 'limit', turns: 101, landed: 'Nothing. 101 iterations of one turn each, about six seconds apiece.' },
  { launch: 0, n: '—', start: '18:08:49', end: '19:28:24', kind: 'stopped', turns: null, landed: 'I stopped the loop and waited for the session to reset.' },
  { launch: 2, n: '1', start: '19:28:24', end: '19:46:52', kind: 'worked', turns: 19, landed: 'M7: the neon cycle and its duel, then review fixes.' },
  { launch: 2, n: '2', start: '19:47:01', end: '20:02:49', kind: 'worked', turns: 10, landed: 'M8: the ghost client.' },
  { launch: 2, n: '3', start: '20:02:58', end: '20:27:57', kind: 'worked', turns: 25, landed: 'M9: decor and objectives. M10: the smoke checklist.' },
  { launch: 2, n: '4', start: '20:28:06', end: '20:57:25', kind: 'worked', turns: null, landed: 'The first real-browser smoke, the black-screen fix, and DONE.' },
];

export const RUN_KINDS = {
  worked: { label: 'Worked', tone: 'good' },
  stalled: { label: 'Stalled, killed and restarted', tone: 'warning' },
  limit: { label: 'Session limit: no-op iterations', tone: 'critical' },
  stopped: { label: 'Stopped by hand', tone: 'idle' },
};

export const RUN_TOTALS = [
  { label: 'Commits', value: '13', note: 'every one prefixed arcade:' },
  { label: 'Files', value: '55', note: '12,704 lines added' },
  { label: 'Tests passing', value: '162', note: 'in 11 files, on Node’s own test runner' },
  { label: 'Iterations', value: '10', note: 'that did work, in the ledger, plus one I interrupted' },
  { label: 'Turns', value: '449', note: 'across those ten' },
  { label: 'Agent time', value: '3.74', unit: 'h', note: 'wall clock, those ten' },
];

// The steps of the run, as a build log. `log` lines are copied from the
// watchdog's run log with local paths shortened and its cost line left out.
export const RUN_STEPS = [
  {
    id: 'start',
    tone: 'good',
    name: 'start watchdog',
    meta: '14:49:37',
    note: 'One command, no arguments: it reads PROMPT.md and loops until the agent creates the DONE sentinel. Permission prompts are bypassed, so it only ever runs on a committed tree I trust.',
    log: [
      '[14:49:37] ralph-watchdog starting',
      '[14:49:37]   task source   : PROMPT.md',
      '[14:49:37]   idle timeout  : 300s   hard timeout: off',
      '[14:49:37]   max iters     : until done   max turns/iter: unlimited',
      '[14:49:37]   done sentinel : .ralph/DONE',
      '[14:49:37]   progress file : .ralph/PROGRESS.md',
      '[14:49:37]   build guard   : scripts/build-guard.sh (npm run build + npm run lint)',
      '[14:49:37] WARN: running with --dangerously-skip-permissions (fully autonomous). Ctrl-C to stop.',
    ],
  },
  {
    id: 'early',
    tone: 'good',
    name: 'iterations 1–2',
    meta: '91 turns · 41 min',
    note: 'Each iteration is a new agent with no memory of the last. It reads the steering file, then the progress file, does one coherent piece of work, runs the gate, commits, and rewrites the progress file for the next one. The walkable world landed first, then the loader.',
    log: [
      '[14:49:37] ──────── iteration 1 ──────── (log: .ralph/logs/iter-001.jsonl)',
      '[15:14:13] iteration 1 finished (exit 0).',
      '▶ Vite production build (npm run build)…',
      '✓ Vite production build passed.',
      '▶ ESLint (npm run lint)…',
      '✓ ESLint passed.',
      '✅ build-guard GREEN: build + lint both passed.',
      '[15:14:18] build-guard: tree is GREEN (npm run build + npm run lint passed).',
      '[15:14:18] not done yet — next iteration in 3s (Ctrl-C to stop).',
      '[15:14:21] ──────── iteration 2 ──────── (log: .ralph/logs/iter-002.jsonl)',
      '[15:30:45] iteration 2 finished (exit 0).',
    ],
  },
  {
    id: 'stall',
    tone: 'warning',
    name: 'iteration 3 · stalled',
    meta: '0 turns · 9 min 38 s',
    note: 'The third agent produced no output for 300 seconds. The watchdog killed the whole process tree and started a fresh iteration. Three of these in a row would have stopped the loop as blocked; this was the only one.',
    log: [
      '[15:30:53] ──────── iteration 3 ──────── (log: .ralph/logs/iter-003.jsonl)',
      '[15:40:31] WARN: iteration 3 STUCK — no output for 300s (streak 1/3). Killed & restarting.',
      '[15:40:37] build-guard: tree is GREEN (npm run build + npm run lint passed).',
      '[15:40:37] not done yet — next iteration in 3s (Ctrl-C to stop).',
      '[15:40:40] ──────── iteration 4 ──────── (log: .ralph/logs/iter-004.jsonl)',
    ],
  },
  {
    id: 'middle',
    tone: 'good',
    name: 'iterations 4–7',
    meta: '234 turns · 1 h 48 min',
    note: 'The three cabinets and the death and respawn system, one milestone per iteration. Iteration 7 landed its milestone and then a second commit of review fixes.',
    log: [
      '[16:10:46] iteration 4 finished (exit 0).',
      '[16:31:18] iteration 5 finished (exit 0).',
      '[17:04:12] iteration 6 finished (exit 0).',
      '[17:29:00] iteration 7 finished (exit 0).',
    ],
  },
  {
    id: 'limit',
    tone: 'critical',
    name: 'iterations 8–109 · session limit',
    meta: '101 no-ops · 23 min',
    note: 'Iteration 8 worked on the neon cycle for sixteen minutes and ran out of session before it committed. Every iteration after it came back in about six seconds with the limit message: 102 ended on the limit, and 101 of those did nothing at all. The watchdog was supposed to notice a usage cap and wait for the reset; its startup banner says so. The detector it was running that afternoon did not recognize the message the CLI sent. So it saw a short iteration, ran the gate (green, because nothing had changed), waited three seconds and started another, rebuilding the site each time, until I stopped it by hand.',
    after: 'The watchdog in the repository does recognize it: run against the log of any of those iterations, its detector matches. The supervisor I built next reads the quota message and cools the provider down instead of retrying.',
    log: [
      '[17:29:08] ──────── iteration 8 ──────── (log: .ralph/logs/iter-008.jsonl)',
      '[17:45:12] iteration 8 finished (exit 1).',
      '[17:45:17] build-guard: tree is GREEN (npm run build + npm run lint passed).',
      '[17:45:17] not done yet — next iteration in 3s (Ctrl-C to stop).',
      '[17:45:20] ──────── iteration 9 ──────── (log: .ralph/logs/iter-009.jsonl)',
      '[17:45:26] iteration 9 finished (exit 1).',
      '[17:45:31] build-guard: tree is GREEN (npm run build + npm run lint passed).',
      '    … 99 more iterations like it …',
      '[18:08:38] ──────── iteration 109 ──────── (log: .ralph/logs/iter-109.jsonl)',
      '[18:08:43] iteration 109 finished (exit 1).',
      '[18:08:49] WARN: interrupted — shutting down',
    ],
  },
  {
    id: 'relaunch',
    tone: 'good',
    name: 'relaunch · iterations 1–3',
    meta: '54 turns · 59 min',
    note: 'Started again once the session had reset. Nothing needed explaining to it: the first new agent read the progress file and carried on. The neon cycle landed eight minutes in, then the ghost client, the decor and objectives, and the smoke checklist.',
    log: [
      '[19:28:24] ralph-watchdog starting',
      '[19:28:24] ──────── iteration 1 ──────── (log: .ralph/logs/iter-001.jsonl)',
      '[19:46:52] iteration 1 finished (exit 0).',
      '[20:02:49] iteration 2 finished (exit 0).',
      '[20:27:57] iteration 3 finished (exit 0).',
      '[20:28:03] build-guard: tree is GREEN (npm run build + npm run lint passed).',
      '[20:28:03] not done yet — next iteration in 3s (Ctrl-C to stop).',
    ],
  },
  {
    id: 'smoke',
    tone: 'serious',
    name: 'iteration 4 · first real-browser smoke',
    meta: 'black screen found and fixed',
    note: 'Every iteration so far had left the build and lint gate green, and 157 unit tests passed. In a real browser the arcade was a black screen. The 3D library assigns two properties that the text library defines as getter-only, so every text label threw as it was constructed. Nothing in the gate drew a frame, so nothing in the gate could see it. This iteration was the first to open a real browser. It found the black screen, patched it at runtime (package.json was off limits to it), added five regression tests, and created DONE. I stopped the watchdog seventeen seconds later, before it wrote its ledger row, which is why the ledger shows ten working iterations and not eleven.',
    after: 'The line it left in its progress file: "the build/lint gate is necessary but NOT sufficient; a browser render smoke is the real proof."',
    log: [
      '[20:28:06] ──────── iteration 4 ──────── (log: .ralph/logs/iter-004.jsonl)',
      '[20:57:25] WARN: interrupted — shutting down',
    ],
  },
];

export const MILESTONES = [
  { id: 'M0', name: 'Foundations', what: 'Seeded by hand. The loop only verifies it stays green.', commits: [] },
  { id: 'M1', name: 'Explorable world', what: 'Walk, look, jump, pick up and throw; touch fallback.', commits: ['0bfd3cf'], at: '15:12' },
  { id: 'M2', name: 'Loading animation', what: 'An original full-screen loader with documented asset slots.', commits: ['015341a'], at: '15:28' },
  { id: 'M3', name: 'Rhythm cabinet', what: 'PULSE: arrow lanes judged against the beat, and an encore played in reverse.', commits: ['2fe9532'], at: '16:08' },
  { id: 'M4', name: 'Crossing cabinet', what: 'GRIDLOCK: lanes of traffic, and no win state by design.', commits: ['b523cbc'], at: '16:29' },
  { id: 'M5', name: 'Stack cabinet', what: 'CASCADE: an original falling-block puzzle drawn on the cabinet’s own screen.', commits: ['e5a1b92'], at: '17:02' },
  { id: 'M6', name: 'Death and respawn', what: 'Fall damage, a threat that starts roaming after 15 minutes, a defeat screen.', commits: ['c2de0de', '2303f5d'], at: '17:17' },
  { id: 'M7', name: 'Neon cycle', what: 'A rideable cycle and the NEON RUNNER duel.', commits: ['4d5691e', '0c38a97'], at: '19:36' },
  { id: 'M8', name: 'Ghost backend', what: 'Anonymous record and replay of past visits; off by default.', commits: ['70d9171'], at: '20:02' },
  { id: 'M9', name: 'Decor and adventure layer', what: 'A themed room and an objective tracker.', commits: ['7284923'], at: '20:19' },
  { id: 'M10', name: 'Polish and QA', what: 'The smoke checklist, then the black-screen fix.', commits: ['1e93acc', 'f1486f4'], at: '20:22' },
];

// ---- what the loop is made of ----------------------------------------------

export const HARNESS_FILES = [
  {
    path: 'PROMPT.md',
    lines: 178,
    role: 'The task',
    what: 'A mission, the legal rules, an operating contract, a milestone plan from M0 to M10 where every milestone ends in an Acceptance line, and the obligations to check every iteration.',
  },
  {
    path: 'ralph-watchdog.sh',
    lines: 713,
    role: 'The supervisor',
    what: 'Runs the agent headless, every iteration in a fresh context. Kills an iteration that is silent for 300 seconds. Honors the owner’s sentinels. Waits out a usage cap, which is the part that failed on the day. Runs the gate after each iteration and keeps a ledger.',
  },
  {
    path: 'scripts/build-guard.sh',
    lines: 87,
    role: 'The gate',
    what: 'Runs the production build and the linter and turns the result into one exit code. It never installs and never pushes.',
  },
  {
    path: 'scripts/ralph-preflight-hook.sh',
    lines: 78,
    role: 'The orientation',
    what: 'A session-start hook that prints the branch, HEAD, which sentinels exist, the steering file and the next focus, so a cold agent converges in seconds. It always exits 0.',
  },
];

// Line ranges of PROMPT.md's five parts (178 lines in all).
export const PROMPT_PARTS = [
  { label: 'Mission', value: 15 },
  { label: 'Part 0: IP and legal rules', value: 23 },
  { label: 'Part 1: operating contract', value: 37 },
  { label: 'Part 2: milestone plan', value: 94 },
  { label: 'Part 3: standing obligations', value: 9 },
];

export const PRECEDENCE = [
  { name: 'Hard gates', detail: 'build-guard exit codes' },
  { name: 'PROMPT.md', detail: 'the task and its contract' },
  { name: '.ralph/STEER.md', detail: 'owner nudges: priority only' },
  { name: '.ralph/PROGRESS.md', detail: 'the last agent’s notes' },
];

export const SENTINELS = [
  {
    file: '.ralph/DONE',
    by: 'The agent',
    effect: 'Only when the entire milestone plan is done and verified. The loop exits 0.',
  },
  {
    file: '.ralph/BLOCKED',
    by: 'The agent, or the watchdog',
    effect: 'Only when every remaining task needs something only I can provide, or after three stalled iterations in a row. The loop exits 3.',
  },
  {
    file: '.ralph/KILL.md',
    by: 'Me',
    effect: 'The loop stops before the next iteration and exits 4. It is never cleared automatically: a restart refuses to run while it is there.',
  },
  {
    file: '.ralph/PAUSE.md',
    by: 'Me',
    effect: 'No new iteration starts until I remove it. Checked every 30 seconds.',
  },
  {
    file: '.ralph/STEER.md',
    by: 'Me',
    effect: 'Re-ranks what the loop works on next. It can never weaken a gate, and it is never license to create DONE or BLOCKED.',
  },
  {
    file: '.ralph/PROGRESS.md',
    by: 'The agent, every turn',
    effect: 'The whole handoff, rewritten under five fixed headings: guards and gates, immutable environment facts, this iteration, next iteration focus, gotchas.',
  },
  {
    file: '.ralph/cost-ledger.tsv',
    by: 'The watchdog',
    effect: 'One row per iteration: turns, wall time, how it ended. Passive: it never caps or interrupts.',
  },
];

export const WATCHDOG_EXITS = [
  { code: '0', tone: 'good', means: 'DONE sentinel found. All tasks complete.' },
  { code: '2', tone: 'warning', means: 'Reached the iteration cap without completion.' },
  { code: '3', tone: 'serious', means: 'Blocked: the BLOCKED sentinel, or three stalled iterations in a row.' },
  { code: '4', tone: 'critical', means: 'KILL sentinel present. Stopped before an iteration, or refused to start.' },
  { code: '130', tone: 'idle', means: 'Interrupted with Ctrl-C. The child process tree is cleaned up.' },
];

// ---- the exhibit -----------------------------------------------------------

export const ARCADE_FACTS = [
  { label: 'What', value: 'A first-person room of arcade cabinets, walkable, with physics' },
  { label: 'Games', value: 'PULSE, GRIDLOCK, CASCADE and the NEON RUNNER duel, all original' },
  { label: 'Runs on', value: 'WebGL: three.js, react-three-fiber and a physics engine' },
  { label: 'Weight', value: 'Around three megabytes of 3D engine and physics code before compression, far more than any floor. None of it loads until you press the button.' },
  { label: 'Wants', value: 'A keyboard and mouse, or a touch screen' },
  { label: 'Leave with', value: 'Esc, or the EXIT button in its corner' },
];

export const ARCADE_CONTROLS = [
  { keys: 'W A S D', does: 'Move' },
  { keys: 'Mouse', does: 'Look (click the room to lock the pointer)' },
  { keys: 'Space', does: 'Jump' },
  { keys: 'E', does: 'Pick up, drop, use a cabinet' },
  { keys: 'Click', does: 'Throw what you hold' },
  { keys: 'Esc', does: 'Leave a game, then leave the arcade' },
];

// ---- the page's sections ---------------------------------------------------
//
// In order. `job` is the name in the job list, `group` the heading it sits
// under there, and `meta` the count beside it, taken from the data above so
// that the two cannot drift apart.

const count = (list, one, many) => `${list.length} ${list.length === 1 ? one : many}`;
const commits = MILESTONES.reduce((sum, milestone) => sum + milestone.commits.length, 0);

export const SECTIONS = [
  { id: 'summary', job: 'control-room', label: 'Control room', meta: 'live' },
  { id: 'page', job: 'readings', label: 'What this page is doing', meta: 'live' },
  { id: 'pipeline', group: 'The building', job: 'elevator', label: 'How the elevator works', meta: count(STAGES, 'stage', 'stages') },
  { id: 'lift', group: 'The building', job: 'lift', label: 'Lift state machine', meta: `${LIFT_PHASES.length} phases` },
  { id: 'parts', group: 'The building', job: 'parts', label: 'Moving parts', meta: count(PARTS, 'part', 'parts') },
  { id: 'loop', group: 'The loop', job: 'loop-run', label: 'The loop that built the arcade', meta: `${commits} commits` },
  { id: 'files', group: 'The loop', job: 'harness', label: 'What the loop is made of', meta: count(HARNESS_FILES, 'file', 'files') },
  { id: 'guard', group: 'The loop', job: 'build-guard', label: 'Build guard', meta: 'exit 0 to 3' },
  { id: 'exhibit', group: 'What it built', job: 'exhibit', label: 'Exhibit: the arcade', meta: 'WebGL' },
];
