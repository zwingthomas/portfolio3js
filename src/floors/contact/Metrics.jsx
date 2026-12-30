import { useCallback, useEffect, useRef, useState } from 'react';
import { TabPanel, Tabs } from '../../shared/Tabs.jsx';
import { FEEDS, FETCH, POLL, absent, ask, localPath, publicUrl, read, scrapeJob, size, tokenize } from './metrics.js';
import { CodeScroll, Json, Method, Pane } from './parts.jsx';

// GET /metrics.json, /metrics.prom and /feed.xml: the site's own numbers, which
// the build measures and writes beside the page on every deploy. The console
// here is a real client: it fetches the files this copy of the site is serving
// and shows what came back, including nothing, when a build has not written
// them.

const TABS = FEEDS.map((entry) => ({ id: entry.id, label: entry.file }));
const SCRAPE = scrapeJob();
const FEED_URL = publicUrl('feed.xml');
const MOST = 12; // rows of a response listed before "and so many more"

function Body({ kind, text }) {
  if (kind === 'json') return <Json text={text} />;
  return tokenize(kind, text).map((token, index) => (
    <span key={index} className={`tok-${token.kind}`}>
      {token.text}
    </span>
  ));
}

// A sentence that may name a field between backticks.
function Note({ text }) {
  return text.split('`').map((part, index) => (index % 2 ? <code key={index}>{part}</code> : part));
}

// A sample to copy, with its comment lines set back.
function Sample({ text }) {
  return text.split('\n').map((line, index) => (
    <span key={index} className={/^\s*(#|\/\/)/.test(line) ? 'tok-comment' : undefined}>
      {line}
      {'\n'}
    </span>
  ));
}

export default function Metrics({ active, sectionRef }) {
  const [current, setCurrent] = useState(FEEDS[0].id);
  const [answers, setAnswers] = useState({});
  const alive = useRef(true);
  const serial = useRef(0);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // The files being asked for right now: one request a file at a time, so a
  // second press of Send while the first is out does not ask twice.
  const asked = useRef(new Set());

  const send = useCallback(async (entry) => {
    if (asked.current.has(entry.id)) return;
    asked.current.add(entry.id);
    serial.current += 1;
    const at = serial.current;
    setAnswers((all) => ({ ...all, [entry.id]: { state: 'asking' } }));
    try {
      const result = await ask(entry);
      asked.current.delete(entry.id);
      if (!alive.current) return;
      const body = result.found ? read(entry.kind, result.text) : {};
      setAnswers((all) => ({ ...all, [entry.id]: { state: 'answered', at, ...result, ...body } }));
    } catch {
      asked.current.delete(entry.id);
      if (!alive.current) return;
      setAnswers((all) => ({ ...all, [entry.id]: { state: 'failed', at } }));
    }
  }, []);

  const entry = FEEDS.find((feed) => feed.id === current) ?? FEEDS[0];
  const answer = answers[entry.id];

  // Each file is asked for once without being told to: the first as soon as
  // the visitor steps onto the floor, the others when their tab is opened. The
  // answer is then in place before anyone has scrolled this far, so the list
  // it fills in does not push the page about under a reader.
  useEffect(() => {
    if (active && !answer) send(entry);
  }, [active, answer, entry, send]);

  const asking = Boolean(answer && answer.state === 'asking');
  const answered = Boolean(answer && answer.state === 'answered');
  const found = answered && answer.found;
  const fields = found ? answer.fields : [];
  const spoken = asking
    ? `Asking for ${entry.file}.`
    : found
      ? `${answer.status} ${answer.reason}. ${entry.file}, ${size(answer.bytes)}.`
      : answered
        ? absent(answer, entry.file)
        : answer
          ? 'The request did not complete.'
          : '';

  return (
    <section
      className="api-section"
      ref={sectionRef}
      data-section="get-metrics"
      aria-labelledby="api-metrics"
    >
      <div className="api-split api-split-get">
        <div className="api-prose api-area-head">
          <h2 className="api-endpoint" id="api-metrics">
            <Method verb="GET" />
            <span>/metrics.json</span>
            <span>/metrics.prom</span>
            <span className="api-endpoint-and">and</span>
            <span>/feed.xml</span>
          </h2>
          <p className="api-lead">This site&rsquo;s own numbers, open to anyone.</p>
          <p>
            Everything in them is measured from the build: nothing is typed in by hand. They are rewritten on every
            deploy and stay as they are until the next one, so this is one snapshot per build and not a live stream.
            The console fetches the real files.
          </p>
        </div>

        <Pane
          title="Try it"
          badge={<Method verb="GET" />}
          copy={found ? answer.text : undefined}
          copyWhat="the response body"
          className="api-pane-get api-area-stack"
        >
          <Tabs
            label="The published files"
            tabs={TABS}
            current={entry.id}
            onSelect={(id) => setCurrent(id ?? TABS[0].id)}
            className="api-tabs"
          />
          <TabPanel id={entry.id}>
            <div className="api-get">
              <code className="api-get-path">{localPath(entry.file)}</code>
              {/* aria-disabled, not disabled: a button that goes dead while it has
                  the keyboard's focus would drop that focus to the top of the
                  page. A second press is turned away in `send`. */}
              <button type="button" className="api-button" onClick={() => send(entry)} aria-disabled={asking || undefined}>
                {asking ? 'Asking…' : answer ? 'Send again' : 'Send'}
              </button>
            </div>
            {answered ? (
              <div className="api-arrival" key={answer.at} data-ok={found ? 'true' : 'false'}>
                <p className="api-answer">
                  <span className="api-status" data-ok={found ? 'true' : 'false'}>
                    {answer.stray ? 'Not published' : `${answer.status} ${answer.reason}`.trim()}
                  </span>
                  {found && (
                    <span>
                      {size(answer.bytes)} in {answer.ms} ms
                    </span>
                  )}
                </p>
                {found && (
                  <>
                    <pre className="api-code api-code-head">
                      <code>
                        {answer.headers.map(([name, value]) => (
                          <span key={name}>
                            <span className="tok-key">{name}</span>
                            <span className="tok-punct">: </span>
                            <span className="tok-string">{value}</span>
                            {'\n'}
                          </span>
                        ))}
                      </code>
                    </pre>
                    <CodeScroll className="api-code-response" label={`The body of ${entry.file}`}>
                      <Body kind={entry.kind} text={answer.text} />
                    </CodeScroll>
                  </>
                )}
                <p className="api-pane-foot">
                  {found ? answer.broken || `${entry.what} ${answer.sum ? `Here: ${answer.sum}.` : ''}` : absent(answer, entry.file)}
                </p>
              </div>
            ) : (
              <p className="api-pane-empty">
                {asking
                  ? `Asking for ${entry.file}…`
                  : answer
                    ? 'The request did not complete. Check the connection and send it again.'
                    : `${entry.what} Send asks this site for it.`}
              </p>
            )}
          </TabPanel>
          <p className="sr-only" role="status">
            {spoken}
          </p>
        </Pane>

        <div className="api-prose api-area-params">
          <h3 className="api-sub">In this response</h3>
          {found && fields.length > 0 ? (
            <>
              <dl className="api-params">
                {fields.slice(0, MOST).map((field) => (
                  <div key={field.name}>
                    <dt>
                      <code>{field.name}</code>
                      <span className="api-type">{field.type}</span>
                      {field.value && <span className="api-peek">{field.value}</span>}
                    </dt>
                    {field.note && (
                      <dd>
                        <Note text={field.note} />
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
              {(fields.length > MOST || answer.more > 0) && (
                <p>And {Math.max(fields.length - MOST, 0) + (answer.more || 0)} more, in the response itself.</p>
              )}
            </>
          ) : (
            <p>
              {asking || !answer
                ? `Listed here as soon as ${entry.file} has answered.`
                : found
                  ? answer.broken || `${entry.file} answered, with nothing to list.`
                  : answered
                    ? `Nothing to list: ${entry.file} is not in this build.`
                    : 'Nothing to list: the request did not complete.'}
            </p>
          )}

          <h3 className="api-sub">Polling</h3>
          <p>
            The files change once per deploy and at no other time, so a slow poll is plenty, and it only needs to
            fetch what has changed.
          </p>
          <Pane title="curl" copy={POLL} copyWhat="the curl command">
            <pre className="api-code">
              <code>
                <Sample text={POLL} />
              </code>
            </pre>
          </Pane>
          <Pane title="fetch" copy={FETCH} copyWhat="the fetch snippet">
            <pre className="api-code">
              <code>
                <Sample text={FETCH} />
              </code>
            </pre>
          </Pane>

          <h3 className="api-sub">Subscribing</h3>
          <p>
            The feed goes into any feed reader, and gains an entry with each build. Prometheus takes a scrape job.{' '}
            <code>metrics.prom</code> and <code>metrics.txt</code> are the same file under two names; the job asks for
            the <code>.txt</code> one, which a static host serves as plain text.
          </p>
          <Pane title="Feed address" copy={FEED_URL} copyWhat="the feed's address">
            <pre className="api-code">
              <code>{FEED_URL}</code>
            </pre>
          </Pane>
          <Pane title="prometheus.yml" copy={SCRAPE} copyWhat="the scrape job">
            <pre className="api-code">
              <code>
                <Sample text={SCRAPE} />
              </code>
            </pre>
          </Pane>
        </div>

      </div>
    </section>
  );
}
