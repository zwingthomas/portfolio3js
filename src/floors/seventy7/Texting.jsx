import { useEffect, useState } from 'react';
import { useReducedMotion } from '../../shared/hooks.js';
import { CHANGE, TEXTS } from './facts.js';
import { Icon, Slip } from './parts.jsx';

// How far an exchange has got: the text is out, someone is answering, the
// answer is in, and (for a change) the venue has said yes.
const SAID = 0;
const ANSWERING = 1;
const ANSWERED = 2;
const APPROVED = 3;

// A demonstration of texting a change, using the three exchanges printed on
// the business's site. `cue` is { id, run }: which exchange to play, and a
// counter so that asking for the same one again plays it again. Nothing typed
// or pressed here goes anywhere.
export default function Texting({ cue, onCue }) {
  const reduced = useReducedMotion();
  const sample = TEXTS.find((entry) => entry.id === cue.id) ?? TEXTS[0];
  // The first exchange is on the page already answered; one that is asked for
  // plays from the start.
  const [stage, setStage] = useState(ANSWERED);
  const [played, setPlayed] = useState(cue);
  if (played !== cue) {
    setPlayed(cue);
    setStage(reduced ? ANSWERED : SAID);
  }

  useEffect(() => {
    if (stage !== SAID && stage !== ANSWERING) return undefined;
    const timer = setTimeout(() => setStage(stage + 1), stage === SAID ? 650 : 1100);
    return () => clearTimeout(timer);
  }, [stage, cue]);

  const change = sample.kind === 'change';
  // Which lines of the list have happened.
  const done = stage >= APPROVED ? 4 : stage >= ANSWERED ? 2 : 1;

  return (
    <div className="s7-text">
      <div className="s7-phone">
        <fieldset className="s7-say">
          <legend>Pick a text to send</legend>
          {TEXTS.map((entry) => (
            <label key={entry.id} className="s7-say-option">
              <input
                type="radio"
                name="s7-say"
                value={entry.id}
                checked={entry.id === sample.id}
                onChange={() => onCue(entry.id)}
              />
              <span>{entry.said}</span>
            </label>
          ))}
        </fieldset>

        <div className="s7-thread" role="log" aria-label="The exchange" aria-live="polite">
          <p className="s7-bubble" data-from="you" key={`${cue.id}-${cue.run}-said`}>
            <span className="s7-bubble-who">You text</span>
            {sample.said}
          </p>
          {stage === ANSWERING && (
            <p className="s7-bubble" data-from="them" data-typing="">
              <span className="sr-only">A person is answering</span>
              <i aria-hidden="true" />
              <i aria-hidden="true" />
              <i aria-hidden="true" />
            </p>
          )}
          {stage >= ANSWERED && (
            <p className="s7-bubble" data-from="them">
              <span className="s7-bubble-who">A person answers</span>
              {sample.reply}
            </p>
          )}
          {stage >= APPROVED && (
            <p className="s7-thread-state">
              <Icon name="check" size={15} />
              You approved it. It is live.
            </p>
          )}
        </div>

        <div className="s7-phone-foot">
          {change && stage === ANSWERED && (
            <button type="button" className="s7-btn" data-kind="solid" onClick={() => setStage(APPROVED)}>
              <Icon name="check" />
              Approve the preview
            </button>
          )}
          <button type="button" className="s7-btn" data-kind="quiet" onClick={() => onCue(sample.id)}>
            <Icon name="replay" />
            Play it again
          </button>
        </div>
      </div>

      <Slip className="s7-chit">
        <h3 className="s7-chit-title">{change ? 'What happens to a change' : 'A person, every time'}</h3>
        {change ? (
          <ol className="s7-checks">
            {CHANGE.map((line, index) => (
              <li key={line} data-done={index < done ? '' : undefined}>
                <span className="s7-check" aria-hidden="true">
                  {index < done && <Icon name="check" size={14} />}
                </span>
                <span>
                  {line}
                  <span className="sr-only">{index < done ? ' Done.' : ' Not yet.'}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <ol className="s7-checks">
            <li data-done="">
              <span className="s7-check" aria-hidden="true">
                <Icon name="check" size={14} />
              </span>
              <span>You text.</span>
            </li>
            <li data-done={stage >= ANSWERED ? '' : undefined}>
              <span className="s7-check" aria-hidden="true">
                {stage >= ANSWERED && <Icon name="check" size={14} />}
              </span>
              <span>A person answers. No phone tree, and no bot pretending to be a person.</span>
            </li>
          </ol>
        )}
        <p className="s7-chit-note">
          A demonstration, with the three examples printed on the business’s site. Nothing you pick or press here is
          sent anywhere.
        </p>
      </Slip>
    </div>
  );
}
