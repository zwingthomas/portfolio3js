import { Fragment, useMemo } from 'react';
import { PROJECTS, STACKS, dayOf, formatDay, formatMonth } from './projects.js';
import { FLOORS } from '../../building/floors.js';
import { ORDERS, TOOLS, shows } from './notebook.js';
import { Icon } from './parts.jsx';

const MOST = Math.max(...PROJECTS.map((project) => project.commits));

const SORTS = {
  date: (a, b) => a.start - b.start || a.number - b.number,
  commits: (a, b) => b.commits - a.commits || a.start - b.start,
  name: (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
};

function Detail({ project, onLead }) {
  const lead = project.lead && FLOORS.find((floor) => floor.slug === project.lead.slug);
  return (
    <div className="ar-detail">
      <div className="ar-detail-text">
        {project.detail.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p className="ar-detail-source">{project.source}</p>
      </div>
      <dl className="ar-detail-facts">
        <div>
          <dt>Kind</dt>
          <dd>{project.kind}</dd>
        </div>
        <div>
          <dt>Repository created</dt>
          <dd>{project.repo ? formatDay(project.start) : formatMonth(project.start)}</dd>
        </div>
        {project.pushed && (
          <div>
            <dt>Last push</dt>
            <dd>{formatDay(dayOf(project.pushed))}</dd>
          </div>
        )}
        {project.commits > 0 && (
          <div>
            <dt>My commits</dt>
            <dd>
              {project.commits} on {project.days.length} {project.days.length === 1 ? 'day' : 'days'}
            </dd>
          </div>
        )}
        {project.shown && (
          <div>
            <dt>On the first version of this site as</dt>
            <dd>{project.shown}</dd>
          </div>
        )}
        <div>
          <dt>Tools</dt>
          <dd>
            <ul className="ar-chips">
              {project.stack.map((key) => (
                <li key={key}>{STACKS[key]}</li>
              ))}
            </ul>
          </dd>
        </div>
        <div className="ar-detail-links">
          {project.url ? (
            <a href={project.url} target="_blank" rel="noreferrer">
              <span>github.com/{project.repo}</span>
              <Icon name="out" size={12} />
            </a>
          ) : (
            <p className="ar-detail-private">
              <Icon name="lock" size={13} /> Private repository. No link.
            </p>
          )}
          {project.shared && <p className="ar-detail-shared">A shared repository. Only my own commits are counted.</p>}
          {lead && (
            <button type="button" className="ar-ref" onClick={() => onLead(lead.slug)}>
              Continued in the {lead.name}, floor {lead.key}
            </button>
          )}
        </div>
      </dl>
    </div>
  );
}

// The whole data file as a table. A row unfolds into what the project was.
export default function ProjectTable({ tool, order, onTool, onOrder, selected, onSelect, onLead }) {
  const rows = useMemo(() => {
    const kept = PROJECTS.filter((project) => shows(tool, project));
    return [...kept].sort(SORTS[order] || SORTS.date);
  }, [tool, order]);

  return (
    <div className="ar-projects">
      <div className="ar-inputs">
        <label className="ar-input">
          <span className="ar-input-name">viewof tool</span>
          <select value={tool} onChange={(event) => onTool(event.target.value)}>
            {TOOLS.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <div className="ar-input" role="group" aria-label="Order of the rows">
          <span className="ar-input-name">viewof order</span>
          {ORDERS.map((option) => (
            <button key={option.id} type="button" aria-pressed={order === option.id} onClick={() => onOrder(option.id)}>
              {option.label}
            </button>
          ))}
        </div>
        <p className="ar-inputs-count" role="status">
          {rows.length} of {PROJECTS.length} rows
        </p>
      </div>

      <div className="ar-table-wrap">
        {/* On a phone each row is laid out as a block, which would strip the
            table's meaning from it; the roles keep that meaning either way. */}
        <table
          className="ar-table"
          role="table"
          aria-label="Projects started before 2026. Select a project’s name to unfold what it was."
        >
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader" data-align="end">
                No.
              </th>
              <th scope="col" role="columnheader">
                Project
              </th>
              <th scope="col" role="columnheader">
                Began
              </th>
              <th scope="col" role="columnheader" data-wide>
                Language
              </th>
              <th scope="col" role="columnheader" data-align="end">
                My commits
              </th>
              <th scope="col" role="columnheader" data-align="end" data-wide>
                Stars
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((project) => {
              const open = selected === project.id;
              return (
                <Fragment key={project.id}>
                  <tr role="row" data-open={open || undefined} id={`ar-project-${project.id}`}>
                    <td role="cell" data-align="end" className="ar-table-no">
                      {project.number}
                    </td>
                    <th scope="row" role="rowheader" className="ar-table-main">
                      <button
                        type="button"
                        className="ar-table-name"
                        aria-expanded={open}
                        aria-controls={open ? `ar-detail-${project.id}` : undefined}
                        onClick={() => onSelect(open ? null : project.id)}
                      >
                        <Icon name="down" size={12} />
                        <span>{project.name}</span>
                        {!project.repo && (
                          <span className="ar-table-tag">
                            <Icon name="lock" size={11} /> private
                          </span>
                        )}
                      </button>
                      <span className="ar-table-what">{project.what}</span>
                    </th>
                    <td role="cell" className="ar-table-date">
                      <small className="ar-table-word">began </small>
                      {formatMonth(project.start)}
                    </td>
                    <td role="cell" data-wide>
                      {project.language || <span className="ar-table-none">not shown</span>}
                    </td>
                    <td role="cell" data-align="end" className="ar-table-commits">
                      {project.commits > 0 ? (
                        <>
                          <span>
                            {project.commits}
                            <small className="ar-table-word"> {project.commits === 1 ? 'commit' : 'commits'}</small>
                          </span>
                          <i style={{ width: `${(project.commits / MOST) * 100}%` }} aria-hidden="true" />
                        </>
                      ) : (
                        <span className="ar-table-none">
                          <small className="ar-table-word">commits </small>not shown
                        </span>
                      )}
                    </td>
                    <td role="cell" data-align="end" data-wide>
                      {project.stars > 0 ? project.stars : <span className="ar-visually-hidden">none</span>}
                    </td>
                  </tr>
                  {open && (
                    <tr role="row" className="ar-table-detail" id={`ar-detail-${project.id}`}>
                      <td role="cell" colSpan={6}>
                        <Detail project={project} onLead={onLead} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="ar-table-note">
        Created, language and stars are what GitHub reported on 28 December 2026. “My commits” leaves out the commits
        other people made in three shared repositories, and everything this site’s repository has had since 2025.
      </p>
    </div>
  );
}
