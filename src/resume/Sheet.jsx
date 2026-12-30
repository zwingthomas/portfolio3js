import { PROFILE } from '../content/profile.js';
import { EDUCATION_LINES } from '../content/resumes.js';

// One résumé, as a sheet of paper. The same markup is what prints: the Print
// button and the PDFs in public/resumes/ both come from this component through
// the print rules in desk.css.
//
// The two empty `data-slot` spans are for a private copy: the PDF script can
// fill in a phone number and an address that are never part of the site.
export default function Sheet({ resume }) {
  const headline = resume.headline.split(/\s+\|\s+/);
  return (
    <article className="sheet" data-resume={resume.id} aria-label={`Résumé: ${headline[0]}`}>
      <header className="sheet-head">
        <h2 className="sheet-name">{PROFILE.name}</h2>
        <p className="sheet-headline">
          {headline.map((part, index) => (
            <span key={part}>
              {index > 0 && <i aria-hidden="true"> | </i>}
              {part}
            </span>
          ))}
        </p>
        <p className="sheet-contact">
          <span>
            {PROFILE.location} ({PROFILE.timezone})
          </span>
          <span data-slot="phone" />
          <span data-slot="email" />
          <a href={PROFILE.linkedin} target="_blank" rel="noreferrer">
            {PROFILE.linkedinLabel}
          </a>
          <a href={PROFILE.github} target="_blank" rel="noreferrer">
            {PROFILE.githubLabel}
          </a>
          <a href={PROFILE.site} target="_blank" rel="noreferrer">
            {PROFILE.siteLabel}
          </a>
        </p>
      </header>

      <section className="sheet-section">
        <h3>Professional summary</h3>
        <p className="sheet-summary">{resume.summary}</p>
      </section>

      <section className="sheet-section">
        <h3>Technical skills</h3>
        <dl className="sheet-skills">
          {resume.skills.map(([label, items]) => (
            <div key={label}>
              <dt>{label}:</dt>
              <dd>{items}</dd>
            </div>
          ))}
        </dl>
      </section>

      {resume.sections.map((section) => (
        <section className="sheet-section" key={section.title}>
          <h3>{section.title}</h3>
          {section.entries.map((item) => (
            <div className="sheet-entry" key={item.id}>
              <div className="sheet-entry-head">
                <p className="sheet-org">
                  <strong>{item.org}</strong>
                  {item.title && (
                    <>
                      <i aria-hidden="true"> | </i>
                      <span>{item.title}</span>
                    </>
                  )}
                </p>
                {item.dates && <p className="sheet-dates">{item.dates}</p>}
              </div>
              {item.context && <p className="sheet-context">{item.context}</p>}
              <ul>
                {item.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}

      <section className="sheet-section">
        <h3>Education &amp; certification</h3>
        <ul className="sheet-plain">
          {EDUCATION_LINES.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </article>
  );
}
