import { useEffect, useState } from 'react';
import { Figure, StackedBar, Status } from '../../shared/charts.jsx';
import { useInterval, useStoredState } from '../../shared/hooks.js';
import {
  COSTS,
  GOAL_SITES,
  TICK,
  UPGRADES,
  approvalBlock,
  buildStage,
  canAddSite,
  canAsk,
  formatClock,
  hint,
  liveSites,
  nextApprovable,
  openChanges,
  siteCost,
  waitingChanges,
} from './game.js';
import { PartsStrip } from './parts.jsx';

const PHASES = ['crawl', 'profile', 'tailor'];
const PHASE_LABEL = { crawl: 'Crawling', profile: 'Writing the site profile', tailor: 'Tailoring the harness' };
const QUEUE_SHOWN = 7;

function Pips({ value, max, label = '' }) {
  return (
    <span className="ds-pips" role="img" aria-label={`${label}${value} of ${max}`}>
      {Array.from({ length: max }, (_, index) => (
        <i key={index} data-on={index < value || undefined} />
      ))}
    </span>
  );
}

function Bar({ value }) {
  return (
    <span className="ds-bar" aria-hidden="true">
      <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, value))})` }} />
    </span>
  );
}

function SiteCard({ site, game, onAsk }) {
  const open = openChanges(game, site.id);
  const onboarding = site.phase !== 'live';
  const filled = onboarding ? Math.floor(((PHASES.indexOf(site.phase) + site.progress) / PHASES.length) * 10) : 10;
  const degraded = site.degraded !== null;
  return (
    <li className="ds-site" data-state={degraded ? 'degraded' : onboarding ? 'onboarding' : 'live'}>
      <div className="ds-site-head">
        <span className="ds-site-name">{site.name}</span>
        {onboarding ? (
          <span className="ds-site-phase">{PHASE_LABEL[site.phase]}</span>
        ) : degraded ? (
          <Status tone="critical">Degraded</Status>
        ) : (
          <Status tone="good">Live</Status>
        )}
      </div>
      <PartsStrip filled={filled} />
      {!onboarding && (
        <>
          <ul className="ds-site-changes">
            {open.length === 0 && <li className="ds-site-quiet">No change in flight</li>}
            {open.map((change) => (
              <li key={change.id} data-stage={change.stage}>
                <span className="ds-site-change">
                  #{change.id}{' '}
                  {change.stage === 'build' && <code>{buildStage(change.progress)}</code>}
                  {change.stage === 'runaway' && 'running away'}
                  {change.stage === 'waiting' && 'waiting on a person'}
                </span>
                {change.stage === 'build' && <Bar value={change.progress} />}
              </li>
            ))}
          </ul>
          <button type="button" className="ds-mini" disabled={!canAsk(game, site.id)} onClick={() => onAsk(site.id)}>
            Ask for a change
          </button>
        </>
      )}
    </li>
  );
}

// The game itself lives in Dstbh.jsx, which also pauses it whenever this tab
// is not the one in view.
export default function PlayView({ active, game, dispatch }) {
  const [best, setBest] = useStoredState('dstbh.add-a-site.best', null);
  // The game that "Start over" just threw away, until a new one begins.
  const [discarded, setDiscarded] = useState(null);
  const running = game.status === 'running';
  const ready = game.status === 'ready';

  useInterval(() => dispatch({ type: 'tick' }), active && running ? TICK * 1000 : null);

  // Switching to another browser tab stops the clock too.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) dispatch({ type: 'pause' });
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [dispatch]);

  useEffect(() => {
    if (game.status !== 'won') return;
    setBest((previous) => (previous === null || game.time < previous ? game.time : previous));
  }, [game.status, game.time, setBest]);

  // A game in progress can be brought back until the next one starts.
  useEffect(() => {
    if (!ready) setDiscarded(null);
  }, [ready]);

  const startOver = () => {
    if (game.status === 'running' || game.status === 'paused') setDiscarded(game);
    dispatch({ type: 'reset' });
  };
  const bringBack = () => {
    dispatch({ type: 'restore', game: discarded });
    setDiscarded(null);
  };

  const sitesLive = liveSites(game);
  const waiting = waitingChanges(game);
  const runaways = game.changes.filter((change) => change.stage === 'runaway');
  const degraded = game.sites.filter((site) => site.degraded !== null);
  const next = nextApprovable(game);
  const needs = runaways.length + degraded.length + waiting.length;
  const nameOf = (id) => game.sites.find((site) => site.id === id).name;
  const team = game.reviewers + game.seniors;
  const won = game.status === 'won';
  // These two stay focusable while they cannot be used, so a player pressing
  // one over and over with the keyboard never loses their place.
  const canApprove = running && Boolean(next) && game.attention >= 1;
  const canAdd = canAddSite(game);
  const hidden = Math.max(0, waiting.length - QUEUE_SHOWN);

  return (
    <div className="ds-game" data-status={game.status}>
      <div className="ds-game-bar">
        <dl className="ds-game-stats">
          <div>
            <dt>Clock</dt>
            <dd>{formatClock(game.time)}</dd>
          </div>
          <div>
            <dt>Credits</dt>
            <dd>{Math.floor(game.credits)}</dd>
          </div>
          <div>
            <dt>Sites live</dt>
            <dd>
              {sitesLive}
              <span> / {GOAL_SITES}</span>
            </dd>
          </div>
          <div>
            <dt>
              Waiting<span className="ds-roomy"> on a person</span>
            </dt>
            <dd>{needs}</dd>
          </div>
          <div>
            <dt>Attention</dt>
            <dd>
              <Pips value={game.attention} max={game.attentionMax} />
            </dd>
          </div>
          <div className="ds-roomy">
            <dt>Best time</dt>
            <dd>{best === null ? <span>none yet</span> : formatClock(best)}</dd>
          </div>
        </dl>
        <div className="ds-game-controls">
          <p className="ds-game-best">
            Best time <b>{best === null ? 'none yet' : formatClock(best)}</b>
          </p>
          {game.status === 'paused' && (
            <button type="button" className="ds-button" onClick={() => dispatch({ type: 'start' })}>
              Resume
            </button>
          )}
          {running && (
            <button type="button" className="ds-button ds-button-quiet" onClick={() => dispatch({ type: 'pause' })}>
              Pause
            </button>
          )}
          {ready && discarded ? (
            <button type="button" className="ds-button ds-button-quiet" onClick={bringBack}>
              Undo start over
            </button>
          ) : (
            <button type="button" className="ds-button ds-button-quiet" disabled={ready} onClick={startOver}>
              Start over
            </button>
          )}
        </div>
      </div>

      <div className="ds-game-hint">
        <p className="ds-game-hint-text">
          {ready && discarded ? 'Started over. Undo brings your game back, paused where it was.' : hint(game)}
        </p>
        <p className="ds-flag">Game · no number here is real</p>
      </div>

      {won && (
        <div className="ds-game-won">
          <div>
            <p className="ds-game-won-time">{formatClock(game.time)}</p>
            <p>
              Ten sites live, nothing waiting on a person.
              {best !== null && ` Best so far: ${formatClock(best)}.`}
            </p>
            <p className="ds-game-won-stats">
              {game.stats.golives} changes live · {game.stats.rollbacks} rolled back ·{' '}
              {Math.round(game.stats.burned)} credits burned by runaway cycles
            </p>
            <button type="button" className="ds-button" onClick={() => dispatch({ type: 'reset' })}>
              Play again
            </button>
          </div>
          <Figure
            level={2}
            title="Who gave the approvals"
            simulated
            note="The fewer of these that had to be you, the better the system was working."
            table={{
              columns: ['Approved by', { label: 'Approvals', align: 'end' }],
              rows: [
                ['You', game.stats.byYou],
                ['Reviewers', game.stats.byTeam],
              ],
            }}
          >
            <StackedBar
              segments={[
                { label: 'You', value: game.stats.byYou, color: 'var(--ds-ramp-3)' },
                { label: 'Reviewers', value: game.stats.byTeam, color: 'var(--ds-ramp-1)' },
              ]}
            />
          </Figure>
        </div>
      )}

      <div className="ds-game-grid">
        <section className="ds-game-col ds-game-queue" aria-label="Needs a person">
          <h2>
            Needs a person <span>{needs}</span>
          </h2>
          <button
            type="button"
            className="ds-button ds-wide"
            aria-disabled={!canApprove}
            onClick={() => canApprove && dispatch({ type: 'approve' })}
          >
            Approve the oldest
            <Pips value={game.attention} max={game.attentionMax} label=", attention left: " />
          </button>
          {needs === 0 && (
            <p className="ds-game-empty">
              {game.sites.length === 0
                ? 'Nothing yet. Everything a person has to do will show up here, and nothing else will.'
                : 'Nothing is waiting on a person.'}
            </p>
          )}
          <ul className="ds-queue">
            {runaways.map((change) => (
              <li key={`runaway-${change.id}`} data-urgent>
                <div>
                  <Status tone="critical">Runaway cycle</Status>
                  <span className="ds-queue-site">{nameOf(change.site)}</span>
                  <span className="ds-queue-note">{Math.round(change.burned)} credits burned so far</span>
                </div>
                {game.upgrades.cap ? (
                  <span className="ds-queue-note">The budget cap is stopping it.</span>
                ) : (
                  <button type="button" className="ds-mini ds-mini-strong" disabled={!running} onClick={() => dispatch({ type: 'stop', id: change.id })}>
                    Stop it
                  </button>
                )}
              </li>
            ))}
            {degraded.map((site) => (
              <li key={`degraded-${site.id}`} data-urgent>
                <div>
                  <Status tone="critical">A go-live went bad</Status>
                  <span className="ds-queue-site">{site.name}</span>
                </div>
                <button type="button" className="ds-mini ds-mini-strong" disabled={!running} onClick={() => dispatch({ type: 'rollback', site: site.id })}>
                  Roll back
                </button>
              </li>
            ))}
            {waiting.slice(0, QUEUE_SHOWN).map((change) => {
              const block = approvalBlock(game, change);
              const mine = change.by === 'you';
              return (
                <li key={change.id}>
                  <div>
                    <span className="ds-queue-id">#{change.id}</span>
                    <span className="ds-queue-site">{nameOf(change.site)}</span>
                    {change.risky && <Status tone="warning">Risky · higher tier</Status>}
                    <span className="ds-queue-note">
                      {mine
                        ? team === 0
                          ? 'You asked, so you cannot approve. Add a reviewer.'
                          : change.risky && game.seniors === 0
                            ? 'You asked, and it is risky. A senior reviewer has to take it.'
                            : 'You asked, so a reviewer will take it.'
                        : 'Asked for by the site’s owner'}
                    </span>
                  </div>
                  {!mine && (
                    <button
                      type="button"
                      className="ds-mini"
                      disabled={!running || Boolean(block)}
                      onClick={() => dispatch({ type: 'approve', id: change.id })}
                    >
                      Approve
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {hidden > 0 && <p className="ds-game-empty">and {hidden} more waiting behind these.</p>}
        </section>

        <section className="ds-game-col ds-game-sites" aria-label="Sites">
          <h2>
            Sites <span>{game.sites.length}</span>
          </h2>
          <button
            type="button"
            className="ds-button ds-wide"
            aria-disabled={!canAdd}
            onClick={() => canAdd && dispatch({ type: 'add' })}
          >
            {game.sites.length === 0 ? 'Add your first site' : 'Add a site'}
            <span className="ds-cost">{siteCost(game)} credits</span>
          </button>
          {game.sites.length === 0 && (
            <p className="ds-game-empty">
              A site goes in as a URL. DSTBH crawls it, writes its profile and tailors its harness: ten parts, shown
              as ten squares.
            </p>
          )}
          <ul className="ds-sites">
            {game.sites.map((site) => (
              <SiteCard key={site.id} site={site} game={game} onAsk={(id) => dispatch({ type: 'ask', site: id })} />
            ))}
          </ul>
        </section>

        <section className="ds-game-col ds-game-team" aria-label="Reviewers and upgrades">
          <h2>Reviewers</h2>
          <ul className="ds-shop">
            <li>
              <div>
                <b>
                  Reviewer <span>{game.reviewers}</span>
                </b>
                <p>Approves an ordinary change every five seconds, including the ones you asked for.</p>
              </div>
              <button
                type="button"
                className="ds-mini"
                disabled={!running || game.credits < COSTS.reviewer}
                onClick={() => dispatch({ type: 'hire', role: 'reviewer' })}
              >
                Add · {COSTS.reviewer}
              </button>
            </li>
            <li>
              <div>
                <b>
                  Senior reviewer <span>{game.seniors}</span>
                </b>
                <p>A higher tier: also approves risky changes.</p>
              </div>
              <button
                type="button"
                className="ds-mini"
                disabled={!running || game.credits < COSTS.senior}
                onClick={() => dispatch({ type: 'hire', role: 'senior' })}
              >
                Add · {COSTS.senior}
              </button>
            </li>
          </ul>
          <h2>Upgrades</h2>
          <ul className="ds-shop">
            {UPGRADES.map((upgrade) => (
              <li key={upgrade.id} data-owned={game.upgrades[upgrade.id] || undefined}>
                <div>
                  <b>{upgrade.name}</b>
                  <p>{upgrade.effect}</p>
                </div>
                {game.upgrades[upgrade.id] ? (
                  <Status tone="good">On</Status>
                ) : (
                  <button
                    type="button"
                    className="ds-mini"
                    disabled={!running || game.credits < upgrade.cost}
                    onClick={() => dispatch({ type: 'buy', upgrade: upgrade.id })}
                  >
                    Buy · {upgrade.cost}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="ds-game-col ds-game-log" aria-label="Log">
          <h2>Log</h2>
          <ol className="ds-log" aria-live="polite">
            {game.log.length === 0 && <li className="ds-game-empty">Nothing has happened yet.</li>}
            {game.log.map((entry) => (
              <li key={entry.id} data-tone={entry.tone}>
                <time>{formatClock(entry.time)}</time>
                {entry.text}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
