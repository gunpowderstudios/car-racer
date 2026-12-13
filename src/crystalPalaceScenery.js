// Crystal Palace's surroundings, kept apart from the track file so that sending in a new copy of the track never loses them.
// The town sits on a hill (about 380 feet up): the flat ground round it falls away, and the roads that lead off the corners
// (Gipsy Hill, Central Hill, Anerley Hill, Crystal Palace Parade, Belvedere Road and Coxwell Road) run down it.
// Pure maths only (no three.js), so tests can use it. Positions are in the track's own units (metres, x east, z south).

export const CP_DROP = 50;                    // how far the land below the hill is under the town
const TOWN = { cx: 25, cz: 20, a: 230, b: 215, n: 3, slope: 0.8 };      // the flat top of the hill (a rounded rectangle round the shops and pubs)
const TOWER = { x: 274, z: -232, flat: 60, slope: 140 };                // the tower stands on its own flat patch
const smooth = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

/** Ground height at (x, z): -0.35 (the usual grass level) on the hill top, then falling smoothly away to -0.35 - CP_DROP. */
export function hillHeight(x, z) {
  const r = (Math.abs((x - TOWN.cx) / TOWN.a) ** TOWN.n + Math.abs((z - TOWN.cz) / TOWN.b) ** TOWN.n) ** (1 / TOWN.n);
  const dTown = CP_DROP * smooth((r - 1) / TOWN.slope);
  const dTower = CP_DROP * smooth((Math.hypot(x - TOWER.x, z - TOWER.z) - TOWER.flat) / TOWER.slope);
  return -0.35 - Math.min(dTown, dTower);
}

/** The hill's square of ground: past it the flat land far below takes over. */
export const CP_GRID = { x0: -520, x1: 560, z0: -520, z1: 520, cell: 10 };

/** Roads that lead away from the corners of the triangle (points from the corner outwards; the view carries each on in a straight line, falling with the hill). */
export const CP_ROADS = [
  { name: 'Gipsy Hill',             pts: [[-136.8, -114.5], [-143.6, -148.6], [-146, -191.8]] },
  { name: 'Central Hill',           pts: [[-134.5, -111.1], [-175.5, -102.1], [-209.6, -87.3]] },
  { name: 'Anerley Hill',           pts: [[186, -130], [211, -135], [247, -143]] },
  { name: 'Crystal Palace Parade',  pts: [[183.6, -133], [188, -176], [191, -190]] },
  { name: 'Belvedere Road',         pts: [[-7, 185], [29.5, 194], [75, 204]] },
  { name: 'Coxwell Road',           pts: [[-39, 182], [-73, 185.5], [-96, 192]] },
];
export const CP_ROAD_WIDTH = 12;

/** Clean up a list of side roads from a saved track: up to 12 roads, each with a name and 2 to 12 points [x, z]. Returns null when there is nothing usable. */
export function normalizeSideRoads(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const r of list.slice(0, 12)) {
    if (!r || !Array.isArray(r.pts)) continue;
    const pts = r.pts.filter((p) => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1]) && Math.abs(p[0]) < 1e5 && Math.abs(p[1]) < 1e5).slice(0, 12).map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
    if (pts.length >= 2) out.push({ name: String(r.name || 'Road').slice(0, 30), pts });
  }
  return out;
}
/** The side roads a track uses: its own list (set in the editor) or, for Crystal Palace, the built-in ones. */
export function sideRoadsOf(def) { return (def && Array.isArray(def.sideRoads)) ? def.sideRoads : CP_ROADS; }
/** Start a road a little way back inside the main road, so there is no gap where they meet. */
export function reachInto(pts, back = 12) {
  const a = pts[0], b = pts[1], dx = a[0] - b[0], dz = a[1] - b[1], m = Math.hypot(dx, dz) || 1;
  return [[a[0] + dx / m * back, a[1] + dz / m * back], ...pts];
}

/** Road names painted on the road: [text lines, first handle, second handle] - the label sits half way between the two handles. */
export const CP_LABELS = [
  { lines: ['WESTOW', 'HILL'],   a: 2,  b: 3 },
  { lines: ['WESTOW', 'HILL'],   a: 4,  b: 5 },
  { lines: ['CHURCH', 'ROAD'],   a: 9,  b: 10 },
  { lines: ['CHURCH', 'ROAD'],   a: 14, b: 15 },
  { lines: ['WESTOW', 'STREET'], a: 22, b: 23 },
  { lines: ['WESTOW', 'STREET'], a: 26, b: 27 },
];

/** The centre line of a road leaving the town: the listed points, then straight on in the same direction to about `length` metres in all. Points are [x, z]. */
export function extendRoad(pts, length = 1500) {
  const out = pts.map((p) => [p[0], p[1]]);
  const q = out[out.length - 2], e = out[out.length - 1];
  let dx = e[0] - q[0], dz = e[1] - q[1]; const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m;
  let run = 0; for (let i = 1; i < out.length; i++) run += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);
  let last = e, step = 120;
  while (run < length) { last = [last[0] + dx * step, last[1] + dz * step]; out.push(last); run += step; step = 220; }
  return out;
}

/** Is (x, z) on or just beside one of these roads (so no tree grows there)? `pad` is how far past the road edge to keep clear. */
export function nearScenery(x, z, pad = 6, roads = CP_ROADS) {
  for (const r of roads) {
    const p = r.pts;
    for (let i = 1; i < p.length; i++) {
      const ax = p[i - 1][0], az = p[i - 1][1], bx = p[i][0], bz = p[i][1], vx = bx - ax, vz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
      if (Math.hypot(x - (ax + vx * t), z - (az + vz * t)) < CP_ROAD_WIDTH / 2 + pad) return true;
    }
    const e = p[p.length - 1], q = p[p.length - 2], vx = e[0] - q[0], vz = e[1] - q[1], m = Math.hypot(vx, vz) || 1;
    const t = Math.max(0, ((x - e[0]) * vx + (z - e[1]) * vz) / m), px = e[0] + vx / m * t, pz = e[1] + vz / m * t;
    if (Math.hypot(x - px, z - pz) < CP_ROAD_WIDTH / 2 + pad) return true;
  }
  return false;
}
