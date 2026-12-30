import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Stage from '../../shared/stage/Stage.jsx';
import { sketch } from './basin.js';

const scene = () => import('./backdrop.js');

// The first field as plain lines: every other contour, and the three gates.
// It is on the page at once, the live ground fades in over it, and it is what
// is left where the ground cannot be drawn. So the page is never bare.
function Sketch() {
  const drawing = useMemo(sketch, []);
  return (
    <svg className="fx-backdrop-sketch" viewBox={drawing.box.join(' ')} preserveAspectRatio="xMidYMid meet">
      {drawing.contours.map((path) => (
        <path key={path} d={path} />
      ))}
      {drawing.gates.map((path, gate) => (
        <path key={path} d={path} data-gate={gate} />
      ))}
    </svg>
  );
}

// The floor's backdrop: the ground a run descends, laid down the whole page.
//
// It is not part of the page. The page scrolls; the backdrop is a layer of the
// room itself, behind the page, that stays put and follows the scroll at its
// own speed (backdrop.js). A floor's page cannot hold such a layer: anything in
// the page scrolls with it, and the room it would have to fill changes shape on
// every frame of the camera's walk in and out. So the layer is handed to the
// room, where it is simply the room's size, in the doorway and inside alike.
//
// It is decoration. Nothing in it is a control, nothing in it says anything
// the page does not say in words, and it never takes a click from the page.
export default function Backdrop() {
  const anchor = useRef(null);
  const [room, setRoom] = useState(null);

  useLayoutEffect(() => {
    setRoom(anchor.current ? anchor.current.closest('.room') : null);
  }, []);

  // The canvas is made once, for the room as it is from inside, and stretched
  // over the room as the room changes. Its dots draw their own soft edges, so
  // it does without the browser's smoothing, and it is never more pixels than
  // a large screen's worth however dense the display.
  const canvas = useMemo(
    () =>
      room && {
        antialias: false,
        density: 2,
        budget: 7_000_000,
        frame: () => ({ width: room.clientWidth, height: (room.parentElement || room).clientHeight }),
      },
    [room],
  );
  const params = useMemo(() => ({ scroller: room ? room.querySelector('.room-scroll') : null }), [room]);

  return (
    <>
      <span ref={anchor} hidden />
      {room &&
        createPortal(
          <div className="fx-backdrop" aria-hidden="true">
            <Stage className="fx-backdrop-stage" load={scene} params={params} canvas={canvas} />
            <Sketch />
          </div>,
          room,
        )}
    </>
  );
}
