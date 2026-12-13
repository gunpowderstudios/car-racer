// Crystal Palace's hill, the roads leading away down it, and the road names painted on the road (see crystalPalaceScenery.js).
import * as THREE from 'three';
import { hillHeight, CP_DROP, CP_GRID, sideRoadsOf, CP_ROAD_WIDTH, CP_LABELS, extendRoad, reachInto } from './crystalPalaceScenery.js';

const TILE = 22.5;           // metres per repeat of the grass picture (the big ground plane repeats it 400 times over 9000 m)

/** Paint a road name (one or two short lines, letters stretched along the road the way real road markings are). */
function labelTexture(lines) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 480;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(244,240,226,0.93)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 190px Impact, "Arial Black", sans-serif';
  const gap = c.height / (lines.length + 1);
  lines.forEach((t, i) => g.fillText(t, c.width / 2, gap * (i + 1), 232));
  // a worn look: scuff the paint a little
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.3})`; g.fillRect(Math.random() * c.width, Math.random() * c.height, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Everything round Crystal Palace that is not the track itself. Returns { group, groundLevel }: the flat land far below the hill sits at `groundLevel`. */
export function buildCrystalPalaceView(track, grassMap, roadMap) {
  const group = new THREE.Group(); group.name = 'crystal-palace-surroundings';

  // ---- the hill: a grid of ground heights that falls away from the town
  const G = CP_GRID, nx = Math.round((G.x1 - G.x0) / G.cell), nz = Math.round((G.z1 - G.z0) / G.cell);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2), idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = G.x0 + i * G.cell, z = G.z0 + j * G.cell, k = j * (nx + 1) + i;
    pos[k * 3] = x; pos[k * 3 + 1] = hillHeight(x, z); pos[k * 3 + 2] = z; uv[k * 2] = x / TILE; uv[k * 2 + 1] = -z / TILE;
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); hg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); hg.setIndex(idx);
  hg.computeVertexNormals();
  const grass = grassMap.clone(); grass.repeat.set(1, 1); grass.offset.set(0, 0); grass.needsUpdate = true;
  const hill = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ map: grass, roughness: 1, metalness: 0 }));
  hill.receiveShadow = true; hill.frustumCulled = false; group.add(hill);

  // ---- the roads that lead away, running down the hill
  const roadTex = roadMap, W = CP_ROAD_WIDTH / 2;
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.93, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const r of sideRoadsOf(track.def)) {
    const curve = new THREE.CatmullRomCurve3(extendRoad(reachInto(r.pts)).map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    const len = curve.getLength(), N = Math.max(8, Math.round(len / 7));
    const pts = curve.getSpacedPoints(N);
    const P = [], U = [], I = [];
    let run = 0;
    for (let i = 0; i <= N; i++) {
      const p = pts[i], q = pts[Math.min(N, i + 1)], o = pts[Math.max(0, i - 1)];
      let tx = q.x - o.x, tz = q.z - o.z; const m = Math.hypot(tx, tz) || 1; tx /= m; tz /= m;
      if (i) run += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
      const lx = -tz, lz = tx;                               // across the road
      for (const sg of [1, -1]) {
        const x = p.x + lx * W * sg, z = p.z + lz * W * sg, T = hillHeight(x, z), ct = hillHeight(p.x, p.z);
        const depth = Math.max(0, -0.35 - ct), lift = 0.35 - 0.15 * Math.min(1, depth / 3);       // level with the town's own roads on top of the hill, a hand's breadth above the grass on the slope
        P.push(x, Math.max(T, ct) + lift, z); U.push(sg > 0 ? 0 : 1, run / 20);
      }
      if (i < N) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); rg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); rg.setIndex(I);
    rg.computeVertexNormals();
    // normals from the grid point upwards: a road reads as flat to the light, whatever the slope
    const m = new THREE.Mesh(rg, roadMat); m.receiveShadow = true; m.frustumCulled = false; group.add(m);
  }

  // ---- the road names, painted on the road in the lane on the right
  const F = {};
  for (const L of CP_LABELS) {
    const sa = track.handleS[L.a], sb = track.handleS[L.b]; if (sa === undefined || sb === undefined) continue;
    const f = track.frameAt((sa + sb) / 2, F), m = Math.hypot(f.fx, f.fz) || 1, fx = f.fx / m, fz = f.fz / m;
    const off = f.hw * 0.5, x = f.x + -fz * off, z = f.z + fx * off, y = track.query(x, f.y + 40, z, undefined, 2).y;
    const tex = labelTexture(L.lines);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5, 9.4), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    mesh.rotation.order = 'YXZ'; mesh.rotation.set(-Math.PI / 2, Math.atan2(-fx, -fz), 0);
    mesh.position.set(x, y + 0.03, z); mesh.receiveShadow = true; mesh.renderOrder = 3; mesh.frustumCulled = false;
    group.add(mesh);
  }
  return { group, groundLevel: -0.35 - CP_DROP - 0.05 };
}
