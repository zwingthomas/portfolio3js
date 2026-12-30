// The clock on the cab wall, built in three.js and lit like metal.
//
// It is twenty-four clocks. The hour it shows picks which one hangs there
// (clockStyles.js is the list), so a visitor at nine in the morning meets a
// silver sector dial and one at midnight a diver glowing blue; and when the
// hour turns while someone is looking, the clock turns over on the wall and
// comes round as the next one.
//
// Each is a working picture of a mechanical clock. Where a dial is open, the
// going train behind it turns at the ratios a real one would (the centre
// wheel once an hour, the fourth wheel once a minute), the escape wheel is
// let through one tooth-half at a time, six times a second, and the balance
// swings three times a second over it. The hands are driven from the same
// count of beats, so a seconds hand steps the way a mechanical one does.
// Nothing on a dial is for show: a subdial's hand tells real seconds, the
// Moon in its window is tonight's Moon, and the stars round the pole stand
// where they stand over Minnesota. The time is passed in by Clock.jsx: the
// hour where I am.
//
// The parts are in the files beside this one: cases and glass (clockParts),
// the movement (clockMovement), hands (clockHands), dials and what is set on
// them (clockFace), and the dial artwork (clockDial).
import {
  ACESFilmicToneMapping,
  BackSide,
  BoxGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PMREMGenerator,
  PlaneGeometry,
  Scene,
} from 'three';
import { OPENING, buildCase, buildGlass, scrap } from './clockParts.js';
import { buildMovement } from './clockMovement.js';
import { buildHands } from './clockHands.js';
import { buildChapterRing, buildDial, buildInsert, buildMarkers } from './clockFace.js';
import { layoutFor } from './clockLayout.js';
import { STYLES, styleForHour } from './clockStyles.js';

// How long the clock takes to turn over on the hour, in seconds.
const TURN = 1.25;

// Puts one clock together from the kit.
function assemble(style) {
  const plan = layoutFor(style);
  const clock = new Group();
  const shell = buildCase(style.case);

  // The dial, the hands and the movement are made for one size of opening and
  // scaled to the one this case has.
  const face = new Group();
  face.scale.setScalar(shell.open / OPENING);
  clock.add(face);

  let movement = null;
  if (style.movement !== 'none') {
    movement = buildMovement(style.movement);
    if (plan.window) {
      // An open heart: turn the movement so its balance sits under the
      // window, and set it back so its bridges clear the dial.
      const from = Math.atan2(movement.heart.y, movement.heart.x);
      const to = Math.atan2(plan.window.y, plan.window.x);
      movement.group.rotation.z = to - from;
      movement.group.position.z = -0.05;
    }
    face.add(movement.group);
  }

  const skeleton = style.dial.kind === 'skeleton';
  const dial = skeleton ? buildChapterRing(style, plan) : buildDial(style, plan);
  face.add(dial.group);
  if (!skeleton) face.add(buildMarkers(style, plan));
  const hands = buildHands(style, plan);
  face.add(hands.group);

  clock.add(shell.group);
  if (shell.seat) clock.add(buildInsert(style, shell.seat));
  const glass = buildGlass({ ...shell.glass, strength: style.glass });
  clock.add(glass);

  // A pocket watch hangs from its bow, so the watch itself is made smaller and
  // set lower to leave room for the bow above it.
  let group = clock;
  if (style.case.pendant) {
    group = new Group();
    clock.scale.setScalar(0.82);
    clock.position.y = -0.165;
    group.add(clock);
  }

  return {
    hour: style.hour,
    group,
    glass,
    // `seconds` since twelve where the clock is kept; `date` for what follows
    // the sky and not the clock.
    set(seconds, date) {
      hands.set(seconds);
      if (movement) movement.set(seconds);
      if (dial.set) dial.set(date);
    },
  };
}

export default function figure(stage) {
  const { scene, camera, renderer, invalidate } = stage;
  let params = stage.params;

  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  // Metal is nothing without something to mirror. This is the cab as the
  // clock sees it: dark oak all round, the lamp overhead, the bright doorway
  // off to one side, and one hard strip of light for the polished edges.
  const room = new Scene();
  room.add(new Mesh(new BoxGeometry(24, 24, 24), new MeshBasicMaterial({ color: 0x24170d, side: BackSide })));
  const glow = (color, strength, width, height, x, y, z) => {
    const material = new MeshBasicMaterial({ color, side: DoubleSide });
    material.color.multiplyScalar(strength);
    const panel = new Mesh(new PlaneGeometry(width, height), material);
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  };
  glow(0xffe9c8, 7, 11, 5, 0, 10, 5); // the lamp
  glow(0xdfe9ff, 5.5, 3, 11, -10.5, 1, 6); // the doorway
  glow(0xb87a45, 2.8, 12, 12, 11, -1, 2); // oak, catching the lamp
  glow(0x7a4d2b, 0.9, 16, 6, 0, -10.5, 4); // the floor
  glow(0xffffff, 16, 0.9, 5, 5, 6, 9); // one hard strip
  glow(0xfff1dc, 3.5, 7, 7, 0, 1, 11.5); // the room in front, softly
  // The reflection is a picture of that room rendered once and kept on the
  // graphics card, so it is made again whenever the card's memory is (see
  // `restore`, below).
  let pmrem = null;
  let environment = null;
  const reflect = () => {
    pmrem = new PMREMGenerator(renderer);
    environment = pmrem.fromScene(room, 0.02).texture;
    scene.environment = environment;
  };
  reflect();
  scene.environmentIntensity = 1;

  // The cab's lamp: warm, overhead, a little in front.
  const lamp = new DirectionalLight(0xffe2b4, 2.3);
  lamp.position.set(-1.6, 3.2, 4.2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.left = -1.3;
  lamp.shadow.camera.right = 1.3;
  lamp.shadow.camera.top = 1.3;
  lamp.shadow.camera.bottom = -1.3;
  lamp.shadow.camera.near = 1;
  lamp.shadow.camera.far = 12;
  lamp.shadow.radius = 5;
  lamp.shadow.bias = -0.0015;
  scene.add(lamp);

  // ---- which clock ----

  // The hour the clock shows, 0 to 23, which is the style it wears.
  const wanted = () => styleForHour(params.hour ? params.hour() : new Date().getHours()).hour;

  // A style that cannot be built (a browser without a 2D canvas, say) falls
  // back to the brass skeleton, which needs nothing but geometry.
  const build = (hour) => {
    try {
      return assemble(STYLES[hour]);
    } catch (error) {
      if (hour === 17) throw error;
      console.warn(`clock: the ${STYLES[hour].name} style could not be built`, error);
      return { ...assemble(STYLES[17]), hour };
    }
  };

  let current = build(wanted());
  scene.add(current.group);

  // The clock that is about to come round, and how far the turn has got.
  let turning = null;
  let gone = false;

  // Sends a clock's textures and shaders to the card before it is shown, so
  // the frame it arrives on is not a slow one.
  const prepare = (clock) => {
    clock.group.traverse((node) => {
      const materials = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
      materials.forEach((material) => {
        Object.values(material).forEach((value) => {
          if (value && value.isTexture) renderer.initTexture(value);
        });
      });
    });
    return renderer.compileAsync(clock.group, camera, scene);
  };

  const swap = (next) => {
    scene.remove(current.group);
    scrap(current.group);
    current = next;
    scene.add(current.group);
  };

  const begin = (hour, animate) => {
    const next = build(hour);
    if (!animate) {
      swap(next);
      return;
    }
    turning = { next, progress: 0, ready: false, swapped: false };
    prepare(next).then(
      () => {
        if (gone) scrap(next.group);
        else if (turning && turning.next === next) turning.ready = true;
      },
      () => {
        if (turning && turning.next === next) turning.ready = true;
      },
    );
  };

  // ---- where the pointer is in the window, for the tilt ----
  const lean = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const onPointer = (event) => {
    if (event.pointerType === 'touch') return;
    lean.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    lean.targetY = (event.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  // With motion off there is no frame loop, but a clock still has to be right.
  const keepTime = setInterval(() => invalidate(), 15000);

  // When the frame loop last ran, so a clock nobody was watching changes
  // without ceremony.
  let lastFrame = -Infinity;

  const set = (time, delta) => {
    // Seconds since midnight where the clock is kept, to the millisecond.
    const seconds = params.now ? params.now() : (Date.now() / 1000) % 43200;
    const date = new Date();

    // The hour has turned: bring the next clock round.
    // A call with no time passed (`delta` 0) is a single drawing asked for by
    // `keepTime` or by a change of size, and it can land in the middle of a
    // run of frames. What says someone is watching is that frames have been
    // running, not that this call is one of them.
    const clockNow = performance.now();
    const live = clockNow - lastFrame < 400;
    const watched = live && !stage.reduced;
    if (delta > 0) lastFrame = clockNow;
    const hour = wanted();
    if (!turning && hour !== current.hour) begin(hour, watched);

    // A slow drift when nothing is pointing at the page, so the metal is
    // never quite still.
    const idleX = Math.sin(time * 0.37) * 0.05;
    const idleY = Math.cos(time * 0.29) * 0.04;
    let swing = 0;
    let recede = 0;

    if (turning) {
      if (turning.ready) turning.progress = Math.min(1, turning.progress + delta / TURN);
      // Frames have stopped (the visitor walked into a room, the tab went to
      // the background): finish the turn out of sight.
      if (delta === 0 && !live && turning.ready) turning.progress = 1;
      // Ease in and out, so the clock leaves and settles gently.
      const p = turning.progress;
      const eased = p * p * p * (p * (p * 6 - 15) + 10);
      const angle = eased * Math.PI;
      if (angle >= Math.PI / 2 && !turning.swapped) {
        // Edge on to the room: the one moment a swap cannot be seen.
        swap(turning.next);
        turning.swapped = true;
      }
      swing = turning.swapped ? angle - Math.PI : angle;
      // It draws back from the wall as it turns, so its edge clears the frame.
      recede = Math.sin(angle) * 0.62;
      if (p >= 1) turning = null;
    }

    current.set(seconds, date);
    const clock = current.group;
    clock.rotation.y = lean.x * 0.19 + idleX + swing;
    clock.rotation.x = lean.y * 0.15 + idleY;
    clock.position.z = -recede;
    current.glass.material.uniforms.uTilt.value.set((lean.x * 0.19 + idleX) * 1.9, -clock.rotation.x * 1.9);
  };

  return {
    still: 0,
    resize() {
      // The whole case, with a little air round it, whatever the box.
      camera.position.set(0, 0, 1.2 / Math.tan((camera.fov * Math.PI) / 360));
      camera.lookAt(0, 0, 0);
    },
    update(time, delta) {
      const ease = 1 - Math.exp(-delta * 4.5);
      lean.x += (lean.targetX - lean.x) * ease;
      lean.y += (lean.targetY - lean.y) * ease;
      set(time, delta);
    },
    setParams(next) {
      params = next;
    },
    // The browser took the graphics context and gave back a new one. The
    // metal's reflection was a picture kept in the old one: render it again,
    // or every polished part comes back black. (The old picture and the tools
    // that made it went with the old context, so there is nothing to free.)
    restore() {
      reflect();
    },
    dispose() {
      gone = true;
      clearInterval(keepTime);
      window.removeEventListener('pointermove', onPointer);
      if (turning && !turning.swapped) scrap(turning.next.group);
      turning = null;
      scene.remove(current.group);
      scrap(current.group);
      if (environment) environment.dispose();
      if (pmrem) pmrem.dispose();
      room.dispose?.();
      scene.environment = null;
    },
  };
}
