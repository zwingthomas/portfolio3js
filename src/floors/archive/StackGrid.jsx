import { Figure } from '../../shared/charts.jsx';
import { ONCE, PROJECTS, STACKS, YEARS, stackByYear } from './projects.js';

const ROWS = stackByYear();
const onceIn = (year) =>
  PROJECTS.filter((project) => project.year === year).flatMap((project) =>
    project.stack.filter((key) => ONCE.includes(STACKS[key])).map((key) => STACKS[key]),
  );

// Which tools were in use in which year: one square for each project.
export default function StackGrid() {
  return (
    <Figure
      className="ar-figure"
      level={3}
      title="Tools by year"
      lede="A filled square is one project that used the tool, set under the year the project began. Tools are in the order I first used them here. The open squares in the last row are tools that only one project used."
      note={`Tools in two or more projects. Used once: ${ONCE.join(', ')}. There are no projects from 2019 to 2022.`}
      table={{
        caption: 'Number of projects using each tool, by the year the project began',
        columns: ['Tool', ...YEARS.map((year) => ({ label: String(year), align: 'end' })), { label: 'Total', align: 'end' }],
        rows: [
          ...ROWS.map((row) => [row.label, ...row.years.map((cell) => cell.length || ''), row.members.length]),
          ['Tools used once', ...YEARS.map((year) => onceIn(year).length || ''), ONCE.length],
        ],
      }}
    >
      <div className="ar-grid-wrap">
        <table className="ar-grid">
          <thead>
            <tr>
              <th scope="col">
                <span className="ar-visually-hidden">Tool</span>
              </th>
              {YEARS.map((year, index) => (
                <th key={year} scope="col" data-gap={index > 0 && year - YEARS[index - 1] > 1 ? true : undefined}>
                  {year}
                </th>
              ))}
              <th scope="col" data-total>
                total
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                {row.years.map((cell, index) => (
                  <td key={YEARS[index]} data-gap={index > 0 && YEARS[index] - YEARS[index - 1] > 1 ? true : undefined}>
                    {cell.length > 0 && (
                      <span className="ar-units" data-tip={cell.map((project) => project.name).join(', ')}>
                        {cell.map((project) => (
                          <i key={project.id} aria-hidden="true" />
                        ))}
                        <span className="ar-visually-hidden">
                          {cell.length}: {cell.map((project) => project.name).join(', ')}
                        </span>
                      </span>
                    )}
                  </td>
                ))}
                <td data-total>{row.members.length}</td>
              </tr>
            ))}
            <tr data-once>
              <th scope="row">
                used once <small>{ONCE.length} tools</small>
              </th>
              {YEARS.map((year, index) => {
                const names = onceIn(year);
                return (
                  <td key={year} data-gap={index > 0 && year - YEARS[index - 1] > 1 ? true : undefined}>
                    {names.length > 0 && (
                      <span className="ar-units" data-hollow data-tip={names.join(', ')}>
                        {names.map((name) => (
                          <i key={name} aria-hidden="true" />
                        ))}
                        <span className="ar-visually-hidden">
                          {names.length}: {names.join(', ')}
                        </span>
                      </span>
                    )}
                  </td>
                );
              })}
              <td data-total />
            </tr>
          </tbody>
        </table>
      </div>
    </Figure>
  );
}
