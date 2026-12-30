// The cab's floor mat, rendered rather than photographed.
//
// This page is opened by scripts/build-rug.mjs in a headless Chrome. It path
// marches a deep-pile rug lying on the cab floor, many times over with the
// camera and the lamp nudged a little each time, and hands back the average
// with a transparent background, ready to be laid over the cab photograph:
//
//   - a slab with a rolled edge that does not lie quite flat: a low ripple
//     runs through it, its sides waver by a few millimetres, and one near
//     corner has curled up off the floor
//   - a pile of separate tufts, each with its own lean, length and colour,
//     marched as a volume so the silhouette is fuzz and not a line
//   - the way the pile lies: brushed one way as it was laid, stroked another
//     way here and there by a hand, pressed where someone stood, and gathered
//     into clumps a centimetre or two across, which is what gives plush its
//     tooth from across a room
//   - yarn that shines along its own length, so pile lying away from the eye
//     reads light and pile lying towards it reads dark; the gold is a more
//     lustrous yarn than the wool, and glints on the door side of each letter
//   - light that has to find its way down between the tufts, from a lamp
//     that pools on the door side of the middle and lets the corners fall away
//   - a woven design: a wine field, a gold border, two laurel sprigs and the
//     name in two lines, with the pile carved away round the gold so it
//     stands proud, lit on its door side and shaded on the viewer's
//   - a twisted gold rope round the foot of the slab and a fringe of loose
//     cords, knotted in fours and no two knots lying alike
//   - the shadow the rug leaves on the floor: nearly black hard against its
//     foot, wide and faint beyond, deepest on the side away from the lamp
//
// The camera is the cab's own: a one-point view from standing height, so the
// mat sits in the photograph's perspective without being warped afterwards.
// The lamp is the cab's own too: overhead and a little towards the doors.
//
// Units: metres in the scene, "cab pixels" (pixels of a 1440 x 900 cab) on
// the picture plane, measured from the vanishing point.

(() => {
  // ---------- The camera and the picture ----------
  const FOCAL = 889;
  const EYE_HEIGHT = 1.33;
  // The window of the cab view this picture covers, from the vanishing point.
  const VIEW = { left: -284, top: 396, width: 568, height: 134 };
  // The same window measured against the box the cab lays its mat in, so the
  // stylesheet can hang the picture on that box (see .rug-art in cab.css).
  const MAT_BOX = { left: -232.5, top: 408, width: 465, height: 102 };

  // ---------- The rug ----------
  const HALF_X = 0.565;
  const HALF_Z = 0.2715;
  // The near edge lies 508 cab pixels below the vanishing point.
  const NEAR_EDGE = 508;
  const EYE_Z = HALF_Z + (FOCAL * EYE_HEIGHT) / NEAR_EDGE;
  const CORNER = 0.026;
  const BASE = 0.012;
  const PILE = 0.0135;
  const PITCH = 0.0017;
  const FUZZ = 0.22;

  const ROPE_RADIUS = 0.005;
  const ROPE_RIDGE = 0.011;
  const INNER_X = HALF_X - CORNER;
  const INNER_Z = HALF_Z - CORNER;
  const PERIMETER = 4 * INNER_X + 4 * INNER_Z + 2 * Math.PI * CORNER;
  const ROPE_K = (2 * Math.PI * Math.round(PERIMETER / ROPE_RIDGE)) / PERIMETER;

  const FRINGE_RADIUS = 0.0018;
  const FRINGE_PITCH = 0.0046;

  // The near right corner has curled a few millimetres up off the floor.
  const LIFT = { x: HALF_X - 0.004, z: HALF_Z - 0.004, radius: 0.15, height: 0.0052 };
  // The most the mat's skin rises above where it would lie if it lay flat.
  const SWELL_MAX = 0.0047 + LIFT.height;

  // ---------- Colour ----------
  const linear = (hex) => {
    const value = parseInt(hex.slice(1), 16);
    const channel = (shift) => {
      const c = ((value >> shift) & 255) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return `vec3(${channel(16).toFixed(5)}, ${channel(8).toFixed(5)}, ${channel(0).toFixed(5)})`;
  };
  const f = (number) => {
    const text = String(number);
    return /[.e]/.test(text) ? text : `${text}.0`;
  };

  // ---------- Noise, for everything a hand or a loom leaves uneven ----------
  function lattice(ix, iy, seed) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 2246822519);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
  }

  function noise(x, y, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = lattice(ix, iy, seed);
    const b = lattice(ix + 1, iy, seed);
    const c = lattice(ix, iy + 1, seed);
    const d = lattice(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  // Several sizes of the same unevenness laid over each other, from -1 to 1.
  function drift(x, y, seed, octaves = 3) {
    let sum = 0;
    let weight = 0;
    let amplitude = 1;
    for (let octave = 0; octave < octaves; octave += 1) {
      sum += amplitude * (noise(x, y, seed + octave * 31) * 2 - 1);
      weight += amplitude;
      amplitude *= 0.5;
      x = x * 2.03 + 11.7;
      y = y * 2.03 + 5.3;
    }
    return sum / weight;
  }

  // The nearest of a scatter of points, one to a cell: where a clump gathers.
  // Returns the way to it, how close the next nearest is, and a number of its own.
  function cells(x, y, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    let first = Infinity;
    let second = Infinity;
    let dx = 0;
    let dy = 0;
    let id = 0;
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const cx = ix + i + lattice(ix + i, iy + j, seed);
        const cy = iy + j + lattice(ix + i, iy + j, seed + 7);
        const distance = Math.hypot(cx - x, cy - y);
        if (distance < first) {
          second = first;
          first = distance;
          dx = cx - x;
          dy = cy - y;
          id = lattice(ix + i, iy + j, seed + 13);
        } else if (distance < second) {
          second = distance;
        }
      }
    }
    return { dx, dy, gap: second - first, id };
  }

  const smooth = (from, to, value) => {
    const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
    return t * t * (3 - 2 * t);
  };

  // ---------- The woven design ----------
  // Drawn flat, looking straight down on the rug, with the far edge at the
  // top. Depth is foreshortened to about half on screen, so anything meant to
  // read as even (the lettering, the border) is drawn deeper than it is wide.
  const DESIGN_WIDTH = 4096;
  const DESIGN_HEIGHT = Math.round((DESIGN_WIDTH * HALF_Z) / HALF_X);
  const PPM = DESIGN_WIDTH / (2 * HALF_X);
  const DEPTH = 1.82;

  const FAMILY = '"Iowan Old Style", Palatino, "Book Antiqua", Georgia, serif';
  // The two lines of the name. Tracking and the pair adjustments are in ems:
  // lowercase this heavy wants a little air once it is yarn and not ink.
  const NAME = {
    text: 'zwinger',
    weight: 900,
    tracking: 0.046,
    kern: { wi: 0.014, in: 0.008, ng: -0.014, er: 0.004 },
    width: 0.572,
    swell: 0.004,
  };
  const FIRST = {
    text: 'thomas',
    weight: 700,
    tracking: 0.075,
    kern: { th: 0.01, ho: -0.006, as: 0.006 },
    ratio: 0.6,
    swell: 0.016,
  };
  // The gap between the first name's baseline and the top of the i's dot.
  const LEADING = 0.016;

  // The border: a broad gold band a hand's width in from the edge.
  const BORDER = { insetX: 0.031, insetZ: 0.03, widthX: 0.0135, widthZ: 0.019, radius: 0.017 };

  function layer() {
    const canvas = document.createElement('canvas');
    canvas.width = DESIGN_WIDTH;
    canvas.height = DESIGN_HEIGHT;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    return { canvas, ctx };
  }

  function frame(ctx, insetX, insetZ, radius) {
    ctx.roundRect(
      insetX * PPM,
      insetZ * PPM,
      DESIGN_WIDTH - 2 * insetX * PPM,
      DESIGN_HEIGHT - 2 * insetZ * PPM,
      [{ x: radius * PPM, y: radius * PPM * 1.3 }],
    );
  }

  function band(ctx, insetX, insetZ, widthX, widthZ, radius) {
    ctx.beginPath();
    frame(ctx, insetX, insetZ, radius);
    frame(ctx, insetX + widthX, insetZ + widthZ, Math.max(radius - widthX, 0.003));
    ctx.fill('evenodd');
  }

  // One line of lettering, placed glyph by glyph so pairs can be kerned by eye.
  function setLine(ctx, line, size) {
    ctx.font = `${line.weight} ${size}px ${FAMILY}`;
    ctx.letterSpacing = '0px';
    const glyphs = [];
    let nudge = 0;
    for (let i = 0; i < line.text.length; i += 1) {
      const char = line.text[i];
      if (i > 0) nudge += (line.tracking + (line.kern[line.text.slice(i - 1, i + 1)] ?? 0)) * size;
      const x = ctx.measureText(line.text.slice(0, i + 1)).width - ctx.measureText(char).width + nudge;
      glyphs.push({ char, x });
    }
    const first = ctx.measureText(line.text[0]);
    const last = ctx.measureText(line.text[line.text.length - 1]);
    const left = glyphs[0].x - first.actualBoundingBoxLeft;
    const right = glyphs[glyphs.length - 1].x + last.actualBoundingBoxRight;
    const ascent = (char) => ctx.measureText(char).actualBoundingBoxAscent;
    return {
      glyphs,
      size,
      left,
      width: right - left,
      xHeight: ascent('z'),
      ascender: Math.max(...[...line.text].map(ascent)),
      descender: Math.max(...[...line.text].map((char) => ctx.measureText(char).actualBoundingBoxDescent)),
    };
  }

  function drawLine(ctx, line, set, centreX, baseline) {
    ctx.font = `${line.weight} ${set.size}px ${FAMILY}`;
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    // Yarn cannot hold a hairline: swell every stroke by a tuft or so.
    ctx.lineWidth = line.swell * set.size * 2;
    const origin = centreX - set.left - set.width / 2;
    for (const glyph of set.glyphs) {
      ctx.fillText(glyph.char, origin + glyph.x, baseline);
      if (line.swell > 0) ctx.strokeText(glyph.char, origin + glyph.x, baseline);
    }
  }

  // The left-hand sprig, about the origin: a stem bowed outward with leaves in
  // pairs up its length and one at the tip.
  const LAUREL = { out: 0.4, half: 0.078, sag: 0.03, pairs: 6, leaf: 0.036, width: 0.0078, splay: 0.6 };

  function laurel(ctx) {
    const radius = (LAUREL.half ** 2 + LAUREL.sag ** 2) / (2 * LAUREL.sag);
    const centre = -LAUREL.out + radius;
    const sweep = Math.asin(LAUREL.half / radius);
    // From the foot (near the viewer) to the tip (towards the door).
    const at = (t) => {
      const angle = Math.PI - sweep + 2 * sweep * t;
      return {
        x: (centre + radius * Math.cos(angle)) * PPM,
        y: radius * Math.sin(angle) * PPM,
        heading: angle + Math.PI / 2,
      };
    };
    const leaf = (point, heading, scale) => {
      const length = LAUREL.leaf * PPM * scale;
      const width = LAUREL.width * PPM * scale;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(heading);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(length * 0.25, -width * 1.5, length * 0.7, -width * 1.2, length, 0);
      ctx.bezierCurveTo(length * 0.7, width * 1.2, length * 0.25, width * 1.5, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.004 * PPM;
    ctx.beginPath();
    for (let i = 0; i <= 24; i += 1) {
      const point = at(i / 24);
      if (i === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    }
    ctx.stroke();
    for (let pair = 0; pair < LAUREL.pairs; pair += 1) {
      const t = (pair + 0.35) / (LAUREL.pairs + 0.2);
      const point = at(t);
      const scale = 1 - 0.22 * t;
      leaf(point, point.heading - LAUREL.splay, scale);
      leaf(at(t + 0.035), point.heading + LAUREL.splay, scale * 0.94);
    }
    const tip = at(1);
    leaf(tip, tip.heading, 0.8);
  }

  function drawGold(ctx) {
    band(ctx, BORDER.insetX, BORDER.insetZ, BORDER.widthX, BORDER.widthZ, BORDER.radius);

    // The name, set in the cab's own serif and drawn deep.
    const centreX = DESIGN_WIDTH / 2;
    const centreZ = DESIGN_HEIGHT / 2;
    ctx.save();
    ctx.translate(centreX, centreZ);
    ctx.scale(1, DEPTH);

    let name = setLine(ctx, NAME, 400);
    name = setLine(ctx, NAME, (400 * NAME.width * PPM) / name.width);
    const first = setLine(ctx, FIRST, name.size * FIRST.ratio);

    // From the top of the first name's ascenders to the foot of the g. The
    // tallest thing on the surname's line is the dot of its i.
    const gap = (LEADING * PPM) / DEPTH;
    const firstToName = name.ascender + gap;
    const top = -(first.ascender + firstToName);
    const bottom = name.descender;
    // Centred by eye: the single descender weighs less than a full line.
    const middle = (top + bottom * 0.62) / 2;
    const nameBaseline = -middle;
    const firstBaseline = nameBaseline - firstToName;
    drawLine(ctx, NAME, name, 0, nameBaseline);
    drawLine(ctx, FIRST, first, 0, firstBaseline);

    // A tapered spindle and a diamond on each side of the first name, out to
    // the width of the surname, so the two lines make one block.
    const rule = firstBaseline - first.xHeight * 0.5;
    const reach = name.width / 2;
    const inner = first.width / 2 + 0.036 * PPM;
    const diamond = 0.0075 * PPM;
    for (const side of [-1, 1]) {
      const at = side * (inner + diamond);
      ctx.beginPath();
      ctx.moveTo(at - diamond, rule);
      ctx.lineTo(at, rule - diamond * 1.05);
      ctx.lineTo(at + diamond, rule);
      ctx.lineTo(at, rule + diamond * 1.05);
      ctx.closePath();
      ctx.fill();
      const from = side * (inner + diamond * 2 + 0.012 * PPM);
      const to = side * reach;
      const belly = from + (to - from) * 0.3;
      const thick = 0.0052 * PPM;
      ctx.beginPath();
      ctx.moveTo(from, rule);
      ctx.quadraticCurveTo(belly, rule - thick, to, rule);
      ctx.quadraticCurveTo(belly, rule + thick, from, rule);
      ctx.closePath();
      ctx.fill();
    }

    // A sprig of laurel on each side, bowed round the name like a bracket.
    const blockMiddle = (firstBaseline - first.ascender + nameBaseline) / 2;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(0, blockMiddle);
      ctx.scale(side, 1);
      laurel(ctx);
      ctx.restore();
    }
    ctx.restore();

    const metres = (pixels) => (pixels * DEPTH) / PPM;
    const fieldHalf = HALF_Z - BORDER.insetZ - BORDER.widthZ;
    return {
      nameSize: name.size / PPM,
      nameWidth: name.width / PPM,
      nameXHeight: metres(name.xHeight),
      firstWidth: first.width / PPM,
      firstXHeight: metres(first.xHeight),
      // How much field is left above the ascenders and below the g.
      clearAbove: fieldHalf + metres(firstBaseline - first.ascender),
      clearBelow: fieldHalf - metres(nameBaseline + name.descender),
      clearBelowBaseline: fieldHalf - metres(nameBaseline),
    };
  }

  function drawDesign() {
    const gold = layer();
    const lettering = drawGold(gold.ctx);

    // The same shapes, softened: how near a tuft stands to the gold.
    const soft = layer();
    soft.ctx.filter = `blur(${Math.round(0.0046 * PPM)}px)`;
    soft.ctx.drawImage(gold.canvas, 0, 0);

    // The margin outside the border is a deeper wine than the field.
    const tone = layer();
    tone.ctx.fillStyle = '#fff';
    tone.ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
    tone.ctx.fillStyle = '#000';
    tone.ctx.beginPath();
    frame(tone.ctx, BORDER.insetX + 0.006, BORDER.insetZ + 0.01, BORDER.radius);
    tone.ctx.fill();
    const toneSoft = layer();
    toneSoft.ctx.filter = 'blur(6px)';
    toneSoft.ctx.drawImage(tone.canvas, 0, 0);

    const size = DESIGN_WIDTH * DESIGN_HEIGHT;
    const out = new Uint8Array(size * 4);
    const read = (source) => source.ctx.getImageData(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT).data;
    const a = read(gold);
    const b = read(soft);
    const c = read(toneSoft);
    // The fourth channel is the slope of the softened gold from the door
    // towards the viewer: which flank of a motif a tuft stands on.
    const reach = 4 * DESIGN_WIDTH;
    for (let i = 0; i < size; i += 1) {
      const row = Math.floor(i / DESIGN_WIDTH);
      const ahead = row + 4 < DESIGN_HEIGHT ? b[(i + reach) * 4] : b[i * 4];
      const behind = row >= 4 ? b[(i - reach) * 4] : b[i * 4];
      out[i * 4] = a[i * 4];
      out[i * 4 + 1] = b[i * 4];
      out[i * 4 + 2] = c[i * 4];
      out[i * 4 + 3] = Math.max(0, Math.min(255, 128 + 2 * (ahead - behind)));
    }
    return { data: out, lettering, gold: gold.canvas };
  }

  // The design as the camera will flatten it, gold on wine, for checking the
  // lettering without waiting for a render.
  function design() {
    const drawn = drawDesign();
    const sheet = document.createElement('canvas');
    sheet.width = 3200;
    sheet.height = Math.round((3200 * DESIGN_HEIGHT) / DESIGN_WIDTH / 1.95);
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#6d1322';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    const mask = document.createElement('canvas');
    mask.width = DESIGN_WIDTH;
    mask.height = DESIGN_HEIGHT;
    const maskCtx = mask.getContext('2d');
    maskCtx.drawImage(drawn.gold, 0, 0);
    maskCtx.globalCompositeOperation = 'multiply';
    maskCtx.fillStyle = '#c9a24c';
    maskCtx.fillRect(0, 0, mask.width, mask.height);
    ctx.globalCompositeOperation = 'lighten';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(mask, 0, 0, sheet.width, sheet.height);
    return { png: sheet.toDataURL('image/png'), lettering: drawn.lettering };
  }

  // ---------- How the pile lies ----------
  // A map of the rug, one texel to about a millimetre: which way each tuft
  // leans and how far (two channels), how tall it stands after being walked
  // on, and how its dye lot came out.
  const NAP_WIDTH = 1024;
  const NAP_HEIGHT = Math.round((NAP_WIDTH * HALF_Z) / HALF_X);

  // Strokes of a hand across the pile, in metres from the middle of the rug
  // (x to the right, z towards the viewer). The pile lies along the stroke.
  // Two broad ones, as if it had just been brushed, and a few lighter touches.
  const STROKES = [
    { from: [-0.54, 0.21], via: [-0.37, 0.05], to: [-0.1, -0.21], half: 0.1, lean: 0.4, press: 0.05, weight: 1 },
    { from: [0.13, 0.2], via: [0.32, 0.13], to: [0.52, -0.05], half: 0.074, lean: 0.36, press: 0.04, weight: 0.9 },
    { from: [0.02, -0.02], via: [0.12, -0.09], to: [0.26, -0.2], half: 0.05, lean: 0.3, press: 0.02, weight: 0.45 },
    { from: [-0.2, 0.22], via: [-0.1, 0.16], to: [0.02, 0.14], half: 0.045, lean: 0.3, press: 0.02, weight: 0.4 },
    { from: [0.36, -0.12], via: [0.42, -0.17], to: [0.5, -0.2], half: 0.04, lean: 0.28, press: 0.02, weight: 0.35 },
  ];

  // Where someone stood a moment ago, facing the doors: the pile is still
  // coming back up. Metres from the middle, half sizes, and a turn of the foot.
  const TREADS = [
    { at: [-0.325, 0.085], half: [0.05, 0.085], turn: 0.2, weight: 1 },
    { at: [0.33, 0.0], half: [0.046, 0.08], turn: -0.14, weight: 0.8 },
  ];

  function napField() {
    const data = new Float32Array(NAP_WIDTH * NAP_HEIGHT * 4);
    const strokes = STROKES.map((stroke) => {
      const points = [];
      for (let i = 0; i <= 48; i += 1) {
        const t = i / 48;
        const u = 1 - t;
        points.push({
          t,
          x: u * u * stroke.from[0] + 2 * u * t * stroke.via[0] + t * t * stroke.to[0],
          z: u * u * stroke.from[1] + 2 * u * t * stroke.via[1] + t * t * stroke.to[1],
          dx: 2 * u * (stroke.via[0] - stroke.from[0]) + 2 * t * (stroke.to[0] - stroke.via[0]),
          dz: 2 * u * (stroke.via[1] - stroke.from[1]) + 2 * t * (stroke.to[1] - stroke.via[1]),
        });
      }
      return { ...stroke, points };
    });

    for (let row = 0; row < NAP_HEIGHT; row += 1) {
      for (let column = 0; column < NAP_WIDTH; column += 1) {
        const x = ((column + 0.5) / NAP_WIDTH - 0.5) * 2 * HALF_X;
        const z = ((row + 0.5) / NAP_HEIGHT - 0.5) * 2 * HALF_Z;

        // As it was laid: brushed towards the viewer and a little to the
        // right, wandering as any brushed pile does, and standing more
        // upright in some places than others.
        const angle = 1.16 + 1.3 * drift(x * 3.1, z * 3.9, 3, 3) + 0.4 * drift(x * 15, z * 15, 9, 2);
        const reach = 0.3 * (1 + 0.65 * drift(x * 5.5, z * 5.5, 17, 3));
        let leanX = Math.cos(angle) * reach;
        let leanZ = Math.sin(angle) * reach;
        let press = 0.035 * (0.5 + 0.5 * drift(x * 3.2, z * 3.2, 23, 2));

        for (const stroke of strokes) {
          let best = Infinity;
          let nearest = stroke.points[0];
          for (const point of stroke.points) {
            const distance = (x - point.x) ** 2 + (z - point.z) ** 2;
            if (distance < best) {
              best = distance;
              nearest = point;
            }
          }
          const length = Math.hypot(nearest.dx, nearest.dz) || 1;
          const tx = nearest.dx / length;
          const tz = nearest.dz / length;
          // Which side of the stroke, so the streaks run along it.
          const offset = (x - nearest.x) * -tz + (z - nearest.z) * tx;
          // The edge of a stroke is never clean: let it wander.
          const ragged = 1 + 0.3 * drift(x * 11, z * 11, 41, 2);
          const across = Math.sqrt(best) / (stroke.half * ragged);
          // Soft where the hand came down, a little crisper where it lifted off.
          const along = smooth(0, 0.34, nearest.t) * (1 - smooth(0.84, 1, nearest.t));
          const streaks = 0.84 + 0.16 * drift(offset * 44, nearest.t * 2.5, 47, 2);
          const weight = (1 - smooth(0.18, 1, across)) * along * streaks * stroke.weight;
          if (weight <= 0) continue;
          leanX += (stroke.lean * tx - leanX) * weight;
          leanZ += (stroke.lean * tz - leanZ) * weight;
          press += stroke.press * weight;
        }

        // A tread presses the pile down and pushes it on towards the door.
        for (const tread of TREADS) {
          const cosine = Math.cos(tread.turn);
          const sine = Math.sin(tread.turn);
          const lx = ((x - tread.at[0]) * cosine + (z - tread.at[1]) * sine) / tread.half[0];
          const lz = (-(x - tread.at[0]) * sine + (z - tread.at[1]) * cosine) / tread.half[1];
          const weight = (1 - smooth(0.4, 1, Math.hypot(lx, lz))) * tread.weight * (0.8 + 0.2 * drift(x * 40, z * 40, 131, 2));
          if (weight <= 0) continue;
          leanX *= 1 - 0.35 * weight;
          leanZ += (-0.2 - leanZ) * 0.6 * weight;
          press += 0.05 * weight;
        }

        // Tufts lean in small companies, not one by one.
        leanX += 0.085 * drift(x * 105, z * 105, 53, 2);
        leanZ += 0.085 * drift(x * 105, z * 105, 67, 2);

        // Dye lots: long faint streaks across the width, as the wefts ran.
        let tone = 1 + 0.055 * drift(x * 2.1, z * 46, 71, 2) + 0.035 * drift(x * 13, z * 13, 79, 2);

        // And they gather into clumps a centimetre or two across, leaning in on
        // each other with the pile parted between them. From across a room this
        // is what gives plush its tooth, so it is made strong enough to survive
        // the picture being shown small.
        const warpX = x + 0.004 * drift(x * 60, z * 60, 101, 2);
        const warpZ = z + 0.004 * drift(x * 60, z * 60, 113, 2);
        const clump = cells(warpX / 0.015, warpZ / 0.012, 83);
        const tuftlet = cells(warpX / 0.0065, warpZ / 0.0055, 97);
        const tooth = 0.62 + 0.38 * drift(x * 8, z * 8, 127, 2);
        const parting = 1 - smooth(0, 0.34, clump.gap);
        const crease = 1 - smooth(0, 0.4, tuftlet.gap);
        leanX += tooth * (0.15 * clump.dx + 0.07 * tuftlet.dx);
        leanZ += tooth * (0.15 * clump.dy + 0.07 * tuftlet.dy);
        press += tooth * (0.11 * parting + 0.05 * crease) + 0.05 * (clump.id - 0.5);
        tone *= (1 - tooth * (0.2 * parting + 0.08 * crease)) * (1 + 0.1 * (clump.id - 0.5));

        const at = (row * NAP_WIDTH + column) * 4;
        data[at] = leanX;
        data[at + 1] = leanZ;
        data[at + 2] = 1 - press;
        data[at + 3] = tone;
      }
    }
    return data;
  }

  // ---------- The shaders ----------
  const VERTEX = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

  // One pass: one ray a pixel, from a slightly different place inside it and
  // towards a slightly different part of the lamp each time. Adds its light,
  // not yet developed, to the running total.
  const TRACE = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform vec2 uOrigin;   // top-left of the picture, in cab pixels from the vanishing point
uniform vec2 uView;     // size of the picture in cab pixels
uniform float uScale;   // render pixels to a cab pixel
uniform vec2 uJitter;   // this pass's place within the pixel, -1 to 1
uniform int uPass;
uniform sampler2D uDesign;
uniform sampler2D uNap;
out vec4 fragColor;

const float PI = 3.141592653589793;
const float FOCAL = ${f(FOCAL)};
const vec3 EYE = vec3(0.0, ${f(EYE_HEIGHT)}, ${EYE_Z.toFixed(5)});
const float NEAR_EDGE = ${f(NEAR_EDGE)};

const vec2 HALF = vec2(${f(HALF_X)}, ${f(HALF_Z)});
const float CORNER = ${f(CORNER)};
const vec2 INNER = vec2(${INNER_X.toFixed(5)}, ${INNER_Z.toFixed(5)});
const float BASE = ${f(BASE)};
const float PILE = ${f(PILE)};
const float PITCH = ${f(PITCH)};
const float FUZZ = ${f(FUZZ)};
const float REACH = ${(PILE * (1 + FUZZ) * 1.08).toFixed(5)};
const float TOP = ${(BASE + PILE * (1 + FUZZ) * 1.08 + 0.001 + SWELL_MAX).toFixed(5)};

const float ROPE_R = ${f(ROPE_RADIUS)};
const float ROPE_OUT = 0.0030;
const float ROPE_Y = 0.0058;
const float ROPE_K = ${ROPE_K.toFixed(4)};

const float FRINGE_R = ${f(FRINGE_RADIUS)};
const float FRINGE_PITCH = ${f(FRINGE_PITCH)};
const float FRINGE_K = ${((2 * Math.PI) / 0.0044).toFixed(2)};

const vec2 LIFT_AT = vec2(${f(LIFT.x)}, ${f(LIFT.z)});
const float LIFT_R = ${f(LIFT.radius)};
const float LIFT_H = ${f(LIFT.height)};

const float STEP = 0.00022;
const float DENSITY = 1900.0;
const int STEPS = 560;
// How much of a tuft's shadow reaches its neighbours: yarn passes light on.
const float SHADOW = 0.62;

// The lamp in the cab ceiling: overhead, a little towards the doors, and broad.
const vec3 SUN = vec3(0.0, 0.97662, -0.21486);
const float LAMP = 0.20;
const vec3 KEY = vec3(0.88, 0.74, 0.55);
// What comes back off the walls and the floor: fainter, and not as warm.
const vec3 AMBIENT = vec3(0.30, 0.275, 0.26);
// The open doorway: a low, cool light from beyond the far edge.
const vec3 DOOR = vec3(0.10, 0.115, 0.135);
const vec3 DOOR_DIR = vec3(0.0, 0.4191, -0.9080);
// How strongly the tips of the pile catch light when seen at a low angle.
const float FROST = 0.4;
// What comes up off the oak floor, onto anything that faces it.
const vec3 FLOOR_GLOW = vec3(0.30, 0.185, 0.10);
// The lit walls and ceiling, as a fibre's shine sees them.
const vec3 ROOM_SHINE = vec3(0.36, 0.277, 0.194);

const vec3 FIELD = ${linear('#741224')};
const vec3 FIELD_B = ${linear('#80182a')};
const vec3 FIELD_C = ${linear('#670d1e')};
const vec3 MARGIN = ${linear('#4f0a18')};
const vec3 GOLD = ${linear('#c4963a')};
const vec3 GOLD_B = ${linear('#d9b052')};
const vec3 GOLD_C = ${linear('#a67a28')};
const vec3 ROPE = ${linear('#b38a35')};
const vec3 FRINGE = ${linear('#c4a769')};

float sq(float v) { return v * v; }

vec3 hash(ivec2 c, int k) {
  uvec3 v = uvec3(uint(c.x + 100000), uint(c.y + 100000), uint(k));
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) * (1.0 / 4294967295.0);
}

// No woven edge is dead straight: the sides bow and waver by a few
// millimetres, each in its own way.
float wobble(vec2 p) {
  return 0.0030 * sin(p.x * 13.0 + 1.9 * sin(p.x * 3.7 + 0.7) + p.y * 9.0 + 1.0)
       + 0.0010 * sin(p.x * 31.0 - p.y * 13.0 + 2.0)
       + 0.0005 * sin(p.x * 71.0 + p.y * 5.0 + 0.3)
       + 0.0026 * sin(p.y * 24.0 + 1.4 * sin(p.y * 9.0) + p.x * 5.0 + 0.5)
       + 0.0010 * sin(p.y * 53.0 - p.x * 3.0 + 1.0);
}

// Signed distance to the rug's outline on the floor, and the way out of it.
float outline(vec2 p, out vec2 dir) {
  vec2 q = abs(p) - INNER;
  vec2 s = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  float d;
  if (q.x > 0.0 && q.y > 0.0) {
    float l = length(q);
    dir = q / l * s;
    d = l - CORNER;
  } else if (q.x > q.y) {
    dir = vec2(s.x, 0.0);
    d = q.x - CORNER;
  } else {
    dir = vec2(0.0, s.y);
    d = q.y - CORNER;
  }
  return d + wobble(p);
}

// How far round the outline a point is, clockwise from the middle of the far edge.
float along(vec2 p) {
  vec2 q = abs(p) - INNER;
  float arc = 0.5 * PI * CORNER;
  if (q.x > 0.0 && q.y > 0.0) {
    if (p.x > 0.0 && p.y < 0.0) return INNER.x + CORNER * atan(q.x, q.y);
    if (p.x > 0.0) return INNER.x + arc + 2.0 * INNER.y + CORNER * atan(q.y, q.x);
    if (p.y > 0.0) return 3.0 * INNER.x + 2.0 * arc + 2.0 * INNER.y + CORNER * atan(q.x, q.y);
    return 3.0 * INNER.x + 3.0 * arc + 4.0 * INNER.y + CORNER * atan(q.y, q.x);
  }
  if (q.x > q.y) {
    if (p.x > 0.0) return INNER.x + arc + (p.y + INNER.y);
    return 3.0 * INNER.x + 3.0 * arc + 2.0 * INNER.y + (INNER.y - p.y);
  }
  if (p.y > 0.0) return INNER.x + 2.0 * arc + 2.0 * INNER.y + (INNER.x - p.x);
  return p.x < 0.0 ? 4.0 * INNER.x + 4.0 * arc + 4.0 * INNER.y + p.x : p.x;
}

// How far the near right corner has curled up off the floor, and its slope.
float lift(vec2 p, out vec2 grad) {
  vec2 q = p - LIFT_AT;
  float l = length(q);
  float s = clamp(1.0 - l / LIFT_R, 0.0, 1.0);
  grad = l > 1e-5 ? q * (-6.0 * LIFT_H * s * (1.0 - s) / (l * LIFT_R)) : vec2(0.0);
  return LIFT_H * s * s * (3.0 - 2.0 * s);
}

// A soft mat never lies quite flat: a low ripple runs through the body, a
// quarter of a metre from crest to crest. Returns the rise and its slope.
float swellAt(vec2 p, out vec2 grad) {
  float env = 0.55 + 0.45 * sin(p.x * 2.9 + 1.2);
  float a = p.x * 20.0 + p.y * 14.0 + 0.8;
  float b = p.x * 6.1 + 1.0;
  float c = p.y * 9.3 + 0.3;
  float e = p.x * 43.0 - p.y * 31.0 + 2.0;
  vec2 curl;
  float up = lift(p, curl);
  grad = curl + vec2(
    0.0026 * (1.305 * cos(p.x * 2.9 + 1.2) * sin(a) + env * 20.0 * cos(a)) + 0.00793 * cos(b) * sin(c) + 0.0344 * cos(e),
    0.0026 * env * 14.0 * cos(a) + 0.01209 * sin(b) * cos(c) - 0.0248 * cos(e));
  return 0.0026 * env * sin(a) + 0.0013 * sin(b) * sin(c) + 0.0008 * sin(e) + up;
}

// The slab the pile grows from: flat on top, rolled over at the edge, and not
// lying quite flat. Returns the distance to its skin, with the normal there,
// the spot on the unrolled skin the nearest tuft is rooted at, how far round
// the roll that spot is (0 on top, a quarter turn at the floor, and -1 for the
// air under the curled corner), the way out of the rug and how far in from the
// roll the spot lies.
float slab(vec3 p, out vec3 n, out vec2 root, out float lie, out vec2 dir, out float inset) {
  float d2 = outline(p.xz, dir);
  vec2 slope;
  float swell = swellAt(p.xz, slope);
  vec2 w = vec2(d2 + BASE, p.y - swell);
  inset = max(-w.x, 0.0);
  float d;
  if (w.x <= 0.0) {
    // The slope is slight, so the light is given a little more of it to find.
    n = normalize(vec3(-2.5 * slope.x, 1.0, -2.5 * slope.y));
    root = p.xz;
    lie = 0.0;
    d = w.y - BASE;
  } else {
    float wy = max(w.y, 1e-5);
    float l = length(vec2(w.x, wy));
    lie = atan(w.x, wy);
    n = vec3(dir.x * w.x, wy, dir.y * w.x) / l;
    root = p.xz + dir * (BASE * lie - w.x);
    d = l - BASE;
  }
  // Under the curled corner there is air, and then the floor.
  vec2 unused;
  float under = lift(p.xz, unused) - p.y;
  if (under > d) {
    lie = -1.0;
    return under;
  }
  return d;
}

// One sample of the pile: how thickly yarn fills the spot, and whose yarn.
// The pile is tufts on a loose grid. Each leans the way the nap map says, give
// or take, swells towards its tip the way cut yarn blooms, and ends in a dome
// with a few stray filaments standing proud of it.
float tuft(vec2 root, float d, float lie, vec3 n, vec2 dir, float inset,
           out vec3 albedo, out vec3 T, out float tN, out float gold, out float sunk, out float flank, out float glint) {
  albedo = vec3(0.0);
  T = n;
  tN = 2.0;
  gold = 0.0;
  sunk = 0.0;
  flank = 0.0;
  glint = 0.5;
  vec4 nap = textureLod(uNap, clamp((root + HALF) / (2.0 * HALF), 0.001, 0.999), 0.0);
  // Over the roll the pile hangs outward, and it begins to before the roll.
  vec2 G = nap.xy + dir * (0.50 * smoothstep(0.05, 1.1, lie) + 0.14 * (1.0 - smoothstep(0.0, 0.03, inset)));
  float hN = clamp(d / PILE, 0.0, 1.3);
  float bend = PILE * pow(hN, 1.6);
  ivec2 cell = ivec2(floor((root - G * bend) / PITCH));
  float best = 1e9;
  vec2 centre = vec2(0.0);
  vec2 lean = vec2(0.0);
  vec3 rnd = vec3(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      ivec2 c = cell + ivec2(i, j);
      vec3 r1 = hash(c, 1);
      vec3 r2 = hash(c, 2);
      vec2 cc = (vec2(c) + 0.5 + (r1.xy - 0.5) * 0.86) * PITCH;
      vec2 ll = G + (r2.xy - 0.5) * 0.26;
      float dd = distance(root, cc + ll * bend);
      if (dd < best) {
        best = dd;
        centre = cc;
        lean = ll;
        rnd = vec3(r1.z, r2.z, fract(r1.z * 7.31 + r2.z * 3.17));
      }
    }
  }
  // The weaver's lines wander by a tuft or so, and near the edge they keep
  // the edge company, wherever it has wavered to.
  vec2 hand = centre
    + 0.0019 * vec2(sin(centre.y * 19.0 + centre.x * 4.0 + 1.3), sin(centre.x * 13.0 - centre.y * 7.0 + 0.4))
    + 0.0009 * vec2(sin(centre.y * 83.0 - centre.x * 31.0), sin(centre.x * 71.0 + centre.y * 43.0 + 2.0))
    + dir * (wobble(centre) * (1.0 - smoothstep(0.050, 0.085, inset)));
  vec4 design = textureLod(uDesign, clamp((hand + HALF) / (2.0 * HALF), 0.002, 0.998), 0.0);
  gold = step(0.5 + (rnd.z - 0.5) * 0.06, design.r);
  // The pile is carved low round the gold, deepest against it, and the gold's
  // own shoulders are rounded off, so it stands proud like a relief.
  float carve = (1.0 - gold) * smoothstep(0.02, 0.46, design.g);
  float shoulder = gold * (1.0 - smoothstep(0.50, 0.90, design.g));
  sunk = carve;
  // Positive on the door side of a motif, negative on the viewer's side.
  flank = clamp((design.a - 0.50196) * 2.7128, -1.0, 1.0);
  glint = rnd.x;
  float rim = 1.0 - smoothstep(0.55, 1.20, lie);
  float len = PILE * nap.z * (0.92 + 0.08 * rnd.x) * rim
            * (1.0 - 0.58 * carve) * (1.0 + 0.05 * gold - 0.14 * shoulder);
  float girth = PITCH * 0.66;
  // A domed tip: the middle of a tuft stands taller than its edge.
  len *= 1.0 - 0.13 * sq(min(best / girth, 1.0));
  tN = d / max(len, 1e-5);
  if (tN >= 1.0 + FUZZ) return 0.0;
  float radius = girth * mix(0.80, 1.0, smoothstep(0.30, 0.95, tN));
  float body = smoothstep(radius, radius * 0.42, best);
  // Filaments within the yarn, following its lean.
  float filament = hash(ivec2(floor((root - lean * bend) / (PITCH * 0.21))), 7).x;
  float cover = tN > 1.0
    ? body * step(0.70, filament) * (1.0 - (tN - 1.0) / FUZZ) * 0.5
    : body * (0.72 + 0.45 * filament);

  // The lean, turned round the roll with the skin it grows from.
  float out_ = dot(lean, dir);
  float side = dot(lean, vec2(-dir.y, dir.x));
  vec3 leanW = vec3(dir.x * cos(lie), -sin(lie), dir.y * cos(lie)) * out_ + vec3(-dir.y, 0.0, dir.x) * side;
  if (lie == 0.0) leanW = vec3(lean.x, 0.0, lean.y);
  vec3 stray = (hash(ivec2(floor(root / (PITCH * 0.33))), 13) - 0.5) * mix(0.34, 0.62, gold);
  // Cut yarn at the lip of a carving blooms out over it: towards the door on
  // the door side, where the lamp finds it, and towards the viewer on the other.
  vec3 splay = vec3(0.0, 0.0, -0.95 * flank * gold * smoothstep(0.30, 1.0, hN));
  T = normalize(n + leanW * (1.9 * pow(hN, 0.6)) + stray + splay);

  vec3 wine = mix(mix(FIELD, FIELD_B, smoothstep(0.60, 1.0, rnd.y)), FIELD_C, smoothstep(0.40, 0.0, rnd.y));
  wine = mix(wine, MARGIN * (0.94 + 0.12 * rnd.y), design.b) * nap.w;
  vec3 thread = mix(mix(GOLD, GOLD_B, smoothstep(0.60, 1.0, rnd.y)), GOLD_C, smoothstep(0.40, 0.0, rnd.y));
  thread *= mix(1.0, nap.w, 0.6);
  albedo = mix(wine, thread, gold);
  return cover;
}

// How much of the lamp reaches a point in the pile, past the tufts above it.
float sunlight(vec3 p, vec3 L, float jitter) {
  float tau = 0.0;
  float s = 0.00030 * (0.6 + 0.8 * jitter);
  for (int k = 0; k < 8; k++) {
    float next = s * 1.6 + 0.00012;
    vec3 q = p + L * s;
    if (q.y > TOP) break;
    vec3 n;
    vec2 root;
    float lie;
    vec2 dir;
    float inset;
    float d = slab(q, n, root, lie, dir, inset);
    if (d < 0.0) return 0.0;
    if (d < REACH && lie >= 0.0) {
      vec3 albedo;
      vec3 T;
      float tN;
      float gold;
      float sunk;
      float flank;
      float glint;
      tau += tuft(root, d, lie, n, dir, inset, albedo, T, tN, gold, sunk, flank, glint) * (next - s);
    }
    s = next;
  }
  return exp(-tau * DENSITY * SHADOW);
}

// Yarn in light. A fibre is not a surface: it shines along a cone round its
// own length. Leaning away from the eye, that cone looks up into the lit room
// and the pile reads light; leaning towards it, the cone looks down into the
// pile and the same yarn reads dark. That is all a brush mark is.
vec3 lightFibre(vec3 albedo, vec3 T, vec3 n, float tN, float gold, float sunk, float flank, float glint,
                vec3 V, vec3 L, float lit, float lamp, float door, float height) {
  float depth = clamp(tN, 0.0, 1.0);
  // Light that has been down among the fibres comes back deeper in colour.
  vec3 deep = pow(albedo, vec3(1.0 + mix(0.50, 0.85, gold) * (1.0 - depth)));
  // Less of the room reaches a root than a tip, or the floor of a carved groove.
  float open = mix(0.05, 1.0, pow(depth, 1.6)) * (1.0 - 0.80 * sunk);
  // A dense pile scatters the lamp about inside itself: it is lit like a
  // soft surface, whichever way its fibres run.
  float wrap = clamp(0.58 + 0.42 * dot(n, L), 0.0, 1.0);
  // The lamp hangs a little towards the doors, so the door side of anything
  // carved catches it and the viewer's side lies in its shade.
  lit *= 1.0 + (flank > 0.0 ? 0.24 : mix(0.42, 0.30, gold)) * flank;
  vec3 key = KEY * (lit * lamp);
  float dim = 0.78 + 0.22 * lamp;
  float diffuse = wrap * (1.0 - 0.60 * sunk);
  vec3 H = normalize(L + V);
  float sheen = sqrt(max(0.0, 1.0 - sq(dot(T, H))));
  float broad = pow(sheen, mix(4.5, 6.0, gold));
  float tight = pow(sheen, mix(36.0, 16.0, gold));
  // Wool's shine is its own colour. The gold is a lustrous yarn: its shine is
  // tighter, stronger and nearly white, and no two tufts of it shine alike.
  vec3 gloss = mix(mix(albedo, vec3(1.0), 0.03), mix(albedo, vec3(1.0, 0.86, 0.55), 0.55), gold);
  vec3 room = (AMBIENT * mix(0.55, 1.0, smoothstep(0.0, 0.014, height)) + FLOOR_GLOW * (1.0 - n.y)) * dim;
  vec3 c = deep * (room * open + key * diffuse);
  c += gloss * key * wrap * (mix(1.2, 0.8, gold) * broad + mix(0.12, 3.4 * (0.30 + 1.4 * glint), gold) * tight);
  // How high into the room the fibre's cone of shine reaches.
  float cone = -dot(T, V);
  float reach = cone * T.y + sqrt(max(0.0, (1.0 - cone * cone) * (1.0 - T.y * T.y)));
  c += gloss * ROOM_SHINE * (mix(1.0, 1.9, gold) * smoothstep(-0.30, 0.75, reach) * open * dim);
  // Seen at a low angle the tips of a pile catch the light like frost, more
  // so the lower the angle, and the doorway's own light skims across them.
  float tip = smoothstep(0.55, 1.0, depth) * (1.0 - 0.6 * sunk);
  float graze = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 4.0);
  c += mix(albedo, vec3(1.0), 0.02) * tip * (KEY * (lamp * FROST * graze) + DOOR * (door * (0.5 + 0.9 * max(flank, 0.0))));
  return c;
}

// The twisted rope round the foot of the slab, a little uneven all the way.
float rope(vec3 p) {
  vec2 dir;
  float d2 = outline(p.xz, dir);
  float s = along(p.xz);
  vec2 unused;
  vec2 c = vec2(d2 - ROPE_OUT - 0.0007 * sin(s * 31.0 + 1.0), p.y - ROPE_Y - lift(p.xz, unused) - 0.0006 * sin(s * 47.0 + 2.0));
  float r = length(c);
  if (r > ROPE_R * 2.6) return r - ROPE_R * 1.25;
  float th = atan(c.y, c.x);
  float thick = ROPE_R * (1.0 + 0.08 * sin(s * 19.0) + 0.05 * sin(s * 67.0 + 0.7));
  return r - thick - ROPE_R * 0.18 * cos(3.0 * th - s * ROPE_K + 0.5 * sin(s * 13.0));
}

// The fringe on the two short ends: loose twisted cords lying on the floor,
// knotted to the edge in fours. No two knots lie alike: each swings its own
// way, some keep their cords together and some let them fan, lengths differ
// by a third, a few cords are kinked where they were stepped on, and one in
// six has strayed across its neighbours and lies on top of them.
float fringe(vec3 p, bool near, out float tint) {
  tint = 0.5;
  float u = abs(p.x) - HALF.x;
  if (!near) {
    float box = max(max(max(-0.008 - u, u - 0.084), abs(p.z) - (INNER.y + 0.050)), p.y - 0.022);
    if (box > 0.003) return box;
  }
  int side = p.x < 0.0 ? 0 : 1;
  float sx = p.x < 0.0 ? -1.0 : 1.0;
  float best = 1e3;
  int k0 = int(floor(p.z / FRINGE_PITCH + 0.5));
  for (int i = -8; i <= 8; i++) {
    int k = k0 + i;
    vec3 r = hash(ivec2(k, side * 977 + 31), 5);
    vec3 r2 = hash(ivec2(k, side * 977 + 31), 6);
    int bunch = int(floor(float(k) / 4.0));
    vec3 g = hash(ivec2(bunch, side * 977 + 57), 8);
    float zc = (float(k) + (r.x - 0.5) * 0.9) * FRINGE_PITCH;
    if (abs(zc) > INNER.y + 0.003) continue;
    float knot = (float(bunch) * 4.0 + 1.5 + (g.x - 0.5) * 1.3) * FRINGE_PITCH;
    float stray = step(0.84, r2.x);
    float len = 0.060 * mix(0.64, 1.0, r.y) * mix(0.88, 1.05, g.y) + 0.005 * stray;
    float loose = mix(0.25, 1.0, smoothstep(0.0, 0.8, g.y));
    float swing = (g.z - 0.5) * 0.36;
    float fan = 0.10 * zc / INNER.y + swing + (r.z - 0.5) * 0.18 * loose
              + stray * (r2.y < 0.5 ? -1.0 : 1.0) * (0.14 + 0.18 * r2.z);
    float curl = (fract(r2.y * 7.0) - 0.5) * 3.2;
    float kinkAt = len * (0.35 + 0.40 * fract(r.z * 11.0));
    float kink = step(0.78, fract(r2.z * 5.0)) * (fract(r.x * 13.0) - 0.5) * 1.2;
    float run = clamp(u + 0.004, 0.0, len);
    float spread = 0.16 + 0.84 * smoothstep(0.0, 0.020, run) * loose;
    float zl = mix(knot, zc, spread) + fan * run + curl * run * run + kink * max(run - kinkAt, 0.0);
    float slope = fan + 2.0 * curl * run + kink * step(kinkAt, run);
    float radius = FRINGE_R * (0.76 + 0.48 * r.x);
    vec2 unused;
    float hang = lift(vec2(sx * HALF.x, knot), unused);
    // Down off the edge of the rug, then along the floor, some lying on others.
    float yc = radius + 0.0002 + fract(r2.x * 9.0) * 0.0026 + (0.0046 + hang) * exp(-run / (0.007 + 1.6 * hang))
             + 0.0004 * sin(run * 150.0 + r.x * 6.2832)
             + stray * radius * 1.9 * smoothstep(0.006, 0.020, run) * (1.0 - smoothstep(len - 0.012, len, run));
    vec2 c = vec2((p.z - zl) / sqrt(1.0 + slope * slope), p.y - yc);
    float past = max(u + 0.004 - len, 0.0);
    float th = atan(c.y, c.x);
    float d = length(vec3(c, past)) - radius - radius * 0.17 * cos(2.0 * th - run * FRINGE_K + r.x * 6.2832);
    if (d < best) {
      best = d;
      tint = r2.z;
    }
  }
  return best;
}

float trim(vec3 p) {
  float tint;
  return min(rope(p), fringe(p, false, tint));
}

vec3 lightTrim(vec3 p, vec3 V, vec3 L, vec3 rp, float lamp, float door) {
  const vec2 e = vec2(0.00012, 0.0);
  vec3 N = normalize(vec3(
    trim(p + e.xyy) - trim(p - e.xyy),
    trim(p + e.yxy) - trim(p - e.yxy),
    trim(p + e.yyx) - trim(p - e.yyx)));
  float tint;
  float dFringe = fringe(p, false, tint);
  bool isRope = rope(p) < dFringe;
  vec3 base = isRope
    ? ROPE
    : mix(FRINGE * (0.74 + 0.36 * tint), FRINGE * vec3(1.08, 1.03, 0.92), step(0.8, tint));
  // Spun yarn is a little rough all over.
  N = normalize(N + (rp - 0.5) * (isRope ? 0.34 : 0.46));
  // Darker close to the floor, tucked in under the pile, and between cords.
  float nook = clamp(0.5 + 0.5 * trim(p + N * 0.0022) / 0.0022, 0.0, 1.0);
  float ao = mix(0.34, 1.0, smoothstep(0.0, 0.0075, p.y)) * mix(0.45, 1.0, nook);
  if (!isRope) ao *= mix(0.45, 1.0, smoothstep(0.0, 0.016, abs(p.x) - HALF.x));
  float nl = dot(N, L);
  float diffuse = clamp(0.30 + 0.70 * nl, 0.0, 1.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), isRope ? 26.0 : 16.0);
  float rimLight = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 key = KEY * lamp;
  vec3 c = base * ao * (AMBIENT * (0.9 * (0.78 + 0.22 * lamp)) + key * diffuse
                        + DOOR * (door * clamp(0.3 + 0.7 * dot(N, DOOR_DIR), 0.0, 1.0)));
  c += vec3(1.0, 0.88, 0.62) * key * ao * ((isRope ? 0.30 : 0.15) * spec + 0.04 * rimLight);
  return c;
}

// The lamp pools its light on the door side of the middle of the mat and
// lets the corners and the near edge fall away.
float pool(vec3 p) {
  return mix(0.62, 1.10, exp(-(sq((p.x - 0.03) / 0.62) + sq((p.z + 0.11) / 0.42))));
}

// The doorway's light reaches less far the nearer the viewer.
float doorway(vec3 p) {
  return exp(-(p.z + HALF.y) / 0.45);
}

void main() {
  vec3 rp = hash(ivec2(gl_FragCoord.xy), 101 + uPass);
  // A lens is a touch softer towards the back of what it looks at.
  float below = uOrigin.y + (uView.y * uScale - gl_FragCoord.y) / uScale;
  float far = clamp((NEAR_EDGE - below) / 100.0, 0.0, 1.0);
  vec2 frag = gl_FragCoord.xy + uJitter * mix(0.80, 0.80 + 0.40 * uScale, far);
  vec2 px = vec2(frag.x, uView.y * uScale - frag.y) / uScale;
  vec2 s = uOrigin + px;
  vec3 rd = normalize(vec3(s.x, -s.y, -FOCAL));
  vec3 V = -rd;

  // Somewhere on the lamp.
  float turn = 6.2831853 * rp.y;
  vec2 disc = sqrt(rp.x) * vec2(cos(turn), sin(turn)) * LAMP;
  vec3 L = normalize(SUN + vec3(disc.x, 0.22 * disc.y, disc.y));

  float tFloor = -EYE.y / rd.y;
  float t = (TOP - EYE.y) / rd.y;
  t += STEP * rp.z;

  vec3 C = vec3(0.0);
  float A = 0.0;
  bool solid = false;
  float lit = 1.0;

  for (int i = 0; i < STEPS; i++) {
    if (t >= tFloor) break;
    vec3 p = EYE + rd * t;
    vec2 e = abs(p.xz) - (HALF + vec2(0.084, 0.024));
    float outside = max(e.x, e.y);
    if (outside > 0.0) {
      t += max(outside * 0.9, 0.0004);
      continue;
    }
    float dTrim = trim(p);
    if (dTrim < 0.00010) {
      C += (1.0 - A) * lightTrim(p, V, L, hash(ivec2(gl_FragCoord.xy), 211 + uPass), pool(p), doorway(p));
      A = 1.0;
      solid = true;
      break;
    }
    vec3 n;
    vec2 root;
    float lie;
    vec2 dir;
    float inset;
    float dSlab = slab(p, n, root, lie, dir, inset);
    if (dSlab < 0.00022) {
      // Down between the tufts to the backing.
      vec4 design = textureLod(uDesign, clamp((root + HALF) / (2.0 * HALF), 0.002, 0.998), 0.0);
      vec3 backing = mix(mix(FIELD_C, MARGIN, design.b), GOLD_C, step(0.5, design.r)) * 0.05;
      C += (1.0 - A) * backing * (AMBIENT + KEY * 0.3);
      A = 1.0;
      solid = true;
      break;
    }
    if (lie < 0.0) {
      // In the air under the curled corner.
      t += max(min(dSlab, dTrim) * 0.8, 0.00012);
      continue;
    }
    if (dSlab < REACH) {
      vec3 albedo;
      vec3 T;
      float tN;
      float gold;
      float sunk;
      float flank;
      float glint;
      float cover = tuft(root, dSlab, lie, n, dir, inset, albedo, T, tN, gold, sunk, flank, glint);
      float stride = min(STEP, max(dTrim * 0.7, 0.00006));
      if (cover > 0.0) {
        float w = (1.0 - A) * (1.0 - exp(-DENSITY * cover * stride));
        // Worth asking the lamp only for samples that will show.
        if (w > 0.002) lit = sunlight(p, L, hash(ivec2(gl_FragCoord.xy) + ivec2(i * 7, i * 13), 307 + uPass).x);
        C += w * lightFibre(albedo, T, n, tN, gold, sunk, flank, glint, V, L, lit, pool(p), doorway(p), p.y);
        A += w;
        if (A > 0.996) break;
      }
      t += stride;
    } else {
      t += max(min(dSlab - REACH, dTrim) * 0.8, 0.00012);
    }
  }

  // What is left of the ray reaches the floor: the rug's shadow lies there,
  // tight against its foot and wide and faint beyond, with a little of the
  // rug's own colour thrown back into it.
  if (!solid && A < 0.998) {
    vec3 pf = EYE + rd * tFloor;
    vec2 dir;
    // The lamp is behind the rug, so the shadow leans towards the viewer, and
    // it is deepest on the side away from the lamp: towards the viewer and out
    // past either end. Hard against the foot of the rug it is nearly black.
    float d2 = outline(pf.xz - vec2(0.0, 0.005), dir);
    float out1 = max(d2 - 0.0078, 0.0);
    vec2 unused;
    float raised = lift(pf.xz, unused);
    float away = clamp(0.6 * smoothstep(-0.25, 0.30, pf.z) + 0.4 * smoothstep(0.35, 0.62, abs(pf.x)), 0.0, 1.0);
    float body = 0.80 * exp(-out1 / (0.0048 + 0.5 * raised))
               + mix(0.30, 0.50, away) * exp(-out1 / 0.024)
               + mix(0.12, 0.27, away) * exp(-out1 / 0.075);
    float tint;
    float cords = max(fringe(vec3(pf.x, 0.0, pf.z - 0.0012), true, tint), 0.0);
    float u = abs(pf.x) - HALF.x;
    vec2 off = vec2(max(max(-u, u - 0.060), 0.0), max(abs(pf.z) - INNER.y - 0.006, 0.0));
    float skirt = 0.72 * exp(-cords / 0.0030) + 0.30 * exp(-length(off) / 0.016);
    float shadow = 1.0 - (1.0 - min(body, mix(0.91, 0.78, clamp(raised / LIFT_H, 0.0, 1.0)))) * (1.0 - skirt);
    float edge = min(min(px.x, uView.x - px.x), min(px.y, uView.y - px.y));
    shadow *= smoothstep(0.0, 9.0, edge);
    vec3 bounce = FIELD * 0.07 * smoothstep(0.004, 0.02, out1) * exp(-out1 / 0.03) * (1.0 - smoothstep(0.0, 0.03, u));
    C += (1.0 - A) * shadow * bounce;
    A += (1.0 - A) * shadow;
  }

  fragColor = vec4(C, A);
}`;

  // The last pass: average the passes and develop the picture as film would,
  // with a shoulder so the sheen rolls off instead of clipping.
  const DEVELOP = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uSum;
uniform float uCount;
uniform float uExposure;
out vec4 fragColor;

vec3 film(vec3 x) {
  // A little more contrast in the dark end, a straight middle, and a
  // shoulder from the knee upward that never quite reaches white.
  const float knee = 0.42;
  x = pow(max(x, 0.0), vec3(1.07));
  vec3 over = max(x - knee, 0.0) / (1.0 - knee);
  return mix(x, knee + (1.0 - knee) * (1.0 - exp(-over)), step(knee, x));
}

vec3 encode(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec4 sum = texelFetch(uSum, ivec2(gl_FragCoord.xy), 0) / uCount;
  float A = clamp(sum.a, 0.0, 1.0);
  vec3 straight = sum.a > 1e-4 ? sum.rgb / sum.a : vec3(0.0);
  fragColor = vec4(encode(film(straight * uExposure)) * A, A);
}`;

  // ---------- Rendering ----------
  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || 'The shader did not compile.');
    }
    return shader;
  }

  function link(gl, fragment) {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(program, 0, 'position');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'The program did not link.');
    }
    return program;
  }

  const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

  // A low-discrepancy sequence, so a few passes already cover the pixel evenly.
  function halton(index, base) {
    let result = 0;
    let fraction = 1 / base;
    let i = index;
    while (i > 0) {
      result += fraction * (i % base);
      i = Math.floor(i / base);
      fraction /= base;
    }
    return result;
  }
  // Uniform 0..1 to a tent over -1..1: most rays near the pixel's middle.
  const tent = (u) => (u < 0.5 ? Math.sqrt(2 * u) - 1 : 1 - Math.sqrt(2 - 2 * u));

  async function render({ scale = 4, passes = 64, quality = 0.94, exposure = 1, backdrop = null } = {}) {
    const started = performance.now();
    const width = Math.round(VIEW.width * scale);
    const height = Math.round(VIEW.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error('This browser has no WebGL 2.');
    // A GPU that gives up says so late, and by then the canvas is blank.
    let lost = false;
    canvas.addEventListener('webglcontextlost', () => {
      lost = true;
    });
    const alive = (when) => {
      if (lost || gl.isContextLost()) throw new Error(`The GPU gave up ${when}. Try fewer passes or a smaller scale.`);
    };
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This GPU cannot render to a float texture.');
    const deepFloat = Boolean(gl.getExtension('EXT_float_blend'));

    const trace = link(gl, TRACE);
    const develop = link(gl, DEVELOP);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const drawn = drawDesign();
    const designTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, designTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, DESIGN_WIDTH, DESIGN_HEIGHT, 0, gl.RGBA, gl.UNSIGNED_BYTE, drawn.data);
    const napTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, napTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, NAP_WIDTH, NAP_HEIGHT, 0, gl.RGBA, gl.FLOAT, napField());
    for (const unit of [gl.TEXTURE0, gl.TEXTURE1]) {
      gl.activeTexture(unit);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    // The running total of the passes.
    const sum = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, sum);
    gl.texStorage2D(gl.TEXTURE_2D, 1, deepFloat ? gl.RGBA32F : gl.RGBA16F, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('The float framebuffer is not usable on this GPU.');
    }

    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(trace);
    gl.uniform1i(gl.getUniformLocation(trace, 'uDesign'), 0);
    gl.uniform1i(gl.getUniformLocation(trace, 'uNap'), 1);
    gl.uniform2f(gl.getUniformLocation(trace, 'uOrigin'), VIEW.left, VIEW.top);
    gl.uniform2f(gl.getUniformLocation(trace, 'uView'), VIEW.width, VIEW.height);
    gl.uniform1f(gl.getUniformLocation(trace, 'uScale'), scale);
    const jitterAt = gl.getUniformLocation(trace, 'uJitter');
    const passAt = gl.getUniformLocation(trace, 'uPass');

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.enable(gl.SCISSOR_TEST);
    // In tiles, so no single draw runs long enough to trip the GPU watchdog.
    // Reading a pixel back after each row is what makes the browser wait for
    // the GPU: finish() only hands the work over, and a picture asked for
    // while a long queue is still being worked through comes back blank.
    const tile = 256;
    const settled = new Float32Array(4);
    for (let pass = 0; pass < passes; pass += 1) {
      gl.uniform2f(jitterAt, tent(halton(pass + 1, 2)), tent(halton(pass + 1, 3)));
      gl.uniform1i(passAt, pass);
      for (let y = 0; y < height; y += tile) {
        for (let x = 0; x < width; x += tile) {
          gl.scissor(x, y, tile, tile);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, settled);
        await pause();
        alive(`during pass ${pass + 1} of ${passes}`);
      }
    }

    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(develop);
    gl.uniform1i(gl.getUniformLocation(develop, 'uSum'), 2);
    gl.uniform1f(gl.getUniformLocation(develop, 'uCount'), passes);
    gl.uniform1f(gl.getUniformLocation(develop, 'uExposure'), exposure);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    alive('while developing the picture');

    const picture = document.createElement('canvas');
    picture.width = width;
    picture.height = height;
    const pictureCtx = picture.getContext('2d', { willReadFrequently: true });
    pictureCtx.drawImage(canvas, 0, 0);
    await pause();
    alive('while saving the picture');
    // The middle of the mat is solid pile. If it is not, nothing was drawn.
    const middle = pictureCtx.getImageData(Math.round(width / 2), Math.round(height / 2), 1, 1).data;
    if (middle[3] < 250) throw new Error('The picture came out empty.');
    const webp = picture.toDataURL('image/webp', quality);

    // A proof over a flat floor colour, for looking at.
    let proof = null;
    if (backdrop) {
      const sheet = document.createElement('canvas');
      sheet.width = width;
      sheet.height = height;
      const sheetCtx = sheet.getContext('2d');
      sheetCtx.fillStyle = backdrop;
      sheetCtx.fillRect(0, 0, width, height);
      sheetCtx.drawImage(picture, 0, 0);
      proof = sheet.toDataURL('image/png');
    }

    return {
      webp,
      proof,
      width,
      height,
      passes,
      seconds: (performance.now() - started) / 1000,
      lettering: drawn.lettering,
      // Where the picture hangs on the cab's mat box, as fractions of that box.
      placement: {
        left: (VIEW.left - MAT_BOX.left) / MAT_BOX.width,
        top: (VIEW.top - MAT_BOX.top) / MAT_BOX.height,
        width: VIEW.width / MAT_BOX.width,
        height: VIEW.height / MAT_BOX.height,
        aspect: MAT_BOX.width / MAT_BOX.height,
      },
    };
  }

  window.renderRug = render;
  window.rugDesign = design;
})();
