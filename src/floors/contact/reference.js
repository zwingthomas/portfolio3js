// The words and rules of the contact reference, kept apart from its layout.
import { EXPRESS } from '../../building/spin.js';

export const TOPICS = [
  'Hiring',
  'Software factory engagement',
  'Traxii TestFlight',
  'Website hosting (Seventy7Seventy7)',
  'Elevator11',
  'Something else',
];

// Left-hand navigation, in the order the sections run down the page. `method`
// puts a verb badge beside the entry.
export const NAV_GROUPS = [
  {
    title: 'Start',
    items: [
      { id: 'intro', label: 'Introduction' },
      { id: 'lesson', label: 'How an API works' },
      { id: 'auth', label: 'Authentication' },
    ],
  },
  {
    title: 'Endpoints',
    items: [
      { id: 'post-contact', label: '/contact', method: 'POST' },
      { id: 'get-metrics', label: '/metrics  /feed.xml', method: 'GET' },
      { id: 'get-express', label: '/express', method: 'GET' },
      { id: 'get-profiles', label: '/linkedin  /github', method: 'GET' },
      { id: 'get-floors', label: '/floors', method: 'GET' },
    ],
  },
  {
    title: 'Notes',
    items: [
      { id: 'errors', label: 'Errors' },
      { id: 'limits', label: 'Rate limits' },
      { id: 'examples', label: 'Good first requests' },
    ],
  },
];

export const NAV = NAV_GROUPS.flatMap((group) => group.items);

export const PARAMS = [
  {
    name: 'name',
    type: 'string',
    required: true,
    text: 'Who is writing. A person, not a team alias.',
  },
  {
    name: 'email',
    type: 'string',
    required: true,
    text: 'An address I can reply to.',
  },
  {
    name: 'topic',
    type: 'enum',
    required: false,
    text: 'What the request is about. It goes on the first line of the message I receive.',
    values: TOPICS,
  },
  {
    name: 'message',
    type: 'string',
    required: true,
    text: 'The request itself, in plain text.',
  },
];

// The failures the endpoint can report. The messages are the ones the mail
// helper throws, word for word; `test` recognises each from its text and
// `field` names the input to send the visitor back to.
export const ERRORS = [
  {
    status: 400,
    title: 'Bad Request',
    code: 'name_required',
    when: 'The name is blank.',
    message: 'Add your name so I know who is writing.',
    field: 'name',
    test: /\byour name\b/i,
  },
  {
    status: 422,
    title: 'Unprocessable Entity',
    code: 'email_invalid',
    when: 'The email is blank, or is missing the @ or the ending after the dot.',
    message: 'That email address does not look complete.',
    field: 'email',
    test: /email address/i,
  },
  {
    status: 400,
    title: 'Bad Request',
    code: 'message_required',
    when: 'The message is blank.',
    message: 'The message is empty.',
    field: 'message',
    test: /message is empty/i,
  },
  {
    status: 503,
    title: 'Service Unavailable',
    code: 'mail_unconfigured',
    when: 'This copy of the site was built without its mail keys.',
    message: 'The mail service is not configured on this build. LinkedIn will reach me.',
    field: null,
    test: /not configured/i,
  },
  {
    status: 502,
    title: 'Bad Gateway',
    code: 'relay_failed',
    when: 'The mail relay refused the message or could not be reached.',
    message: 'The message did not go through. Try again, or reach me on LinkedIn.',
    field: null,
    test: /did not go through/i,
  },
];

const UNKNOWN_ERROR = {
  status: 400,
  title: 'Bad Request',
  code: 'request_rejected',
  field: null,
};

export function classifyError(message) {
  const text = String(message || '');
  return ERRORS.find((entry) => entry.test.test(text)) ?? UNKNOWN_ERROR;
}

// The request as it would be written down. Only what the visitor has actually
// entered goes in: an untouched field is left out, never filled with a default.
export function buildRequest({ name, email, topic, message }) {
  const body = {};
  const clean = (value) => String(value || '').trim();
  if (clean(name)) body.name = clean(name);
  if (clean(email)) body.email = clean(email);
  if (clean(topic)) body.topic = clean(topic);
  if (clean(message)) body.message = clean(message);
  return body;
}

export function requestJson(body) {
  return JSON.stringify(body, null, 2);
}

export function curlLine(body) {
  const json = JSON.stringify(body).replace(/'/g, "'\\''");
  return ['curl -X POST /contact \\', "  -H 'Content-Type: application/json' \\", `  -d '${json}'`].join('\n');
}

export function successBody(body, result) {
  const reply = {
    accepted: true,
    from: body.name ?? null,
    topic: body.topic ?? null,
    characters: (body.message || '').length,
  };
  if (result && result.dryRun) reply.dry_run = true;
  return reply;
}

// Splits JSON text into coloured runs: keys, strings, numbers, literals and
// punctuation. Anything it does not recognise passes through as plain text.
const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)|([{}[\],])/g;

export function tokenizeJson(text) {
  const tokens = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    if (match.index > last) tokens.push({ kind: 'plain', text: text.slice(last, match.index) });
    if (match[1] !== undefined) {
      tokens.push({ kind: match[2] ? 'key' : 'string', text: match[1] });
      if (match[2]) tokens.push({ kind: 'punct', text: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ kind: 'literal', text: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ kind: 'number', text: match[4] });
    } else {
      tokens.push({ kind: 'punct', text: match[5] });
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) tokens.push({ kind: 'plain', text: text.slice(last) });
  return tokens;
}

// Three requests worth copying. Square brackets mark what to replace.
export const EXAMPLES = [
  {
    id: 'hiring',
    title: 'A role you are hiring for',
    topic: 'Hiring',
    message:
      'We are hiring a [role] at [company]. The job description is here: [link].\n\nThe thing I most want to know is [question].',
  },
  {
    id: 'factory',
    title: 'A software factory of your own',
    topic: 'Software factory engagement',
    message:
      'We want agents doing real work in [codebase or team]. Today a change gets from idea to production like this: [two lines].\n\nWhat would a seed package for us need to cover?',
  },
  {
    id: 'testflight',
    title: 'A Traxii test build',
    topic: 'Traxii TestFlight',
    message:
      'Please add me to the Traxii test builds. The email on this request is where the invitation should go.\n\nI am on [iPhone or Android phone, and its OS version].',
  },
];

// ---------- GET /express ----------
//
// The express service is the one stop that is not on a floor. This page only
// documents it, and every number in the write-up is read from the rule the
// elevator itself enforces, so the two cannot drift apart.

const seconds = (ms) => `${ms / 1000} ${ms === 1000 ? 'second' : 'seconds'}`;

// One slice of the spin: the elevator checks the pace slice by slice.
const SLICE = `${EXPRESS.window / EXPRESS.slices / 1000} s`;

export const EXPRESS_PARAMS = [
  {
    name: 'turns',
    type: 'integer',
    value: String(EXPRESS.turns),
    text: 'Full turns of the lever.',
  },
  {
    name: 'within',
    type: 'duration',
    value: seconds(EXPRESS.window),
    text: `All ${EXPRESS.turns} turns have to fit inside ${seconds(EXPRESS.window)}.`,
  },
  {
    name: 'direction',
    type: 'enum',
    value: 'one way',
    text: 'Either way round, but only one. Reversing the lever starts the count again.',
  },
  {
    name: 'pace',
    type: 'number',
    value: `${EXPRESS.sliceFloor} turn per ${SLICE}`,
    text: `No easing off. Each ${SLICE} of the spin has to carry at least ${EXPRESS.sliceFloor} of a turn, so one hard flick that coasts does not count.`,
  },
];

// What the lever answers. Only the first is a success.
export const EXPRESS_RESPONSES = [
  {
    status: 200,
    title: 'OK',
    ok: true,
    text: 'The cab offers the express service: the résumé desk.',
  },
  {
    status: 408,
    title: 'Request Timeout',
    ok: false,
    text: `Turned too slowly. ${EXPRESS.turns} turns took longer than ${seconds(EXPRESS.window)}.`,
  },
  {
    status: 409,
    title: 'Conflict',
    ok: false,
    text: 'Changed direction part of the way. The count starts over.',
  },
  {
    status: 412,
    title: 'Precondition Failed',
    ok: false,
    text: `Eased off. One ${SLICE} stretch carried less than ${EXPRESS.sliceFloor} of a turn.`,
  },
  {
    status: 404,
    title: 'Not Found',
    ok: false,
    text: 'Looked for it on a floor. It is not on one.',
  },
];

// The same request, for a visitor without a pointer.
export const EXPRESS_KEYS = {
  presses: EXPRESS.presses,
  within: seconds(EXPRESS.pressWindow),
};

// The request as it would look on the wire, if a lever spoke HTTP.
export const EXPRESS_REQUEST = [
  ['X-Lever-Turns', String(EXPRESS.turns)],
  ['X-Lever-Within', seconds(EXPRESS.window)],
  ['X-Lever-Direction', 'one way'],
  ['X-Lever-Pace', `${EXPRESS.sliceFloor} turn per ${SLICE}, or better`],
];
