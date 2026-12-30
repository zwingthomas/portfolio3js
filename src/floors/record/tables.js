import { CREDENTIALS, IMPACT, ROLES, SKILLS, TESTIMONIALS } from '../../content/record.js';

// The career data, shaped as the five tables the console can query. Nothing is
// added here: every row is a row of src/content/record.js, with `stack` joined
// into text so it reads as one cell (NULL where none is on record).
//
// `key: true` marks the column that tells a table's rows apart. The engine
// reads it: a query grouped by a table's key may show that table's other
// columns, since each group is then one row of it.

const pick = (row, names) => Object.fromEntries(names.map((name) => [name, row[name] ?? null]));

const table = (about, columns, rows) => ({
  about,
  columns,
  rows: rows.map((row) => pick(row, columns.map((column) => column.name))),
});

export const DB = {
  name: 'zwinger.record',
  tables: {
    roles: table(
      'Every job, project and community, one row each, and one row for the factories built for other companies.',
      [
        { name: 'id', type: 'text', key: true, note: 'Key. impact.role points here.' },
        { name: 'kind', type: 'text', note: 'role, project, factory or community' },
        { name: 'org', type: 'text', note: 'Employer or project name. Other companies are not named' },
        { name: 'title', type: 'text' },
        { name: 'start', type: 'date', note: 'YYYY-MM, or YYYY where only the year is on record. NULL where it is withheld' },
        { name: 'end', type: 'date', note: 'NULL means it is still going' },
        { name: 'sector', type: 'text' },
        { name: 'summary', type: 'text' },
        { name: 'stack', type: 'text', note: 'Comma-separated' },
      ],
      ROLES.map((role) => ({ ...role, stack: role.stack.length > 0 ? role.stack.join(', ') : null })),
    ),
    impact: table(
      'One row per result, in the order of the roles.',
      [
        { name: 'id', type: 'int', key: true, note: 'Key' },
        { name: 'role', type: 'text', note: 'Points at roles.id' },
        { name: 'area', type: 'text' },
        { name: 'what', type: 'text' },
        { name: 'result', type: 'text' },
        { name: 'metric', type: 'text', note: 'What the figure counts. NULL where the result has none' },
        { name: 'before', type: 'int', note: 'NULL unless both sides of a change were measured' },
        { name: 'after', type: 'int', note: 'The figure, or the later side of a change' },
        { name: 'unit', type: 'text' },
        { name: 'year', type: 'int', note: 'Only where the result itself is dated. Otherwise the role gives the period' },
      ],
      IMPACT,
    ),
    skills: table(
      'Skills and the years behind them.',
      [
        { name: 'skill', type: 'text' },
        { name: 'category', type: 'text' },
        { name: 'years', type: 'int', note: 'My own count, rounded down' },
      ],
      SKILLS,
    ),
    credentials: table(
      'Degree and certification.',
      [
        { name: 'name', type: 'text' },
        { name: 'issuer', type: 'text' },
        { name: 'detail', type: 'text' },
      ],
      CREDENTIALS,
    ),
    testimonials: table(
      'Recommendations, word for word.',
      [
        { name: 'name', type: 'text' },
        { name: 'title', type: 'text' },
        { name: 'org', type: 'text' },
        { name: 'quote', type: 'text' },
      ],
      TESTIMONIALS,
    ),
  },
  // Words a visitor is likely to try for a column that goes by another name.
  synonyms: {
    company: 'org',
    employer: 'org',
    organization: 'org',
    organisation: 'org',
    job: 'title',
    position: 'title',
    role_id: 'role',
    began: 'start',
    started: 'start',
    ended: 'end',
    finish: 'end',
    description: 'summary',
    tech: 'stack',
    technologies: 'stack',
    outcome: 'result',
    results: 'result',
    type: 'kind',
    industry: 'sector',
    year: 'years',
    experience: 'years',
    author: 'name',
    person: 'name',
    text: 'quote',
    recommendation: 'quote',
    school: 'issuer',
  },
};

export const TABLE_NAMES = Object.keys(DB.tables);

export const ROW_TOTAL = TABLE_NAMES.reduce((sum, name) => sum + DB.tables[name].rows.length, 0);
