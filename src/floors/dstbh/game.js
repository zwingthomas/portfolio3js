// Rules of "Add a site", the DSTBH floor's game.
//
// Pure: no timers, no DOM, and the only randomness is a seeded generator whose
// state travels in the game state, so the same moves at the same ticks always
// give the same game. Every number in here is made up for play. None of them
// describes the real system.
//
// The point the rules are built to make: you do not build harnesses, you run
// the thing that builds them. Agents are never what you run out of. People are.

export const TICK = 0.25; // seconds of game time per step
export const GOAL_SITES = 10;

export const COSTS = {
  site: 40,
  siteShared: 24,
  reviewer: 50,
  senior: 100,
};

export const UPGRADES = [
  {
    id: 'shared',
    name: 'Shared parts',
    cost: 70,
    effect: 'The next harness reuses what the last one proved. A site costs 24 instead of 40 and is tailored in half the time.',
  },
  {
    id: 'risk',
    name: 'Stricter risk rules',
    cost: 90,
    effect: 'Fewer go-lives go bad: about 1 in 30 instead of 1 in 8.',
  },
  {
    id: 'cap',
    name: 'Budget cap',
    cost: 50,
    effect: 'A runaway cycle is stopped after one second instead of burning credits until you notice.',
  },
];

// Made-up sites on the reserved .example domain.
const SITE_NAMES = [
  'bakery.example',
  'clinic.example',
  'museum.example',
  'ferry.example',
  'hotel.example',
  'farm.example',
  'cinema.example',
  'garden.example',
  'harbor.example',
  'atlas.example',
  'opera.example',
  'tools.example',
];

const ONBOARD = [
  { phase: 'crawl', seconds: 4 },
  { phase: 'profile', seconds: 2.5 },
  { phase: 'tailor', seconds: 3.5 },
];

const BUILD_SECONDS = 5;
const GO_LIVE_CREDITS = 15;
const OPEN_PER_SITE = 2;
const ATTENTION_MAX = 3;
const ATTENTION_SECONDS = 2.5;
const REVIEW_SECONDS = 5;
const BAD_ODDS = 1 / 8;
const BAD_ODDS_STRICT = 1 / 30;
const BAD_DELAY = 3;
const RISKY_ODDS = 0.25;
const RUNAWAY_ODDS = 0.08;
const RUNAWAY_BURN = 3; // credits a second
const RUNAWAY_TIMEOUT = 10;
const LOG_LENGTH = 6;

// The stages a change passes through while it is being built, by how far along
// it is. The first three are real cycle kinds and the last is the full gate.
// The timings are not real.
const BUILD_STAGES = [
  { until: 0.2, name: 'intake' },
  { until: 0.45, name: 'test_design' },
  { until: 0.85, name: 'implement' },
  { until: 1.01, name: 'gate' },
];

export function buildStage(progress) {
  return BUILD_STAGES.find((stage) => progress < stage.until).name;
}

// mulberry32: one step of the generator. Returns [value in 0..1, next seed].
function draw(seed) {
  let t = (seed + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return [((r ^ (r >>> 14)) >>> 0) / 4294967296, t];
}

export function createGame(seed = 20261127) {
  return {
    status: 'ready', // ready | running | paused | won
    time: 0,
    seed,
    credits: 100,
    attention: ATTENTION_MAX,
    attentionMax: ATTENTION_MAX,
    attentionCharge: 0,
    reviewers: 0,
    seniors: 0,
    reviewCharge: 0,
    seniorCharge: 0,
    upgrades: { shared: false, risk: false, cap: false },
    sites: [],
    changes: [],
    nextSite: 0,
    nextChange: 1,
    nextLog: 1,
    stats: { golives: 0, rollbacks: 0, burned: 0, byYou: 0, byTeam: 0 },
    log: [],
  };
}

// ---- reading the state -----------------------------------------------------

export function siteCost(state) {
  return state.upgrades.shared ? COSTS.siteShared : COSTS.site;
}

export function liveSites(state) {
  return state.sites.filter((site) => site.phase === 'live').length;
}

export function waitingChanges(state) {
  return state.changes
    .filter((change) => change.stage === 'waiting')
    .sort((a, b) => b.waited - a.waited || a.id - b.id);
}

export function openChanges(state, siteId) {
  return state.changes.filter(
    (change) => change.site === siteId && ['build', 'runaway', 'waiting'].includes(change.stage),
  );
}

// The open changes a site's owner asked for, without the ones you asked for.
export function ownerChanges(state, siteId) {
  return openChanges(state, siteId).filter((change) => change.by === 'owner');
}

// Why you, the player, may not approve a change right now, or null if you may.
export function approvalBlock(state, change) {
  if (!change || change.stage !== 'waiting') return 'This change is not waiting for approval.';
  if (change.by === 'you') return 'You asked for this one, so you cannot approve it. A reviewer has to.';
  if (state.attention < 1) return 'You are out of attention. It comes back.';
  return null;
}

// May the player ask for a change on this site right now?
export function canAsk(state, siteId) {
  const site = state.sites.find((entry) => entry.id === siteId);
  if (state.status !== 'running' || !site || site.phase !== 'live' || site.degraded !== null) return false;
  return openChanges(state, siteId).length < OPEN_PER_SITE;
}

export function nextApprovable(state) {
  return waitingChanges(state).find((change) => change.by !== 'you') || null;
}

// Adding the first site is also how a game starts.
export function canAddSite(state) {
  const playing = state.status === 'running' || state.status === 'ready';
  return playing && state.credits >= siteCost(state) && state.nextSite < SITE_NAMES.length;
}

export function goalMet(state) {
  return (
    liveSites(state) >= GOAL_SITES &&
    !state.sites.some((site) => site.degraded !== null) &&
    !state.changes.some((change) => change.stage === 'waiting' || change.stage === 'runaway')
  );
}

// ---- changing it -----------------------------------------------------------

function copy(state) {
  return {
    ...state,
    upgrades: { ...state.upgrades },
    stats: { ...state.stats },
    sites: state.sites.map((site) => ({ ...site })),
    changes: state.changes.map((change) => ({ ...change })),
    log: state.log,
  };
}

function say(draft, text, tone = 'idle') {
  draft.log = [{ id: draft.nextLog, time: draft.time, text, tone }, ...draft.log].slice(0, LOG_LENGTH);
  draft.nextLog += 1;
}

function roll(draft) {
  const [value, seed] = draw(draft.seed);
  draft.seed = seed;
  return value;
}

function siteOf(draft, id) {
  return draft.sites.find((site) => site.id === id);
}

function startChange(draft, site, by) {
  const risky = roll(draft) < RISKY_ODDS;
  const runaway = roll(draft) < RUNAWAY_ODDS;
  draft.changes.push({
    id: draft.nextChange,
    site: site.id,
    by, // 'owner' | 'you'
    risky,
    stage: 'build', // build | runaway | waiting | live | rolledback
    progress: 0,
    runawayAt: runaway ? 0.5 : null,
    burned: 0,
    burning: 0,
    waited: 0,
    badIn: null,
  });
  draft.nextChange += 1;
}

function goLive(draft, change, approver) {
  change.stage = 'live';
  draft.credits += GO_LIVE_CREDITS;
  draft.stats.golives += 1;
  if (approver === 'you') draft.stats.byYou += 1;
  else draft.stats.byTeam += 1;
  const odds = draft.upgrades.risk ? BAD_ODDS_STRICT : BAD_ODDS;
  if (roll(draft) < odds) change.badIn = BAD_DELAY;
}

function stopRunaway(draft, change, reason) {
  change.stage = 'build';
  change.progress = 0.2;
  change.runawayAt = null;
  change.burning = 0;
  const site = siteOf(draft, change.site);
  say(draft, `${reason} on ${site.name}. It burned ${Math.round(change.burned)} credits.`, 'warning');
}

function teamApprove(draft, kind) {
  const waiting = waitingChanges(draft);
  const pick =
    kind === 'senior'
      ? waiting.find((change) => change.risky) || waiting[0]
      : waiting.find((change) => !change.risky);
  if (!pick) return false;
  const change = draft.changes.find((entry) => entry.id === pick.id);
  goLive(draft, change, kind);
  return true;
}

// The game ends the moment the goal holds, whatever caused it.
function settle(draft) {
  if (draft.status === 'running' && goalMet(draft)) {
    draft.status = 'won';
    say(draft, `Ten sites live and nothing waiting on a person, in ${formatClock(draft.time)}.`, 'good');
  }
  return draft;
}

function tick(state) {
  const draft = copy(state);
  const dt = TICK;
  draft.time += dt;

  // Your attention comes back on its own, slowly.
  if (draft.attention < draft.attentionMax) {
    draft.attentionCharge += dt / ATTENTION_SECONDS;
    if (draft.attentionCharge >= 1) {
      draft.attention += 1;
      draft.attentionCharge = 0;
    }
  } else {
    draft.attentionCharge = 0;
  }

  for (const site of draft.sites) {
    // Onboarding: crawl, profile, tailor. Nobody has to watch it.
    if (site.phase !== 'live') {
      const step = ONBOARD.findIndex((entry) => entry.phase === site.phase);
      const speed = site.phase === 'tailor' && site.shared ? 2 : 1;
      site.progress += (dt * speed) / ONBOARD[step].seconds;
      if (site.progress >= 1) {
        site.progress = 0;
        if (step === ONBOARD.length - 1) {
          site.phase = 'live';
          site.cooldown = 1.5;
          say(draft, `${site.name} has its site harness.`, 'good');
        } else {
          site.phase = ONBOARD[step + 1].phase;
        }
      }
      continue;
    }
    if (site.degraded !== null) continue;
    // A live site's owner keeps asking for changes, whatever you have asked
    // for yourself. Only the owner's own requests count against the owner:
    // yours wait on a reviewer you may not have yet, and if they could crowd
    // the owner out, a player with no reviewer and no credits for one would
    // be left with nothing that anybody may approve.
    site.cooldown -= dt;
    if (site.cooldown <= 0 && ownerChanges(draft, site.id).length < OPEN_PER_SITE) {
      startChange(draft, site, 'owner');
      site.cooldown = 7 + roll(draft) * 5;
    }
  }

  for (const change of draft.changes) {
    const site = siteOf(draft, change.site);
    if (change.stage === 'build') {
      if (site.degraded !== null) continue;
      change.progress += dt / BUILD_SECONDS;
      if (change.runawayAt !== null && change.progress >= change.runawayAt) {
        change.stage = 'runaway';
        change.burning = 0;
        say(draft, `A cycle on ${site.name} is running away.`, 'critical');
      } else if (change.progress >= 1) {
        change.progress = 1;
        change.stage = 'waiting';
        change.waited = 0;
      }
    } else if (change.stage === 'runaway') {
      const burn = Math.min(draft.credits, RUNAWAY_BURN * dt);
      draft.credits -= burn;
      draft.stats.burned += burn;
      change.burned += burn;
      change.burning += dt;
      if (draft.upgrades.cap && change.burning >= 1) stopRunaway(draft, change, 'The budget cap stopped a cycle');
      else if (change.burning >= RUNAWAY_TIMEOUT) stopRunaway(draft, change, 'A runaway cycle timed out');
    } else if (change.stage === 'waiting') {
      change.waited += dt;
    } else if (change.stage === 'live' && change.badIn !== null) {
      change.badIn -= dt;
      if (change.badIn <= 0) {
        change.badIn = null;
        if (site.degraded === null) {
          site.degraded = change.id;
          say(draft, `A go-live on ${site.name} went bad. Roll it back.`, 'critical');
        }
      }
    }
  }

  // Reviewers work through the queue by themselves. An ordinary reviewer
  // cannot take a risky change; that needs a higher tier.
  draft.reviewCharge += (draft.reviewers * dt) / REVIEW_SECONDS;
  while (draft.reviewCharge >= 1) {
    if (!teamApprove(draft, 'reviewer')) {
      draft.reviewCharge = 1;
      break;
    }
    draft.reviewCharge -= 1;
  }
  draft.seniorCharge += (draft.seniors * dt) / REVIEW_SECONDS;
  while (draft.seniorCharge >= 1) {
    if (!teamApprove(draft, 'senior')) {
      draft.seniorCharge = 1;
      break;
    }
    draft.seniorCharge -= 1;
  }

  return settle(draft);
}

export function reduce(state, action) {
  switch (action.type) {
    case 'reset':
      return createGame(action.seed);
    // Puts back a game that was started over by mistake. It comes back paused.
    case 'restore':
      return action.game ? { ...action.game, status: action.game.status === 'won' ? 'won' : 'paused' } : state;
    case 'start':
      return state.status === 'ready' || state.status === 'paused' ? { ...state, status: 'running' } : state;
    case 'pause':
      return state.status === 'running' ? { ...state, status: 'paused' } : state;
    case 'tick':
      return state.status === 'running' ? tick(state) : state;
    case 'add':
      // The first site starts the clock.
      if (state.status === 'ready') return reduce({ ...state, status: 'running' }, action);
      break;
    default:
      break;
  }
  if (state.status !== 'running') return state;

  switch (action.type) {
    case 'add': {
      if (!canAddSite(state)) return state;
      const draft = copy(state);
      draft.credits -= siteCost(draft);
      draft.sites.push({
        id: draft.nextSite,
        name: SITE_NAMES[draft.nextSite],
        phase: 'crawl', // crawl | profile | tailor | live
        progress: 0,
        cooldown: 0,
        degraded: null,
        shared: draft.upgrades.shared,
      });
      draft.nextSite += 1;
      return draft;
    }
    case 'approve': {
      const target =
        action.id === undefined ? nextApprovable(state) : state.changes.find((change) => change.id === action.id);
      if (approvalBlock(state, target)) return state;
      const draft = copy(state);
      draft.attention -= 1;
      goLive(
        draft,
        draft.changes.find((change) => change.id === target.id),
        'you',
      );
      return settle(draft);
    }
    case 'ask': {
      if (!canAsk(state, action.site)) return state;
      const site = state.sites.find((entry) => entry.id === action.site);
      const draft = copy(state);
      startChange(draft, siteOf(draft, site.id), 'you');
      say(draft, `You asked for a change on ${site.name}. Someone else has to approve it.`);
      return draft;
    }
    case 'rollback': {
      const site = state.sites.find((entry) => entry.id === action.site);
      if (!site || site.degraded === null) return state;
      const draft = copy(state);
      const change = draft.changes.find((entry) => entry.id === site.degraded);
      change.stage = 'rolledback';
      draft.credits = Math.max(0, draft.credits - GO_LIVE_CREDITS);
      draft.stats.golives -= 1;
      draft.stats.rollbacks += 1;
      const mine = siteOf(draft, site.id);
      mine.degraded = null;
      mine.cooldown = 3;
      say(draft, `Rolled back the latest go-live on ${site.name}. One action.`, 'good');
      return settle(draft);
    }
    case 'stop': {
      const target = state.changes.find((change) => change.id === action.id);
      if (!target || target.stage !== 'runaway') return state;
      const draft = copy(state);
      stopRunaway(
        draft,
        draft.changes.find((change) => change.id === target.id),
        'You stopped a runaway cycle',
      );
      return settle(draft);
    }
    case 'hire': {
      const cost = action.role === 'senior' ? COSTS.senior : COSTS.reviewer;
      if (state.credits < cost) return state;
      const draft = copy(state);
      draft.credits -= cost;
      if (action.role === 'senior') draft.seniors += 1;
      else draft.reviewers += 1;
      say(
        draft,
        action.role === 'senior'
          ? 'A senior reviewer joined. Risky changes no longer wait for you alone.'
          : 'A reviewer joined. They can approve what you asked for.',
        'good',
      );
      return draft;
    }
    case 'buy': {
      const upgrade = UPGRADES.find((entry) => entry.id === action.upgrade);
      if (!upgrade || state.upgrades[upgrade.id] || state.credits < upgrade.cost) return state;
      const draft = copy(state);
      draft.credits -= upgrade.cost;
      draft.upgrades[upgrade.id] = true;
      say(draft, `${upgrade.name} is on.`, 'good');
      return draft;
    }
    default:
      return state;
  }
}

// One line of advice for the state the player is in.
export function hint(state) {
  if (state.status === 'ready') return 'Add your first site. That starts the clock.';
  if (state.status === 'won') {
    return 'Done. Every change that went live was approved by someone who did not ask for it.';
  }
  if (state.status === 'paused') return 'Paused. The clock is stopped.';
  const waiting = waitingChanges(state);
  const team = state.reviewers + state.seniors;
  if (state.sites.some((site) => site.degraded !== null)) return 'A go-live went bad. Roll it back: it is one action.';
  if (!state.upgrades.cap && state.changes.some((change) => change.stage === 'runaway')) {
    return 'A cycle is running away and burning credits. Stop it.';
  }
  if (state.sites.length === 0) {
    return 'Add your first site. DSTBH crawls it, profiles it and tailors its harness. You only watch.';
  }
  if (waiting.some((change) => change.by === 'you' && change.risky) && state.seniors === 0) {
    return 'Your risky change needs a senior reviewer: you cannot approve your own.';
  }
  if (waiting.some((change) => change.by === 'you') && team === 0) {
    return 'You asked for a change, so you cannot approve it. Add a reviewer.';
  }
  if (waiting.length >= 5 && team === 0) {
    return 'The queue is growing. Agents are not the shortage. Reviewers are: add one.';
  }
  if (waiting.filter((change) => change.risky).length >= 3 && state.seniors === 0) {
    return 'Risky changes need a higher tier. Only you or a senior reviewer can approve them.';
  }
  if (liveSites(state) >= GOAL_SITES) return 'Ten sites are live. Clear everything that is waiting on a person to finish.';
  if (waiting.length >= 3) return 'Changes are built and waiting. Nothing goes live until a person approves it.';
  if (canAddSite(state) && state.sites.length < GOAL_SITES) return 'You can afford another site.';
  if (waiting.length > 0) return 'A change is built and waiting. Nothing goes live until a person approves it.';
  return 'The harnesses are working. Changes arrive on their own.';
}

export function formatClock(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
