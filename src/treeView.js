// Trees put down with the editor's Tree tool (props of type 'tree'): a trunk and a few flat-shaded clumps of leaves. They are scenery you can see; the trunk is
// also a solid box (see stuntBlocks in track.js), so a car that hits one stops.
import * as THREE from 'three';
import { TREE } from './track.js';

const TRUNK = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 1 });
const LEAVES = [0x5e8f33, 0x6fa23a, 0x4f7f2c].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }));
const TRUNK_GEO = new THREE.CylinderGeometry(0.28, 0.4, 1, 7), BLOB_GEO = new THREE.IcosahedronGeometry(1, 0);

/** One tree of height `h`, its foot at the origin. */
export function treeMesh(h, seed = 0) {
  const g = new THREE.Group(), s = h / TREE.h;
  const t = new THREE.Mesh(TRUNK_GEO, TRUNK); t.scale.set(s, 4.4 * s, s); t.position.y = 2.2 * s; g.add(t);
  [[5.2, 2.2, 0, 0], [6.6, 1.7, 0.5, 0.3], [4.4, 1.7, -0.8, -0.4]].forEach(([dy, r, ox, oz], k) => {
    const b = new THREE.Mesh(BLOB_GEO, LEAVES[(k + seed) % 3]); b.scale.setScalar(r * s); b.position.set(ox * s, dy * s, oz * s); b.rotation.y = seed + k; g.add(b);
  });
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

/** A group holding every tree of the track, or null if there are none. */
export function buildTrees(track) {
  const list = (track?.def?.props || []).filter((p) => p.type === 'tree'); if (!list.length) return null;
  const grp = new THREE.Group();
  list.forEach((p, i) => {
    const gr = track.groundAt(p.x, p.z, (p.y || 0) + 1, undefined, true), gy = gr && gr.idx >= 0 ? gr.y : (p.y || 0);
    const t = treeMesh(p.h || TREE.h, i); t.position.set(p.x, gy, p.z); grp.add(t);
  });
  return grp;
}
