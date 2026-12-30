import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { DataTable } from '../../shared/charts.jsx';
import { useReducedMotion } from '../../shared/hooks.js';
import AtWork from './AtWork.jsx';
import { CALL_CHECKS, CYCLE_KINDS, PRINCIPLES, RELEASES, ROLES, RULE } from './facts.js';
import { OPENING, advance, closing, coach } from './lesson.js';
import { Arrow, KindIcon, PartsStrip, Quote } from './parts.jsx';
import { revealInRoom, scrollRoomTo, useMeasuredWidth } from './scroll.js';
import {
  EDGES,
  HARNESS_PARTS,
  KINDS,
  KIND_ORDER,
  ROWS,
  STAGES,
  STEPS,
  downstreamOf,
  layout,
  stepById,
  upstreamOf,
} from './steps.js';

// The three kinds of line on the canvas, for its legend.
const LINES = [
  { type: 'flow', label: 'leads to' },
  { type: 'reads', label: 'is read by' },
  { type: 'undo', label: 'is undone by' },
];

// Narrower than this, five steps abreast cannot be read, and the lineage is
// drawn as a list that opens in place instead.
const GRAPH_MIN = 700;

// The site harness and the three cycles that read it light up together.
const READERS = new Set(['harness', 'intake', 'test_design', 'implement']);

// What one step is. In the drawer (`titleId` given) the summary is announced
// when the selection changes; opened in place in the list, it is not.
function StepDetail({ step, onSelect, titleId, bare = false }) {
  const up = upstreamOf(step.id);
  const down = downstreamOf(step.id);
  return (
    <div className="ds-detail">
      <p className="ds-detail-meta">
        <KindIcon kind={step.kind} size={18} />
        <span>{KINDS[step.kind].label}</span>
        <span className="ds-dot" aria-hidden="true" />
        <span>{STAGES[step.stage].label}</span>
      </p>
      {!bare && (
        <h3 className="ds-detail-title" id={titleId}>
          {step.title}
          {step.code && <code>{step.tag}</code>}
        </h3>
      )}
      <p className="ds-detail-summary" aria-live={bare ? undefined : 'polite'}>
        {step.summary}
      </p>
      {step.limits && (
        <>
          <p className="ds-detail-label">Limits</p>
          <dl className="ds-limits">
            {step.limits.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {step.facts && (
        <ul className="ds-facts">
          {step.facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      )}
      {step.parts && (
        <>
          <p className="ds-detail-label">The ten parts</p>
          <ol className="ds-parts">
            {HARNESS_PARTS.map((part, index) => (
              <li key={part.name}>
                <span className="ds-parts-n">{String(index + 1).padStart(2, '0')}</span>
                <span>{part.name}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      {step.quote && <Quote>{step.quote}</Quote>}
      <dl className="ds-neighbors">
        {up.length > 0 && (
          <div data-side="up">
            <dt>Upstream</dt>
            <dd>
              {up.map((other) => (
                <button type="button" key={other.id} onClick={() => onSelect(other.id)}>
                  {other.title}
                </button>
              ))}
            </dd>
          </div>
        )}
        {down.length > 0 && (
          <div data-side="down">
            <dt>Downstream</dt>
            <dd>
              {down.map((other) => (
                <button type="button" key={other.id} onClick={() => onSelect(other.id)}>
                  {other.title}
                </button>
              ))}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

// One connector on the wide canvas. Steps side by side get a straight line;
// the end of one row wraps down to the start of the next; the site harness
// drops one line into the group of steps that read it.
function pathFor(plan, from, to) {
  const a = plan.boxes[from];
  const b = plan.boxes[to];
  if (from === 'harness') {
    const x = a.x + a.width / 2;
    return `M${x},${a.y + a.height} V${plan.groups.change.y - 4}`;
  }
  if (a.y === b.y) {
    const y = a.y + a.height / 2;
    return `M${a.x + a.width},${y} H${b.x - 4}`;
  }
  const startX = a.x + a.width / 2;
  const endX = b.x + b.width / 2;
  const middle = (a.y + a.height + b.y) / 2;
  const r = 10;
  return [
    `M${startX},${a.y + a.height}`,
    `V${middle - r}`,
    `Q${startX},${middle} ${startX - r},${middle}`,
    `H${endX + r}`,
    `Q${endX},${middle} ${endX},${middle + r}`,
    `V${b.y - 4}`,
  ].join(' ');
}

// `next` is the step the first lesson is asking for, if it is asking: that one is marked.
function Graph({ width, selected, next, onSelect, register }) {
  const plan = useMemo(() => layout(width), [width]);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const order = ROWS.flat();
  const perRow = ROWS[0].length;

  // The three "reads" edges share one line, so it is drawn once.
  const drawn = EDGES.filter(([from, to]) => from !== 'harness' || to === 'intake');
  const isHot = ([from, to, type]) => (type === 'reads' ? READERS.has(selected) : selected === from || selected === to);

  const onKeyDown = (event) => {
    const at = order.indexOf(selected);
    const row = Math.floor(at / perRow);
    const column = at % perRow;
    let next = at;
    if (event.key === 'ArrowRight') next = Math.min(order.length - 1, at + 1);
    else if (event.key === 'ArrowLeft') next = Math.max(0, at - 1);
    else if (event.key === 'ArrowDown') next = row < ROWS.length - 1 ? (row + 1) * perRow + column : at;
    else if (event.key === 'ArrowUp') next = row > 0 ? (row - 1) * perRow + column : at;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = order.length - 1;
    else return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(order[next], true);
  };

  const harness = plan.boxes.harness;
  const bridgeY = (harness.y + harness.height + plan.groups.change.y) / 2;

  return (
    <div
      className="ds-graph"
      data-fit={plan.fit}
      style={{ height: plan.height }}
      role="group"
      aria-label="Lineage of one site. Arrow keys move between steps."
      onKeyDown={onKeyDown}
    >
      <svg className="ds-graph-lines" width={plan.width} height={plan.height} aria-hidden="true">
        <defs>
          {['calm', 'hot'].map((tone) => (
            <marker
              key={tone}
              id={`${uid}-${tone}`}
              viewBox="0 0 8 8"
              markerWidth="8"
              markerHeight="8"
              refX="6.4"
              refY="4"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path className={`ds-edge-head ds-edge-head-${tone}`} d="M1.4,1 L6.6,4 L1.4,7" />
            </marker>
          ))}
        </defs>
        {Object.entries(plan.groups).map(([id, box]) => (
          <g key={id}>
            <rect className="ds-group" x={box.x + 0.5} y={box.y + 0.5} width={box.width - 1} height={box.height - 1} rx="14" />
            <text className="ds-group-label" x={box.x + plan.inset + 2} y={box.y + 22}>
              {STAGES[id].label}
              <tspan className="ds-group-note" dx="8">
                {STAGES[id].note}
              </tspan>
            </text>
          </g>
        ))}
        {drawn.map((edge) => {
          const hot = isHot(edge);
          return (
            <path
              key={`${edge[0]}>${edge[1]}`}
              className="ds-edge"
              data-type={edge[2]}
              data-hot={hot || undefined}
              d={pathFor(plan, edge[0], edge[1])}
              markerEnd={`url(#${uid}-${hot ? 'hot' : 'calm'})`}
            />
          );
        })}
        <text
          className="ds-edge-label"
          data-hot={READERS.has(selected) || undefined}
          x={harness.x + harness.width / 2 - 10}
          y={bridgeY + 4}
          textAnchor="end"
        >
          read by every cycle of a change
        </text>
      </svg>
      {STEPS.map((step) => {
        const box = plan.boxes[step.id];
        const chosen = step.id === selected;
        const lit = !chosen && READERS.has(selected) && READERS.has(step.id) && (selected === 'harness' || step.id === 'harness');
        return (
          <button
            key={step.id}
            type="button"
            ref={(node) => register(step.id, node)}
            className="ds-node"
            data-kind={step.kind}
            data-lit={lit || undefined}
            data-next={step.id === next || undefined}
            aria-pressed={chosen}
            aria-label={`${step.title}. ${KINDS[step.kind].label}.`}
            tabIndex={chosen ? 0 : -1}
            style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
            onClick={(event) => {
              // The arrow keys walk on from the step that has the focus, and
              // Safari and Firefox on a Mac do not give a clicked button it.
              event.currentTarget.focus({ preventScroll: true });
              onSelect(step.id);
            }}
          >
            <span className="ds-node-top">
              <KindIcon kind={step.kind} size={18} />
              <span className={step.code ? 'ds-node-tag ds-node-code' : 'ds-node-tag'}>{step.tag}</span>
            </span>
            <span className="ds-node-title">{step.title}</span>
            {step.id === 'harness' && <PartsStrip />}
          </button>
        );
      })}
    </div>
  );
}

function Chain({ opened, next, onToggle, onSelect, register }) {
  return (
    <div className="ds-chain">
      {Object.entries(STAGES).map(([stageId, stage], stageIndex) => (
        <div className="ds-chain-stage" key={stageId}>
          {stageIndex > 0 && (
            <p className="ds-chain-bridge">
              <Arrow direction="down" />
              The site harness is read by every cycle of a change.
            </p>
          )}
          <p className="ds-chain-label">
            {stage.label}
            <span>{stage.note}</span>
          </p>
          <ol>
            {STEPS.filter((step) => step.stage === stageId).map((step) => {
              const open = opened.includes(step.id);
              return (
                <li key={step.id} className="ds-chain-item" data-open={open || undefined}>
                  <button
                    type="button"
                    ref={(node) => register(step.id, node)}
                    className="ds-node ds-node-row"
                    data-kind={step.kind}
                    data-next={step.id === next || undefined}
                    aria-expanded={open}
                    onClick={() => onToggle(step.id)}
                  >
                    <KindIcon kind={step.kind} size={20} />
                    <span className="ds-node-title">{step.title}</span>
                    <span className={step.code ? 'ds-node-tag ds-node-code' : 'ds-node-tag'}>{step.tag}</span>
                  </button>
                  {open && (
                    <div className="ds-chain-detail">
                      <StepDetail step={step} onSelect={onSelect} bare />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}

// `walk` counts the presses of the cue under the title: each one brings the
// visitor down to the lineage. `onTab` opens another of the floor's tabs.
// `lesson` is the first lesson as the floor keeps it, { reached, shown }, and
// `onLesson` changes it.
export default function LineageView({ walk = 0, onTab, lesson: kept, onLesson }) {
  const section = useRef(null);
  const canvas = useRef(null);
  const nodes = useRef({});
  const width = useMeasuredWidth(canvas, 760);
  const mode = width >= GRAPH_MIN ? 'graph' : 'list';
  const reduced = useReducedMotion();
  const headingId = useId();
  const titleId = useId();
  const tableId = useId();
  const ideasId = useId();
  // The graph has one step selected. The list can have several open at once,
  // so opening one never moves the others under the reader's finger.
  const [selected, setSelected] = useState('harness');
  const [opened, setOpened] = useState(['harness']);

  const shown = stepById(selected);
  const index = STEPS.indexOf(shown);

  // The first lesson (lesson.js): four steps to select, and what each one is
  // there to show. It listens to what the visitor selects and changes nothing
  // about the lineage. It rides under the floor's bar while the lineage is on
  // screen, so `lead` is the room it takes up there.
  const { reached, shown: coaching } = kept;
  const lesson = coach(reached, mode);
  const coachBar = useRef(null);
  const lead = () => (coachBar.current ? coachBar.current.offsetHeight : 0);
  const learn = (id) => onLesson((was) => ({ ...was, reached: advance(was.reached, id) }));
  // Putting the lesson away, or bringing it back, takes the button that was
  // pressed off the page. The keyboard goes to the one that undoes it.
  const coachSwitch = useRef(null);
  const switched = useRef(false);
  const showCoach = (on) => {
    switched.current = true;
    onLesson((was) => ({ ...was, shown: on }));
  };
  useEffect(() => {
    if (!switched.current) return;
    switched.current = false;
    if (coachSwitch.current) coachSwitch.current.focus({ preventScroll: true });
  }, [coaching]);

  const register = (id, node) => {
    if (node) nodes.current[id] = node;
    else delete nodes.current[id];
  };

  // Selects a step. With `focus`, the keyboard goes with it: used wherever the
  // control that was pressed is about to change or is far from the step.
  const select = (id, focus = false) => {
    setSelected(id);
    setOpened((list) => (list.includes(id) ? list : [...list, id]));
    learn(id);
    const node = nodes.current[id];
    if (!node || !focus) return;
    node.focus({ preventScroll: true });
    const gap = 16 + lead();
    if (mode === 'graph') revealInRoom(node, { smooth: !reduced, gap });
    else scrollRoomTo(node, { smooth: !reduced, gap });
  };

  const jump = (id) => select(id, true);

  const toggle = (id) => {
    // In the list a step counts as selected when it is opened, not when it is shut.
    if (!opened.includes(id)) learn(id);
    setOpened((list) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id]));
    setSelected(id);
  };

  // The cue under the title ends here: the lineage at the top of the room, and
  // the keyboard on the step that is selected, from which the arrow keys walk.
  const here = useRef({ selected, reduced });
  useEffect(() => {
    here.current = { selected, reduced };
  }, [selected, reduced]);
  // Only a new press walks: coming back to this tab with an old count does not.
  const walked = useRef(walk);
  useEffect(() => {
    if (walk === walked.current) return;
    walked.current = walk;
    scrollRoomTo(section.current, { smooth: !here.current.reduced });
    const node = nodes.current[here.current.selected];
    if (node) node.focus({ preventScroll: true });
  }, [walk]);

  const fromTable = (id) => {
    select(id, true);
    if (mode === 'graph') scrollRoomTo(section.current, { smooth: !reduced });
  };

  return (
    <>
      <section className="ds-lineage" data-mode={mode} ref={section} aria-labelledby={headingId}>
        <div className="ds-canvas-wrap">
          <header className="ds-canvas-bar">
            <h2 id={headingId}>Lineage of one site</h2>
            <ul className="ds-legend" aria-label="Kinds of step">
              {KIND_ORDER.map((kind) => (
                <li key={kind}>
                  <KindIcon kind={kind} size={16} />
                  {KINDS[kind].label}
                </li>
              ))}
            </ul>
          </header>
          {coaching && (
            <div className="ds-coach" ref={coachBar}>
              <p className="ds-flag">{lesson.finished ? 'Lesson · done' : `Lesson · ${lesson.step} of ${lesson.total}`}</p>
              <div className="ds-coach-body">
                {/* The paragraph stays on the page so that a change in it is read out; what it holds is drawn afresh at each step. */}
                <p className="ds-coach-say" role="status">
                  <span className="ds-coach-turn" key={reached}>
                    {reached === 0 && <span className="ds-coach-part">{OPENING}</span>}
                    {lesson.notice && (
                      <span className="ds-coach-part">
                        <b>Notice.</b> {lesson.notice}
                      </span>
                    )}
                    {lesson.next && (
                      <span className="ds-coach-part">
                        <b>{reached === 0 ? 'Try this:' : 'Now'}</b> {mode === 'graph' ? 'select' : 'open'}{' '}
                        <button type="button" className="ds-textlink" onClick={() => jump(lesson.next.step)}>
                          {stepById(lesson.next.step).title}
                        </button>
                        , {lesson.next.ask}.
                      </span>
                    )}
                    {lesson.finished && (
                      <span className="ds-coach-part">
                        {closing({
                          steps: STEPS.length,
                          roles: ROLES.length,
                          cycles: CYCLE_KINDS,
                          checks: CALL_CHECKS.length,
                        })}{' '}
                        <button type="button" className="ds-textlink ds-coach-on" onClick={() => onTab && onTab('docs')}>
                          The Docs tab has them
                          <Arrow />
                        </button>
                      </span>
                    )}
                  </span>
                </p>
              </div>
              <button type="button" className="ds-coach-hide" ref={coachSwitch} onClick={() => showCoach(false)}>
                {lesson.finished ? 'Close' : 'Hide the lesson'}
              </button>
            </div>
          )}
          <div className="ds-canvas" ref={canvas}>
            {mode === 'graph' ? (
              <Graph
                width={width}
                selected={selected}
                next={coaching && lesson.next ? lesson.next.step : null}
                onSelect={select}
                register={register}
              />
            ) : (
              <Chain
                opened={opened}
                next={coaching && lesson.next ? lesson.next.step : null}
                onToggle={toggle}
                onSelect={jump}
                register={register}
              />
            )}
          </div>
          <div className="ds-canvas-foot">
            <p>
              {mode === 'graph'
                ? 'Select a step to read what it does. Arrow keys walk the lineage.'
                : 'Open a step to read what it does.'}
              {!coaching && (
                <>
                  {' '}
                  <button type="button" className="ds-textlink" ref={coachSwitch} onClick={() => showCoach(true)}>
                    {lesson.finished ? 'Show the lesson again' : 'Show the first lesson'}
                  </button>
                </>
              )}
            </p>
            {mode === 'graph' && (
              <ul className="ds-line-legend" aria-label="Kinds of line">
                {LINES.map((line) => (
                  <li key={line.type}>
                    <svg viewBox="0 0 30 8" width="30" height="8" aria-hidden="true">
                      <path className="ds-edge" data-type={line.type} d="M1,4 H24" />
                      <path className="ds-edge-head ds-edge-head-calm" d="M23,1 L27,4 L23,7" />
                    </svg>
                    {line.label}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {mode === 'graph' && (
          <aside className="ds-drawer" aria-labelledby={titleId}>
            <div className="ds-drawer-bar">
              <span>
                Step {index + 1} of {STEPS.length}
              </span>
              <span className="ds-stepper">
                <button
                  type="button"
                  aria-label="Previous step"
                  aria-disabled={index === 0}
                  onClick={() => index > 0 && select(STEPS[index - 1].id)}
                >
                  <Arrow direction="left" />
                </button>
                <button
                  type="button"
                  aria-label="Next step"
                  aria-disabled={index === STEPS.length - 1}
                  onClick={() => index < STEPS.length - 1 && select(STEPS[index + 1].id)}
                >
                  <Arrow />
                </button>
              </span>
            </div>
            <StepDetail step={shown} onSelect={jump} titleId={titleId} />
          </aside>
        )}
      </section>

      <AtWork />

      <section className="ds-card ds-creed" aria-labelledby={ideasId}>
        <figure className="ds-creed-rule">
          <blockquote>
            <p>“{RULE}”</p>
          </blockquote>
          <figcaption>The rule DSTBH is built on.</figcaption>
        </figure>
        <dl className="ds-creed-facts">
          <div>
            <dt>Releases</dt>
            <dd>{RELEASES.total}</dd>
          </div>
          <div>
            <dt>Harness parts</dt>
            <dd>{HARNESS_PARTS.length}</dd>
          </div>
          <div>
            <dt>Coverage floor</dt>
            <dd>100%</dd>
          </div>
        </dl>
        <div className="ds-creed-head">
          <h2 id={ideasId}>Three ideas it rests on</h2>
          <p>The lines in quotation marks, here and in the docs, are DSTBH’s own wording.</p>
        </div>
        <div className="ds-creed-ideas">
          {PRINCIPLES.map((principle) => (
            <article key={principle.title}>
              <h3>{principle.title}</h3>
              <Quote>{principle.quote}</Quote>
              <p>{principle.gloss}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="ds-card ds-steps" aria-labelledby={tableId}>
        <div className="ds-card-head">
          <h2 id={tableId}>Every step, as a table</h2>
          <p>The same lineage without the picture: what each step is, and the rule that holds it to account.</p>
        </div>
        <DataTable
          columns={[{ label: '#' }, 'Step', 'Kind', 'Stage', 'What holds it to account']}
          rows={STEPS.map((step, at) => [
            String(at + 1).padStart(2, '0'),
            <button type="button" className="ds-textlink" key="step" onClick={() => fromTable(step.id)}>
              {step.title}
            </button>,
            <span className="ds-kind-cell" key="kind">
              <KindIcon kind={step.kind} size={16} />
              {KINDS[step.kind].short}
            </span>,
            STAGES[step.stage].label,
            step.guard,
          ])}
        />
      </section>
    </>
  );
}
