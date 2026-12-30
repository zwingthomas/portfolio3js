// How the Contact floor's globe is seen, and where the three ends of a
// message's route sit on it. The live figure (scene.js) and the line sketch the
// page shows before it arrives, or instead of it where there is no WebGL, both
// read this, so one fades into the other without a jump.
//
// The three points are placed for the drawing. They are nobody's position: the
// globe has no map on it, the page prints no coordinates, and it says so.

const DEG = Math.PI / 180;

export const VIEW = {
  fov: 32, // the stage camera's field of view, in degrees
  tilt: 24, // the latitude the globe is seen from
  roll: -12, // the lean of its axis on the page
  rest: 0, // the turn the globe rests at
  sway: 10, // how far it swings either side of that, in degrees
  reach: 1.3, // the radius the camera frames, in globe radii
  // Places on the globe's own grid, chosen so that the route reads from left
  // to right across the face turned to the visitor.
  stations: {
    you: { lat: -17, lon: -32 },
    relay: { lat: 47, lon: -4 },
    inbox: { lat: 8, lon: 28 },
  },
};

// A point on the unit sphere. North is up, east is to the right and longitude
// zero faces the viewer before the globe has turned at all.
export function unit(lat, lon, radius = 1) {
  const a = lat * DEG;
  const b = lon * DEG;
  return [radius * Math.cos(a) * Math.sin(b), radius * Math.sin(a), radius * Math.cos(a) * Math.cos(b)];
}

// Where a point of the globe lands on a square stage, as fractions of its
// side, once the globe has turned `spin` degrees. `z` is positive on the side
// facing the viewer.
export function project(point, spin = VIEW.rest) {
  const s = spin * DEG;
  const t = VIEW.tilt * DEG;
  const r = VIEW.roll * DEG;
  const x1 = point[0] * Math.cos(s) + point[2] * Math.sin(s);
  const z1 = -point[0] * Math.sin(s) + point[2] * Math.cos(s);
  const y2 = point[1] * Math.cos(t) - z1 * Math.sin(t);
  const z = point[1] * Math.sin(t) + z1 * Math.cos(t);
  const x = x1 * Math.cos(r) - y2 * Math.sin(r);
  const y = x1 * Math.sin(r) + y2 * Math.cos(r);
  const half = (VIEW.fov / 2) * DEG;
  const distance = VIEW.reach / Math.sin(half);
  const scale = 1 / (Math.tan(half) * (distance - z));
  return { x: 0.5 + 0.5 * x * scale, y: 0.5 - 0.5 * y * scale, z };
}

// The sketch: the parallels every fifteen degrees, which look the same however
// far the globe has turned, with the half that faces the viewer apart from the
// half behind, and the three ends of the route. Coordinates are in a 0 to 100
// box.
export function sketch() {
  const front = [];
  const back = [];
  for (let lat = -75; lat <= 75; lat += 15) {
    let pen = null;
    let last = '';
    for (let step = 0; step <= 120; step += 1) {
      const at = project(unit(lat, step * 3), 0);
      const side = at.z >= 0 ? front : back;
      const here = `${(at.x * 100).toFixed(2)} ${(at.y * 100).toFixed(2)}`;
      // Where a parallel passes behind the globe, the new stroke starts from
      // the last point of the old one, so the line has no gap at the edge.
      if (pen === side) side.push(`L${here}`);
      else side.push(last ? `M${last}L${here}` : `M${here}`);
      pen = side;
      last = here;
    }
  }
  const half = (VIEW.fov / 2) * DEG;
  const distance = VIEW.reach / Math.sin(half);
  // The outline of a ball is a little wider than the ball.
  const edge = 1 / Math.sqrt(1 - 1 / (distance * distance));
  const perUnit = 50 / (Math.tan(half) * distance);
  const stations = Object.entries(VIEW.stations).map(([name, place]) => {
    const at = project(unit(place.lat, place.lon));
    return { name, x: at.x * 100, y: at.y * 100 };
  });
  return {
    front: front.join(''),
    back: back.join(''),
    rim: edge * perUnit,
    stations,
  };
}
