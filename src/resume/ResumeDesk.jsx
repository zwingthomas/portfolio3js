import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Overlay from '../shared/Overlay.jsx';
import { useCopy } from '../shared/hooks.js';
import { href, pushRoute, replaceRoute } from '../shared/route.js';
import { PROFILE } from '../content/profile.js';
import { RESUME_ROLES } from '../content/resumeRoles.js';
import { RESUMES, resumeById, resumeText } from '../content/resumes.js';
import { ADJACENT, DIRECT, GAP, matchJob } from './match.js';
import Sheet from './Sheet.jsx';
import './desk.css';

const IDS = RESUMES.map((resume) => resume.id);
const ROLE = Object.fromEntries(RESUME_ROLES.map((role) => [role.id, role]));

const LEVELS = [
  { level: DIRECT, title: 'Direct evidence', note: 'Work I have done, with where it happened.' },
  { level: ADJACENT, title: 'Adjacent', note: 'Related work. Read the sentence before counting it.' },
  { level: GAP, title: 'Not claimed', note: 'In the posting, not in my record.' },
];

function Matcher({ current, onOpen }) {
  const [text, setText] = useState('');
  const deferred = useDeferredValue(text);
  const result = useMemo(() => matchJob(deferred, IDS), [deferred]);
  const best = result && result.best ? ROLE[result.best] : null;
  const section = useRef(null);
  const shown = Boolean(result);

  // The reading appears below the versions, so bring it into view once: with
  // a glide, unless the visitor has asked for less motion.
  useEffect(() => {
    if (!shown || !section.current) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    section.current.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }, [shown]);

  return (
    <section className="matcher" aria-labelledby="matcher-title" ref={section}>
      <h3 id="matcher-title">Match a job description</h3>
      <p className="matcher-note">
        Paste the posting. It is read here in your browser and sent nowhere.
      </p>
      <label className="sr-only" htmlFor="matcher-text">
        Job description
      </label>
      <textarea
        id="matcher-text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Paste a job description…"
        rows={5}
        spellCheck={false}
      />
      {text.trim() && !result && <p className="matcher-hint">Keep going: a few sentences are enough.</p>}
      {result && (
        <div className="matcher-result" aria-live="polite">
          {best ? (
            <div className="matcher-best">
              <p>
                <span>Best version for this posting</span>
                <strong>{best.title}</strong>
              </p>
              {result.best === current ? (
                <em>You are reading it.</em>
              ) : (
                <button type="button" onClick={() => onOpen(result.best)}>
                  Open it
                </button>
              )}
            </div>
          ) : (
            <p className="matcher-hint">
              I do not recognize enough of this posting to pick a version. The agent-harness version is the
              one I would send by default.
            </p>
          )}
          <p className="matcher-tally">
            Of the {result.found.length} requirements I recognize: <b>{result.counts.direct}</b> with direct
            evidence, <b>{result.counts.adjacent}</b> adjacent, <b>{result.counts.gap}</b> not claimed.
            {result.years && (
              <>
                {' '}
                The posting asks for {result.years.asked}+ years; I have {result.years.mine}+
                {result.years.met ? '.' : ', which is short of that.'}
              </>
            )}
          </p>
          {LEVELS.map(({ level, title, note }) => {
            const rows = result.found.filter((item) => item.level === level);
            if (!rows.length) return null;
            return (
              <details key={level} className="matcher-group" data-level={level} open>
                <summary>
                  <span className="matcher-mark" aria-hidden="true" />
                  {title}
                  <span className="matcher-count">{rows.length}</span>
                </summary>
                <p className="matcher-groupnote">{note}</p>
                <ul>
                  {rows.map((row) => (
                    <li key={row.label}>
                      <strong>{row.label}</strong>
                      <span>{row.evidence}</span>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
          <p className="matcher-foot">
            This is a keyword reading against a fixed list, not a judgment. Anything it missed, ask me.
          </p>
        </div>
      )}
    </section>
  );
}

export default function ResumeDesk({ variant, onClose }) {
  const resume = resumeById(variant);
  const role = ROLE[resume.id];
  const paper = useRef(null);
  const [copiedText, copyText] = useCopy();
  const [copiedLink, copyLink] = useCopy();

  // An unknown version in the address settles on the default one.
  useEffect(() => {
    if (variant !== resume.id) replaceRoute(href('resume', resume.id));
  }, [variant, resume.id]);

  // While the desk is open the document says so, which is what lets its print
  // rules take over the page (desk.css) and keeps them off it afterwards.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('desk-open');
    return () => root.classList.remove('desk-open');
  }, []);

  // A new version starts at the top of its page. On a wide screen the paper
  // scrolls by itself, beside the versions. On a narrow one the whole desk is
  // one long page with the matcher under the paper, so a version opened from
  // down there would change out of sight: the page is brought back to the top
  // of the paper. It is left alone when that is already in view, which is how
  // it is for a visitor choosing from the row of versions just above it.
  const showing = useRef(resume.id);
  useEffect(() => {
    const sheet = paper.current;
    if (!sheet) return;
    sheet.scrollTop = 0;
    // Opening the desk is not a change of version.
    if (showing.current === resume.id) return;
    showing.current = resume.id;
    const page = sheet.parentElement;
    if (!page || page.scrollHeight <= page.clientHeight) return;
    if (sheet.getBoundingClientRect().top < page.getBoundingClientRect().top) sheet.scrollIntoView({ block: 'start' });
  }, [resume.id]);

  // While the desk is open the tab is named for the résumé, which is also the
  // file name a browser offers when the page is saved as a PDF.
  useEffect(() => {
    const before = document.title;
    document.title = `${PROFILE.name} - ${role.title}`;
    return () => {
      document.title = before;
    };
  }, [role.title]);

  const choose = (id) => replaceRoute(href('resume', id));
  const link = `${window.location.origin}${window.location.pathname}${href('resume', resume.id)}`;
  const pdf = `${import.meta.env.BASE_URL}resumes/${resume.file}`;

  return (
    <Overlay label="Résumé desk" onClose={onClose} className="overlay-desk">
      <div className="desk">
        <header className="desk-head">
          <div>
            <h2>Résumé desk</h2>
            <p className="desk-lede">
              Six versions of one record. The facts are the same in each; what changes is what leads.
              Pick the kind of role you are hiring for, or paste the posting and I will pick.
            </p>
          </div>
          <button type="button" className="desk-close" onClick={onClose} data-autofocus>
            Close
          </button>
        </header>

        <div className="desk-body">
          <aside className="desk-rail">
            <nav aria-label="Résumé versions">
              <ul className="desk-versions">
                {RESUME_ROLES.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="desk-version"
                      aria-current={entry.id === resume.id ? 'true' : undefined}
                      onClick={() => choose(entry.id)}
                    >
                      <strong>{entry.title}</strong>
                      <span>{entry.fit}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
            <Matcher current={resume.id} onOpen={choose} />
          </aside>

          <div className="desk-main" ref={paper}>
            <div className="desk-tools">
              <div className="desk-actions">
                <a className="desk-action desk-primary" href={pdf} download={resume.file}>
                  Download PDF
                </a>
                <button type="button" className="desk-action" onClick={() => window.print()}>
                  Print
                </button>
                <button type="button" className="desk-action" onClick={() => copyText(resumeText(resume))}>
                  {copiedText ? 'Copied' : 'Copy as text'}
                </button>
                <button type="button" className="desk-action" onClick={() => copyLink(link)}>
                  {copiedLink ? 'Link copied' : 'Copy link'}
                </button>
                <a className="desk-action" href={PROFILE.linkedin} target="_blank" rel="noreferrer">
                  LinkedIn
                </a>
                <button type="button" className="desk-action" onClick={() => pushRoute(href('contact'))}>
                  Contact me
                </button>
              </div>
              <p className="desk-titles">
                <span>Written for roles titled</span>
                {resume.titles.map((title) => (
                  <b key={title}>{title}</b>
                ))}
              </p>
              <p className="sr-only" role="status">
                Showing the {role.title} version.
              </p>
            </div>
            <Sheet resume={resume} />
          </div>
        </div>
      </div>
    </Overlay>
  );
}
