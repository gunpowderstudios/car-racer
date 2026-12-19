// The rocket (R): three per game, it flies straight ahead from the car and blows up any vehicle it reaches, as though that car's driver had pressed X.
// Pure game logic (no three.js), so it can be tested; main.js draws it and does the blowing up.
export const MISSILE = { ammo: 3, speed: 80, life: 2.8, hitR: 2.6, hitH: 3.2, muzzle: 2.6 };    // (range about 220 m; hit radius is generous so a car close to the line is hit)

export class Missiles {
  constructor() { this.ammo = MISSILE.ammo; this.shots = []; }
  reset() { this.ammo = MISSILE.ammo; this.shots.length = 0; }
  /** A rocket back for a takedown, never more than three in hand. Returns true when one was added. */
  give() { if (this.ammo >= MISSILE.ammo) return false; this.ammo++; return true; }
  /** Fire from `pos` along the unit vector `dir` (the car's nose). Returns false when none are left. */
  fire(pos, dir) {
    if (this.ammo <= 0) return false;
    this.ammo--;
    this.shots.push({ x: pos.x + dir.x * MISSILE.muzzle, y: pos.y + 0.7 + dir.y * MISSILE.muzzle, z: pos.z + dir.z * MISSILE.muzzle, dx: dir.x, dy: dir.y, dz: dir.z, t: 0 });
    return true;
  }
  /** Move every rocket on by dt seconds. `targets` = [{ key, x, y, z }] (the cars that can be hit). Returns [{ hit: target | null, x, y, z, shot }], one per rocket that blew up. */
  update(dt, targets) {
    const out = [];
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], steps = 4, h = dt / steps; let done = null;
      for (let k = 0; k < steps && !done; k++) {
        s.x += s.dx * MISSILE.speed * h; s.y += s.dy * MISSILE.speed * h; s.z += s.dz * MISSILE.speed * h; s.t += h;
        for (const c of targets) if (Math.hypot(c.x - s.x, c.z - s.z) < MISSILE.hitR && Math.abs(c.y - s.y) < MISSILE.hitH) { done = { hit: c, x: s.x, y: s.y, z: s.z }; break; }
      }
      if (!done && s.t >= MISSILE.life) done = { hit: null, x: s.x, y: s.y, z: s.z };
      if (done) { done.shot = s; out.push(done); this.shots.splice(i, 1); }
    }
    return out;
  }
}
