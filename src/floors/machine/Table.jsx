import { Status } from '../../shared/charts.jsx';

// A table that turns into a list of cards on a narrow screen. CSS changes the
// display of its rows and cells there, which in some browsers drops the table
// semantics, so every part states its role.
//
// columns: [{ label, key?, head?, end?, className? }]
// rows:    [{ key, cells: [node, …] }]
//
// A column is told apart by its label, or by `key` where two labels could read
// the same.
export default function Table({ columns, rows, className = '' }) {
  const keyOf = (column) => column.key ?? column.label;
  return (
    <table className={`mr-table mr-stack ${className}`} role="table">
      <thead role="rowgroup">
        <tr role="row">
          {columns.map((column) => (
            <th key={keyOf(column)} scope="col" role="columnheader" data-end={column.end || undefined}>
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row) => (
          <tr key={row.key} role="row">
            {row.cells.map((cell, index) => {
              const column = columns[index];
              return column.head ? (
                <th key={keyOf(column)} scope="row" role="rowheader" className={column.className}>
                  {cell}
                </th>
              ) : (
                <td
                  key={keyOf(column)}
                  role="cell"
                  className={column.className}
                  data-end={column.end || undefined}
                  data-label={column.label}
                >
                  {cell}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// The codes a script can end with: the number with the state it stands for,
// then what it means. `caption` heads the table; without one, `label` names it.
// `current` marks the row a control elsewhere on the page has arrived at.
export function ExitCodes({ rows, caption, label, current }) {
  return (
    <table className="mr-table mr-codes" aria-label={caption ? undefined : label}>
      {caption && <caption>{caption}</caption>}
      <thead>
        <tr>
          <th scope="col">Exit</th>
          <th scope="col">Meaning</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.code} aria-current={current !== undefined && String(row.code) === String(current) ? 'true' : undefined}>
            <td>
              <Status tone={row.tone}>
                <code>{row.code}</code>
              </Status>
            </td>
            <td>{row.means}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
