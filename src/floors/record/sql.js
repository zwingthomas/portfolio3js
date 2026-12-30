// A small, read-only SQL engine for the Track Record console.
//
// Three hand-written stages and nothing else: a scanner, a recursive-descent
// parser and an evaluator that walks the tree. No eval, no Function, no
// generated code. A database is a plain object:
//
//   { tables: { roles: { about, columns: [{ name, type, note, key? }], rows: [{…}] } },
//     synonyms: { company: 'org' } }
//
// run(source, db) returns { kind, columns: [{ name, type, column? }], rows: [[…]],
// origins: [[{ table, row }]], tables: [names] } or throws a SqlError whose
// message, position and hint are written to be shown to a visitor.
//
// Supported: SELECT [DISTINCT] columns, *, table.*, expressions and aliases;
// FROM one table with [INNER | LEFT] JOIN … ON …; WHERE with = != <> < <= > >=,
// LIKE (% and _), IN (…), BETWEEN, IS [NOT] NULL, AND / OR / NOT, parentheses;
// + - * / % and || on values; GROUP BY with COUNT, SUM, AVG, MIN, MAX; HAVING;
// ORDER BY … ASC | DESC (by column, alias or position); LIMIT [OFFSET];
// LOWER, UPPER, LENGTH, COALESCE, ROUND, SUBSTR; SHOW TABLES, DESCRIBE, HELP.
// Text compares without regard to case, so org = 'zubie' finds Zubie.
//
// What it will not do, it says: RIGHT, FULL, CROSS and NATURAL JOIN, USING,
// UNION, a query inside a query, and anything that writes. A column shown
// beside a total has to be one the rows were grouped by, unless the grouping
// is by its table's key (a column marked `key: true`). And a join that would
// multiply its tables past MOST_PAIRS or MOST_ROWS is refused before it is
// attempted, so a join cannot stop the page.

export class SqlError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'SqlError';
    this.pos = options.pos ?? null;
    this.hint = options.hint ?? null;
    this.kind = options.kind ?? 'error';
  }
}

const KEYWORDS = new Set([
  'SELECT', 'DISTINCT', 'FROM', 'JOIN', 'INNER', 'LEFT', 'OUTER', 'ON', 'WHERE', 'AND', 'OR', 'NOT',
  'LIKE', 'IN', 'IS', 'NULL', 'GROUP', 'BY', 'HAVING', 'ORDER', 'ASC', 'DESC', 'LIMIT', 'OFFSET',
  'AS', 'BETWEEN', 'TRUE', 'FALSE',
]);

const AGGREGATES = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX']);

// name: [fewest arguments, most arguments]
const FUNCTIONS = {
  LOWER: [1, 1],
  UPPER: [1, 1],
  LENGTH: [1, 1],
  COALESCE: [1, 12],
  ROUND: [1, 2],
  SUBSTR: [2, 3],
};

const WRITES = new Set([
  'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER', 'TRUNCATE', 'REPLACE', 'MERGE', 'GRANT', 'REVOKE',
]);

const CLAUSE_ORDER = 'The order is SELECT, FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.';

// Words that open something this console does not do. Left alone, one of them
// after a table or a column would be read as its short name, and the query
// would run as something it does not say: impact RIGHT JOIN skills as an
// inner join of a table called RIGHT.
const UNREAD = new Map([
  [
    'RIGHT',
    [
      'RIGHT JOIN is not one of the joins this console does.',
      'Name the two tables the other way round and use LEFT JOIN: it keeps every row of the table named first.',
    ],
  ],
  [
    'FULL',
    [
      'FULL JOIN is not one of the joins this console does.',
      'LEFT JOIN keeps every row of the table named first. Run it once each way round to see both sides.',
    ],
  ],
  [
    'CROSS',
    [
      'CROSS JOIN pairs every row with every row, and this console does not do that.',
      'Say how the rows match: JOIN roles ON impact.role = roles.id',
    ],
  ],
  [
    'NATURAL',
    [
      'NATURAL JOIN leaves the matching columns unsaid, and this console needs them said.',
      'Name them: JOIN roles ON impact.role = roles.id',
    ],
  ],
  ['USING', ['USING is not read here.', 'Write the match out with ON: JOIN roles ON impact.role = roles.id']],
  ['UNION', ['UNION puts two queries together, and this console runs one at a time.', 'Run each SELECT on its own.']],
  ['INTERSECT', ['INTERSECT puts two queries together, and this console runs one at a time.', 'Run each SELECT on its own.']],
  ['EXCEPT', ['EXCEPT puts two queries together, and this console runs one at a time.', 'Run each SELECT on its own.']],
]);

// The most a join may weigh up and hold. Every table here is small, so a query
// only reaches these when its ON ties nothing together and the tables multiply:
// a few copies of the largest table are millions of rows, and the page would
// stop answering long before those were counted.
const MOST_PAIRS = 250000;
const MOST_ROWS = 25000;

export const SQL_WORDS = { keywords: KEYWORDS, aggregates: AGGREGATES, functions: FUNCTIONS };

// ---- scanner --------------------------------------------------------------

const isSpace = (ch) => ch === ' ' || ch === '\n' || ch === '\t' || ch === '\r' || ch === '\f' || ch === '\u00a0';
const isDigit = (ch) => ch >= '0' && ch <= '9';
const isWordStart = (ch) => (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
const isWordPart = (ch) => isWordStart(ch) || isDigit(ch);

// In lenient mode the scanner never throws and also returns comments, so the
// editor can colour a half-typed query. Otherwise it ends with an 'eof' token.
export function scan(source, { lenient = false } = {}) {
  const tokens = [];
  const length = source.length;
  let at = 0;
  const push = (type, value, pos, end, extra) => tokens.push({ type, value, pos, end, ...extra });

  while (at < length) {
    const ch = source[at];
    const after = source[at + 1] ?? '';
    if (isSpace(ch)) {
      at += 1;
    } else if (ch === '-' && after === '-') {
      let end = at;
      while (end < length && source[end] !== '\n') end += 1;
      if (lenient) push('comment', source.slice(at, end), at, end);
      at = end;
    } else if (ch === '/' && after === '*') {
      const close = source.indexOf('*/', at + 2);
      if (close < 0 && !lenient) {
        throw new SqlError('This comment never closes. End it with */.', { pos: at });
      }
      const end = close < 0 ? length : close + 2;
      if (lenient) push('comment', source.slice(at, end), at, end);
      at = end;
    } else if (ch === "'") {
      let end = at + 1;
      let text = '';
      let closed = false;
      while (end < length) {
        if (source[end] === "'") {
          if (source[end + 1] === "'") {
            text += "'";
            end += 2;
          } else {
            closed = true;
            end += 1;
            break;
          }
        } else {
          text += source[end];
          end += 1;
        }
      }
      if (!closed && !lenient) {
        throw new SqlError("This text never closes. Text sits in single quotes, 'like this'.", { pos: at });
      }
      push('str', text, at, end);
      at = end;
    } else if (ch === '"' || ch === '`') {
      const close = source.indexOf(ch, at + 1);
      if (close < 0 && !lenient) {
        throw new SqlError(`This quoted name never closes. Add the closing ${ch}.`, { pos: at });
      }
      const end = close < 0 ? length : close + 1;
      push('id', source.slice(at + 1, close < 0 ? length : close), at, end, { quoted: true });
      at = end;
    } else if (isDigit(ch) || (ch === '.' && isDigit(after))) {
      let end = at;
      while (end < length && isDigit(source[end])) end += 1;
      if (source[end] === '.' && isDigit(source[end + 1] ?? '')) {
        end += 1;
        while (end < length && isDigit(source[end])) end += 1;
      }
      // 1e3 and 0x10 are not numbers here. Read on, each would be a number
      // with a name after it, and the name would quietly become its alias.
      if (!lenient && end < length && isWordStart(source[end])) {
        let stop = end;
        while (stop < length && isWordPart(source[stop])) stop += 1;
        throw new SqlError(`I cannot read ${source.slice(at, stop)} as a number.`, {
          pos: at,
          hint: 'Write a number in plain digits, as in 1000 or 2.5, and leave a space before a name.',
        });
      }
      push('num', Number(source.slice(at, end)), at, end);
      at = end;
    } else if (isWordStart(ch)) {
      let end = at + 1;
      while (end < length && isWordPart(source[end])) end += 1;
      const word = source.slice(at, end);
      const upper = word.toUpperCase();
      if (KEYWORDS.has(upper)) push('kw', upper, at, end);
      else push('id', word, at, end);
      at = end;
    } else {
      const pair = ch + after;
      if (pair === '!=' || pair === '<>' || pair === '<=' || pair === '>=' || pair === '||' || pair === '==') {
        push('op', pair === '==' ? '=' : pair, at, at + 2);
        at += 2;
      } else if ('=<>(),*.;+-/%'.includes(ch)) {
        push('op', ch, at, at + 1);
        at += 1;
      } else if (lenient) {
        push('err', ch, at, at + 1);
        at += 1;
      } else {
        throw new SqlError(`I cannot read the character ${ch} here.`, { pos: at });
      }
    }
  }
  if (!lenient) push('eof', '', length, length);
  return tokens;
}

// Where an offset falls, for pointing at a mistake.
export function locate(source, pos) {
  const offset = Math.max(0, Math.min(source.length, pos ?? 0));
  const before = source.slice(0, offset);
  const line = before.split('\n').length;
  const lineStart = before.lastIndexOf('\n') + 1;
  const lineEnd = source.indexOf('\n', offset);
  return {
    line,
    column: offset - lineStart + 1,
    text: source.slice(lineStart, lineEnd < 0 ? source.length : lineEnd),
  };
}

// ---- nearest name, for "did you mean" -------------------------------------

function distance(a, b) {
  const rows = a.length + 1;
  const columns = b.length + 1;
  let previous = Array.from({ length: columns }, (_, index) => index);
  for (let row = 1; row < rows; row += 1) {
    const current = [row];
    for (let column = 1; column < columns; column += 1) {
      const swap = previous[column - 1] + (a[row - 1] === b[column - 1] ? 0 : 1);
      current[column] = Math.min(previous[column] + 1, current[column - 1] + 1, swap);
    }
    previous = current;
  }
  return previous[columns - 1];
}

export function nearest(word, options) {
  const wanted = String(word).toLowerCase();
  let best = null;
  let bestScore = Infinity;
  for (const option of options) {
    const candidate = option.toLowerCase();
    let score = distance(wanted, candidate);
    if (candidate.startsWith(wanted) || wanted.startsWith(candidate)) score = Math.min(score, 1);
    if (score < bestScore) {
      best = option;
      bestScore = score;
    }
  }
  return bestScore <= Math.max(2, Math.floor(wanted.length / 3)) ? best : null;
}

const listed = (names) => names.join(', ');

// ---- parser ---------------------------------------------------------------

function parse(source, tableNames) {
  const tokens = scan(source);
  let at = 0;

  const peek = (offset = 0) => tokens[Math.min(at + offset, tokens.length - 1)];
  const next = () => {
    const token = tokens[at];
    if (at < tokens.length - 1) at += 1;
    return token;
  };
  const isKw = (token, word) => token.type === 'kw' && token.value === word;
  const isOp = (token, op) => token.type === 'op' && token.value === op;
  const read = (token) => (token.type === 'eof' ? 'the end of the query' : `"${source.slice(token.pos, token.end)}"`);
  const fail = (token, message, hint) => {
    throw new SqlError(message, { pos: token.pos, hint });
  };
  const acceptKw = (word) => {
    if (!isKw(peek(), word)) return false;
    next();
    return true;
  };
  const acceptOp = (op) => {
    if (!isOp(peek(), op)) return false;
    next();
    return true;
  };
  const expectOp = (op, message, hint) => {
    if (acceptOp(op)) return;
    fail(peek(), message ?? `I expected ${op} here, and read ${read(peek())}.`, hint);
  };
  const wordOf = (token) =>
    token.type === 'kw' || (token.type === 'id' && !token.quoted) ? String(token.value).toUpperCase() : '';
  // A bare word after a table is its short name, unless it is one of the words
  // in UNREAD: those are said to be unread where they stand. After a column
  // only the words that would start a second query are kept from being one.
  const namesTable = (token) => token.type === 'id' && !UNREAD.has(wordOf(token));
  const namesColumn = (token) => token.type === 'id' && !['UNION', 'INTERSECT', 'EXCEPT'].includes(wordOf(token));
  const unread = (token) => {
    const said = UNREAD.get(wordOf(token));
    if (said) fail(token, said[0], said[1]);
  };

  const readOnly = (token, verb) =>
    new SqlError(`${verb} would change the record, and this connection is read-only.`, {
      pos: token.pos,
      kind: 'readonly',
      hint: 'What happened stays as it happened. Ask about it instead: SELECT * FROM impact;',
    });

  function statement() {
    const first = peek();
    if (first.type === 'eof') {
      throw new SqlError('There is no query to run yet.', {
        kind: 'empty',
        hint: 'Pick a saved query, or type: SELECT * FROM roles;',
      });
    }
    const word = wordOf(first);
    if (WRITES.has(word)) throw readOnly(first, word);

    let tree;
    if (word === 'SHOW') {
      next();
      const what = wordOf(peek());
      if (what !== 'TABLES') fail(peek(), `SHOW TABLES is the one SHOW here. I read ${read(peek())}.`);
      next();
      tree = { type: 'show' };
    } else if (word === 'DESCRIBE' || word === 'DESC') {
      next();
      const table = peek();
      if (table.type !== 'id') {
        fail(table, `DESCRIBE needs a table name. I read ${read(table)}.`, `The tables are ${listed(tableNames)}.`);
      }
      next();
      tree = { type: 'describe', table: table.value, pos: table.pos };
    } else if (word === 'HELP') {
      next();
      tree = { type: 'help' };
    } else if (isKw(first, 'SELECT')) {
      tree = select();
    } else {
      const close = nearest(word || source.slice(first.pos, first.end), ['SELECT', 'SHOW', 'DESCRIBE', 'HELP']);
      fail(
        first,
        `A query here starts with SELECT. I read ${read(first)}.`,
        close ? `Did you mean ${close}?` : 'Try: SELECT * FROM roles;',
      );
    }

    let ended = false;
    while (acceptOp(';')) ended = true;
    const rest = peek();
    if (rest.type !== 'eof') {
      const verb = wordOf(rest);
      if (ended && WRITES.has(verb)) {
        throw new SqlError(`Nice try. ${verb} would change the record, and this connection is read-only.`, {
          pos: rest.pos,
          kind: 'readonly',
          hint: 'The first statement was fine. Run it on its own.',
        });
      }
      if (ended) fail(rest, 'One statement at a time. Everything after the semicolon is a second one.');
      unread(rest);
      const clause = ['FROM', 'JOIN', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'ON'].includes(verb);
      fail(
        rest,
        clause
          ? `${verb === 'GROUP' ? 'GROUP BY' : verb === 'ORDER' ? 'ORDER BY' : verb} is out of place here.`
          : `I did not expect ${read(rest)} here.`,
        clause ? CLAUSE_ORDER : 'A comma between columns, or AND / OR between conditions, may be missing.',
      );
    }
    return tree;
  }

  function tableRef(clause) {
    const token = peek();
    if (token.type !== 'id') {
      fail(token, `${clause} needs a table name. I read ${read(token)}.`, `The tables are ${listed(tableNames)}.`);
    }
    next();
    let alias = null;
    if (acceptKw('AS')) {
      const name = peek();
      if (name.type !== 'id') fail(name, `AS needs a short name for the table. I read ${read(name)}.`);
      next();
      alias = name.value;
    } else if (namesTable(peek())) {
      alias = next().value;
    }
    return { table: token.value, alias, pos: token.pos };
  }

  function count(clause) {
    const token = peek();
    if (token.type !== 'num' || !Number.isInteger(token.value)) {
      fail(token, `${clause} needs a whole number. I read ${read(token)}.`, `For example: ${clause} 5`);
    }
    next();
    return token.value;
  }

  function select() {
    const start = next();
    const distinct = acceptKw('DISTINCT');
    if (isKw(peek(), 'FROM') || peek().type === 'eof' || isOp(peek(), ';')) {
      fail(peek(), 'SELECT needs to know what to return.', 'Name columns, or use * for all of them: SELECT * FROM roles;');
    }
    const items = [];
    do {
      items.push(item());
    } while (acceptOp(','));

    let from = null;
    const joins = [];
    if (acceptKw('FROM')) {
      from = tableRef('FROM');
      for (;;) {
        const token = peek();
        let kind = null;
        if (isKw(token, 'JOIN')) {
          next();
          kind = 'inner';
        } else if (isKw(token, 'INNER')) {
          next();
          if (!acceptKw('JOIN')) fail(peek(), `INNER is followed by JOIN. I read ${read(peek())}.`);
          kind = 'inner';
        } else if (isKw(token, 'LEFT')) {
          next();
          acceptKw('OUTER');
          if (!acceptKw('JOIN')) fail(peek(), `LEFT is followed by JOIN. I read ${read(peek())}.`);
          kind = 'left';
        } else if (isOp(token, ',')) {
          fail(token, 'Tables are joined with JOIN … ON here, not a comma.', 'For example: FROM impact JOIN roles ON impact.role = roles.id');
        } else {
          unread(token);
          break;
        }
        const ref = tableRef('JOIN');
        if (!acceptKw('ON')) {
          unread(peek());
          fail(
            peek(),
            `A JOIN needs an ON to say how the rows match. I read ${read(peek())}.`,
            'For example: JOIN roles ON impact.role = roles.id',
          );
        }
        joins.push({ kind, ...ref, on: expression() });
      }
    }

    const where = acceptKw('WHERE') ? expression() : null;
    const groupBy = [];
    if (acceptKw('GROUP')) {
      if (!acceptKw('BY')) fail(peek(), `GROUP is followed by BY. I read ${read(peek())}.`);
      do {
        groupBy.push(expression());
      } while (acceptOp(','));
    }
    const having = acceptKw('HAVING') ? expression() : null;
    const orderBy = [];
    if (acceptKw('ORDER')) {
      if (!acceptKw('BY')) fail(peek(), `ORDER is followed by BY. I read ${read(peek())}.`);
      do {
        const expr = expression();
        let desc = false;
        if (acceptKw('DESC')) desc = true;
        else acceptKw('ASC');
        orderBy.push({ expr, desc });
      } while (acceptOp(','));
    }
    let limit = null;
    let offset = null;
    if (acceptKw('LIMIT')) {
      limit = count('LIMIT');
      if (acceptKw('OFFSET')) {
        offset = count('OFFSET');
      } else if (acceptOp(',')) {
        offset = limit;
        limit = count('LIMIT');
      }
    }
    return { type: 'select', distinct, items, from, joins, where, groupBy, having, orderBy, limit, offset, pos: start.pos };
  }

  function item() {
    const token = peek();
    if (isOp(token, '*')) {
      next();
      return { star: true, table: null, pos: token.pos };
    }
    if (token.type === 'id' && isOp(peek(1), '.') && isOp(peek(2), '*')) {
      next();
      next();
      next();
      return { star: true, table: token.value, pos: token.pos };
    }
    const expr = expression();
    const end = tokens[at - 1].end;
    let alias = null;
    if (acceptKw('AS')) {
      const name = peek();
      if (name.type !== 'id' && name.type !== 'str') {
        fail(name, `AS needs a name for the column. I read ${read(name)}.`, 'For example: COUNT(*) AS results');
      }
      next();
      alias = String(name.value);
    } else if (namesColumn(peek())) {
      alias = next().value;
    }
    return { star: false, expr, alias, pos: token.pos, end };
  }

  function expression() {
    let left = conjunction();
    while (isKw(peek(), 'OR')) {
      const op = next();
      left = { type: 'logic', op: 'OR', left, right: conjunction(), pos: op.pos };
    }
    return left;
  }

  function conjunction() {
    let left = negation();
    while (isKw(peek(), 'AND')) {
      const op = next();
      left = { type: 'logic', op: 'AND', left, right: negation(), pos: op.pos };
    }
    return left;
  }

  function negation() {
    if (isKw(peek(), 'NOT')) {
      const op = next();
      return { type: 'not', arg: negation(), pos: op.pos };
    }
    return comparison();
  }

  function comparison() {
    const left = sum();
    const token = peek();
    if (token.type === 'op' && ['=', '!=', '<>', '<', '<=', '>', '>='].includes(token.value)) {
      next();
      const right = sum();
      if ((left.type === 'lit' && left.value === null) || (right.type === 'lit' && right.value === null)) {
        fail(token, 'Nothing equals NULL, not even NULL, so this would match no rows.', 'Use IS NULL or IS NOT NULL.');
      }
      return { type: 'compare', op: token.value === '<>' ? '!=' : token.value, left, right, pos: token.pos };
    }
    let negated = false;
    let mark = token;
    if (isKw(token, 'NOT') && ['LIKE', 'IN', 'BETWEEN'].some((word) => isKw(peek(1), word))) {
      next();
      negated = true;
      mark = peek();
    }
    if (isKw(mark, 'LIKE')) {
      next();
      return { type: 'like', negated, left, right: sum(), pos: mark.pos };
    }
    if (isKw(mark, 'IN')) {
      next();
      expectOp('(', `IN needs a list in parentheses. I read ${read(peek())}.`, "For example: area IN ('Platform', 'Reliability')");
      const list = [];
      if (isOp(peek(), ')')) fail(peek(), 'The list after IN is empty.', "Put values in it: IN ('Platform', 'Reliability')");
      do {
        list.push(expression());
      } while (acceptOp(','));
      expectOp(')', `The list after IN is still open. I read ${read(peek())}.`, 'Close it with ).');
      return { type: 'in', negated, left, list, pos: mark.pos };
    }
    if (isKw(mark, 'BETWEEN')) {
      next();
      const low = sum();
      if (!acceptKw('AND')) fail(peek(), `BETWEEN needs two ends. I read ${read(peek())}.`, 'For example: years BETWEEN 3 AND 6');
      return { type: 'between', negated, left, low, high: sum(), pos: mark.pos };
    }
    if (isKw(token, 'IS')) {
      next();
      const not = acceptKw('NOT');
      if (!acceptKw('NULL')) {
        fail(peek(), `IS checks for NULL: IS NULL or IS NOT NULL. I read ${read(peek())}.`, "To compare values use =, for example org = 'Zubie'.");
      }
      return { type: 'isnull', negated: not, arg: left, pos: token.pos };
    }
    return left;
  }

  function sum() {
    let left = product();
    while (isOp(peek(), '+') || isOp(peek(), '-') || isOp(peek(), '||')) {
      const op = next();
      left = { type: 'math', op: op.value, left, right: product(), pos: op.pos };
    }
    return left;
  }

  function product() {
    let left = unary();
    while (isOp(peek(), '*') || isOp(peek(), '/') || isOp(peek(), '%')) {
      const op = next();
      left = { type: 'math', op: op.value, left, right: unary(), pos: op.pos };
    }
    return left;
  }

  function unary() {
    if (isOp(peek(), '-')) {
      const op = next();
      return { type: 'negate', arg: unary(), pos: op.pos };
    }
    if (isOp(peek(), '+')) {
      next();
      return unary();
    }
    return primary();
  }

  function primary() {
    const token = peek();
    if (token.type === 'num' || token.type === 'str') {
      next();
      return { type: 'lit', value: token.value, pos: token.pos };
    }
    if (isKw(token, 'NULL')) {
      next();
      return { type: 'lit', value: null, pos: token.pos };
    }
    if (isKw(token, 'TRUE') || isKw(token, 'FALSE')) {
      next();
      return { type: 'lit', value: token.value === 'TRUE', pos: token.pos };
    }
    if (isOp(token, '(')) {
      next();
      if (isKw(peek(), 'SELECT')) fail(peek(), 'A query inside a query is more than this console does.', 'JOIN usually gets the same answer here.');
      const inner = expression();
      expectOp(')', `A parenthesis is still open. I read ${read(peek())}.`, 'Close it with ).');
      return inner;
    }
    if (token.type === 'id') {
      next();
      if (isOp(peek(), '(') && !token.quoted) return call(token);
      if (isOp(peek(), '.')) {
        next();
        const column = peek();
        if (isOp(column, '*')) fail(column, `${token.value}.* only works in the SELECT list.`);
        if (column.type !== 'id') fail(column, `After ${token.value}. I expected a column name, and read ${read(column)}.`);
        next();
        return { type: 'col', table: token.value, name: column.value, pos: token.pos };
      }
      return { type: 'col', table: null, name: token.value, quoted: Boolean(token.quoted), pos: token.pos };
    }
    if (token.type === 'eof') fail(token, 'The query stops where I expected a value or a column name.');
    if (isOp(token, '*')) fail(token, '* means every column, and only works right after SELECT or inside COUNT(*).');
    if (isKw(token, 'SELECT')) {
      fail(token, 'A query inside a query is more than this console does.', 'JOIN usually gets the same answer here.');
    }
    if (token.type === 'kw') {
      fail(
        token,
        `I expected a column or a value before ${token.value}.`,
        'A comma too many, or a missing value, is the usual cause.',
      );
    }
    return fail(token, `I expected a value or a column name here, and read ${read(token)}.`);
  }

  function call(name) {
    const fn = name.value.toUpperCase();
    next();
    if (AGGREGATES.has(fn)) {
      if (isOp(peek(), '*')) {
        const star = next();
        if (fn !== 'COUNT') fail(star, `${fn}(*) has nothing to work on. Name a column, as in ${fn}(years).`);
        expectOp(')', `COUNT(* is still open. I read ${read(peek())}.`, 'Close it with ).');
        return { type: 'agg', fn, star: true, distinct: false, pos: name.pos };
      }
      const distinct = acceptKw('DISTINCT');
      if (isOp(peek(), ')')) {
        fail(peek(), `${fn}() needs something inside.`, fn === 'COUNT' ? 'For example: COUNT(*)' : `For example: ${fn}(years)`);
      }
      const arg = expression();
      expectOp(')', `${fn}( is still open. I read ${read(peek())}.`, 'Close it with ).');
      return { type: 'agg', fn, star: false, distinct, arg, pos: name.pos };
    }
    if (!(fn in FUNCTIONS)) {
      const options = [...AGGREGATES, ...Object.keys(FUNCTIONS)];
      const close = nearest(fn, options);
      fail(name, `There is no function called ${name.value} here.`, close ? `Did you mean ${close}?` : `The functions are ${listed(options)}.`);
    }
    const args = [];
    if (!isOp(peek(), ')')) {
      do {
        args.push(expression());
      } while (acceptOp(','));
    }
    expectOp(')', `${fn}( is still open. I read ${read(peek())}.`, 'Close it with ).');
    const [fewest, most] = FUNCTIONS[fn];
    if (args.length < fewest || args.length > most) {
      const wants = fewest === most ? `${fewest}` : `${fewest} to ${most}`;
      fail(name, `${fn} takes ${wants} argument${most === 1 ? '' : 's'}, and got ${args.length}.`);
    }
    return { type: 'call', fn, args, pos: name.pos };
  }

  return statement();
}

// ---- values ---------------------------------------------------------------

function asNumber(value, node, what) {
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) return Number(value);
  const shown = String(value).length > 24 ? `${String(value).slice(0, 24)}…` : String(value);
  throw new SqlError(`${what} needs numbers, and found the text '${shown}'.`, { pos: node.pos });
}

const numeric = (value) =>
  typeof value === 'number' ||
  typeof value === 'boolean' ||
  (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value)));

// Orders two values that are not NULL. Numbers by size; text without regard to
// case; a number against numeric text compares as numbers.
function compare(a, b) {
  if (numeric(a) && numeric(b) && (typeof a !== 'string' || typeof b !== 'string')) {
    return Number(a) - Number(b);
  }
  const left = String(a).toLowerCase();
  const right = String(b).toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

// LIKE: % is any run of characters, _ is exactly one. Case is ignored.
function like(text, pattern) {
  const subject = text.toLowerCase();
  const mask = pattern.toLowerCase();
  let s = 0;
  let m = 0;
  let star = -1;
  let resume = 0;
  while (s < subject.length) {
    if (m < mask.length && mask[m] === '%') {
      star = m;
      resume = s;
      m += 1;
    } else if (m < mask.length && (mask[m] === '_' || mask[m] === subject[s])) {
      s += 1;
      m += 1;
    } else if (star >= 0) {
      m = star + 1;
      resume += 1;
      s = resume;
    } else {
      return false;
    }
  }
  while (m < mask.length && mask[m] === '%') m += 1;
  return m === mask.length;
}

// SQL's three-valued truth: true, false, or null for "unknown".
function truth(value) {
  if (value === null) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  return String(value).length > 0;
}

const SCALARS = {
  LOWER: ([value]) => (value === null ? null : String(value).toLowerCase()),
  UPPER: ([value]) => (value === null ? null : String(value).toUpperCase()),
  LENGTH: ([value]) => (value === null ? null : String(value).length),
  COALESCE: (values) => values.find((value) => value !== null) ?? null,
  ROUND: ([value, places], node) => {
    if (value === null) return null;
    const scale = 10 ** Math.max(0, Math.min(8, places === undefined || places === null ? 0 : asNumber(places, node, 'ROUND')));
    return Math.round(asNumber(value, node, 'ROUND') * scale) / scale;
  },
  SUBSTR: ([value, start, length], node) => {
    if (value === null || start === null) return null;
    const text = String(value);
    const from = Math.max(1, asNumber(start, node, 'SUBSTR'));
    if (length === undefined || length === null) return text.slice(from - 1);
    return text.slice(from - 1, from - 1 + Math.max(0, asNumber(length, node, 'SUBSTR')));
  },
};

function evaluate(node, unit) {
  switch (node.type) {
    case 'lit':
      return node.value;
    case 'col': {
      const row = unit.row[node.source];
      const value = row ? row[node.key] : null;
      return value === undefined ? null : value;
    }
    case 'negate': {
      const value = evaluate(node.arg, unit);
      return value === null ? null : -asNumber(value, node, 'A minus sign');
    }
    case 'math': {
      const left = evaluate(node.left, unit);
      const right = evaluate(node.right, unit);
      if (left === null || right === null) return null;
      if (node.op === '||') return String(left) + String(right);
      const a = asNumber(left, node, `The ${node.op} here`);
      const b = asNumber(right, node, `The ${node.op} here`);
      if (node.op === '+') return a + b;
      if (node.op === '-') return a - b;
      if (node.op === '*') return a * b;
      if (b === 0) return null;
      return node.op === '/' ? a / b : a % b;
    }
    case 'compare': {
      const left = evaluate(node.left, unit);
      const right = evaluate(node.right, unit);
      if (left === null || right === null) return null;
      const order = compare(left, right);
      if (node.op === '=') return order === 0;
      if (node.op === '!=') return order !== 0;
      if (node.op === '<') return order < 0;
      if (node.op === '<=') return order <= 0;
      if (node.op === '>') return order > 0;
      return order >= 0;
    }
    case 'logic': {
      const left = truth(evaluate(node.left, unit));
      if (node.op === 'AND') {
        if (left === false) return false;
        const right = truth(evaluate(node.right, unit));
        if (right === false) return false;
        return left === null || right === null ? null : true;
      }
      if (left === true) return true;
      const right = truth(evaluate(node.right, unit));
      if (right === true) return true;
      return left === null || right === null ? null : false;
    }
    case 'not': {
      const value = truth(evaluate(node.arg, unit));
      return value === null ? null : !value;
    }
    case 'like': {
      const left = evaluate(node.left, unit);
      const right = evaluate(node.right, unit);
      if (left === null || right === null) return null;
      const hit = like(String(left), String(right));
      return node.negated ? !hit : hit;
    }
    case 'in': {
      const left = evaluate(node.left, unit);
      if (left === null) return null;
      let unknown = false;
      for (const entry of node.list) {
        const value = evaluate(entry, unit);
        if (value === null) unknown = true;
        else if (compare(left, value) === 0) return !node.negated;
      }
      return unknown ? null : node.negated;
    }
    case 'between': {
      const value = evaluate(node.left, unit);
      const low = evaluate(node.low, unit);
      const high = evaluate(node.high, unit);
      // value >= low AND value <= high, each half unknown when it meets a
      // NULL. One half that is plainly false settles it, so a row past the
      // known end is outside even when the other end is NULL.
      const above = value === null || low === null ? null : compare(value, low) >= 0;
      const below = value === null || high === null ? null : compare(value, high) <= 0;
      if (above === false || below === false) return node.negated;
      if (above === null || below === null) return null;
      return !node.negated;
    }
    case 'isnull': {
      const value = evaluate(node.arg, unit);
      return node.negated ? value !== null : value === null;
    }
    case 'call':
      return SCALARS[node.fn](
        node.args.map((arg) => evaluate(arg, unit)),
        node,
      );
    case 'agg':
      return aggregate(node, unit);
    default:
      throw new SqlError('The console met a part of the query it cannot evaluate.', { pos: node.pos ?? null });
  }
}

function aggregate(node, unit) {
  const group = unit.group ?? [];
  if (node.star) return group.length;
  let values = group.map((row) => evaluate(node.arg, { row, group: null })).filter((value) => value !== null);
  if (node.distinct) {
    const seen = new Set();
    values = values.filter((value) => {
      const key = `${typeof value}:${String(value).toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (node.fn === 'COUNT') return values.length;
  if (values.length === 0) return null;
  if (node.fn === 'MIN') return values.reduce((best, value) => (compare(value, best) < 0 ? value : best));
  if (node.fn === 'MAX') return values.reduce((best, value) => (compare(value, best) > 0 ? value : best));
  const total = values.reduce((sum, value) => sum + asNumber(value, node, node.fn), 0);
  return node.fn === 'SUM' ? total : total / values.length;
}

function hasAggregate(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.type === 'agg') return true;
  return ['arg', 'left', 'right', 'low', 'high'].some((key) => hasAggregate(node[key])) ||
    (node.args ?? []).some(hasAggregate) ||
    (node.list ?? []).some(hasAggregate);
}

// Whether two expressions, once tied to their tables, say the same thing,
// however each was typed: r.org and org are one column, and LOWER(kind) in
// the SELECT list is the LOWER(kind) of the GROUP BY.
const TYPED = new Set(['pos', 'table', 'name', 'quoted']);
function sameExpression(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((entry, index) => sameExpression(entry, b[index]));
  }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!TYPED.has(key) && !sameExpression(a[key], b[key])) return false;
  }
  return true;
}

// The table columns a bound expression draws on, each once.
function columnsOf(node, found = new Map()) {
  if (!node || typeof node !== 'object') return found;
  if (node.type === 'col') {
    found.set(`${node.source}.${node.key}`, node.key);
    return found;
  }
  for (const part of [node.arg, node.left, node.right, node.low, node.high, ...(node.args ?? []), ...(node.list ?? [])]) {
    columnsOf(part, found);
  }
  return found;
}

const many = (count) => count.toLocaleString('en-US');

// ---- running a SELECT -----------------------------------------------------

function runSelect(tree, db, source) {
  const tableNames = Object.keys(db.tables);
  const synonyms = db.synonyms ?? {};
  const sources = [];

  const addSource = (ref) => {
    const name = tableNames.find((entry) => entry.toLowerCase() === ref.table.toLowerCase());
    if (!name) {
      const close = nearest(ref.table, tableNames);
      throw new SqlError(`There is no table called "${ref.table}".`, {
        pos: ref.pos,
        hint: close ? `Did you mean ${close}?` : `The tables are ${listed(tableNames)}.`,
      });
    }
    const alias = ref.alias ?? name;
    if (sources.some((entry) => entry.alias.toLowerCase() === alias.toLowerCase())) {
      throw new SqlError(`Two tables answer to "${alias}" in this query.`, {
        pos: ref.pos,
        hint: 'Give each table its own short name, as in: FROM impact i JOIN roles r ON i.role = r.id',
      });
    }
    const table = db.tables[name];
    sources.push({ alias, name, table, columns: table.columns.map((column) => column.name) });
  };

  const unknownColumn = (node) => {
    if (sources.length === 0) {
      return new SqlError(`"${node.name}" needs a table to come from.`, {
        pos: node.pos,
        hint: `Add FROM and a table: ${listed(tableNames)}.`,
      });
    }
    const here = sources.flatMap((entry) => entry.columns);
    const wanted = node.name.toLowerCase();
    let hint = null;
    const close = nearest(node.name, here);
    const elsewhere = tableNames.find(
      (name) =>
        !sources.some((entry) => entry.name === name) &&
        db.tables[name].columns.some((column) => column.name.toLowerCase() === wanted),
    );
    if (synonyms[wanted] && here.includes(synonyms[wanted])) {
      hint = `That is the "${synonyms[wanted]}" column here.`;
    } else if (close) {
      hint = `Did you mean ${close}?`;
    } else if (elsewhere) {
      hint = `"${node.name}" is a column of ${elsewhere}. Query that table, or JOIN it in.`;
    } else {
      hint = sources.map((entry) => `${entry.name} has ${listed(entry.columns)}.`).join(' ');
    }
    const where = sources.length === 1 ? `the ${sources[0].name} table` : listed(sources.map((entry) => entry.name));
    return new SqlError(`There is no column "${node.name}" in ${where}.`, { pos: node.pos, hint });
  };

  // Finds the table a column belongs to. Returns null when a bare name matches
  // nothing, so the caller can try an alias or a double-quoted string.
  const resolve = (node) => {
    const wanted = node.name.toLowerCase();
    if (node.table) {
      const owner = node.table.toLowerCase();
      const index = sources.findIndex((entry) => entry.alias.toLowerCase() === owner || entry.name.toLowerCase() === owner);
      if (index < 0) {
        throw new SqlError(`There is no table or short name "${node.table}" in this query.`, {
          pos: node.pos,
          hint: sources.length
            ? `This query reads from ${listed(sources.map((entry) => (entry.alias === entry.name ? entry.name : `${entry.name} (as ${entry.alias})`)))}.`
            : 'Add a FROM clause.',
        });
      }
      const key = sources[index].columns.find((column) => column.toLowerCase() === wanted);
      if (!key) {
        const close = nearest(node.name, sources[index].columns);
        throw new SqlError(`The ${sources[index].name} table has no column "${node.name}".`, {
          pos: node.pos,
          hint:
            synonyms[wanted] && sources[index].columns.includes(synonyms[wanted])
              ? `That is the "${synonyms[wanted]}" column here.`
              : close
                ? `Did you mean ${close}?`
                : `It has ${listed(sources[index].columns)}.`,
        });
      }
      return { source: index, key };
    }
    const hits = [];
    sources.forEach((entry, index) => {
      const key = entry.columns.find((column) => column.toLowerCase() === wanted);
      if (key) hits.push({ source: index, key });
    });
    if (hits.length > 1) {
      const owners = hits.map((hit) => sources[hit.source].alias);
      throw new SqlError(`"${node.name}" is a column of both ${owners.join(' and ')}.`, {
        pos: node.pos,
        hint: `Say which one: ${owners[0]}.${hits[0].key}`,
      });
    }
    return hits[0] ?? null;
  };

  // Ties every column in an expression to its table, and checks that totals
  // (COUNT and friends) only appear where they make sense.
  const bind = (node, scope) => {
    switch (node.type) {
      case 'lit':
        return node;
      case 'col': {
        const hit = resolve(node);
        if (hit) return { ...node, source: hit.source, key: hit.key };
        if (!node.table && scope.aliases && scope.aliases.has(node.name.toLowerCase())) {
          return scope.aliases.get(node.name.toLowerCase());
        }
        if (node.quoted) return { type: 'lit', value: node.name, pos: node.pos };
        throw unknownColumn(node);
      }
      case 'agg': {
        if (scope.inside) {
          throw new SqlError(`${node.fn}() cannot sit inside ${scope.inside}().`, { pos: node.pos });
        }
        if (!scope.totals) {
          throw new SqlError(`${node.fn}() totals many rows, so it cannot be used in ${scope.clause}.`, {
            pos: node.pos,
            hint: scope.clause === 'WHERE' ? 'To filter on a total, use HAVING after GROUP BY.' : null,
          });
        }
        if (node.star) return node;
        return { ...node, arg: bind(node.arg, { ...scope, inside: node.fn, aliases: null }) };
      }
      case 'call':
        return { ...node, args: node.args.map((arg) => bind(arg, scope)) };
      case 'in':
        return { ...node, left: bind(node.left, scope), list: node.list.map((entry) => bind(entry, scope)) };
      case 'between':
        return { ...node, left: bind(node.left, scope), low: bind(node.low, scope), high: bind(node.high, scope) };
      case 'negate':
      case 'not':
      case 'isnull':
        return { ...node, arg: bind(node.arg, scope) };
      default:
        return { ...node, left: bind(node.left, scope), right: bind(node.right, scope) };
    }
  };

  // FROM and JOIN: build every combination of rows that the ON clauses allow.
  let rows = [[]];
  if (tree.from) {
    addSource(tree.from);
    rows = sources[0].table.rows.map((row) => [row]);
    const tooMuch = (join, message) =>
      new SqlError(message, {
        pos: join.pos,
        hint: 'Tie the tables together in ON, so that each row meets only its own matches: JOIN roles r ON i.role = r.id',
      });
    // Pairs of rows weighed so far, over all of this query's joins.
    let weighed = 0;
    for (const join of tree.joins) {
      addSource(join);
      const on = bind(join.on, { clause: 'ON', totals: false });
      const joined = sources[sources.length - 1].table.rows;
      // A join weighs every row it holds against every row of the new table,
      // so what it will cost is known before it starts: it is refused here,
      // and not after the page has gone quiet working through it.
      weighed += rows.length * joined.length;
      if (weighed > MOST_PAIRS) {
        throw tooMuch(
          join,
          `With ${sources[sources.length - 1].name} joined here, this query would weigh ${many(weighed)} pairs of rows, and the console stops at ${many(MOST_PAIRS)}.`,
        );
      }
      const combined = [];
      for (const left of rows) {
        let matched = false;
        for (const right of joined) {
          const candidate = [...left, right];
          if (truth(evaluate(on, { row: candidate, group: null })) === true) {
            combined.push(candidate);
            matched = true;
          }
        }
        if (!matched && join.kind === 'left') combined.push([...left, null]);
        if (combined.length > MOST_ROWS) {
          throw tooMuch(join, `This join has passed ${many(MOST_ROWS)} rows and is still growing, so the console has stopped it.`);
        }
      }
      rows = combined;
    }
  }

  if (tree.where) {
    const where = bind(tree.where, { clause: 'WHERE', totals: false });
    rows = rows.filter((row) => truth(evaluate(where, { row, group: null })) === true);
  }

  // The SELECT list, with * spread out into its columns.
  const outputs = [];
  for (const item of tree.items) {
    if (item.star) {
      if (sources.length === 0) {
        throw new SqlError('* means every column, but there is no table to take them from.', {
          pos: item.pos,
          hint: `Add FROM and a table: ${listed(tableNames)}.`,
        });
      }
      let chosen = sources.map((_, index) => index);
      if (item.table) {
        const owner = item.table.toLowerCase();
        const index = sources.findIndex((entry) => entry.alias.toLowerCase() === owner || entry.name.toLowerCase() === owner);
        if (index < 0) {
          throw new SqlError(`There is no table or short name "${item.table}" in this query.`, { pos: item.pos });
        }
        chosen = [index];
      }
      for (const index of chosen) {
        for (const key of sources[index].columns) {
          const shared = chosen.filter((other) => sources[other].columns.includes(key)).length > 1;
          outputs.push({
            label: shared ? `${sources[index].alias}.${key}` : key,
            expr: { type: 'col', table: null, name: key, source: index, key, pos: item.pos },
          });
        }
      }
    } else {
      const expr = bind(item.expr, { clause: 'SELECT', totals: true });
      const typed = source.slice(item.pos, item.end).replace(/\s+/g, ' ').trim();
      outputs.push({ label: item.alias ?? (expr.type === 'col' ? expr.key : typed), expr, alias: item.alias });
    }
  }

  const aliases = new Map();
  for (const output of outputs) {
    if (output.alias) aliases.set(output.alias.toLowerCase(), output.expr);
  }

  const groupBy = tree.groupBy.map((expr) => {
    if (expr.type === 'lit' && Number.isInteger(expr.value)) {
      const target = outputs[expr.value - 1];
      if (!target) {
        throw new SqlError(`GROUP BY ${expr.value} points at column ${expr.value}, and this query returns ${outputs.length}.`, { pos: expr.pos });
      }
      if (hasAggregate(target.expr)) {
        throw new SqlError(`GROUP BY ${expr.value} points at a total, and rows cannot be grouped by a total of the groups.`, {
          pos: expr.pos,
          hint: 'Group by a column, then filter the totals with HAVING.',
        });
      }
      return target.expr;
    }
    const bound = bind(expr, { clause: 'GROUP BY', totals: false, aliases });
    if (hasAggregate(bound)) {
      throw new SqlError('GROUP BY sorts rows into groups, so it cannot use a total of those groups.', {
        pos: expr.pos,
        hint: 'Group by a column, then filter the totals with HAVING.',
      });
    }
    return bound;
  });
  const having = tree.having ? bind(tree.having, { clause: 'HAVING', totals: true, aliases }) : null;

  const grouped =
    groupBy.length > 0 ||
    having !== null ||
    outputs.some((output) => hasAggregate(output.expr)) ||
    tree.orderBy.some((entry) => hasAggregate(entry.expr));

  const orderBy = tree.orderBy.map((entry) => {
    const { expr } = entry;
    if (expr.type === 'lit' && Number.isInteger(expr.value)) {
      if (!outputs[expr.value - 1]) {
        throw new SqlError(`ORDER BY ${expr.value} points at column ${expr.value}, and this query returns ${outputs.length}.`, { pos: expr.pos });
      }
      return { column: expr.value - 1, desc: entry.desc };
    }
    if (expr.type === 'col' && !expr.table) {
      const wanted = expr.name.toLowerCase();
      const column = outputs.findIndex((output) => output.label.toLowerCase() === wanted);
      if (column >= 0) return { column, desc: entry.desc };
    }
    return { expr: bind(expr, { clause: 'ORDER BY', totals: grouped, aliases }), desc: entry.desc };
  });

  // In a grouped query a column outside a total has to be something the rows
  // were grouped by. Otherwise a group holds many values of it, and whichever
  // one was shown would read as a fact about the whole group: the first org
  // in the table beside the count of every row.
  if (grouped) {
    // Grouping by a table's key settles every other column of that table.
    const keyed = new Set();
    for (const expr of groupBy) {
      if (expr.type !== 'col') continue;
      const declared = sources[expr.source].table.columns.find((column) => column.name === expr.key);
      if (declared && declared.key) keyed.add(expr.source);
    }
    const loose = (node) => {
      if (!node || typeof node !== 'object' || node.type === 'agg' || node.type === 'lit') return null;
      if (groupBy.some((expr) => sameExpression(expr, node))) return null;
      if (node.type === 'col') return keyed.has(node.source) ? null : node;
      for (const part of [node.arg, node.left, node.right, node.low, node.high, ...(node.args ?? []), ...(node.list ?? [])]) {
        const found = loose(part);
        if (found) return found;
      }
      return null;
    };
    const totalled =
      outputs.some((output) => hasAggregate(output.expr)) ||
      hasAggregate(having) ||
      orderBy.some((entry) => hasAggregate(entry.expr));
    const refuse = (node, clause) => {
      const name = `${node.table ? `${node.table}.` : ''}${node.name}`;
      if (groupBy.length > 0) {
        return new SqlError(`"${name}" is not in the GROUP BY, so each group has many values of it and no single one to show.`, {
          pos: node.pos,
          hint:
            `Add it to the GROUP BY, or wrap it in a total such as MIN(${name}) or MAX(${name}).` +
            (clause === 'HAVING' ? ' To drop rows before they are grouped, use WHERE.' : ''),
        });
      }
      if (!totalled) {
        // Nothing here totals anything: HAVING was written where WHERE was meant.
        return new SqlError('HAVING filters groups, and this query has no GROUP BY to make any.', {
          pos: (loose(having) ?? having).pos,
          hint: 'To keep some rows and drop the rest, use WHERE in its place.',
        });
      }
      return new SqlError(`"${name}" stands beside a total of every row, so there is no single value of it to show.`, {
        pos: node.pos,
        hint: `For one total for each value of ${name}, add GROUP BY ${name} after the FROM and any WHERE. For one total over everything, take ${name} out.`,
      });
    };
    for (const output of outputs) {
      const found = loose(output.expr);
      if (found) throw refuse(found, 'SELECT');
    }
    const inHaving = loose(having);
    if (inHaving) throw refuse(inHaving, 'HAVING');
    for (const entry of orderBy) {
      const found = loose(entry.expr);
      if (found) throw refuse(found, 'ORDER BY');
    }
  }

  let units;
  if (grouped) {
    const groups = new Map();
    if (groupBy.length === 0) {
      groups.set('', rows);
    } else {
      for (const row of rows) {
        const key = JSON.stringify(
          groupBy.map((expr) => {
            const value = evaluate(expr, { row, group: null });
            return typeof value === 'string' ? value.toLowerCase() : value;
          }),
        );
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
      }
    }
    const blank = sources.map(() => null);
    units = [...groups.values()].map((group) => ({ row: group[0] ?? blank, group }));
    if (having) units = units.filter((unit) => truth(evaluate(having, unit)) === true);
  } else {
    units = rows.map((row) => ({ row, group: null }));
  }

  let records = units.map((unit) => {
    const values = outputs.map((output) => evaluate(output.expr, unit));
    const keys = orderBy.map((entry) => (entry.expr ? evaluate(entry.expr, unit) : values[entry.column]));
    const origin = [];
    for (const row of unit.group ?? [unit.row]) {
      row.forEach((member, index) => {
        if (member) origin.push({ table: sources[index].name, row: member });
      });
    }
    return { values, keys, origin };
  });

  if (tree.distinct) {
    const seen = new Set();
    records = records.filter((record) => {
      // Text compares without regard to case everywhere else, so two rows
      // that differ only in their capitals are one row here too.
      const key = JSON.stringify(record.values.map((value) => (typeof value === 'string' ? value.toLowerCase() : value)));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  if (orderBy.length > 0) {
    records = records
      .map((record, index) => ({ record, index }))
      .sort((a, b) => {
        for (let at = 0; at < orderBy.length; at += 1) {
          const left = a.record.keys[at];
          const right = b.record.keys[at];
          let order = 0;
          if (left === null && right !== null) order = -1;
          else if (left !== null && right === null) order = 1;
          else if (left !== null && right !== null) order = compare(left, right);
          if (order !== 0) return orderBy[at].desc ? -order : order;
        }
        return a.index - b.index;
      })
      .map((entry) => entry.record);
  }

  const offset = tree.offset ?? 0;
  if (offset > 0 || tree.limit !== null) {
    records = records.slice(offset, tree.limit === null ? undefined : offset + tree.limit);
  }

  const columns = outputs.map((output, index) => {
    const present = records.map((record) => record.values[index]).filter((value) => value !== null);
    let type = 'text';
    if (present.length > 0 && present.every((value) => typeof value === 'number')) type = 'number';
    else if (present.length === 0 && output.expr.type === 'col') {
      const declared = sources[output.expr.source].table.columns.find((column) => column.name === output.expr.key);
      if (declared && declared.type === 'int') type = 'number';
    }
    // `column` is the one table column an output was read or worked out from,
    // whatever the query called it: the grid reads it to know a year when it
    // sees one. An output that draws on several columns, or none, has none.
    const drawn = columnsOf(output.expr);
    return drawn.size === 1 ? { name: output.label, type, column: [...drawn.values()][0] } : { name: output.label, type };
  });

  return {
    kind: 'rows',
    columns,
    rows: records.map((record) => record.values),
    origins: records.map((record) => record.origin),
    tables: sources.map((entry) => entry.name),
  };
}

const HELP = [
  ['SELECT', 'SELECT org, title FROM roles;'],
  ['*', 'SELECT * FROM skills;'],
  ['AS', 'SELECT org AS employer FROM roles;'],
  ['DISTINCT', 'SELECT DISTINCT area FROM impact;'],
  ['WHERE', "SELECT what FROM impact WHERE area = 'Reliability';"],
  ['LIKE', "SELECT what, result FROM impact WHERE result LIKE '%Terraform%';"],
  ['IN', "SELECT skill FROM skills WHERE category IN ('Reliability', 'Leadership');"],
  ['IS NULL', 'SELECT org FROM roles WHERE end IS NULL;'],
  ['JOIN', 'SELECT r.org, i.what FROM impact i JOIN roles r ON i.role = r.id;'],
  ['GROUP BY', 'SELECT area, COUNT(*) AS results FROM impact GROUP BY area;'],
  ['HAVING', 'SELECT category, AVG(years) FROM skills GROUP BY category HAVING AVG(years) >= 4;'],
  ['ORDER BY', 'SELECT skill, years FROM skills ORDER BY years DESC, skill;'],
  ['LIMIT', 'SELECT skill, years FROM skills ORDER BY years DESC LIMIT 3;'],
  ['Arithmetic', 'SELECT what, after - before AS change FROM impact WHERE before IS NOT NULL;'],
  ['Functions', 'SELECT UPPER(org), LENGTH(summary) FROM roles;'],
  ['SHOW TABLES', 'SHOW TABLES;'],
  ['DESCRIBE', 'DESCRIBE impact;'],
];

export function run(source, db) {
  const tableNames = Object.keys(db.tables);
  const tree = parse(String(source ?? ''), tableNames);

  if (tree.type === 'show') {
    return {
      kind: 'rows',
      columns: [
        { name: 'table', type: 'text' },
        { name: 'rows', type: 'number' },
        { name: 'columns', type: 'number' },
        { name: 'about', type: 'text' },
      ],
      rows: tableNames.map((name) => [
        name,
        db.tables[name].rows.length,
        db.tables[name].columns.length,
        db.tables[name].about ?? null,
      ]),
      origins: tableNames.map(() => []),
      tables: [],
    };
  }

  if (tree.type === 'describe') {
    const name = tableNames.find((entry) => entry.toLowerCase() === tree.table.toLowerCase());
    if (!name) {
      const close = nearest(tree.table, tableNames);
      throw new SqlError(`There is no table called "${tree.table}".`, {
        pos: tree.pos,
        hint: close ? `Did you mean ${close}?` : `The tables are ${listed(tableNames)}.`,
      });
    }
    return {
      kind: 'rows',
      columns: [
        { name: 'column', type: 'text' },
        { name: 'type', type: 'text' },
        { name: 'note', type: 'text' },
      ],
      rows: db.tables[name].columns.map((column) => [column.name, column.type, column.note ?? null]),
      origins: db.tables[name].columns.map(() => []),
      tables: [name],
    };
  }

  if (tree.type === 'help') {
    return {
      kind: 'rows',
      columns: [
        { name: 'clause', type: 'text' },
        { name: 'example', type: 'text' },
      ],
      rows: HELP.map((entry) => [...entry]),
      origins: HELP.map(() => []),
      tables: [],
    };
  }

  return runSelect(tree, db, String(source));
}
