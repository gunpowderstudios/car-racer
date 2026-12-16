// The ground under the Crystal Palace Circuit: a height grid from the Environment Agency's LiDAR terrain data (see circuitTerrainData.js).
// terrainY(x, z) is the height of the bare ground; outside the grid the land eases down and away so the edge of the data is not a cliff.
import { CIRCUIT_TERRAIN as T } from './circuitTerrainData.js';

let grid = null;
function load() {
  const bin = typeof atob === 'function' ? atob(T.data) : Buffer.from(T.data, 'base64').toString('binary');
  const n = T.nx * T.nz, g = new Float32Array(n);
  for (let i = 0; i < n; i++) { let v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8); if (v > 32767) v -= 65536; g[i] = v / T.scale - T.base; }
  return g;
}
export const CIRCUIT_GRID = { x0: T.x0, z0: T.z0, x1: T.x0 + (T.nx - 1) * T.cell, z1: T.z0 + (T.nz - 1) * T.cell, cell: T.cell };
const SKIRT = 260, DROP = 40;
export function terrainY(x, z) {
  if (!grid) grid = load();
  const { nx, nz, cell } = T;
  const cx = Math.min(Math.max(x, CIRCUIT_GRID.x0), CIRCUIT_GRID.x1), cz = Math.min(Math.max(z, CIRCUIT_GRID.z0), CIRCUIT_GRID.z1);
  const fx = (cx - T.x0) / cell, fz = (cz - T.z0) / cell;
  const i = Math.min(Math.floor(fx), nx - 2), j = Math.min(Math.floor(fz), nz - 2), a = fx - i, b = fz - j;
  const y = grid[j * nx + i] * (1 - a) * (1 - b) + grid[j * nx + i + 1] * a * (1 - b) + grid[(j + 1) * nx + i] * (1 - a) * b + grid[(j + 1) * nx + i + 1] * a * b;
  const out = Math.max(Math.abs(x - cx), Math.abs(z - cz));
  if (out <= 0) return y;
  const t = Math.min(1, out / SKIRT);
  return y - DROP * t * t * (3 - 2 * t);               // past the data the ground falls away smoothly
}
