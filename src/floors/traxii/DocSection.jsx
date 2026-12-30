import { DataTable, StatRow, StatTile, Status } from '../../shared/charts.jsx';
import Code from '../../shared/Code.jsx';
import { useBuilding } from '../../building/context.js';
import {
  ADAPTERS,
  ADAPTER_DUTIES,
  CYCLE_KINDS,
  DUTIES,
  GATE_SUITES,
  LOOP_STEPS,
  OUTCOMES,
  PROMPT_LAYERS,
  RDL_FIGURES,
  RDL_STAGES,
  ROLES,
  ROLE_TABLE,
  SELFMOD_RAILS,
  STATUSES,
} from './data.js';
import { StateTrack } from './parts.jsx';

// What the project said in its own words. A string is one paragraph; anything
// else is taken as the paragraphs themselves.
function Quote({ children, by = 'From the project’s blueprint' }) {
  return (
    <figure className="tx-quote">
      <blockquote>{typeof children === 'string' ? <p>{children}</p> : children}</blockquote>
      <figcaption>{by}</figcaption>
    </figure>
  );
}

function Overview() {
  return (
    <>
      <h2>Overview</h2>
      <p className="tx-lede">
        The harness is a Ralph-style engineering loop: one task, one fresh agent, one cycle at a time. What makes it
        this harness is where the judgment sits. The agent does the work. The supervisor decides whether the work
        counts.
      </p>

      <figure className="tx-diagram">
        <ol className="tx-loop">
          {LOOP_STEPS.map((step, index) => (
            <li key={step.title} data-who={step.who}>
              <b>
                <span className="tx-node-n">{index + 1}</span>
                {step.title}
              </b>
              <span className="tx-node-who">{step.who}</span>
              <span className="tx-node-text">{step.text}</span>
            </li>
          ))}
        </ol>
        <figcaption>
          One cycle. Then it starts again with a new agent, and nothing carries over except what is in the database
          and what is committed to git.
        </figcaption>
      </figure>

      <p>
        The database is the loop’s only memory. After the bootstrap, a running agent gets all of its context from the
        board through scripts, never from files lying around the repository.
      </p>

      <h3>Three kinds of cycle</h3>
      <DataTable
        columns={['Kind', 'When it runs', 'Who runs it']}
        rows={CYCLE_KINDS.map((row) => [<code key="kind">{row.kind}</code>, row.when, row.who])}
      />

      <h3>Where it came from</h3>
      <p>
        The blueprint is one document. It was reviewed adversarially by five independent agents, each from one
        angle: coverage of the plan, overnight failure modes, internal consistency, whether the mechanisms were
        correct, and the design of the agent system. Every confirmed finding was folded in.
      </p>
      <p>
        The first supervisor, the schema and the scripts were built by hand from it and verified before the loop
        started. The blueprint calls that Phase 0. The loop took over from there.
      </p>
      <p>
        The harness came first. Run 1 pointed the loop at its own harness: the dashboard I watch it through, the
        pages that configure it, and the tests that grew into its gate. The current run builds the app.
      </p>
      <Quote by="From the project’s plan">
        <p>Run 1 built the harness. […]</p>
        <p>The app is a rendering engine. The harness is the tool that builds it.</p>
      </Quote>
    </>
  );
}

function Supervisor() {
  return (
    <>
      <h2>The supervisor</h2>
      <Quote>
        The supervisor — not the agent — guarantees the gate check, the commit, the timeout, the retry, and the
        alerting.
      </Quote>
      <p>
        That sentence is the design. An agent can be wrong, can stall, can die, and can report success when there was
        none. None of that may stop the loop or put bad work on the main branch, so none of those guarantees is left
        to the agent.
      </p>

      <div className="tx-duties">
        {DUTIES.map((row) => (
          <section key={row.who} data-who={row.who.toLowerCase()}>
            <h3>{row.who}</h3>
            <p>{row.does}</p>
          </section>
        ))}
      </div>

      <h3>How a cycle can end</h3>
      <DataTable
        className="tx-wide"
        columns={['Outcome', 'When', 'What happens to the task', 'Counts as a failed attempt']}
        rows={OUTCOMES.map((row) => [
          <Status key="outcome" tone={row.tone}>
            {row.outcome}
          </Status>,
          row.when,
          row.task,
          row.counts,
        ])}
      />
      <p>
        A failed attempt is not thrown away. The supervisor writes down the outcome, the gate result and the last
        fifty lines of the log, and the next agent to pick up the task gets that record in its prompt. The third
        failed attempt marks the task Blocked. So does using more than eight cycles, which catches a task that keeps
        looking busy without ever failing outright.
      </p>
      <p>
        Running out of quota and failing to authenticate are the provider’s problem, not the task’s, so neither one
        counts against it.
      </p>

      <h3>Staying up</h3>
      <p>
        The supervisor writes a heartbeat from its own loop and from nowhere else, so a stuck loop cannot look alive.
        A watchdog and a crash-loop guard sit outside it. Between them, a supervisor that hangs is killed and
        restarted, and one that keeps crashing is rolled back instead of being restarted forever.
      </p>
      <p>
        The numbers on these pages (45 minutes, three attempts, eight cycles, ten cycles) are rows in a settings
        table, not constants in the code. I can change one without touching the supervisor.
      </p>
    </>
  );
}

function Tasks() {
  return (
    <>
      <h2>Tasks and roles</h2>
      <p className="tx-lede">
        Work is a graph of typed tasks. The type and status of a task decide which role works on it, so no agent ever
        chooses its own job.
      </p>

      <h3>Types and statuses</h3>
      <p>
        There are two types. An Implementation task moves through Scoping, TestEngineering and
        ImplementationEngineering to Completed. A Research task is scoped and then completed: it has no test or
        implementation phase. Either can end up Blocked.
      </p>
      <figure className="tx-diagram">
        <StateTrack roles label="Task statuses" />
        <figcaption>The statuses of a task, with the role that works on each.</figcaption>
      </figure>

      <h3>The role is a function</h3>
      <p>
        Role selection is a total function of type and status. Every combination a task can reach has its own prompt
        template, and there is no fallback.
      </p>
      <div className="datatable-wrap" tabIndex={0} role="region" aria-label="Which role works a task, by type and status">
        <table className="datatable tx-matrix">
          <caption>Type × status → role</caption>
          <thead>
            <tr>
              <th scope="col">Type</th>
              {STATUSES.map((status) => (
                <th key={status} scope="col">
                  {status}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLE_TABLE.map((row) => (
              <tr key={row.type}>
                <th scope="row">{row.type}</th>
                {row.roles.map((role, index) => (
                  <td key={STATUSES[index]} data-empty={role ? undefined : true}>
                    {role ?? <span aria-label="not reachable">—</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="tx-roles">
        {ROLES.map((entry) => (
          <div key={entry.role}>
            <dt>{entry.role}</dt>
            <dd>{entry.does}</dd>
          </div>
        ))}
      </dl>

      <h3>Edges</h3>
      <p>
        Tasks are linked by blocking edges. An edge that would close a loop in the graph is rejected, so the board can
        always be put in order. When a Scoper splits a task, the pieces go in as blockers of the task it scoped.
        Priority is weighted by effort and by how much other work a task is holding up.
      </p>

      <h3>Going backwards</h3>
      <p>
        Any role may send a task back to Scoping once, with a note saying why. A second time needs the Director.
        Without that exit, a task whose scope turned out to be wrong could only burn failed attempts until it was
        Blocked.
      </p>
    </>
  );
}

function Prompt() {
  return (
    <>
      <h2>Prompt assembly</h2>
      <Quote>Key property: every cycle is a fresh context.</Quote>
      <p>
        Each cycle starts an agent with no memory of the last one. Its prompt is assembled at that moment, by a
        script, entirely from the database, in a fixed order. The blueprint’s table of decisions puts the
        consequence in four words: “no context md files”.
      </p>

      <ol className="tx-layers">
        {PROMPT_LAYERS.map((layer, index) => (
          <li key={layer.name} data-kept={layer.kept || undefined}>
            <span className="tx-layer-n">{index + 1}</span>
            <span className="tx-layer-body">
              <b>{layer.name}</b>
              <span>{layer.about}</span>
            </span>
            {layer.kept && <span className="tx-layer-flag">never cut</span>}
          </li>
        ))}
      </ol>

      <p>
        The prompt has a size budget, 200,000 bytes by default, and a fixed order for cutting when it is over: the
        oldest task bodies and tool notes go first, then spec sections, which are summarized. Steering statements and
        role instructions are never cut.
      </p>
      <p>
        The last three attempt records ride along with the task so that a retry never blindly replays an approach
        that has already failed.
      </p>
      <p>
        If assembly itself fails, the supervisor records a blocker and raises an alert. It never starts an agent on a
        broken prompt.
      </p>
      <p>
        The role templates live in the database as well. The harness can change how its own agents behave without a
        code change, and so can I, from a settings page.
      </p>
    </>
  );
}

function Gate() {
  const { ride } = useBuilding();
  return (
    <>
      <h2>The gate</h2>
      <Quote>… an agent’s claim of green is advisory.</Quote>
      <p>
        There is one gate and one script. The agent can run it while it works. The supervisor runs the same script
        itself after every work cycle and records the result. Because it is the same script, the two cannot disagree
        about what green means, and because the supervisor runs it, the agent’s opinion never enters the record.
      </p>
      <p>The gate is six suites.</p>
      <DataTable
        columns={['Suite', 'What it checks']}
        rows={GATE_SUITES.map((suite) => [<code key="name">{suite.name}</code>, suite.checks])}
      />

      <h3>Success takes three things</h3>
      <ol className="tx-list">
        <li>The agent finished cleanly.</li>
        <li>The gate is green.</li>
        <li>
          The board moved: a status change, a report, new notes on the task, or new child tasks this cycle can
          account for.
        </li>
      </ol>
      <p>A green gate with nothing changed on the board is a failure.</p>

      <h3>Tests come first</h3>
      <p>
        For an Implementation task the tests are written before the code, by a different role in a different cycle.
        They are the acceptance criteria. They are expected to be red until the implementation lands, and they stay
        in the suite afterwards as regression tests.
      </p>

      <h3>Reading a red gate</h3>
      <p>
        A suite that is legitimately absent is skipped and counts as green, which is how the very first cycle passed
        its gate honestly with almost nothing built. A suite that runs out of time names no failing test, so the gate
        reports it as timed out rather than as a regression.
      </p>

      <h3>A testing harness, first proven here</h3>
      <p>
        This gate is also where a second harness was first proven: QArness, a testing harness that builds test
        pipelines and decides which tests have to run for a given change. The{' '}
        <button type="button" className="tx-inline" onClick={() => ride('factory')}>
          Software Factories floor
        </button>{' '}
        has the rest of that family.
      </p>

      <h3>What goes into the log</h3>
      <p>
        Every cycle is committed with the same three trailers, so the git log is the audit trail and a script can
        find the last green commit to restore to.
      </p>
      <Code title="The layout of a cycle’s commit">
        {'<what the cycle did, in one line>\n\nCycle: <number> (<kind>)\nTask: #<id>\nOutcome: <outcome>'}
      </Code>
    </>
  );
}

function Worktrees() {
  return (
    <>
      <h2>Parallel agents</h2>
      <p className="tx-lede">
        Several agents can work at the same time. Each one gets its own git worktree on its own branch, so no two
        agents ever share a working directory.
      </p>
      <p>
        The number is not fixed. Each scheduling pass starts one agent for every independent task that is ready, up
        to a cap. One ready task means one agent, none means none, and the loop never invents work to fill a slot.
      </p>

      <figure className="tx-diagram">
        <div className="tx-fanin">
          <ul className="tx-fanin-work" aria-label="Agents working in parallel">
            <li>
              <b>Agent</b>
              <span>own worktree, own branch</span>
            </li>
            <li>
              <b>Agent</b>
              <span>own worktree, own branch</span>
            </li>
            <li>
              <b>Agent</b>
              <span>own worktree, own branch</span>
            </li>
          </ul>
          <span className="tx-fanin-join" aria-hidden="true" />
          <ol className="tx-fanin-land" aria-label="Landing, one branch at a time">
            <li>Rebase onto main</li>
            <li>Run the gate</li>
            <li>Land</li>
          </ol>
        </div>
        <figcaption>
          Work in parallel, land one branch at a time. Three agents are drawn here; a pass has as many as there is
          independent work for.
        </figcaption>
      </figure>

      <p>
        Landing is serial. The supervisor takes one finished branch at a time, rebases it onto the main branch, runs
        the gate on the result, and only then turns to the next. A branch that conflicts is handed to a cycle whose
        only job is to resolve it.
      </p>
      <p>
        The split is deliberate. The work is parallel, where it is slow and independent. The integration is one at a
        time, where order matters.
      </p>
      <p>
        Some tasks cannot share a pass at all, such as a restore against the live board. The Director can mark a task
        to run alone, and it gets a pass to itself. Director and verification cycles are never parallel. They always
        run on their own.
      </p>
    </>
  );
}

function Providers({ go }) {
  return (
    <>
      <h2>Providers and routing</h2>
      <p className="tx-lede">
        The loop is not tied to one model vendor. Each provider sits behind an adapter with the same four duties.
      </p>
      <ol className="tx-list">
        {ADAPTER_DUTIES.map((duty) => (
          <li key={duty}>{duty}</li>
        ))}
      </ol>
      <DataTable
        columns={['Adapter', 'What it drives']}
        rows={ADAPTERS.map((adapter) => [<code key="name">{adapter.name}</code>, adapter.drives])}
      />

      <h3>Rotation and cooldown</h3>
      <p>
        An account is a row: a provider, a model, an account and a weight. Rotation picks among the healthy rows by
        weight. When an adapter classifies a run as out of quota, that one account cools down until the reset time
        the provider stated. If it stated none, the cooldown starts at 60 minutes and doubles with each repeat, up
        to a cap of six hours. The task goes back in the queue and nothing counts against it.
      </p>
      <p>
        A second account with the same provider is just another row, so it keeps serving while the first one cools.
      </p>

      <h3>Effort bands</h3>
      <p>
        Every task carries an effort band from 1 to 3, set when it is scoped. Routing sends a task only to an
        account rated for its band. A band-1 task prefers the cheapest account that can do it, and a task nobody has
        sized yet is treated as the hardest kind.
      </p>

      <h3>Adding a provider</h3>
      <p>
        Registering a provider that has no adapter yet files an Implementation task with the adapter interface as its
        spec. The loop writes the adapter itself, through the same{' '}
        <button type="button" className="tx-inline" onClick={() => go('gate')}>
          gate
        </button>{' '}
        as everything else.
      </p>
    </>
  );
}

function Director() {
  return (
    <>
      <h2>The Director</h2>
      <p className="tx-lede">
        Every ten completed work cycles, by default, the next cycle belongs to the Director. Its job description
        starts with three words: “Does no work.”
      </p>
      <p>What it does instead is tend the board:</p>
      <ul className="tx-list">
        <li>removes duplicate tasks and splits oversized ones</li>
        <li>re-orders the board by how much work each task is blocking</li>
        <li>unblocks what it can</li>
        <li>prunes work that has drifted away from the plan’s requirements</li>
        <li>flags steering statements that have gone stale (only I switch them on or off)</li>
      </ul>
      <p>
        Every Director cycle ends by writing a status report: the current state of the app, and the work ahead. If
        the report is missing, the cycle fails.
      </p>

      <h3>Reviewers</h3>
      <p>
        Before the Director runs, reviewers study the stretch of cycles since the last review. One looks at how the
        loop worked. Another looks at the shape of the code that landed. They create no tasks. They hand the Director
        ranked recommendations with evidence, and the Director must accept, reject or defer each one in writing, or
        its own cycle fails.
      </p>

      <h3>The Verifier</h3>
      <p>
        When no task is left in a working status, the next cycle is a verification. The Verifier audits every
        acceptance criterion in the plan against the running system and the full gate. A criterion that fails becomes
        a fix task, which reopens the board. When every criterion passes, it writes the final report and the
        supervisor exits.
      </p>
    </>
  );
}

function Steering() {
  return (
    <>
      <h2>Steering</h2>
      <p className="tx-lede">A steering statement is a short standing instruction to the loop, stored in the database.</p>
      <p>
        Every enabled statement goes at the very top of every prompt, in order, ahead of the role instructions, and
        it is never cut when a prompt is over budget. There are 59 of them.
      </p>
      <p>
        They are how I redirect the loop without touching code. A statement stays in force until I disable or remove
        it. The Director can flag one as stale in its report, but only I switch them on or off.
      </p>
      <p>
        Role templates describe how one role does its job. Steering statements are for what cuts across every role,
        which is why they sit above the role instructions and outlive any single task.
      </p>
    </>
  );
}

function SelfModification() {
  return (
    <>
      <h2>Self-modification</h2>
      <p className="tx-lede">
        Every task is aimed at either the harness or the app. In the first run all of them were aimed at the harness:
        the blueprint calls the harness building itself “the normal case, not the exception”.
      </p>
      <p>
        In the current run, harness work is allowed only where it unblocks the app. The rails are the same either
        way. They apply whenever a cycle edits the supervisor or the scripts it depends on, because a broken
        supervisor would fail every cycle with no agent ever started to fix it.
      </p>
      <ul className="tx-rail-list">
        {SELFMOD_RAILS.map((rail) => (
          <li key={rail.title}>
            <b>{rail.title}</b>
            <span>{rail.text}</span>
          </li>
        ))}
      </ul>
      <Quote>… a halted loop found at 7am beats a machine that crash-cycled for four hours.</Quote>
    </>
  );
}

function Alerts() {
  return (
    <>
      <h2>Alerts</h2>
      <Quote by="A section heading in the project’s blueprint">Alerting (ranked, recorded, never sent)</Quote>
      <p>
        The harness has no outbound messaging at all. An alert is a row: composed, ranked by severity, fingerprinted,
        de-duplicated and stored. Nothing leaves the machine. I read alerts on the dashboard, and the most severe are
        also written to a file kept for the operator.
      </p>
      <ul className="tx-limits">
        <li>
          <b>Ranked.</b> Every kind of alert has a severity. Below a set floor, an alert is recorded and never
          surfaced.
        </li>
        <li>
          <b>Never the same thing twice in a row.</b> Two identical alerts in a row surface once.
        </li>
        <li>
          <b>Actionable.</b> Every serious alert ends with what to do about it: an imperative sentence and the
          command to run.
        </li>
        <li>
          <b>Derived, not counted.</b> The failure streak is read off the trailing cycle records. By default it
          alerts at the sixth failure in a row, then every twenty after that, then once on the first success.
        </li>
        <li>
          <b>Kept that way by a test.</b> A test walks the text of the repository and fails if the vocabulary of
          outbound messaging comes back, in code or in prose. A comment describing how the loop reaches a person is a
          specification that some later cycle would implement.
        </li>
      </ul>
    </>
  );
}

function Rdl() {
  return (
    <>
      <h2>RDL</h2>
      <Quote by="From the project’s own notes">RDL is the Traxii rendering description language.</Quote>
      <p>
        The app’s goal, in the project’s words: “Build a server-driven rendering engine for a native iOS app and a
        native Android app.”
      </p>
      <p>
        The app is a rendering engine. A screen is not built into the app. It is described in RDL, compiled on the
        server, and sent to the phone as bytecode. The phone draws what it is sent.
      </p>

      <figure className="tx-diagram">
        <ol className="tx-pipeline">
          {RDL_STAGES.map((stage) => (
            <li key={stage.stage}>
              <b>{stage.stage}</b>
              <span className="tx-node-who">{stage.where}</span>
              <span className="tx-node-text">{stage.text}</span>
            </li>
          ))}
        </ol>
        <figcaption>From source to pixels. Only the first stage ever sees RDL text.</figcaption>
      </figure>

      <Quote by="From the project’s plan">The client never parses RDL text.</Quote>
      <p>
        There are three implementations of the bytecode virtual machine: one in TypeScript, one in Swift and one in
        Kotlin. All three are held to the same fixtures, so they cannot drift apart unnoticed.
      </p>

      <StatRow className="tx-doc-stats">
        {RDL_FIGURES.map((figure) => (
          <StatTile key={figure.label} {...figure} />
        ))}
      </StatRow>

      <p>
        There is no RDL sample on this page. The language is still changing, and a made-up sample would be worse than
        none.
      </p>
    </>
  );
}

const SECTIONS = {
  overview: Overview,
  supervisor: Supervisor,
  tasks: Tasks,
  prompt: Prompt,
  gate: Gate,
  worktrees: Worktrees,
  providers: Providers,
  director: Director,
  steering: Steering,
  'self-modification': SelfModification,
  alerts: Alerts,
  rdl: Rdl,
};

// One documentation section, by id. `go` opens another section.
export default function DocSection({ id, go }) {
  const Section = SECTIONS[id] ?? Overview;
  return <Section go={go} />;
}
