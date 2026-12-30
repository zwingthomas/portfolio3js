// What the TestFlight request form holds, and the message it becomes. Kept
// apart from the form itself so that the floor can hold on to a half-written
// request while the visitor looks at another tab, and so that both can be
// checked without a browser.

// The longest answer each field takes. A request is a short note, and the
// limits keep a pasted essay from being sent as one.
export const LIMIT = { name: 120, email: 254, device: 120, why: 1000 };

// A request nobody has started. It holds what a visitor types and nothing
// else: the trap that catches form-filling robots is not part of it, so the
// floor never keeps that field.
export const EMPTY = { name: '', email: '', platform: '', device: '', why: '' };

// The body of the message. Name and address travel beside it, not in it.
export function compose(form) {
  return [
    `Platform: ${form.platform}`,
    `Device and OS: ${form.device.trim() || 'not given'}`,
    `Why: ${form.why.trim() || 'not given'}`,
  ].join('\n');
}

// The request with one field changed, and nothing let in that the form does
// not have a field for.
export function withField(form, field, value) {
  return Object.prototype.hasOwnProperty.call(EMPTY, field) ? { ...form, [field]: value } : form;
}
