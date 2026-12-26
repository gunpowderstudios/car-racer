// Track model: a closed 3D spline defined by "handles" is resampled by arc length
// into a dense list of road samples. Everything the game needs (ground height,
// surface normal, distance to the road edge, walls, lap progress) is answered
// analytically from those samples, so the road is never a triangle mesh that
// the car has to "collide" with and walls have no seams.
//
// Conventions (same as three.js):  +Y up, car faces +Z, "left" = +X when facing +Z.
//   bank  > 0  lifts the LEFT edge of the road (banked for right-hand turns)
//   d     > 0  means a point lies to the LEFT of the centreline

import { clamp, lerp, smoothstep, wrapPi } from './math.js';
import { normalizeSideRoads } from './crystalPalaceScenery.js';
import { terrainY } from './circuitGround.js';
import { townKerb } from './getaway.js';
import { circuitBlocks } from './circuitBlocks.js';
import { buildingLayout, buildingBlocks, BUILDING } from './buildings.js';

export const TRACK_VERSION = 6;
export const SURF = { ROAD: 0, VERGE: 1, BASE: 2 };
export const GROUND_Y = 0;          // flat terrain height far from the road
export const WALL_GAP = 0.6;        // wall face sits this far outside the road edge
export const WALL_HEIGHT = 1.25;
export const TANK_H = 6;           // the glass of a flooded dip (a fish tank) stands this high
export const WALL_T = 0.5;          // wall thickness
// With walls, the strip between the road edge and the back of the wall is a flat kerb at
// road height; the embankment only starts falling away behind the wall. (If the ground
// sloped down into the wall face, cars dropped into a gutter and leaned on the wall.)
export const APRON = WALL_GAP + WALL_T;
export const SAMPLE_SPACING = 1.0;  // metres between road samples
export const ARENA_SPACING = 4.0;   // an arena's floor is far wider than a road, so it is sampled coarsely to keep ground lookups cheap
export const EMBANKMENT = 0.8;             // verge falls away this many metres per metre
const CELL = 8;
const MAX_OVERSHOOT = 1.0;          // metres a segment may claim beyond its ends
const ARENA_OVERSHOOT = 8.0;        // an arena's floor is wide, so the wedge outside each bend of its centreline is too
export const CROSS_MAX_DY = 2.0;      // roads crossing within this height of each other, with no gap, are a crossroad (more than this and it is a ramp-and-bridge problem to fix)
export const CROSS_MIN_SIN = 0.3;     // ...and they must cross at more than about 17 degrees, or the "junction" would be a long shared strip
const CROSS_BLEND = 40;       // metres over which the flat, straight junction eases back into the road's own height and bend (long and gentle)
const STRAIGHT_EXTRA = 8;     // metres of dead-straight road past the flat stretch on each side of a crossroad
const CROSS_LIFT = 0.05;       // the second road sits this much higher through a junction, so the two surfaces do not z-fight
const QUERY_MARGIN = 4.5;
const TERRAIN_BLEND = 16;           // on a hillside the road verge eases into the real ground over this width
const BERM_MARGIN = 14;             // a dirt-banked stage's embankments reach this far past the road edge
const TAKEOFF_LEN = 12, TAKEOFF_RISE = 0.5;   // ramp up to a gap (the default, flat-lipped ramp)
export const LIP = { minH: 0.3, maxH: 3, maxDeg: 30, minLen: 5, maxLen: 30 };
const LANDING_LEN = 10, LANDING_DROP = 0.4;   // far side sits a little lower           // how far outside the road edge a query still "sees" it

const DEG = Math.PI / 180;
let candI = new Int32Array(256), candY = new Float64Array(256), candD = new Float64Array(256);   // query scratch

// ---------------------------------------------------------------- jumps

/**
 * Takeoff ramp profile for a jump handle. `at(x)` is the lift x metres into the ramp.
 * kick 0: the classic gentle ramp that flattens out at the edge.
 * kick > 0: a curved kicker, flat where it starts and rising to exactly `kick` degrees at
 * the lip (y = H u^p, with the ramp length and exponent chosen so the end slope matches).
 */
export function takeoffRamp(h) {
  const H = h.lip ?? TAKEOFF_RISE, kick = h.kick || 0;
  if (kick <= 0) return { len: TAKEOFF_LEN, rise: H, angle: 0, at: (x) => H * smoothstep(x / TAKEOFF_LEN) };
  const tanK = Math.tan(kick * DEG);
  const len = clamp((2 * H) / tanK, LIP.minLen, LIP.maxLen);
  const p = Math.max(1.2, (len * tanK) / H);
  return { len, rise: H, angle: kick, at: (x) => H * Math.pow(clamp(x / len, 0, 1), p) };
}

// ---------------------------------------------------------------- props

/** Things the editor can drop on the track. Each one is { type, x, z, y } in world metres:
 *  y is the ground height where it was placed and is only a hint for picking the right level
 *  on a bridge; the game re-reads the real ground when the track loads. */
/** The vehicle id of the caravan in the editor's Vehicle list. It is scenery, not a car: always parked and solid, it never moves and never drives (see parkedCaravans.js and stuntBlocks). */
export const PARKED_ONLY = 'caravan';
export const PARKED_CARAVAN = { w: 2.1, len: 3.8, h: 2.4 };      // the solid box a parked caravan makes: across, along (the body, not the drawbar), tall
export const STUNT_TYPES = ['bus', 'boxes', 'target'];      // stunt-jump props (see stuntBlocks): a double-decker, a stack of cardboard boxes, the painted bullseye
/** Does this track have stunt pieces (buses, cardboard stacks or a bullseye) on it? */
export const hasStuntProps = (def) => !!(def && (def.props || []).some((p) => STUNT_TYPES.includes(p.type)));
export const STUNT_BUS = { w: 2.6, len: 9, h: 4.7 };         // a bus: w along the run, len across it (turned a quarter when rot is 90)
export const SIGNAL_TYPES = ['lights', 'crossing'];      // traffic lights and a pedestrian crossing, set on the road (see signals.js)
export const TREE = { h: 8, minH: 3, maxH: 30, trunk: 0.7 };      // a tree from the editor: h = its height in metres; the trunk is solid (see stuntBlocks)
export const PAVE_W = 2.4, PAVE_H = 0.14, PAVE_START = 0.6;      // the pavement outside the barriers (see trackGeometry.js): how wide and how far it stands above the road
export const PROP_TYPES = ['barrel', 'fire', 'vehicle', 'building', 'ramp', ...STUNT_TYPES, ...SIGNAL_TYPES, 'tower', 'tree'];      // ('tower': the Crystal Palace transmitter, scenery you can see from miles off; h is its height)      // (an old saved track or link that still has chickens in it just loses them)
export const MAX_PROPS = 600;      // (a town of buildings needs room)

/** Apple Crumple's obstacle course (see assault.js): keep only well-formed hazards, with sensible limits. */
export function normalizeAssault(a) {
  if (!a || typeof a !== 'object') return null;
  const num = (v, d, lo, hi) => (Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, lo, hi) : d);
  const list = (arr, max, f) => (Array.isArray(arr) ? arr.slice(0, max).filter((x) => x && Number.isFinite(+x.s)).map(f) : []);
  const out = {
    stage: { time: num(a.stage && a.stage.time, 20, 5, 120), step: num(a.stage && a.stage.step, 2, 0, 10), min: 6 },
    checkpoints: (Array.isArray(a.checkpoints) ? a.checkpoints : []).map(Number).filter((v) => Number.isFinite(v) && v > 0).sort((x, y) => x - y).slice(0, 12),
    hammers: list(a.hammers, 12, (h) => ({ s: +h.s, phase: num(h.phase, 0, -100, 100), speed: num(h.speed, 1, 0.4, 2.2), reach: num(h.reach, 7.2, 3, 9) })),
    arms: list(a.arms, 12, (h) => ({ s: +h.s, phase: num(h.phase, 0, -100, 100), speed: num(h.speed, 0.85, 0.3, 2), dir: h.dir < 0 ? -1 : 1, len: num(h.len, 6.4, 3, 9) })),
    presses: list(a.presses, 12, (h) => ({ s: +h.s, phase: num(h.phase, 0, -100, 100), width: num(h.width, 14, 6, 30) })),
    boulders: list(a.boulders, 12, (h) => ({ s: +h.s, phase: num(h.phase, 0, -100, 100), side: h.side < 0 ? -1 : 1 })),
    fires: list(a.fires, 16, (h) => ({ s: +h.s, lat: num(h.lat, 0, -12, 12), seed: num(h.seed, 0, 0, 1000), period: num(h.period, 5.5, 3, 12), phase: num(h.phase, 0, 0, 100) })),
    signs: list(a.signs, 24, (h) => ({ s: +h.s, kind: ['barrels', 'jump', 'gauntlet', 'fire', 'hoop'].includes(h.kind) ? h.kind : 'barrels' })),
  };
  if (a.hoop && Number.isFinite(+a.hoop.s)) out.hoop = { s: +a.hoop.s, h: num(a.hoop.h, 3.2, 0, 12), r: num(a.hoop.r, 4.2, 2, 8) };      // the flaming hoop at the finish
  return out;
}

/** What kind of place a track is, for the editor: 'arena' (a solid floor), 'woods' (a dirt stage), 'town' (streets with pavements and buildings) or 'country' (an open road). The saved choice wins; an older track is worked out from what it has. */
export function settingOf(def) {
  if (!def) return 'town';
  if (def.mode === 'lastStanding') return 'arena';
  if (['town', 'country', 'woods'].includes(def.setting)) return def.setting;
  if (def.dirt || def.berm) return 'woods';
  return def.pavements || (def.props || []).some((p) => p.type === 'building') ? 'town' : 'country';
}

export function normalizeProps(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const p of list) {
    if (out.length >= MAX_PROPS) break;
    if (!p || !PROP_TYPES.includes(p.type)) continue;
    const x = Number(p.x), z = Number(p.z);
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 1e5 || Math.abs(z) > 1e5) continue;
    const o = { type: p.type, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, y: Number.isFinite(+p.y) ? Math.round(+p.y * 100) / 100 : 0 };
    if (p.type === 'vehicle') { o.mode = ['driving', 'regular', 'race'].includes(p.mode) && p.car !== PARKED_ONLY ? p.mode : 'static'; const yw = Number(p.yaw); o.yaw = Number.isFinite(yw) ? Math.round(((((yw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * 100) / 100 : 0; if (typeof p.car === 'string' && /^[a-z0-9_-]{1,24}$/i.test(p.car)) o.car = p.car; }      // mode: parked, regular (ordinary traffic), race (a rival you have to beat), or the old 'driving'
    if (STUNT_TYPES.includes(p.type)) { const up = Number(p.up); if (Number.isFinite(up) && up > 0) o.up = Math.round(clamp(up, 0, 80) * 10) / 10; if (p.type === 'bus' || p.type === 'boxes') { const rot = (((Math.round(Number(p.rot)) || 0) % 360) + 360) % 360; if (rot) o.rot = rot; } }      // up: raised on a platform this far above the ground it stands on
    if (p.type === 'boxes') { const c = clamp(Math.round(Number(p.cols)) || 5, 1, 10), r = clamp(Math.round(Number(p.rows)) || 4, 1, 8), hi = clamp(Math.round(Number(p.high)) || 3, 1, 5); if (c !== 5) o.cols = c; if (r !== 4) o.rows = r; if (hi !== 3) o.high = hi; }      // how many boxes across, how many rows deep, how many high at the back (5, 4 and 3 unless set)
    if (p.type === 'ramp') {                            // a straight wedge on the road: w across, d long (the car drives up it), h tall at the high end, turned by rot (the way it climbs)
      const cl = (v, a, b, dflt) => clamp(Number.isFinite(+v) && v !== null && v !== '' ? Math.round(+v * 2) / 2 : dflt, a, b);
      o.w = cl(p.w, 3, 60, RAMP.w); o.d = cl(p.d, 4, 60, RAMP.d); o.h = cl(p.h, 0.5, 12, RAMP.h);
      const rot = (((Math.round(Number(p.rot)) || 0) % 360) + 360) % 360; if (rot) o.rot = rot;
    }
    if (p.type === 'building') {                       // w across, d deep, h tall (m), turned by rot, with one of a few looks
      const cl = (v, a, b, dflt) => clamp(Number.isFinite(+v) && v !== null && v !== '' ? Math.round(+v * 2) / 2 : dflt, a, b);
      o.w = cl(p.w, BUILDING.minW, BUILDING.maxW, BUILDING.w); o.d = cl(p.d, BUILDING.minW, BUILDING.maxW, BUILDING.d); o.h = cl(p.h, BUILDING.minH, BUILDING.maxH, BUILDING.h);
      const st = Math.round(Number(p.style)) || 0; o.style = ((st % BUILDING.styles) + BUILDING.styles) % BUILDING.styles;
      const rot = (((Math.round(Number(p.rot)) || 0) % 360) + 360) % 360; if (rot) o.rot = rot;
      const nm = String(p.name || '').replace(/\s+/g, ' ').trim().slice(0, 24); if (nm) o.name = nm;          // a name on the front (the +depth side), such as a pub sign
    }
    if (p.type === 'tree') { const th = Math.round(Number(p.h) * 2) / 2; o.h = clamp(Number.isFinite(th) && th > 0 ? th : TREE.h, TREE.minH, TREE.maxH); }
    if (p.type === 'tower') o.h = clamp(Math.round(Number(p.h)) || 328, 20, 600);
    if (SIGNAL_TYPES.includes(p.type)) { const rot = (((Math.round(Number(p.rot)) || 0) % 360) + 360) % 360; if (rot) o.rot = rot; }      // the way the road runs here (the traffic it stops comes from that way)
    if (p.lethal) o.lethal = true;                    // a black-and-yellow barrel: it goes off the moment anything touches it, and wrecks whatever is near
    out.push(o);
  }
  return out;
}

// ---------------------------------------------------------------- bumps

/** Humps in an arena floor: round mounds, { x, z, r (radius, m), h (height, m) }, smooth all over and flat at the edge. A negative h is a dip. */
export const MAX_BUMPS = 80;
export function normalizeBumps(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const b of list) {
    if (out.length >= MAX_BUMPS || !b) continue;
    const x = Number(b.x), z = Number(b.z), r = Number(b.r), h = Number(b.h);
    if (![x, z, r, h].every(Number.isFinite) || Math.abs(x) > 1e5 || Math.abs(z) > 1e5) continue;
    out.push({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r: clamp(r, 4, 20), h: h < 0 ? clamp(h, -3, -0.2) : clamp(h, 0.2, 3) });      // (a negative h is a dip, the same shape upside down)
  }
  return out;
}
/** Height of the humps at (x, z), and its slope (gx, gz) - written into `out`. */
export function bumpAt(bumps, x, z, out) {
  let h = 0, gx = 0, gz = 0;
  for (const b of bumps) {
    const dx = x - b.x, dz = z - b.z, d2 = dx * dx + dz * dz;
    if (d2 >= b.r * b.r) continue;                                   // (most humps are nowhere near: skip them without a square root, this runs for every wheel of every car)
    const d = Math.sqrt(d2), u = Math.PI * d / b.r;
    h += b.h * 0.5 * (1 + Math.cos(u));
    if (d > 1e-6) { const k = -b.h * 0.5 * Math.PI / b.r * Math.sin(u) / d; gx += k * dx; gz += k * dz; }
  }
  out.h = h; out.gx = gx; out.gz = gz;
  return out;
}
const _bump = { h: 0, gx: 0, gz: 0 };

/** A ramp you drop on the road in the editor (a 'ramp' prop): a straight wedge that rises along its direction and ends in a sheer lip, so you launch off it. */
export const RAMP = { w: 8, d: 14, h: 2.5 };
/** The ramps' list from a track's props: { x, z, sn, cs (the way it climbs), half (half its length), hw (half its width), h }. */
export function rampList(props) {
  const out = [];
  for (const p of props || []) { if (p.type !== 'ramp') continue; const th = (p.rot || 0) * Math.PI / 180; out.push({ x: p.x, z: p.z, sn: Math.sin(th), cs: Math.cos(th), half: (p.d || RAMP.d) / 2, hw: (p.w || RAMP.w) / 2, h: p.h || RAMP.h }); }
  return out;
}
/** A ramp's rise at distance `u` along its length `L` (full height `h`): it eases up from the road over the first few metres, so a car driving on does not hit a sudden slope, then climbs straight to the lip. Returns [height, slope]. */
export function rampProfile(u, L, h) {
  const s = Math.max(0, Math.min(1, u / L)), tl = Math.min(0.45, 6 / L), n = 1 - tl / 2;
  return s < tl ? [h * s * s / (2 * tl) / n, h * (s / tl) / n / L] : [h * (s - tl / 2) / n, h / n / L];
}
/** Height of the ramps at (x, z) and its slope, added into `out` (h, gx, gz). */
export function rampAt(ramps, x, z, out) {
  let h = 0, gx = 0, gz = 0;
  for (const r of ramps) {
    const dx = x - r.x, dz = z - r.z, big = r.half + r.hw;
    if (dx > big || dx < -big || dz > big || dz < -big) continue;
    const u = dx * r.sn + dz * r.cs + r.half, v = dx * r.cs - dz * r.sn;
    if (u < 0 || u > 2 * r.half || v < -r.hw || v > r.hw) continue;
    const [ph, pk] = rampProfile(u, 2 * r.half, r.h); h += ph; gx += pk * r.sn; gz += pk * r.cs;
  }
  out.h = h; out.gx = gx; out.gz = gz;
  return out;
}

/** The solid boxes of one parked caravan (a prop of type vehicle with car 'caravan'): one box when it is square on, else a short grid of small boxes that follows its outline, like a turned bus. */
export function parkedCaravanBlocks(p) {
  const yaw = p.yaw || 0, hw = PARKED_CARAVAN.w / 2, hd = PARKED_CARAVAN.len / 2, c = Math.abs(Math.cos(yaw)), sn = Math.abs(Math.sin(yaw));
  const base = p.y || 0, h = PARKED_CARAVAN.h, out = [];
  if (sn < 1e-3 || c < 1e-3) { const ex = sn < 1e-3 ? hw : hd, ez = sn < 1e-3 ? hd : hw; return [{ x0: p.x - ex, x1: p.x + ex, z0: p.z - ez, z1: p.z + ez, kind: 'wall', y: base, h }]; }
  const nx = 2, nz = 4, sx = 2 * hw / nx, sz = 2 * hd / nz, fx = Math.sin(yaw), fz = Math.cos(yaw), ax = fz, az = -fx;       // (along = the way it faces; across is square to that)
  const bx = 0.8 * (Math.abs(ax) * sx / 2 + Math.abs(fx) * sz / 2), bz = 0.8 * (Math.abs(az) * sx / 2 + Math.abs(fz) * sz / 2);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const la = -hw + sx * (i + 0.5), lf = -hd + sz * (j + 0.5), wx = p.x + la * ax + lf * fx, wz = p.z + la * az + lf * fz;
    out.push({ x0: wx - bx, x1: wx + bx, z0: wz - bz, z1: wz + bz, kind: 'wall', y: base, h });
  }
  return out;
}

// ---------------------------------------------------------------- buildings (The Getaway)
/** The solid boxes a stunt track's props make: each bus (and a concrete platform under it when it is raised). Worked out again whenever the track loads, so they can never disagree with the props. */
export function stuntBlocks(props, solidBuses = true) {
  const out = [];
  for (const p of props || []) {
    if (p.type === 'vehicle' && p.car === PARKED_ONLY) { out.push(...parkedCaravanBlocks(p)); continue; }
    if (p.type === 'tree') { const r = TREE.trunk / 2; out.push({ x0: p.x - r, x1: p.x + r, z0: p.z - r, z1: p.z + r, kind: 'wall', y: p.y, h: 4 }); continue; }      // (the trunk: you can crash into a tree)
    if (p.type !== 'bus') continue;
    const hw = STUNT_BUS.w / 2, hd = STUNT_BUS.len / 2, base = p.y + (p.up || 0), th = (p.rot || 0) * Math.PI / 180, c = Math.abs(Math.cos(th)), sn = Math.abs(Math.sin(th));
    const ex = c * hw + sn * hd, ez = sn * hw + c * hd;                              // (half the box that holds the turned bus)
    if ((p.up || 0) > 0.5 && p.y < GROUND_Y + 1) out.push({ x0: p.x - ex - 1, x1: p.x + ex + 1, z0: p.z - ez - 1, z1: p.z + ez + 1, kind: 'wall', y: GROUND_Y, h: base - GROUND_Y });      // (the platform)
    if (!solidBuses) continue;                                                   // (a bus on an ordinary track is a real parked Rootmaster, see main.js busCars: only its platform is scenery)
    if (sn < 1e-3 || c < 1e-3) { out.push({ x0: p.x - ex, x1: p.x + ex, z0: p.z - ez, z1: p.z + ez, kind: 'bus', y: base, h: STUNT_BUS.h }); continue; }      // square on: one box
    const nx = Math.ceil(2 * hw), nz = Math.ceil(2 * hd), sx = 2 * hw / nx, sz = 2 * hd / nz, cs = Math.cos(th), sS = Math.sin(th);
    const hx = 0.8 * (c * sx / 2 + sn * sz / 2), hz = 0.8 * (sn * sx / 2 + c * sz / 2);      // at an angle: a grid of small boxes that follows the bus's outline
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const lx = -hw + sx * (i + 0.5), lz = -hd + sz * (j + 0.5), wx = p.x + lx * cs + lz * sS, wz = p.z - lx * sS + lz * cs;
      out.push({ x0: wx - hx, x1: wx + hx, z0: wz - hz, z1: wz + hz, kind: 'bus', y: base, h: STUNT_BUS.h });
    }
  }
  return out;
}

/** Solid boxes cars cannot enter: { x0, x1, z0, z1 } on the ground plan (the town's blocks and its border wall). */
export const MAX_BLOCKS = 400;
export function normalizeBlocks(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const b of list) {
    if (out.length >= MAX_BLOCKS || !b) continue;
    const x0 = Number(b.x0), x1 = Number(b.x1), z0 = Number(b.z0), z1 = Number(b.z1);
    if (![x0, x1, z0, z1].every(Number.isFinite) || x1 <= x0 || z1 <= z0 || Math.abs(x0) > 1e4 || Math.abs(x1) > 1e4 || Math.abs(z0) > 1e4 || Math.abs(z1) > 1e4) continue;
    const o = { x0: Math.round(x0 * 100) / 100, x1: Math.round(x1 * 100) / 100, z0: Math.round(z0 * 100) / 100, z1: Math.round(z1 * 100) / 100 };
    if (b.kind === 'wall' || b.kind === 'bus') o.kind = b.kind;
    if (Number.isFinite(Number(b.y)) && Number.isFinite(Number(b.h)) && b.y !== null && b.h !== null) { o.y = Math.round(Number(b.y) * 100) / 100; o.h = clamp(Number(b.h), 0.5, 120); }      // (a block that stands on its own level: Weeval Knievel's buses)
    out.push(o);
  }
  return out;
}

// ---------------------------------------------------------------- rocks and boulders (rally stages)

/** Grey boulders beside (and a little onto) a rally stage: { x, z, r (radius on the ground, m), h (height, m) }. Solid: cars bounce off them. */
export const MAX_ROCKS = 130;
export function normalizeRocks(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const b of list) {
    if (out.length >= MAX_ROCKS || !b) continue;
    const x = Number(b.x), z = Number(b.z), r = Number(b.r), h = Number(b.h);
    if (![x, z, r, h].every(Number.isFinite) || Math.abs(x) > 1e5 || Math.abs(z) > 1e5) continue;
    out.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r: clamp(r, 0.3, 3.5), h: clamp(h, 0.3, 3.5) });
  }
  return out;
}

/** Rough patches: stretches of the road with deep, regular ridges and grooves (washboard) that rattle a car: { s (where it starts, m along the road), len (m), amp (m) }. */
export const MAX_ROUGH = 14, ROUGH_WAVE = 4.5;
export function normalizeRough(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const b of list) {
    if (out.length >= MAX_ROUGH || !b) continue;
    const s = Number(b.s), len = Number(b.len), amp = Number(b.amp);
    if (![s, len, amp].every(Number.isFinite) || s < 0 || s > 1e5) continue;
    out.push({ s: Math.round(s), len: clamp(Math.round(len), 10, 150), amp: clamp(Math.round(amp * 100) / 100, 0.03, 0.22) });
  }
  return out;
}

/** Boulders that start by the side of a rally stage and roll across the road when a car gets near: { x, z (where it waits), r (m), dx, dz (the way it rolls, unit) }. */
export const MAX_ROLLERS = 12;
export function normalizeRollers(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const b of list) {
    if (out.length >= MAX_ROLLERS || !b) continue;
    const x = Number(b.x), z = Number(b.z), r = Number(b.r); let dx = Number(b.dx), dz = Number(b.dz);
    const m = Math.hypot(dx, dz);
    if (![x, z, r, dx, dz].every(Number.isFinite) || m < 1e-6 || Math.abs(x) > 1e5 || Math.abs(z) > 1e5) continue;
    out.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r: clamp(r, 0.8, 2.6), dx: Math.round(dx / m * 1000) / 1000, dz: Math.round(dz / m * 1000) / 1000 });
  }
  return out;
}

// ---------------------------------------------------------------- dirt banks and puddles (rally stages)

/** A dirt bank along each side of a rally stage: rises BERM_H over BERM_RISE m from the road edge (smoothly), a flat crest, then falls away.
 *  `off` is the distance past the road edge; the height above the edge goes in `out.h` and its slope (up = positive) in `out.g`. */
export const BERM_H = 1.5, BERM_RISE = 3.2, BERM_CREST = 1.2;
export function bermProfile(off, out) {
  if (off <= 0) { out.h = 0; out.g = 0; return out; }
  if (off < BERM_RISE) { const u = off / BERM_RISE; out.h = BERM_H * u * u * (3 - 2 * u); out.g = BERM_H * 6 * u * (1 - u) / BERM_RISE; return out; }
  if (off < BERM_RISE + BERM_CREST) { out.h = BERM_H; out.g = 0; return out; }
  out.h = BERM_H - (off - BERM_RISE - BERM_CREST) * 1.0; out.g = -1.0; return out;
}
const _berm = { h: 0, g: 0 };
const Cy_open = (py, i, j, t) => py[i] + (py[j] - py[i]) * t;

/** Puddles on a rally stage: round pools of water on the road, { x, z, r (radius, m) }. */
export const MAX_PUDDLES = 24;
export function normalizePuddles(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const b of list) {
    if (out.length >= MAX_PUDDLES || !b) continue;
    const x = Number(b.x), z = Number(b.z), r = Number(b.r);
    if (![x, z, r].every(Number.isFinite) || Math.abs(x) > 1e5 || Math.abs(z) > 1e5) continue;
    out.push({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r: clamp(r, 1.5, 30) });
  }
  return out;
}

/** Seconds for a boulder starting from rest to roll `dist` metres (it speeds up at 6 m/s² to 9.5 m/s, see stepRollers). */
const rollTime = (dist) => (dist <= 7.52 ? Math.sqrt(2 * dist / 6) : 1.583 + (dist - 7.52) / 9.5);
const shapeOf = new WeakMap();
/** An irregular outline for a puddle, worked out from where it is (so every player sees and drives through the same one): stretched and turned a different way each, with lumpy edges.
 *  `a`, `b` are the long and short half-widths, `rot` the turn, and `k` the lumps: the edge is at 1 + sum(amp * cos(n * angle + phase)) of the way out. */
export function puddleShape(p) {
  let sh = shapeOf.get(p);
  if (sh) return sh;
  let st = (Math.imul(Math.round(p.x) | 0, 73856093) ^ Math.imul(Math.round(p.z) | 0, 19349663)) >>> 0 || 1;
  const rnd = () => { st = (Math.imul(st ^ (st >>> 15), 2246822519) + 0x9e3779b9) >>> 0; st ^= st >>> 13; return (st >>> 0) / 4294967296; };
  const el = 1 + rnd() * 1.1, rot = rnd() * Math.PI;                       // long and thin or nearly round
  const k = [[2, 0.10 + rnd() * 0.14], [3, 0.06 + rnd() * 0.10], [5, 0.03 + rnd() * 0.07], [7, 0.02 + rnd() * 0.04]].map(([n, amp]) => ({ n, amp, ph: rnd() * Math.PI * 2 }));
  sh = { a: p.r * Math.sqrt(el), b: p.r / Math.sqrt(el), cos: Math.cos(rot), sin: Math.sin(rot), k, rot };
  sh.bound = sh.a * (1 + k.reduce((t, l) => t + l.amp, 0)) + 0.1;
  shapeOf.set(p, sh);
  return sh;
}
/** How far out the edge is (as a share of the half-widths) at `angle` round the puddle. */
export function puddleEdge(sh, angle) {
  let e = 1; for (const l of sh.k) e += l.amp * Math.cos(l.n * angle + l.ph);
  return e < 0.55 ? 0.55 : e;
}

// ---------------------------------------------------------------- definition

/** Fill defaults, migrate legacy (v4, v5) editor data, and clamp values. */
export function normalizeTrack(input) {
  const src = input || {};
  const arena = src.mode === 'lastStanding';
  const width = clamp(Number(src.width) || 22, 12, arena ? 460 : 40);          // an arena's 'road' is a whole dirt floor
  const handles = (Array.isArray(src.handles) ? src.handles : []).map((h) => ({
    x: Number(h.x) || 0,
    y: Math.max(0, Number.isFinite(+h.y) ? +h.y : 0.65),
    z: Number(h.z) || 0,
    w: h.w ? clamp(Number(h.w), 12, 40) : 0,           // 0 = use track default
    bank: clamp(Number(h.bank) || 0, -20, 20),          // degrees
    gap: h.gap ? clamp(Number(h.gap), 6, src.weeval ? 400 : 70) : (h.gapAfter ? 14 : 0), // metres of missing road
    lip: clamp(Number.isFinite(+h.lip) && h.lip !== null && h.lip !== '' ? +h.lip : TAKEOFF_RISE, LIP.minH, LIP.maxH),   // takeoff ramp height (m)
    sharp: h.sharp ? true : undefined,                  // a tight corner here: the road turns in a small neat arc instead of a wide bend (see filletSharp)
    open: h.open ? true : undefined,                    // no barriers on the stretch from here to the next point (a spiral ramp)
    kick: clamp(Number(h.kick) || 0, 0, LIP.maxDeg),    // launch angle at the lip (degrees); 0 = ramp flattens out
    ...(Number.isFinite(+h.hx) && Number.isFinite(+h.hz) && h.hx !== null && h.hz !== null && (+h.hx || +h.hz) ? { hx: clamp(+h.hx, -200, 200), hz: clamp(+h.hz, -200, 200) } : {}),   // curve handle: where the road leaves this point (metres from it); the mirror image is where it arrives
  }));
  const out = {
    version: TRACK_VERSION,
    name: String(src.name || 'Untitled circuit').slice(0, 40),
    closed: true,
    width,
    walls: src.walls !== false,
    ...(src.pavements && !src.dirt && !src.berm ? { pavements: true } : {}),      // a pavement along the outside of the road: with barriers it is behind them, without them it starts at the kerb
    handles,
    props: normalizeProps(src.props),
    structures: (Array.isArray(src.structures) ? src.structures : []).filter((j) => j && Number.isFinite(j.x) && Number.isFinite(j.z) && (j.type === 'flyover' || j.type === 'tunnel')).slice(0, 40).map((j) => ({ x: j.x, z: j.z, type: j.type })),
    junctions: (Array.isArray(src.junctions) ? src.junctions : []).filter((j) => j && Number.isFinite(j.x) && Number.isFinite(j.z)).slice(0, 40).map((j) => ({ x: j.x, z: j.z })),
  };
  if (src.assault) { const as = normalizeAssault(src.assault); if (as) out.assault = as; }       // Apple Crumple: a solo timed obstacle course
  if (src.mapFit && [src.mapFit.x, src.mapFit.z, src.mapFit.w].every(Number.isFinite)) out.mapFit = { x: src.mapFit.x, z: src.mapFit.z, w: clamp(src.mapFit.w, 10, 20000), rot: Number(src.mapFit.rot) || 0 };     // where the editor's Map backdrop picture goes for this track (metres), so a built-in tracing track can line it up
  if (src.sky === 'day' || src.sky === 'night') out.sky = src.sky;                       // a bright sunny day with a blue sky (the default is the golden-hour dusk)
  if (src.scenery === 'palacecircuit') { out.scenery = 'palacecircuit'; if (Array.isArray(src.circuitBuildings)) out.circuitBuildings = src.circuitBuildings; if (Array.isArray(src.lakes)) out.lakes = src.lakes; if (Array.isArray(src.dinosaurs)) out.dinosaurs = src.dinosaurs; }       // the Crystal Palace Circuit stands on its real hillside (see circuitGround.js)
  if (src.scenery === 'crystalpalace') out.scenery = 'crystalpalace';       // Crystal Palace's hill and the roads leading off it (see crystalPalaceScenery.js)
  { const sr = src.scenery === 'crystalpalace' ? normalizeSideRoads(src.sideRoads) : null; if (sr) out.sideRoads = sr; }      // the roads leading off (the editor shows them lighter and lets you move their points)
  if (['town', 'country', 'woods'].includes(src.setting)) out.setting = src.setting;      // what kind of place it is (the editor shows the tools and options that fit)
  if (src.city === false) out.city = false;                     // no far-off city skyline round the edge
  if (src.defaultLaps) out.defaultLaps = clamp(Math.round(Number(src.defaultLaps)) || 1, 1, 3);      // how many laps this track starts with, until the player picks a number of laps themselves
  if (src.quickRace) out.quickRace = true;                      // Buckle up!: a quick random race (it uses the laps you picked)
  if (src.lowCam) out.lowCam = true;             // roads stacked above each other: the game uses a low tail camera so the road above cannot hide the car
  if (src.dirt) {                                // a loose-surface rally stage: dirt road, no kerbs, less grip
    out.dirt = true;
    if (src.berm) out.berm = true;               // dirt banks along both sides instead of walls
    const bumps = normalizeBumps(src.bumps); if (bumps.length) out.bumps = bumps;       // humps in the road
    const rocks = normalizeRocks(src.rocks); if (rocks.length) out.rocks = rocks;
    const rough = normalizeRough(src.rough); if (rough.length) out.rough = rough;
    const rollers = normalizeRollers(src.rollers); if (rollers.length) out.rollers = rollers;
  }
  const puddles = normalizePuddles(src.puddles); if (puddles.length) out.puddles = puddles;          // pools of water (a rally stage, or a flooded dip)
  if (src.weeval && src.weeval.custom) {
    out.weeval = { stage: 1, custom: true }; out.defaultLaps = 1;
    const bl = stuntBlocks(out.props);
    if (src.weeval.oneRoad) {                                                  // one road, not a loop: the game closes it with a return road nobody drives (closeRoad), and a barrier ends the road
      out.weeval.oneRoad = true;
      const rn = Math.round(+src.weeval.roadN); if (rn >= 2 && rn < handles.length) out.weeval.roadN = rn;
      const e = handles[(out.weeval.roadN || handles.length) - 1];
      if (e) bl.push({ x0: e.x - 4, x1: e.x, z0: e.z - width / 2 - 4, z1: e.z + width / 2 + 4, kind: 'wall', y: GROUND_Y, h: e.y + 4 });
    }
    out.blocks = normalizeBlocks(bl);
  }
  else if (src.weeval && Number.isFinite(+src.weeval.stage)) { out.weeval = { stage: clamp(Math.round(+src.weeval.stage), 1, 10) }; out.blocks = normalizeBlocks(src.blocks); }       // Weeval Knievel: the jump over the buses (see weeval.js)
  if (src.getaway) { out.getaway = true; out.blocks = normalizeBlocks(src.blocks); }
  else if (!out.weeval) { const bl = stuntBlocks(out.props, false); if (bl.length) out.blocks = normalizeBlocks(bl); }      // buses on an ordinary track are solid too           // The Getaway: a town of solid buildings (see getaway.js)
  if (src.mode === 'lastStanding') {
    out.mode = 'lastStanding';    // a free-for-all arena: no laps, the last car running wins
    const bumps = normalizeBumps(src.bumps); if (bumps.length) out.bumps = bumps;     // humps in the dirt floor
  }
  return out;
}

// ------------------------------------------------------------------- spline

export function crCentripetal(p0, p1, p2, p3, t, out) {
  const d = (a, b) => Math.max(Math.pow(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 0.5), 1e-3);
  const t0 = 0, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const T1 = t1, T2 = t2;
  const tt = T1 + (T2 - T1) * t;
  for (let k = 0; k < 3; k++) {
    const A1 = ((T1 - tt) * p0[k] + (tt - t0) * p1[k]) / (T1 - t0);
    const A2 = ((T2 - tt) * p1[k] + (tt - T1) * p2[k]) / (T2 - T1);
    const A3 = ((t3 - tt) * p2[k] + (tt - T2) * p3[k]) / (t3 - T2);
    const B1 = ((T2 - tt) * A1 + (tt - t0) * A2) / (T2 - t0);
    const B2 = ((t3 - tt) * A2 + (tt - T1) * A3) / (t3 - T1);
    out[k] = ((T2 - tt) * B1 + (tt - T1) * B2) / (T2 - T1);
  }
  return out;
}

/** The curve handle at point i as [x, z] metres from the point (the way the road leaves it): the one you set, or the natural one the spline would use. */
export function curveHandle(H, i) {
  const h = H[i]; if (h.hx !== undefined) return [h.hx, h.hz];
  const n = H.length, p = H[(i - 1 + n) % n], q = H[(i + 1) % n];
  return [(q.x - p.x) / 6, (q.z - p.z) / 6];
}

/** Tight corners: where a point is marked `sharp`, the road (which runs straight into and out of it) turns in a small circular arc cut into the corner,
 *  just wide enough that the inner wall does not fold over itself and the outer wall stays a clean curve. `pts` is the closed loop without its repeated first point;
 *  `hd` is where each handle sits in it. Returns the new pts and hd. */
function filletSharp(H, pts, hd, defWidth) {
  const n = H.length;
  hd = hd.slice();
  for (let i = 0; i < n; i++) {
    if (!H[i].sharp) continue;
    const m = pts.length, rot = (((hd[i] - (m >> 1)) % m) + m) % m;
    if (rot) { pts = pts.slice(rot).concat(pts.slice(0, rot)); hd = hd.map((v) => (v - rot + m) % m); }       // (so the corner is in the middle and nothing wraps round the ends)
    const k = hd[i], C = pts[k], dist = (a, b) => Math.hypot(pts[a].x - pts[b].x, pts[a].z - pts[b].z);
    const back = (L) => { let j = k, acc = 0; while (j > 0 && acc < L) { acc += dist(j, j - 1); j--; } return { j, acc }; };
    const fwd = (L) => { let j = k, acc = 0; while (j < m - 1 && acc < L) { acc += dist(j, j + 1); j++; } return { j, acc }; };
    const A0 = back(8), B0 = fwd(8);
    let t1 = [C.x - pts[A0.j].x, C.z - pts[A0.j].z], t2 = [pts[B0.j].x - C.x, pts[B0.j].z - C.z];
    const l1 = Math.hypot(...t1) || 1, l2 = Math.hypot(...t2) || 1; t1 = [t1[0] / l1, t1[1] / l1]; t2 = [t2[0] / l2, t2[1] / l2];
    const cr = t1[0] * t2[1] - t1[1] * t2[0], th = Math.atan2(Math.abs(cr), t1[0] * t2[0] + t1[1] * t2[1]);
    if (th < 0.17) continue;                                                         // under 10 degrees: nothing to tighten
    const pk = hd[(i - 1 + n) % n], nk = hd[(i + 1) % n], prevK = pk < k ? pk : 0, nextK = nk > k ? nk : m - 1;
    const room = (a, b) => { let acc = 0; for (let j = a; j < b; j++) acc += dist(j, j + 1); return acc; };
    const hw = (C.w || defWidth) / 2, want = hw + WALL_GAP + 1.5, tn = Math.tan(th / 2);
    const d = Math.min(want * tn, 0.45 * room(prevK, k), 0.45 * room(k, nextK)), r = d / tn;
    if (!(d > 0.5)) continue;
    const a = back(d), b = fwd(d), sgn = cr > 0 ? 1 : -1;
    const Ax = C.x - t1[0] * d, Az = C.z - t1[1] * d, cx = Ax + (-t1[1] * sgn) * r, cz = Az + (t1[0] * sgn) * r;       // (the centre sits on the inside of the turn)
    const steps = Math.max(3, Math.ceil(r * th / 0.6)), pa = pts[a.j], pb = pts[b.j], arc = [];
    for (let q = 0; q <= steps; q++) {
      const u = q / steps, ang = th * u * sgn, ca = Math.cos(ang), sa = Math.sin(ang), vx = Ax - cx, vz = Az - cz;
      arc.push({ x: cx + vx * ca - vz * sa, y: Math.max(0, lerp(pa.y, pb.y, u)), z: cz + vx * sa + vz * ca, w: lerp(pa.w, pb.w, u), bank: lerp(pa.bank, pb.bank, u) });
    }
    const removed = b.j - a.j + 1, delta = arc.length - removed;
    pts = pts.slice(0, a.j).concat(arc, pts.slice(b.j + 1));
    hd = hd.map((v, q) => (q === i ? a.j + (arc.length >> 1) : v > k ? v + delta : v));
  }
  const rot0 = hd[0];
  if (rot0) { const m = pts.length; pts = pts.slice(rot0).concat(pts.slice(0, rot0)); hd = hd.map((v) => (v - rot0 + m) % m); }
  return { pts, hd };
}

/** Dense polyline through the handles (closed). Returns points + cumulative length per handle. */
function densePolyline(def) {
  const H = def.handles, n = H.length;
  const P = H.map((h) => [h.x, h.y, h.z]);
  const pts = [];               // {x,y,z,w,bank}
  const handleDense = [];       // index into pts where each handle starts
  const tmp = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    const chord = Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]);
    const steps = clamp(Math.ceil(chord / 0.6), 12, 260);
    const h1 = H[i], h2 = H[(i + 1) % n];
    const w1 = h1.w || def.width, w2 = h2.w || def.width;
    const custom = h1.hx !== undefined || h2.hx !== undefined || h1.sharp || h2.sharp, o1 = custom ? (h1.sharp ? [0, 0] : curveHandle(H, i)) : null, o2 = custom ? (h2.sharp ? [0, 0] : curveHandle(H, (i + 1) % n)) : null;      // (a sharp point has no curve handle: the road runs straight into it and out of it)
    handleDense.push(pts.length);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      crCentripetal(p0, p1, p2, p3, t, tmp);
      if (custom) { const v = 1 - t; tmp[0] = v * v * v * p1[0] + 3 * v * v * t * (p1[0] + o1[0]) + 3 * v * t * t * (p2[0] - o2[0]) + t * t * t * p2[0]; tmp[2] = v * v * v * p1[2] + 3 * v * v * t * (p1[2] + o1[1]) + 3 * v * t * t * (p2[2] - o2[1]) + t * t * t * p2[2]; }   // (a curve handle on either end: a cubic Bezier in the plan view)
      const u = smoothstep(t);
      pts.push({ x: tmp[0], y: Math.max(0, tmp[1]), z: tmp[2], w: lerp(w1, w2, u), bank: lerp(h1.bank, h2.bank, u) });
    }
  }
  if (H.some((h) => h.sharp)) { const r = filletSharp(H, pts, handleDense, def.width); pts.length = 0; pts.push(...r.pts); handleDense.length = 0; handleDense.push(...r.hd); }
  const first = pts[0];
  pts.push({ ...first });        // close the loop
  return { pts, handleDense };
}

// -------------------------------------------------------------------- Track

/** The hairpin, return road and hairpin that close a one-road stunt track into the loop the game needs. Always to the north (+z) of the road, never driven. */
export function returnRoad(H) {
  const f = H[0], e = H[H.length - 1], R = 30, back = Math.max(...H.map((h) => h.z)) + 2 * R, ro = (back - e.z) / 2, ri = (back - f.z) / 2, L = e.x - f.x, out = [];
  const P = (x, y, z) => out.push({ x: Math.round(x), y: Math.round(y * 100) / 100, z: Math.round(z) });
  for (const a of [-45, 0, 45, 90]) P(e.x + Math.cos(a * DEG) * ro, e.y, e.z + ro + Math.sin(a * DEG) * ro);
  for (const t of [0.15, 0.4, 0.65, 0.9]) P(e.x - L * t, e.y + (f.y - e.y) * t, back);
  for (const a of [135, 180, 225]) P(f.x + Math.cos(a * DEG) * ri, f.y, f.z + ri + Math.sin(a * DEG) * ri);
  return out;
}
/** A one-road stunt track as the game drives it: the road plus its return loop (roadN says how many handles are the real road). */
export function closeRoad(def) {
  if (!def.weeval || !def.weeval.oneRoad || def.weeval.roadN || def.handles.length < 2) return def;
  return normalizeTrack({ ...def, handles: [...def.handles, ...returnRoad(def.handles)], weeval: { ...def.weeval, roadN: def.handles.length } });
}
/** ...and back to just the road, for the editor and for saving. */
export function openRoad(def) {
  if (!def.weeval || !def.weeval.roadN) return def;
  const w = { ...def.weeval }; delete w.roadN;
  return normalizeTrack({ ...def, handles: def.handles.slice(0, def.weeval.roadN), weeval: w });
}

export class Track {
  constructor(input) {
    this.def = closeRoad(normalizeTrack(input));
    this.apron = this.def.walls ? APRON + (this.def.pavements ? PAVE_W : 0) : this.def.pavements ? PAVE_START + PAVE_W : 0;      // (a pavement is more flat ground outside the barrier, or outside the kerb when there is none)
    this.overshoot = this.def.getaway ? 60 : this.def.mode === 'lastStanding' ? ARENA_OVERSHOOT : MAX_OVERSHOOT;       // (the town floor is 440 m wide: far from the little centre oval the strips of neighbouring segments must overlap)
    this.bumps = this.def.bumps || null;
    { const rl = rampList(this.def.props); this.ramps = rl.length ? rl : null; }      // (ramps dropped on the road in the editor)
    this.kerbs = !!this.def.getaway;                                          // (The Getaway: the town's pavements stand a little above the road, see townKerb)
    this.terrain = this.def.scenery === 'palacecircuit' ? terrainY : null;       // real ground height under the road (a hillside), or null for the usual flat ground
    this.berm = !!this.def.berm; this.margin = this.berm ? BERM_MARGIN : this.terrain ? TERRAIN_BLEND + 2 : QUERY_MARGIN;
    this.puddles = this.def.puddles || null;
    this.blocks = null;                                                       // (set below, once the floor height is known)
    if (this.def.handles.length < 4) throw new Error('A track needs at least 4 handles');
    this._build(); this._structures();
    // boulders: remember how high the ground is under each (the car's collision needs it)
    this.rocks = (this.def.rocks || []).map((b) => ({ ...b, y: this.query(b.x, 40, b.z, undefined, 2).y }));
    // boulders that roll across the road: they sit by the roadside (as rocks) until a car comes near
    this.rollers = (this.def.rollers || []).map((b, i) => {
      const q = this.query(b.x, 40, b.z, undefined, 3);
      return { x: b.x, z: b.z, y: q.y, r: b.r, h: b.r * 1.9, roller: true, vx: 0, vz: 0, x0: b.x, z0: b.z, dx: b.dx, dz: b.dz, state: 'wait', speed: 0, ang: 0, rest: 0,
        tArr: 2.5 + ((i * 37) % 11) * 0.1, travel: Math.abs(q.d) + q.hw + 8, reach: Math.abs(q.d), tC: rollTime(Math.abs(q.d)) };
    });
    for (const r of this.rollers) this.rocks.push(r);
    if (!this.rollers.length) this.rollers = null;
    if (!this.rocks.length) this.rocks = null;
    this._rq = Track.newQuery(); this._rollN = 0;
    if (this.def.blocks && this.def.blocks.length) { const y = this.py[0]; this.blocks = this.def.blocks.map((b) => ({ ...b, y: b.y ?? y, h: b.h ?? 14 })); }
    this.buildings = buildingLayout(this, GROUND_Y);                         // buildings placed in the editor (and the tunnels where they sit over the road)
    if (this.buildings.length) this.blocks = [...(this.blocks || []), ...buildingBlocks(this.buildings)];
    if (this.terrain && this.def.circuitBuildings) { const cb = circuitBlocks(this.def, (x, z) => this.terrain(x, z), this); this.blocks = [...(this.blocks || []), ...cb]; }      // the stadium and sports halls are solid
    if (this.ramps) { const rb = this._rampBlocks(); if (rb.length) this.blocks = [...(this.blocks || []), ...rb]; }      // ramps are solid: the sheer back of the lip and the sides will not let a car drive through
  }

  /** The solid boxes of the ramps (a grid of small boxes that follows each ramp's turn): the sheer back of the high end, and a stepped side wall each side. */
  _rampBlocks() {
    const out = [], q = Track.newQuery(), tmp = { h: 0, gx: 0, gz: 0 };
    for (const r of this.ramps) {
      this.query(r.x, this.py[0] + 20, r.z, q, 6); rampAt([r], r.x, r.z, tmp);
      const y0 = (q.idx >= 0 ? q.y - tmp.h : this.py[0]) - 1.5, L = 2 * r.half, ac = Math.abs(r.cs), as = Math.abs(r.sn);
      const box = (u, v, sz, top) => {                                                     // a small square cell centred at (u, v) from the ramp's low end, up to `top` above the road (squares keep the box close to the ramp's true outline when it is turned)
        if (top < 0.3) return;
        const cx = r.x + (u - r.half) * r.sn + v * r.cs, cz = r.z + (u - r.half) * r.cs - v * r.sn, e = 0.5 * sz * (ac + as) * 0.82;
        out.push({ x0: cx - e, x1: cx + e, z0: cz - e, z1: cz + e, kind: 'wall', y: y0, h: top + 1.5 });
      };
      const cell = Math.max(0.7, Math.max(L, 2 * r.hw) / 40), nv = Math.max(1, Math.round(2 * r.hw / cell)), sv = 2 * r.hw / nv, nu = Math.max(1, Math.round(L / cell)), su = L / nu;
      for (let j = 0; j < nv; j++) box(L - su / 2, -r.hw + sv * (j + 0.5), Math.max(su, sv), r.h - 0.25);              // the back of the lip: one row of cells right under it
      for (let i = 0; i < nu; i++) for (const sd of [-1, 1]) box(su * (i + 0.5), sd * (r.hw - sv / 2), Math.max(su, sv), rampProfile(su * i, L, r.h)[0] - 0.05);      // the sides, stepping up the slope, kept inside the ramp's own edge
    }
    return out;
  }

  /** Another player's boulder has been set off (multiplayer): ours rolls too, if it is still waiting. */
  rollerGo(i) {
    const b = this.rollers && this.rollers[i];
    if (b && b.state === 'wait') { b.state = 'roll'; b.speed = 0; b.go = 0; }
  }

  /** Run the rolling boulders one step. `cars` are the things that set them off (anything with .pos and .vel); `onGo(i)` hears of each one set off here;
   *  `others` are other players' positions ({x, z}), who only count as watching. */
  stepRollers(dt, cars, onGo = null, others = null) {
    if (!this.rollers) return;
    for (let bi = 0; bi < this.rollers.length; bi++) {
      const b = this.rollers[bi];
      if (b.state === 'wait') {
        b.vx = b.vz = 0;
        const px = b.x0 + b.dx * b.reach, pz = b.z0 + b.dz * b.reach;                      // where it will cross the middle of the road
        for (const c of cars) {
          const rx = px - c.pos.x, rz = pz - c.pos.z, d = Math.hypot(rx, rz);
          const closing = (c.vel.x * rx + c.vel.z * rz) / Math.max(d, 1);
          if (d > 6 && closing > 8 && d / closing < b.tC + (b.tArr - 3) * 0.4) { b.state = 'roll'; b.speed = 0; b.go = 0; if (onGo) onGo(bi); break; }       // a car is coming this way at speed: the boulder is set off so it meets the road as the car does
        }
      } else if (b.state === 'roll') {
        b.speed = Math.min(9.5, b.speed + 6 * dt);
        b.x += b.dx * b.speed * dt; b.z += b.dz * b.speed * dt; b.go += b.speed * dt;
        b.vx = b.dx * b.speed; b.vz = b.dz * b.speed; b.ang += b.speed * dt / b.r;
        const q = this.query(b.x, b.y + 3, b.z, this._rq, 3);
        if (q.idx >= 0) b.y = q.y;
        if (b.go >= b.travel) { b.state = 'rest'; b.rest = 0; b.vx = b.vz = 0; }
      } else if (b.state === 'rest') {
        b.rest += dt;
        if (b.rest > 25) {                                         // go back to the start, but only when nobody can see it happen
          let seen = false;
          for (const c of cars) if (Math.hypot(c.pos.x - b.x, c.pos.z - b.z) < 80 || Math.hypot(c.pos.x - b.x0, c.pos.z - b.z0) < 80) seen = true;
          if (others) for (const c of others) if (Math.hypot(c.x - b.x, c.z - b.z) < 80 || Math.hypot(c.x - b.x0, c.z - b.z0) < 80) seen = true;      // (other players count as watching too)
          if (!seen) { b.x = b.x0; b.z = b.z0; b.state = 'wait'; b.ang = 0; const q = this.query(b.x, b.y + 3, b.z, this._rq, 3); if (q.idx >= 0) b.y = q.y; }
        }
      }
    }
  }

  /**
   * Crossroads: two flat stretches of road that cross at (nearly) the same height with no gap or bridge. The pair is levelled
   * to one height through the junction (road B a hair higher so the two surfaces never flicker), the barriers are opened across
   * it (`junc`), and `crossroads` remembers where, so lap progress can stay on the road a car is really driving (progressNear).
   */
  _crossroads() {
    const n = this.n, { px, py, pz, gap, hw, bank, s } = this, L = this.length, ds = this.ds;
    this.junc = new Uint8Array(n); this.crossroads = [];
    if (this.def.mode === 'lastStanding' || this.def.getaway || n < 60) return;
    const found = findCrossings(this);
    for (const c of found) {
      if (c.dy >= CROSS_MAX_DY || c.sin < CROSS_MIN_SIN) continue;                  // a real bridge stays a bridge; a shallow scrape stays a problem the editor reports
      const ia = Math.round(c.sA / ds) % n, ib = Math.round(c.sB / ds) % n;
      if (gap[ia] || gap[ib]) continue;                                            // (banking near a crossroad is no obstacle: it is levelled out below)
      const tg = (i) => { const p = (i - 1 + n) % n, q = (i + 1) % n, l = Math.hypot(px[q] - px[p], pz[q] - pz[p]) || 1; return [(px[q] - px[p]) / l, (pz[q] - pz[p]) / l]; };
      const [tax, taz] = tg(ia), [tbx, tbz] = tg(ib);
      const cosA = Math.abs(tax * tbx + taz * tbz), blend = CROSS_BLEND;
      const La = (hw[ib] + 0.9 + (hw[ia] + 0.9) * cosA) / c.sin + 2.5, Lb = (hw[ia] + 0.9 + (hw[ib] + 0.9) * cosA) / c.sin + 2.5;      // half the flat stretch along each road: out past the corners of the junction
      const y = (py[ia] + py[ib]) / 2, yA = y, yB = y + CROSS_LIFT;
      const lev = (i0, Lh, yT) => {                                                 // always flatten: the whole stretch is set to the junction's height (not just shifted, which would keep a hill's slope), then fades back to the road
        const reach = Math.ceil((Lh + blend) / ds), orig = [];
        for (let k = -reach; k <= reach; k++) orig.push(py[((i0 + k) % n + n) % n]);
        for (let k = -reach; k <= reach; k++) {
          const i = ((i0 + k) % n + n) % n, a = Math.abs(k) * ds;
          if (gap[i]) continue;
          const w = a <= Lh ? 1 : 1 - smoothstep((a - Lh) / blend);
          py[i] = orig[k + reach] + (yT - orig[k + reach]) * w;
          bank[i] *= 1 - w;                                                         // and no lean either: the road lies flat on the ground through the junction
        }
      };
      lev(ia, La, yA); lev(ib, Lb, yB);
      const straighten = (i0, Lh, tx, tz) => {                                      // a neat cross: each road runs dead straight through the junction (and a little beyond), then eases back into its bend
        const Ls = Lh + STRAIGHT_EXTRA, reach = Math.ceil((Ls + blend) / ds), ox = [], oz = [];
        for (let k = -reach; k <= reach; k++) { const i = ((i0 + k) % n + n) % n; ox.push(px[i]); oz.push(pz[i]); }
        for (let k = -reach; k <= reach; k++) {
          const i = ((i0 + k) % n + n) % n, a = Math.abs(k) * ds;
          if (gap[i]) continue;
          const w = a <= Ls ? 1 : 1 - smoothstep((a - Ls) / blend), tX = c.x + tx * k * ds, tZ = c.z + tz * k * ds;
          px[i] = ox[k + reach] + (tX - ox[k + reach]) * w; pz[i] = oz[k + reach] + (tZ - oz[k + reach]) * w;
        }
      };
      straighten(ia, La, tax, taz); straighten(ib, Lb, tbx, tbz);
      this.crossroads.push({ x: c.x, z: c.z, y, sA: s[ia], sB: s[ib], r: Math.max(La, Lb) + 6, sin: c.sin, tax, taz, tbx, tbz, hwA: hw[ia], hwB: hw[ib], ia, ib });
    }
  }

  /**
   * Open the barriers exactly where one road's wall runs through the other road: a wall sample is open if it lies inside the
   * other road's wall-to-wall band. The two walls then end exactly where they meet, so the corners of the junction are joined.
   * `junc[i]` bit 1 = left wall open, bit 2 = right wall open.
   */
  /**
   * Flyovers and tunnels: a crossing the editor marked (def.structures) that really is a bridge (one road well over the other).
   * Each gets { type, x, z, sin, low, up } with each road's { i (sample), hw, y, tx, tz }; the flyover's four pillars are solid like the drums.
   */
  _structures() {
    this.structures = [];
    const S = this.def.structures || [];
    if (!S.length || this.def.mode === 'lastStanding' || this.n < 60) return;
    const n = this.n, { px, py, pz, hw, s } = this, ds = this.ds, found = findCrossings(this, 99);
    const tg = (i) => { const p = (i - 1 + n) % n, q = (i + 1) % n, l = Math.hypot(px[q] - px[p], pz[q] - pz[p]) || 1; return [(px[q] - px[p]) / l, (pz[q] - pz[p]) / l]; };
    for (const st of S) {
      let best = null, bd = 14;
      for (const c of found) { const d = Math.hypot(c.x - st.x, c.z - st.z); if (d < bd && c.dy >= 3.5 && c.sin >= 0.25) { bd = d; best = c; } }
      if (!best) continue;
      const ia = Math.round(best.sA / ds) % n, ib = Math.round(best.sB / ds) % n;
      const A = { i: ia, hw: hw[ia], y: py[ia], t: tg(ia) }, B = { i: ib, hw: hw[ib], y: py[ib], t: tg(ib) };
      const [low, up] = A.y <= B.y ? [A, B] : [B, A];
      this.structures.push({ type: st.type, x: best.x, z: best.z, sin: best.sin, low, up });
      if (st.type === 'flyover') {
        const lAx = low.t[1], lAz = -low.t[0], lBx = up.t[1], lBz = -up.t[0], dt = lAx * lBz - lAz * lBx;       // (low's left normal, up's left normal)
        const wLow = low.hw + WALL_GAP + WALL_T + 1.4, wUp = up.hw + 1.0;
        for (const sa of [1, -1]) for (const sb of [1, -1]) {
          const a = sa * wLow, b = sb * wUp;
          const dx = best.x + (a * lBz - lAz * b) / dt, dz = best.z + (lAx * b - lBx * a) / dt;
          let top = up.y - 0.9;
          for (let k = -40; k <= 40; k++) { const j = ((ib + k) % n + n) % n; if (Math.hypot(px[j] - dx, pz[j] - dz) < up.hw + 1.2) top = Math.min(top, py[j] - 1.0); }       // (never above the deck's real underside where the pillar stands, so it cannot poke up through the road)
          this.drums.push({ x: dx, y: low.y - 0.6, z: dz, r: 0.95, top, pillar: true, st: this.structures[this.structures.length - 1] });
        }
      }
    }
  }
  /** The yellow drums at the corners of each crossroad, where the walls would have met: solid like a wall, but they never move. { x, y, z, r } */
  _drums() {
    this.drums = [];
    if (!this.def.walls) return;
    for (const c of this.crossroads || []) {
      const lAx = c.taz, lAz = -c.tax, lBx = c.tbz, lBz = -c.tbx, dt = lAx * lBz - lAz * lBx;
      if (Math.abs(dt) < 0.05) continue;
      const wA = c.hwA + WALL_GAP + WALL_T / 2, wB = c.hwB + WALL_GAP + WALL_T / 2;
      for (const sa of [1, -1]) for (const sb of [1, -1]) {
        const a = sa * wA, b = sb * wB;
        this.drums.push({ x: c.x + (a * lBz - lAz * b) / dt, y: c.y, z: c.z + (lAx * b - lBx * a) / dt, r: 0.62, c });
      }
    }
  }
  /** Is the point (x, y, z) inside a corner drum? Gives { pen, nx, nz } (how far in, and the way out) or null. */
  drumHit(x, y, z) {
    const D = this.drums; if (!D || !D.length) return null;
    for (let k = 0; k < D.length; k++) {
      const d = D[k], dx = x - d.x, dz = z - d.z, r2 = dx * dx + dz * dz;
      if (r2 >= d.r * d.r || y > (d.top ?? d.y + WALL_HEIGHT + 0.25) || y < d.y - 1) continue;
      const r = Math.sqrt(r2) || 1e-3, o = this._drumOut || (this._drumOut = { pen: 0, nx: 0, nz: 0 });
      o.pen = d.r - r; o.nx = dx / r; o.nz = dz / r; if (r2 < 1e-6) { o.nx = 1; o.nz = 0; }
      return o;
    }
    return null;
  }
  _junctionWalls() {
    const n = this.n, { px, pz, lx, lz, hw } = this;
    for (const c of this.crossroads) {
      for (const [i0, ox, oz, hwO, along] of [[c.ia, c.tbx, c.tbz, c.hwB, c.sin], [c.ib, c.tax, c.taz, c.hwA, c.sin]]) {
        const band = hwO + WALL_GAP + WALL_T * 0.5 + 0.05, reach = Math.ceil((band / along + 8) / this.ds);
        for (let k = -reach; k <= reach; k++) {
          const i = ((i0 + k) % n + n) % n, wi = hw[i] + WALL_GAP + WALL_T * 0.5;
          for (const sg of [1, -1]) {
            const wx = px[i] + lx[i] * wi * sg - c.x, wz = pz[i] + lz[i] * wi * sg - c.z;
            if (Math.abs(wx * -oz + wz * ox) < band) this.junc[i] |= sg > 0 ? 1 : 2;
          }
        }
      }
    }
  }

  /** Like progressAt, but where roads cross it stays on the stretch near `hint` (the car's last progress) instead of jumping to the other road. */
  progressNear(x, y, z, hint) {
    const cr = this.crossroads;
    if (!cr || !cr.length || hint == null) return this.progressAt(x, y, z);
    let near = false;
    for (const c of cr) if (Math.abs(x - c.x) < c.r + 8 && Math.abs(z - c.z) < c.r + 8) { near = true; break; }
    if (!near) return this.progressAt(x, y, z);
    this._hint = hint;
    const q = this.query(x, y, z, this._pq || (this._pq = Track.newQuery()), 1.5);
    this._hint = null;
    return q.idx >= 0 ? q.s : this.progressAt(x, y, z);
  }

  _build() {
    const def = this.def;
    const { pts, handleDense } = densePolyline(def);

    // cumulative arc length along the dense polyline
    const cum = new Float64Array(pts.length);
    for (let i = 1; i < pts.length; i++) {
      cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z);
    }
    const total = cum[pts.length - 1];
    const n = Math.max(16, Math.round(total / (def.mode === 'lastStanding' ? ARENA_SPACING : SAMPLE_SPACING)));
    const ds = total / n;
    this.n = n; this.ds = ds; this.length = total;
    this.handleS = handleDense.map((k) => cum[k]);
    // open stretches (no barriers, and a fall off the edge): the samples from an `open` point to the next point. Coming back from one means starting again at its foot.
    this.wallOff = new Uint8Array(n); this.openA = -1; this.openB = -1;
    def.handles.forEach((h, hi) => {
      if (!h.open) return;
      const a = this.handleS[hi], b = hi + 1 < def.handles.length ? this.handleS[hi + 1] : total;
      if (this.openA < 0 || a < this.openA) this.openA = a;
      if (b > this.openB) this.openB = b;
      for (let i = Math.floor(a / ds); i < Math.min(n, Math.ceil(b / ds)); i++) this.wallOff[i] = 1;
    });

    const px = (this.px = new Float64Array(n)), py = (this.py = new Float64Array(n)), pz = (this.pz = new Float64Array(n));
    const hw = (this.hw = new Float64Array(n)), bank = (this.bank = new Float64Array(n));
    const s = (this.s = new Float64Array(n));
    let k = 0;
    for (let i = 0; i < n; i++) {
      const target = i * ds;
      while (k < pts.length - 2 && cum[k + 1] < target) k++;
      const seg = cum[k + 1] - cum[k] || 1;
      const t = clamp((target - cum[k]) / seg, 0, 1);
      const a = pts[k], b = pts[k + 1];
      px[i] = lerp(a.x, b.x, t); py[i] = lerp(a.y, b.y, t); pz[i] = lerp(a.z, b.z, t);
      hw[i] = lerp(a.w, b.w, t) / 2; bank[i] = lerp(a.bank, b.bank, t) * DEG;
      s[i] = target;
    }

    // Banking pivots about the LOW edge, so the handle height is the lowest point of the road
    // and no part of a banked road ever dips below the ground.
    for (let i = 0; i < n; i++) py[i] += hw[i] * Math.abs(Math.tan(bank[i]));

    // rough patches: washboard ridges and grooves, fading in and out at each end
    for (const rp of def.rough || []) {
      for (let i = 0; i < n; i++) {
        const u = s[i] - rp.s; if (u < 0 || u > rp.len) continue;
        const taper = smoothstep(Math.min(u, rp.len - u) / 10);
        py[i] += rp.amp * taper * Math.sin(2 * Math.PI * u / ROUGH_WAVE);
      }
    }

    // gaps ("jumps"): stretches with no road surface at all. Each one gets a takeoff ramp
    // and a slightly lower landing so it is a real jump rather than a step.
    const gap = (this.gap = new Uint8Array(n));
    def.handles.forEach((h, hi) => {
      if (!h.gap) return;
      const c = this.handleS[hi], half = h.gap / 2, ramp = takeoffRamp(h);
      for (let i = 0; i < n; i++) {
        let d = s[i] - c; if (d > total / 2) d -= total; if (d < -total / 2) d += total;   // signed distance to gap centre
        if (Math.abs(d) <= half) gap[i] = 1;
        else if (d < 0 && d > -half - ramp.len) py[i] += ramp.at(d + half + ramp.len);
        else if (d > 0 && d < half + LANDING_LEN) py[i] -= LANDING_DROP * smoothstep((half + LANDING_LEN - d) / LANDING_LEN);
      }
    });

    this._crossroads();

    // frames: tangent T, horizontal left L, banked surface normal N and banked left Lb
    const tx = (this.tx = new Float64Array(n)), ty = (this.ty = new Float64Array(n)), tz = (this.tz = new Float64Array(n));
    const lx = (this.lx = new Float64Array(n)), lz = (this.lz = new Float64Array(n));
    const nx = (this.nx = new Float64Array(n)), ny = (this.ny = new Float64Array(n)), nz = (this.nz = new Float64Array(n));
    const bx = (this.bx = new Float64Array(n)), by = (this.by = new Float64Array(n)), bz = (this.bz = new Float64Array(n));
    const curv = (this.curv = new Float64Array(n));
    const yaw = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      // one-sided at the edges of a gap, so a ramp's lip keeps its own slope
      const p = gap[(i - 1 + n) % n] && !gap[i] ? i : (i - 1 + n) % n, q = gap[(i + 1) % n] && !gap[i] ? i : (i + 1) % n;
      let Tx = px[q] - px[p], Ty = py[q] - py[p], Tz = pz[q] - pz[p];
      const tl = Math.hypot(Tx, Ty, Tz) || 1; Tx /= tl; Ty /= tl; Tz /= tl;
      tx[i] = Tx; ty[i] = Ty; tz[i] = Tz;
      const th = Math.hypot(Tx, Tz) || 1;
      const Lx = Tz / th, Lz = -Tx / th;                 // up x T, normalised (horizontal left)
      lx[i] = Lx; lz[i] = Lz;
      // N0 = T x L
      const N0x = Ty * Lz, N0y = Tz * Lx - Tx * Lz, N0z = -Ty * Lx;
      const c = Math.cos(bank[i]), sn = Math.sin(bank[i]);
      nx[i] = N0x * c - Lx * sn; ny[i] = N0y * c; nz[i] = N0z * c - Lz * sn;
      bx[i] = Lx * c + N0x * sn; by[i] = N0y * sn; bz[i] = Lz * c + N0z * sn;
      yaw[i] = Math.atan2(Tx, Tz);
    }
    for (let i = 0; i < n; i++) {
      const p = (i - 2 + n) % n, q = (i + 2) % n;
      curv[i] = wrapPi(yaw[q] - yaw[p]) / (4 * ds);        // + = turning left
    }

    this._junctionWalls(); this._drums();
    this._buildGrid();
  }

  _buildGrid() {
    const n = this.n, cells = new Map();
    const key = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
    for (let i = 0; i < n; i++) {
      const R = this.hw[i] + this.margin + 1.5;
      const x0 = Math.floor((this.px[i] - R) / CELL), x1 = Math.floor((this.px[i] + R) / CELL);
      const z0 = Math.floor((this.pz[i] - R) / CELL), z1 = Math.floor((this.pz[i] + R) / CELL);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const kk = key(cx, cz);
        let a = cells.get(kk); if (!a) { a = []; cells.set(kk, a); }
        a.push(i);
      }
    }
    for (const [kk, a] of cells) cells.set(kk, Int32Array.from(a));
    this.cells = cells;
    this._key = key;
  }

  // ------------------------------------------------------------- queries

  static newQuery() {
    return {
      surface: SURF.BASE, y: GROUND_Y, nx: 0, ny: 1, nz: 0,
      d: 0, hw: 0, lx: 1, lz: 0, tx: 0, tz: 1, s: 0, idx: -1, edgeY: 0, dist: Infinity,
    };
  }

  /**
   * Ground under (x, z) as seen from height y. Surfaces higher than y+tol are ignored, so
   * bridges and underpasses resolve correctly. Among road segments on the same level the
   * nearest one wins.
   */
  query(x, y, z, out = Track.newQuery(), tol = 0.6) {
    out.surface = SURF.BASE; out.y = GROUND_Y; out.nx = 0; out.ny = 1; out.nz = 0;
    out.idx = -1; out.dist = Infinity; out.d = 0; out.hw = 0; out.edgeY = 0;
    if (this.terrain) this._ground(x, z, out);
    const list = this.cells.get(this._key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return out;
    const n = this.n, { px, pz, gap } = this, hint = this._hint ?? null;
    if (candI.length < list.length) { candI = new Int32Array(list.length * 2); candY = new Float64Array(list.length * 2); candD = new Float64Array(list.length * 2); }
    let m = 0, topY = -Infinity;
    for (let a = 0; a < list.length; a++) {
      const i = list[a], j = i + 1 === n ? 0 : i + 1;
      if (gap[i] || gap[j]) continue;
      if (hint !== null) { let dh = Math.abs(this.s[i] - hint); if (dh > this.length / 2) dh = this.length - dh; if (dh > 30) continue; }       // (progressNear: only the stretch of road the car was just on)
      const ax = px[i], az = pz[i], dx = px[j] - ax, dz = pz[j] - az;
      const len2 = dx * dx + dz * dz || 1e-9;
      const tRaw = ((x - ax) * dx + (z - az) * dz) / len2;
      // A segment only claims points just beyond its ends (covers the wedge outside a bend).
      // Anything further is not on this road - this is what makes gaps and lips hard edges.
      const over = tRaw < 0 ? -tRaw : tRaw > 1 ? tRaw - 1 : 0;
      if (over > 0 && over * len2 > this.overshoot * Math.sqrt(len2)) continue;
      const t = clamp(tRaw, 0, 1);
      const cx = ax + dx * t, cz = az + dz * t;
      const dd = (x - cx) * (x - cx) + (z - cz) * (z - cz);
      const c = this._eval(i, j, t, x, z, cx, cz);
      if (c === null || c > y + tol) continue;
      candI[m] = i; candY[m] = c; candD[m] = dd; m++;
      if (c > topY) topY = c;
    }
    if (m === 0) return out;
    let bi = -1, bd = Infinity;
    for (let a = 0; a < m; a++) if (candY[a] >= topY - 1.5 && candD[a] < bd) { bd = candD[a]; bi = a; }
    const i = candI[bi], j = i + 1 === n ? 0 : i + 1;
    const ax = px[i], az = pz[i], dx = px[j] - ax, dz = pz[j] - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1);
    const cx = ax + dx * t, cz = az + dz * t;
    this._eval(i, j, t, x, z, cx, cz, out);
    out.idx = i; out.dist = Math.sqrt(bd);
    out.s = this.s[i] + t * this.ds;
    out.tx = this.tx[i] + (this.tx[j] - this.tx[i]) * t; out.tz = this.tz[i] + (this.tz[j] - this.tz[i]) * t;
    return out;
  }

  /** Hillside ground (a track with real terrain): fills `out` with the bare ground height and slope at (x, z). */
  _ground(x, z, out) {
    const t = this.terrain, y = t(x, z), e = 0.75, gx = (t(x + e, z) - t(x - e, z)) / (2 * e), gz = (t(x, z + e) - t(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz);
    out.y = y; out.nx = -gx / l; out.ny = 1 / l; out.nz = -gz / l;
  }

  /** Ground height on segment i->j for point (x,z); optionally fills `out` with the full result. */
  _eval(i, j, t, x, z, cx, cz, out) {
    const { py, lx, lz, nx, ny, nz, hw: HW } = this;
    const Lx = lx[i] + (lx[j] - lx[i]) * t, Lz = lz[i] + (lz[j] - lz[i]) * t;
    const d = (x - cx) * Lx + (z - cz) * Lz;
    const hw = HW[i] + (HW[j] - HW[i]) * t;
    const ad = Math.abs(d);
    if (ad > hw + this.margin) return null;
    if (ad > hw + 0.6 && this.wallOff[i] && Cy_open(this.py, i, j, t) > 3) return null;       // open spiral road: nothing beside it, you fall
    const Cy = py[i] + (py[j] - py[i]) * t;
    let Nx = nx[i] + (nx[j] - nx[i]) * t, Ny = ny[i] + (ny[j] - ny[i]) * t, Nz = nz[i] + (nz[j] - nz[i]) * t;
    let yc, yEdge;
    if (ad <= hw) {
      yc = Cy - (Nx * (x - cx) + Nz * (z - cz)) / Ny; yEdge = yc;
      if (this.bumps) { bumpAt(this.bumps, x, z, _bump); yc += _bump.h; Nx -= _bump.gx * Ny; Nz -= _bump.gz * Ny; }
      if (this.ramps) { rampAt(this.ramps, x, z, _bump); if (_bump.h > 0) { yc += _bump.h; Nx -= _bump.gx * Ny; Nz -= _bump.gz * Ny; } }
      if (this.kerbs) { townKerb(x, z, _bump); if (_bump.h > 0) { yc += _bump.h; Nx -= _bump.gx * Ny; Nz -= _bump.gz * Ny; } }
    } else {
      const sg = d < 0 ? -1 : 1;
      yEdge = Cy - (Nx * Lx * hw * sg + Nz * Lz * hw * sg) / Ny;
      if (this.terrain) {                              // a hillside: the verge eases from the road edge into the real ground, cutting into the slope or built up on it
        const wgt = clamp((ad - hw - this.apron) / TERRAIN_BLEND, 0, 1), sm = wgt * wgt * (3 - 2 * wgt), gy = this.terrain(x, z);
        yc = yEdge + (gy - yEdge) * sm;
        if (out) {
          const e = 0.75, h2 = (xx, zz) => { const a2 = clamp((Math.abs((xx - cx) * Lx + (zz - cz) * Lz) - hw - this.apron) / TERRAIN_BLEND, 0, 1), s2 = a2 * a2 * (3 - 2 * a2); return yEdge + (this.terrain(xx, zz) - yEdge) * s2; };
          const gx = (h2(x + e, z) - h2(x - e, z)) / (2 * e), gz = (h2(x, z + e) - h2(x, z - e)) / (2 * e), l2 = Math.hypot(gx, 1, gz);
          out.d = d; out.hw = hw; out.lx = Lx; out.lz = Lz; out.edgeY = yEdge; out.y = yc; out.surface = SURF.VERGE; out.nx = -gx / l2; out.ny = 1 / l2; out.nz = -gz / l2;
        }
        return yc;
      }
      yc = this.berm ? Math.max(GROUND_Y, yEdge + bermProfile(ad - hw, _berm).h) : Math.max(GROUND_Y, yEdge - Math.max(0, ad - hw - this.apron) * EMBANKMENT);
      if (this.def.pavements && !this.def.walls && !this.berm && ad - hw > PAVE_START && ad - hw <= this.apron) yc += PAVE_H;      // (a pavement without barriers is a low step you can drive up onto)
    }
    if (out) {
      out.d = d; out.hw = hw; out.lx = Lx; out.lz = Lz; out.edgeY = yEdge; out.y = yc;
      if (ad <= hw) {
        out.surface = SURF.ROAD;
      } else {
        out.surface = SURF.VERGE;
        if (this.berm) {                      // dirt bank: the normal leans with the bank's slope
          const sg = d < 0 ? -1 : 1;
          if (yc > GROUND_Y + 1e-6) { bermProfile(ad - hw, _berm); Nx = -Lx * sg * _berm.g; Ny = 1; Nz = -Lz * sg * _berm.g; } else { Nx = 0; Ny = 1; Nz = 0; }
        } else if (ad - hw <= this.apron) {   // flat kerb in front of / under the wall
          Nx = 0; Ny = 1; Nz = 0;
        } else if (yc > GROUND_Y + 1e-6) {    // sloping embankment: normal tilts away from the road
          const sg = d < 0 ? -1 : 1;
          Nx = Lx * sg * EMBANKMENT; Ny = 1; Nz = Lz * sg * EMBANKMENT;
        } else { Nx = 0; Ny = 1; Nz = 0; }
      }
      const l = Math.hypot(Nx, Ny, Nz) || 1;
      out.nx = Nx / l; out.ny = Ny / l; out.nz = Nz / l;
    }
    return yc;
  }

  /**
   * Ground under (x, z) for something that sits near height yHint (a prop or a barrel).
   * Same rules as query(). With `top` set, if nothing is found at that level it falls back to the
   * highest surface there, which is what you want when the road has been raised since yHint was saved.
   */
  groundAt(x, z, yHint, out = Track.newQuery(), top = false) {
    this.query(x, yHint, z, out, 0.9);
    if (top && out.idx < 0) this.query(x, 1e4, z, out, 1);
    return out;
  }

  /** Is road distance `s` on an open spiral stretch (no barriers)? */
  inOpen(s) {
    if (this.openA < 0) return false;
    const L = this.length, u = ((s % L) + L) % L;
    return u >= this.openA - 1 && u <= this.openB;
  }

  /** Where to put a car that is being brought back to the road from road distance `s`: the same place, unless that is on an open spiral stretch,
   *  in which case it starts again at the foot of the spiral. */
  restartS(s) {
    if (this.openA < 0) return s;
    const L = this.length;
    return this.inOpen(s) ? ((this.openA - 14) % L + L) % L : s;
  }

  /** How deep the water is at (x, z): 0 = dry, up to 1 in the middle of a puddle (eased towards the edge). */
  puddleAt(x, z) {
    if (!this.puddles) return 0;
    let w = 0;
    for (const p of this.puddles) {
      const dx = x - p.x, dz = z - p.z, sh = puddleShape(p);
      if (dx > sh.bound || dx < -sh.bound || dz > sh.bound || dz < -sh.bound) continue;
      const u = (dx * sh.cos + dz * sh.sin) / sh.a, v = (-dx * sh.sin + dz * sh.cos) / sh.b, rho = Math.hypot(u, v);
      const edge = puddleEdge(sh, Math.atan2(v, u));
      if (rho < edge) w = Math.max(w, Math.min(1, (1 - rho / edge) * 2.2));
    }
    return w;
  }

  /** The stretch of road that is a flooded fish tank (a chain of big pools, as on Big Dipper): { a, b } in metres along the road, or null. Glass walls stand along it even when the track has none. */
  floodRange() {
    if (this._flood !== undefined) return this._flood;
    let a = Infinity, b = -Infinity; const q = Track.newQuery();
    for (const p of this.puddles || []) if (p.r >= 15) { this.query(p.x, 1e4, p.z, q, 1); if (q.idx < 0) continue; const sp = this.s[q.idx]; if (sp < a) a = sp; if (sp > b) b = sp; }
    return (this._flood = a <= b ? { a: a - 6, b: b + 6 } : null);
  }
  inTank(idx) { const r = this.floodRange(); return !!r && this.s[idx] >= r.a && this.s[idx] <= r.b; }

  /** Penetration (m) into the wall at a query result for a point at height y; 0 if none. */
  wallPenetration(q, y) {
    if (q.idx < 0 || this.wallOff[q.idx] || (this.junc[q.idx] & (q.d > 0 ? 1 : 2)) || !(this.def.walls || this.inTank(q.idx))) return 0;
    const ad = Math.abs(q.d), face = q.hw + WALL_GAP;
    if (ad <= face || ad > face + 2.4) return 0;
    if (y > q.edgeY + (this.def.walls ? WALL_HEIGHT : TANK_H)) return 0;
    return ad - face;
  }

  /** Interpolated frame at arc length s (wraps). */
  frameAt(sIn, out = {}) {
    const L = this.length;
    let sv = ((sIn % L) + L) % L;
    let i = Math.floor(sv / this.ds); if (i >= this.n) i = this.n - 1;
    const j = (i + 1) % this.n, t = clamp((sv - this.s[i]) / this.ds, 0, 1);
    const g = (A) => A[i] + (A[j] - A[i]) * t;
    out.x = g(this.px); out.y = g(this.py); out.z = g(this.pz);
    out.fx = g(this.tx); out.fy = g(this.ty); out.fz = g(this.tz);
    out.nx = g(this.nx); out.ny = g(this.ny); out.nz = g(this.nz);
    out.lx = g(this.bx); out.ly = g(this.by); out.lz = g(this.bz);
    out.hw = g(this.hw); out.idx = i;
    return out;
  }

  /** Nearest road progress (arc length) for a world position. Falls back to a full scan. */
  progressAt(x, y, z) {
    const q = this.query(x, y, z, this._pq || (this._pq = Track.newQuery()), 1.5);
    if (q.idx >= 0) return q.s;
    let best = Infinity, bi = 0;
    for (let i = 0; i < this.n; i += 2) {
      const d = (this.px[i] - x) ** 2 + (this.pz[i] - z) ** 2 + ((this.py[i] - y) * 2) ** 2;
      if (d < best) { best = d; bi = i; }
    }
    return this.s[bi];
  }

  /** Where the car should start: a little behind the start line, on the centreline. */
  startS(back = 10) { return this.length - back; }
}

// --------------------------------------------------------------- validation

/**
 * Look for problems a designer should know about:
 *   tight   - sample indices where the corner is too sharp for the road width
 *   crossings - places where the road crosses itself at nearly the same height
 */
export function analyzeTrack(track) {
  const tight = [];
  for (let i = 0; i < track.n; i++) {
    const k = Math.abs(track.curv[i]);
    if (k > 1e-4 && 1 / k < track.hw[i] + 1.5) tight.push(i);
  }
  const crossings = [], crossroads = (track.crossroads || []).map((c) => ({ x: c.x, z: c.z }));
  const bridges = [];
  for (const c of findCrossings(track, 400)) {
    if (crossroads.some((r) => Math.hypot(r.x - c.x, r.z - c.z) < 8)) continue;       // a crossroad is not a problem
    if (crossings.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 8) || bridges.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 8)) continue;       // (a crossing right on a sample joint is found twice)
    (c.dy < 4.5 ? crossings : bridges).push(c);                                        // too uneven or too shallow to join: a problem; a clear gap (4.5 m or more): a bridge
  }
  return { tight, crossings, crossroads, bridges };
}

function segIntersect(x1, z1, x2, z2, x3, z3, x4, z4) {
  const d = (x2 - x1) * (z4 - z3) - (z2 - z1) * (x4 - x3);
  if (Math.abs(d) < 1e-9) return null;
  const t = ((x3 - x1) * (z4 - z3) - (z3 - z1) * (x4 - x3)) / d;
  const u = ((x3 - x1) * (z2 - z1) - (z3 - z1) * (x2 - x1)) / d;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u, x: x1 + t * (x2 - x1), z: z1 + t * (z2 - z1) };
}

/** Every place the road crosses itself at nearly the same height: where (x, z), the arc length along each road (sA < sB), how different the heights are, and sin(angle between the roads). */
export function findCrossings(track, maxDy = 4.5) {
  const out = [], step = 3, m = Math.floor(track.n / step), { px, pz, py, s } = track;
  const X = [], Z = [], Y = [];
  for (let a = 0; a < m; a++) { X.push(px[a * step]); Z.push(pz[a * step]); Y.push(py[a * step]); }
  for (let a = 0; a < m; a++) {
    const a2 = (a + 1) % m;
    for (let b = a + 6; b < m; b++) {
      const b2 = (b + 1) % m;
      if (a === 0 && b >= m - 6) continue;
      const hit = segIntersect(X[a], Z[a], X[a2], Z[a2], X[b], Z[b], X[b2], Z[b2]);
      if (!hit) continue;
      const dy = Math.abs(lerp(Y[a], Y[a2], hit.t) - lerp(Y[b], Y[b2], hit.u));
      if (dy >= maxDy) continue;
      const ax = X[a2] - X[a], az = Z[a2] - Z[a], bx = X[b2] - X[b], bz = Z[b2] - Z[b];
      const sin = Math.abs(ax * bz - az * bx) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1e-9);
      out.push({ x: hit.x, z: hit.z, sA: s[a * step] + hit.t * step * track.ds, sB: s[b * step] + hit.u * step * track.ds, dy, sin });
    }
  }
  return out;
}

/** Bank angles (deg) that lean each handle into its corner. Positive lifts the left edge. */
export function suggestBanks(track, maxDeg = 12, gain = 700) {
  return track.def.handles.map((_, hi) => {
    const i = Math.round(track.handleS[hi] / track.ds) % track.n;
    let k = 0;
    for (let o = -6; o <= 6; o++) k += track.curv[(i + o + track.n) % track.n];
    k /= 13;
    return Math.round(clamp(-k * gain, -maxDeg, maxDeg) * 2) / 2;
  });
}
