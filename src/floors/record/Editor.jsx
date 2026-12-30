import Sql from './Sql.jsx';

// The query editor: a plain textarea with a coloured copy of its text painted
// underneath. Lines never wrap, so the line numbers stay true; a long line
// scrolls sideways instead. Tab is left alone so the keyboard can leave.
export default function Editor({ value, onChange, onRun, inputRef }) {
  const lines = value.split('\n').length;
  const onKeyDown = (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onRun();
    }
  };
  return (
    <div className="rec-editor">
      <div className="rec-editor-gutter" aria-hidden="true">
        {Array.from({ length: lines }, (_, index) => (
          <span key={index}>{index + 1}</span>
        ))}
      </div>
      <div className="rec-editor-scroll">
        <div className="rec-editor-stack">
          <pre className="rec-editor-paint" aria-hidden="true">
            <Sql text={value} />
            {'\n'}
          </pre>
          <textarea
            ref={inputRef}
            className="rec-editor-input"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Type a query, or pick a saved one."
            aria-label="SQL query"
            aria-describedby="rec-editor-keys"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            wrap="off"
            rows={1}
          />
        </div>
      </div>
    </div>
  );
}
