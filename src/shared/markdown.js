// A small Markdown reader: text in, a plain tree out.
//
// It has no dependencies and never touches the DOM, so Node can test it and a
// build script can use it. The tree is plain objects, arrays and strings:
//
//   parseMarkdown(text) -> { type: 'root', children: Block[], footnotes: Note[] }
//
//   Block   { type: 'heading', level, id, children: Inline[] }
//           { type: 'paragraph', children: Inline[] }
//           { type: 'list', ordered, start, tight, items: [{ children: Block[] }] }
//           { type: 'quote', children: Block[] }
//           { type: 'code', lang, text }
//           { type: 'figure', src, alt, title }        an image on a line of its own
//           { type: 'rule' }
//   Inline  { type: 'text', value }
//           { type: 'em' | 'strong', children: Inline[] }
//           { type: 'code', value }
//           { type: 'link', href, title, children: Inline[] }
//           { type: 'image', src, alt, title }
//           { type: 'break' }
//           { type: 'footnoteRef', id, number, use }
//   Note    { id, number, uses, children: Block[] }
//
// What it reads: ATX headings, paragraphs, emphasis and strong, inline code,
// links (inline, reference and <autolinks>), images, ordered and unordered
// lists that nest, block quotes, fenced code with a language, horizontal rules
// and footnotes. What it leaves out on purpose: raw HTML. There is no node for
// it, so a tag in a post is ordinary text and can only ever be shown as text.
// Tables, setext headings and indented code are not read either.
//
// Straight quotes, double hyphens and three dots become their typeset forms
// (pass { smart: false } to keep them). Code is never touched.

// ---------- front matter ----------

// A quoted value opens with a quote mark and closes with the same mark, the
// closing one being the first that is not escaped (\" inside double quotes,
// '' inside single ones). `"A" and "B"` opens and ends with a mark and is not
// one value in quotes: it is kept as typed.
function unquote(value) {
  const mark = value[0];
  if (value.length < 2 || (mark !== '"' && mark !== "'")) return value;
  let inner = '';
  for (let i = 1; i < value.length; i += 1) {
    const ch = value[i];
    if (mark === '"' && ch === '\\' && (value[i + 1] === '"' || value[i + 1] === '\\')) {
      inner += value[i + 1];
      i += 1;
    } else if (mark === "'" && ch === "'" && value[i + 1] === "'") {
      inner += "'";
      i += 1;
    } else if (ch === mark) {
      return i === value.length - 1 ? inner : value;
    } else {
      inner += ch;
    }
  }
  return value;
}

// "[a, b]" is a list. "[WIP] A title [draft]" only starts and ends like one:
// a bracket in the middle, outside quotes, makes it a line of text.
function isList(value) {
  if (!value.startsWith('[') || !value.endsWith(']')) return false;
  let quote = '';
  for (let i = 1; i < value.length - 1; i += 1) {
    const ch = value[i];
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '[' || ch === ']') {
      return false;
    }
  }
  return true;
}

function scalar(raw) {
  const value = raw.trim();
  if (value === 'true') return true;
  if (value === 'false') return false;
  return unquote(value);
}

// "a, 'b, c', d" -> ['a', "'b, c'", 'd']: commas inside quotes do not split.
function splitList(text) {
  const parts = [];
  let current = '';
  let quote = '';
  for (const ch of text) {
    if (quote) {
      current += ch;
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === ',') {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

// Reads the block between two lines of three hyphens at the top of a file:
//
//   ---
//   title: A title
//   date: 2026-12-28
//   tags: [harnesses, philosophy]
//   ---
//
// Every value is a string, except `true`, `false`, and a list, which is
// written either in square brackets or as indented "- item" lines. A date
// stays the text it was written as. A file without the block is all body.
export function parseFrontMatter(text) {
  const source = String(text ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n');
  const lines = source.split('\n');
  if (!/^---[ \t]*$/.test(lines[0])) return { data: {}, body: source };
  let end = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (/^(?:---|\.\.\.)[ \t]*$/.test(lines[i])) {
      end = i;
      break;
    }
  }
  if (end < 0) return { data: {}, body: source };

  const data = {};
  let open = null; // a key written with nothing after it, which may start a list
  for (let i = 1; i < end; i += 1) {
    const line = lines[i];
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const item = /^\s*-\s+(.*)$/.exec(line);
    if (item && open) {
      if (!Array.isArray(data[open])) data[open] = [];
      data[open].push(scalar(item[1]));
      continue;
    }
    const pair = /^([A-Za-z_][\w-]*)[ \t]*:(?:[ \t]+(.*))?$/.exec(line);
    if (!pair) continue;
    const key = pair[1];
    const value = (pair[2] ?? '').trim();
    if (value === '') {
      data[key] = '';
      open = key;
    } else {
      open = null;
      data[key] = isList(value) ? splitList(value.slice(1, -1)).map(scalar) : scalar(value);
    }
  }
  return {
    data,
    body: lines
      .slice(end + 1)
      .join('\n')
      .replace(/^\n+/, ''),
  };
}

// ---------- small helpers, also used by the pages ----------

const NAMED = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  ndash: '\u2013',
  mdash: '\u2014',
  hellip: '\u2026',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  copy: '\u00a9',
  times: '\u00d7',
  larr: '\u2190',
  rarr: '\u2192',
};

function decodeEntity(name) {
  if (name[0] !== '#') return NAMED[name] ?? null;
  const hex = name[1] === 'x' || name[1] === 'X';
  const code = parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return null;
  return String.fromCodePoint(code);
}

// The words of a tree, or of part of one, with the markup gone.
export function plainText(node) {
  if (!node) return '';
  if (Array.isArray(node)) return node.map(plainText).join('');
  switch (node.type) {
    case 'text':
      return node.value;
    case 'code':
      return node.value ?? node.text ?? '';
    case 'image':
    case 'figure':
      return node.alt || '';
    case 'break':
      return ' ';
    case 'footnoteRef':
    case 'rule':
      return '';
    case 'list':
      return node.items.map((item) => plainText(item.children)).join('\n');
    case 'root':
      return [...node.children, ...node.footnotes].map(plainText).join('\n');
    default:
      return node.children ? node.children.map(plainText).join(BLOCKS.has(node.type) ? '\n' : '') : '';
  }
}
const BLOCKS = new Set(['quote']);

// "What a Loop Is, Exactly" -> "what-a-loop-is-exactly"
export function slugify(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['\u2018\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// How many words a piece of Markdown holds, counted on the text itself: link
// addresses, fences and footnote labels are not words.
export function countWords(text) {
  const prose = String(text ?? '')
    .replace(/^ {0,3}(?:`{3,}|~{3,}).*$/gm, ' ')
    .replace(/\]\([^)\s]*(?:\s+"[^"]*")?\)/g, ']')
    .replace(/^ {0,3}\[[^\]^][^\]]*\]:\s+\S+.*$/gm, ' ')
    .replace(/\[\^[^\]]+\]:?/g, ' ')
    .replace(/<?https?:\/\/\S+/g, ' ');
  const words = prose.match(/[\p{L}\p{N}]+(?:['\u2019.-][\p{L}\p{N}]+)*/gu);
  return words ? words.length : 0;
}

// Minutes to read that many words, at an unhurried pace. Never less than one.
export function readingMinutes(words, pace = 230) {
  return Math.max(1, Math.round(words / pace));
}

// What a link in a post is allowed to be. Anything with a scheme other than
// http, https or mailto (javascript:, data:, file: …) has its address removed.
export function linkTarget(href) {
  // Browsers drop control characters before they read a scheme, so do the same.
  // eslint-disable-next-line no-control-regex
  const value = String(href ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!value) return { href: '', kind: 'none' };
  if (/^https?:\/\//i.test(value)) return { href: value, kind: 'external' };
  if (/^mailto:/i.test(value)) return { href: value, kind: 'mail' };
  if (value.startsWith('//')) return { href: `https:${value}`, kind: 'external' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return { href: '', kind: 'blocked' };
  return { href: value, kind: 'internal' };
}

// What a link in a document is, for the page that draws it. On top of what
// linkTarget tells apart:
//
//   { kind: 'anchor', id }    "#the-gate": a heading in this document, by the
//                             id the reader gave it. Left as an address it
//                             would be read as a place on the site.
//   { kind: 'file', href }    "another-note.md", "media/paper.pdf": a file
//                             beside the document's source. The site does not
//                             serve it under that name, so the page has to
//                             find where it went or show the link as text.
//
// "#/roof" is a place on the site and stays 'internal'; so does a path from
// the site's root, and a file the site does serve ("feed.xml").
export function documentLink(href) {
  const target = linkTarget(href);
  if (target.kind !== 'internal') return target;
  const value = target.href;
  if (value.startsWith('#')) {
    if (value.startsWith('#/')) return target;
    let name = value.slice(1);
    try {
      name = decodeURIComponent(name);
    } catch {
      // Not an encoded name: use it as written.
    }
    return { href: '', kind: 'anchor', id: slugify(name) };
  }
  const file = value.split(/[?#]/)[0];
  if (!file.startsWith('/') && (/\.md$/i.test(file) || /(?:^|\/)media\//i.test(file))) return { href: value, kind: 'file' };
  return target;
}

// The ids a drawn document's parts carry. A heading's id is a slug (lower-case
// letters, digits and hyphens), so the underscores keep a footnote and its
// marks apart from every heading: a heading "Note 1" is prefix-note-1, the
// first footnote is prefix_note_1.
export const headingAnchor = (prefix, id) => `${prefix}-${id}`;
export const noteAnchor = (prefix, number) => `${prefix}_note_${number}`;
export const markAnchor = (prefix, number, use) => `${prefix}_mark_${number}_${use}`;
export const notesAnchor = (prefix) => `${prefix}_notes`;

// ---------- typeset punctuation ----------

// Whether a quote mark here would be an opening one, from what precedes it.
const opens = (before) => before === '' || /[\s([{<\u2013\u2014\u2018\u201c/-]/.test(before);

// `tail` is what follows the text when it is not the end of the line: the
// first character of whatever comes next (emphasis, code, a link), so a quote
// mark that ends a piece of text can still open: '*Later*' is a decision.
function smartText(value, carry, tail = '') {
  let out = '';
  // What was last written. For a quote mark that is its typeset form, so a
  // mark straight after an opening mark of the other kind opens too
  // ("'Hello,' she said."), and one straight after its own kind closes it ("").
  // It is kept beside `out`, not read back from it: asking a string under
  // construction for its last character makes the engine rebuild the string,
  // and a long paragraph would be rebuilt once for every character in it.
  let written = carry.before;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    const before = i > 0 ? value[i - 1] : carry.before;
    const after = value[i + 1] ?? tail;
    // An address typed out in a sentence is copied as it stands.
    const address = ch === 'h' ? /^https?:\/\/[^\s"<>]+/.exec(value.slice(i, i + 2048)) : null;
    let piece = ch;
    if (address) {
      piece = address[0];
      i += address[0].length - 1;
    } else if (ch === '"') {
      piece = opens(written) && written !== '\u201c' ? '\u201c' : '\u201d';
    } else if (ch === "'") {
      // An apostrophe before a year ('90s) is not an opening quote.
      const opening = opens(written) && written !== '\u2018' && after !== '' && !/[\s\d]/.test(after);
      piece = opening ? '\u2018' : '\u2019';
    } else if (ch === '-' && after === '-') {
      let run = 2;
      while (value[i + run] === '-') run += 1;
      const next = value[i + run] ?? '';
      if (run === 3) piece = '\u2014';
      // "--verbose" is a flag someone forgot to put in backticks: leave it.
      else if (run === 2 && !(opens(before) && /[A-Za-z]/.test(next))) piece = '\u2013';
      else piece = value.slice(i, i + run);
      i += run - 1;
    } else if (ch === '.' && after === '.' && value[i + 2] === '.' && value[i + 3] !== '.' && before !== '.') {
      piece = '\u2026';
      i += 2;
    }
    out += piece;
    written = piece[piece.length - 1];
  }
  if (out) carry.before = written;
  return out;
}

function smartNodes(nodes, carry, tail = '') {
  nodes.forEach((node, at) => {
    // What comes after this node: a line break reads as a space, more text as
    // its first character, and anything else as something solid.
    const next = nodes[at + 1];
    const after = !next ? tail : next.type === 'break' ? ' ' : next.type === 'text' ? next.value[0] ?? '' : 'a';
    if (node.type === 'text') node.value = smartText(node.value, carry, after);
    else if (node.type === 'break') carry.before = ' ';
    else if (node.children) smartNodes(node.children, carry, after);
    else carry.before = 'a'; // code, an image, a note mark: something solid
  });
}

// The same treatment for a plain string, such as a title from front matter.
export function smarten(text) {
  return smartText(String(text ?? ''), { before: '' });
}

// ---------- inline ----------

const isSpace = (ch) => ch === undefined || ch === '' || /\s/.test(ch);
const isPunctuation = (ch) => ch !== undefined && ch !== '' && /[\p{P}\p{S}]/u.test(ch);

function merge(nodes) {
  const out = [];
  for (const node of nodes) {
    if (!node) continue;
    const last = out[out.length - 1];
    if (node.type === 'text' && last && last.type === 'text') last.value += node.value;
    else out.push(node);
  }
  return out;
}

const asText = (node) =>
  node.type === 'delimiter' ? (node.count ? { type: 'text', value: node.char.repeat(node.count) } : null) : node;

// Pairs up runs of * and _ the way CommonMark does: each closing run looks back
// for the nearest run that can open, and two marks on both sides make strong.
function pairEmphasis(nodes) {
  let index = 0;
  while (index < nodes.length) {
    const closer = nodes[index];
    if (closer.type !== 'delimiter' || !closer.canClose || !closer.count) {
      index += 1;
      continue;
    }
    let found = -1;
    for (let j = index - 1; j >= 0; j -= 1) {
      const opener = nodes[j];
      if (opener.type !== 'delimiter' || opener.char !== closer.char || !opener.canOpen || !opener.count) continue;
      const both = opener.canClose || closer.canOpen;
      if (both && (opener.origin + closer.origin) % 3 === 0 && (opener.origin % 3 !== 0 || closer.origin % 3 !== 0)) continue;
      found = j;
      break;
    }
    if (found < 0) {
      index += 1;
      continue;
    }
    const opener = nodes[found];
    const marks = opener.count >= 2 && closer.count >= 2 ? 2 : 1;
    const inner = merge(nodes.slice(found + 1, index).map(asText));
    opener.count -= marks;
    closer.count -= marks;
    const wrapped = { type: marks === 2 ? 'strong' : 'em', children: inner };
    const replacement = [wrapped];
    if (opener.count) replacement.unshift(opener);
    if (closer.count) replacement.push(closer);
    nodes.splice(found, index - found + 1, ...replacement);
    index = found + (opener.count ? 1 : 0) + 1;
  }
  return merge(nodes.map(asText));
}

// Where the run of `count` backticks that closes a code span starts, or -1.
function closingTicks(source, from, count) {
  let i = from;
  while (i < source.length) {
    if (source[i] !== '`') {
      i += 1;
      continue;
    }
    let run = 0;
    while (source[i + run] === '`') run += 1;
    if (run === count) return i;
    i += run;
  }
  return -1;
}

// Where the mark that ends a title is: the first one with no backslash in
// front of it, so "The \"gate\" in action" is one title.
function closingMark(source, from, mark) {
  for (let i = from; i < source.length; i += 1) {
    if (source[i] === '\\') i += 1;
    else if (source[i] === mark) return i;
  }
  return -1;
}

// Reads "(address "title")" starting just after the opening bracket.
function readDestination(source, from) {
  let i = from;
  while (source[i] === ' ' || source[i] === '\n') i += 1;
  let href = '';
  if (source[i] === '<') {
    const close = source.indexOf('>', i + 1);
    if (close < 0 || source.slice(i + 1, close).includes('\n')) return null;
    href = source.slice(i + 1, close);
    i = close + 1;
  } else {
    let depth = 0;
    while (i < source.length) {
      const ch = source[i];
      if (ch === '\\' && i + 1 < source.length) {
        href += source[i + 1];
        i += 2;
        continue;
      }
      if (/\s/.test(ch)) break;
      if (ch === '(') depth += 1;
      if (ch === ')') {
        if (depth === 0) break;
        depth -= 1;
      }
      href += ch;
      i += 1;
    }
  }
  while (source[i] === ' ' || source[i] === '\n') i += 1;
  let title = '';
  const quote = source[i];
  if (quote === '"' || quote === "'" || quote === '(') {
    const close = closingMark(source, i + 1, quote === '(' ? ')' : quote);
    if (close < 0) return null;
    title = source.slice(i + 1, close).replace(/\\([!-/:-@[-`{-~])/g, '$1');
    i = close + 1;
    while (source[i] === ' ' || source[i] === '\n') i += 1;
  }
  if (source[i] !== ')') return null;
  return { href, title, end: i + 1 };
}

const referenceKey = (label) => label.trim().replace(/\s+/g, ' ').toLowerCase();

// Reads a link, an image's bracket part or a footnote mark starting at "[".
function readLink(source, start, state) {
  const note = /^\[\^([^\]\s]+)\]/.exec(source.slice(start, start + 80));
  if (note) return state.notes.has(note[1]) ? { kind: 'note', id: note[1], end: start + note[0].length } : null;
  let depth = 0;
  let close = -1;
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '\\') {
      i += 1;
    } else if (ch === '`') {
      let run = 0;
      while (source[i + run] === '`') run += 1;
      const end = closingTicks(source, i + run, run);
      i = end < 0 ? i + run - 1 : end + run - 1;
    } else if (ch === '[') {
      depth += 1;
    } else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        close = i;
        break;
      }
    }
  }
  if (close < 0) return null;
  const label = source.slice(start + 1, close);
  if (source[close + 1] === '(') {
    const destination = readDestination(source, close + 2);
    if (destination) return { kind: 'link', label, href: destination.href, title: destination.title, end: destination.end };
  }
  if (source[close + 1] === '[') {
    const end = source.indexOf(']', close + 2);
    if (end > 0) {
      const found = state.references.get(referenceKey(source.slice(close + 2, end) || label));
      if (found) return { kind: 'link', label, href: found.href, title: found.title, end: end + 1 };
    }
  }
  const found = state.references.get(referenceKey(label));
  return found ? { kind: 'link', label, href: found.href, title: found.title, end: close + 1 } : null;
}

function noteMark(id, state) {
  if (!state.numbers.has(id)) {
    state.numbers.set(id, state.numbers.size + 1);
    state.order.push(id);
  }
  const use = (state.uses.get(id) || 0) + 1;
  state.uses.set(id, use);
  return { type: 'footnoteRef', id, number: state.numbers.get(id), use };
}

function parseInline(source, state) {
  const nodes = [];
  let text = '';
  const flush = () => {
    if (text) nodes.push({ type: 'text', value: text });
    text = '';
  };
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '\\') {
      const next = source[i + 1];
      if (next === '\n') {
        flush();
        nodes.push({ type: 'break' });
        i += 2;
        while (source[i] === ' ') i += 1;
      } else if (next && /[!-/:-@[-`{-~]/.test(next)) {
        text += next;
        i += 2;
      } else {
        text += ch;
        i += 1;
      }
    } else if (ch === '`') {
      let run = 0;
      while (source[i + run] === '`') run += 1;
      const close = closingTicks(source, i + run, run);
      if (close < 0) {
        text += source.slice(i, i + run);
        i += run;
      } else {
        let value = source.slice(i + run, close).replace(/\n/g, ' ');
        if (value.length > 1 && value.startsWith(' ') && value.endsWith(' ') && value.trim()) value = value.slice(1, -1);
        flush();
        nodes.push({ type: 'code', value });
        i = close + run;
      }
    } else if (ch === '\n') {
      // Two or more spaces before the line end make a hard break, and no
      // space there is kept. They are counted in the source, not in `text`:
      // that holds the whole paragraph so far, and looking at its end (with a
      // regex or by index) costs the length of the paragraph at every line.
      let spaces = 0;
      while (source[i - 1 - spaces] === ' ') spaces += 1;
      const hard = spaces >= 2;
      if (spaces && text.endsWith(' '.repeat(spaces))) text = text.slice(0, -spaces);
      if (hard) {
        flush();
        nodes.push({ type: 'break' });
      } else {
        text += ' ';
      }
      i += 1;
      while (source[i] === ' ') i += 1;
    } else if (ch === '<') {
      const auto = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/.exec(source.slice(i));
      if (auto) {
        flush();
        nodes.push({
          type: 'link',
          href: auto[1],
          title: '',
          children: [{ type: 'text', value: auto[1].replace(/^mailto:/, '') }],
        });
        i += auto[0].length;
      } else {
        // Any other angle bracket, a tag included, is a character like any other.
        text += ch;
        i += 1;
      }
    } else if (ch === '&') {
      const entity = /^&(#\d{1,7}|#[xX][0-9a-fA-F]{1,6}|[a-zA-Z][a-zA-Z0-9]{1,31});/.exec(source.slice(i, i + 40));
      const decoded = entity && decodeEntity(entity[1]);
      if (decoded) {
        text += decoded;
        i += entity[0].length;
      } else {
        text += ch;
        i += 1;
      }
    } else if (ch === '!' && source[i + 1] === '[') {
      const link = readLink(source, i + 1, state);
      if (link && link.kind === 'link') {
        flush();
        nodes.push({ type: 'image', src: link.href, alt: plainText(parseInline(link.label, state)), title: link.title });
        i = link.end;
      } else {
        text += ch;
        i += 1;
      }
    } else if (ch === '[') {
      const link = readLink(source, i, state);
      if (!link) {
        text += ch;
        i += 1;
      } else {
        flush();
        if (link.kind === 'note') nodes.push(noteMark(link.id, state));
        else nodes.push({ type: 'link', href: link.href, title: link.title, children: parseInline(link.label, state) });
        i = link.end;
      }
    } else if (ch === '*' || ch === '_') {
      let run = 1;
      while (source[i + run] === ch) run += 1;
      const before = i > 0 ? source[i - 1] : '';
      const after = source[i + run];
      const left = !isSpace(after) && (!isPunctuation(after) || isSpace(before) || isPunctuation(before));
      const right = !isSpace(before) && (!isPunctuation(before) || isSpace(after) || isPunctuation(after));
      flush();
      nodes.push({
        type: 'delimiter',
        char: ch,
        count: run,
        origin: run,
        // An underscore inside a word (snake_case) is never emphasis.
        canOpen: ch === '*' ? left : left && (!right || isPunctuation(before)),
        canClose: ch === '*' ? right : right && (!left || isPunctuation(after)),
      });
      i += run;
    } else {
      text += ch;
      i += 1;
    }
  }
  flush();
  return pairEmphasis(nodes);
}

function inline(source, state) {
  const nodes = parseInline(source.trim(), state);
  if (state.smart) smartNodes(nodes, { before: '' });
  return nodes;
}

// ---------- blocks ----------

const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const RULE = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const QUOTE = /^ {0,3}>/;
const ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])(?:[ \t]+(.*))?$/;
const NOTE = /^ {0,3}\[\^([^\]\s]+)\]:[ \t]?(.*)$/;
const REFERENCE = /^ {0,3}\[([^\]^][^\]]*)\]:[ \t]+<?([^\s>]+)>?(?:[ \t]+(?:"([^"]*)"|'([^']*)'|\(([^)]*)\)))?[ \t]*$/;
const CONTINUES = /^(?: {2,}|\t)\S/;

const indentOf = (line) => /^ */.exec(line)[0].length;
const isFence = (line) => {
  const fence = FENCE.exec(line);
  return Boolean(fence) && !(fence[2][0] === '`' && fence[3].includes('`'));
};
const isOrdered = (marker) => /\d/.test(marker);

// Whether this line begins something that ends the paragraph before it. A
// numbered list only does so when it starts at 1, so "2026. That year…" at the
// start of a wrapped line stays in its paragraph.
function interrupts(line) {
  if (isFence(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line)) return true;
  const item = ITEM.exec(line);
  return Boolean(item) && Boolean(item[3]) && (!isOrdered(item[2]) || /^1[.)]$/.test(item[2]));
}

// Footnotes and link references can be written anywhere, the foot of the file
// included, so they are lifted out before the blocks are read.
function liftDefinitions(lines, state) {
  const kept = [];
  let fence = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (fence) {
      kept.push(line);
      if (fence.test(line)) fence = null;
      continue;
    }
    const opening = FENCE.exec(line);
    if (opening && isFence(line)) {
      fence = new RegExp(`^ {0,3}\\${opening[2][0]}{${opening[2].length},}[ \\t]*$`);
      kept.push(line);
      continue;
    }
    const note = NOTE.exec(line);
    if (note) {
      const body = [note[2]];
      while (i + 1 < lines.length) {
        const next = lines[i + 1];
        if (CONTINUES.test(next)) body.push(next.replace(/^(?: {1,4}|\t)/, ''));
        else if (!next.trim() && i + 2 < lines.length && CONTINUES.test(lines[i + 2])) body.push('');
        else break;
        i += 1;
      }
      if (!state.notes.has(note[1])) state.notes.set(note[1], body);
      kept.push('');
      continue;
    }
    const reference = REFERENCE.exec(line);
    if (reference) {
      const key = referenceKey(reference[1]);
      if (!state.references.has(key)) {
        state.references.set(key, { href: reference[2], title: reference[3] ?? reference[4] ?? reference[5] ?? '' });
      }
      kept.push('');
      continue;
    }
    kept.push(line);
  }
  return kept;
}

function parseList(lines, from, state) {
  const first = ITEM.exec(lines[from]);
  const indent = first[1].length;
  const ordered = isOrdered(first[2]);
  const bodies = [];
  let loose = false;
  let i = from;
  while (i < lines.length) {
    const item = ITEM.exec(lines[i]);
    if (!item || RULE.test(lines[i]) || isOrdered(item[2]) !== ordered || Math.abs(item[1].length - indent) > 1) break;
    const offset = item[1].length + item[2].length + 1;
    const body = [item[3] ?? ''];
    i += 1;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) {
        let next = i;
        while (next < lines.length && !lines[next].trim()) next += 1;
        if (next < lines.length && indentOf(lines[next]) >= indent + 2) {
          body.push('');
          i += 1;
          continue;
        }
        break;
      }
      const depth = indentOf(line);
      if (depth >= indent + 2) {
        body.push(line.slice(Math.min(depth, offset)));
      } else if (ITEM.test(line) || interrupts(line)) {
        break;
      } else {
        body.push(line.trim());
      }
      i += 1;
    }
    bodies.push(body);
    let next = i;
    while (next < lines.length && !lines[next].trim()) next += 1;
    const more = next < lines.length ? ITEM.exec(lines[next]) : null;
    if (next > i && more && !RULE.test(lines[next]) && isOrdered(more[2]) === ordered && Math.abs(more[1].length - indent) <= 1) {
      loose = true;
      i = next;
    }
  }
  const items = bodies.map((body) => ({ children: parseBlocks(body, state) }));
  if (items.some((item) => item.children.filter((child) => child.type === 'paragraph').length > 1)) loose = true;
  return {
    node: { type: 'list', ordered, start: ordered ? parseInt(first[2], 10) : null, tight: !loose, items },
    next: i,
  };
}

function headingId(children, state) {
  const base = slugify(plainText(children)) || 'section';
  const seen = state.ids.get(base) || 0;
  state.ids.set(base, seen + 1);
  return seen ? `${base}-${seen + 1}` : base;
}

function parseBlocks(lines, state) {
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence && isFence(line)) {
      const closes = new RegExp(`^ {0,3}\\${fence[2][0]}{${fence[2].length},}[ \\t]*$`);
      const body = [];
      i += 1;
      while (i < lines.length && !closes.test(lines[i])) {
        body.push(lines[i].slice(Math.min(indentOf(lines[i]), fence[1].length)));
        i += 1;
      }
      i += 1; // the closing fence, or the end of the text
      blocks.push({ type: 'code', lang: (fence[3].trim().split(/\s+/)[0] || '').toLowerCase(), text: body.join('\n') });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      const children = inline(heading[2] ?? '', state);
      blocks.push({ type: 'heading', level: heading[1].length, id: headingId(children, state), children });
      i += 1;
      continue;
    }
    if (RULE.test(line)) {
      blocks.push({ type: 'rule' });
      i += 1;
      continue;
    }
    if (QUOTE.test(line)) {
      const body = [];
      while (i < lines.length && lines[i].trim() && (QUOTE.test(lines[i]) || !interrupts(lines[i]))) {
        body.push(lines[i].replace(/^ {0,3}>[ \t]?/, ''));
        i += 1;
      }
      blocks.push({ type: 'quote', children: parseBlocks(body, state) });
      continue;
    }
    if (ITEM.test(line)) {
      const list = parseList(lines, i, state);
      blocks.push(list.node);
      i = list.next;
      continue;
    }
    const body = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() && !interrupts(lines[i])) {
      body.push(lines[i]);
      i += 1;
    }
    const children = inline(body.join('\n'), state);
    if (children.length === 1 && children[0].type === 'image') {
      // The title becomes the caption, which is text on the page like any other.
      const title = state.smart ? smarten(children[0].title) : children[0].title;
      blocks.push({ ...children[0], type: 'figure', title });
    } else if (children.length) blocks.push({ type: 'paragraph', children });
  }
  return blocks;
}

export function parseMarkdown(text, { smart = true } = {}) {
  const source = String(text ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n');
  const state = {
    smart,
    notes: new Map(), // footnote id -> the lines of its text
    references: new Map(), // link label -> { href, title }
    numbers: new Map(), // footnote id -> its number, in order of first use
    order: [],
    uses: new Map(),
    ids: new Map(),
  };
  const children = parseBlocks(liftDefinitions(source.split('\n'), state), state);
  // A footnote may itself cite one, so the list can grow while it is read.
  const footnotes = [];
  for (let i = 0; i < state.order.length; i += 1) {
    const id = state.order[i];
    footnotes.push({ id, number: i + 1, uses: 0, children: parseBlocks(state.notes.get(id), state) });
  }
  for (const note of footnotes) note.uses = state.uses.get(note.id) || 0;
  return { type: 'root', children, footnotes };
}
