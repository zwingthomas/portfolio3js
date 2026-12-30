// The part of a 3D stage that touches WebGL. It is loaded on demand, after the
// floor it belongs to is already on screen, so three.js never holds up a page.
//
// One stage owns one canvas, one renderer and one figure. A figure is whatever
// a floor's scene module builds: it gets a scene and a camera to fill, and is
// called once a frame while the stage can be seen.
import { Color, PerspectiveCamera, SRGBColorSpace, Scene, WebGLRenderer } from 'three';

const motionQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)');

// Reads any CSS colour (hex, rgb(), oklch(), color-mix(), a custom property
// holding one of those) as the browser itself resolves it.
let probe = null;
export function cssColor(host, value, fallback = '#888888') {
  let text = value;
  if (typeof value === 'string' && value.startsWith('--')) {
    text = getComputedStyle(host).getPropertyValue(value).trim();
  }
  if (!text) text = fallback;
  if (!probe) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    probe = canvas.getContext('2d', { willReadFrequently: true });
  }
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = fallback;
  probe.fillStyle = text;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
}

// Whether this browser will give out a WebGL2 context at all.
// three.js reports a failure on the console before it throws; asking first
// keeps a browser without WebGL quiet, and the floor simply has no figure.
// Only a yes is remembered: a browser can refuse for a moment (its graphics
// process restarting, too many pages drawing at once) and give one out later,
// and a no kept from that moment would cost the visit every figure after it.
let webgl = false;
function hasWebGL() {
  if (webgl) return true;
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    webgl = Boolean(context);
    const lose = context && context.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
  } catch {
    webgl = false;
  }
  return webgl;
}

// `made` says how the canvas itself is made, for the few stages that need to
// say (see the `canvas` prop in Stage.jsx):
//
//   antialias  false for a stage that draws its own soft edges and is too big
//              to pay for the browser's
//   density    the most device pixels to a CSS pixel it will ever use
//   budget     the most pixels the whole canvas may have
//   frame      (host) => ({ width, height }): the size, in CSS pixels, the
//              canvas is made for, when that is not the size of its box. The
//              canvas is then stretched over the box, and the figure is told
//              both sizes (size.width/height and size.boxWidth/boxHeight).
export function mountStage(host, createFigure, { params = {}, canvas: made = {}, onReady, onLost, onRestored } = {}) {
  if (!hasWebGL()) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'stage-canvas';
  let renderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: made.antialias !== false,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 400);
  // width and height are what the canvas was made for, in CSS pixels; the box
  // is what it is shown in. They differ only for a stage with its own `frame`.
  const size = { width: 1, height: 1, dpr: 1, aspect: 1, boxWidth: 1, boxHeight: 1 };
  // Where the pointer is over the stage, -1 to 1 on each axis, eased. The
  // targets are where it is this instant; `active` is whether a mouse or a pen
  // is over the page at all.
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false };
  const state = {
    wanted: false,
    onScreen: false,
    reduced: motionQuery().matches,
    lost: false,
    frame: 0,
    last: 0,
    time: 0,
    disposed: false,
  };

  const context = {
    renderer,
    scene,
    camera,
    canvas,
    host,
    size,
    pointer,
    params,
    get reduced() {
      return state.reduced;
    },
    color: (value, fallback) => cssColor(host, value, fallback),
    // Draw one frame now: for a figure that changed while the stage was still.
    invalidate: () => draw(0),
  };

  // True when anything a figure draws by has changed: the canvas itself, or
  // (for a stage with its own frame) only the box the canvas is stretched over.
  const measure = () => {
    const boxWidth = host.clientWidth;
    const boxHeight = host.clientHeight;
    if (boxWidth < 2 || boxHeight < 2) return false;
    const frame = made.frame ? made.frame(host) : null;
    const width = frame ? Math.max(2, Math.round(frame.width)) : boxWidth;
    const height = frame ? Math.max(2, Math.round(frame.height)) : boxHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, made.density || Infinity);
    if (made.budget) dpr = Math.min(dpr, Math.sqrt(made.budget / (width * height)));
    const remade = width !== size.width || height !== size.height || dpr !== size.dpr;
    if (!remade && boxWidth === size.boxWidth && boxHeight === size.boxHeight) return false;
    size.boxWidth = boxWidth;
    size.boxHeight = boxHeight;
    if (remade) {
      size.width = width;
      size.height = height;
      size.dpr = dpr;
      size.aspect = width / height;
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = size.aspect;
      camera.updateProjectionMatrix();
    }
    return true;
  };
  measure();

  let figure;
  try {
    figure = createFigure(context) || {};
  } catch (error) {
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    throw error;
  }
  if (figure.resize) figure.resize(size);

  function draw(delta) {
    if (state.disposed || state.lost || size.width < 2) return;
    if (figure.update) figure.update(state.time, delta);
    renderer.render(scene, camera);
  }

  function tick(now) {
    state.frame = requestAnimationFrame(tick);
    const delta = Math.min(0.05, Math.max(0, (now - state.last) / 1000));
    state.last = now;
    state.time += delta;
    const ease = 1 - Math.exp(-delta * 5);
    pointer.x += (pointer.targetX - pointer.x) * ease;
    pointer.y += (pointer.targetY - pointer.y) * ease;
    draw(delta);
  }

  const shouldRun = () =>
    state.wanted && state.onScreen && !state.reduced && !state.lost && !document.hidden && !state.disposed;

  function sync() {
    const run = shouldRun();
    if (run && !state.frame) {
      state.last = performance.now();
      state.frame = requestAnimationFrame(tick);
    } else if (!run && state.frame) {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
    }
  }

  // A figure that never moves still has to be on the canvas: draw it at a
  // settled moment in its own timeline.
  function still() {
    if (state.frame) return;
    if (state.reduced) state.time = figure.still === undefined ? 24 : figure.still;
    draw(0);
  }

  const fit = () => {
    if (!measure()) return;
    if (figure.resize) figure.resize(size);
    draw(0);
  };
  const resizer = new ResizeObserver(fit);
  resizer.observe(host);

  // The window dragged to another screen, or the page zoomed, changes how many
  // pixels a stage has without changing its size, so nothing above would
  // notice. A media query for the density of the moment says when it stops
  // being true; it is asked again for each new density.
  let density = null;
  const onDensity = () => {
    if (density) density.removeEventListener('change', onDensity);
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    density.addEventListener('change', onDensity);
    fit();
  };
  onDensity();

  const watcher = new IntersectionObserver(
    (entries) => {
      state.onScreen = entries[entries.length - 1].isIntersecting;
      sync();
      if (state.onScreen) still();
    },
    { rootMargin: '120px' },
  );
  watcher.observe(host);

  const onPointer = (event) => {
    if (!state.frame || event.pointerType === 'touch') return;
    const box = host.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return;
    pointer.targetX = Math.max(-1.4, Math.min(1.4, ((event.clientX - box.left) / box.width) * 2 - 1));
    pointer.targetY = Math.max(-1.4, Math.min(1.4, ((event.clientY - box.top) / box.height) * 2 - 1));
    pointer.active = true;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  // The pointer has left the page, or the window is no longer the one in use.
  const onPointerGone = () => {
    pointer.active = false;
  };
  document.documentElement.addEventListener('mouseleave', onPointerGone);
  window.addEventListener('blur', onPointerGone);

  const onHidden = () => sync();
  document.addEventListener('visibilitychange', onHidden);

  const motion = motionQuery();
  const onMotion = () => {
    state.reduced = motion.matches;
    sync();
    still();
  };
  motion.addEventListener('change', onMotion);

  // A browser may take the graphics context away (a phone reclaiming memory,
  // a graphics driver restarting) and hand back an empty one. While it is gone
  // the canvas is blank, so the floor is told and can put its stand-in up.
  const whenLost = (event) => {
    event.preventDefault();
    state.lost = true;
    sync();
    if (onLost) onLost();
  };
  const whenRestored = () => {
    state.lost = false;
    // three.js sends geometry and pictures again by itself. What a figure
    // rendered for itself (a reflection, say) went with the old context, and
    // only the figure can make that again.
    try {
      if (figure.restore) figure.restore();
    } catch {
      // The figure is drawn without it.
    }
    sync();
    still();
    if (onRestored) onRestored();
  };
  canvas.addEventListener('webglcontextlost', whenLost);
  canvas.addEventListener('webglcontextrestored', whenRestored);

  still();
  if (onReady) onReady();

  return {
    // The floor says whether the room can be seen at all; the stage adds
    // whether it is scrolled into view, the tab is showing, and motion is wanted.
    setRunning(wanted) {
      state.wanted = Boolean(wanted);
      sync();
      if (!state.frame) still();
    },
    setParams(next) {
      context.params = next;
      if (figure.setParams) figure.setParams(next);
      if (!state.frame) draw(0);
    },
    dispose() {
      state.disposed = true;
      cancelAnimationFrame(state.frame);
      state.frame = 0;
      resizer.disconnect();
      if (density) density.removeEventListener('change', onDensity);
      watcher.disconnect();
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('mouseleave', onPointerGone);
      window.removeEventListener('blur', onPointerGone);
      document.removeEventListener('visibilitychange', onHidden);
      motion.removeEventListener('change', onMotion);
      canvas.removeEventListener('webglcontextlost', whenLost);
      canvas.removeEventListener('webglcontextrestored', whenRestored);
      try {
        if (figure.dispose) figure.dispose();
      } finally {
        scene.traverse((object) => {
          if (object.geometry) object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            if (!material) return;
            Object.values(material.uniforms || {}).forEach((uniform) => {
              if (uniform && uniform.value && uniform.value.isTexture) uniform.value.dispose();
            });
            if (material.map) material.map.dispose();
            material.dispose();
          });
        });
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      }
    },
  };
}
