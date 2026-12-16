// The Crystal Palace Circuit's hillside: a mesh of the real ground (LiDAR heights, see circuitGround.js) that meets the road verge exactly where the physics says it does.
import * as THREE from 'three';
import { CIRCUIT_GRID } from './circuitGround.js';
import { SURF } from './track.js';

const TILE = 18;
export function buildCircuitView(track, grassMap) {
  const group = new THREE.Group(); group.name = 'circuit-hillside';
  const G = CIRCUIT_GRID, SK = 260, cell = 5;
  const x0 = G.x0 - SK, x1 = G.x1 + SK, z0 = G.z0 - SK, z1 = G.z1 + SK;
  const nx = Math.round((x1 - x0) / cell), nz = Math.round((z1 - z0) / cell);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2), col = new Float32Array((nx + 1) * (nz + 1) * 3), idx = [];
  const q = {}; Object.assign(q, { surface: 0, y: 0, nx: 0, ny: 1, nz: 0, d: 0, hw: 0, idx: -1, edgeY: 0, dist: 0 });
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell, k = j * (nx + 1) + i;
    track.query(x, 1e4, z, q, 2);
    let y = q.y;
    if (q.idx >= 0 && (q.surface === SURF.ROAD || Math.abs(q.d) - q.hw < 4)) y -= 0.18 + (q.surface === SURF.ROAD ? 0.1 : 0);       // (tuck the ground under the road and its kerb; the road is drawn on top)
    pos[k * 3] = x; pos[k * 3 + 1] = y - 0.02; pos[k * 3 + 2] = z; uv[k * 2] = x / TILE; uv[k * 2 + 1] = -z / TILE;
    const slope = 1 - Math.min(1, Math.max(0, q.ny)), t = Math.min(1, slope * 6);
    const jit = 0.92 + 0.08 * Math.sin(x * 0.11) * Math.cos(z * 0.09);
    col[k * 3] = (1 - 0.22 * t) * jit; col[k * 3 + 1] = (1 - 0.34 * t) * jit; col[k * 3 + 2] = (1 - 0.5 * t) * jit;
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  geo.computeVertexNormals();
  const grass = grassMap.clone(); grass.repeat.set(1, 1); grass.offset.set(0, 0); grass.needsUpdate = true;
  const hill = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: grass, vertexColors: true, roughness: 1, metalness: 0 }));
  hill.receiveShadow = true; hill.frustumCulled = false; group.add(hill);
  return { group, groundLevel: -60 };
}
