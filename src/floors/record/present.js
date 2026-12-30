import { firstRows, formatNumber, isYear } from './cells.js';

// How the Display view decides what to draw.
//
// present(result) reads one answer of the engine (sql.js: columns, rows) and
// comes back with a plate: a description of the same rows, set as a page and
// not as a grid. It adds nothing. Every word and every figure on a plate is a
// cell of the answer, written the way the grid writes it; nothing is summed,
// averaged, rounded or ranked into a new number, and the rows stay in the
// order the query put them in. What a plate does is choose: which column
// leads, which one names a row, which ones stand back.
//
// It chooses from the answer's own columns: what each holds (numbers, short
// text, long text, dates) and which column of the record each was read from,
// which the engine reports (`column.column`), so `after AS saved` is still the
// figure of a result and `start AS began` is still a date.
//
//   timeline   the answer has roles.start and roles.end: one bar for each row
//              on a single time axis
//   quotes     it has testimonials.quote, or one column of long passages: the
//              rows are set as quotations
//   ledger     it has a figure: the figure leads each line. Figures that carry
//              their own unit (impact.after, impact.before, a unit column) are
//              each set alone; any other number shares one scale, so it also
//              gets a bar, and the largest is marked
//   entries    no figure: a name for each row, its other short values as tags,
//              and its long text under it
//   none       no rows, or one cell: there is nothing a plate could add
//
// Rows that repeat a value in one unbroken run (every result of one employer)
// are set under that value as a heading. A key column (id) and a column that
// is empty in every row are left off, and the plate says which.

// A plate draws this many rows of an answer and says how many it left out.
export const MOST_DRAWN = 120;

// Text longer than this is something to read, not a name for a row.
const PROSE = 60;
// A column whose middle value is longer than this is a column of passages.
const PASSAGE = 280;
// A date as the record writes one: a year, or a year and a month.
const MARK = /^\d{4}(-(0[1-9]|1[0-2]))?$/;
// A cell that is itself a query, as in the answer to HELP.
const QUERY = /^(select|show|describe|help)\b[^\n]*;$/i;
// Most parts a comma-separated cell may have before it stops being a list.
const LIST_PART = 34;

const lower = (value) => String(value).toLowerCase();

// The first comment of a query, which on this floor is the question it asks:
// "-- Where have you worked, and when?"
export function questionOf(text) {
  const match = /^\s*--[ \t]*([^\n]*)/.exec(String(text ?? ''));
  const said = match ? match[1].trim() : '';
  return said.length > 0 ? said : null;
}

// A cell as text, written as the grid writes it.
function say(value, column) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return formatNumber(value, column);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

// What each column of the answer holds.
function profile(result) {
  return result.columns.map((column, index) => {
    const values = [];
    for (const row of result.rows) {
      const value = row[index];
      if (value !== null && value !== undefined) values.push(value);
    }
    const source = column.column ? lower(column.column) : null;
    const info = { index, name: column.name, column, source, called: source ?? lower(column.name ?? '') };
    if (values.length === 0) return { ...info, role: 'blank' };
    if (source === 'id') return { ...info, role: 'key' };
    if (values.every((value) => typeof value === 'number')) {
      return { ...info, role: values.every((value) => isYear(value, column)) ? 'year' : 'measure' };
    }
    const texts = values.map((value) => say(value, column));
    const lengths = texts.map((text) => (text.includes('\n') ? Infinity : text.length)).sort((a, b) => a - b);
    const more = {
      ...info,
      texts,
      longest: lengths[lengths.length - 1],
      middle: lengths[Math.floor(lengths.length / 2)],
      distinct: new Set(texts.map(lower)).size,
    };
    if ((source === 'start' || source === 'end') && texts.every((text) => MARK.test(text))) return { ...more, role: 'date' };
    return { ...more, role: more.longest > PROSE ? 'prose' : 'label' };
  });
}

// The columns of this record that name a row, best first. They settle a tie:
// two rows of results from two employers are told apart as well by `org` as by
// `what`, and it is `what` that says which result each is.
const NAMES = ['what', 'skill', 'name', 'org'];
const naming = (column) => {
  const at = NAMES.indexOf(column.called);
  return at < 0 ? NAMES.length : at;
};

// The column that tells the rows apart best names them: `what`, not `org`.
function pickTitle(labels) {
  let best = null;
  for (const column of labels) {
    if (!best || column.distinct > best.distinct || (column.distinct === best.distinct && naming(column) < naming(best))) {
      best = column;
    }
  }
  return best;
}

// A column of the record whose every value sits in one unbroken run of rows,
// two rows to a value or more, heads those runs.
function pickGroup(labels, rows) {
  if (rows.length < 3) return null;
  for (const column of labels) {
    if (column.source === null) continue;
    const seen = new Set();
    let runs = 0;
    let last;
    rows.forEach((row, at) => {
      const value = row[column.index] === null ? null : lower(row[column.index]);
      if (at === 0 || value !== last) runs += 1;
      last = value;
      seen.add(value);
    });
    if (runs === seen.size && seen.size * 2 <= rows.length) return column;
  }
  return null;
}

// Consecutive rows under one heading. With no column to group by they are one
// run with no heading.
function grouped(rows, group, make) {
  const groups = [];
  rows.forEach((row, at) => {
    const name = group ? say(row[group.index], group.column) : null;
    const last = groups[groups.length - 1];
    const made = make(row, at);
    if (last && (!group || last.name === name)) last.rows.push(made);
    else groups.push({ name, held: Boolean(group), rows: [made] });
  });
  return groups;
}

// How a column of long text is set: as a query, as a list, or as it is.
function bodyKind(column) {
  if (column.texts.every((text) => QUERY.test(text.trim()))) return 'code';
  const listed = column.texts.every((text) => {
    if (/[.!?]$/.test(text.trim()) || text.includes('. ')) return false;
    const parts = text.split(', ');
    return parts.length >= 3 && parts.every((part) => part.length > 0 && part.length <= LIST_PART);
  });
  return listed ? 'list' : 'text';
}

function bodiesOf(row, proses, kinds) {
  const bodies = [];
  proses.forEach((column, at) => {
    const text = say(row[column.index], column.column);
    if (text === null) return;
    const kind = kinds[at];
    bodies.push(kind === 'list' ? { kind, name: column.name, text, parts: text.split(', ') } : { kind, name: column.name, text });
  });
  return bodies;
}

const tagsOf = (row, columns) =>
  columns.map((column) => say(row[column.index], column.column)).filter((text) => text !== null);

// The columns a plate leaves off, and why.
function omittedOf(columns, used) {
  const out = [];
  for (const column of columns) {
    if (used.has(column)) continue;
    out.push({ name: column.name, why: column.role === 'blank' ? 'empty' : column.role === 'key' ? 'key' : 'spare' });
  }
  return out;
}

function timeline(columns, rows) {
  const start = columns.find((column) => column.role === 'date' && column.source === 'start');
  const end = columns.find((column) => column.source === 'end' && (column.role === 'date' || column.role === 'blank'));
  const labels = columns.filter((column) => column.role === 'label');
  if (!start || !end || labels.length === 0) return null;
  const kind = labels.find((column) => column.source === 'kind') ?? null;
  const names = labels.filter((column) => column !== kind);
  const name = names[0] ?? kind;
  const sub = names[1] ?? null;
  const spans = [];
  const undated = [];
  rows.forEach((row, at) => {
    const label = say(row[name.index], name.column);
    if (row[start.index] === null) {
      undated.push(label);
      return;
    }
    spans.push({
      id: at,
      org: label,
      title: sub ? say(row[sub.index], sub.column) : null,
      kind: kind ? row[kind.index] : null,
      start: row[start.index],
      end: row[end.index],
    });
  });
  if (spans.length === 0) return null;
  return {
    kind: 'timeline',
    rows: spans,
    undated,
    omitted: omittedOf(columns, new Set([start, end, name, sub, kind])),
  };
}

function quotes(columns, rows) {
  const proses = columns.filter((column) => column.role === 'prose');
  const measured = columns.some((column) => column.role === 'measure');
  const quote =
    proses.find((column) => column.source === 'quote') ??
    (!measured && proses.length === 1 && proses[0].middle >= PASSAGE ? proses[0] : null);
  if (!quote) return null;
  const labels = columns.filter((column) => column.role === 'label');
  const [name, ...others] = labels;
  return {
    kind: 'quotes',
    // Only a recommendation has an author to set a mark beside.
    signed: quote.source === 'quote' && Boolean(name),
    rows: rows.map((row, at) => ({
      at,
      name: name ? say(row[name.index], name.column) : null,
      tags: tagsOf(row, others),
      quote: say(row[quote.index], quote.column),
    })),
    omitted: omittedOf(columns, new Set([quote, ...labels])),
  };
}

function ledger(columns, rows, every) {
  const measures = columns.filter((column) => column.role === 'measure');
  if (measures.length === 0) return null;
  const labels = columns.filter((column) => column.role === 'label');
  const proses = columns.filter((column) => column.role === 'prose');
  const stamps = columns.filter((column) => column.role === 'year' || column.role === 'date');

  // One row of nothing but figures (MIN, MAX and AVG side by side): each
  // figure gets a line of its own, named by its column.
  if (rows.length === 1 && labels.length === 0 && proses.length === 0 && measures.length > 1) {
    return {
      kind: 'ledger',
      scale: 'own',
      measure: null,
      groups: [
        {
          name: null,
          held: false,
          rows: measures.map((column, at) => ({
            at,
            value: rows[0][column.index],
            valueText: say(rows[0][column.index], column.column),
            before: null,
            beforeText: null,
            unit: null,
            title: column.name,
            sub: null,
            tags: [],
            extras: [],
            bodies: [],
            top: false,
          })),
        },
      ],
      rest: [],
      omitted: omittedOf(columns, new Set(measures)),
    };
  }

  const lead = measures.find((column) => column.source === 'after') ?? measures.find((column) => column.source !== 'before') ?? measures[0];
  const before = lead.source === 'after' ? (measures.find((column) => column.source === 'before') ?? null) : null;
  const unit = labels.find((column) => column.called === 'unit') ?? null;
  const metric = labels.find((column) => column.called === 'metric') ?? null;
  // A figure of a result is counted in its own unit: seconds on one row,
  // dollars on the next. Those are never drawn against each other.
  // One row alone has nothing to be drawn against either.
  const own = Boolean(unit) || lead.source === 'after' || lead.source === 'before' || every.length === 1;
  const names = labels.filter((column) => column !== unit && column !== metric);
  const title = pickTitle(names) ?? metric;
  const sub = title === metric ? null : metric;
  const group = pickGroup(names.filter((column) => column !== title), rows);
  const tagged = [...names.filter((column) => column !== title && column !== group), ...stamps];
  const spare = measures.filter((column) => column !== lead && column !== before);
  const kinds = proses.map(bodyKind);

  // The scale, and which figure is the largest, are read from every row of
  // the answer, drawn or not.
  const values = every.map((row) => row[lead.index]).filter((value) => value !== null);
  const most = values.length > 0 ? Math.max(...values) : 0;
  const least = values.length > 0 ? Math.min(...values) : 0;
  const low = Math.min(0, least);
  const high = Math.max(0, most);
  const span = high - low;

  const line = (row, at) => {
    const value = row[lead.index];
    const unitText = unit ? say(row[unit.index], unit.column) : null;
    const subText = sub ? say(row[sub.index], sub.column) : null;
    const titleText = title ? say(row[title.index], title.column) : null;
    // "engineers", counted in engineers, is said once; so is "API tests", the
    // result whose figure counts API tests.
    const twice = (text) => text !== null && subText !== null && lower(text) === lower(subText);
    const made = {
      at,
      value,
      valueText: say(value, lead.column),
      before: before ? row[before.index] : null,
      beforeText: before ? say(row[before.index], before.column) : null,
      unit: unitText,
      title: titleText,
      sub: twice(unitText) || twice(titleText) ? null : subText,
      tags: tagsOf(row, tagged),
      extras: spare
        .filter((column) => row[column.index] !== null)
        .map((column) => ({ name: column.name, text: say(row[column.index], column.column) })),
      bodies: bodiesOf(row, proses, kinds),
      top: !own && value !== null && value === most && most > least,
    };
    if (!own && value !== null && span > 0) {
      // Where the bar starts and how long it is, as shares of the track. Zero
      // sits at the left unless the answer goes below it.
      made.from = (Math.min(0, value) - low) / span;
      made.share = Math.abs(value) / span;
    }
    return made;
  };

  // Figures in their own units lead; the rows with none follow as entries.
  const figured = own ? rows.map((row, at) => ({ row, at })).filter((entry) => entry.row[lead.index] !== null) : rows.map((row, at) => ({ row, at }));
  const bare = own ? rows.map((row, at) => ({ row, at })).filter((entry) => entry.row[lead.index] === null) : [];
  const groupsOf = (entries) => {
    const groups = [];
    for (const { row, at } of entries) {
      const name = group ? say(row[group.index], group.column) : null;
      const last = groups[groups.length - 1];
      if (last && (!group || last.name === name)) last.rows.push(line(row, at));
      else groups.push({ name, held: Boolean(group), rows: [line(row, at)] });
    }
    return groups;
  };

  return {
    kind: 'ledger',
    scale: own ? 'own' : 'shared',
    // What the figures count, where the rows do not say it themselves.
    measure: unit ? null : lead.name,
    groups: groupsOf(figured),
    rest: groupsOf(bare),
    omitted: omittedOf(columns, new Set([lead, before, unit, metric, title, group, ...tagged, ...spare, ...proses])),
  };
}

function entries(columns, rows) {
  const proses = columns.filter((column) => column.role === 'prose');
  let labels = columns.filter((column) => column.role === 'label');
  let stamps = columns.filter((column) => column.role === 'year' || column.role === 'date');
  // Nothing but dates, years or keys: they are the names, then.
  if (labels.length === 0 && proses.length === 0) {
    labels = columns.filter((column) => column.role !== 'blank');
    stamps = [];
  }
  const title = pickTitle(labels.filter((column) => column.role === 'label')) ?? labels[0] ?? null;
  const group = pickGroup(labels.filter((column) => column !== title), rows);
  const tagged = [...labels.filter((column) => column !== title && column !== group), ...stamps];
  const kinds = proses.map(bodyKind);
  const groups = grouped(rows, group, (row, at) => ({
    at,
    title: title ? say(row[title.index], title.column) : null,
    tags: tagsOf(row, tagged),
    bodies: bodiesOf(row, proses, kinds),
  }));
  return {
    kind: 'entries',
    // One column of short values is set as a run of tokens, not as a list.
    tokens: Boolean(title) && tagged.length === 0 && proses.length === 0 && !group,
    named: Boolean(title),
    groups,
    omitted: omittedOf(columns, new Set([title, group, ...tagged, ...proses])),
  };
}

// The plate for one answer. `count` is every row of the answer and `left` how
// many of them the plate does not draw.
export function present(result) {
  if (!result || !Array.isArray(result.rows) || result.rows.length === 0) return { kind: 'none', why: 'empty' };
  if (result.rows.length === 1 && result.columns.length === 1) return { kind: 'none', why: 'single' };
  const { rows, left } = firstRows(result.rows, MOST_DRAWN);
  const columns = profile(result);
  const plate = timeline(columns, rows) ?? quotes(columns, rows) ?? ledger(columns, rows, result.rows) ?? entries(columns, rows);
  return { ...plate, count: result.rows.length, left };
}

// How many rows a plate draws.
export function drawn(plate) {
  if (plate.kind === 'none') return 0;
  if (plate.kind === 'timeline') return plate.rows.length + plate.undated.length;
  if (plate.kind === 'quotes') return plate.rows.length;
  const held = (groups) => groups.reduce((sum, group) => sum + group.rows.length, 0);
  return held(plate.groups) + (plate.rest ? held(plate.rest) : 0);
}

const firstOf = (groups, most) => {
  const out = [];
  let room = most;
  for (const group of groups) {
    if (room <= 0) break;
    out.push({ ...group, rows: group.rows.slice(0, room) });
    room -= group.rows.length;
  }
  return out;
};

// The same plate, as far as its first `most` rows, for a page that folds a
// long answer behind a button. `folded` is how many rows are behind it.
export function fold(plate, most) {
  const total = drawn(plate);
  if (plate.kind === 'none' || plate.kind === 'timeline' || total <= most) return { ...plate, folded: 0 };
  if (plate.kind === 'quotes') return { ...plate, rows: plate.rows.slice(0, most), folded: total - most };
  const held = plate.groups.reduce((sum, group) => sum + group.rows.length, 0);
  return {
    ...plate,
    groups: firstOf(plate.groups, most),
    rest: plate.rest ? firstOf(plate.rest, Math.max(0, most - held)) : plate.rest,
    folded: total - most,
  };
}
