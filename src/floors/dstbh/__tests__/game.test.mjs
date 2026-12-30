import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COSTS,
  GOAL_SITES,
  UPGRADES,
  canAddSite,
  canAsk,
  createGame,
  liveSites,
  nextApprovable,
  openChanges,
  ownerChanges,
  reduce,
  waitingChanges,
} from '../game.js';

// A small seeded source, so a failing run can be played again.
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TICKS_A_SECOND = 4;

function play(state, ...actions) {
  return actions.reduce((current, action) => reduce(current, action), state);
}

function wait(state, seconds, each = (current) => current) {
  let current = state;
  for (let tick = 0; tick < seconds * TICKS_A_SECOND; tick += 1) current = each(reduce(current, { type: 'tick' }));
  return current;
}

// Presses "Ask for a change" on every site for as long as the button is enabled.
const askEverywhere = (state) => {
  let current = state;
  for (const site of current.sites) while (canAsk(current, site.id)) current = reduce(current, { type: 'ask', site: site.id });
  return current;
};

// Everything a player can press, whether or not it is enabled just now.
function everyPress(state) {
  return [
    { type: 'add' },
    { type: 'approve' },
    ...state.changes.map((change) => ({ type: 'approve', id: change.id })),
    ...state.changes.map((change) => ({ type: 'stop', id: change.id })),
    ...state.sites.map((site) => ({ type: 'ask', site: site.id })),
    ...state.sites.map((site) => ({ type: 'rollback', site: site.id })),
    { type: 'hire', role: 'reviewer' },
    { type: 'hire', role: 'senior' },
    ...UPGRADES.map((upgrade) => ({ type: 'buy', upgrade: upgrade.id })),
  ];
}

// Whether a running game still has a move in it: something the player may
// press now, or will be able to press within a minute of only watching.
function canStillMove(state) {
  let current = state;
  for (let tick = 0; tick <= 60 * TICKS_A_SECOND; tick += 1) {
    if (current.status !== 'running') return true;
    if (everyPress(current).some((action) => reduce(current, action) !== current)) return true;
    current = reduce(current, { type: 'tick' });
  }
  return false;
}

test('your own requests never stop a site’s owner from asking', () => {
  // Two sites leave 20 credits: not enough for a reviewer (50) or a third site (40).
  let state = play(createGame(), { type: 'add' }, { type: 'add' });
  assert.equal(state.credits, 20);
  // Fill every site with your own requests the moment it goes live, and never approve anything.
  state = wait(state, 60, askEverywhere);
  for (const site of state.sites) {
    const mine = openChanges(state, site.id).filter((change) => change.by === 'you');
    assert.equal(mine.length, 2, `${site.name} holds two of your own requests`);
    assert.ok(ownerChanges(state, site.id).length > 0, `the owner of ${site.name} is still asking`);
  }
  // Nobody may approve yours, and you cannot afford a reviewer, but there is work you may approve.
  assert.equal(state.reviewers + state.seniors, 0);
  assert.ok(state.credits < COSTS.reviewer);
  const next = nextApprovable(state);
  assert.ok(next && next.by === 'owner', 'an owner’s change is waiting for you');
  const after = reduce(state, { type: 'approve' });
  assert.ok(after.credits > state.credits, 'approving it pays');
});

test('a player who asks for everything and hires nobody can still earn a reviewer', () => {
  for (const seed of [20261127, 7, 1977, 424242]) {
    let state = play(createGame(seed), { type: 'add' }, { type: 'add' });
    let afforded = null;
    state = wait(state, 180, (current) => {
      let now = askEverywhere(current);
      if (nextApprovable(now) && now.attention >= 1) now = reduce(now, { type: 'approve' });
      for (const site of now.sites) if (site.degraded !== null) now = reduce(now, { type: 'rollback', site: site.id });
      if (afforded === null && now.credits >= COSTS.reviewer) afforded = now.time;
      return now;
    });
    assert.notEqual(afforded, null, `seed ${seed}: never had the ${COSTS.reviewer} credits a reviewer costs`);
    const hired = reduce({ ...state, credits: Math.max(state.credits, COSTS.reviewer) }, { type: 'hire', role: 'reviewer' });
    assert.equal(hired.reviewers, 1);
  }
});

test('no play leaves a running game with only Pause and Start over', () => {
  for (let run = 0; run < 60; run += 1) {
    const pick = random(run + 1);
    let state = reduce(createGame(run + 1), { type: 'add' });
    for (let step = 0; step < 3000 && state.status === 'running'; step += 1) {
      const roll = pick();
      // Mostly time passing; otherwise a press chosen without any thought, asking most of all.
      if (roll < 0.6) state = reduce(state, { type: 'tick' });
      else if (roll < 0.8) state = askEverywhere(state);
      else {
        const presses = everyPress(state);
        state = reduce(state, presses[Math.floor(pick() * presses.length)]);
      }
      assert.ok(state.credits >= 0 && Number.isFinite(state.credits));
      for (const site of state.sites) {
        assert.ok(ownerChanges(state, site.id).length <= 2, 'an owner has at most two changes in flight');
        assert.ok(openChanges(state, site.id).filter((change) => change.by === 'you').length <= 2, 'and so do you');
      }
      if (step % 150 === 0) assert.ok(canStillMove(state), `run ${run}, step ${step}: nothing left to press`);
    }
    assert.ok(canStillMove(state), `run ${run}: the game ends with nothing left to press`);
  }
});

test('the game can still be won, and waiting on your own requests still blocks the win', () => {
  // A player who deals with what needs a person, grows a team, and adds sites.
  let state = reduce(createGame(), { type: 'add' });
  for (let tick = 0; tick < 20 * 60 * TICKS_A_SECOND && state.status !== 'won'; tick += 1) {
    state = reduce(state, { type: 'tick' });
    for (const site of state.sites) if (site.degraded !== null) state = reduce(state, { type: 'rollback', site: site.id });
    for (const change of state.changes) if (change.stage === 'runaway') state = reduce(state, { type: 'stop', id: change.id });
    while (state.status === 'running' && nextApprovable(state) && state.attention >= 1) state = reduce(state, { type: 'approve' });
    if (state.status !== 'running') break;
    if (canAddSite(state) && state.sites.length < GOAL_SITES && (state.sites.length < 3 || state.reviewers + state.seniors > 0)) {
      state = reduce(state, { type: 'add' });
    } else if (state.reviewers < 2 && state.credits >= COSTS.reviewer) state = reduce(state, { type: 'hire', role: 'reviewer' });
    else if (state.seniors < 6 && state.credits >= COSTS.senior && state.sites.length >= 5) state = reduce(state, { type: 'hire', role: 'senior' });
  }
  assert.equal(state.status, 'won');
  assert.equal(liveSites(state), GOAL_SITES);
  assert.equal(waitingChanges(state).length, 0);

  // Ten live sites and requests of your own that nobody can approve: not won,
  // however long it is left. (Credits are handed out here to get there quickly.)
  const tend = (current) => {
    let now = current;
    for (const site of now.sites) if (site.degraded !== null) now = reduce(now, { type: 'rollback', site: site.id });
    for (const change of now.changes) if (change.stage === 'runaway') now = reduce(now, { type: 'stop', id: change.id });
    while (now.status === 'running' && nextApprovable(now) && now.attention >= 1) now = reduce(now, { type: 'approve' });
    return now;
  };
  let waiting = reduce(createGame(), { type: 'add' });
  waiting = wait(waiting, 20, (current) => askEverywhere(tend(current)));
  assert.ok(waitingChanges(waiting).some((change) => change.by === 'you'), 'your own request is built and waiting');
  waiting = { ...waiting, credits: 10000 };
  for (let n = 1; n < GOAL_SITES; n += 1) waiting = reduce(waiting, { type: 'add' });
  waiting = wait(waiting, 120, tend);
  assert.equal(liveSites(waiting), GOAL_SITES);
  assert.ok(waitingChanges(waiting).some((change) => change.by === 'you'));
  assert.equal(waiting.status, 'running');
  // A reviewer clears it, and the game ends.
  waiting = reduce(reduce(waiting, { type: 'hire', role: 'reviewer' }), { type: 'hire', role: 'senior' });
  for (let n = 0; n < 6; n += 1) waiting = reduce(waiting, { type: 'hire', role: 'senior' });
  waiting = wait(waiting, 240, tend);
  assert.equal(waiting.status, 'won');
});
