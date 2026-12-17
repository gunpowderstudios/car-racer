// Solid parts of the Crystal Palace Circuit's buildings (no three.js here: track.js uses it). The stadium and the sports halls are listed in the track's `circuitBuildings`.
// The same base height is used by circuitScenery.js so what you see is what you hit.
export function stadiumBase(B, gy) {
  const rot = B.rot * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot), a = B.rx, b = B.rz;
  return Math.max(gy(B.x, B.z), gy(B.x + a * cr, B.z - a * sr), gy(B.x - a * cr, B.z + a * sr), gy(B.x + b * sr, B.z + b * cr), gy(B.x - b * sr, B.z - b * cr)) + 0.3;
}

export const BANNER_S = [0.14, 0.47, 0.76];      // where the three overhead banners cross the track (share of the lap); circuitScenery.js draws them, the posts below are solid
export function circuitBlocks(def, gy, track, per) {      // `per`: an optional array that receives { B, blocks } for each building (the replay camera hides a building that is in the way)
  const out = [];
  for (const B of def.circuitBuildings || []) {
    const from = out.length;
    const rot = B.rot * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot), box = (x, z, hx, y, h) => out.push({ x0: x - hx, x1: x + hx, z0: z - hz(hx), z1: z + hz(hx), kind: 'wall', y, h });
    const hz = (h) => h;
    if (B.kind === 'stadium') {
      const y0 = stadiumBase(B, gy), a0 = B.rx + 3, b0 = B.rz + 3;
      for (const grow of [8.5, 13]) {
        const ax = a0 + grow, bz = b0 + grow, n = Math.ceil(Math.PI * (ax + bz) / 3.6);
        for (let i = 0; i < n; i++) {
          const t = i / n * Math.PI * 2, lx = Math.cos(t) * ax, lz = Math.sin(t) * bz;
          box(B.x + lx * cr - lz * sr, B.z - (lx * sr + lz * cr), 2.5, y0 - 3, 11);
        }
      }
    } else if (B.kind === 'lodge') {
      for (let x = -B.side; x <= B.side; x += 4) for (let z = -B.side; z <= B.side; z += 4) {          // (the hexagon is solid to its corners)
        const ax = Math.abs(x), az = Math.abs(z) * 1.1547;
        if (az > B.side * 0.99 || ax + az * 0.5 > B.side * 0.99) continue;
        out.push({ x0: B.x + x - 2.6, x1: B.x + x + 2.6, z0: B.z + z - 2.6, z1: B.z + z + 2.6, kind: 'wall', y: gy(B.x, B.z) - 1, h: B.h + 1 });
      }
    } else {
      const s = 4, nu = Math.ceil(B.w / s), nv = Math.ceil(B.d / s), su = B.w / nu, sv = B.d / nv, hx = 0.8 * (Math.abs(cr) * su + Math.abs(sr) * sv) / 2 + 0.5, hz2 = 0.8 * (Math.abs(sr) * su + Math.abs(cr) * sv) / 2 + 0.5;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const u = -B.w / 2 + su * (i + 0.5), v = -B.d / 2 + sv * (j + 0.5), x = B.x + u * cr + v * sr, z = B.z - u * sr + v * cr, g = gy(x, z);
        if (i > 0 && i < nu - 1 && j > 0 && j < nv - 1 && (i + j) % 2) continue;       // (the inside of a big hall needs fewer blocks)
        out.push({ x0: x - hx, x1: x + hx, z0: z - hz2, z1: z + hz2, kind: 'wall', y: g - 1, h: B.h + 1 });
      }
    }
    if (per) per.push({ B, blocks: out.slice(from) });
  }
  for (const d of def.dinosaurs || []) { const g = gy(d.x, d.z); out.push({ x0: d.x - 2.2 * d.s, x1: d.x + 2.2 * d.s, z0: d.z - 2.2 * d.s, z1: d.z + 2.2 * d.s, kind: 'wall', y: g - 1, h: 3.2 * d.s }); }      // (the sculptures are solid)
  if (track && track.frameAt && def.scenery === 'palacecircuit') {         // the banner posts are solid (the same places circuitScenery.js puts them)
    const L = track.length, hw = def.width / 2, F = {};
    for (const sh of BANNER_S) for (const sd of [-1, 1]) {
      const f = track.frameAt(L * sh, F), m = Math.hypot(f.fx, f.fz) || 1, off = sd * (hw + 4.2), x = f.x - (f.fz / m) * off, z = f.z + (f.fx / m) * off, g = gy(x, z);
      out.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, kind: 'wall', y: g - 1, h: f.y + 5.6 + 2.6 - g + 1 });
    }
  }
  return out;
}

/** The Victorian dinosaur sculptures (Benjamin Waterhouse Hawkins, 1854) standing round a lake: [{ t: kind, x, z, yaw (radians), s: scale }]. In the real park they stand on islands in their own lake; here they ring Intermediate Lake. */
export function dinoLayout(K) {
  const kinds = ['plesiosaurus', 'labyrinthodon', 'pterosaur', 'dicynodon', 'paleotherium', 'mossosaurus', 'anoplotherium', 'ichthyosaur', 'megalosaurus', 'teleosaurus', 'iguanodon', 'hylaeosaurus', 'megatherium', 'megaloceros'];
  const out = [], rot = (K.rot || 0) * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot), N = kinds.length;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.35) / N * Math.PI * 2, jit = 1 + 0.12 * Math.sin(i * 2.7), lx = Math.cos(t) * (K.rx + 9 * jit), lz = Math.sin(t) * (K.rz + 8 * jit);
    const x = K.x + lx * cr - lz * sr, z = K.z - (lx * sr + lz * cr);
    out.push({ t: kinds[i], x, z, yaw: Math.atan2(-(K.z - z), K.x - x) + (i % 3 - 1) * 0.5, s: 2.3 * [1, 1, 0.8, 1, 1, 1, 1, 1, 1.05, 0.95, 1.05, 1, 0.9, 1][i] });
  }
  return out;
}
