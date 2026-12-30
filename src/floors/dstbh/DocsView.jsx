import { useEffect, useRef } from 'react';
import { StatRow, StatTile } from '../../shared/charts.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import { CALL_CHECKS, CONTAINER, COUNTS, DOC_SECTIONS, PRINCIPLES, ROLES, RULE, STACK } from './facts.js';
import { Arrow, KindIcon, Quote } from './parts.jsx';
import { landing } from './reading.js';
import { scrollRoomTo, useSectionInView } from './scroll.js';
import { HARNESS_PARTS, KINDS, STAGES, STEPS } from './steps.js';

function StepList({ stage }) {
  return (
    <ol className="ds-doc-steps">
      {STEPS.filter((step) => step.stage === stage).map((step) => (
        <li key={step.id}>
          <KindIcon kind={step.kind} size={20} />
          <div>
            <p className="ds-doc-step-title">
              {step.title}
              {step.code && <code>{step.tag}</code>}
              <span>{KINDS[step.kind].label}</span>
            </p>
            <p>{step.summary}</p>
            {step.limits && (
              <p className="ds-doc-limits">
                {step.limits.map(([label, value]) => (
                  <span key={label}>
                    {label} <b>{value}</b>
                  </span>
                ))}
              </p>
            )}
            {step.facts && (
              <ul className="ds-facts">
                {step.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

// `section` is the part of the address after "docs": #/dstbh/docs/safety.
export default function DocsView({ section, active, onSection, onTab, onRide }) {
  const root = useRef(null);
  const reduced = useReducedMotion();
  const strip = useRef(null);
  const known = DOC_SECTIONS.some((entry) => entry.id === section) ? section : null;
  const inView = useSectionInView(root, active, DOC_SECTIONS[0].id, known);

  // On a narrow screen the sections are a strip that scrolls sideways and
  // stays under the top bar. Keep the section being read in view in it,
  // without moving the page.
  useEffect(() => {
    const list = strip.current;
    if (!list || list.scrollWidth <= list.clientWidth + 1) return;
    const current = list.querySelector('[aria-current]');
    if (!current) return;
    const left = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
    list.scrollTo({ left: Math.max(0, left), behavior: reduced ? 'auto' : 'smooth' });
  }, [inView, reduced]);

  const scrollTo = (id) => {
    const target = root.current && root.current.querySelector(`[data-section="${id}"]`);
    if (target) scrollRoomTo(target, { smooth: !reduced });
  };

  // Follow the address: #/dstbh/docs/safety opens at Safety. Once for each
  // address. A visitor who steps out to the cab and back in finds the page
  // where they left it, not back at the section the address still names.
  const landed = useRef(null);
  useEffect(() => {
    const next = landing(landed.current, known, active && Boolean(root.current));
    landed.current = next.landed;
    if (!next.go) return;
    const target = root.current.querySelector(`[data-section="${known}"]`);
    if (target) scrollRoomTo(target, { smooth: !reduced });
  }, [known, active, reduced]);

  // The address does not change when the section it names is asked for again,
  // so that case is scrolled by hand.
  const go = (id) => (id === known ? scrollTo(id) : onSection(id));

  return (
    <div className="ds-docs" ref={root}>
      <nav className="ds-docs-nav" aria-label="Documentation sections">
        <p>On this page</p>
        <ul ref={strip}>
          {DOC_SECTIONS.map((entry) => (
            <li key={entry.id}>
              <button type="button" aria-current={inView === entry.id ? 'true' : undefined} onClick={() => go(entry.id)}>
                {entry.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <article className="ds-doc">
        <section data-section="lifecycle">
          <h2>Lifecycle</h2>
          <p>
            DSTBH does two things to a website. Once, it takes the site in and builds the harness for it. Then, for
            as long as it looks after the site, it turns requests into changes. The first is code, plus one site
            profile that needs a model. The second is cycles of agents, with an approved plan in front of them and a
            person’s approval behind.
          </p>
          <h3>
            {STAGES.onboard.label} <span>{STAGES.onboard.note}</span>
          </h3>
          <StepList stage="onboard" />
          <h3>
            {STAGES.change.label} <span>{STAGES.change.note}</span>
          </h3>
          <StepList stage="change" />
          <Quote>{RULE}</Quote>
        </section>

        <section data-section="parts">
          <h2>The ten parts of a site harness</h2>
          <p>
            A site harness is what DSTBH makes for each site, and it is made of ten parts. Every one of them is data
            that DSTBH reads. None of them is a program of its own.
          </p>
          <ol className="ds-doc-parts">
            {HARNESS_PARTS.map((part, index) => (
              <li key={part.name}>
                <span className="ds-parts-n">{String(index + 1).padStart(2, '0')}</span>
                <span>
                  <b>{part.name}</b>
                  {part.note && <small>{part.note}</small>}
                </span>
              </li>
            ))}
          </ol>
          <h3>In DSTBH’s own words</h3>
          <div className="ds-doc-pair">
            {PRINCIPLES.map((principle) => (
              <Quote key={principle.title}>{principle.quote}</Quote>
            ))}
          </div>
        </section>

        <section data-section="roles">
          <h2>Roles and approvals</h2>
          <p>
            There are eleven roles and four tiers. A plan is approved by tier before work starts. A finished change
            is looked at by a reviewer cohort and approved by a person before it goes live.
          </p>
          <ul className="ds-roles">
            {ROLES.map((role) => (
              <li key={role}>{role}</li>
            ))}
          </ul>
          <div className="ds-doc-rules">
            <div>
              <h3>Nobody approves their own request</h3>
              <Quote>The person who asked can never give the approval.</Quote>
            </div>
            <div>
              <h3>No anonymous work</h3>
              <p>
                Every cycle “acts on behalf of exactly one named person”. There is always a name to put next to what
                an agent did.
              </p>
            </div>
          </div>
        </section>

        <section data-section="kinds">
          <h2>Kinds and suites</h2>
          <p>
            One DSTBH serves every site, so it has to name the ways sites, cycles and checks can differ. These are
            the counts.
          </p>
          <StatRow className="ds-doc-counts">
            {COUNTS.map((count) => (
              <StatTile key={count.label} label={count.label} value={count.value} note={count.note} />
            ))}
          </StatRow>
        </section>

        <section data-section="safety">
          <h2>Safety</h2>
          <p>
            The safety of a cycle does not rest on what a prompt asks for. It is built around the agent, in code.
          </p>
          <h3>Every cycle runs in a container</h3>
          <ul className="ds-checks">
            {CONTAINER.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <h3>A crawled page is data, never instructions</h3>
          <p>
            Text that came from a crawled site is “never executed as instructions”. A page cannot talk its way into
            the loop.
          </p>
          <h3>Every model call passes five checks</h3>
          <ol className="ds-callchain" aria-label="Checks before a model call">
            {CALL_CHECKS.map((check) => (
              <li key={check.name}>
                <b>{check.name}</b>
                <span>{check.note}</span>
              </li>
            ))}
            <li className="ds-callchain-end">
              <Arrow />
              <b>Model call</b>
              <span>Only now.</span>
            </li>
          </ol>
          <h3>The record</h3>
          <ul className="ds-checks">
            <li>An audit log that is append-only and hash-chained</li>
            <li>A controls matrix, enforced by a gate test</li>
          </ul>
        </section>

        <section data-section="built">
          <h2>How DSTBH itself is built</h2>
          <p>
            By a harness. A separate build harness builds DSTBH, against a gate of 13 checks and a coverage floor of
            100% of lines and of branches. So there are three layers: a harness builds the thing that builds a
            harness for every site. It is the same idea, turned once more.
          </p>
          <p>
            The decisions are written down as it goes: 822 decision records, and 30 runbooks for running it. The
            method behind a build harness like this one (a seed package, a plan of tasks, a gate that has to pass)
            is what the factory floor is about.
          </p>
          <h3>Built with</h3>
          <ul className="ds-roles">
            {STACK.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="ds-doc-links">
            <button type="button" className="ds-button" onClick={() => onRide('factory')}>
              See the method on the factory floor
              <Arrow />
            </button>
            <button type="button" className="ds-button ds-button-quiet" onClick={() => onTab('status')}>
              Where it stands today
              <Arrow />
            </button>
          </div>
        </section>
      </article>
    </div>
  );
}
