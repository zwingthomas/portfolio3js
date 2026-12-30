// A part of the page that is downloaded when it is first wanted, and asked
// for again if that download failed.
//
// React keeps a lazy component's failure for good: once its import has been
// refused, every later render throws the same error and nothing is fetched
// again. So freshLazy(load) returns a function that hands out one lazy
// component for as long as its download is under way or has arrived, and a
// new one after a download that failed.
//
//   const arcade = freshLazy(() => import('../../arcade/index.jsx'));
//   const Arcade = arcade();   // at the press of the button, kept in state
//
// Ask for the component at the moment it is wanted, not while rendering: the
// one that failed has to be let go of before the next is asked for, or the
// page would try again by itself for ever.
import { lazy } from 'react';

export function freshLazy(load) {
  let held = null;
  return () => {
    if (!held) {
      const component = lazy(async () => {
        try {
          return await load();
        } catch (error) {
          if (held === component) held = null;
          throw error;
        }
      });
      held = component;
    }
    return held;
  };
}
