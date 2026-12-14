// Caravans the track maker put down with the editor's Vehicle list: scenery that never moves. It is the same model as the towed caravan
// (caravanView.js), set once at its spot and left. It is solid too, but that is the track's job (stuntBlocks makes its boxes in track.js).
import * as THREE from 'three';
import { CaravanView } from './caravanView.js';
import { PARKED_ONLY } from './track.js';

/** A group holding every parked caravan of the track, or null if there are none. The models load in the background and appear when ready. */
export function buildParkedCaravans(track) {
  const list = (track.def.props || []).filter((p) => p.type === 'vehicle' && p.car === PARKED_ONLY);
  if (!list.length) return null;
  const group = new THREE.Group();
  for (const p of list) {
    const view = new CaravanView(group);
    view.load().then((dims) => {
      if (!dims) return;
      const yaw = p.yaw || 0, g = track.groundAt(p.x, p.z, (p.y || 0) + 1, undefined, true), gy = g && g.idx >= 0 ? g.y : (p.y || 0);
      const mid = (dims.front + dims.rear) / 2;                                  // (the body's middle is a little ahead of the axle: the spot you clicked is the middle of the body)
      view.visible = true;
      view.snap({ axle: { x: p.x - Math.sin(yaw) * mid, y: gy + dims.wheelR, z: p.z - Math.cos(yaw) * mid }, yaw, pitch: 0, roll: 0, spin: 0, sway: 0, health: 1, spec: { hp: 1 } });
    });
  }
  return group;
}
