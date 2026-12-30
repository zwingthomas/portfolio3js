import { SAVED } from './queries.js';

// Where an address on this floor leads. The floor is two sites over one
// record, and which one a visitor is in is said by the address and by nothing
// else (no cookie, no storage):
//
//   #/record                          the choice between them
//   #/record/story                    the record in plain words
//   #/record/console                  the query console, on its first saved query
//   #/record/console/<id>             the console, on that saved query
//   #/record/console/<id>/display     the same, with the designed view of its rows open
//   #/record/<id>                     where a saved query lived before the floor
//                                     had two sites: it still opens the console on it
//
// Anything else is the choice. Capitals do not matter: an address typed by
// hand may carry them.

export const STORY = 'story';
export const CONSOLE = 'console';
export const DISPLAY = 'display';

// Words an address uses for something other than a saved query.
export const RESERVED = [STORY, CONSOLE, DISPLAY];

const IDS = new Map(SAVED.map((entry) => [entry.id.toLowerCase(), entry.id]));
const FIRST = SAVED[0].id;

// `rest` is what the address holds after the floor's own name, as the building
// hands it over: ['console', 'skills'].
export function readRoute(rest) {
  const parts = (rest ?? []).map((part) => String(part).toLowerCase());
  const [head, ...more] = parts;
  if (head === STORY) return { site: STORY, saved: FIRST, display: false };
  if (head === CONSOLE) {
    const named = more.find((part) => IDS.has(part));
    return { site: CONSOLE, saved: named ? IDS.get(named) : FIRST, display: more.includes(DISPLAY) };
  }
  if (IDS.has(head)) return { site: CONSOLE, saved: IDS.get(head), display: more.includes(DISPLAY) };
  return { site: null, saved: FIRST, display: false };
}

// The same places, as the parts a floor hands to `open`: open(...consolePath('skills')).
// The first saved query is the console's bare address.
export function consolePath(id, display = false) {
  const parts = [CONSOLE];
  if (id && id !== FIRST && IDS.has(String(id).toLowerCase())) parts.push(IDS.get(String(id).toLowerCase()));
  if (display) parts.push(DISPLAY);
  return parts;
}

export const storyPath = () => [STORY];
