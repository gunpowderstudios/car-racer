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
    } else {
      const s = 4, nu = Math.ceil(B.w / s), nv = Math.ceil(B.d / s), su = B.w / nu, sv = B.d / nv, hx = 0.8 * (Math.abs(cr) * su + Math.abs(sr) * sv) / 2 + 0.5, hz2 = 0.8 * (Math.abs(sr) * su + Math.abs(cr) * sv) / 2 + 0.5;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const u = -B.w / 2 + su * (i + 0.5), v = -B.d / 2 + sv * (j + 0.5), x = B.x + u * cr + v * sr, z = B.z - u * sr + v * cr, g = gy(x, z);
        if (i > 0 && i < nu - 1 && j > 0 && j < nv - 1 && (i + j) % 2) continue;       // (the inside of a big hall needs fewer blocks)
        out.push({ x0: x - hx, x1: x + hx, z0: z - hz2, z1: z + hz2, kind: 'wall', y: g - 1, h: B.h + 1 });
      }
    }
  }
  return out;
}
