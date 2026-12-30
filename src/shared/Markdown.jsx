import Code from './Code.jsx';
import { documentLink, headingAnchor, markAnchor, noteAnchor, notesAnchor } from './markdown.js';

// Draws the tree that markdown.js reads, as React elements. Nothing is ever
// set as HTML: every piece of a post's text goes in as a text node, so a tag
// typed into a post can only be read, never run.
//
//   <Markdown tree={parseMarkdown(text)} images={resolveImage} prefix="a-title" here="#/roof/a-title" />
//
//   images  (src) => { src, width, height } | null. A picture that does not
//           resolve is replaced by its description.
//   links   optional: (href) => an address, or nothing. Asked about a link to
//           a file beside the document ("another-note.md"), which the site
//           does not serve under that name; the floor answers with where that
//           document is on the site. Unanswered, such a link goes to the
//           picture if `images` knows the file, and is plain text if not.
//   prefix  starts every id on the page (headings, notes), so two documents
//           can share one.
//   here    this page's own address. A link to a heading ("#the-gate") and
//           the marks that jump between a footnote and its place in the text
//           are links to it, so opening one in a new tab lands on the same
//           page, and none of them is read as an address elsewhere on the site.
//
// The classes are plain (`md`, `md-figure`, `md-notes` …) and unstyled here: the
// floor that shows a document dresses it. Code blocks are the shared <Code>.

function jump(event, id) {
  const node = document.getElementById(id);
  if (!node) return;
  event.preventDefault();
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  node.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  node.focus({ preventScroll: true });
}

function Back() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false">
      <path d="M12.5 12V8.5a3 3 0 0 0-3-3H3.6M6.4 2.8 3.5 5.5l2.9 2.7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Picture({ node, context, block }) {
  const found = context.images ? context.images(node.src) : null;
  if (!found) {
    // The author sees what is missing; a reader still gets the description.
    return <span className="md-missing">{node.alt ? `Picture: ${node.alt}` : 'A picture that could not be found.'}</span>;
  }
  return (
    <img
      className={block ? undefined : 'md-inline-image'}
      src={found.src}
      alt={node.alt}
      width={found.width || undefined}
      height={found.height || undefined}
      loading="lazy"
      decoding="async"
    />
  );
}

function inline(nodes, context) {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text':
        return node.value;
      case 'em':
        return <em key={index}>{inline(node.children, context)}</em>;
      case 'strong':
        return <strong key={index}>{inline(node.children, context)}</strong>;
      case 'code':
        return <code key={index}>{node.value}</code>;
      case 'break':
        return <br key={index} />;
      case 'image':
        return <Picture key={index} node={node} context={context} />;
      case 'link': {
        const target = documentLink(node.href);
        if (target.kind === 'anchor') {
          // A heading further up or down this page: the jump a footnote makes.
          const heading = headingAnchor(context.prefix, target.id);
          return (
            <a key={index} href={context.here} title={node.title || undefined} onClick={(event) => jump(event, heading)}>
              {inline(node.children, context)}
            </a>
          );
        }
        const outward = target.kind === 'external';
        let href = target.href;
        let apart = outward;
        if (target.kind === 'file') {
          // Another document the floor knows the place of; failing that a
          // picture's own file, which opens beside the page, not instead of it.
          const known = context.links ? context.links(target.href) : null;
          const picture = !known && context.images ? context.images(target.href) : null;
          href = known || (picture ? picture.src : '');
          apart = Boolean(picture);
        }
        if (!href) return <span key={index}>{inline(node.children, context)}</span>;
        return (
          <a
            key={index}
            href={href}
            title={node.title || undefined}
            target={apart ? '_blank' : undefined}
            rel={apart ? 'noreferrer' : undefined}
            data-outward={outward || undefined}
          >
            {inline(node.children, context)}
          </a>
        );
      }
      case 'footnoteRef': {
        const note = noteAnchor(context.prefix, node.number);
        return (
          <sup key={index} className="md-noteref">
            <a
              id={markAnchor(context.prefix, node.number, node.use)}
              href={context.here}
              role="doc-noteref"
              aria-label={`Note ${node.number}`}
              onClick={(event) => jump(event, note)}
            >
              {node.number}
            </a>
          </sup>
        );
      }
      default:
        return null;
    }
  });
}

function blocks(nodes, context) {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'heading': {
        const Tag = `h${Math.max(2, Math.min(6, node.level + context.shift))}`;
        // It can be jumped to from a link in the text, so it can take focus.
        return (
          <Tag key={index} id={headingAnchor(context.prefix, node.id)} tabIndex={-1}>
            {inline(node.children, context)}
          </Tag>
        );
      }
      case 'paragraph':
        return <p key={index}>{inline(node.children, context)}</p>;
      case 'list': {
        const Tag = node.ordered ? 'ol' : 'ul';
        return (
          <Tag key={index} start={node.ordered && node.start !== 1 ? node.start : undefined}>
            {node.items.map((item, at) => (
              <li key={at}>
                {/* In a tight list an item's text is not a paragraph of its own. */}
                {node.tight
                  ? item.children.map((child, inner) =>
                      child.type === 'paragraph' ? (
                        <span key={inner} className="md-item">
                          {inline(child.children, context)}
                        </span>
                      ) : (
                        blocks([child], context)
                      ),
                    )
                  : blocks(item.children, context)}
              </li>
            ))}
          </Tag>
        );
      }
      case 'quote':
        return <blockquote key={index}>{blocks(node.children, context)}</blockquote>;
      case 'code':
        return (
          <Code key={index} className="md-code" title={node.lang || 'text'} copy>
            {node.text}
          </Code>
        );
      case 'figure':
        return (
          <figure key={index} className="md-figure">
            <Picture node={node} context={context} block />
            {node.title && <figcaption>{node.title}</figcaption>}
          </figure>
        );
      case 'rule':
        return <hr key={index} />;
      default:
        return null;
    }
  });
}

// The shallowest heading a post uses is drawn as an h2, whichever mark the
// author reached for, because the page's own title is the h1.
function shallowest(nodes, found = 7) {
  let least = found;
  for (const node of nodes) {
    if (node.type === 'heading') least = Math.min(least, node.level);
    else if (node.type === 'quote') least = shallowest(node.children, least);
    else if (node.type === 'list') for (const item of node.items) least = shallowest(item.children, least);
  }
  return least;
}

export default function Markdown({ tree, images, links, prefix = 'md', here = '#', className = '', notesTitle = 'Notes' }) {
  const top = shallowest(tree.children);
  const context = { images, links, prefix, here, shift: top > 6 ? 0 : 2 - top };
  return (
    <div className={`md ${className}`}>
      {blocks(tree.children, context)}
      {tree.footnotes.length > 0 && (
        <section className="md-notes" role="doc-endnotes" aria-labelledby={notesAnchor(prefix)}>
          <h2 id={notesAnchor(prefix)}>{notesTitle}</h2>
          <ol>
            {tree.footnotes.map((note) => (
              <li key={note.id} id={noteAnchor(prefix, note.number)} tabIndex={-1}>
                <div className="md-note">{blocks(note.children, context)}</div>
                <span className="md-notebacks">
                  {Array.from({ length: note.uses }, (unused, use) => (
                    <a
                      key={use}
                      className="md-noteback"
                      href={here}
                      role="doc-backlink"
                      aria-label={note.uses > 1 ? `Back to the text, mention ${use + 1} of note ${note.number}` : `Back to the text, from note ${note.number}`}
                      onClick={(event) => jump(event, markAnchor(prefix, note.number, use + 1))}
                    >
                      <Back />
                    </a>
                  ))}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
