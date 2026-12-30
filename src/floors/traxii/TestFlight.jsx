import { useEffect, useId, useRef, useState } from 'react';
import { looksLikeEmail, sendMail } from '../../shared/email.js';
import { useBuilding } from '../../building/context.js';
import { CHANNELS, DECEMBER_BUILD } from './data.js';
import { Icon, LinkButton } from './parts.jsx';
import { EMPTY, LIMIT, compose, withField } from './request.js';

// The fields that must be right before a request is sent, in the order they
// stand on the page.
const REQUIRED = ['name', 'email', 'platform'];

function check(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Add your name.';
  if (!looksLikeEmail(form.email)) errors.email = 'That address does not look complete.';
  if (!form.platform) errors.platform = 'Choose iPhone or Android.';
  return errors;
}

// The TestFlight tab: how builds go out, and a form that asks me for one. The
// form follows the opening lines in the document, so on a narrow screen it is
// the second thing on the page; on a wide one it stands beside them.
//
// What has been typed (`form`) is the floor's to keep, so that a look at
// another tab does not throw it away; `onForm` changes it. The floor forgets
// it when the visitor leaves for another floor.
export default function TestFlight({ form, onForm }) {
  const id = useId();
  const { ride } = useBuilding();
  // The trap for form-filling robots: a field no visitor sees. It stays in
  // this tab and is never handed to the floor to keep.
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState({});
  // What was wrong at the last try to send, said once for a screen reader.
  // The lines under the fields are read only when the focus moves to their
  // field, and it does not move when it is already there.
  const [told, setTold] = useState(null);
  const [state, setState] = useState({ phase: 'idle' });
  const sending = state.phase === 'sending';
  // True from the moment a request sets off until it is answered. The button
  // stays where the keyboard can find it meanwhile (it is only marked as
  // unavailable), so this is what stops a second press from sending twice.
  const busy = useRef(false);

  // The confirmation is much shorter than the form it replaces, so bring it
  // into view and put the focus on it. Asking again starts back at the name.
  const sent = useRef(null);
  const again = useRef(false);
  const phase = state.phase;
  useEffect(() => {
    if (phase === 'sent' && sent.current) {
      sent.current.focus({ preventScroll: true });
      sent.current.scrollIntoView({ block: 'nearest' });
    }
    if (phase === 'idle' && again.current) {
      again.current = false;
      const field = document.getElementById(`${id}-name`);
      if (field) field.focus();
    }
  }, [phase, id]);
  const askAgain = () => {
    again.current = true;
    setState({ phase: 'idle' });
  };

  const set = (field) => (event) => {
    const value = event.target.value;
    onForm((current) => withField(current, field, value));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
    // What was said about the last try is out of date once anything is changed.
    if (told) setTold(null);
  };

  // The platform choice as the keyboard reaches it: the one that is chosen,
  // or the first.
  const platformId = `${id}-platform-${(form.platform || CHANNELS[0].platform).toLowerCase()}`;

  // Enter in a one-line field sends a form, and a phone labels that key
  // "next" in these two. So here it does what the label says and goes on to
  // the next thing to fill in.
  const onward = (nextId) => (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    // Enter that only settles a word being composed is not for the form.
    // (Safari reports that one with key code 229 instead of saying so.)
    if ((event.nativeEvent && event.nativeEvent.isComposing) || event.keyCode === 229) return;
    event.preventDefault();
    const next = document.getElementById(nextId);
    if (next) next.focus();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return;
    const found = check(form);
    setErrors(found);
    const wrong = REQUIRED.filter((field) => found[field]);
    if (wrong.length) {
      setTold((last) => ({ turn: last ? last.turn + 1 : 1, text: wrong.map((field) => found[field]).join(' ') }));
      const target = document.getElementById(wrong[0] === 'platform' ? platformId : `${id}-${wrong[0]}`);
      if (target) target.focus();
      return;
    }
    setTold(null);
    busy.current = true;
    setState({ phase: 'sending' });
    try {
      const result = await sendMail({
        name: form.name,
        email: form.email,
        subject: 'Traxii TestFlight request',
        message: compose(form),
        trap: website,
      });
      // A filled trap also comes back as a dry run; that is not this notice.
      const dryRun = Boolean(result.dryRun) && !website;
      setState({ phase: 'sent', dryRun, name: form.name.trim(), platform: form.platform });
      onForm(EMPTY);
      setWebsite('');
    } catch (error) {
      // The typed text stays where it is, so nothing has to be written twice.
      setState({ phase: 'error', message: error.message });
    } finally {
      busy.current = false;
    }
  };

  return (
    <div className="tx-tf">
      <header className="tx-tf-head">
        <h2>Get a build</h2>
        <p className="tx-lede">
          The app is pre-release and goes out as internal test builds. There is no public link, so the way in is to
          ask.
        </p>
        <dl className="tx-defs tx-tf-channels">
          {CHANNELS.map((channel) => (
            <div key={channel.platform}>
              <dt>{channel.platform}</dt>
              <dd>
                {channel.channel}
                <span>{channel.needs}</span>
              </dd>
            </div>
          ))}
        </dl>
      </header>

      <section className="tx-panel tx-form-panel" aria-labelledby={`${id}-title`}>
        {state.phase === 'sent' ? (
          <div className="tx-sent" role="status" tabIndex={-1} ref={sent}>
            <span className="tx-sent-mark">
              <Icon name="mail" size={22} />
            </span>
            <h3 id={`${id}-title`}>Request sent</h3>
            <p>
              Thanks, {state.name}. I have your request for {state.platform === 'iPhone' ? 'an iPhone' : 'an Android'}{' '}
              build. I add people as seats open.
            </p>
            {state.dryRun && (
              <p className="tx-dry">
                Dry run: this copy of the site is a development build, so nothing was actually sent.
              </p>
            )}
            <button type="button" className="tx-btn" onClick={askAgain}>
              Send another request
            </button>
          </div>
        ) : (
          <form className="tx-form" onSubmit={submit} noValidate aria-busy={sending}>
            <h3 id={`${id}-title`}>Request a build</h3>

            <div className="tx-field" data-invalid={errors.name ? true : undefined}>
              <label htmlFor={`${id}-name`}>Name</label>
              <input
                id={`${id}-name`}
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                required
                maxLength={LIMIT.name}
                value={form.name}
                onChange={set('name')}
                onKeyDown={onward(`${id}-email`)}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? `${id}-name-error` : undefined}
              />
              {errors.name && (
                <p className="tx-error" id={`${id}-name-error`}>
                  {errors.name}
                </p>
              )}
            </div>

            <div className="tx-field" data-invalid={errors.email ? true : undefined}>
              <label htmlFor={`${id}-email`}>Email</label>
              <input
                id={`${id}-email`}
                type="email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                required
                maxLength={LIMIT.email}
                value={form.email}
                onChange={set('email')}
                onKeyDown={onward(platformId)}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={`${id}-email-hint${errors.email ? ` ${id}-email-error` : ''}`}
              />
              <p className="tx-hint" id={`${id}-email-hint`}>
                Use the address on your Apple or Google account. The invitation goes there.
              </p>
              {errors.email && (
                <p className="tx-error" id={`${id}-email-error`}>
                  {errors.email}
                </p>
              )}
            </div>

            <fieldset className="tx-field tx-choice" data-invalid={errors.platform ? true : undefined}>
              <legend>Platform</legend>
              <div className="tx-choice-row">
                {CHANNELS.map((channel) => {
                  const key = channel.platform.toLowerCase();
                  return (
                    <label key={key} htmlFor={`${id}-platform-${key}`}>
                      <input
                        id={`${id}-platform-${key}`}
                        type="radio"
                        name={`${id}-platform`}
                        value={channel.platform}
                        required
                        checked={form.platform === channel.platform}
                        onChange={set('platform')}
                        aria-describedby={errors.platform ? `${id}-platform-error` : undefined}
                      />
                      <span>{channel.platform}</span>
                    </label>
                  );
                })}
              </div>
              {errors.platform && (
                <p className="tx-error" id={`${id}-platform-error`}>
                  {errors.platform}
                </p>
              )}
            </fieldset>

            <div className="tx-field">
              <label htmlFor={`${id}-device`}>
                Device and OS version <span>optional</span>
              </label>
              <input
                id={`${id}-device`}
                type="text"
                placeholder="iPhone 15, iOS 18.2"
                autoComplete="off"
                maxLength={LIMIT.device}
                value={form.device}
                onChange={set('device')}
              />
            </div>

            <div className="tx-field">
              <label htmlFor={`${id}-why`}>
                Why you want in <span>optional</span>
              </label>
              <textarea id={`${id}-why`} rows={3} maxLength={LIMIT.why} value={form.why} onChange={set('why')} />
            </div>

            <div className="tx-trap" aria-hidden="true">
              <label htmlFor={`${id}-website`}>Leave this field empty</label>
              <input
                id={`${id}-website`}
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </div>

            {told && (
              <p className="sr-only" role="alert" key={told.turn}>
                {told.text}
              </p>
            )}

            {state.phase === 'error' && (
              <div className="tx-fail-box">
                <p className="tx-fail" role="alert">
                  {state.message}
                </p>
                {/* The message names another way to reach me. The Contact floor is where that is. */}
                <LinkButton onClick={() => ride('contact')}>Ride to the Contact floor</LinkButton>
              </div>
            )}

            <button type="submit" className="tx-btn" data-kind="primary" data-wide aria-disabled={sending || undefined}>
              {sending ? 'Sending…' : 'Request a build'}
            </button>
            <p className="tx-form-note">This sends me one message. I add people as seats open.</p>
          </form>
        )}
      </section>

      <div className="tx-prose tx-tf-info">
        <h3>Why there is no link</h3>
        <p>
          TestFlight’s internal testing has a fixed, small number of seats and no public invitation link. Each tester
          is added by hand. I add people as seats open.
        </p>

        <h3>What you would be testing</h3>
        <ul className="tx-list">
          {DECEMBER_BUILD.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>
          It is version 0.1 and it talks to one backend. New builds are cut hourly, and there have been 130 so far, so
          what you install will not stay the newest for long.
        </p>
      </div>
    </div>
  );
}
