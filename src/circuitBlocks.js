// Solid parts of the Crystal Palace Circuit's buildings (no three.js here: track.js uses it). The stadium and the sports halls are listed in the track's `circuitBuildings`.
// The same base height is used by circuitScenery.js so what you see is what you hit.
export function stadiumBase(B, gy) {
  const rot = B.rot * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot), a = B.rx, b = B.rz;
  return Math.max(gy(B.x, B.z), gy(B.x + a * cr, B.z - a * sr), gy(B.x - a * cr, B.z + a * sr), gy(B.x + b * sr, B.z + b * cr), gy(B.x - b * sr, B.z - b * cr)) + 0.3;
}

export function circuitBlocks(def, gy) {
  const out = [];
  for (const B of def.circuitBuildings || []) {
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
  }
  for (const d of def.dinosaurs || []) { const g = gy(d.x, d.z); out.push({ x0: d.x - 1.7 * d.s, x1: d.x + 1.7 * d.s, z0: d.z - 1.7 * d.s, z1: d.z + 1.7 * d.s, kind: 'wall', y: g - 1, h: 3.2 * d.s }); }      // (the sculptures are solid)
  return out;
}

/** The Victorian dinosaur sculptures (Benjamin Waterhouse Hawkins, 1854) standing round a lake: [{ t: kind, x, z, yaw (radians), s: scale }]. In the real park they stand on islands in their own lake; here they ring Intermediate Lake. */
export function dinoLayout(K) {
  const kinds = ['iguanodon', 'megalosaurus', 'hylaeosaurus', 'ichthyosaur', 'plesiosaur', 'pterodactyl', 'megaloceros', 'iguanodon', 'plesiosaur', 'ichthyosaur', 'megalosaurus', 'megaloceros', 'hylaeosaurus', 'pterodactyl'];
  const out = [], rot = (K.rot || 0) * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot), N = kinds.length;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.35) / N * Math.PI * 2, jit = 1 + 0.12 * Math.sin(i * 2.7), lx = Math.cos(t) * (K.rx + 9 * jit), lz = Math.sin(t) * (K.rz + 8 * jit);
    const x = K.x + lx * cr - lz * sr, z = K.z - (lx * sr + lz * cr);
    out.push({ t: kinds[i], x, z, yaw: Math.atan2(-(K.z - z), K.x - x) + (i % 3 - 1) * 0.5, s: 1.6 * [1.5, 1.7, 1.4, 1.5, 1.5, 1.2, 1.4, 1.6, 1.4, 1.5, 1.6, 1.4, 1.5, 1.2][i] });
  }
  return out;
}
