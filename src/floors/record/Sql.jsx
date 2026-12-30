import { SQL_WORDS, scan } from './sql.js';
import { TABLE_NAMES } from './tables.js';

const TABLES = new Set(TABLE_NAMES);

function tone(token, following) {
  if (token.type === 'kw') return 'rec-sql-kw';
  if (token.type === 'str') return 'rec-sql-str';
  if (token.type === 'num') return 'rec-sql-num';
  if (token.type === 'comment') return 'rec-sql-note';
  if (token.type === 'err') return 'rec-sql-err';
  if (token.type === 'id' && !token.quoted) {
    const upper = token.value.toUpperCase();
    const called = following && following.type === 'op' && following.value === '(';
    if (called && (SQL_WORDS.aggregates.has(upper) || upper in SQL_WORDS.functions)) return 'rec-sql-fn';
    if (TABLES.has(token.value.toLowerCase())) return 'rec-sql-table';
  }
  return null;
}

// SQL text with its keywords, strings, numbers, comments and table names
// coloured. It uses the console's own scanner in its forgiving mode, so a
// half-typed query colours as far as it makes sense.
export default function Sql({ text }) {
  const tokens = scan(text, { lenient: true });
  const parts = [];
  let at = 0;
  tokens.forEach((token, index) => {
    if (token.pos > at) parts.push(text.slice(at, token.pos));
    const name = tone(token, tokens[index + 1]);
    const piece = text.slice(token.pos, token.end);
    parts.push(
      name ? (
        <span key={token.pos} className={name}>
          {piece}
        </span>
      ) : (
        piece
      ),
    );
    at = token.end;
  });
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}
