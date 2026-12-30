// Whether a string is shaped like an email address someone could be answered
// at. It is kept apart from email.js so it can be tested without a browser.
//
// Not the whole of the standard: just enough to catch what people actually
// paste by mistake, such as a full stop or a comma carried along from the end
// of a sentence, a doubled dot, or the angle brackets a mail program puts
// round an address.
const EMAIL_SHAPE = /^[^\s@<>(),;:"]+@(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,}$/u;

export function looksLikeEmail(value) {
  const text = String(value || '').trim();
  if (text.includes('..')) return false;
  return EMAIL_SHAPE.test(text);
}
