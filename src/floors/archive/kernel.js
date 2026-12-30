import { useCallback, useEffect, useReducer } from 'react';

// The notebook's "kernel": it keeps the execution count beside each code cell
// and runs cells one after another, the way a notebook does. Running a cell
// does not compute anything new (the outputs are always on the page); it bumps
// the count, redraws the output, and for the live cell starts a fresh run.

function start(ids) {
  const counts = {};
  ids.forEach((id, index) => {
    counts[id] = index + 1;
  });
  return { counts, next: ids.length + 1, queue: [], busy: null, runs: 0 };
}

function reducer(state, action) {
  if (action.type === 'queue') {
    return { ...state, queue: [...state.queue, ...action.ids.filter((id) => !state.queue.includes(id) && id !== state.busy)] };
  }
  if (action.type === 'begin') {
    if (state.busy || !state.queue.length) return state;
    return { ...state, busy: state.queue[0], queue: state.queue.slice(1) };
  }
  if (action.type === 'end') {
    if (!state.busy) return state;
    return {
      ...state,
      counts: { ...state.counts, [state.busy]: state.next },
      next: state.next + 1,
      busy: null,
      runs: state.runs + 1,
    };
  }
  return state;
}

// pace: how long a cell shows as running, in milliseconds. `active` is false
// when the visitor is not in the room; then nothing waits on a timer.
export function useKernel(ids, { active, pace }) {
  const [state, dispatch] = useReducer(reducer, ids, start);

  useEffect(() => {
    if (state.busy) {
      if (!active || pace <= 0) {
        dispatch({ type: 'end' });
        return undefined;
      }
      const timer = setTimeout(() => dispatch({ type: 'end' }), pace);
      return () => clearTimeout(timer);
    }
    if (state.queue.length) dispatch({ type: 'begin' });
    return undefined;
  }, [state.busy, state.queue, active, pace]);

  const run = useCallback((id) => dispatch({ type: 'queue', ids: [id] }), []);
  const runAll = useCallback(() => dispatch({ type: 'queue', ids }), [ids]);

  return { counts: state.counts, busy: state.busy, waiting: state.queue, runs: state.runs, total: ids.length, run, runAll };
}
