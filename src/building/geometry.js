// Measured cab layout.
//
// Ported from the original Elevator Eleven cab (dist/cab-geometry.js). One
// viewport calculation sizes the doorway, seats the rotary selector at hand
// height on the wall pier to its right, stacks the clock and the destination
// roller above it, lays the rug on the floor, and derives the camera move that
// carries a visitor through the doorway. Every other part of the cab reads its
// position from the numbers returned here.
//
// The function is pure: the same width, height and root font size always
// produce the same cab, which is what lets the photograph be re-registered to
// the doorway after every resize.

const MIN_DOOR_HEIGHT = 152;
const SELECTOR_RATIO = 0.24;
const MIN_SELECTOR_HIT = 48;
const PRISM_WIDTH_RATIO = 1.22;
const PRISM_HEIGHT_RATIO = 0.29;

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function measureCab(width, height, fontSize = 16) {
  const size = { width, height };
  // The least floor the cab keeps in front of the doorway, and the least room
  // a very low cab keeps across it. They grow with the type size. (They are
  // the measures a label beside the mat once needed; the label is gone, and
  // the cab still falls back to the plain list at the sizes it did.)
  const floorNeed = Math.max(44, Math.ceil(fontSize * 1.925 + 10));
  const lowCabNeed = Math.ceil(fontSize * 4.6 + 18);
  const pad = clamp(Math.floor(Math.min(width, height) * 0.032), 7, 32);
  const gap = clamp(Math.round(width * 0.023), 12, 35);
  const floorGap = clamp(Math.round(gap * 0.55), 6, 12);
  const ceiling = clamp(Math.round(height * 0.135), 19, 146);
  const landing = clamp(Math.round(height * 0.155), 51, 168);
  const compact = height < 340;
  // Retain the photographed wall widths around the doorway when possible.
  const referencePierWidth =
    compact && width >= 560 ? 200 : clamp(Math.round(width * 0.135), 120, 178);
  // In a narrow portrait cab, keep the vertical door and the wood control pier
  // together rather than spending the added height on an empty floor.
  const portraitDepth = width < 640 ? clamp((height / width - 1.35) / 0.65, 0, 1) : 0;
  const aspect = width < 640 ? 0.74 - 0.11 * portraitDepth : 0.82;
  const sidePad = Math.max(7, pad - Math.round(4 * portraitDepth));
  const doorSpace = height - ceiling - landing;
  const availableWidth = width - 2 * sidePad - gap;

  function fitWall(pierWidth) {
    const doorHeight = Math.floor(Math.min(doorSpace, (availableWidth - pierWidth) / aspect));
    if (doorHeight < MIN_DOOR_HEIGHT) return null;
    const doorWidth = Math.round(doorHeight * aspect);
    const doorLeft = Math.round((width - doorWidth - gap - pierWidth) / 2);
    const doorRight = doorLeft + doorWidth;
    const doorTop = ceiling + Math.round((doorSpace - doorHeight) * (0.5 + 0.26 * portraitDepth));
    const floor = doorTop + doorHeight;
    const floorDepth = height - floor;
    const backTop = Math.max(9, Math.round(doorTop * (0.75 - 0.17 * portraitDepth)));
    const jambLimit = Math.max(6, Math.floor(gap * 0.76));
    const trim = clamp(Math.round(doorWidth * 0.025), 4, jambLimit - 2);
    const wallTrim = Math.min(trim + 3, jambLimit);
    const backLeft = Math.max(pad / 2, doorLeft - trim - pad * 2);
    const backRight = Math.min(width - pad / 2, doorRight + gap + pierWidth + trim + pad * 2);
    const selectorDiameter = doorHeight * SELECTOR_RATIO;
    const selectorHitDiameter = Math.max(MIN_SELECTOR_HIT, selectorDiameter);
    const preferredSelectorY = floor - 0.5 * doorHeight;
    const prismWidth = selectorDiameter * PRISM_WIDTH_RATIO;
    const prismHeight = selectorDiameter * PRISM_HEIGHT_RATIO;
    const prismGap = compact ? 4 : clamp(Math.round(selectorDiameter * 0.055), 6, 12);
    const pierLeft = doorRight + wallTrim + 3;
    const pierRight = backRight - 4;
    const controlWidth = Math.max(selectorHitDiameter, prismWidth);
    const minClockHitTop = backTop + 4;
    const clockAndPrismHeight = selectorHitDiameter + prismHeight + 2 * prismGap;
    const minSelectorY = minClockHitTop + clockAndPrismHeight + selectorHitDiameter / 2;
    if (
      floorDepth < floorNeed ||
      preferredSelectorY < minSelectorY ||
      pierRight - pierLeft < controlWidth ||
      preferredSelectorY + selectorHitDiameter / 2 > floor - 2 ||
      (compact && doorWidth + gap < lowCabNeed + floorGap + 62)
    ) {
      return null;
    }

    const selectorX = clamp(
      doorRight + gap + pierWidth / 2,
      pierLeft + controlWidth / 2,
      pierRight - controlWidth / 2,
    );
    // A small brass bell sits under the wheel where the original cab seated its
    // porthole. A rotated grip can reach beyond the wheel, so keep the bell's
    // touch area clear of the lever even when the grip crosses the bottom.
    const bellHitDiameter = Math.max(44, selectorDiameter * 0.52);
    const bellGap = clamp(selectorDiameter * 0.055, 4, 12);
    const gripReach = Math.hypot(
      Math.max(44, selectorDiameter * 0.4) / 2,
      selectorHitDiameter * 0.4 + Math.max(44, selectorDiameter * 0.3) / 2,
    );
    const bellStack = gripReach + bellGap + bellHitDiameter;
    const bellBottom = floor - 4;
    const canFitBell = bellBottom - bellStack >= minSelectorY;
    const selectorY = canFitBell
      ? Math.min(preferredSelectorY, bellBottom - bellStack)
      : preferredSelectorY;
    const panelTop = selectorY - selectorHitDiameter / 2;
    const maxClockHitTop = panelTop - clockAndPrismHeight;
    const clockHitTop = clamp(
      floor - 0.8 * doorHeight - selectorHitDiameter / 2,
      minClockHitTop,
      maxClockHitTop,
    );
    const clockCenterY = clockHitTop + selectorHitDiameter / 2;
    const clockTop = clockCenterY - selectorDiameter / 2;
    const prismY = (clockCenterY + selectorY - prismHeight) / 2;
    const bellCenterY = canFitBell
      ? clamp(
          floor - 0.17 * doorHeight,
          selectorY + gripReach + bellGap + bellHitDiameter / 2,
          bellBottom - bellHitDiameter / 2,
        )
      : undefined;

    return {
      ...size,
      layout: 'side',
      compact,
      doorLeft,
      doorTop,
      doorWidth,
      doorHeight,
      centerX: doorLeft + doorWidth / 2,
      centerY: doorTop + doorHeight / 2,
      floor,
      floorDepth,
      backTop,
      backLeft,
      backRight,
      trim,
      wallTrim,
      lightTop: Math.round(doorTop * 0.37),
      selectorX,
      selectorY,
      selectorDiameter,
      selectorHitDiameter,
      clockLeft: selectorX - selectorDiameter / 2,
      clockTop,
      clockSize: selectorDiameter,
      prismLeft: selectorX - prismWidth / 2,
      prismY,
      prismWidth,
      prismHeight,
      bellSize: canFitBell ? bellHitDiameter : 0,
      bellTop: canFitBell ? bellCenterY - bellHitDiameter / 2 : undefined,
    };
  }

  if (width < 258) return { ...size, layout: 'native' };

  // If the reference wall is too narrow, divide the horizontal budget between
  // the doorway and the pier that holds the proportionally sized roller.
  const selectorWallMargin = 6;
  const proportionalDoorHeight = Math.max(
    0,
    Math.min(
      doorSpace,
      (availableWidth - selectorWallMargin) / (aspect + SELECTOR_RATIO * PRISM_WIDTH_RATIO),
    ),
  );
  const widerPier = Math.ceil(
    Math.max(
      referencePierWidth,
      MIN_SELECTOR_HIT + selectorWallMargin,
      proportionalDoorHeight * SELECTOR_RATIO * PRISM_WIDTH_RATIO + selectorWallMargin,
    ),
  );
  const wall =
    fitWall(referencePierWidth) || (widerPier > referencePierWidth && fitWall(widerPier));
  if (!wall) return { ...size, layout: 'native' };

  const { doorWidth, doorHeight, centerX, centerY, floor, floorDepth } = wall;
  // The mat lies in the middle of the floor in front of the doorway.
  const matWidth = Math.round(clamp(doorWidth * 0.89, 108, 506));
  const matHeight = clamp(Math.round(floorDepth * 0.73), 46, 112);
  const matLeft = Math.round(centerX - matWidth / 2);
  const matTop = floor + Math.floor((floorDepth - matHeight) / 2);
  // Zoom until the doorway covers the viewport, with a hair of overscan so the
  // jamb never shows at the end of the move.
  const cameraZoom = Math.max(width / doorWidth, height / doorHeight) * 1.01;

  return {
    ...wall,
    matLeft,
    matTop,
    matWidth,
    matHeight,
    cameraZoom,
    cameraLeft: width / 2 - cameraZoom * centerX,
    cameraTop: height / 2 - cameraZoom * centerY,
  };
}

// Camera and room share one progress value: 1 is the pulled-back cab, 0 is the
// visitor standing in the room.
//
// The original cab showed a photograph behind its doors and could crop it. A
// floor here is a page, so it is never cropped at the sides: the room is laid
// out at the full width of the viewport and scaled until it is exactly as wide
// as the doorway, like a small browser window set into the wall. Its height is
// whatever the opening shows. As the camera advances, the room tracks the part
// of the aperture that is still on screen, and the top of the page stays pinned
// to the top of that opening, so nothing jumps when the move ends.
// How much of a page the doorway shows from the cab. A page is always laid out
// at the full width of the window, and on a wide monitor that is far more than
// a doorway can show at a readable size: the page would be a strip of small
// print between two empty bands, with nothing under it. So from the cab the
// doorway frames a slice of the page no wider than this, and the rest comes
// into view as the visitor steps through. A floor can ask for a different
// slice in floors.js: `door: { width, align }`, where `align: 'start'` keeps
// the page's left edge in view instead of its middle.
export const DOOR_FRAME = { width: 1440, align: 'center' };

export function cameraAt(geometry, progress, frame = DOOR_FRAME) {
  const { width, height, centerX, centerY, doorWidth, doorHeight, cameraZoom } = geometry;
  const p = clamp(progress, 0, 1);
  const factor = cameraZoom + (1 - cameraZoom) * p;
  const remaining = 1 - p;
  const portalX = width / 2 + (centerX - width / 2) * p;
  const portalY = height / 2 + (centerY - height / 2) * p;
  const radiusX = (doorWidth * factor) / 2;
  const radiusY = (doorHeight * factor) / 2;
  const apertureLeft = portalX - radiusX;
  const cropLeft = Math.max(0, apertureLeft);
  const cropRight = Math.min(width, portalX + radiusX);
  const cropTop = Math.max(0, portalY - radiusY);
  const cropBottom = Math.min(height, portalY + radiusY);
  // Page pixels across the aperture: the whole page in the room, the slice
  // from the cab, and a straight run between the two.
  // Where the page's scrollbar takes room of its own, its track runs down the
  // right of the room. From the cab the bar is not drawn, so the track is left
  // outside the doorway too: a strip of bare room there would give it away.
  const gutter = clamp(frame.gutter || 0, 0, width / 4);
  const slice = Math.min(width - gutter, frame.width || DOOR_FRAME.width);
  const across = width + (slice - width) * p;
  const scale = Math.min(1, (doorWidth * factor) / across);
  // Page pixels left out of view on the left of the aperture.
  const hidden = frame.align === 'start' ? 0 : (width - gutter * p - across) / 2;
  return {
    cab: {
      x: geometry.cameraLeft * remaining,
      y: geometry.cameraTop * remaining,
      scale: factor,
    },
    // Top-left origin: translate(x, y) scale(scale), on a box `height` tall.
    room: {
      x: clamp(apertureLeft - hidden * scale, cropRight - width * scale, cropLeft),
      y: cropTop,
      scale,
      height: (cropBottom - cropTop) / scale,
    },
  };
}
