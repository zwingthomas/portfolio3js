import { useMemo, useState } from 'react';
import { FLOORS } from '../../building/floors.js';
import { useBuilding } from '../../building/context.js';
import { SERIES, Status } from '../../shared/charts.jsx';
import {
  MOVING_PHASES,
  PHASE_NOTES,
  POSITIONS,
  REQUESTS,
  REST_NOTES,
  planRide,
} from './liftPlan.js';
import { ArrowIcon } from './icons.jsx';

// Each moving phase keeps one colour, whichever of them a ride uses.
const PHASE_COLOR = Object.fromEntries(MOVING_PHASES.map((phase, index) => [phase, SERIES[index]]));

const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`;

function FloorSelect({ id, label, value, onChange }) {
  return (
    <label className="mr-field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {FLOORS.map((floor, index) => (
          <option key={floor.slug} value={index}>
            {floor.key} · {floor.name}
          </option>
        ))}
      </select>
    </label>
  );
}

// Pick where you are and what you ask for; see the phases the lift passes
// through. The plan is computed by the same branches the real lift takes.
export default function LiftExplorer() {
  const { index: here, ride } = useBuilding();
  const [fromFloor, setFromFloor] = useState(here);
  const [position, setPosition] = useState('room');
  const [toFloor, setToFloor] = useState(2);
  const [request, setRequest] = useState('visit');
  // The phase under the pointer: its segment and its row light up together.
  const [hot, setHot] = useState(null);

  const plan = useMemo(
    () => planRide({ fromFloor, position, toFloor, request }),
    [fromFloor, position, toFloor, request],
  );
  const call = REQUESTS.find((entry) => entry.id === request).call;
  const rideable = position === 'room' && fromFloor === here && request === 'visit' && toFloor !== here;
  const low = Math.min(fromFloor, toFloor);
  const high = Math.max(fromFloor, toFloor);

  // Why the button can or cannot run this plan, said for the plan in hand.
  let hint = `You are standing in this room, so this plan is the ride you would take to ${FLOORS[toFloor].name}.`;
  if (position !== 'room' || fromFloor !== here) {
    hint = `This plan starts somewhere you are not. Set the start to standing in the room on ${FLOORS[here].key} · ${FLOORS[here].name}, and this button runs it for real.`;
  } else if (request !== 'visit') {
    hint = 'This button can only walk you into a floor. Set the request to "walk in", and it runs the plan for real.';
  } else if (toFloor === here) {
    hint = 'You are already on this floor. Ask for a different one, and this button runs the plan for real.';
  }

  return (
    <div className="mr-lift">
      <form className="mr-lift-form" onSubmit={(event) => event.preventDefault()}>
        <fieldset>
          <legend>You are</legend>
          <div className="mr-fields">
            <label className="mr-field" htmlFor="mr-lift-position">
              <span>Where</span>
              <select id="mr-lift-position" value={position} onChange={(event) => setPosition(event.target.value)}>
                {POSITIONS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>
            <FloorSelect id="mr-lift-from" label="On floor" value={fromFloor} onChange={setFromFloor} />
          </div>
        </fieldset>
        <fieldset>
          <legend>You ask to</legend>
          <div className="mr-fields">
            <label className="mr-field" htmlFor="mr-lift-request">
              <span>Request</span>
              <select id="mr-lift-request" value={request} onChange={(event) => setRequest(event.target.value)}>
                {REQUESTS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>
            <FloorSelect id="mr-lift-to" label="On floor" value={toFloor} onChange={setToFloor} />
          </div>
        </fieldset>
      </form>

      <div className="mr-lift-out">
        <div className="mr-shaft-wrap" aria-hidden="true">
          <div className="mr-shaft">
            {[...FLOORS.keys()].reverse().map((index) => (
              <span
                key={index}
                className="mr-shaft-cell"
                data-from={index === fromFloor || undefined}
                data-to={index === toFloor || undefined}
                data-path={(index > low && index < high) || undefined}
              >
                {FLOORS[index].key}
              </span>
            ))}
          </div>
          <p className="mr-shaft-key">
            <span data-key="from">start</span>
            <span data-key="to">goal</span>
          </p>
        </div>

        <div className="mr-lift-plan">
          <div className="mr-lift-top">
            {/* The one line that is read out when a choice changes the plan. */}
            <p className="mr-lift-total" aria-live="polite" aria-atomic="true">
              <strong data-words={plan.steps.length ? undefined : 'true'}>
                {plan.steps.length ? seconds(plan.total) : 'Nothing moves'}
              </strong>
              <span>
                {plan.steps.length
                  ? `${plan.steps.length} ${plan.steps.length === 1 ? 'phase' : 'phases'}, then it rests in `
                  : 'The lift is already there, resting in '}
                <code>{plan.rest}</code>
              </span>
            </p>
            <p className="mr-lift-call">
              <span>the page calls</span>
              <code>
                lift.{call}({toFloor})
              </code>
            </p>
          </div>

          {plan.steps.length > 0 && (
            <div
              className="mr-lift-bar"
              role="img"
              aria-label={plan.steps.map((step) => `${step.phase} ${step.ms} milliseconds`).join(', ')}
              data-hot={hot ? 'true' : undefined}
            >
              {plan.steps.map((step) => (
                <span
                  key={step.phase}
                  className="mr-lift-seg"
                  data-hot={hot === step.phase || undefined}
                  style={{ flexGrow: step.ms, background: PHASE_COLOR[step.phase] }}
                  onPointerEnter={() => setHot(step.phase)}
                  onPointerLeave={() => setHot(null)}
                />
              ))}
            </div>
          )}

          <ol className="mr-phases">
            {plan.steps.map((step) => (
              <li
                key={step.phase}
                data-hot={hot === step.phase || undefined}
                onPointerEnter={() => setHot(step.phase)}
                onPointerLeave={() => setHot(null)}
              >
                <span className="mr-phase-swatch" style={{ background: PHASE_COLOR[step.phase] }} aria-hidden="true" />
                <code className="mr-phase-name">{step.phase}</code>
                <span className="mr-phase-note">
                  {PHASE_NOTES[step.phase]}
                  {step.phase === 'travel' &&
                    ` ${step.distance} ${step.distance === 1 ? 'floor' : 'floors'} ${step.heading}.`}
                </span>
                <span className="mr-phase-time">{step.ms} ms</span>
              </li>
            ))}
            <li className="mr-phase-rest">
              <Status tone="good">
                <code className="mr-phase-name">{plan.rest}</code>
              </Status>
              <span className="mr-phase-note">{REST_NOTES[plan.rest]}</span>
              <span className="mr-phase-time">rest</span>
            </li>
          </ol>

          <div className="mr-lift-ride">
            <button
              type="button"
              className="mr-button"
              disabled={!rideable}
              onClick={() => ride(FLOORS[toFloor].slug)}
            >
              Take this ride
              <ArrowIcon />
            </button>
            <p>{hint}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
