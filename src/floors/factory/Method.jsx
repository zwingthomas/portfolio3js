import { useEffect, useRef, useState } from 'react';
import { Figure, StackedBar } from '../../shared/charts.jsx';
import Code from '../../shared/Code.jsx';
import { useBuilding } from '../../building/context.js';
import { useReducedMotion } from '../../shared/hooks.js';
import { FAMILY, HUMAN_QUEUE, PACKAGE, PRINCIPLES, STEPS } from './data.js';
import { Arrow } from './parts.jsx';

const CONTENTS = [
  { id: 'fx-m-steps', label: 'The four steps' },
  ...STEPS.map((step) => ({ id: `fx-m-${step.id}`, label: `${step.step} ${step.title}`, sub: true })),
  { id: 'fx-m-family', label: 'The harness family' },
  { id: 'fx-m-anatomy', label: 'Anatomy of a seed package' },
  { id: 'fx-m-rules', label: 'Rules written into the harnesses' },
];

const TIERS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];

// How a claim in the package is known. Only the two ends are named here.
function EvidenceScale() {
  return (
    <div className="fx-tiers" role="img" aria-label="Six evidence tiers, from T1, a deduction, to T6, an assumption">
      <ol aria-hidden="true">
        {TIERS.map((tier) => (
          <li key={tier}>{tier}</li>
        ))}
      </ol>
      <p aria-hidden="true">
        <span>deduction</span>
        <span>assumption</span>
      </p>
    </div>
  );
}

function Anatomy() {
  const reduced = useReducedMotion();
  const [path, setPath] = useState('tools/gate.sh');
  const tree = useRef(null);
  const panel = useRef(null);
  const files = PACKAGE.filter((node) => !node.dir);
  const node = files.find((entry) => entry.path === path);

  // On a narrow screen the panel sits under the whole tree, so bring it up.
  const pick = (next) => {
    setPath(next);
    requestAnimationFrame(() => {
      const list = tree.current;
      const detail = panel.current;
      if (list && detail && detail.offsetTop >= list.offsetTop + list.offsetHeight) {
        detail.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      }
    });
  };

  const onKeyDown = (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    event.stopPropagation();
    const index = files.findIndex((entry) => entry.path === path);
    const next = files[(index + (event.key === 'ArrowDown' ? 1 : files.length - 1)) % files.length];
    setPath(next.path);
    const button = event.currentTarget.querySelector(`[data-path="${next.path}"]`);
    if (button) button.focus();
  };

  return (
    <div className="fx-anatomy">
      <div className="fx-tree" ref={tree} role="group" aria-label="Files in a seed package" onKeyDown={onKeyDown}>
        <p className="fx-tree-root">seed-package/</p>
        {PACKAGE.map((entry) =>
          entry.dir ? (
            <p key={entry.path} className="fx-tree-dir" data-depth={entry.depth}>
              {entry.name}
            </p>
          ) : (
            <button
              key={entry.path}
              type="button"
              className="fx-tree-file"
              data-depth={entry.depth}
              data-path={entry.path}
              aria-pressed={entry.path === path}
              onClick={() => pick(entry.path)}
            >
              <span>{entry.name}</span>
              <small>{entry.role}</small>
            </button>
          ),
        )}
      </div>
      <div className="fx-file" ref={panel} aria-live="polite">
        <p className="fx-file-path">seed-package/{node.path === 'specs/numbered' ? 'specs/' : node.path}</p>
        <h3>{node.role}</h3>
        <dl>
          <div>
            <dt>What it is</dt>
            <dd>{node.what}</dd>
          </div>
          <div>
            <dt>Why it exists</dt>
            <dd>{node.why}</dd>
          </div>
        </dl>
        {node.sketch && <Code title={node.sketch.title}>{node.sketch.code}</Code>}
      </div>
    </div>
  );
}

export default function Method() {
  const { open, rest } = useBuilding();
  const reduced = useReducedMotion();
  const body = useRef(null);
  const asked = rest[1];
  const [here, setHere] = useState(CONTENTS[0].id);
  const jump = (id) => {
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  // An address may name a part of the page (#/factory/method/family): start there.
  useEffect(() => {
    if (!asked) return undefined;
    const timer = setTimeout(() => {
      const target = document.getElementById(`fx-m-${asked}`);
      if (target) target.scrollIntoView({ block: 'start' });
    }, 80);
    return () => clearTimeout(timer);
  }, [asked]);

  // Which part the reader is in, so the list beside the page can say so.
  useEffect(() => {
    const scroller = body.current ? body.current.closest('.room-scroll') : null;
    if (!scroller) return undefined;
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = scroller.getBoundingClientRect().top + 150;
      let current = CONTENTS[0].id;
      for (const entry of CONTENTS) {
        const target = document.getElementById(entry.id);
        if (target && target.getBoundingClientRect().top <= line) current = entry.id;
      }
      setHere(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="fx-doc">
      <nav className="fx-toc" aria-label="On this page">
        <p>On this page</p>
        <ul>
          {CONTENTS.map((entry) => (
            <li key={entry.id} data-sub={entry.sub ? '' : undefined}>
              <button
                type="button"
                aria-current={here === entry.id ? 'location' : undefined}
                onClick={() => jump(entry.id)}
              >
                {entry.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="fx-doc-body" ref={body}>
        <section id="fx-m-steps" aria-labelledby="fx-m-steps-title">
          <h2 id="fx-m-steps-title">Seed prompt, seed package, the going-over, the run</h2>
          <p className="fx-doc-lede">
            A software factory is not a clever prompt. It is a folder of rules, a supervisor that enforces them,
            and a long, unglamorous review before anything is allowed to run by itself. This is how I make one.
            The figures are from the first instruction pack I built this way.
          </p>

          <ol className="fx-steps">
            {STEPS.map((step) => (
              <li key={step.id} id={`fx-m-${step.id}`}>
                <span className="fx-step-number">{step.step}</span>
                <div className="fx-step-body">
                  <h3>{step.title}</h3>
                  <p className="fx-step-line">{step.line}</p>
                  {step.body.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                  <ul className="fx-step-figures">
                    {step.figures.map((figure) => (
                      <li key={figure.label}>
                        <strong>{figure.value}</strong>
                        <span>{figure.label}</span>
                      </li>
                    ))}
                  </ul>
                  {step.id === 'going-over' && (
                    <Figure level={4}
                      className="fx-inset"
                      title="Evidence tiers"
                      lede="Every claim in the pack carries one, so a reader can tell a proof from a guess."
                    >
                      <EvidenceScale />
                    </Figure>
                  )}
                  {step.id === 'the-run' && (
                    <Figure level={4}
                      className="fx-inset"
                      title="Human queue, first pack"
                      lede="136 questions that only a person could answer."
                      table={{
                        columns: ['State', { label: 'Entries', align: 'end' }],
                        rows: HUMAN_QUEUE.map((row) => [row.label, row.value]),
                      }}
                    >
                      <StackedBar segments={HUMAN_QUEUE} />
                    </Figure>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="fx-m-family" aria-labelledby="fx-m-family-title">
          <h2 id="fx-m-family-title">The harness family</h2>
          <p className="fx-doc-lede">What the harnesses have in common, whoever they are for.</p>
          <ul className="fx-family">
            {FAMILY.map((entry) => (
              <li key={entry.id}>
                <h3>{entry.trait}</h3>
                <p>{entry.line}</p>
                {entry.system && (
                  <button type="button" className="fx-textlink" onClick={() => open('registry', entry.system)}>
                    Open it in the registry <Arrow />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section id="fx-m-anatomy" aria-labelledby="fx-m-anatomy-title">
          <h2 id="fx-m-anatomy-title">Anatomy of a seed package</h2>
          <p className="fx-doc-lede">
            Choose a file to see what it is and why it is there. The layout is the one my instruction packs use;
            the two code panels are sketches, not real files.
          </p>
          <Anatomy />
        </section>

        <section id="fx-m-rules" aria-labelledby="fx-m-rules-title">
          <h2 id="fx-m-rules-title">Rules written into the harnesses</h2>
          <p className="fx-doc-lede">
            Quoted from my own prompts, specs and scripts. Each one is there because a loop once did the opposite.
          </p>
          <ol className="fx-rules">
            {PRINCIPLES.map((rule) => (
              <li key={rule.quote}>
                <blockquote>{rule.quote}</blockquote>
                <p>{rule.gloss}</p>
              </li>
            ))}
          </ol>
          <div className="fx-doc-end">
            <button type="button" className="fx-button" data-primary="" onClick={() => open('run')}>
              See the rules play out: run one <Arrow />
            </button>
            <button type="button" className="fx-button" onClick={() => open('registry')}>
              Open the registry <Arrow />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
