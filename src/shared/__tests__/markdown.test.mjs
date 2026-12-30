import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countWords,
  documentLink,
  headingAnchor,
  linkTarget,
  markAnchor,
  noteAnchor,
  notesAnchor,
  parseFrontMatter,
  parseMarkdown,
  plainText,
  readingMinutes,
  slugify,
  smarten,
} from '../markdown.js';

const blocks = (text, options) => parseMarkdown(text, options).children;
const first = (text, options) => blocks(text, options)[0];
// Most tests read the structure, so they leave punctuation as it was typed.
const plain = { smart: false };

// Every node type in a tree, however deep.
function types(node, found = new Set()) {
  if (Array.isArray(node)) node.forEach((child) => types(child, found));
  else if (node && typeof node === 'object') {
    if (node.type) found.add(node.type);
    Object.values(node).forEach((value) => types(value, found));
  }
  return found;
}

// ---------- front matter ----------

test('front matter: the fields a post carries', () => {
  const { data, body } = parseFrontMatter(
    ['---', 'title: A title', 'date: 2026-12-28', 'summary: One sentence for the list and the feed.', 'tags: [harnesses, philosophy]', '---', '', 'First line.', ''].join('\n'),
  );
  assert.deepEqual(data, {
    title: 'A title',
    date: '2026-12-28',
    summary: 'One sentence for the list and the feed.',
    tags: ['harnesses', 'philosophy'],
  });
  assert.equal(body, 'First line.\n');
});

test('front matter: a date stays text, and a colon in a title is kept', () => {
  const { data } = parseFrontMatter('---\ntitle: Loops: what the gate lets through\ndate: 2026-12-28\n---\n');
  assert.equal(data.title, 'Loops: what the gate lets through');
  assert.equal(typeof data.date, 'string');
});

test('front matter: quotes, booleans, and lists written either way', () => {
  const { data } = parseFrontMatter(
    ['---', 'title: "A \\"quoted\\" title"', "summary: 'It''s fine'", 'pinned: true', 'tags:', '  - one', '  - "two, three"', 'steers: [land-dark-enlightenment, fisher-why-k]', 'empty:', '---', 'Body'].join('\n'),
  );
  assert.equal(data.title, 'A "quoted" title');
  assert.equal(data.summary, "It's fine");
  assert.equal(data.pinned, true);
  assert.deepEqual(data.tags, ['one', 'two, three']);
  assert.deepEqual(data.steers, ['land-dark-enlightenment', 'fisher-why-k']);
  assert.equal(data.empty, '');
});

test('front matter: comments and blank lines are skipped, Windows line ends are read', () => {
  const { data, body } = parseFrontMatter('---\r\n# a note to self\r\n\r\ntitle: T\r\n---\r\nBody\r\n');
  assert.deepEqual(data, { title: 'T' });
  assert.equal(body, 'Body\n');
});

test('front matter: a file without the block, or with one left open, is all body', () => {
  assert.deepEqual(parseFrontMatter('Just text.'), { data: {}, body: 'Just text.' });
  const open = '---\ntitle: never closed\n\nText';
  assert.deepEqual(parseFrontMatter(open), { data: {}, body: open });
  assert.deepEqual(parseFrontMatter(''), { data: {}, body: '' });
});

test('front matter: a rule further down the post is not mistaken for it', () => {
  const { data, body } = parseFrontMatter('---\ntitle: T\n---\nOne\n\n---\n\nTwo\n');
  assert.equal(data.title, 'T');
  assert.equal(body, 'One\n\n---\n\nTwo\n');
});

// ---------- blocks ----------

test('headings: six levels, an id each, and no heading without the space', () => {
  const tree = blocks('# One\n\n## Two words\n\n###### Six\n\n#hashtag\n\n## Two words\n', plain);
  assert.deepEqual(
    tree.map((node) => [node.type, node.level, node.id]),
    [
      ['heading', 1, 'one'],
      ['heading', 2, 'two-words'],
      ['heading', 6, 'six'],
      ['paragraph', undefined, undefined],
      ['heading', 2, 'two-words-2'],
    ],
  );
  assert.equal(plainText(blocks('## Closed ##', plain)[0]), 'Closed');
});

test('paragraphs: wrapped lines join, a blank line separates', () => {
  const tree = blocks('One line\nstill the same paragraph.\n\nA second one.\n', plain);
  assert.equal(tree.length, 2);
  assert.deepEqual(tree[0], { type: 'paragraph', children: [{ type: 'text', value: 'One line still the same paragraph.' }] });
});

test('line breaks: two spaces or a backslash at the end of a line', () => {
  assert.deepEqual(first('one  \ntwo', plain).children, [
    { type: 'text', value: 'one' },
    { type: 'break' },
    { type: 'text', value: 'two' },
  ]);
  assert.deepEqual(
    first('one\\\ntwo', plain).children.map((node) => node.type),
    ['text', 'break', 'text'],
  );
});

test('lists: unordered, tight', () => {
  const list = first('- one\n- two\n- three\n', plain);
  assert.equal(list.type, 'list');
  assert.equal(list.ordered, false);
  assert.equal(list.tight, true);
  assert.deepEqual(
    list.items.map((item) => plainText(item.children)),
    ['one', 'two', 'three'],
  );
});

test('lists: ordered, keeping the number they start from', () => {
  const list = first('3. three\n4. four\n', plain);
  assert.equal(list.ordered, true);
  assert.equal(list.start, 3);
  assert.equal(list.items.length, 2);
});

test('lists: one level of nesting, in either kind', () => {
  const list = first('- fruit\n  - apple\n  - pear\n- veg\n', plain);
  assert.equal(list.items.length, 2);
  const [text, nested] = list.items[0].children;
  assert.equal(plainText(text), 'fruit');
  assert.equal(nested.type, 'list');
  assert.deepEqual(
    nested.items.map((item) => plainText(item.children)),
    ['apple', 'pear'],
  );

  const numbered = first('1. first\n   - under it\n2. second\n', plain);
  assert.equal(numbered.items.length, 2);
  assert.equal(numbered.items[0].children[1].type, 'list');
  assert.equal(numbered.items[0].children[1].ordered, false);
});

test('lists: blank lines between items make it loose; an item can hold two paragraphs', () => {
  const loose = first('- one\n\n- two\n', plain);
  assert.equal(loose.tight, false);
  assert.equal(loose.items.length, 2);
  const long = first('- first paragraph\n\n  second paragraph\n- next\n', plain);
  assert.equal(long.items[0].children.length, 2);
  assert.equal(long.tight, false);
});

test('lists: a wrapped item, and a year at the start of a wrapped line', () => {
  const list = first('- a long item\nthat wraps\n- next\n', plain);
  assert.equal(plainText(list.items[0].children), 'a long item that wraps');
  const tree = blocks('It started in\n2026. Then it went on.\n', plain);
  assert.equal(tree.length, 1);
  assert.equal(tree[0].type, 'paragraph');
});

test('block quotes: several lines, and blocks inside', () => {
  const quote = first('> one\n> two\n>\n> - a\n> - b\n', plain);
  assert.equal(quote.type, 'quote');
  assert.deepEqual(
    quote.children.map((node) => node.type),
    ['paragraph', 'list'],
  );
  assert.equal(plainText(quote.children[0]), 'one two');
});

test('fenced code: the language, the text untouched, and nothing parsed inside', () => {
  const code = first('```js\nconst a = "*not em*";\n  indented();\n```\n');
  assert.deepEqual(code, { type: 'code', lang: 'js', text: 'const a = "*not em*";\n  indented();' });
  assert.equal(first('~~~\nplain\n~~~').lang, '');
  assert.equal(first('```Python title="x"\npass\n```').lang, 'python');
});

test('fenced code: a fence left open runs to the end; a # inside is not a heading', () => {
  const tree = blocks('```sh\n# a comment\necho hi\n');
  assert.equal(tree.length, 1);
  assert.equal(tree[0].text, '# a comment\necho hi\n');
});

test('rules: three or more marks, with or without spaces', () => {
  assert.deepEqual(
    blocks('---\n\n***\n\n_ _ _\n').map((node) => node.type),
    ['rule', 'rule', 'rule'],
  );
  assert.deepEqual(
    blocks('Text\n\n---\n\nMore').map((node) => node.type),
    ['paragraph', 'rule', 'paragraph'],
  );
});

test('an image on a line of its own becomes a figure', () => {
  const figure = first('![The loop, drawn](media/loop.webp "One turn of it")');
  assert.deepEqual(figure, { type: 'figure', src: 'media/loop.webp', alt: 'The loop, drawn', title: 'One turn of it' });
  const within = first('Text ![icon](a.png) text', plain);
  assert.equal(within.type, 'paragraph');
  assert.deepEqual(within.children[1], { type: 'image', src: 'a.png', alt: 'icon', title: '' });
});

// ---------- inline ----------

test('emphasis and strong, alone and nested', () => {
  assert.deepEqual(first('*a* and **b**', plain).children, [
    { type: 'em', children: [{ type: 'text', value: 'a' }] },
    { type: 'text', value: ' and ' },
    { type: 'strong', children: [{ type: 'text', value: 'b' }] },
  ]);
  assert.deepEqual(first('**bold *and em* bold**', plain).children, [
    {
      type: 'strong',
      children: [
        { type: 'text', value: 'bold ' },
        { type: 'em', children: [{ type: 'text', value: 'and em' }] },
        { type: 'text', value: ' bold' },
      ],
    },
  ]);
  assert.deepEqual(first('***both***', plain).children, [
    { type: 'em', children: [{ type: 'strong', children: [{ type: 'text', value: 'both' }] }] },
  ]);
  assert.deepEqual(first('_under_ and __score__', plain).children.map((node) => node.type), ['em', 'text', 'strong']);
});

test('emphasis: marks that are not emphasis stay as typed', () => {
  assert.equal(plainText(first('snake_case_name and 2 * 3 * 4', plain)), 'snake_case_name and 2 * 3 * 4');
  assert.deepEqual(types(first('snake_case_name and 2 * 3 * 4', plain)), new Set(['paragraph', 'text']));
  assert.equal(plainText(first('an *unclosed mark', plain)), 'an *unclosed mark');
});

test('inline code: kept exactly, including marks and backticks', () => {
  assert.deepEqual(first('Run `npm test -- --watch` now', plain).children[1], { type: 'code', value: 'npm test -- --watch' });
  assert.deepEqual(first('``a ` b``', plain).children[0], { type: 'code', value: 'a ` b' });
  assert.deepEqual(first('`*not em*`', plain).children, [{ type: 'code', value: '*not em*' }]);
  assert.equal(plainText(first('a ` lone tick', plain)), 'a ` lone tick');
});

test('links: inline, with a title, with brackets inside, and angle-bracket autolinks', () => {
  assert.deepEqual(first('[the site](https://example.com "Example")', plain).children[0], {
    type: 'link',
    href: 'https://example.com',
    title: 'Example',
    children: [{ type: 'text', value: 'the site' }],
  });
  const emphasised = first('[a *fine* link](https://example.com/a_(b))', plain).children[0];
  assert.equal(emphasised.href, 'https://example.com/a_(b)');
  assert.equal(emphasised.children[1].type, 'em');
  const auto = first('See <https://example.com/x>.', plain).children[1];
  assert.equal(auto.type, 'link');
  assert.equal(auto.href, 'https://example.com/x');
  assert.equal(plainText(first('[not a link] and [also not](', plain)), '[not a link] and [also not](');
});

test('links: reference style, defined anywhere in the file', () => {
  const tree = blocks('Read [the essay][one], or [two].\n\n[one]: https://example.com/1 "First"\n[two]: <https://example.com/2>\n', plain);
  assert.equal(tree.length, 1);
  const links = tree[0].children.filter((node) => node.type === 'link');
  assert.deepEqual(
    links.map((link) => [link.href, link.title]),
    [
      ['https://example.com/1', 'First'],
      ['https://example.com/2', ''],
    ],
  );
});

test('escapes and entities', () => {
  assert.equal(plainText(first('\\*not em\\* and \\[not a link\\](x)', plain)), '*not em* and [not a link](x)');
  assert.equal(plainText(first('AT&amp;T &lt;tag&gt; &#169; &#x2014; &unknown; & alone', plain)), 'AT&T <tag> \u00a9 \u2014 &unknown; & alone');
});

// ---------- footnotes ----------

test('footnotes: numbered in the order they are cited, wherever they are defined', () => {
  const tree = parseMarkdown('First[^b] and second[^a].\n\n[^a]: The second note.\n[^b]: The first note,\n    on two lines.\n', plain);
  const marks = tree.children[0].children.filter((node) => node.type === 'footnoteRef');
  assert.deepEqual(
    marks.map((mark) => [mark.id, mark.number]),
    [
      ['b', 1],
      ['a', 2],
    ],
  );
  assert.deepEqual(
    tree.footnotes.map((note) => [note.id, note.number, plainText(note.children)]),
    [
      ['b', 1, 'The first note, on two lines.'],
      ['a', 2, 'The second note.'],
    ],
  );
  assert.equal(tree.children.length, 1, 'the definitions are not left in the text');
});

test('footnotes: cited twice, never cited, and never defined', () => {
  const tree = parseMarkdown('One[^n] two[^n] three[^missing].\n\n[^n]: Note.\n[^unused]: Never cited.\n', plain);
  const marks = tree.children[0].children.filter((node) => node.type === 'footnoteRef');
  assert.deepEqual(
    marks.map((mark) => [mark.number, mark.use]),
    [
      [1, 1],
      [1, 2],
    ],
  );
  assert.equal(tree.footnotes.length, 1);
  assert.equal(tree.footnotes[0].uses, 2);
  assert.match(plainText(tree.children[0]), /\[\^missing\]/);
});

test('footnotes: a definition inside a code fence is code', () => {
  const tree = parseMarkdown('```\n[^a]: not a note\n```\n');
  assert.equal(tree.children[0].text, '[^a]: not a note');
  assert.equal(tree.footnotes.length, 0);
});

// ---------- HTML is text ----------

test('raw HTML is never passed through: there is no node for it', () => {
  const source = [
    '<script>alert("x")</script>',
    '',
    'A <b>bold</b> word and an <img src=x onerror=alert(1)> tag.',
    '',
    '<div class="box">',
    'inside',
    '</div>',
    '',
    '<!-- a comment -->',
  ].join('\n');
  const tree = parseMarkdown(source, plain);
  assert.deepEqual(types(tree), new Set(['root', 'paragraph', 'text']));
  const text = plainText(tree);
  assert.ok(text.includes('<script>alert("x")</script>'));
  assert.ok(text.includes('<b>bold</b>'));
  assert.ok(text.includes('<img src=x onerror=alert(1)>'));
  assert.ok(text.includes('<div class="box">'));
  assert.ok(text.includes('<!-- a comment -->'));
});

test('the tree is plain data: it survives a trip through JSON unchanged', () => {
  const tree = parseMarkdown('# T\n\nA *b* [c](https://d.e) `f`[^g].\n\n- h\n\n> i\n\n```js\nj\n```\n\n![k](l.png)\n\n---\n\n[^g]: m\n');
  assert.deepEqual(JSON.parse(JSON.stringify(tree)), tree);
  assert.deepEqual(
    types(tree),
    new Set(['root', 'heading', 'paragraph', 'text', 'em', 'link', 'code', 'footnoteRef', 'list', 'quote', 'figure', 'rule']),
  );
});

test('link targets: web and mail links pass, every other scheme loses its address', () => {
  assert.deepEqual(linkTarget('https://example.com'), { href: 'https://example.com', kind: 'external' });
  assert.deepEqual(linkTarget('mailto:a@example.com'), { href: 'mailto:a@example.com', kind: 'mail' });
  assert.deepEqual(linkTarget('#/factory'), { href: '#/factory', kind: 'internal' });
  assert.deepEqual(linkTarget('media/a.png'), { href: 'media/a.png', kind: 'internal' });
  assert.equal(linkTarget('javascript:alert(1)').href, '');
  assert.equal(linkTarget(' JaVaScRiPt:alert(1)').href, '');
  assert.equal(linkTarget('java\tscript:alert(1)').href, '');
  assert.equal(linkTarget('data:text/html,<script>alert(1)</script>').href, '');
  assert.equal(linkTarget('vbscript:x').kind, 'blocked');
  assert.equal(linkTarget('').kind, 'none');
});

// ---------- typeset punctuation ----------

test('smart punctuation: quotes, apostrophes, dashes and ellipses', () => {
  assert.equal(plainText(first('"Quoted," she said. It\'s \'fine\'.')), '\u201cQuoted,\u201d she said. It\u2019s \u2018fine\u2019.');
  assert.equal(plainText(first('1990--2026, and then --- nothing... at all')), '1990\u20132026, and then \u2014 nothing\u2026 at all');
  assert.equal(plainText(first("the '90s")), 'the \u201990s');
});

test('smart punctuation: quotes close correctly round emphasis, code and links', () => {
  assert.equal(plainText(first('"*emphasis*" and "`code`" and "[a link](https://e.x)"')), '\u201cemphasis\u201d and \u201ccode\u201d and \u201ca link\u201d');
});

test('smart punctuation: code, flags and addresses are left alone', () => {
  const paragraph = first('Run `a -- "b"` with --verbose at "https://example.com/a--b".');
  assert.equal(paragraph.children[1].value, 'a -- "b"');
  assert.ok(plainText(paragraph).includes('--verbose'));
  assert.ok(plainText(paragraph).includes('\u201chttps://example.com/a--b\u201d'));
  assert.equal(first('```\n"x" -- y...\n```').text, '"x" -- y...');
  assert.equal(first('[x](https://example.com/a--b "t")').children[0].href, 'https://example.com/a--b');
  assert.equal(plainText(first('"x" -- y...', plain)), '"x" -- y...');
});

test('smarten: the same treatment for a title', () => {
  assert.equal(smarten('The gate\'s "difference" -- a note'), 'The gate\u2019s \u201cdifference\u201d \u2013 a note');
});

// ---------- measures ----------

test('slugify: ids from headings', () => {
  assert.equal(slugify('What a Loop Is, Exactly'), 'what-a-loop-is-exactly');
  assert.equal(slugify('  Déjà vu: it\u2019s back  '), 'deja-vu-its-back');
  assert.equal(slugify('!!!'), '');
});

test('words and reading time', () => {
  assert.equal(countWords('One two three.'), 3);
  assert.equal(countWords('A [link](https://example.com/a/b/c) and `code` here'), 5);
  assert.equal(countWords('Text[^1] here.\n\n[^1]: A note.\n'), 4);
  assert.equal(countWords('state-of-the-art isn\u2019t 3.5 words'), 4);
  assert.equal(countWords(''), 0);
  assert.equal(readingMinutes(0), 1);
  assert.equal(readingMinutes(230), 1);
  assert.equal(readingMinutes(1200), 5);
});

// ---------- front matter that only looks quoted, or only looks like a list ----------

test('front matter: a value that opens and ends with a quote mark is not always one quoted value', () => {
  const { data } = parseFrontMatter(
    [
      '---',
      'title: "Repetition" and "difference"',
      'summary: "Done" is a decision, not a "state"',
      "aside: 'Tis the season for 'loops'",
      'open: "never closed',
      'empty: ""',
      'plain: "A \\"quoted\\" title"',
      "single: 'It''s fine'",
      'path: "C:\\\\temp"',
      '---',
    ].join('\n'),
  );
  assert.equal(data.title, '"Repetition" and "difference"');
  assert.equal(data.summary, '"Done" is a decision, not a "state"');
  assert.equal(data.aside, "'Tis the season for 'loops'");
  assert.equal(data.open, '"never closed');
  assert.equal(data.empty, '');
  assert.equal(data.plain, 'A "quoted" title');
  assert.equal(data.single, "It's fine");
  assert.equal(data.path, 'C:\\temp');
  assert.equal(smarten(data.title), '\u201cRepetition\u201d and \u201cdifference\u201d');
});

test('front matter: brackets round part of a line do not make it a list', () => {
  const { data } = parseFrontMatter(
    ['---', 'title: [WIP] The gate [draft]', 'summary: [Part 2] of the series', 'tags: [harnesses, "loops [again]", philosophy]', 'steers: []', 'nested: [[a]]', '---'].join('\n'),
  );
  assert.equal(data.title, '[WIP] The gate [draft]');
  assert.equal(data.summary, '[Part 2] of the series');
  assert.deepEqual(data.tags, ['harnesses', 'loops [again]', 'philosophy']);
  assert.deepEqual(data.steers, []);
  assert.equal(data.nested, '[[a]]');
});

// ---------- titles on links and pictures ----------

test('titles: a quote mark escaped inside a title does not end it', () => {
  const figure = first('![The loop](media/loop.webp "The \\"gate\\" in action")', plain);
  assert.deepEqual(figure, { type: 'figure', src: 'media/loop.webp', alt: 'The loop', title: 'The "gate" in action' });
  const link = first('[x](https://e.x "a \\"quoted\\" title") after', plain).children[0];
  assert.deepEqual([link.type, link.href, link.title], ['link', 'https://e.x', 'a "quoted" title']);
  assert.equal(first("[x](https://e.x 'it\\'s here')", plain).children[0].title, "it's here");
  assert.equal(first('[x](https://e.x (a \\(nested\\) one))', plain).children[0].title, 'a (nested) one');
  assert.equal(first('[x](https://e.x "back\\\\slash")', plain).children[0].title, 'back\\slash');
  // A title that never closes is still not a link.
  assert.equal(plainText(first('[x](https://e.x "open', plain)), '[x](https://e.x "open');
});

test('titles: a caption is typeset like the text round it', () => {
  assert.equal(first('![a](media/a.webp "The \\"gate\\" -- it\'s here...")').title, 'The \u201cgate\u201d \u2013 it\u2019s here\u2026');
  assert.equal(first('![a](media/a.webp "The \\"gate\\" -- it\'s here...")', plain).title, 'The "gate" -- it\'s here...');
  // A title on a link is an attribute, and is left as typed.
  assert.equal(first('[x](https://e.x "it\'s -- here")').children[0].title, "it's -- here");
});

// ---------- quotes inside quotes ----------

test('smart punctuation: a quotation that opens with another one', () => {
  assert.equal(smarten('"\'Hello,\' she said."'), '\u201c\u2018Hello,\u2019 she said.\u201d');
  assert.equal(smarten('\'"Hello," she said.\''), '\u2018\u201cHello,\u201d she said.\u2019');
  assert.equal(plainText(first('She wrote: "\'*Later*\' is a decision."')), 'She wrote: \u201c\u2018Later\u2019 is a decision.\u201d');
  assert.equal(smarten('("\'x\'")'), '(\u201c\u2018x\u2019\u201d)');
  // A pair with nothing in it still closes, and a year still takes an apostrophe.
  assert.equal(smarten('Set it to "" and move on.'), 'Set it to \u201c\u201d and move on.');
  assert.equal(smarten("An empty '' too."), 'An empty \u2018\u2019 too.');
  assert.equal(smarten('"\'90s kids," he said.'), '\u201c\u201990s kids,\u201d he said.');
});

// ---------- links, and the ids they jump to ----------

test('links in a document: a heading, a file beside it, a place on the site', () => {
  assert.deepEqual(documentLink('#the-gate'), { href: '', kind: 'anchor', id: 'the-gate' });
  assert.deepEqual(documentLink('#The%20Gate'), { href: '', kind: 'anchor', id: 'the-gate' });
  assert.deepEqual(documentLink('#Über-uns'), { href: '', kind: 'anchor', id: 'uber-uns' });
  assert.deepEqual(documentLink('#two-words-2'), { href: '', kind: 'anchor', id: 'two-words-2' });
  assert.deepEqual(documentLink('#%E0%A4%A'), { href: '', kind: 'anchor', id: 'e0-a4-a' });
  assert.deepEqual(documentLink('#'), { href: '', kind: 'anchor', id: '' });
  // An address on the site is not a heading.
  assert.deepEqual(documentLink('#/roof/what-a-loop-is-for'), { href: '#/roof/what-a-loop-is-for', kind: 'internal' });
  assert.deepEqual(documentLink('#/'), { href: '#/', kind: 'internal' });
  // Files that live beside the source and are not served under that name.
  for (const href of ['2026-12-28-what-a-loop-is-for.md', './2026-12-28-what-a-loop-is-for.md#the-gate', '../journal/notes.md', 'media/paper.pdf', './media/loop.webp', 'README.MD']) {
    assert.deepEqual(documentLink(href), { href, kind: 'file' }, href);
  }
  // Files the site does serve, and paths from its root, stay links.
  for (const href of ['feed.xml', 'resumes/a.pdf', '/portfolio3js/feed.xml', '/portfolio3js/notes.md', 'metrics.json?x=1']) {
    assert.deepEqual(documentLink(href), { href, kind: 'internal' }, href);
  }
  assert.deepEqual(documentLink('https://example.com/a.md'), { href: 'https://example.com/a.md', kind: 'external' });
  assert.equal(documentLink('javascript:alert(1)').kind, 'blocked');
  assert.equal(documentLink('').kind, 'none');
});

test('ids: a heading can never share one with a footnote, its marks or the notes heading', () => {
  const tree = parseMarkdown('## Notes\n\nText[^1] and again[^1] and[^b].\n\n## Note 1\n\n## Note 2\n\n## Mark 1 1\n\n## Mark 1 2\n\n[^1]: First.\n[^b]: Second.\n', plain);
  const prefix = 'note-a-post';
  const headings = tree.children.filter((node) => node.type === 'heading').map((node) => headingAnchor(prefix, node.id));
  assert.deepEqual(headings, ['note-a-post-notes', 'note-a-post-note-1', 'note-a-post-note-2', 'note-a-post-mark-1-1', 'note-a-post-mark-1-2']);
  const marks = tree.children[1].children.filter((node) => node.type === 'footnoteRef').map((node) => markAnchor(prefix, node.number, node.use));
  const notes = tree.footnotes.map((note) => noteAnchor(prefix, note.number));
  const ids = [...headings, ...marks, ...notes, notesAnchor(prefix)];
  assert.equal(marks.length, 3);
  assert.equal(notes.length, 2);
  assert.equal(new Set(ids).size, ids.length, `two parts share an id: ${ids.join(' ')}`);
  // A link to a heading lands on the heading, whatever the footnotes are called.
  assert.equal(headingAnchor(prefix, documentLink('#note-1').id), headings[1]);
  for (const id of [...marks, ...notes, notesAnchor(prefix)]) assert.match(id, /_/);
  for (const id of headings) assert.doesNotMatch(id, /_/);
});

// ---------- a long paragraph ----------

test('line breaks: trailing spaces are read the same in a paragraph of any length', () => {
  assert.deepEqual(first('one \ntwo', plain).children, [{ type: 'text', value: 'one two' }]);
  assert.deepEqual(
    first('one   \ntwo', plain).children.map((node) => node.type),
    ['text', 'break', 'text'],
  );
  assert.deepEqual(
    first('`code`  \nnext', plain).children.map((node) => node.type),
    ['code', 'break', 'text'],
  );
  // One paragraph of twenty thousand lines, typeset as a post is: read once,
  // not once for every line or every character in it.
  const started = performance.now();
  const long = first('The quick brown fox jumps over the lazy dog and keeps on running.\n'.repeat(20000));
  assert.ok(performance.now() - started < 3000, 'a long paragraph took more than three seconds');
  assert.equal(long.children.length, 1);
  assert.equal(long.children[0].value.length, 66 * 20000 - 1);
});
