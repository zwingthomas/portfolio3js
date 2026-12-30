import { useRef, useState } from 'react';
import { Status } from '../../shared/charts.jsx';
import { useCopy } from '../../shared/hooks.js';
import Editor from './Editor.jsx';
import Grid from './Grid.jsx';
import SchemaTree from './SchemaTree.jsx';
import { FileIcon, ListIcon, PlateIcon, PlayIcon, TableIcon } from './icons.jsx';
import { elapsed, toCsv } from './execute.js';
import { CHALLENGES, SAVED } from './queries.js';
import { TABLE_NAMES } from './tables.js';

function Problem({ error }) {
  const where = error.where;
  return (
    <div className="rec-problem" role="alert">
      <p className="rec-problem-message">{error.message}</p>
      {where && (
        <pre className="rec-problem-where">
          <span className="rec-problem-at">
            line {where.line}, column {where.column}
          </span>
          {'\n'}
          {where.text.replace(/\t/g, ' ')}
          {'\n'}
          {' '.repeat(Math.max(0, where.column - 1))}
          <b>^</b>
        </pre>
      )}
      {error.hint && <p className="rec-problem-hint">{error.hint}</p>}
    </div>
  );
}

const PROBLEM_LABEL = { readonly: 'Read-only', empty: 'Nothing to run', error: 'Not run' };
const PROBLEM_TONE = { readonly: 'warning', empty: 'idle', error: 'critical' };

// From this width the panel stands beside the editor; under it, above.
const BESIDE = '(min-width: 64rem)';

// The workbench. It opens as one thing: a query in the editor, Run under it
// and the rows it returned. The saved queries and the schema are a press away
// in the bar above, in a panel that stands beside the editor and stays until
// it is put back.
//
// `display` is the designed view of the last answer (ConsoleSite owns it):
// { ready, single, open, button }.
export default function Console({ model, inputRef, onReveal, display }) {
  const { session } = model;
  const { outcome } = session;
  // Which panel is out: 'saved', 'schema' or neither.
  const [panel, setPanel] = useState(null);
  const savedButton = useRef(null);
  const schemaButton = useRef(null);
  const [copied, copy] = useCopy();
  // The run whose rows could not be put on the clipboard, if the last try failed.
  const [uncopied, setUncopied] = useState(0);
  const [mac] = useState(() => /Mac|iPhone|iPad/.test(window.navigator.userAgent));

  // Puts a column name where the cursor is, with a space if it would otherwise
  // run into the word before it.
  const insert = (name) => {
    const field = inputRef.current;
    const text = session.text;
    const start = field ? field.selectionStart : text.length;
    const end = field ? field.selectionEnd : text.length;
    const before = text.slice(0, start);
    const lead = before && /[^\s(.,]$/.test(before) ? ' ' : '';
    model.setText(before + lead + name + text.slice(end));
    const caret = start + lead.length + name.length;
    window.requestAnimationFrame(() => {
      if (!field) return;
      field.focus();
      field.setSelectionRange(caret, caret);
    });
  };

  const buttonOf = (name) => (name === 'saved' ? savedButton.current : schemaButton.current);
  const toggle = (name) => setPanel((open) => (open === name ? null : name));
  // Puts the panel back, and the keyboard on the button that brought it out.
  const stow = (name) => {
    setPanel(null);
    const button = buttonOf(name);
    if (button) button.focus({ preventScroll: true });
  };
  // On a small screen the panel sits above the editor: once something in it
  // has been run, it folds, and the query and its rows come back into view.
  const ranFrom = (name) => {
    if (window.matchMedia(BESIDE).matches) return;
    stow(name);
    window.requestAnimationFrame(onReveal);
  };

  const rows = outcome.ok ? outcome.result.rows.length : 0;

  return (
    <div className="rec-console" data-panel={panel ?? undefined}>
      <div className="rec-console-bar">
        <span className="rec-console-tab">
          <FileIcon />
          worksheet.sql
          {model.edited && <i title="Edited since it last ran" aria-hidden="true" />}
        </span>
        <div className="rec-reaches" role="group" aria-label="Panels">
          <button
            type="button"
            className="rec-reach"
            ref={savedButton}
            aria-expanded={panel === 'saved'}
            aria-controls={panel === 'saved' ? 'rec-panel' : undefined}
            onClick={() => toggle('saved')}
          >
            <ListIcon />
            <span className="rec-reach-name">
              Saved<span className="rec-reach-long"> queries</span>
            </span>
            <span className="rec-reach-count">{SAVED.length}</span>
          </button>
          <button
            type="button"
            className="rec-reach"
            ref={schemaButton}
            aria-expanded={panel === 'schema'}
            aria-controls={panel === 'schema' ? 'rec-panel' : undefined}
            onClick={() => toggle('schema')}
          >
            <TableIcon />
            <span className="rec-reach-name">Schema</span>
            <span className="rec-reach-count">
              {TABLE_NAMES.length}
              <span className="rec-reach-long"> tables</span>
            </span>
          </button>
        </div>
        <span className="rec-console-keys" id="rec-editor-keys">
          <kbd>{mac ? '⌘' : 'Ctrl'}</kbd>
          <kbd>Enter</kbd>
          <span>runs the query</span>
        </span>
      </div>

      <div className="rec-console-body">
        {panel && (
          <aside
            className="rec-side"
            id="rec-panel"
            aria-label={panel === 'saved' ? 'Saved queries' : 'Schema'}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              event.stopPropagation();
              stow(panel);
            }}
          >
            {panel === 'saved' ? (
              <div className="rec-schema">
                <p className="rec-side-title">
                  Saved queries <span>{SAVED.length}</span>
                </p>
                <ul className="rec-savedlist">
                  {SAVED.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        aria-current={session.savedId === entry.id ? 'true' : undefined}
                        onClick={() => {
                          model.pick(entry.id);
                          ranFrom('saved');
                        }}
                      >
                        {entry.label}
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="rec-side-note">Each one loads into the editor and runs. Change it and run it again.</p>
              </div>
            ) : (
              <SchemaTree
                onRunTable={(name) => {
                  model.runText(`SELECT *\nFROM ${name};`);
                  ranFrom('schema');
                }}
                onInsert={insert}
              />
            )}
          </aside>
        )}

        <div className="rec-work">
          <Editor value={session.text} onChange={model.setText} onRun={model.run} inputRef={inputRef} />

          <div className="rec-tools">
            <button type="button" className="rec-run" onClick={model.run}>
              <PlayIcon />
              Run
            </button>
            {model.saved && session.text !== model.saved.sql && (
              <button type="button" className="rec-ghost" onClick={() => model.pick(model.saved.id)}>
                Reset
              </button>
            )}
            <div className="rec-status" role="status" aria-live="polite">
              {outcome.ok ? (
                <>
                  <Status tone="good">
                    {rows} {rows === 1 ? 'row' : 'rows'}
                  </Status>
                  <span>{elapsed(outcome.ms)}</span>
                  {outcome.result.tables.length > 0 && (
                    <span className="rec-status-from">from {outcome.result.tables.join(', ')}</span>
                  )}
                </>
              ) : (
                <Status tone={PROBLEM_TONE[outcome.error.kind] ?? 'critical'}>
                  {PROBLEM_LABEL[outcome.error.kind] ?? 'Not run'}
                </Status>
              )}
              {model.edited && <span className="rec-status-edited">edited since this run</span>}
            </div>
            {outcome.ok && rows > 0 && (
              <div className="rec-tools-end">
                {display.ready && (
                  <button
                    type="button"
                    className="rec-ghost rec-display"
                    ref={display.button}
                    data-beat={outcome.serial % 2}
                    aria-haspopup="dialog"
                    onClick={display.open}
                  >
                    <PlateIcon />
                    Display
                  </button>
                )}
                {display.single && <span className="rec-display-none">One value: nothing more to display</span>}
                <button
                  type="button"
                  className="rec-ghost rec-copy"
                  onClick={() => copy(toCsv(outcome.result)).then((done) => setUncopied(done ? 0 : outcome.serial))}
                >
                  {copied ? 'Copied' : uncopied === outcome.serial ? 'Could not copy' : 'Copy CSV'}
                </button>
              </div>
            )}
          </div>

          <div className="rec-won" role="status">
            {model.won.map((id) => {
              const at = CHALLENGES.findIndex((entry) => entry.id === id);
              return (
                <p key={id}>
                  <Status tone="good">Challenge {at + 1} solved</Status>
                  <span>{CHALLENGES[at].ask}</span>
                </p>
              );
            })}
          </div>

          {outcome.ok ? <Grid key={outcome.serial} result={outcome.result} /> : <Problem error={outcome.error} />}
        </div>
      </div>

      <p className="rec-console-foot">
        <span>SELECT · JOIN · WHERE · GROUP BY · HAVING · ORDER BY · LIMIT</span>
        <span>Parsed and run in your browser. No server.</span>
      </p>
    </div>
  );
}
