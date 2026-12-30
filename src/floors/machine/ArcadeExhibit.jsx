import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Status } from '../../shared/charts.jsx';
import { ARCADE_CONTROLS, ARCADE_FACTS } from './data.js';
import { freshLazy } from './freshLazy.js';
import { PowerIcon } from './icons.jsx';

// The arcade is react-three-fiber and a physics engine, on the three.js the
// building's own figures use. Its code is not fetched until the visitor
// presses the button, and a download that failed is asked for again at the
// next press (see freshLazy.js).
const arcade = freshLazy(() => import('../../arcade/index.jsx'));

class ArcadeBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    this.props.onFail(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// Ask for a context, and hand it straight back so the probe does not hold one.
function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

// The arcade paints a full-screen layer of its own, so it is mounted outside
// the building, and the building is made inert while it is on. `Arcade` is its
// code, as the press of the button asked for it.
function ArcadeStage({ Arcade, onExit, onFail }) {
  useEffect(() => {
    const root = document.getElementById('root');
    const was = root ? root.inert : false;
    if (root) root.inert = true;
    return () => {
      if (root) root.inert = was;
    };
  }, []);

  return createPortal(
    <ArcadeBoundary onFail={onFail}>
      <Suspense
        fallback={
          <div className="mr-arcade-loading" role="status">
            <p>Powering on the arcade…</p>
            <button type="button" onClick={onExit}>
              Cancel
            </button>
          </div>
        }
      >
        <Arcade onExit={onExit} />
      </Suspense>
    </ArcadeBoundary>,
    document.body,
  );
}

// What each cabinet's screen shows, drawn in a 48 by 40 box.
const SCREENS = {
  PULSE: (
    <>
      <path d="M6 34V26M15 34V16M24 34V21M33 34V10M42 34V18" />
      <path d="M3 6h42" strokeDasharray="2 3" />
    </>
  ),
  GRIDLOCK: (
    <>
      <path d="M3 12h42M3 22h42M3 32h42" strokeDasharray="3 3" />
      <path d="M8 15h8v4H8zM28 15h11v4H28zM17 25h9v4h-9zM36 25h7v4h-7z" />
    </>
  ),
  CASCADE: (
    <>
      <path d="M21 4h6v6h-6zM21 10h6v6h-6zM27 10h6v6h-6z" />
      <path d="M3 30h6v6H3zM9 30h6v6H9zM15 30h6v6h-6zM33 30h6v6h-6zM39 30h6v6h-6zM9 24h6v6H9zM39 24h6v6h-6z" />
    </>
  ),
  'NEON RUNNER': (
    <>
      <path d="M4 33h16V16h14" />
      <path d="M44 8H30v18H14" strokeDasharray="1 3" />
    </>
  ),
};

// The names are set as text under the drawing, not inside it: lettering drawn
// into the marquees shrinks with the picture until it cannot be read.
function Cabinets() {
  return (
    <div className="mr-cabinets-wrap">
      <svg
        className="mr-cabinets"
        viewBox="0 0 400 176"
        role="img"
        aria-label="Line drawing of four arcade cabinets: PULSE, GRIDLOCK, CASCADE and NEON RUNNER"
      >
        <path className="mr-cabinets-floor" d="M8 168h384" />
        {Object.entries(SCREENS).map(([name, screen], index) => (
          <g key={name} transform={`translate(${22 + index * 94} 0)`}>
            <path className="mr-cabinets-body" d="M6 168V40l10-22h46l10 22v128z" />
            <path className="mr-cabinets-screen" d="M15 48h48v40H15z" />
            <g className="mr-cabinets-game" transform="translate(15 48)">
              {screen}
            </g>
            <path className="mr-cabinets-deck" d="M10 100h58l-4 12H14z" />
            <circle className="mr-cabinets-dot" cx="27" cy="106" r="2.4" />
            <circle className="mr-cabinets-dot" cx="49" cy="106" r="2.4" />
            <path className="mr-cabinets-vent" d="M22 140h34M22 146h34M22 152h34M27 30h24" />
          </g>
        ))}
      </svg>
      <ul className="mr-cabinets-names" aria-hidden="true">
        {Object.keys(SCREENS).map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </div>
  );
}

// "What was here before": the 3D arcade the loop built, powered on in place.
export default function ArcadeExhibit({ available, onPower }) {
  const [powered, setPowered] = useState(false);
  // The arcade's code, as the last press of the button asked for it.
  const [Arcade, setArcade] = useState(null);
  const [problem, setProblem] = useState(null);
  const button = useRef(null);
  const wasPowered = useRef(false);

  // Leaving the floor (or opening a sheet over it) switches the arcade off.
  if (powered && !available) setPowered(false);

  useEffect(() => {
    if (wasPowered.current && !powered && button.current) button.current.focus({ preventScroll: true });
    wasPowered.current = powered;
  }, [powered]);

  // The floor has a 3D drawing of its own; it steps aside while this is on.
  useEffect(() => {
    if (onPower) onPower(powered);
  }, [powered, onPower]);

  const powerOn = () => {
    if (!webglAvailable()) {
      setProblem('This browser has WebGL switched off or unavailable, so the arcade cannot draw here.');
      return;
    }
    setProblem(null);
    const asked = arcade();
    setArcade(() => asked);
    setPowered(true);
  };

  // The arcade calls this with nothing for Esc, and with the click itself for
  // its EXIT button. That click must stop here: left to travel on, it reaches
  // the 3D controls' own handler on the document, which asks for the pointer
  // lock on a canvas this same click has just removed.
  const powerOff = (event) => {
    if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
    try {
      if (document.exitPointerLock) document.exitPointerLock();
    } catch {
      // The pointer was not locked.
    }
    setPowered(false);
  };

  // Pressing the button again does ask again: for the arcade's code, if that
  // is what did not arrive. A browser that will not fetch a file twice, or a
  // file that a newer build of the site has replaced, needs the page reloaded.
  const fail = () => {
    setProblem(
      'The arcade did not start. The rest of the building is unaffected. Try again, and if it still does not start, reload the page.',
    );
    setPowered(false);
  };

  return (
    <div className="mr-exhibit">
      <div className="mr-exhibit-stage">
        <Cabinets />
        <div className="mr-exhibit-power">
          <Status tone={powered ? 'good' : 'idle'}>{powered ? 'Powered on' : 'Powered off'}</Status>
          <button type="button" className="mr-button mr-button-primary" onClick={powerOn} ref={button} disabled={powered}>
            <PowerIcon />
            Power on the arcade
          </button>
          <p>Loads the 3D engine and takes over the screen. Esc or its EXIT button brings you back here.</p>
          {problem && (
            <p className="mr-exhibit-problem" role="alert">
              <Status tone="critical">{problem}</Status>
            </p>
          )}
        </div>
      </div>
      <div className="mr-exhibit-detail">
        <dl className="mr-facts">
          {ARCADE_FACTS.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mr-panel mr-panel-table">
          <table className="mr-table mr-keys">
            <caption>
              Controls with a keyboard and mouse. On a touch screen it shows a joystick and buttons instead.
            </caption>
            <tbody>
              {ARCADE_CONTROLS.map((row) => (
                <tr key={row.keys}>
                  <th scope="row">
                    <kbd>{row.keys}</kbd>
                  </th>
                  <td>{row.does}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {powered && Arcade && <ArcadeStage Arcade={Arcade} onExit={powerOff} onFail={fail} />}
    </div>
  );
}
