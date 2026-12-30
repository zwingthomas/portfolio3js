import test from 'node:test';
import assert from 'node:assert/strict';
import { createLift } from '../lift.js';

// The lift animates with requestAnimationFrame; Node has none, so every tween
// finishes at once and the tests see only where each move ends up.
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function inRoom(floor = 1) {
  const lift = createLift({ floorCount: 11, initialFloor: floor, initialInside: true });
  const phases = [];
  lift.subscribe(() => phases.push(lift.getSnapshot().phase));
  return { lift, phases };
}

test('a pull moves the camera by hand without committing to anything', () => {
  const { lift } = inRoom();
  assert.equal(lift.pull(0.25), true);
  assert.equal(lift.values.phase, 'pull');
  assert.equal(lift.values.cam, 0.25);
  assert.equal(lift.getSnapshot().inside, true, 'still counted as in the room');
});

test('pulling all the way back down returns to the floor on its own', () => {
  const { lift } = inRoom();
  lift.pull(0.4);
  lift.pull(0);
  assert.equal(lift.values.phase, 'floor');
  assert.equal(lift.values.cam, 0);
});

test('letting go short of the cab walks back into the room', async () => {
  const { lift, phases } = inRoom();
  lift.pull(0.2);
  lift.pullEnd(false);
  await settle();
  assert.equal(lift.values.phase, 'floor');
  assert.equal(lift.values.cam, 0);
  assert.equal(lift.getSnapshot().inside, true);
  // To the room the visitor never left: the walk back is still the pull, so
  // no phase in between says they are somewhere else.
  assert.deepEqual(phases, ['pull', 'floor']);
});

test('committing a pull ends in the cab with the doors open on the same floor', async () => {
  const { lift } = inRoom(4);
  lift.pull(0.7, 0.004);
  lift.pullEnd(true);
  await settle();
  assert.equal(lift.values.phase, 'open');
  assert.equal(lift.values.cam, 1);
  assert.equal(lift.values.door, 1);
  assert.equal(lift.values.floor, 4);
  assert.equal(lift.getSnapshot().inside, false);
});

test('a pull that reaches the cab by hand still ends in the cab', async () => {
  const { lift } = inRoom();
  lift.pull(1);
  lift.pullEnd(true);
  await settle();
  assert.equal(lift.values.phase, 'open');
  assert.equal(lift.getSnapshot().inside, false);
});

test('a pull is refused from the cab', () => {
  const lift = createLift({ floorCount: 11, initialFloor: 1, initialInside: false });
  assert.equal(lift.pull(0.5), false);
  assert.equal(lift.values.cam, 1);
});

test('with motion off there is nothing to pull', () => {
  const lift = createLift({ floorCount: 11, initialFloor: 1, initialInside: true, reducedMotion: () => true });
  assert.equal(lift.pull(0.5), false);
  assert.equal(lift.values.phase, 'floor');
});

test('pullEnd does nothing when no pull is under way', async () => {
  const { lift } = inRoom();
  lift.pullEnd(true);
  await settle();
  assert.equal(lift.values.phase, 'floor');
  assert.equal(lift.getSnapshot().inside, true);
});

// A floor's page is fetched before the doors open on it. These hold that fetch
// open so the tests can act while the lift is waiting for it.
function waitingLift() {
  let arrive;
  const page = new Promise((resolve) => {
    arrive = resolve;
  });
  const lift = createLift({ floorCount: 11, initialFloor: 1, initialInside: false, preload: () => page });
  const phases = [];
  lift.subscribe(() => phases.push(lift.getSnapshot().phase));
  return { lift, phases, arrive };
}

test('a hand on the lever while the page is still arriving keeps the doors shut', async () => {
  const { lift, phases, arrive } = waitingLift();
  lift.select(1);
  await settle();
  lift.hold();
  arrive();
  await settle();
  assert.equal(lift.values.door, 0);
  assert.equal(lift.values.phase, 'parked');
  assert.ok(!phases.includes('opening'), 'the doors never started to open');
});

test('asking for another floor while the page is still arriving rides there without opening here first', async () => {
  const { lift, phases, arrive } = waitingLift();
  lift.select(1);
  await settle();
  lift.select(3);
  arrive();
  await settle();
  await settle();
  assert.equal(lift.values.floor, 3);
  assert.ok(phases.indexOf('travel') >= 0, 'it rode');
  assert.ok(!phases.slice(0, phases.indexOf('travel')).includes('opening'), 'and did not open on the first floor on the way');
});

test('a pull taken all the way back by hand leaves no speed for a later move', async () => {
  const { lift } = inRoom();
  lift.pull(0.4, 0.01);
  lift.pull(0, -0.01);
  assert.equal(lift.values.phase, 'floor');
  // Stepping out afterwards is an ordinary step, not one flung by the old pull.
  lift.recall();
  await settle();
  assert.equal(lift.values.phase, 'open');
  assert.equal(lift.values.cam, 1);
});

// ---------- the lever's turn of the wheel when the cab is first seen ----------

// A clock the lift can be run against: frames are handed out one at a time.
function withFrames(run) {
  const waiting = [];
  let now = 0;
  const before = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (callback) => waiting.push(callback);
  const frame = async (ms = 16) => {
    now += ms;
    for (const callback of waiting.splice(0)) callback(now);
    await settle();
  };
  return run(frame).finally(() => {
    globalThis.requestAnimationFrame = before;
  });
}

const parked = (floor = 1, extra = {}) => createLift({ floorCount: 11, initialFloor: floor, initialInside: false, ...extra });

test('greeted, the lever takes one whole turn of the wheel and comes to rest where it stood', () =>
  withFrames(async (frame) => {
    const lift = parked(1);
    assert.equal(lift.greet(), true);
    // Wound back a whole turn points the same way: nothing jumps.
    assert.equal(lift.values.lever, 1 - 11);
    const seen = [];
    lift.onFrame((state) => seen.push(state.lever));
    for (let i = 0; i < 200 && lift.values.lever !== 1; i += 1) await frame();
    assert.equal(lift.values.lever, 1);
    assert.equal(lift.values.phase, 'parked');
    assert.equal(lift.values.door, 0);
    assert.equal(lift.values.car, 1, 'the car has not moved');
    // One way round, never back.
    for (let i = 1; i < seen.length; i += 1) assert.ok(seen[i] >= seen[i - 1], `lever went back at frame ${i}`);
    assert.ok(seen.length > 40, 'a turn that can be watched');
  }));

test('doors asked for during the turn wait for it, then open', () =>
  withFrames(async (frame) => {
    const lift = parked(1);
    lift.greet();
    lift.select(1);
    await frame();
    await frame();
    assert.equal(lift.values.door, 0, 'the lever goes first');
    assert.ok(lift.values.lever < 1);
    for (let i = 0; i < 400 && lift.values.phase !== 'open'; i += 1) await frame();
    assert.equal(lift.values.lever, 1);
    assert.equal(lift.values.phase, 'open');
    assert.equal(lift.values.door, 1);
  }));

test('a hand on the lever takes it from wherever the turn has got to', () =>
  withFrames(async (frame) => {
    const lift = parked(1);
    lift.greet();
    for (let i = 0; i < 12; i += 1) await frame();
    const reached = lift.values.lever;
    assert.ok(reached > 1 - 11 && reached < 1);
    lift.hold();
    await frame();
    await frame();
    assert.equal(lift.values.lever, reached, 'the turn has let go');
    lift.aim(reached + 0.5);
    assert.equal(lift.values.lever, reached + 0.5);
    lift.release();
    for (let i = 0; i < 400 && lift.values.phase !== 'open'; i += 1) await frame();
    assert.equal(lift.values.phase, 'open');
    assert.equal(Number.isInteger(lift.values.lever), true, 'and it seats on a notch');
  }));

test('a floor chosen during the turn is ridden to, the short way from where the lever is', () =>
  withFrames(async (frame) => {
    const lift = parked(1);
    lift.greet();
    for (let i = 0; i < 10; i += 1) await frame();
    lift.visit(4);
    for (let i = 0; i < 600 && lift.values.phase !== 'floor'; i += 1) await frame();
    assert.equal(lift.values.phase, 'floor');
    assert.equal(lift.values.floor, 4);
    assert.equal((((lift.values.lever % 11) + 11) % 11), 4);
  }));

test('no turn with motion off, with the doors open, in a room, or twice at once', () =>
  withFrames(async (frame) => {
    assert.equal(parked(1, { reducedMotion: () => true }).greet(), false);
    const inside = createLift({ floorCount: 11, initialFloor: 2, initialInside: true });
    assert.equal(inside.greet(), false);
    const open = parked(1);
    open.select(1);
    for (let i = 0; i < 200 && open.values.phase !== 'open'; i += 1) await frame();
    assert.equal(open.greet(), false);
    assert.equal(open.values.lever, 1);
    const once = parked(1);
    assert.equal(once.greet(), true);
    assert.equal(once.greet(), false);
    assert.equal(once.values.lever, 1 - 11, 'wound back once, not twice');
  }));

test('greeting changes nothing about how long a ride takes', () =>
  withFrames(async (frame) => {
    // Frames from the moment the car leaves to the moment it is there. (The
    // lift's pauses run on the real clock, so only the car is counted.)
    const time = async (lift) => {
      lift.visit(5);
      for (let i = 0; i < 400 && lift.values.phase !== 'travel'; i += 1) await frame();
      let frames = 0;
      for (; frames < 2000 && lift.values.car !== 5; frames += 1) await frame();
      return frames;
    };
    const plain = await time(parked(1));
    const greeted = parked(1);
    greeted.greet();
    for (let i = 0; i < 400 && greeted.values.lever !== 1; i += 1) await frame();
    assert.equal(await time(greeted), plain);
    assert.ok(plain > 60 && plain < 80, `${plain} frames: about 1.1 seconds for four floors`);
  }));
