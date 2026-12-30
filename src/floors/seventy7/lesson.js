// The lesson laid over the four steps of moving.
//
// It teaches one idea: an address is a sign, and it points at one place at a
// time. At every step the visitor does what a customer of the venue would do,
// goes to the address, and sees which of the two sites answers. Three times
// it is the platform the venue is on today. Only the last step changes that,
// and all it changes is where the sign points.
//
// Nothing here is a fact about the business that facts.js does not hold. A
// line says what the drawing beside it shows, in other words than the step's
// own sentence, which stands next to it on the page.
import { MOVE } from './facts.js';

// Which of the two sites answers the address at a step: the platform the
// venue is on, until the two are switched over in the last one.
export const answers = (index) => (index >= MOVE.length - 1 ? 'new' : 'old');

// One entry for each step of MOVE, in its order. `ask` is what to do, `see`
// is what to notice once it is done.
export const LESSON = [
  {
    id: 'address',
    ask: 'Your address is the name people type to reach your site. Be one of them: press Go.',
    see: 'It lands on your platform, where your site is kept today. Nothing has moved.',
  },
  {
    id: 'rebuild',
    ask: 'The copy is being made on the right. Press Go again.',
    see: 'Still your platform. The copy is private, so your address does not lead to it.',
  },
  {
    id: 'check',
    ask: 'You are going through the copy on your phone. Press Go once more.',
    see: 'Still your platform. Nothing about your live site has changed yet.',
  },
  {
    id: 'switch',
    ask: 'The sign has turned. Press Go.',
    see: 'Now it lands on the copy: the same address, and the same site. Your old platform is still standing.',
  },
];

// Whether the visitor has gone to the address at the step that is showing.
// `visit` is { at, run }: the step Go was last pressed on, and how many times
// it has been pressed in all. Moving to another step leaves the last answer
// behind, so each step is tried for itself.
export const landed = (visit, index) => visit.run > 0 && visit.at === index;

export const press = (visit, index) => ({ at: index, run: visit.run + 1 });

export const FRESH = { at: -1, run: 0 };
