// Registers the cab photograph to the measured doorway.
//
// Ported from the original Elevator Eleven cab (dist/cab-photo.js). The cab is
// one photograph per orientation. Its back wall, doorway and lamp were marked
// once in image pixels; on every resize the photograph is re-projected, wall
// by wall, so those marks land on the doorway the layout just measured. The
// aperture is then cleared so the floor behind the doors shows through.

import desktopInterior from './assets/cab-interior-desktop-v1.webp';
import desktopLeft from './assets/cab-interior-desktop-left-v1.webp';
import desktopRight from './assets/cab-interior-desktop-right-v1.webp';
import portraitInterior from './assets/cab-interior-portrait-v1.webp';
import portraitLeft from './assets/cab-interior-portrait-left-v1.webp';
import portraitRight from './assets/cab-interior-portrait-right-v1.webp';

// Calibration of each photograph, in pixels of the full-size image.
const REGISTRATIONS = {
  desktop: {
    size: [1586, 992],
    back: [[272, 111], [1288, 111], [1290, 855], [270, 855]],
    door: [[381, 136], [965, 136], [962, 835], [387, 835]],
    lamp: [581, 25, 773, 92],
    files: { interior: desktopInterior, leaves: [desktopLeft, desktopRight] },
  },
  portrait: {
    size: [852, 1846],
    back: [[15, 349], [832, 349], [833, 1466], [13, 1466]],
    door: [22, 602, 543, 1444],
    lamp: [219, 185, 349, 257],
    files: { interior: portraitInterior, leaves: [portraitLeft, portraitRight] },
  },
};

const rectangle = (left, top, right, bottom) => [
  [left, top],
  [right, top],
  [right, bottom],
  [left, bottom],
];

function quad(value) {
  if (value.every(Number.isFinite)) return rectangle(...value);
  return value;
}

export function cabPhotoMode(geometry) {
  return geometry.width < geometry.height * 0.88 ? 'portrait' : 'desktop';
}

// The cab is always painted at the display's full pixel density. The original
// site lowered this on large or weak screens and swapped in a 640px photograph
// on phones; this one never does. The only ceiling left is the size at which
// browsers stop allocating a canvas at all.
const MAX_CANVAS_PIXELS = 16000000;

export function rasterScale({ width, height }) {
  const density = window.devicePixelRatio || 1;
  return Math.min(density, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)));
}

function decode(src, priority) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    if (priority) image.fetchPriority = priority;
    image.onload = () => {
      if (!image.decode) {
        resolve(image);
        return;
      }
      image.decode().then(() => resolve(image), () => resolve(image));
    };
    image.onerror = () => reject(new Error('Cab photograph unavailable'));
    image.src = src;
  });
}

const cache = new Map();

// Resolves to the decoded full-resolution photograph and its calibration.
export function loadCabPhoto(mode) {
  const key = mode;
  if (cache.has(key)) return cache.get(key);
  const definition = REGISTRATIONS[mode];
  const request = Promise.all([
    decode(definition.files.interior, 'high'),
    decode(definition.files.leaves[0]),
    decode(definition.files.leaves[1]),
  ]).then(([image, left, right]) => {
    const scaleX = image.naturalWidth / definition.size[0];
    const scaleY = image.naturalHeight / definition.size[1];
    const scale = ([x, y]) => [x * scaleX, y * scaleY];
    return {
      mode,
      image,
      leaves: [left.currentSrc || left.src, right.currentSrc || right.src],
      back: quad(definition.back).map(scale),
      door: quad(definition.door).map(scale),
      lamp: quad(definition.lamp).map(scale),
      outside: rectangle(0, 0, image.naturalWidth, image.naturalHeight),
    };
  });
  request.catch(() => cache.delete(key));
  cache.set(key, request);
  return request;
}

const mix = (a, b, fraction) => [a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction];
const inQuad = (corners, x, y) => mix(mix(corners[0], corners[1], x), mix(corners[3], corners[2], x), y);

function painter(context, image, pixelX, pixelY) {
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';

  // Affine-map one source triangle of the photograph onto a target triangle.
  function triangle(source, target) {
    const [[sx, sy], [sx1, sy1], [sx2, sy2]] = source;
    const [[tx, ty], [tx1, ty1], [tx2, ty2]] = target;
    const aX = sx1 - sx, aY = sy1 - sy, bX = sx2 - sx, bY = sy2 - sy;
    const cX = tx1 - tx, cY = ty1 - ty, dX = tx2 - tx, dY = ty2 - ty;
    const sourceArea = aX * bY - aY * bX;
    const targetArea = cX * dY - cY * dX;
    if (Math.abs(sourceArea) < 0.05 || Math.abs(targetArea) < 0.05) return;

    const a = (cX * bY - dX * aY) / sourceArea;
    const b = (cY * bY - dY * aY) / sourceArea;
    const c = (dX * aX - cX * bX) / sourceArea;
    const d = (dY * aX - cY * bX) / sourceArea;
    const x = tx - a * sx - c * sy;
    const y = ty - b * sx - d * sy;

    context.save();
    context.setTransform(pixelX, 0, 0, pixelY, 0, 0);
    context.beginPath();
    // A small overlap keeps antialiased triangle edges from exposing the backing colour.
    const bleed = 1.1 / Math.min(pixelX, pixelY);
    const orientation = Math.sign(targetArea);
    const normal = ([px, py], [qx, qy]) => {
      const dx = qx - px, dy = qy - py;
      const length = Math.hypot(dx, dy) || 1;
      return [(orientation * dy) / length, (-orientation * dx) / length];
    };
    const normals = target.map((vertex, index) => normal(vertex, target[(index + 1) % 3]));
    target.forEach(([px, py], index) => {
      const [ax, ay] = normals[(index + 2) % 3];
      const [bx, by] = normals[index];
      const offset = bleed / Math.max(0.5, 1 + ax * bx + ay * by);
      const drawX = px + (ax + bx) * offset;
      const drawY = py + (ay + by) * offset;
      if (index) context.lineTo(drawX, drawY);
      else context.moveTo(drawX, drawY);
    });
    context.closePath();
    context.clip();
    context.setTransform(pixelX * a, pixelY * b, pixelX * c, pixelY * d, pixelX * x, pixelY * y);
    const xMin = Math.max(0, Math.floor(Math.min(sx, sx1, sx2)) - 6);
    const yMin = Math.max(0, Math.floor(Math.min(sy, sy1, sy2)) - 6);
    const width = Math.min(image.naturalWidth, Math.ceil(Math.max(sx, sx1, sx2)) + 6) - xMin;
    const height = Math.min(image.naturalHeight, Math.ceil(Math.max(sy, sy1, sy2)) + 6) - yMin;
    if (width > 0 && height > 0) {
      context.drawImage(image, xMin, yMin, width, height, xMin, yMin, width, height);
    }
    context.restore();
  }

  function tile(source, target, steps = 2) {
    for (let row = 0; row < steps; row++) {
      for (let column = 0; column < steps; column++) {
        const sample = (corners) => [
          inQuad(corners, column / steps, row / steps),
          inQuad(corners, (column + 1) / steps, row / steps),
          inQuad(corners, (column + 1) / steps, (row + 1) / steps),
          inQuad(corners, column / steps, (row + 1) / steps),
        ];
        const s = sample(source), t = sample(target);
        triangle([s[0], s[1], s[2]], [t[0], t[1], t[2]]);
        triangle([s[0], s[2], s[3]], [t[0], t[2], t[3]]);
      }
    }
  }

  function around(outer, inner, targetOuter, targetInner) {
    for (let index = 0; index < 4; index++) {
      const next = (index + 1) % 4;
      tile(
        [outer[index], outer[next], inner[next], inner[index]],
        [targetOuter[index], targetOuter[next], targetInner[next], targetInner[index]],
      );
    }
  }

  function clear(rect) {
    const x = Math.round(rect[0][0] * pixelX), y = Math.round(rect[0][1] * pixelY);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(x, y, Math.round(rect[2][0] * pixelX) - x, Math.round(rect[2][1] * pixelY) - y);
  }

  return { triangle, tile, around, clear };
}

function sillDepthFor(floor, matTop, doorHeight) {
  return Math.max(1, Math.min(10, Math.max(5, Math.round(doorHeight * 0.015)), matTop - floor));
}

// Paints the whole cab into `context` and leaves the doorway transparent.
export function drawCab(context, geometry, photo) {
  const { width, height, backLeft, backRight, backTop, floor, matTop, centerX, lightTop } = geometry;
  const { doorLeft: x, doorTop: y, doorWidth, doorHeight } = geometry;
  const scale = rasterScale(geometry);
  const canvas = context.canvas;
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const paint = painter(context, photo.image, canvas.width / width, canvas.height / height);
  context.drawImage(photo.image, 0, 0, canvas.width, canvas.height);

  const destOutside = rectangle(0, 0, width, height);
  const sillDepth = sillDepthFor(floor, matTop, doorHeight);
  const destBack = rectangle(backLeft, backTop, backRight, Math.min(height, floor + sillDepth));
  const destDoor = rectangle(x, y, x + doorWidth, y + doorHeight);
  const { outside, back, door, lamp } = photo;
  const ceiling = (o, b) => [o[0], o[1], b[1], b[0]];
  const left = (o, b) => [o[0], b[0], b[3], o[3]];
  const right = (o, b) => [b[1], o[1], o[2], b[2]];
  const parquet = (o, b) => [b[3], b[2], o[2], o[3]];
  const sourceRoof = ceiling(outside, back);
  const targetRoof = ceiling(destOutside, destBack);

  // Keep the opal fixture at its own proportions while the ceiling stretches.
  const halfWidth = Math.max(28, Math.min(width * 0.05, 73));
  const halfHeight = Math.max(7.5, Math.min(height * 0.0125, 13));
  const targetLamp = rectangle(
    centerX - halfWidth,
    lightTop - halfHeight,
    centerX + halfWidth,
    lightTop + halfHeight,
  );
  paint.around(sourceRoof, lamp, targetRoof, targetLamp);
  paint.tile(lamp, targetLamp);

  paint.tile(left(outside, back), left(destOutside, destBack));
  paint.tile(right(outside, back), right(destOutside, destBack));
  paint.tile(parquet(outside, back), parquet(destOutside, destBack), 3);
  paint.around(back, door, destBack, destDoor);
  paint.clear(destDoor);
}
