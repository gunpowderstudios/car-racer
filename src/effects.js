// Skid marks painted on the road, tyre smoke and scrape sparks.
import * as THREE from 'three';
import { puffTexture } from './textures.js';


/** Skid and scorch marks keep a log of when each was laid (`clock` gives the game time), so a replay can show them appearing again as the race went. */
function markReplay(o) {
  return {
    begin() {                                                          // the replay opens: keep what is on the road, and load the log (all of it hidden until its time)
      o._keep = { i: o.i, count: o.count, arr: o.mesh.instanceMatrix.array.slice() };
      const log = o.log.length > o.cap ? o.log.slice(o.log.length - o.cap) : o.log, m = new THREE.Matrix4();
      log.forEach((e, k) => { o.mesh.setMatrixAt(k, m.fromArray(e.m)); });
      o._rp = log; o.mesh.count = 0; o.mesh.instanceMatrix.needsUpdate = true;
    },
    show(t) {                                                          // only the marks laid by game time t
      const log = o._rp; if (!log) return;
      let lo = 0, hi = log.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (log[mid].t <= t) lo = mid + 1; else hi = mid; }
      if (o.mesh.count !== lo) o.mesh.count = lo;
    },
    end() {                                                            // back to the real road
      if (!o._keep) return;
      o.mesh.instanceMatrix.array.set(o._keep.arr); o.i = o._keep.i; o.count = o._keep.count; o.mesh.count = o.count; o.mesh.instanceMatrix.needsUpdate = true; o._keep = null; o._rp = null;
    },
  };
}
const trimLog = (o) => { if (o.log.length > o.cap + 400) o.log.splice(0, o.log.length - o.cap); };

export class SkidMarks {
  constructor(scene, capacity = 4500) {
    this.cap = capacity; this.i = 0; this.count = 0;
    const geo = new THREE.PlaneGeometry(0.3, 0.9).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x0b0a0d, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    scene.add(this.mesh);
    this.last = [null, null, null, null]; this.log = []; this.clock = null; this.replay = markReplay(this);
    this._m = new THREE.Matrix4(); this._r = new THREE.Vector3(); this._n = new THREE.Vector3(); this._f = new THREE.Vector3();
  }
  clear() { this.i = 0; this.count = 0; this.mesh.count = 0; this.last.fill(null); this.log.length = 0; }
  /** Lay a mark for wheel w if it moved far enough since the last one. */
  add(w, pos, normal, vel) {
    const l = this.last[w];
    if (l && (pos.x - l.x) ** 2 + (pos.z - l.z) ** 2 < 0.16) return;
    this.last[w] = { x: pos.x, z: pos.z };
    this._n.set(normal.x, normal.y, normal.z);
    this._f.set(vel.x, vel.y, vel.z); this._f.addScaledVector(this._n, -this._f.dot(this._n));
    if (this._f.lengthSq() < 1e-4) return;
    this._f.normalize();
    this._r.crossVectors(this._f, this._n).normalize();
    this._m.makeBasis(this._r, this._n, this._f).setPosition(pos.x + this._n.x * 0.03, pos.y + this._n.y * 0.03, pos.z + this._n.z * 0.03);
    this.mesh.setMatrixAt(this.i, this._m);
    if (this.clock) { this.log.push({ t: this.clock(), m: this._m.toArray() }); trimLog(this); }
    this.i = (this.i + 1) % this.cap; this.count = Math.min(this.count + 1, this.cap);
    this.mesh.count = this.count; this.mesh.instanceMatrix.needsUpdate = true;
  }
  lift(w) { this.last[w] = null; }
}

export class Particles {
  constructor(scene) {
    const map = puffTexture();
    this.smoke = []; this.sparks = [];
    for (let i = 0; i < 180; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xd9d4cf, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false; s.userData = { life: 0, max: 1, v: new THREE.Vector3(), size: 1 }; scene.add(s); this.smoke.push(s);
    }
    for (let i = 0; i < 50; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xffa64a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      s.visible = false; s.userData = { life: 0, max: 1, v: new THREE.Vector3(), size: 1 }; scene.add(s); this.sparks.push(s);
    }
    this.flames = [];
    for (let i = 0; i < 96; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xff8a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      s.visible = false; s.userData = { life: 0, max: 1, v: new THREE.Vector3(), size: 1 }; scene.add(s); this.flames.push(s);
    }
    // fireballs: bigger and longer-lived than exhaust flames, with a white-hot flash sprite first
    this.hot = [];
    for (let i = 0; i < 80; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xffb040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      s.visible = false; s.userData = { life: 0, max: 1, v: new THREE.Vector3(), size: 1, flash: false }; scene.add(s); this.hot.push(s);
    }
    // water: droplets thrown up by wheels going through a puddle
    this.drops = [];
    for (let i = 0; i < 240; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xdff0ff, transparent: true, depthWrite: false, opacity: 0 }));
      sp.visible = false; sp.userData = { life: 0, max: 1, v: new THREE.Vector3(), size: 1 }; scene.add(sp); this.drops.push(sp);
    }
    this.di = 0;
    this.si = 0; this.pi = 0; this.fi = 0; this.hi = 0;
    this.density = 1; this.smokeCap = this.smoke.length;
  }
  /** Graphics tier: `density` is the share of ambient smoke puffs that are drawn, `smokeCap` how many smoke sprites can be on screen at once. */
  setQuality(density, smokeCap) { this.density = density; this.smokeCap = Math.max(10, Math.min(this.smoke.length, smokeCap)); for (let i = this.smokeCap; i < this.smoke.length; i++) { this.smoke[i].visible = false; this.smoke[i].userData.life = 0; } }
  /** Ambient smoke (damage, tyres): thinned out on weaker devices and when the frame rate sags. */
  puff(x, y, z, vx, vz, size = 1.6, life = 0.9 + Math.random() * 0.6, tint = 0xd9d4cf) {
    if (this.density < 1 && Math.random() > this.density) return;
    this._puff(x, y, z, vx, vz, size, life, tint);
  }
  _puff(x, y, z, vx, vz, size, life, tint) {
    const s = this.smoke[this.si++ % this.smokeCap], d = s.userData;
    s.position.set(x, y + 0.2, z); d.v.set(vx * 0.15 + (Math.random() - 0.5), 0.9 + Math.random() * 0.6, vz * 0.15 + (Math.random() - 0.5));
    d.life = d.max = life; d.size = size; s.material.color.setHex(tint); s.visible = true;
  }
  _sparkOne(x, y, z, vx, vy, vz, lifeScale = 1, sizeScale = 1) {
    const s = this.sparks[this.pi++ % this.sparks.length], d = s.userData;
    s.position.set(x, y, z); d.v.set(vx + (Math.random() - 0.5) * 5, vy + Math.random() * 4, vz + (Math.random() - 0.5) * 5);
    d.life = (0.25 + Math.random() * 0.3) * lifeScale; d.max = d.life; d.size = 0.35 * sizeScale;
    s.material.opacity = 1; s.visible = true;
  }
  /** Collision spark: brighter/longer than the original, with extra fragments on harder hits. */
  spark(x, y, z, vx, vy, vz) {
    const speed = Math.hypot(vx, vy, vz);
    this._sparkOne(x, y, z, vx, vy, vz, 1.2, 1.08);
    if (speed > 3) this._sparkOne(x, y, z, vx * 0.8, vy * 0.9 + 0.6, vz * 0.8, 1.3, 0.95);
    if (speed > 7) this._sparkOne(x, y, z, vx * 0.6, vy * 0.75 + 1.2, vz * 0.6, 1.4, 0.9);
  }
  /** Spray from a wheel in a puddle: droplets thrown up and out in a fan behind and beside it, plus a low misty puff. `power` 0..1+ is how hard it is churning. */
  splash(x, y, z, vx, vz, power = 1, ox = 0, oz = 0) {   // (ox, oz): the way out from the car's side
    const R = Math.random, n = Math.max(1, Math.round((2 + 5 * power) * this.density));
    for (let i = 0; i < n; i++) {
      const s = this.drops[this.di++ % this.drops.length], d = s.userData;
      const out = (0.5 + R() * 1.6) * (1 + power), sx = ox, sz = oz;       // sideways, away from the car
      s.position.set(x + (R() - 0.5) * 0.3, y + 0.08, z + (R() - 0.5) * 0.3);
      d.v.set(vx * 0.55 + sx * out * 1.8 + (R() - 0.5) * 2.2, 2.2 + R() * 4.2 * (0.6 + power * 0.6), vz * 0.55 + sz * out * 1.8 + (R() - 0.5) * 2.2);
      d.life = d.max = 0.45 + R() * 0.5; d.size = 0.14 + R() * 0.2; s.material.opacity = 0.9; s.visible = true;
    }
    if (R() < 0.7 * this.density) this._puff(x, y - 0.05, z, vx * 0.6, vz * 0.6, 1.1 + power * 0.9, 0.5 + R() * 0.4, 0xdfeaf3);
  }
  /** A big splash when a wheel first hits the water. */
  splashBurst(x, y, z, vx, vz, power = 1, ox = 0, oz = 0) { for (let i = 0; i < 4; i++) this.splash(x, y, z, vx, vz, power * 1.6, ox, oz); }
  /** Boost exhaust flame: short-lived, hot at the pipe, fading to orange. */
  flame(x, y, z, vx, vy, vz) {
    const s = this.flames[this.fi++ % this.flames.length], d = s.userData;
    s.position.set(x, y, z); d.v.set(vx + (Math.random() - 0.5) * 0.8, vy + Math.random() * 0.4, vz + (Math.random() - 0.5) * 0.8);
    d.life = d.max = 0.1 + Math.random() * 0.08; d.size = 0.55 + Math.random() * 0.2; s.visible = true;
  }
  /** A barrel going off: flash, fireball, lingering black smoke and a spray of sparks. `scale` 1 is a drum; a car uses about 1.7. */
  blast(x, y, z, scale = 1) {
    const R = Math.random, hot = (flash, vx, vy, vz, life, size) => {
      const s = this.hot[this.hi++ % this.hot.length], d = s.userData;
      s.position.set(x, y, z); d.v.set(vx, vy, vz); d.life = d.max = life; d.size = size; d.flash = flash; s.visible = true;
    };
    hot(true, 0, 0, 0, 0.16 + 0.05 * (scale - 1), 12 * scale);
    for (let i = 0; i < 16; i++) {
      const a = R() * Math.PI * 2, h = (1 + R() * 6) * scale;
      hot(false, Math.cos(a) * h, (1.5 + R() * 6) * scale, Math.sin(a) * h, 0.35 + R() * 0.45 + 0.15 * (scale - 1), (2.6 + R() * 2.2) * scale);
    }
    for (let i = 0; i < 12; i++) {
      const a = R() * Math.PI * 2, h = R() * 3 * scale;
      this._puff(x + Math.cos(a) * h * 0.4, y + R(), z + Math.sin(a) * h * 0.4, Math.cos(a) * h * 5, Math.sin(a) * h * 5, (3.2 + R() * 2.5) * scale, 1.6 + R() * 1.4, 0x3a3538);
    }
    for (let i = 0; i < 18 * scale; i++) this.spark(x, y, z, (R() - 0.5) * 8 * scale, (3 + R() * 6) * scale, (R() - 0.5) * 8 * scale);
  }
  /** Fire licking off a burning car: a few short flames and a plume of smoke, called every frame with the car's centre. */
  burn(x, y, z, vx, vz, dt, heavy = 1) {
    const R = Math.random;
    if (R() < 26 * dt * heavy * (0.5 + 0.5 * this.density)) {
      const s = this.flames[this.fi++ % this.flames.length], d = s.userData;
      s.position.set(x + (R() - 0.5) * 1.4, y + 0.3 + R() * 0.5, z + (R() - 0.5) * 1.6);
      d.v.set(vx * 0.3 + (R() - 0.5), 2 + R() * 2.5, vz * 0.3 + (R() - 0.5)); d.life = d.max = 0.28 + R() * 0.22; d.size = 1.0 + R() * 0.8; s.visible = true;
    }
    if (R() < 9 * dt * heavy) this.puff(x + (R() - 0.5), y + 0.8, z + (R() - 0.5), vx, vz, 2.4 + R() * 1.6, 1.4 + R() * 1.1, 0x2b2729);
  }
  update(dt) {
    for (const s of this.hot) {
      const d = s.userData; if (d.life <= 0) continue;
      d.life -= dt; s.position.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - 2.2 * dt);
      const t = 1 - Math.max(0, d.life) / d.max;
      if (d.flash) { s.scale.setScalar(d.size * (0.6 + t * 0.8)); s.material.color.setRGB(1, 0.95, 0.8); s.material.opacity = 1 - t; }
      else {
        s.scale.setScalar(d.size * (0.55 + t * 0.85));
        s.material.color.setRGB(1, Math.max(0.1, 0.8 - t * 0.7), Math.max(0, 0.35 - t * 0.35));
        s.material.opacity = 0.9 * Math.pow(1 - t, 1.3);
      }
      if (d.life <= 0) s.visible = false;
    }
    for (const s of this.flames) {
      const d = s.userData; if (d.life <= 0) continue;
      d.life -= dt; s.position.addScaledVector(d.v, dt);
      const t = 1 - d.life / d.max;
      s.scale.setScalar(d.size * (1 - t * 0.4)); s.material.opacity = 0.75 * (1 - t);
      s.material.color.setRGB(1, 0.62 - t * 0.4, 0.22 - t * 0.2);
      if (d.life <= 0) s.visible = false;
    }
    for (const s of this.smoke) {
      const d = s.userData; if (d.life <= 0) continue;
      d.life -= dt; s.position.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - 1.5 * dt);
      const t = 1 - d.life / d.max;
      s.scale.setScalar(d.size * (0.6 + t * 2.4)); s.material.opacity = 0.42 * (1 - t);
      if (d.life <= 0) s.visible = false;
    }
    for (const s of this.drops) {
      const d = s.userData; if (d.life <= 0) continue;
      d.life -= dt; d.v.y -= 16 * dt; d.v.x *= 1 - 0.6 * dt; d.v.z *= 1 - 0.6 * dt; s.position.addScaledVector(d.v, dt);
      const t = 1 - d.life / d.max;
      s.scale.setScalar(d.size * (1 - t * 0.35)); s.material.opacity = 0.9 * (1 - t * t);
      if (d.life <= 0 || s.position.y < 0) { s.visible = false; d.life = 0; }
    }
    for (const s of this.sparks) {
      const d = s.userData; if (d.life <= 0) continue;
      d.life -= dt; d.v.y -= 14 * dt; s.position.addScaledVector(d.v, dt);
      const t = 1 - d.life / d.max;
      s.scale.setScalar(d.size * (1 - t * 0.6)); s.material.opacity = 1 - t;
      if (d.life <= 0) s.visible = false;
    }
  }
  clear() { for (const s of [...this.smoke, ...this.sparks, ...this.flames, ...this.hot, ...this.drops]) { s.visible = false; s.userData.life = 0; } }
}

/** Dark scorch marks left on the road by explosions. */
export class Scorch {
  constructor(scene, capacity = 60, color = 0x000000) {
    this.cap = capacity; this.i = 0; this.count = 0;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ map: puffTexture(), color, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    scene.add(this.mesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._n = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0); this.log = []; this.clock = null; this.replay = markReplay(this);
  }
  clear() { this.i = 0; this.count = 0; this.mesh.count = 0; this.log.length = 0; }
  /** Lay a mark at ground point (x, y, z) lying flat on the surface with normal (nx, ny, nz). */
  add(x, y, z, nx, ny, nz, radius = 3) {
    this._q.setFromUnitVectors(this._up, this._n.set(nx, ny, nz).normalize());
    this._p.set(x + nx * 0.035, y + ny * 0.035, z + nz * 0.035);
    this._s.set(radius * 2, 1, radius * 2 * (0.85 + Math.random() * 0.3));
    this._m.compose(this._p, this._q, this._s);
    this.mesh.setMatrixAt(this.i, this._m);
    if (this.clock) { this.log.push({ t: this.clock(), m: this._m.toArray() }); trimLog(this); }
    this.i = (this.i + 1) % this.cap; this.count = Math.min(this.count + 1, this.cap);
    this.mesh.count = this.count; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Crash debris: torn-off bodywork shards, plastic and glass that fly out of a hit, bounce along the ground and
 * shrink away after a few seconds. One InstancedMesh (a single draw call), a fixed pool of `cap` pieces that is
 * recycled oldest-first, so the cost is bounded. `cap` 0 makes it do nothing (the Low quality tier).
 */
const DEBRIS_GREY = [0x2a2a2d, 0x3b3b40, 0x8d9096, 0xb9bcc2];       // black plastic, trim, bare metal, chrome
export class Debris {
  constructor(scene, cap = 0) {
    this.cap = cap; this.i = 0; this.live = 0;
    if (!cap) return;
    // A ragged shard, not a box: a flat, uneven polygon with a spike or two (the pieces then differ again in size and proportion, see burst()).
    const pts = [[0.5, 0.0], [0.28, 0.42], [-0.12, 0.5], [-0.5, 0.18], [-0.34, -0.2], [-0.5, -0.5], [0.05, -0.34], [0.38, -0.46]];
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, -0.5, 0);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), cap);
    this.mesh.frustumCulled = false; this.mesh.count = cap;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    scene.add(this.mesh);
    const n = cap;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3);      // position, velocity
    this.r = new Float32Array(n * 3); this.w = new Float32Array(n * 3);      // rotation (euler), spin
    this.sz = new Float32Array(n * 3);                                       // box size
    this.life = new Float32Array(n); this.rest = new Uint8Array(n);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = new THREE.Vector3(); this._pos = new THREE.Vector3(); this._c = new THREE.Color();
    for (let k = 0; k < n; k++) this._hide(k);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  _hide(k) { this._m.makeScale(0, 0, 0); this.mesh.setMatrixAt(k, this._m); }
  clear() { if (!this.cap) return; this.live = 0; this.life.fill(0); for (let k = 0; k < this.cap; k++) this._hide(k); this.mesh.instanceMatrix.needsUpdate = true; }
  /**
   * Throw `n` pieces from (x,y,z). (bx,bz) is a sideways bias (e.g. the car's velocity), `power` 0..1 sets how hard they
   * fly, `paint` is the car's colour (about half the pieces wear it, the rest are plastic and metal).
   */
  burst(x, y, z, bx, bz, power, paint, n) {
    if (!this.cap) return;
    const R = Math.random, c = this._c;
    for (let j = 0; j < n; j++) {
      const k = this.i++ % this.cap, a = R() * Math.PI * 2, h = (1.5 + R() * 5) * (0.5 + power);
      this.p[k * 3] = x + (R() - 0.5) * 0.4; this.p[k * 3 + 1] = y + R() * 0.3; this.p[k * 3 + 2] = z + (R() - 0.5) * 0.4;
      this.v[k * 3] = Math.cos(a) * h + bx * 0.5; this.v[k * 3 + 1] = (1.5 + R() * 5) * (0.5 + power); this.v[k * 3 + 2] = Math.sin(a) * h + bz * 0.5;
      this.r[k * 3] = R() * 6.28; this.r[k * 3 + 1] = R() * 6.28; this.r[k * 3 + 2] = R() * 6.28;
      this.w[k * 3] = (R() - 0.5) * 22; this.w[k * 3 + 1] = (R() - 0.5) * 22; this.w[k * 3 + 2] = (R() - 0.5) * 22;
      const big = R() < 0.18, tiny = !big && R() < 0.4;                        // a few large panels, lots of small chips, the rest in between
      const base = big ? 0.4 + R() * 0.3 : tiny ? 0.1 + R() * 0.1 : 0.2 + R() * 0.25, aspect = 0.35 + R() * 1.1;       // (long slivers as well as chunky bits)
      this.sz[k * 3] = base * (0.8 + R() * 0.7); this.sz[k * 3 + 1] = 0.025 + R() * 0.05 + (tiny ? 0.02 : 0); this.sz[k * 3 + 2] = base * aspect;
      this.life[k] = 4 + R() * 3; this.rest[k] = 0;
      c.setHex(R() < 0.55 ? paint : DEBRIS_GREY[(R() * DEBRIS_GREY.length) | 0]);
      this.mesh.setColorAt(k, c);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
  /** `groundY(x, z, y)` gives the ground height under a point. */
  update(dt, groundY) {
    if (!this.cap) return;
    let any = false;
    const p = this.p, v = this.v, r = this.r, w = this.w, sz = this.sz, m = this._m, q = this._q, e = this._e, s = this._s, pos = this._pos;
    for (let k = 0; k < this.cap; k++) {
      if (this.life[k] <= 0) continue;
      any = true;
      this.life[k] -= dt;
      const i3 = k * 3;
      if (!this.rest[k]) {
        v[i3 + 1] -= 17 * dt;
        p[i3] += v[i3] * dt; p[i3 + 1] += v[i3 + 1] * dt; p[i3 + 2] += v[i3 + 2] * dt;
        r[i3] += w[i3] * dt; r[i3 + 1] += w[i3 + 1] * dt; r[i3 + 2] += w[i3 + 2] * dt;
        const g = groundY(p[i3], p[i3 + 2], p[i3 + 1]) + 0.03;
        if (p[i3 + 1] < g) {
          p[i3 + 1] = g;
          if (v[i3 + 1] < -1.2) { v[i3 + 1] *= -0.3; v[i3] *= 0.65; v[i3 + 2] *= 0.65; w[i3] *= 0.5; w[i3 + 1] *= 0.5; w[i3 + 2] *= 0.5; }
          else { this.rest[k] = 1; r[i3] = 0; r[i3 + 2] = 0; }               // lies flat
        }
      }
      const fade = Math.min(1, this.life[k] / 0.8);
      if (this.life[k] <= 0) this._hide(k);
      else {
        e.set(r[i3], r[i3 + 1], r[i3 + 2]); q.setFromEuler(e);
        pos.set(p[i3], p[i3 + 1], p[i3 + 2]); s.set(sz[i3] * fade, sz[i3 + 1] * fade, sz[i3 + 2] * fade);
        m.compose(pos, q, s); this.mesh.setMatrixAt(k, m);
      }
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
