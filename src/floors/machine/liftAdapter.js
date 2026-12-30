// ─────────────────────────────────────────────────────────────────────────────
// THE LIFT ADAPTER
//
// The one file on this floor that reaches for the lift's live state. Everything
// else on the floor asks these two hooks, so the building has one place to wire.
//
// It reads the gauge the building puts on its context (useBuilding().gauge), a
// read-only window onto the lift:
//
//   gauge.getSnapshot()        -> { phase, floor, heading, goal, inside }
//   gauge.subscribe(listener)  -> unsubscribe   (called when the snapshot changes)
//   gauge.onFrame(listener)    -> unsubscribe   (called with { phase, floor, door,
//                                                cam, lever, car, heading } on every
//                                                animated frame, and once at once)
//
// Nothing here can move the lift. In a building without a gauge the hooks
// report only what a floor already knows for certain (which floor this is, and
// whether the visitor is standing in it) and say that the rest is not reported.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useBuilding } from '../../building/context.js';

const never = () => () => {};
const nothing = () => null;

const wiredLift = (building) => {
  const gauge = building && building.gauge;
  return gauge && typeof gauge.getSnapshot === 'function' && typeof gauge.subscribe === 'function' ? gauge : null;
};

// The lift's published state.
//   wired     true when the building reports it; false when this is the fallback
//   phase     parked | closing | travel | opening | open | advance | floor | pullback
//             | pull, or null when it is not known
//   floor     index of the floor behind the doors
//   goal      index of the floor the lift is making for, or null
//   heading   1 up, -1 down, 0 at rest, or null
export function useLiftSnapshot() {
  const building = useBuilding();
  const lift = wiredLift(building);
  const snapshot = useSyncExternalStore(lift ? lift.subscribe : never, lift ? lift.getSnapshot : nothing);
  if (lift && snapshot) return { wired: true, ...snapshot };
  return {
    wired: false,
    // A floor is `active` exactly when the visitor is standing in it.
    phase: building && building.active ? 'floor' : null,
    floor: building ? building.index : null,
    goal: null,
    heading: null,
  };
}

// The lift's continuous values, a few times a second while `running`:
//   { door, cam, car, lever }   door 0 shut to 1 open, cam 1 in the cab to 0 in
//                               the room, car and lever in floors
// or null when the building does not report them.
export function useLiftValues(running) {
  const building = useBuilding();
  const lift = wiredLift(building);
  const onFrame = lift && typeof lift.onFrame === 'function' ? lift.onFrame : null;
  const [values, setValues] = useState(null);
  useEffect(() => {
    if (!onFrame || !running) return undefined;
    let last = 0;
    let latest = null;
    let timer = 0;
    const show = () => {
      timer = 0;
      last = performance.now();
      if (latest) setValues({ door: latest.door, cam: latest.cam, car: latest.car, lever: latest.lever });
    };
    const stop = onFrame((state) => {
      latest = state;
      // At most eight updates a second, and always the last one.
      const wait = 125 - (performance.now() - last);
      if (wait <= 0) show();
      else if (!timer) timer = setTimeout(show, wait);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [onFrame, running]);
  return onFrame ? values : null;
}
