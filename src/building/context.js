import { createContext, useContext } from 'react';

// What a floor can ask of the building it sits in:
//
//   floor                 this floor's entry in the directory
//   index                 its position, 0 for the machine room, counting up
//   rest                  the part of the address after the floor: ['docs', 'loop']
//   open(...rest)         move within this floor: open('docs') -> #/traxii/docs
//   ride(slug, ...rest)   take the elevator to another floor
//   recall()              step back into the cab
//   active                true once the visitor is actually standing in the room
//   gauge                 a read-only window onto the lift: read() and onFrame(fn)
//                         give { phase, floor, door, cam, lever, car, heading };
//                         subscribe / getSnapshot suit useSyncExternalStore
export const BuildingContext = createContext(null);

export function useBuilding() {
  return useContext(BuildingContext);
}

// Whether the room can be seen at all: through the open doors, or from inside.
// It is its own context so that a door opening does not re-render a whole
// floor; only the things that animate (the 3D stages) listen to it.
export const RoomVisibleContext = createContext(true);

export function useRoomVisible() {
  return useContext(RoomVisibleContext);
}
