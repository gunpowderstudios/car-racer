// Crystal Palace's hill, the roads leading away down it, and the road names painted on the road (see crystalPalaceScenery.js).
import * as THREE from 'three';
import { assetUrl } from './assetVersion.js';
import { hillHeight, CP_DROP, CP_GRID, sideRoadsOf, CP_ROAD_WIDTH, CP_LABELS, extendRoad, reachInto } from './crystalPalaceScenery.js';

const TILE = 22.5;           // metres per repeat of the grass picture (the big ground plane repeats it 400 times over 9000 m)

/** Paint a road name as one line of letters, to run along the road like the labels on a map. */
function labelTexture(lines) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(244,240,226,0.93)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 120px Impact, "Arial Black", sans-serif';
  g.fillText(lines.join(' '), c.width / 2, c.height / 2 + 4, 960);
  // a worn look: scuff the paint a little
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.3})`; g.fillRect(Math.random() * c.width, Math.random() * c.height, 1 + Math.random() * 4, 1 + Math.random() * 3); }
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

  // ---- the road names, painted along the middle of the road (the letters run the way the road runs, like a map)
  const F = {};
  for (const L of CP_LABELS) {
    const sa = track.handleS[L.a], sb = track.handleS[L.b]; if (sa === undefined || sb === undefined) continue;
    const f = track.frameAt((sa + sb) / 2, F), m = Math.hypot(f.fx, f.fz) || 1, fx = f.fx / m, fz = f.fz / m;
    const x = f.x, z = f.z, y = track.query(x, f.y + 40, z, undefined, 2).y;
    const tex = labelTexture(L.lines);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.4), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    mesh.rotation.order = 'YXZ'; mesh.rotation.set(-Math.PI / 2, Math.atan2(-fz, fx), 0);
    mesh.position.set(x, y + 0.03, z); mesh.receiveShadow = true; mesh.renderOrder = 3; mesh.frustumCulled = false;
    group.add(mesh);
  }
  // ---- the Crystal Palace Food Market banner, hung across the road between two posts (just past the Bookseller Crow, between handles 26 and 27)
  {
    const sa = track.handleS[26], sb = track.handleS[27];
    if (sa !== undefined && sb !== undefined) {
      const f = track.frameAt((sa + sb) / 2, {}), m = Math.hypot(f.fx, f.fz) || 1, fx = f.fx / m, fz = f.fz / m, lx = fz, lz = -fx;      // lx,lz: straight across the road
      const half = (track.def.width || 14) / 2 + 5.4;                                   // the posts stand outside the pavement
      const BW = half * 2 - 1.2, BH = BW * 208 / 1000, BOT = 6.6, POST = BOT + BH + 1.2;      // (high enough for the buses and lorries to pass under)
      const ground = (x, z) => track.query(x, f.y + 40, z, undefined, 2).y;
      const tex = new THREE.TextureLoader().load(assetUrl('img/market-banner.png')); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const geo = new THREE.PlaneGeometry(BW, BH);
      const cloth = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0, emissive: 0x222222, emissiveMap: tex, emissiveIntensity: 0.5 });
      const cx = f.x, cz = f.z, cy = ground(cx, cz) + BOT + BH / 2, yaw = Math.atan2(fx, fz);
      for (const side of [0, 1]) {
        const pl = new THREE.Mesh(geo, cloth); pl.position.set(cx, cy, cz); pl.rotation.y = yaw + (side ? Math.PI : 0); pl.translateZ(side ? -0.03 : 0.03); pl.castShadow = true; group.add(pl);
      }
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.6, metalness: 0.5 }), ropeMat = new THREE.LineBasicMaterial({ color: 0x1b1b1b });
      const tops = [];
      for (const sg of [1, -1]) {
        const px = cx + lx * half * sg, pz = cz + lz * half * sg, gy = ground(px, pz);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, POST, 10), poleMat); pole.position.set(px, gy + POST / 2, pz); pole.castShadow = true; group.add(pole);
        tops.push(new THREE.Vector3(px, gy + POST, pz));
      }
      // a rope along the top of the banner and one along the bottom, a little slack in the middle
      const rope = (a, b, sag) => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t)); } group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ropeMat)); };
      const topY = cy + BH / 2, botY = cy - BH / 2, L = new THREE.Vector3(cx - lx * (BW / 2), 0, cz - lz * (BW / 2)), R = new THREE.Vector3(cx + lx * (BW / 2), 0, cz + lz * (BW / 2));
      rope(new THREE.Vector3(L.x, topY, L.z), new THREE.Vector3(R.x, topY, R.z), 0);
      for (const t of tops) { for (const e of [L, R]) { const near = Math.hypot(t.x - e.x, t.z - e.z) < 2; if (near) rope(t, new THREE.Vector3(e.x, topY, e.z), 0.1); } }
    }
  }
  return { group, groundLevel: -0.35 - CP_DROP - 0.05 };
}
