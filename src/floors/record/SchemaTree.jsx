import { useState } from 'react';
import { CaretIcon, TableIcon } from './icons.jsx';
import { DB, TABLE_NAMES } from './tables.js';

// The schema browser. A table's name runs SELECT * on it; a column's name is
// inserted where the cursor is.
export default function SchemaTree({ onRunTable, onInsert }) {
  const [open, setOpen] = useState(() => new Set(['roles']));
  const toggle = (name) =>
    setOpen((previous) => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  return (
    <div className="rec-schema">
      <p className="rec-side-title">
        Schema <span>{DB.name}</span>
      </p>
      <ul className="rec-schema-tables">
        {TABLE_NAMES.map((name) => {
          const table = DB.tables[name];
          const shown = open.has(name);
          return (
            <li key={name}>
              <div className="rec-schema-table">
                <button
                  type="button"
                  className="rec-schema-toggle"
                  aria-expanded={shown}
                  aria-label={`${shown ? 'Hide' : 'Show'} the columns of ${name}`}
                  onClick={() => toggle(name)}
                >
                  <CaretIcon />
                </button>
                <button
                  type="button"
                  className="rec-schema-name"
                  title={`${table.about} Click to run SELECT * FROM ${name}.`}
                  onClick={() => {
                    if (!shown) toggle(name);
                    onRunTable(name);
                  }}
                >
                  <TableIcon />
                  <span>{name}</span>
                </button>
                <span className="rec-schema-count" title={`${table.rows.length} rows`}>
                  {table.rows.length}
                </span>
              </div>
              {shown && (
                <ul className="rec-schema-columns" aria-label={`Columns of ${name}`}>
                  {table.columns.map((column) => (
                    <li key={column.name}>
                      <button
                        type="button"
                        title={`${column.note ? `${column.note}. ` : ''}Click to insert ${column.name}.`}
                        onClick={() => onInsert(column.name)}
                      >
                        <span className="rec-schema-column">{column.name}</span>
                        <span className="rec-schema-type">{column.type}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <p className="rec-side-note">A table name runs SELECT * on it. A column name is inserted at the cursor.</p>
    </div>
  );
}
