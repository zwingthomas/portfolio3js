// Date arithmetic for the career timeline. Positions are counted in months
// since year zero, so 2022-03 is 2022 * 12 + 2.

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });

// '2022-03' is a month; '2025' is a year with no month on record; null is
// "still going".
export function readMark(value) {
  if (value === null || value === undefined) return null;
  const text = String(value);
  const year = Number(text.slice(0, 4));
  if (text.length <= 4) return { at: year * 12, year, month: null, yearOnly: true };
  const month = Number(text.slice(5, 7));
  return { at: year * 12 + (month - 1), year, month, yearOnly: false };
}

export function markLabel(value) {
  const mark = readMark(value);
  if (!mark) return 'present';
  if (mark.yearOnly) return `${mark.year} (year only)`;
  return MONTH.format(new Date(mark.year, mark.month - 1, 1));
}

export function rangeLabel(start, end) {
  return `${markLabel(start)} to ${markLabel(end)}`;
}

// Today, to the day, on the same scale.
export function nowAt(date) {
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return date.getFullYear() * 12 + date.getMonth() + (date.getDate() - 1) / days;
}

// Lays the rows out on one axis that runs from the January of the first year
// to the January after today. A year-only date sits at the start of its year.
export function layoutTimeline(rows, date) {
  const now = nowAt(date);
  const spans = rows.map((row) => {
    const start = readMark(row.start);
    const end = readMark(row.end);
    const from = start.at;
    const to = Math.max(from, end ? end.at : now);
    return { ...row, from, to, softStart: start.yearOnly, softEnd: Boolean(end && end.yearOnly), open: !end };
  });
  const firstYear = Math.floor(Math.min(...spans.map((span) => span.from)) / 12);
  const lastYear = Math.floor(now / 12) + 1;
  const min = firstYear * 12;
  const max = lastYear * 12;
  const years = [];
  for (let year = firstYear; year < lastYear; year += 1) years.push(year);
  return {
    min,
    max,
    years,
    spans: spans.map((span) => ({
      ...span,
      left: ((span.from - min) / (max - min)) * 100,
      width: ((span.to - span.from) / (max - min)) * 100,
      range: rangeLabel(span.start, span.end),
    })),
  };
}
