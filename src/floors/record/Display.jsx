import Overlay from '../../shared/Overlay.jsx';
import Plate from './Plate.jsx';
import { CloseIcon, PlateIcon } from './icons.jsx';
import { count } from './cells.js';
import { questionOf } from './present.js';

const WHY = { key: ' (a key)', empty: ' (empty in these rows)', spare: '' };

const listed = (names) => {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};

// The Display view: the rows of the last run, set as a page and laid over the
// console. It holds the same rows as the grid under it and nothing else; the
// grid stays where it was, and Escape, the button or a press outside the page
// goes back to it.
export default function Display({ outcome, plate, now, onClose }) {
  const { result } = outcome;
  const rows = `${count(plate.count)} ${plate.count === 1 ? 'row' : 'rows'}`;
  const from = result.tables.length > 0 ? ` from ${listed(result.tables)}` : '';
  const title = questionOf(outcome.text) ?? `${rows}${from}`;
  return (
    <Overlay className="rec rec-sheet" label={`Display: ${title}`} onClose={onClose}>
      <div className="rec-sheet-bar">
        <p className="rec-sheet-name">
          <PlateIcon />
          Display
          <span>
            {rows}
            {from}
          </span>
        </p>
        <button type="button" className="rec-ghost rec-sheet-close" onClick={onClose}>
          <kbd aria-hidden="true">Esc</kbd>
          Close
          <CloseIcon />
        </button>
      </div>
      <div className="rec-sheet-page">
        <header className="rec-sheet-head">
          <h2>{title}</h2>
          <p>
            The {plate.count === 1 ? 'row' : `${count(plate.count)} rows`} of the last run, set as a page. It holds what
            the table behind it holds, and nothing more.
          </p>
        </header>
        <Plate key={outcome.serial} plate={plate} now={now} play />
        {plate.kind === 'timeline' && (
          <p className="rec-sheet-foot">
            Each bar runs from its row’s start to its end. Where only the year is in the row, the bar starts or ends at
            the start of that year and fades out at that end; a row with no end runs to today.
          </p>
        )}
        {plate.omitted.length > 0 && (
          <p className="rec-sheet-foot">
            Left off this page: {listed(plate.omitted.map((entry) => `${entry.name}${WHY[entry.why] ?? ''}`))}. The table
            has every column.
          </p>
        )}
      </div>
    </Overlay>
  );
}
