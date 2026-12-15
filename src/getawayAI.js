// The brain of the computer's car in The Getaway (robber or police). No three.js in here, so it runs (and is tested) in Node.
//
// It offers the same few fields derby.js reads from ai.js's Driver (cruise, grudgeT, stuck, reverse, ...), and drives along the streets
// by following the junction route from getaway.js, so it never tries to cut through a building.

import { clamp } from './math.js';
import { route, streetAt, nearestNode, safehouseRoute, predictJunctions, routeOpen, edgeKey } from './getaway.js';

/** How far (m, up to `max`) a car can go from (x,z) in direction (dx,dz) before it would touch a building or wall, keeping `m` clear at the sides. */
export function clearAhead(L, x, z, dx, dz, max, m = 1.4) {
  const px = -dz, pz = dx;
  for (let d = 2; d <= max; d += 2) for (const o of [0, m, -m]) {
    const qx = x + dx * d + px * o, qz = z + dz * d + pz * o;
    for (const b of L.boxes) if (qx > b.x0 && qx < b.x1 && qz > b.z0 && qz < b.z1) return d - 2;
  }
  return max;
}

const HOT_RANGE = 110;      // metres: a police car this close to a robber who has the cash drops everything and rams him (more the longer he runs: see GetawayGame.heat)
const SHOT = { range: 45, cone: 0.965, cool: 1.1, dmg: 4 };      // a police car lined up on the robber within this range (m) and cone (cosine of the angle) fires a shot every so often

export class GetawayDriver {
  /** `game` is the GetawayGame, `role` the side this driver plays ('robber' or 'police'). */
  /** `slot` numbers the police cars (0, 1, 2...) so they do different jobs: 0 tails the robber, 1 cuts him off at the junction ahead, 2 watches the safehouse, and so on round again. */
  constructor(rng, game, role, skill = 0.7, slot = 0) {
    this.rng = rng; this.game = game; this.role = role; this.skill = skill; this.slot = slot;
    this.cruise = role === 'police' ? 22 + skill * 8 : 15 + skill * 5;                    // m/s on a straight
    this.mood = 'hunt'; this.target = false; this.grudgeT = 0;
    this.stuck = 0; this.reverse = 0; this.revSteer = 0; this.steerNow = 0;
    this.lane = role === 'traffic' ? 4 : 3.4;      // metres to the left of the middle of the street (keep left, like the traffic)
    this.patrol = null; this.patrolT = 0; this.goal = null; this.path = []; this.repathT = 0;
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
    this.lastRam = game.ramCount; this.ramReset = 0;
    this.shotCool = 1 + rng() * 1.5; this.fire = null; this.hotR = HOT_RANGE;
  }

  _nbrs(n) {
    const { cols, rows } = this.game.L.T, i = n % (cols + 1), j = Math.floor(n / (cols + 1)), out = [];
    if (i > 0) out.push(n - 1); if (i < cols) out.push(n + 1); if (j > 0) out.push(n - (cols + 1)); if (j < rows) out.push(n + (cols + 1));
    return out;
  }
  /** At junction `n`, having come from `from`: straight on about half the time, otherwise a turn; a dead end turns round. */
  _choose(from, n) {
    const L = this.game.L, nd = L.nodes[n], fr = L.nodes[from], opts = this._nbrs(n).filter((m) => m !== from);
    if (!opts.length) return from;
    const dx = nd.x - fr.x, dz = nd.z - fr.z, dl = Math.hypot(dx, dz) || 1;
    const w = opts.map((m) => { const q = L.nodes[m], ex = q.x - nd.x, ez = q.z - nd.z, dot = (dx * ex + dz * ez) / (dl * (Math.hypot(ex, ez) || 1)); return dot > 0.5 ? 2 : 1; });
    let r = this.rng() * w.reduce((a, b) => a + b, 0);
    for (let k = 0; k < opts.length; k++) { r -= w[k]; if (r <= 0) return opts[k]; }
    return opts[opts.length - 1];
  }
  /** Wander the streets junction to junction (traffic, and police with nothing to chase): where to head next. `node` is the junction being driven to. */
  _wander(car) {
    const L = this.game.L;
    if (this.to == null) {                        // start: head for the junction ahead on the street the car is facing along
      const n0 = nearestNode(L, car.pos.x, car.pos.z), nd = L.nodes[n0];
      const ahead = this._nbrs(n0).filter((m) => (L.nodes[m].x - nd.x) * car.az.x + (L.nodes[m].z - nd.z) * car.az.z > 0);
      this.from = n0; this.to = ahead.length ? ahead[Math.floor(this.rng() * ahead.length)] : this._nbrs(n0)[0]; this.next = this._choose(this.from, this.to);
    }
    let T = L.nodes[this.to];
    const Nn = L.nodes[this.next], dT = Math.hypot(T.x - car.pos.x, T.z - car.pos.z);
    // on to the next junction only once this one is behind the car (till then the corner at it is in view, so the car slows for it and takes it properly)
    const rx = car.pos.x - T.x, rz = car.pos.z - T.z, lo = Math.hypot(Nn.x - T.x, Nn.z - T.z) || 1, li = Math.hypot(T.x - L.nodes[this.from].x, T.z - L.nodes[this.from].z) || 1;
    const pastOut = (rx * (Nn.x - T.x) + rz * (Nn.z - T.z)) / lo > 5, pastIn = (rx * (T.x - L.nodes[this.from].x) + rz * (T.z - L.nodes[this.from].z)) / li > 1;
    if (dT < 3 || (dT < 20 && (pastOut || pastIn))) { this.from = this.to; this.to = this.next; this.next = this._choose(this.from, this.to); T = L.nodes[this.to]; }
    const N = L.nodes[this.next];
    return { x: T.x, z: T.z, kind: 'drive', node: this.to, path: [{ x: T.x, z: T.z }, { x: N.x, z: N.z }] };
  }

  /**
   * Junction manners for a wandering car: stop at the line, wait a moment, and go only when no other car is in the junction or has
   * been let in ahead of it (one at a time). Returns the speed to keep to (Infinity = free to go).
   */
  _junction(car, G, ctx, dt) {
    const g = this.game, L = g.L, n = G.node, nd = L.nodes[n], px = car.pos.x, pz = car.pos.z, d = Math.hypot(nd.x - px, nd.z - pz);
    if (this.jxDone === n || d > 45) { if (d > 45) this.jxWait = 0; return Infinity; }
    const jx = g.jx || (g.jx = {});
    if (d < 8.5) { this.jxDone = n; this.jxWait = 0; return Infinity; }          // (already in it: just clear it)
    const LINE = 14, vs = Math.sqrt(2 * 3 * Math.max(d - LINE, 0));
    if (d > LINE + 4 || car.fwdSpeed > 1.2) { this.jxWait = 0; return vs; }
    this.jxWait = (this.jxWait || 0) + dt;                                         // at the line: wait a moment, then look
    if (this.jxWait < 0.7) return 0;
    let free = true;
    const cl = jx[n]; if (cl && cl.car !== car && g.time - cl.t < 6 && Math.hypot(cl.car.pos.x - nd.x, cl.car.pos.z - nd.z) < 16) free = false;
    if (free) for (const c of ctx.cars || []) {
      if (c === car) continue;
      if (Math.abs(c.pos.x - nd.x) < 9.5 && Math.abs(c.pos.z - nd.z) < 9.5 && Math.abs(c.pos.y - car.pos.y) < 3) { free = false; break; }
    }
    if (free || this.jxWait > 9) { jx[n] = { car, t: g.time }; this.jxDone = n; this.jxWait = 0; return Infinity; }
    return 0;
  }

  /** A fast U-turn swings the car across the street: only do it near the middle of a street (or junction) with clear road about it. */
  _roomToSpin(L, px, pz, sA) {
    if (!sA) return false;
    if (sA.kind === 'h' && Math.abs(pz - L.zs[sA.j]) > 3.2) return false;
    if (sA.kind === 'v' && Math.abs(px - L.xs[sA.i]) > 3.2) return false;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (clearAhead(L, px, pz, Math.cos(a), Math.sin(a), 9, 1.2) < 9) return false; }
    return true;
  }

  /** Is this police car parked across the street as a roadblock right now? (a car that crashes into it takes extra damage, see Derby) */
  get isRoadblock() { return !!this.dbg && (this.dbg.kind === 'block-hold' || this.dbg.kind === 'block-spin'); }

  /** Where this side wants to go right now, and whether it is a straight-line chase. */
  think(car, foe) {
    const g = this.game, cx = car.pos.x, cz = car.pos.z;
    if (g.over) return { x: cx, z: cz, kind: 'idle' };
    if (this.role === 'robber') {
      if (g.robberBag) return { x: g.safehouse.x, z: g.safehouse.z, kind: 'safehouse' };
      // the nearest bag that is free to take, leaning away from the police
      let best = null, bs = Infinity;
      for (const b of g.loose()) {
        if (g.time < b.lockUntil) continue;
        const mine = Math.hypot(b.x - cx, b.z - cz), theirs = foe ? Math.hypot(b.x - foe.pos.x, b.z - foe.pos.z) : 200;
        const s = mine - 0.7 * Math.min(theirs, 160);
        if (s < bs) { bs = s; best = b; }
      }
      return best ? { x: best.x, z: best.z, kind: 'bag' } : { x: cx, z: cz, kind: 'idle' };
    }
    // police: with the alarm on, each car has its own job (see `slot`); otherwise wait near the banks where a bag is out
    if (!(foe && g.robberBag) && this.block) this._releaseBlock();
    if (foe && g.robberBag) {
      const d = Math.hypot(foe.pos.x - cx, foe.pos.z - cz), lead = d < 70 ? clamp(d / Math.max(car.speed + 6, 14), 0, 1.5) : 0;
      const rawX = foe.pos.x + foe.vel.x * lead, rawZ = foe.pos.z + foe.vel.z * lead;
      const travel = Math.hypot(rawX - foe.pos.x, rawZ - foe.pos.z);
      const safeLead = travel > 0.1 && streetAt(g.L, rawX, rawZ) && clearAhead(g.L, foe.pos.x, foe.pos.z, (rawX - foe.pos.x) / travel, (rawZ - foe.pos.z) / travel, travel + 3, 2.2) >= travel + 3;
      const tail = { x: safeLead ? rawX : foe.pos.x, z: safeLead ? rawZ : foe.pos.z, kind: 'robber' }, job = this.slot % 7, heat = Math.min(g.heat || 0, 70);
      const hotR = this.hotR = HOT_RANGE + heat * 1.6;      // the longer he runs with the cash, the further away a car drops its job and joins the ramming
      const sp = Math.hypot(foe.vel.x, foe.vel.z), hx = sp > 3 ? foe.vel.x / sp : foe.az.x, hz = sp > 3 ? foe.vel.z / sp : foe.az.z;
      const pred = this._predict(foe, hx, hz, sp);      // the junctions he is likely to pass on his way to the safehouse (the police know where it is)
      // roadblock: cars 3 and 4 park across a street he must use, ahead of him, with a gap between them - but never so that the safehouse can no longer be reached
      if (job === 3 || job === 4) {
        const blk = this._roadblock(foe, hx, hz, pred);
        if (blk && d > 22) { const off = job === 3 ? -5.0 : 4.8, cxv = -blk.hz, czv = blk.hx; return { x: blk.x + cxv * off, z: blk.z + czv * off, kind: 'block', hx: blk.hx, hz: blk.hz }; }
      }
      if (job === 2 && g.safehouse && d > 40) {        // watch the safehouse: wait at the junction nearest it, and join in when he comes close
        const nd = g.L.nodes[nearestNode(g.L, g.safehouse.x, g.safehouse.z)];
        if (Math.hypot(foe.pos.x - nd.x, foe.pos.z - nd.z) > 60) return { x: nd.x, z: nd.z, kind: 'guard' };
      }
      if (this.role === 'police' && g.alarm && d < hotR && (job === 0 || job === 6 || d < 35)) return tail;      // he has the cash and is close: every other car drops its job and goes straight for him
      // the net: junctions on his predicted way, nearest first; cars 1 and 5 take the 1st and 2nd (past 40 m), so they spread across different streets
      const rank = job === 1 ? 0 : job === 5 ? 1 : -1;
      if (rank >= 0) {
        const ahead = pred.filter((q) => q.along > 40 && q.along < 230);
        if (ahead.length) {
          const best = g.L.nodes[ahead[Math.min(rank, ahead.length - 1)].n], mine = Math.hypot(best.x - cx, best.z - cz);
          if (mine > 14) return { x: best.x, z: best.z, kind: 'intercept' };
          if (d > 35) return { x: best.x, z: best.z, kind: 'guard' };      // in place: hold the junction (a real car, so he can ram his way through) until he is close
        }
      }
      if (job === 6 && d < 160) {                      // the pincer: come up alongside him on the side nearest, so the car behind and this one box him in
        const cxv = -hz, czv = hx, side = ((cx - foe.pos.x) * cxv + (cz - foe.pos.z) * czv) >= 0 ? 1 : -1, ahead = clamp(sp * 0.9, 4, 22);
        if (d > 24) return { x: foe.pos.x + hx * ahead + cxv * side * 5, z: foe.pos.z + hz * ahead + czv * side * 5, kind: 'robber' };
      }
      return tail;
    }
    return this._wander(car);      // nothing to chase: cruise the streets like the traffic, each car on its own random way (not all waiting at the banks)
  }

  /** The junctions the robber will probably pass (shared by every police car, worked out about twice a second). */
  _predict(foe, hx, hz, sp) {
    const g = this.game;
    if (!g._pred || g.time - g._pred.t > 0.45 || g._pred.sh !== g.safehouse) {
      const list = g.safehouse ? predictJunctions(g.L, foe.pos.x, foe.pos.z, hx, hz, sp, g.safehouse, g.safehouse) : [];
      g._pred = { t: g.time, list: list.filter((q) => q.along > 6), sh: g.safehouse };
    }
    return g._pred.list;
  }

  /** The roadblock the cars in slots 3 and 4 share: a spot just short of a junction on his predicted way, 60-210 m ahead, on a street that can be shut without sealing the safehouse off. */
  _roadblock(foe, hx, hz, pred) {
    const g = this.game, L = g.L;
    let blk = g.roadblock;
    if (blk && (((blk.x - foe.pos.x) * hx + (blk.z - foe.pos.z) * hz < -8) || Math.hypot(blk.x - foe.pos.x, blk.z - foe.pos.z) > 260)) { blk = g.roadblock = null; g.blocks.delete(3); g.blocks.delete(4); }      // (he is past it, or it is far behind: set up another)
    if (blk) return blk;
    const S = g.safehouse, target = nearestNode(L, S.gx !== undefined ? S.gx : S.x, S.street !== undefined ? S.street : S.z);
    const garageEdge = (() => { const s2 = streetAt(L, S.gx !== undefined ? S.gx : S.x, S.street !== undefined ? S.street : S.z); if (!s2 || s2.kind === 'node') return null; return s2.kind === 'h' ? edgeKey(s2.j * (L.T.cols + 1) + s2.i, s2.j * (L.T.cols + 1) + s2.i + 1) : edgeKey(s2.j * (L.T.cols + 1) + s2.i, (s2.j + 1) * (L.T.cols + 1) + s2.i); })();
    const start = pred.length ? (pred[0].from !== null && pred[0].from !== undefined ? pred[0].from : pred[0].n) : nearestNode(L, foe.pos.x, foe.pos.z);
    for (const q of pred) {
      if (q.along < 60 || q.along > 210 || q.from === null || q.from === undefined) continue;
      const key = edgeKey(q.from, q.n); if (key === garageEdge) continue;
      const blocked = g.blockedEdges(); blocked.add(key);
      if (!routeOpen(L, start, target, blocked)) continue;      // that street is the only way to the safehouse: leave it open
      const a = L.nodes[q.from], b = L.nodes[q.n], dl = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / dl, dz = (b.z - a.z) / dl;
      blk = g.roadblock = { x: b.x - dx * 13, z: b.z - dz * 13, hx: dx, hz: dz, a: q.from, b: q.n };
      g.blocks.set(3, { a: q.from, b: q.n }); g.blocks.set(4, { a: q.from, b: q.n });
      return blk;
    }
    return null;
  }
  /** A police car that has the robber in its sights (close, straight ahead, nothing in the way) fires every second or so; the game applies the hit (see Derby.shoot). */
  _aim(car, foe, dt, sk) {
    this.shotCool -= dt;
    const L = this.game.L, dx = foe.pos.x - car.pos.x, dz = foe.pos.z - car.pos.z, d = Math.hypot(dx, dz);
    if (this.shotCool > 0 || d > SHOT.range || d < 3 || car.speed < 3) return;
    if ((car.az.x * dx + car.az.z * dz) / d < SHOT.cone) return;
    if (clearAhead(L, car.pos.x, car.pos.z, dx / d, dz / d, d, 1.0) < d - 2) return;
    this.shotCool = SHOT.cool + this.rng() * 0.7;
    const p = clamp(0.9 - d / 70, 0.15, 0.85) * clamp(1 - Math.abs(foe.angVel.y) * 0.7, 0.35, 1) * (0.7 + 0.3 * clamp(sk, 0, 1));      // a car that is swerving is harder to hit
    this.fire = { hit: this.rng() < p, d };
  }
  _releaseBlock() { const g = this.game; this.block = null; if (g.roadblock) { g.roadblock = null; g.blocks.delete(3); g.blocks.delete(4); } }

  /** The point `ahead` metres along a list of points, and the way that stretch runs (for staying in lane). */
  _along(P, ahead) {
    let acc = 0;
    for (let i = 1; i < P.length; i++) {
      const dx = P[i].x - P[i - 1].x, dz = P[i].z - P[i - 1].z, l = Math.hypot(dx, dz);
      if (l < 1e-3) continue;
      if (acc + l >= ahead) { const t = (ahead - acc) / l; return { x: P[i - 1].x + dx * t, z: P[i - 1].z + dz * t, dx: dx / l, dz: dz / l, rest: l * (1 - t) }; }
      acc += l;
    }
    const a = P[P.length - 2] || P[0], b = P[P.length - 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: b.x, z: b.z, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, rest: 0 };
  }

  drive(car, track, ctx, dt) {
    const g = this.game, inp = this.input, L = this.game.L, fx = car.az.x, fz = car.az.z, foe = ctx.player, v = car.fwdSpeed;
    const G = this.think(car, foe), px = car.pos.x, pz = car.pos.z;
    // After a scoring collision, separate before attempting another hit. Do not reverse into buildings.
    const pursuing = this.role === 'police' && foe && g.alarm && g.robberBag && G.kind === 'robber';
    const gap = foe ? Math.hypot(foe.pos.x - px, foe.pos.z - pz) : Infinity;
    if (!pursuing) { this.lastRam = g.ramCount; this.ramReset = 0; }
    else if (this.lastRam !== g.ramCount) {
      this.lastRam = g.ramCount;
      this.ramReset = gap < 9 && g.ramCount > 0 ? 0.8 : 0;
    }
    if (this.ramReset > 0) {
      this.ramReset -= dt;
      if (gap < 12 && clearAhead(L, px, pz, -fx, -fz, 10, 2.1) >= 10) {
        inp.throttle = 0; inp.brake = 1; inp.steer = 0; inp.boost = false; inp.handbrake = false;
        this.dbg = { kind: 'ram-reset', dist: gap }; return inp;
      }
      this.ramReset = 0;
    }
    this.target = G.kind !== 'idle'; this.goalKind = G.kind;
    const dist = Math.hypot(G.x - px, G.z - pz);
    // in a garage bay that is not the way on: back straight out into the street
    const bay = L.garages.find((q) => Math.abs(px - q.gx) < 5.6 && pz > q.mouth - 4 && pz < q.back + 1);
    if (bay && !(G.kind === 'safehouse' && g.safehouse.gx === bay.gx && g.safehouse.mouth === bay.mouth) && (fz > 0.2 || this.backing)) {
      this.backing = pz > bay.mouth - 3.5;
      inp.throttle = 0; inp.brake = this.backing ? 1 : 0.6; inp.steer = clamp((px - bay.gx) * 0.06, -0.3, 0.3) * (fz > 0 ? 1 : -1); inp.handbrake = false; inp.boost = false;
      return inp;
    }
    this.backing = false;
    // The police pick up speed as the robber gets bags home (a little each), ease off after a strike, and in a chase match whatever he is doing (the cars are all equally fast now)
    const sk = clamp(this.skill + 0.06 * (g.robbed || 0) - (this.role === 'police' ? 0 : 0.03) * (g.strikes || 0) + 0.12 * Math.min((g.heat || 0) / 60, 1), 0.3, 1.2), cruise = this.role === 'police' ? 22 + sk * 8 : this.cruise;
    const hot = this.role === 'police' && !!foe && g.alarm && !!g.robberBag && Math.hypot(foe.pos.x - px, foe.pos.z - pz) < this.hotR;      // the robber is carrying the cash: ram him, as hard and as fast as possible
    const keepUp = (this.role === 'police' && foe && g.alarm) ? (hot ? Math.min(60, Math.max(foe.speed, 0) * 1.2 + 10) : Math.min(50, Math.max(foe.speed, 0) * (0.9 + 0.2 * sk) + 3)) : 0;
    let vT = G.kind === 'idle' ? 0 : Math.max(cruise * (this.role === 'police' ? (g.alarm ? (hot ? 1.4 : 1.12) : 0.6) : this.role === 'robber' && g.robberBag ? 1.3 : 1), G.kind === 'robber' || G.kind === 'intercept' ? keepUp : 0), ax = G.x, az = G.z, chase = false;
    const sA = streetAt(L, px, pz), sB = streetAt(L, G.x, G.z);
    const same = sA && sB && (sA.kind === 'node' || sB.kind === 'node' || (sA.kind === sB.kind && (sA.kind === 'h' ? sA.j === sB.j : sA.i === sB.i)));
    if (G.kind === 'robber' && same && sA.kind !== 'node' && sB.kind !== 'node' && dist > 0.5 && dist < (hot ? 80 : 40) && clearAhead(L, px, pz, (G.x - px) / (dist || 1), (G.z - pz) / (dist || 1), dist, 2.2) >= dist - 2) { chase = true; vT = hot ? Math.max(cruise * 1.4, keepUp * 1.2) : Math.max(cruise * 1.25, keepUp * 1.08); }            // the last stretch of a chase: straight at him
    else if (G.kind !== 'idle') {
      // follow the streets: aim a little way ahead along the route, in the left-hand lane, and slow for the corners
      const pts = G.path || (G.kind === 'safehouse' && g.safehouse.gx !== undefined ? safehouseRoute(L, g.safehouse, px, pz, fx, fz, car.speed) : route(L, px, pz, fx, fz, G.x, G.z, car.speed)), P = [{ x: px, z: pz }];
      for (const q of pts) if (Math.hypot(q.x - P[P.length - 1].x, q.z - P[P.length - 1].z) > 2) P.push(q);
      while (P.length > 2 && Math.hypot(P[1].x - px, P[1].z - pz) < 14 && (px - P[1].x) * (P[2].x - P[1].x) + (pz - P[1].z) * (P[2].z - P[1].z) > 0) P.splice(1, 1);       // (a junction the car has already passed is not on the way)
      // the first real corner on the way: how far off, and how sharp
      let corner = null, run = 0;
      for (let i = 1; i < P.length - 1 && run < 60; i++) {
        const d1x = P[i].x - P[i - 1].x, d1z = P[i].z - P[i - 1].z, d2x = P[i + 1].x - P[i].x, d2z = P[i + 1].z - P[i].z, l1 = Math.hypot(d1x, d1z), l2 = Math.hypot(d2x, d2z);
        run += l1; if (l1 < 1e-3 || l2 < 1e-3) continue;
        const turn = Math.acos(clamp((d1x * d2x + d1z * d2z) / (l1 * l2), -1, 1));
        if (turn > 0.35) { corner = { d: run, turn }; break; }
      }
      let Ld = clamp(6 + Math.max(v, 0) * 0.55, 8, 24);
      if (corner && corner.d > 7 && corner.d < Ld + 6) Ld = corner.d - 0.5;                    // do not look round a corner before reaching it: aim for the corner, then turn (so the inside kerb is not clipped)
      const A = this._along(P, Ld);
      const toGoal = Math.hypot(G.x - A.x, G.z - A.z), lane = G.kind === 'safehouse' ? 0 : G.kind === 'drive' ? this.lane : this.lane * clamp((toGoal - 6) / 14, 0, 1);
      const laneNow = corner && corner.d < 22 ? lane * clamp((corner.d - 3) / 18, 0.15, 1) : lane;          // (round a corner the car takes the middle of the junction, not the lane: a tight lane-to-lane turn swings it up over the kerb)
      ax = A.x + A.dz * laneNow; az = A.z - A.dx * laneNow;
      if (corner) { const vc = 14 - 8 * clamp(corner.turn / 1.57, 0, 1.2); vT = Math.min(vT, Math.sqrt(vc * vc + 14 * Math.max(corner.d - 6, 0))); }
      if (G.kind === 'safehouse' && g.safehouse.gx !== undefined) { const dg = Math.hypot(px - g.safehouse.gx, pz - g.safehouse.street); if (dg < 40) vT = Math.min(vT, 7 + dg * 0.15); }
      if (G.kind === 'bag' || G.kind === 'safehouse' || G.kind === 'bank') vT = Math.min(vT, 8 + dist * 0.7);
      if (G.kind === 'guard' || G.kind === 'intercept') vT = Math.min(vT, 6 + dist * 0.8);      // (arrive at the junction under control, then wait there)
      if (G.kind === 'guard' && dist < 9) vT = 0;
      if (G.kind === 'block') vT = Math.min(vT, 6 + dist * 0.8);
    }
    if (G.kind === 'drive') vT = Math.min(vT, this._junction(car, G, ctx, dt));      // wandering: stop at the line for a moment, one car through a junction at a time
    else if (this.to != null) { this.to = null; this.jxDone = null; this.jxWait = 0; }      // (a chase starts: pick the wander up afresh later)

    // stay on the tarmac: never aim for the pavement, and steer back to the road if the car has strayed onto it (except on the way into the garage)
    const garage = G.kind === 'safehouse' && g.safehouse.gx !== undefined && Math.hypot(px - g.safehouse.gx, pz - g.safehouse.street) < 34;
    if (garage) { /* the garage turn leaves the street on purpose */ }
    else if (sA && sA.kind === 'h') { const c = L.zs[sA.j], dev = pz - c; az = clamp(az, c - 4.6, c + 4.6); if (Math.abs(dev) > 5.2) { az = c + Math.sign(dev) * 1.5; vT = Math.min(vT, 9); } }
    else if (sA && sA.kind === 'v') { const c = L.xs[sA.i], dev = px - c; ax = clamp(ax, c - 4.6, c + 4.6); if (Math.abs(dev) > 5.2) { ax = c + Math.sign(dev) * 1.5; vT = Math.min(vT, 9); } }

    // keep clear of other cars: ease off for one in the way ahead (not the one being chased, and never wait for ever in a jam)
    let blocked = false, humanBlock = false;
    if (!(this.shove > 0)) {
      for (const c of ctx.cars || []) {
        if (c === car || (c === foe && (chase || (hot && G.kind === 'robber')))) continue;
        const tr = this.role === 'traffic' || !g.alarm, human = c === foe;       // traffic, and the police and robber until a robbery starts, stop for anything in the way
        const rx = c.pos.x - px, rz = c.pos.z - pz, ahead = rx * fx + rz * fz, side = Math.abs(rz * fx - rx * fz);
        const onWay = tr && Math.hypot(c.pos.x - ax, c.pos.z - az) < 3.6;      // (a car sitting where we are heading - round a corner, say - counts too)
        if (ahead > 0 && ahead < (tr ? 10 : 7) + Math.max(v, 0) * 0.8 && (side < (tr ? 3.6 : 3.3) || onWay) && Math.abs(c.pos.y - car.pos.y) < 3 && ((tr && human) || c.az.x * fx + c.az.z * fz > 0.2 || c.speed < 2.5)) {
          const gap = ahead - (tr ? 7 : 5.5); if (tr && human) humanBlock = true; vT = Math.min(vT, gap <= 0 ? 0 : gap * 1.3 + Math.max(0, c.fwdSpeed ?? 0) * 0.8); blocked = true;
        }
      }
    }
    this.waitT = blocked && !humanBlock && car.speed < 1.5 ? (this.waitT || 0) + dt : 0;
    if (this.waitT > 2.5) { this.shove = 3.5; this.waitT = 0; }               // a jam: just edge forward for a moment
    if (this.shove > 0) { this.shove -= dt; vT = Math.min(vT, 6); }

    // never drive into a building: look along the car's heading (and where it is pointing the way it is going) and slow to a stop that fits the gap
    if (G.kind !== 'idle' && !garage && v > 4) {
      const free = clearAhead(L, px, pz, fx, fz, 10 + v * 2.2, 2.1);
      if (free < 10 + v * 2.2) vT = Math.min(vT, this.role === 'police' ? Math.sqrt(2 * 4 * Math.max(free - 6, 0)) : 5 + Math.sqrt(2 * 8 * Math.max(free - 4, 0)));
    }

    const dx = ax - px, dz = az - pz;
    const ang = Math.atan2(fz * dx - fx * dz, fx * dx + fz * dz);          // + = the aim point is on our left
    const maxS = clamp(1.25 - Math.max(v, 0) / 40, 0.45, 1);
    const steerTarget = clamp(ang * 1.6, -maxS, maxS);
    this.steerNow += clamp(steerTarget - this.steerNow, -2.4 * dt, 2.4 * dt);
    let steer = this.steerNow;
    if (Math.abs(ang) > 0.7) vT = Math.min(vT, this.role === 'police' ? 6 : 9);
    if (this.role === 'police' && Math.abs(ang) > 0.25) vT = Math.min(vT, 15 / Math.max(1, Math.abs(ang) * 2));
    const err = vT - v;
    let throttle = err > 0 ? clamp(0.12 + err / 4, 0, 1) : 0;
    let brk = err < -2.5 && v > 3 ? clamp((-err - 1.5) / 9, 0, 1) : 0;
    if (vT < 1 && v > 0.2 && G.kind !== 'idle') { throttle = 0; brk = Math.max(brk, v > 3 ? 0.8 : 0.5); }      // (told to stop: stop, not coast on at a few m/s)
    if (G.kind === 'idle') { throttle = 0; brk = v > 1 ? 0.5 : 0; }

    if (this.reverse > 0) {
      this.reverse -= dt; steer = -this.revSteer; throttle = 0; brk = 1;
      if (this.reverse <= 0) this.stuck = 0;
    } else if (throttle > 0.3 && car.speed < 1.4 && car.ay.y > 0.5) {
      this.stuck += dt;
      if (this.stuck > 1.6) { this.reverse = 1.1; this.revSteer = steer || (this.rng() < 0.5 ? 1 : -1); }
    } else this.stuck = Math.max(0, this.stuck - dt * 2);
    // wanting to go but sitting still for seconds (a car parked in the way, two cars nose to nose, a wall): back off, then edge round it
    if (G.kind !== 'idle' && !garage && car.speed < 1 && (blocked || throttle > 0.3) && this.reverse <= 0) {
      this.stillT = (this.stillT || 0) + dt;
      if (this.stillT > 4) { this.stillT = 0; this.reverse = 1.4; this.revSteer = (this.rng() < 0.5 ? 1 : -1); this.shove = 5; }
    } else this.stillT = Math.max(0, (this.stillT || 0) - dt * 2);

    // The police only: a roadblock is parked broadside to his heading (a donut spin with the boost swings the back end round), and a car facing the wrong way
    // when the robber is behind it does a fast U-turn the same way (the player's boost-donut handling, see Vehicle.donutOk)
    if (this.role === 'police' && g.alarm && car.onGround) {
      const spin = (dir) => { inp.throttle = 1; inp.brake = 0; inp.steer = dir; inp.boost = car.boostFuel > 0.15; inp.handbrake = false; };
      if (G.kind === 'block' && dist < 14) {
        const al = Math.abs(fx * G.hx + fz * G.hz);
        if (al <= 0.3) { this.spinDir = 0; inp.throttle = 0; inp.brake = 1; inp.steer = 0; inp.boost = false; this.dbg = { vT: 0, ang, dist, kind: 'block-hold' }; return inp; }       // (across the street: stay put)
        if (dist < 9 && car.speed < 12) { spin(this.spinDir = this.spinDir || (this.rng() < 0.5 ? 1 : -1)); this.dbg = { vT, ang, dist, kind: 'block-spin' }; return inp; }
      } else if ((G.kind === 'robber' || G.kind === 'intercept') && Math.abs(ang) > 2.0 && dist > 18 && car.speed < 8 && car.boostFuel > 0.15 && this._roomToSpin(L, px, pz, sA)) {
        spin(ang > 0 ? 1 : -1); this.dbg = { vT, ang, dist, kind: 'uturn' }; return inp;
      }
    }
    this.dbg = { vT, blocked, ang, dist, kind: G.kind };
    inp.throttle = throttle; inp.brake = brk; inp.steer = steer; inp.handbrake = false;
    const ram = hot ? chase && dist > 4 && dist < 90 && Math.abs(ang) < 0.3 && v > 8 && car.boostFuel > 0.12
      : this.role === 'police' && chase && sk > 0.5 && dist > 6 && dist < 40 && Math.abs(ang) < 0.12 && v > 10 && car.boostFuel > 0.3;      // the last stretch of a chase: nitro, so the hit lands above ramming speed
    if (this.role === 'police' && foe && g.alarm && g.robberBag) this._aim(car, foe, dt, sk);      // shots: lined up on him, close, clear road between
    inp.boost = ram || this.skill > 0.5 && this.role !== 'traffic' && (G.kind === 'robber' || G.kind === 'intercept' || (this.role === 'robber' && G.kind === 'safehouse')) && dist > 25 && Math.abs(ang) < 0.1 && v > 12 && car.boostFuel > 0.3;
    if (this.role === 'police') {
      // Nitro must never override corner braking or accelerate towards a wall.
      const stopping = 12 + Math.max(v, 0) ** 2 / 8;
      if (!chase || brk > 0 || throttle < 0.2 || Math.abs(ang) > 0.15 || clearAhead(L, px, pz, fx, fz, stopping, 2.5) < stopping) inp.boost = false;
    }
    return inp;
  }
}

/** Ordinary traffic: drives straight down a street, and at each junction goes straight on or turns left or right at random (never turning round), in the left-hand lane. */
export class TrafficDriver extends GetawayDriver {
  constructor(rng, game) { super(rng, game, 'traffic', 0.4); this.cruise = 9 + rng() * 5; this.lane = 3.2; this.from = null; this.to = null; this.next = null; }
  think(car) { return this._wander(car); }
}
