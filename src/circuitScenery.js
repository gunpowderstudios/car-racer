// Period scenery for the Crystal Palace Circuit (1960-72), all built from simple solids in code: the Terrace Straight's stone terrace and steps,
// the start-line grandstand, timekeepers' box and pit garages, the National Sports Centre stadium (opened 1964), spectator fencing and marshal posts.
// The Crystal Palace itself burned down in 1936, so only its terraces, balustrades and steps are here. Layout follows the 1964 race programme (not to scale)
// and the 1947-63 OS map; the buildings are our own models, not copies of any plan or photograph.
import * as THREE from 'three';
import { stadiumBase } from './circuitBlocks.js';

class Solids {                                   // many solids merged into one mesh, each with its own colour
  constructor() { this.P = []; this.N = []; this.C = []; this._box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); this._ball = new THREE.SphereGeometry(0.5, 14, 9).toNonIndexed(); this._cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14).toNonIndexed(); this._q = new THREE.Quaternion(); this._c = new THREE.Color(); }
  _add(g, m, hex) {
    const p = g.attributes.position, n = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(); this._c.set(hex);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); this.P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.N.push(v.x, v.y, v.z);
      this.C.push(this._c.r, this._c.g, this._c.b);
    }
  }
  _m(x, y, z, sx, sy, sz, ry, tiltX = 0) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, ry || 0, 0, 'YXZ')), new THREE.Vector3(sx, sy, sz)); }
  box(x, y, z, sx, sy, sz, ry, hex, tiltX = 0) { this._add(this._box, this._m(x, y + sy / 2, z, sx, sy, sz, ry, tiltX), hex); }                 // (x, y, z) is the centre of the bottom face
  ball(x, y, z, sx, sy, sz, ry, hex, tiltX = 0) { this._add(this._ball, this._m(x, y + sy / 2, z, sx, sy, sz, ry, tiltX), hex); }                // a rounded ellipsoid filling the same box
  cyl(x, y, z, sx, sy, sz, ry, hex) { this._add(this._cyl, this._m(x, y + sy / 2, z, sx, sy, sz, ry), hex); }                                       // an upright round post or drum
  archHead(x, y, z, r, th, ry, hex) {                                                                                                                // a half-round arch top: a drum lying on its side, facing along the local z axis
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
    this._add(this._cyl, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(r * 2, th, r * 2)), hex);
  }
  mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }));
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; return m;
  }
}

export function buildCircuitScenery(track) {
  const group = new THREE.Group(); group.name = 'circuit-period-scenery';
  const S = new Solids(), q = {}, F = {}, hw = track.def.width / 2, L = track.length;
  const gy = (x, z) => { track.query(x, 1e4, z, q, 2); return q.y; };
  const at = (s, off) => { const f = track.frameAt(((s % L) + L) % L, F); const m = Math.hypot(f.fx, f.fz) || 1, fx = f.fx / m, fz = f.fz / m; return { x: f.x - fz * off, z: f.z + fx * off, fx, fz, y: f.y }; };   // off > 0 is to the right of travel
  const STONE = 0xcfc6ae, STONE2 = 0xb9b09a, CONC = 0xb4b6b3, BRICK = 0x9a5a44, WHITE = 0xeceae2, GREEN = 0x3f5b45, RED = 0xb3322b, DARK = 0x34373a, WOOD = 0x6b4f35;

  // ---- the Terrace Straight: the park's old terraces, balustrade, steps and sphinxes along the west side, behind the pits
  const west = (() => { const a = at(60, 30), b = at(60, -30); return a.x < b.x ? 30 : -30; })() > 0 ? 1 : -1;   // which side of the road is the terrace side
  const T0 = 20, T1 = 440;
  for (let s = T0; s < T1; s += 5) {
    const a = at(s, west * (hw + 15)), b = at(s + 5, west * (hw + 15)), yy = gy(a.x, a.z), ang = Math.atan2(-(b.z - a.z), b.x - a.x);
    S.box((a.x + b.x) / 2, yy - 0.4, (a.z + b.z) / 2, 5.2, 1.5, 0.7, ang, STONE);                 // balustrade wall
    S.box((a.x + b.x) / 2, yy + 1.0, (a.z + b.z) / 2, 5.2, 0.18, 0.9, ang, STONE2);                  // coping
    if (((s - T0) / 5) % 2 === 0) { S.box(a.x, yy - 0.4, a.z, 0.9, 2.2, 0.9, ang, STONE); S.box(a.x, yy + 1.8, a.z, 0.6, 0.5, 0.6, ang, STONE2); }   // piers with urns
    const c = at(s, west * (hw + 15 + 7)), yc = gy(c.x, c.z);                                         // the broad upper terrace behind
    S.box(c.x, yc - 1.2, c.z, 6, 1.0, 6, ang, 0x8d8a6a);
    if ((s - T0) % 100 === 0) {                                                                       // a flight of steps with a sphinx either side
      for (let k = 0; k < 6; k++) { const d = at(s, west * (hw + 8 + k * 1.2)); S.box(d.x, gy(d.x, d.z) - 0.5 + k * 0.28, d.z, 1.4, 0.3, 9, ang, STONE2); }
      for (const o of [-5.5, 5.5]) { const d = at(s + o, west * (hw + 15)); const y0 = gy(d.x, d.z) - 0.4; S.box(d.x, y0 + 1.1, d.z, 1.6, 1.4, 2.6, ang, STONE); S.box(d.x, y0 + 2.5, d.z, 0.9, 1.0, 1.1, ang, STONE); }
    }
  }

  // ---- start/finish: roofed grandstand on the terrace side, pit garages and timekeepers' box on the paddock side
  { const s0 = -70, len = 90, off = west * (hw + 8);
    const a = at(s0 + len / 2, off), ang = Math.atan2(-a.fz, a.fx), y0 = gy(a.x, a.z);
    for (let k = 0; k < 7; k++) { const p = at(s0 + len / 2, off + west * (k * 1.4)); S.box(p.x, gy(p.x, p.z) + 0.1 + k * 0.55, p.z, len, 0.5, 1.4, ang, k % 2 ? 0x6e7d8c : 0x86939f); }
    for (let k = 0; k < 8; k++) { const p = at(s0 + 6 + k * (len - 12) / 7, off + west * 9.5); S.box(p.x, y0, p.z, 0.4, 6.2, 0.4, ang, DARK); }
    const r = at(s0 + len / 2, off + west * 5); S.box(r.x, y0 + 5.2, r.z, len + 2, 0.35, 11, ang, WHITE, west * -0.12); }
  { const pad = -west;                                                                                    // the paddock side
    for (let g = 0; g < 12; g++) { const s = -40 + g * 9, p = at(s, pad * (hw + 20)), ang = Math.atan2(-p.fz, p.fx), y0 = gy(p.x, p.z);
      S.box(p.x, y0, p.z, 8, 3.6, 6.5, ang, g % 3 === 0 ? 0xe1dfd5 : 0xc9c6bb); S.box(p.x, y0 + 3.6, p.z, 8.4, 0.3, 7, ang, DARK);
      const d = at(s, pad * (hw + 16.6)); S.box(d.x, y0, d.z, 6.2, 2.6, 0.2, ang, g % 2 ? RED : GREEN); }
    const w = at(-6, pad * (hw + 5.5)), ang = Math.atan2(-w.fz, w.fx), y0 = gy(w.x, w.z);                  // the pit wall and timekeepers' box
    for (let s = -50; s < 50; s += 5) { const p = at(s, pad * (hw + 5)); S.box(p.x, gy(p.x, p.z), p.z, 5.1, 1.0, 0.4, ang, CONC); }
    const t = at(0, pad * (hw + 9)); S.box(t.x, y0 + 0.0, t.z, 6, 3.0, 4, ang, WHITE); S.box(t.x, y0 + 3.0, t.z, 6.6, 0.25, 4.6, ang, DARK); S.box(t.x, y0 + 3.25, t.z, 5.4, 1.4, 3.6, ang, 0x7fa0b8); }

  // ---- spectator fencing: posts and rails near the road, on the outside of every corner and along the straights
  for (const sd of [1, -1]) for (let s = 0; s < L; s += 6) {
    if (sd === west && s > T0 - 80 && s < T1) continue;                                                // (the terrace wall stands there)
    const a = at(s, sd * (hw + 8)), b = at(s + 6, sd * (hw + 8)), y0 = gy(a.x, a.z), yb = gy(b.x, b.z), ang = Math.atan2(-(b.z - a.z), b.x - a.x);
    S.box(a.x, y0 - 0.1, a.z, 0.12, 1.4, 0.12, 0, WOOD);
    S.box((a.x + b.x) / 2, (y0 + yb) / 2 + 0.7, (a.z + b.z) / 2, 6.1, 0.1, 0.06, ang, 0xcfcfc8);
  }

  // ---- marshals' posts: a small hut and a flag every 200 m, alternating sides
  for (let s = 100, k = 0; s < L - 50; s += 200, k++) {
    const sd = k % 2 ? 1 : -1, p = at(s, sd * (hw + 11)), ang = Math.atan2(-p.fz, p.fx), y0 = gy(p.x, p.z);
    S.box(p.x, y0, p.z, 3.2, 2.3, 2.4, ang, WOOD); S.box(p.x, y0 + 2.3, p.z, 3.8, 0.2, 3.0, ang, DARK);
    S.box(p.x + 1.7 * p.fz, y0, p.z - 1.7 * p.fx, 0.12, 3.8, 0.12, 0, WHITE); S.box(p.x + 1.7 * p.fz, y0 + 3.1, p.z - 1.7 * p.fx, 0.9, 0.55, 0.05, ang, k % 3 ? 0xe8c320 : RED);
  }

  // ---- the National Sports Centre (opened 1964): an oval stadium with raked stands and a roof on the main stand, floodlights, and the sports hall beside it
  for (const B of track.def.circuitBuildings || []) {
    if (B.kind === 'stadium') {
      const rot = B.rot * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot), a0 = B.rx, b0 = B.rz, y0 = stadiumBase(B, gy);
      const N = 56;
      for (let tier = 0; tier < 7; tier++) for (let i = 0; i < N; i++) {
        const t = i / N * Math.PI * 2, tn = (i + 1) / N * Math.PI * 2, e = tier * 1.7, ax = a0 + 3 + e, bz = b0 + 3 + e;
        const mx = Math.cos(t + 0.5 * (tn - t)) * ax, mz = Math.sin(t + 0.5 * (tn - t)) * bz;
        const px = B.x + mx * cr - mz * sr, pz = B.z - (mx * sr + mz * cr);
        const tm = t + 0.5 * (tn - t), tx = -ax * Math.sin(tm), tz = bz * Math.cos(tm), wx = tx * cr - tz * sr, wz = -(tx * sr + tz * cr), ang = Math.atan2(-wz, wx) - Math.PI;
        const seg = Math.hypot(ax * Math.sin(t), bz * Math.cos(t)) * (tn - t) + 0.8;
        { const gb = Math.min(gy(px, pz) - 2, y0 - 1), top = y0 + tier * 0.55 + 0.6; S.box(px, gb, pz, seg, top - gb, 1.9, ang + Math.PI, tier % 2 ? 0x8a9aa8 : (i % 8 < 4 ? 0xc8574a : 0xb4b8bc)); }
      }
      const ox = B.x + (-b0 - 13) * -sr, oz = B.z - (-b0 - 13) * cr;                                         // the roofed main stand on one long side
      S.box(ox, y0 + 7.5, oz, a0 * 1.7, 0.4, 11, rot, WHITE);
      for (let k = -3; k <= 3; k++) { const px = ox + k * a0 * 0.26 * cr, pz = oz - k * a0 * 0.26 * -sr * 0; S.box(B.x + k * a0 * 0.26 * cr - (-b0 - 18) * -sr, y0, B.z - k * a0 * 0.26 * sr - (-b0 - 18) * cr, 0.5, 5.4, 0.5, 0, DARK); void px; void pz; }
      for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {                                          // four floodlight pylons
        const lx = cx * (a0 + 14), lz = cz * (b0 + 14), px = B.x + lx * cr - lz * sr, pz = B.z - (lx * sr + lz * cr);
        S.box(px, y0, pz, 0.7, 30, 0.7, 0, 0xa9adb0); S.box(px, y0 + 30, pz, 6, 2.6, 0.8, rot, 0xf4f0d0);
      }
    } else if (B.kind === 'lodge') {                                                                          // The Lodge (1964): the 13-storey hexagonal tower of cedar-clad rooms where the athletes stayed
      const y0 = gy(B.x, B.z) - 0.5, sd = B.side;
      for (let f = 0; f < 6; f++) {                                                                       // six flat faces round a hexagon
        const th = f * Math.PI / 3, ap = sd * 0.866 - 0.9, px = B.x + Math.cos(th) * ap, pz = B.z - Math.sin(th) * ap, ry = th + Math.PI / 2;
        S.box(px, y0, pz, sd * 1.02, B.h, 1.8, ry, 0x8a5a35);
        for (let k = 0; k < 13; k++) S.box(px + Math.cos(th) * 0.95, y0 + 1.3 + k * 3, pz - Math.sin(th) * 0.95, sd * 0.9, 1.1, 0.12, ry, 0x2b3438);
      }
      S.box(B.x, y0, B.z, sd * 1.35, B.h, sd * 1.35, 0.3, 0x7a4e2c); S.box(B.x, y0 + B.h - 0.5, B.z, sd * 1.7, 0.5, sd * 1.7, 0.3, 0x8a5a35);
      S.box(B.x, y0 + B.h, B.z, sd * 1.2, 3, sd * 1.0, 0.4, 0x6f7479);
    } else if (B.kind === 'terrace') {                                                                        // the Crystal Palace's own terraces, all that is left of its base: a long raised platform with an arcaded front wall, a balustrade with piers and urns, a flight of steps and a statue
      const rot = B.rot * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot), W = B.w, Dp = B.d, H = B.h || 7;
      const P = (u, v) => [B.x + u * cr + v * sr, B.z - u * sr + v * cr];                                      // (u along the terrace, v across it: +v is the face that looks at the track)
      let lo = 1e9, hi = -1e9; for (const u of [-W / 2, 0, W / 2]) for (const v of [-Dp / 2, 0, Dp / 2]) { const [x, z] = P(u, v), g = gy(x, z); lo = Math.min(lo, g); hi = Math.max(hi, g); }
      const base = lo - 1.5, top = Math.max(hi + 0.3, lo + H), tall = top - base, SAND = 0xc9c0a4, SAND2 = 0xdad2b8, DEEP = 0x4a4636, IVY = 0x4f6b3c;
      S.box(B.x, base, B.z, W, tall, Dp, rot, SAND);                                                           // the platform
      S.box(B.x, top, B.z, W - 1, 0.25, Dp - 1, rot, 0x7f9a58);                                                // its grass top
      const bay = 5.2, nb = Math.floor(W / bay), fv = Dp / 2;
      for (let k = 0; k < nb; k++) {                                                                           // blind arches in the front wall, between plain piers
        const u = -W / 2 + bay * (k + 0.5), [ax, az] = P(u, fv + 0.05), ah = Math.min(tall - 2.4, 4.6), ay = Math.max(base, lo) + 0.1;
        S.box(ax, ay, az, bay - 1.5, ah - 1.5, 0.3, rot, DEEP);
        S.archHead(ax, ay + ah - 1.5, az, (bay - 1.5) / 2, 0.3, rot, DEEP);
        if (k % 3 === 1) S.box(ax + (k % 2 ? 0.8 : -0.8) * cr, ay + 0.2, az - (k % 2 ? 0.8 : -0.8) * sr, 1.8, 2.2, 0.5, rot, IVY);           // ivy that has crept in
      }
      for (let k = 0; k <= nb; k++) { const [px, pz] = P(-W / 2 + bay * k, fv - 0.2); S.box(px, base, pz, 1.1, tall + 0.2, 0.9, rot, SAND2); }       // the piers
      { const [cx, cz] = P(0, fv - 0.1); S.box(cx, top - 0.5, cz, W + 0.4, 0.5, 1.2, rot, SAND2); }                                              // the cornice
      for (let k = 0; k < nb * 2; k++) { const [bx, bz] = P(-W / 2 + bay / 2 * (k + 0.5), fv - 0.5); S.box(bx, top, bz, bay / 2 - 0.2, 0.9, 0.35, rot, SAND2); }                        // balustrade
      for (let k = 0; k <= nb; k++) { const [px, pz] = P(-W / 2 + bay * k, fv - 0.5); S.box(px, top, pz, 0.7, 1.6, 0.7, rot, SAND2); S.ball(px, top + 1.6, pz, 0.75, 0.9, 0.75, rot, SAND); }   // piers with urns
      for (let k = 0; k < 7; k++) { const [sx2, sz2] = P(0, fv + 0.4 + (6 - k) * 0.9); S.box(sx2, base, sz2, 9, Math.max(0.3, tall * (k + 1) / 7 - 0.6), 0.9, rot, SAND2); }       // the broad steps up to the middle
      { const [qx, qz] = P(-W / 4, fv + 3.4); S.box(qx, Math.max(base, gy(qx, qz)) - 0.2, qz, 1.8, 1.6, 1.8, rot, SAND2); S.cyl(qx, Math.max(base, gy(qx, qz)) + 1.4, qz, 0.8, 2.6, 0.8, rot, 0xb8b4a6); S.ball(qx, Math.max(base, gy(qx, qz)) + 4.0, qz, 0.75, 0.9, 0.75, rot, 0xb8b4a6); }   // a statue on its plinth
    } else if (B.kind === 'nrc') {                                                                            // the National Recreation Centre (1954-64, Grade II* listed): glazed halls under an exposed concrete frame and a big overhanging roof lined in teak
      const rot = B.rot * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot), y0 = gy(B.x, B.z) - 0.5;
      const P = (u, v) => [B.x + u * cr + v * sr, B.z - u * sr + v * cr];
      S.box(B.x, y0, B.z, B.w, 4.5, B.d, rot, BRICK);
      S.box(B.x, y0 + 4.5, B.z, B.w * 0.97, B.h - 4.5, B.d * 0.9, rot, 0x8fb0bd);
      for (let i = 0; i <= 13; i++) for (const sg of [-1, 1]) { const [px, pz] = P(-B.w / 2 + 1 + i * (B.w - 2) / 13, sg * B.d * 0.45); S.box(px, y0 + 4.5, pz, 0.7, B.h - 4.5, 0.8, rot, 0xb8b6ae); }
      for (const hh of [0.45, 0.8]) S.box(B.x, y0 + 4.5 + (B.h - 4.5) * hh, B.z, B.w * 0.975, 0.35, B.d * 0.92, rot, 0xb8b6ae);
      S.box(B.x, y0 + B.h - 0.7, B.z, B.w + 5, 0.5, B.d + 5, rot, 0x9a6a3a);                                    // teak soffit
      S.box(B.x, y0 + B.h - 0.2, B.z, B.w + 5, 0.9, B.d + 5, rot, 0xb9b7ae);                                    // concrete roof
      const [tx, tz] = P(0, B.d / 2 + 6); S.box(tx, y0, tz, B.w * 0.9, 2.2, 10, rot, 0xaaa89f);                  // the long raised entrance terrace
    } else {
      const rot = B.rot * Math.PI / 180, y0 = gy(B.x, B.z);
      S.box(B.x, y0 - 0.5, B.z, B.w, B.h + 0.5, B.d, rot, BRICK); S.box(B.x, y0 + B.h, B.z, B.w + 1, 0.4, B.d + 1, rot, 0x7c8588, 0);
      S.box(B.x, y0 + B.h + 0.5, B.z, B.w * 0.9, 1.8, B.d * 0.3, rot, 0xa7b4b8);                              // a long clerestory strip along the roof
    }
  }

  // ---- period advertising (in colour): boards along the barriers and three banners carried over the track on posts
  const ad = (kind) => {                                                         // a picture drawn on the fly: lettering of our own, in period colours
    if (typeof document === 'undefined') return null;
    const big = kind === 'banner-motor' || kind === 'banner-castrol' || kind === 'banner-gunpowder', c = document.createElement('canvas'); c.width = big ? 2048 : 1024; c.height = big ? 230 : 300;
    const g = c.getContext('2d'), w = c.width, h = c.height; g.textAlign = 'center'; g.textBaseline = 'middle';
    const text = (t, x, y, px, col, font = 'Impact, "Arial Black", sans-serif', ls = 0, style = '') => { g.font = `${style} ${px}px ${font}`; g.fillStyle = col; if ('letterSpacing' in g) g.letterSpacing = `${ls}px`; g.fillText(t, x, y); };
    if (kind === 'banner-motor') {
      g.fillStyle = '#f1eee2'; g.fillRect(0, 0, w, h);
      for (const x0 of [0, w / 2]) {
        text('The Motor', x0 + w * 0.17, h * 0.52, h * 0.62, '#b5342a', 'Georgia, "Times New Roman", serif', 0, 'italic 900');
        g.fillStyle = '#111'; g.beginPath(); g.arc(x0 + w * 0.43, h / 2, h * 0.42, 0, Math.PI * 2); g.fill();
        ['FOR THE', 'BEST REPORTS', 'AND PICTURES'].forEach((t, i) => text(t, x0 + w * 0.43, h * (0.27 + i * 0.23), h * 0.15, '#fff'));
      }
    } else if (kind === 'banner-castrol') {
      g.fillStyle = '#0b6b34'; g.fillRect(0, 0, w, h); g.fillStyle = '#d6202a'; g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = '#fff'; g.fillRect(0, h * 0.82, w, h * 0.04);
      for (const x0 of [0, w / 2]) { text('CASTROL', x0 + w * 0.17, h * 0.42, h * 0.52, '#fff', undefined, 6); text('MOTOR OIL', x0 + w * 0.4, h * 0.42, h * 0.27, '#f4d23c'); }
    } else if (kind === 'banner-gunpowder') {
      g.fillStyle = '#f2b233'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1a17'; g.fillRect(0, 0, w, h * 0.1); g.fillRect(0, h * 0.9, w, h * 0.1);
      for (const x0 of [0, w / 2]) { text('GUNPOWDER STUDIOS', x0 + w * 0.25, h * 0.42, h * 0.36, '#1d1a17', undefined, 3); text('GAMES', x0 + w * 0.25, h * 0.76, h * 0.2, '#1d1a17', undefined, 14); }
    } else if (kind === 'avon') {
      g.fillStyle = '#f4c20d'; g.fillRect(0, 0, w, h); g.fillStyle = '#16140f'; g.fillRect(0, 0, w, h * 0.08); g.fillRect(0, h * 0.92, w, h * 0.08);
      text('AVON', w * 0.3, h * 0.5, h * 0.62, '#b5121b', undefined, 4); text('TYRES', w * 0.72, h * 0.5, h * 0.5, '#16140f', undefined, 4);
    } else if (kind === 'castrol') {
      g.fillStyle = '#0b6b34'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, h * 0.84, w, h * 0.04); g.fillStyle = '#d6202a'; g.fillRect(0, h * 0.88, w, h * 0.12);
      text('CASTROL', w / 2, h * 0.45, h * 0.58, '#fff', undefined, 6);
    } else if (kind === 'motor') {
      g.fillStyle = '#f1eee2'; g.fillRect(0, 0, w, h); text('The Motor', w * 0.36, h * 0.52, h * 0.66, '#b5342a', 'Georgia, "Times New Roman", serif', 0, 'italic 900');
      g.fillStyle = '#111'; g.beginPath(); g.arc(w * 0.8, h / 2, h * 0.4, 0, Math.PI * 2); g.fill(); ['BEST', 'REPORTS', '& PICTURES'].forEach((t, i) => text(t, w * 0.8, h * (0.3 + i * 0.2), h * 0.13, '#fff'));
    } else {
      g.fillStyle = '#e8701a'; g.fillRect(0, 0, w, h); g.fillStyle = '#16140f'; g.fillRect(0, 0, w, h * 0.08); g.fillRect(0, h * 0.92, w, h * 0.08);
      text('GUNPOWDER', w / 2, h * 0.34, h * 0.36, '#16140f', undefined, 5); text('GAMES', w / 2, h * 0.7, h * 0.32, '#fff6dc', undefined, 10);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const flat = new THREE.Group(); flat.name = 'circuit-adverts';
  const board = (tex, wd, ht, x, y, z, nx, nz, both) => {                         // a picture board standing at (x, y bottom, z) facing along (nx, nz)
    const m = new THREE.MeshBasicMaterial(tex ? { map: tex } : { color: 0xdddddd }), geo = new THREE.PlaneGeometry(wd, ht);
    const a = new THREE.Mesh(geo, m); a.position.set(x, y + ht / 2, z); a.rotation.y = Math.atan2(nx, nz); a.frustumCulled = false; flat.add(a);
    if (both) { const b = new THREE.Mesh(geo, m); b.position.set(x - nx * 0.05, y + ht / 2, z - nz * 0.05); b.rotation.y = Math.atan2(-nx, -nz); b.frustumCulled = false; flat.add(b); }
  };
  { const kinds = ['avon', 'castrol', 'motor', 'gunpowder'], tex = kinds.map(ad), skip = (s) => s > L - 90 || s < 40;
    for (let s = 60, k = 0; s < L - 60; s += 70, k++) {
      if (skip(s)) continue;
      const sd = k % 2 ? 1 : -1, a = at(s, sd * (hw + 0.5)), f = at(s, 0), ix = -sd * (-f.fz), iz = -sd * f.fx;          // (facing the road)
      board(tex[k % 4], 6, 1.9, a.x, a.y + 0.35, a.z, ix, iz, false);
    }
    const bt = ['banner-motor', 'banner-castrol', 'banner-gunpowder'].map(ad);
    [0.14, 0.47, 0.76].forEach((fr, i) => {                                                                          // three banners over the track
      const s = L * fr, c = at(s, 0), W = hw * 2 + 10, y0 = c.y + 5.6, H = 2.6;
      for (const sd of [-1, 1]) { const p = at(s, sd * (hw + 4.2)), gp = gy(p.x, p.z); S.box(p.x, gp - 0.5, p.z, 0.5, y0 - gp + H + 0.5, 0.5, 0, 0x77746c); }
      S.box(c.x, y0 - 0.5, c.z, 0.35, 0.5, W, Math.atan2(-c.fz, c.fx) + Math.PI / 2 - Math.PI / 2, 0x55524c);
      board(bt[i], W, H, c.x, y0, c.z, c.fx, c.fz, true);
    });
  }
  group.add(flat);
  group.add(S.mesh());
  // ---- the Victorian dinosaurs: stylised, chunky sculptures in stone-green, as Hawkins built them in 1854 (with his famous mistakes: Iguanodon's thumb-horn on its nose, a four-legged Megalosaurus)
  { const D = new Solids(), GREEN = 0x7d8b68, GREY = 0x8b8f84, SAND = 0x9b8f72, ROCK = 0x77746c;
    const SK = { iguanodon: (P) => { P(0, 1.7, 0, 4.2, 2.0, 1.8, GREEN); P(2.7, 2.9, 0, 1.6, 1.0, 1.0, GREEN, 0.0, 0.25); P(3.5, 2.9, 0, 0.9, 0.6, 0.8, GREEN); P(3.9, 3.35, 0, 0.3, 0.45, 0.3, GREY); P(-0.6, 0, 0.6, 0.8, 1.7, 0.7, GREEN); P(-0.6, 0, -0.6, 0.8, 1.7, 0.7, GREEN); P(-3.0, 1.4, 0, 3.0, 0.9, 0.9, GREEN); P(-5.2, 1.0, 0, 2.4, 0.6, 0.6, GREEN); P(1.3, 0.9, 0.7, 0.5, 1.2, 0.5, GREEN); P(1.3, 0.9, -0.7, 0.5, 1.2, 0.5, GREEN); },
      megalosaurus: (P) => { P(0, 1.3, 0, 4.8, 1.9, 2.0, SAND); P(3.0, 2.2, 0, 1.8, 1.1, 1.1, SAND, 0, 0.2); P(4.1, 2.2, 0, 1.2, 0.8, 1.0, 0x8c8062); for (const [x, z] of [[1.6, 0.9], [1.6, -0.9], [-1.6, 0.9], [-1.6, -0.9]]) P(x, 0, z, 0.8, 1.4, 0.7, SAND); P(-3.6, 1.1, 0, 3.4, 0.9, 0.8, SAND); P(-6, 0.9, 0, 1.8, 0.5, 0.5, SAND); },
      hylaeosaurus: (P) => { P(0, 1.0, 0, 4.4, 1.5, 1.7, GREY); P(2.6, 1.6, 0, 1.3, 0.8, 0.8, GREY); for (const [x, z] of [[1.4, 0.8], [1.4, -0.8], [-1.4, 0.8], [-1.4, -0.8]]) P(x, 0, z, 0.6, 1.0, 0.6, GREY); P(-3.4, 0.8, 0, 3.0, 0.7, 0.7, GREY); for (let k = -4; k <= 2; k++) { P(k * 0.8 - 0.5, 2.4, 0.0, 0.18, 0.9, 0.18, 0xb6b29c); } },
      ichthyosaur: (P) => { P(0, 0.5, 0, 4.8, 1.1, 1.3, 0x59707a); P(2.9, 0.6, 0, 2.2, 0.5, 0.45, 0x59707a); P(-3.1, 0.9, 0, 1.8, 0.7, 0.4, 0x59707a); P(-4.3, 1.1, 0, 0.5, 1.8, 0.3, 0x59707a); P(0.6, 0.8, 1.0, 1.4, 0.2, 0.9, 0x59707a); P(0.6, 0.8, -1.0, 1.4, 0.2, 0.9, 0x59707a); P(0.6, 1.5, 0, 0.9, 0.7, 0.2, 0x59707a); },
      plesiosaur: (P) => { P(0, 0.7, 0, 3.4, 1.2, 1.6, 0x6e7e62); P(-2.3, 0.6, 0, 1.8, 0.5, 0.5, 0x6e7e62); for (let k = 0; k < 5; k++) P(1.8 + k * 0.35, 1.2 + k * 0.7 + (k > 3 ? 0.3 : 0), 0, 0.7, 1.0, 0.5, 0x6e7e62); P(3.5, 5.0, 0, 1.0, 0.5, 0.5, 0x6e7e62); P(0.5, 0.5, 1.2, 1.6, 0.2, 0.8, 0x6e7e62); P(0.5, 0.5, -1.2, 1.6, 0.2, 0.8, 0x6e7e62); },
      pterodactyl: (P) => { P(0, 0, 0, 2.6, 0.8, 2.2, ROCK); P(0, 0.8, 0, 0.8, 1.3, 0.6, 0x7b6a58); P(0.3, 2.0, 0, 0.5, 0.45, 0.4, 0x7b6a58); P(1.2, 2.1, 0, 1.4, 0.18, 0.2, 0x7b6a58); P(0, 1.7, 1.2, 0.7, 0.1, 1.9, 0x6a5b4b, 0, 0.5); P(0, 1.7, -1.2, 0.7, 0.1, 1.9, 0x6a5b4b, 0, -0.5); },
      megaloceros: (P) => { P(0, 1.5, 0, 2.6, 1.2, 0.9, 0x8d6a48); P(1.6, 2.3, 0, 0.9, 0.8, 0.5, 0x8d6a48, 0, 0.4); P(2.3, 3.0, 0, 0.6, 0.5, 0.4, 0x8d6a48); for (const [x, z] of [[0.9, 0.3], [0.9, -0.3], [-0.9, 0.3], [-0.9, -0.3]]) P(x, 0, z, 0.25, 1.6, 0.25, 0x6f5238); P(2.2, 3.5, 0, 0.2, 0.2, 2.6, 0xc8bda2); P(2.0, 3.9, 1.3, 0.2, 0.5, 0.2, 0xc8bda2); P(2.0, 3.9, -1.3, 0.2, 0.5, 0.2, 0xc8bda2); } };
    for (const d of track.def.dinosaurs || []) {
      const y0 = gy(d.x, d.z) - 0.1, c = Math.cos(d.yaw), sn = Math.sin(d.yaw);
      D.cyl(d.x, y0 - 0.3, d.z, 6.4 * d.s, 0.5 * d.s + 0.3, 4.0 * d.s, d.yaw, 0x8a8678);            // a round rough stone base
      SK[d.t]((lx, ly, lz, sx, sy, sz, hex, _u, tilt = 0) => { const thin = Math.min(sx, sy, sz) < 0.36, f = thin ? D.box : D.ball, k = thin ? 1 : 1.18;      // (chunky parts are rounded off; thin spines, horns, antlers and wings stay flat)
        f.call(D, d.x + (lx * c + lz * sn) * d.s, y0 + 0.4 * d.s + ly * d.s - (thin ? 0 : sy * (k - 1) / 2 * d.s), d.z + (-lx * sn + lz * c) * d.s, sx * d.s * (thin ? 1 : k), sy * d.s * (thin ? 1 : k), sz * d.s * (thin ? 1 : k), d.yaw, hex, tilt); });
    }
    group.add(D.mesh()); }

  for (const K of track.def.lakes || []) {                                                                  // the park's lakes: still water lying in the LiDAR's flat hollows
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0x3d6f82, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.88, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = K.rot * Math.PI / 180; m.scale.set(K.rx, K.rz, 1); m.position.set(K.x, K.y, K.z); m.receiveShadow = true; m.frustumCulled = false; m.name = K.name; group.add(m);
  }
  return group;
}
