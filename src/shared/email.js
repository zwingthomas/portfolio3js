import { looksLikeEmail } from './emailShape.js';

// Every form in the building (the contact floor, the TestFlight request, the
// "email me about this role" link on the résumé desk) goes through here, to the
// EmailJS template the old site already used. Nothing shows an address.

const SERVICE = import.meta.env.VITE_CONTACT_SERVICE_ID;
const TEMPLATE = import.meta.env.VITE_CONTACT_TEMPLATE_ID;
const PUBLIC_KEY = import.meta.env.VITE_CONTACT_PUBLIC_KEY;
const RECIPIENT = import.meta.env.VITE_CONTACT_TO_EMAIL || 'zwingthomas@gmail.com';

export const mailConfigured = Boolean(SERVICE && TEMPLATE && PUBLIC_KEY);

// A development server never sends real mail unless it is asked to. Set
// VITE_MAIL_LIVE=1 to test real delivery from `npm run dev`.
export const mailLive = import.meta.env.PROD || import.meta.env.VITE_MAIL_LIVE === '1';

export { looksLikeEmail };

// The mail library, once it has been fetched (see sendMail).
let mailer = null;

// Sends one message. `subject` is put on the first line of the body, since the
// template has no subject field of its own. `trap` is a honeypot field: a real
// visitor never fills it in, so a filled one is dropped and reported as sent.
//
// Resolves to { ok: true, dryRun } or rejects with an Error whose message can
// be shown to the visitor.
export async function sendMail({ name, email, subject, message, trap }) {
  if (trap) return { ok: true, dryRun: true };
  const fromName = String(name || '').trim();
  const fromEmail = String(email || '').trim();
  const body = String(message || '').trim();
  if (!fromName) throw new Error('Add your name so I know who is writing.');
  if (!looksLikeEmail(fromEmail)) throw new Error('That email address does not look complete.');
  if (!body) throw new Error('The message is empty.');
  const text = subject ? `[${subject}]\n\n${body}` : body;

  if (!mailLive) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    console.info('[mail] dry run, nothing was sent', { name: fromName, subject, length: text.length });
    return { ok: true, dryRun: true };
  }
  if (!mailConfigured) {
    throw new Error('The mail service is not configured on this build. LinkedIn will reach me.');
  }
  try {
    // The library is fetched when a message is really being sent, and inside
    // this `try`. It reads the browser's storage as it loads, and that throws
    // for a visitor who has site data blocked: fetched with the floor, that
    // would cost them the whole floor and not just this message.
    if (!mailer) {
      const loaded = (await import('@emailjs/browser')).default;
      loaded.init(PUBLIC_KEY);
      mailer = loaded;
    }
    await mailer.send(SERVICE, TEMPLATE, {
      from_name: fromName,
      to_name: 'Thomas',
      from_email: fromEmail,
      to_email: RECIPIENT,
      message: text,
    });
  } catch {
    throw new Error('The message did not go through. Try again, or reach me on LinkedIn.');
  }
  return { ok: true, dryRun: false };
}
