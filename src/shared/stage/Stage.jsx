import { useEffect, useRef, useState } from 'react';
import { useRoomVisible } from '../../building/context.js';
import './stage.css';

// How long to wait before asking again for a figure that did not arrive, in
// milliseconds: one entry for each further try.
const RETRIES = [1500, 4000];

// A living 3D figure: dots, lines and surfaces drawn with three.js.
//
//   const scene = () => import('./scene.js');      // at module scope
//   <Stage className="lb-stage" load={scene} params={{ rows }} label="…" />
//
// The scene module's default export builds the figure (see kit.js for what it
// is handed and what it returns). three.js and the scene are fetched after the
// floor has rendered, so the page never waits on them, and a browser without
// WebGL simply shows the floor without the figure.
//
// Size the stage from its width, a fixed length or viewport units. Never from
// the room's height: the room is resized on every frame of the camera move,
// and a stage that followed it would reallocate its canvas on each one.
//
// The one way round that is `canvas`, for a stage that has to fill the room: a
// plain object, the same one on every render, that says how the canvas itself
// is made (see mountStage in runtime.js). With a `frame` the canvas keeps one
// size and is stretched over the box as the box changes, and the figure is
// told both, so it can draw round shapes on pixels that are not square.
//
// `label` makes the figure an image with that description. Leave it off when
// the figure only decorates something the page already says in words.
//
// When the figure cannot be drawn (no WebGL, the scene threw, or it would not
// arrive after being asked for again), the stage is marked `data-failed` and
// `onFail` is called once, so a floor can put its plain stand-in up instead of
// waiting to see whether one arrives.
export default function Stage({ load, params, canvas, label, className = '', style, onFail, children }) {
  const host = useRef(null);
  const runtime = useRef(null);
  const latest = useRef(params);
  const made = useRef(canvas);
  made.current = canvas;
  const visible = useRoomVisible();
  const seen = useRef(visible);
  const failing = useRef(onFail);
  failing.current = onFail;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    let mounted = null;
    let timer = 0;
    let tries = 0;
    const fail = () => {
      setFailed(true);
      if (failing.current) failing.current();
    };
    const start = () => {
      Promise.all([import('./runtime.js'), load()])
        .then(([engine, module]) => {
          if (gone || !host.current) return;
          mounted = engine.mountStage(host.current, module.default, {
            params: latest.current,
            canvas: made.current || undefined,
            onReady: () => setReady(true),
            // A lost graphics context leaves a blank canvas: the stage is not
            // ready again until the browser gives one back.
            onLost: () => setReady(false),
            onRestored: () => setReady(true),
          });
          runtime.current = mounted;
          if (mounted) {
            mounted.setRunning(seen.current);
            return;
          }
          // No WebGL in this browser: the floor is complete without the figure.
          fail();
        })
        .catch(() => {
          if (gone) return;
          // The scene, or three.js itself, did not arrive. Most such failures
          // are a connection that dropped for a moment, so it is asked for
          // again a couple of times before the figure is given up on.
          if (tries < RETRIES.length) {
            timer = setTimeout(start, RETRIES[tries]);
            tries += 1;
            return;
          }
          fail();
        });
    };
    start();
    return () => {
      gone = true;
      clearTimeout(timer);
      runtime.current = null;
      setReady(false);
      setFailed(false);
      if (mounted) mounted.dispose();
    };
  }, [load]);

  useEffect(() => {
    seen.current = visible;
    if (runtime.current) runtime.current.setRunning(visible);
  }, [visible]);

  useEffect(() => {
    latest.current = params;
    if (runtime.current) runtime.current.setParams(params);
  }, [params]);

  const naming = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <div
      className={`stage ${className}`}
      style={style}
      ref={host}
      data-ready={ready || undefined}
      data-failed={failed || undefined}
      {...naming}
    >
      {children}
    </div>
  );
}
