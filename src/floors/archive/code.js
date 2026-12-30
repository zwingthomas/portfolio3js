// Just enough of a JavaScript tokenizer to colour the notebook's code cells:
// comments, strings, numbers, keywords, and the names of functions being called.

const KEYWORDS = new Set(['import', 'from', 'export', 'const', 'let', 'return', 'new', 'true', 'false', 'null', 'viewof']);
const PATTERN = /(\/\/[^\n]*)|('(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?%?)|([A-Za-z_$][\w$]*)|(\s+)|([^\sA-Za-z_$\d'`/]+|\/)/g;

export function tokens(source) {
  const out = [];
  let match;
  PATTERN.lastIndex = 0;
  while ((match = PATTERN.exec(source))) {
    const [text, comment, string, number, word] = match;
    if (comment) out.push({ type: 'comment', text });
    else if (string) out.push({ type: 'string', text });
    else if (number) out.push({ type: 'number', text });
    else if (word) {
      const rest = source.slice(PATTERN.lastIndex);
      if (KEYWORDS.has(word)) out.push({ type: 'keyword', text });
      else if (/^\s*\(/.test(rest)) out.push({ type: 'call', text });
      else out.push({ type: 'name', text });
    } else out.push({ type: 'plain', text });
  }
  return out;
}
