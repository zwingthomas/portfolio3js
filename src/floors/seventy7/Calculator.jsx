import { useEffect, useId, useState } from 'react';
import { PLACES, RANGE, placeById } from './facts.js';
import { WHOLE, fieldText, money, parseDollars, percent, split } from './money.js';
import { Line, Slip } from './parts.jsx';

// A value that has stopped changing, so a screen reader hears the answer once
// and not every step of a slider on its way there.
function useSettled(value, delay = 700) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

// The thing to do on this floor: say what you pay now, and read the bill.
// It is printed as a till receipt. What the venue keeps is on the stub that
// has been torn off the end of it.
export default function Calculator({ cents, onCents, placeId, onPlace, fieldRef }) {
  const id = useId();
  const place = placeById(placeId);
  const { pay, keep } = split(cents, place.share);
  const [text, setText] = useState(() => fieldText(cents));
  const [problem, setProblem] = useState('');

  const typed = (event) => {
    const value = event.target.value;
    setText(value);
    const parsed = parseDollars(value);
    if (parsed === null) {
      setProblem('Use dollars and cents, like 249.99.');
    } else if (parsed > RANGE.max) {
      setProblem(`This works out bills up to ${money(RANGE.max).replace('.00', '')}. Enter that or less.`);
    } else {
      setProblem('');
      onCents(parsed);
    }
  };

  // Leaving the field shows the amount the bill below is worked out from.
  const left = () => {
    setText(fieldText(cents));
    setProblem('');
  };

  const slid = (event) => {
    const next = Number(event.target.value) * 100;
    onCents(next);
    setText(fieldText(next));
    setProblem('');
  };

  const summary = `${money(cents)} now. ${money(pay)} with Seventy7Seventy7. You keep ${money(keep)}.`;
  const announced = useSettled(summary);

  return (
    <form className="s7-till" aria-labelledby={`${id}-title`} noValidate onSubmit={(event) => event.preventDefault()}>
      <Slip className="s7-till-main">
        <h2 className="s7-till-title" id={`${id}-title`}>
          Work out the price
        </h2>

        <div className="s7-field">
          <label className="s7-label" htmlFor={`${id}-amount`}>
            What you pay now, each month
          </label>
          <div className="s7-amount" data-invalid={problem ? '' : undefined}>
            <span aria-hidden="true">$</span>
            <input
              ref={fieldRef}
              id={`${id}-amount`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck="false"
              maxLength={10}
              value={text}
              onChange={typed}
              onBlur={left}
              aria-invalid={problem ? true : undefined}
              aria-describedby={`${id}-hint`}
            />
          </div>
          <input
            className="s7-range"
            type="range"
            min={RANGE.min / 100}
            max={RANGE.max / 100}
            step="1"
            value={Math.round(cents / 100)}
            onChange={slid}
            aria-label="What you pay now, each month, in dollars"
            aria-valuetext={summary}
            style={{ '--s7-fill': `${(cents / RANGE.max) * 100}%` }}
          />
          <p className="s7-range-ends" aria-hidden="true">
            <span>{money(RANGE.min).replace('.00', '')}</span>
            <span>{money(RANGE.max).replace('.00', '')}</span>
          </p>
          <p className="s7-hint" id={`${id}-hint`} data-problem={problem ? '' : undefined} role={problem ? 'alert' : undefined}>
            {problem || 'Your platform’s plan, plus any upkeep help you pay for.'}
          </p>
        </div>

        <fieldset className="s7-places">
          <legend className="s7-label">Your place in line</legend>
          <div className="s7-ladder">
            {PLACES.map((entry) => (
              <label key={entry.id} className="s7-rung">
                <input
                  type="radio"
                  name={`${id}-place`}
                  value={entry.id}
                  checked={entry.id === place.id}
                  onChange={() => onPlace(entry.id)}
                  aria-label={`${entry.who}: ${percent(entry.share)}`}
                />
                <span className="s7-rung-box" aria-hidden="true" />
                <span className="s7-rung-share">{percent(entry.share)}</span>
                <span className="s7-rung-bar" aria-hidden="true" style={{ '--s7-rise': entry.share / WHOLE }} />
                <span className="s7-rung-name">{entry.label}</span>
              </label>
            ))}
          </div>
          <p className="s7-places-rule">
            {place.id === 'after'
              ? 'Everyone after the fifth client pays 77.77% of what they pay now.'
              : `${place.who} pays ${percent(place.share)} of what they pay now, and keeps that rate for as long as they stay.`}
          </p>
        </fieldset>

        <dl className="s7-tally">
          <Line label="What you pay now" value={money(cents)} />
          <Line label="Your share of it" value={percent(place.share)} />
          <Line label="With Seventy7Seventy7" value={money(pay)} strong />
        </dl>
      </Slip>

      <Slip className="s7-till-stub" edge="top" key={place.id}>
        <dl className="s7-tally">
          <Line label="You keep" value={money(keep)} strong />
        </dl>
        <p className="s7-stub-note">
          {percent(WHOLE - place.share)} of what you pay now. Example arithmetic, not a quote. Rounded to the cent.
        </p>
      </Slip>

      <p className="sr-only" role="status">
        {announced}
      </p>
    </form>
  );
}
