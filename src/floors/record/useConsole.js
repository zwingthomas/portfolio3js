import { useState } from 'react';
import { useStoredState } from '../../shared/hooks.js';
import { execute } from './execute.js';
import { CHALLENGES, SAVED } from './queries.js';
import { CONSOLE, consolePath } from './route.js';

const find = (id) => SAVED.find((entry) => entry.id === id) ?? null;

function begin(id) {
  const saved = find(id) ?? SAVED[0];
  return { savedId: saved.id, text: saved.sql, outcome: execute(saved.sql) };
}

function passes(challenge, result) {
  try {
    return challenge.check(result) === true;
  } catch {
    return false;
  }
}

// The console's state: the text in the editor, the last thing that ran, which
// saved query it came from, and which challenges have been solved.
//
// A saved query has its own address (#/record/console/<id>), so Back and
// Forward walk through the ones a visitor opened, and a link can point
// straight at one. The state is kept by the floor, not by the console, so it
// outlives a visit to the story: a query a visitor was halfway through
// writing is still in the editor when they come back to it.
export function useConsole(route, open) {
  // The saved query the address names, while the address is the console's.
  const named = route.site === CONSOLE ? route.saved : null;
  const [session, setSession] = useState(() => begin(named ?? SAVED[0].id));
  // The last one the console's own address named.
  const [seen, setSeen] = useState(named ?? SAVED[0].id);
  const [stored, setStored] = useStoredState('record.challenges.v1', []);
  const [fresh, setFresh] = useState(null);
  const solved = Array.isArray(stored) ? stored.filter((id) => CHALLENGES.some((entry) => entry.id === id)) : [];

  // The console's address moved without a click here (Back, Forward, a pasted
  // link): load the query it names. Coming back from the story to the same
  // address is not such a move, and leaves the editor as it was.
  if (named !== null && named !== seen) {
    setSeen(named);
    if (named !== session.savedId) setSession(begin(named));
  }

  const judge = (outcome) => {
    if (!outcome.ok) return;
    const won = CHALLENGES.filter((entry) => !solved.includes(entry.id) && passes(entry, outcome.result)).map(
      (entry) => entry.id,
    );
    if (won.length === 0) return;
    setStored([...solved, ...won]);
    setFresh({ ids: won, serial: outcome.serial });
  };

  // `judged: false` is for a query the page wrote itself (a saved view opened
  // in the console, or a challenge's own answer being shown): that should not
  // tick a challenge off.
  const runText = (text, { savedId = null, judged = true } = {}) => {
    const outcome = execute(text);
    setSession({ savedId, text, outcome });
    if (judged) judge(outcome);
  };

  const saved = find(session.savedId);

  return {
    session,
    saved,
    // The saved query the console's address names, or last named.
    at: seen,
    // The editor no longer says what the results below it came from.
    edited: session.text !== session.outcome.text,
    solved,
    // The challenges the query on screen has just solved, if any.
    won: fresh && fresh.serial === session.outcome.serial ? fresh.ids : [],
    setText: (text) => setSession((previous) => ({ ...previous, text })),
    run: () => runText(session.text, { savedId: saved && saved.sql === session.text ? saved.id : null }),
    runText,
    // Loads a saved query in the console, from inside it.
    pick: (id) => {
      setSession(begin(id));
      setSeen(id);
      if (id !== named) open(...consolePath(id));
    },
    // Loads a saved query and goes to the console to show it, from anywhere on
    // the floor.
    show: (id) => {
      setSession(begin(id));
      setSeen(id);
      open(...consolePath(id));
    },
    forget: () => {
      setStored([]);
      setFresh(null);
    },
  };
}
