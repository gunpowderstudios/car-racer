// Destruction derby: damage zones, crashes between cars, wrecks, scoring, the rival drivers, blasts.
// Run with:  npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Track } from '../src/track.js';
import { Vehicle } from '../src/vehicle.js';
import { V3 } from '../src/math.js';
import { makeTemplate, TEMPLATE_KEYS } from '../src/templates.js';
import { Props, placeProp } from '../src/props.js';
import { Derby, DERBY, POINTS, collideCars, placeOnRoad } from '../src/derby.js';
import { Driver } from '../src/ai.js';
import { ZONES, ARMOUR, DAMAGE, Health, zoneAt, crashDamage, wallDamage, blastDamage, blastFraction } from '../src/damage.js';
import { DRAG_DEF, placeOnTrack, bot, DT } from './harness.mjs';
import '../src/derbyOffTrackRecovery.js';

const dragTrack = () => new Track(DRAG_DEF);
const IN = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A drag-strip derby with no rivals yet and the start-of-game grace period already over. */
function arena(playerZ = -300, speed = 0, mode = 'race') {
  const track = dragTrack(), car = new Vehicle();
  placeOnTrack(car, track, track.progressAt(0, 0.65, playerZ), 0, speed);
  const derby = new Derby(); derby.enabled = true; derby.start(track, car, 0, 7, mode);
  derby.time = DERBY.grace + 1;
  return { track, car, derby };
}
/** A coasting rival `dz` metres ahead of z = -300 and `dx` to the left, moving at `speed` along the road (or turned `turn` degrees). */
function rival(a, dz, speed, { dx = 0, turn = 0 } = {}) {
  const c = new Vehicle();
  const s = a.track.progressAt(0, 0.65, -300 + dz), f = placeOnTrack(c, a.track, s, dx, speed);
  if (turn) {
    const r = turn * Math.PI / 180, fx = f.fx * Math.cos(r) + f.lx * Math.sin(r), fz = f.fz * Math.cos(r) + f.lz * Math.sin(r);
    c.reset(c.pos.clone(), new V3(fx, 0, fz), new V3(0, 1, 0), speed);
  }
  const fighter = a.derby.add(c); fighter.age = 9;
  return fighter;
}
function play(a, seconds, input = () => IN) {
  const log = { events: [] };
  for (let i = 0; i < seconds / DT; i++) {
    a.car.step(DT, input(i * DT), a.track);
    a.derby.step(DT);
    for (const e of a.derby.events) log.events.push(e);
    a.derby.events.length = 0; a.car.events.length = 0;
  }
  return log;
}

// ------------------------------------------------------------------ damage model

test('a hit is filed under the part of the car that was touched', () => {
  const track = dragTrack(), car = new Vehicle(); placeOnTrack(car, track, 100, 0, 0); car.refreshFrame();
  const at = (lx, lz) => zoneAt(car, car.pos.x + car.ax.x * lx + car.az.x * lz, car.pos.y, car.pos.z + car.ax.z * lx + car.az.z * lz);
  assert.equal(at(0, 2.3), 'front');
  assert.equal(at(0.5, 2.0), 'front');
  assert.equal(at(0, -2.3), 'back');
  assert.equal(at(0.93, 0.3), 'left', 'x is the left of the car');
  assert.equal(at(-0.93, -0.3), 'right');
  assert.equal(at(0.9, 1.0), 'left', 'a wide-of-centre hit on the flank is a side hit, not a front one');
});

test('crash, wall and blast damage grow with speed, and small bumps are shrugged off', () => {
  assert.equal(crashDamage(700, 2), 0);
  assert.equal(crashDamage(700, DAMAGE.minSpeed), 0);
  const a = crashDamage(700, 10), b = crashDamage(700, 20), c = crashDamage(700, 30);
  assert.ok(a > 0 && b > 2 * a && c > b, `${a} ${b} ${c}`);
  assert.equal(crashDamage(700, 200), DAMAGE.maxHit, 'one crash is capped');
  assert.ok(wallDamage(1450, 20) < crashDamage(700, 20) / 2, 'a barrier is softer than a car');
  assert.equal(blastDamage(DAMAGE.barrel, 0), DAMAGE.barrel.point);
  assert.equal(blastDamage(DAMAGE.barrel, DAMAGE.barrel.radius), 0);
  assert.ok(blastDamage(DAMAGE.barrel, 6) < DAMAGE.barrel.point && blastDamage(DAMAGE.barrel, 6) > 0);
});

test('the first zone to run out is what wrecks a car', () => {
  const h = new Health(ARMOUR.rival);
  assert.equal(h.wrecked, null);
  h.hit('left', 30); h.hit('back', 30);
  assert.equal(h.wrecked, null);
  assert.equal(h.worstZone === 'left' || h.worstZone === 'back', true);
  h.hit('left', 500);
  assert.equal(h.wrecked, 'left');
  assert.equal(h.hp.left, 0);
  assert.equal(h.hit('front', 10), 0, 'a wreck takes no more damage');
});

test('your car is tougher than a rival, and the front is by far the toughest part', () => {
  for (const z of ZONES) assert.ok(ARMOUR.player[z] > ARMOUR.rival[z], z);
  for (const z of ['back', 'left', 'right']) assert.ok(ARMOUR.player.front > 1.6 * ARMOUR.player[z], `front vs ${z}`);
  const a = arena(); rival(a, 200, 0);
  const P = a.derby.player, before = { ...P.health.hp };
  a.derby._damage(P, 'front', 60, null);
  a.derby._damage(P, 'back', 60, null);
  const lostFront = before.front - P.health.hp.front, lostBack = before.back - P.health.hp.back;
  assert.ok(lostFront < lostBack * 0.6, `the welded plate soaks the hit: front lost ${lostFront}, rear lost ${lostBack}`);
  // and a hit crumples the neighbours a little too
  assert.ok(P.health.hp.left < before.left && P.health.hp.right < before.right);
});

// ------------------------------------------------------------------ crashes

test('two cars driven into each other collide, push apart and spin from an off-centre hit', () => {
  const track = dragTrack(), A = new Vehicle(), B = new Vehicle();
  placeOnTrack(A, track, track.progressAt(0, 0.65, -300), 0, 0);
  placeOnTrack(B, track, track.progressAt(0, 0.65, -297.5), 0.7, 0);      // nose to tail, half a car off to one side
  A.refreshFrame(); B.refreshFrame();
  A.vel.set(0, 0, 15); A.vel.set(0, 0, 15);
  const out = {}; let hit = false;
  for (let i = 0; i < 60; i++) {
    A.step(DT, IN, track); B.step(DT, IN, track); A.refreshFrame(); B.refreshFrame();
    if (collideCars(A, B, out)) hit = true;
  }
  assert.ok(hit, 'they touched');
  assert.ok(Math.abs(B.vel.z) > 3, 'the car that was hit is thrown forward: ' + B.vel.z);
  assert.ok(A.vel.z < 15 - 2, 'and the one that hit it slowed');
  assert.ok(Math.abs(B.angVel.y) > 0.1, 'an off-centre hit makes it spin: ' + B.angVel.y);
  const gap = Math.hypot(B.pos.x - A.pos.x, B.pos.z - A.pos.z);
  assert.ok(gap > 1.2, 'never left overlapping');
});

test('ramming a rival from behind wrecks it, scores a takedown once, and costs your front end little', () => {
  const a = arena(-300, 50), r = rival(a, 40, 20);
  const log = play(a, 3, () => ({ ...IN, throttle: 0.6 }));
  assert.equal(r.wrecked, true, 'the rival is wrecked');
  assert.equal(a.derby.takedowns, 1);
  assert.equal(a.derby.score, POINTS.takedown);
  assert.equal(log.events.filter((e) => e.type === 'award').length, 1, 'awarded exactly once');
  assert.equal(log.events.find((e) => e.type === 'award').points, POINTS.takedown);
  const wreck = log.events.find((e) => e.type === 'wreck' && !e.isPlayer);
  assert.ok(wreck && wreck.zone === 'back', 'its rear gave out');
  assert.equal(a.derby.over, false);
  const P = a.derby.player.health;
  assert.ok(P.frac('front') > 0.55, 'the armoured front took it: ' + P.frac('front'));
});

test('a gentle nudge does no damage at all', () => {
  const a = arena(-300, 24), r = rival(a, 30, 20);          // closing at 4 m/s: barely above the shrug-off speed
  play(a, 2, () => ({ ...IN, throttle: 0.2 }));
  assert.ok(r.health.worst > 0.9, 'rival barely marked: ' + r.health.worst);
});

test('a rival that hits your side punishes the side, and your rear is the weak spot', () => {
  let a = arena(-300, 0), r = rival(a, 0, 22, { dx: -9, turn: 90 });   // parked, T-boned from the right at 22 m/s
  play(a, 2.5);
  let P = a.derby.player.health;
  assert.ok(P.frac('right') < 0.85 && P.frac('right') < P.frac('left'), `right ${P.frac('right')} left ${P.frac('left')}`);
  a = arena(-300, 0); r = rival(a, -25, 20);                  // parked, hit from behind at 20 m/s
  play(a, 2.5);
  P = a.derby.player.health;
  assert.ok(P.frac('back') < 0.7, 'rear ' + P.frac('back'));
  assert.ok(P.frac('front') > 0.99);
});

test('nothing hurts you during the grace period at the start', () => {
  const a = arena(-300, 0); a.derby.time = 0;
  const r = rival(a, -25, 25);
  play(a, 1.5);
  assert.equal(a.derby.player.health.worst, 1, 'untouched');
  assert.ok(r.health.worst < 1, 'but rivals can still be hurt');
});

// ------------------------------------------------------------------ wrecks and scoring

test('only wrecks you caused score: hit within the window counts, old or unrelated ones do not', () => {
  const a = arena(-300, 0), P = a.derby.player;
  const r1 = rival(a, 100, 0), r2 = rival(a, 200, 0), r3 = rival(a, 300, 0);
  a.derby._damage(r1, 'back', 500, P);                                      // you hit it, and it goes
  assert.equal(a.derby.score, POINTS.takedown);
  a.derby._damage(r2, 'back', 500, null);                                   // it just wrecked itself
  assert.equal(a.derby.score, POINTS.takedown);
  r3.lastHit = { by: P.id, t: a.derby.time - DERBY.credit - 1 };            // you touched it too long ago
  a.derby._damage(r3, 'back', 500, null);
  assert.equal(a.derby.score, POINTS.takedown);
  assert.equal(a.derby.takedowns, 1);
});

test('a wreck goes off like a bomb: it throws the car up and hurts a neighbour, credited to you', () => {
  const a = arena(-300, 0), P = a.derby.player;
  const r1 = rival(a, 100, 0), r2 = rival(a, 104, 0);
  const y0 = r1.car.vel.y;
  a.derby._damage(r1, 'back', 500, P);
  assert.ok(r1.car.vel.y > y0 + 3, 'thrown into the air');
  assert.ok(r2.health.worst < 1, 'the neighbour is hurt by the blast');
  assert.ok(r2.car.vel.length() > 1, 'and shoved');
  assert.equal(r2.lastHit.by, P.id, 'the blast counts as your hit');
});

test('Demolition: when your own car is wrecked it is game over: no more damage, no more points', () => {
  const a = arena(-300, 0, 'demolition'), P = a.derby.player;
  const r = rival(a, 100, 0);
  a.derby._damage(r, 'back', 500, P);
  const score = a.derby.score;
  a.derby._damage(P, 'back', 9999, r);
  assert.equal(a.derby.over, true);
  assert.equal(P.wrecked, true);
  const over = a.derby.events.find((e) => e.type === 'over');
  assert.ok(over && over.zone === 'back' && over.score === score && over.takedowns === 1);
  assert.equal(a.derby.award('takedown'), 0, 'nothing scores once you are dead');
  const r2 = rival(a, 200, 0);
  a.derby._damage(r2, 'back', 500, P);
  assert.equal(a.derby.score, score);
});

test('every kind of points goes through award(), so a new one is a single line', () => {
  const a = arena();
  assert.equal(a.derby.award('nonsense'), 0);
  POINTS.landing = 50;
  try {
    assert.equal(a.derby.award('landing'), 50);
    assert.equal(a.derby.award('landing', 2, 'Big air'), 100);
    assert.equal(a.derby.score, 150);
    const e = a.derby.events.filter((x) => x.type === 'award');
    assert.equal(e.length, 2);
    assert.equal(e[1].label, 'Big air');
    assert.equal(e[1].score, 150);
  } finally { delete POINTS.landing; }
});

test('a wrecked rival lies about, is replaced by a fresh one, and never disappears on its own', () => {
  const track = new Track(makeTemplate('speedway')), car = new Vehicle();
  placeOnRoad(car, track, track.startS(12), 0, 0);
  const derby = new Derby(); derby.enabled = true; derby.start(track, car, 4, 5);
  assert.equal(derby.alive, 4);
  const victim = derby.rivals[0]; victim.age = 9;          // past its spawn protection
  derby._damage(victim, 'back', 999, null);
  assert.equal(derby.alive, 3);
  for (let i = 0; i < 4 / DT; i++) { car.step(DT, IN, track); derby.step(DT); car.events.length = 0; derby.events.length = 0; }
  assert.equal(derby.alive, 4, 'a replacement arrived');
  assert.equal(victim.gone, false, 'the hulk is still there');
  for (let i = 0; i < (DERBY.wreckLife + DERBY.wreckFade + 1) / DT; i++) { car.step(DT, IN, track); derby.step(DT); car.events.length = 0; derby.events.length = 0; }
  assert.equal(victim.gone, false, 'still there long after it would once have burnt out');
  assert.ok(derby.cars.includes(victim.car), 'still a solid obstacle');
  assert.equal(derby.alive, 4);
});

test('a replacement rival inherits the wrecked car race slot', () => {
  const track = new Track(makeTemplate('speedway')), car = new Vehicle();
  placeOnRoad(car, track, track.startS(12), 0, 0);
  const derby = new Derby(); derby.enabled = true; derby.start(track, car, 4, 5);
  const victim = derby.rivals[2];
  assert.equal(victim.raceSlot, 3, 'starting grid slots are stable');
  victim.age = 9;
  derby._damage(victim, 'back', 999, null);
  for (let i = 0; i < 4 / DT; i++) {
    car.step(DT, IN, track); derby.step(DT);
    car.events.length = 0; derby.events.length = 0;
  }
  const activeSlotThree = derby.rivals.filter((f) => !f.wrecked && f.raceSlot === 3);
  assert.equal(activeSlotThree.length, 1, 'exactly one live racer owns slot 3 after respawn');
  assert.notEqual(activeSlotThree[0].id, victim.id, 'it is a new physical fighter');
});

test('once too many hulks pile up, the oldest one fades away to make room', () => {
  const track = new Track(makeTemplate('speedway')), car = new Vehicle();
  placeOnRoad(car, track, track.startS(12), 0, 0);
  const derby = new Derby(); derby.enabled = true; derby.start(track, car, DERBY.maxWrecks + 2, 5);
  const first = derby.rivals[0]; first.age = 9;
  derby._damage(first, 'back', 999, null);                 // the oldest wreck
  for (let i = 0; i < 0.5 / DT; i++) { car.step(DT, IN, track); derby.step(DT); car.events.length = 0; derby.events.length = 0; }
  for (const f of derby.rivals) { f.age = 9; derby._damage(f, 'back', 999, null); }   // wreck everything else too
  for (let i = 0; i < 3 / DT; i++) { car.step(DT, IN, track); derby.step(DT); car.events.length = 0; derby.events.length = 0; }
  assert.equal(first.gone, true, 'the oldest hulk made way once the cap was hit');
});

// ------------------------------------------------------------------ explosions

test('a barrel going off hurts the cars around it, more the closer they are, and yours takes far less', () => {
  const a = arena(-300, 0);
  const near = rival(a, 4, 0), far = rival(a, 200, 0);
  const before = a.derby.player.health.worst;
  const x = near.car.pos.x + 1.5, y = near.car.pos.y, z = near.car.pos.z;
  a.derby.blast(x, y, z);
  assert.ok(near.health.worst < 0.5, 'point blank: ' + near.health.worst);
  assert.equal(far.health.worst, 1, 'out of range');
  const rivalLost = 1 - near.health.frac(near.health.worstZone);
  a.derby.blast(a.car.pos.x + 1.5, a.car.pos.y, a.car.pos.z);
  const youLost = before - a.derby.player.health.worst;
  assert.ok(youLost > 0 && youLost < rivalLost / 2, `you ${youLost} rival ${rivalLost}`);
});

test('rival cars knock barrels about too, and an explosion pushes every car nearby', () => {
  const track = dragTrack();
  const pt = placeProp(track, 0, -200);
  const def = { ...DRAG_DEF, props: [{ type: 'barrel', x: pt.x, z: pt.z, y: pt.y }] };
  const t2 = new Track(def);
  const props = new Props(); props.load(t2, t2.def.props);
  const mine = new Vehicle(), theirs = new Vehicle();
  placeOnTrack(mine, t2, t2.progressAt(0, 0.65, -340), 0, 0);
  placeOnTrack(theirs, t2, t2.progressAt(0, 0.65, -215), 0, 14);
  for (let i = 0; i < 2.5 / DT; i++) {
    mine.step(DT, IN, t2); theirs.step(DT, { ...IN, throttle: 0.4 }, t2);
    props.step(DT, [mine, theirs]);
    props.events.length = 0;
  }
  assert.equal(props.barrels[0].alive, false, 'the rival set it off');
  // now a blast with both cars close: both are shoved
  const p2 = new Props(); p2.load(t2, t2.def.props);
  const c1 = new Vehicle(), c2 = new Vehicle();
  placeOnTrack(c1, t2, t2.progressAt(0, 0.65, -203), 0, 0); placeOnTrack(c2, t2, t2.progressAt(0, 0.65, -197), 0, 0);
  p2.barrels[0].boom = true;
  c1.step(DT, IN, t2); c2.step(DT, IN, t2);
  p2.step(DT, [c1, c2]);
  assert.ok(c1.vel.length() > 1.5 && c2.vel.length() > 1.5, `${c1.vel.length()} ${c2.vel.length()}`);
  p2.shock(pt.x, pt.y, pt.z);                       // and the wreck shock does not throw
});

test('a rival steers around a barrel sitting on the road instead of driving into it', () => {
  const track = dragTrack();
  const pt = placeProp(track, 0, -260);
  const def = { ...DRAG_DEF, props: [{ type: 'barrel', x: pt.x, z: pt.z, y: pt.y }] };
  const t2 = new Track(def);
  const props = new Props(); props.load(t2, t2.def.props);
  const car = new Vehicle();
  placeOnTrack(car, t2, t2.progressAt(0, 0.65, -340), 0, 20);
  const drv = new Driver(mulberry(4), 0.3);
  const ctx = { player: null, cars: [car], barrels: props.barrels };
  let closest = Infinity;
  for (let i = 0; i < 3 / DT; i++) {
    car.step(DT, i % 4 === 0 ? drv.drive(car, t2, ctx, DT * 4) : drv.input, t2);
    props.step(DT, [car]);
    closest = Math.min(closest, Math.hypot(car.pos.x - pt.x, car.pos.z - pt.z));
  }
  assert.ok(closest > 1.6, `only got ${closest.toFixed(2)}m of clearance`);
  assert.equal(props.barrels[0].alive, true, 'drove past without setting it off');
});

// ------------------------------------------------------------------ the rival drivers

test('a hunting rival still steers gently through a jump gap instead of yanking the wheel toward the player', () => {
  const track = new Track(makeTemplate('hills'));
  const gapS = track.handleS[track.def.handles.findIndex((h) => h.gap)];
  const car = new Vehicle();
  placeOnRoad(car, track, ((gapS - 40) % track.length + track.length) % track.length, 0, 25);
  // player parked hard against one edge, well before the gap - pulls hunting's aim off-centre if it's allowed to
  const player = new Vehicle();
  placeOnRoad(player, track, ((gapS - 15) % track.length + track.length) % track.length, 8, 0);
  const drv = new Driver(mulberry(9), 1); drv.mood = 'hunt'; drv.moodT = 60;
  const ctx = { player, cars: [car], barrels: null };
  let maxAbsSteer = 0, sawGap = false;
  for (let i = 0; i < 3 / DT; i++) {
    const s = track.progressAt(car.pos.x, car.pos.y, car.pos.z);
    const nearGap = Math.abs(((s - gapS + track.length / 2) % track.length) - track.length / 2) < 20;
    const inp = (i % 4 === 0) ? drv.drive(car, track, ctx, DT * 4) : drv.input;
    car.step(i % 4 === 0 ? DT * 4 : DT, inp, track);
    if (nearGap) { sawGap = true; maxAbsSteer = Math.max(maxAbsSteer, Math.abs(inp.steer)); }
  }
  assert.ok(sawGap, 'test setup problem - never reached the gap');
  assert.ok(maxAbsSteer <= 0.3, `steer hit ${maxAbsSteer.toFixed(2)} near the gap - not committing to the jump`);
});

test('rivals drive every track without flipping, getting lost or crashing about', () => {
  for (const key of TEMPLATE_KEYS) {
    if (key === 'oval') continue;                      // (The Oval is a bowl with no road to follow: its rivals use the arena driver, tested in oval.test.mjs)
    const track = new Track(makeTemplate(key)), car = new Vehicle();
    placeOnRoad(car, track, 30, 0, 20);
    const drv = new Driver(mulberry(11), 0.5), ctx = { player: null, cars: [car] };
    let flips = 0, walls = 0, dist = 0, last = track.progressAt(car.pos.x, car.pos.y, car.pos.z);
    for (let i = 0; i < 60 / DT; i++) {
      car.step(DT, i % 4 === 0 ? drv.drive(car, track, ctx, DT * 4) : drv.input, track);
      for (const e of car.events) if (e.type === 'wall' && e.speed > 3) walls++;
      car.events.length = 0;
      if (car.ay.y < 0.15) flips++;
      assert.ok(car.pos.y > -20, key + ' fell off the world');
      if (i % 120 === 0) {
        const s = track.progressAt(car.pos.x, car.pos.y, car.pos.z);
        let d = s - last; if (d < -track.length / 2) d += track.length; if (d > track.length / 2) d -= track.length;
        dist += d; last = s;
      }
    }
    if (key !== 'hills') assert.equal(flips, 0, key + ' flipped');   // (Tim's hills are a deliberately brutal roller-coaster: rivals may roll there)
    if (key === 'hills') continue;
    assert.ok(walls <= 2, `${key} hit the barriers ${walls} times`);
    assert.ok(dist > 700, `${key} only covered ${dist.toFixed(0)} m in a minute`);
  }
});

test('a hunting rival heads for you and hits you', () => {
  const track = new Track(makeTemplate('speedway')), me = new Vehicle(), them = new Vehicle();
  placeOnRoad(me, track, 700, 0, 0);                        // parked on the road
  placeOnRoad(them, track, 560, 0, 20);                     // 140 m behind, coming your way
  const drv = new Driver(mulberry(3), 1); drv.mood = 'hunt'; drv.moodT = 60;
  const derby = new Derby(); derby.enabled = true; derby.start(track, me, 0); derby.time = 10;
  const f = derby.add(them, drv); f.age = 9;
  let hit = false;
  for (let i = 0; i < 20 / DT && !hit; i++) {
    me.step(DT, IN, track); derby.step(DT);
    hit = derby.events.some((e) => e.type === 'hit' && e.player);
    derby.events.length = 0; me.events.length = 0;
  }
  assert.ok(hit, 'it found you');
});

test('ramming a rival gives it a grudge - it hunts you down regardless of its usual mood timer', () => {
  const a = arena();
  const c = new Vehicle();
  placeOnTrack(c, a.track, a.track.progressAt(0, 0.65, -280), 0, 0);
  const driver = new Driver(mulberry(6), 0.1);           // low aggression - on its own it would rarely pick a fight
  const f = a.derby.add(c, driver); f.age = 9;
  assert.equal(driver.grudgeT, 0);
  a.derby._damage(f, 'back', 50, a.derby.player);        // rammed by the player
  assert.ok(driver.grudgeT > 0, 'holds a grudge after being rammed');
  driver.mood = 'cruise'; driver.moodT = 0.01;           // about to naturally reconsider its mood
  const ctx = { player: a.car, cars: [c], barrels: null };
  driver.drive(c, a.track, ctx, 0.02);
  assert.equal(driver.mood, 'hunt', 'the grudge forces it to hunt regardless');
});

// ------------------------------------------------------------------ the whole thing

test('a full derby with six rivals runs cleanly on the bendy tracks, and is repeatable from a seed', () => {
  const runOnce = (key, seed) => {
    const track = new Track(makeTemplate(key)), car = new Vehicle();
    placeOnRoad(car, track, track.startS(12), 0, 0);
    const derby = new Derby(); derby.enabled = true; derby.start(track, car, 6, seed);
    const drive = bot({ speed: 42 });
    let awards = 0;
    for (let i = 0; i < 40 / DT; i++) {
      car.step(DT, { ...IN, ...drive(i * DT, car, track) }, track);
      derby.step(DT);
      for (const e of derby.events) if (e.type === 'award') awards++;
      derby.events.length = 0; car.events.length = 0;
      if (i % 600 === 0) for (const c of derby.cars) assert.ok(Number.isFinite(c.pos.x + c.pos.y + c.pos.z), 'a car diverged');
    }
    assert.ok(derby.cars.length <= 1 + 6 + DERBY.maxWrecks + 1);
    return { score: derby.score, x: car.pos.x.toFixed(3), hp: JSON.stringify(derby.player.health.hp), rivals: derby.rivals.map((f) => f.car.pos.x.toFixed(2)).join() };
  };
  for (const key of ['technical', 'hills']) runOnce(key, 3);
  assert.deepEqual(runOnce('speedway', 9), runOnce('speedway', 9));
});

test('blastFraction: everything inside two metres, then a straight fall to nothing at the radius', () => {
  assert.equal(blastFraction(DAMAGE.barrel, 0), 1);
  assert.equal(blastFraction(DAMAGE.barrel, 2), 1);
  assert.ok(Math.abs(blastFraction(DAMAGE.barrel, 6) - 0.5) < 1e-9, 'halfway between 2 m and 10 m is half');
  assert.equal(blastFraction(DAMAGE.barrel, DAMAGE.barrel.radius), 0);
  assert.equal(blastFraction(DAMAGE.barrel, 50), 0);
});

test('cars collide at their real size: a wide motor home no longer sinks into its neighbour, a Mini does not bounce off thin air', () => {
  const make = (body) => { const v = new Vehicle(); if (body) v.spec = { ...v.spec, body }; return v; };
  const track = dragTrack();
  const pair = (bodyA, bodyB, lateral) => {
    const A = make(bodyA), B = make(bodyB);
    placeOnTrack(A, track, track.progressAt(0, 0.65, -300), 0, 0);
    placeOnTrack(B, track, track.progressAt(0, 0.65, -300), lateral, 0);
    A.refreshFrame(); B.refreshFrame();
    const x0 = Math.hypot(B.pos.x - A.pos.x, B.pos.z - A.pos.z);
    collideCars(A, B, {});
    return Math.hypot(B.pos.x - A.pos.x, B.pos.z - A.pos.z) - x0;           // > 0 when the cars were pushed apart
  };
  const home = { width: 2.08, length: 4.85 }, mini = { width: 1.40, length: 3.05 };
  assert.ok(pair(null, null, 1.9) === 0, 'default cars 1.9 m apart do not touch');
  assert.ok(pair(home, home, 1.9) > 0, 'two motor homes 1.9 m apart (they are 2.08 wide) are overlapping and get pushed apart');
  assert.ok(pair(home, home, 2.2) === 0, 'and 2.2 m apart they clear each other');
  assert.ok(pair(mini, mini, 1.3) > 0 && pair(mini, mini, 1.5) === 0, 'two Minis touch at 1.3 m, not at 1.5 m');
  // the length counts too: nose to tail, a Mini ends where its 3 m body ends
  const nose = (body, gap) => {
    const A = make(body), B = make(body);
    placeOnTrack(A, track, track.progressAt(0, 0.65, -300), 0, 0);
    placeOnTrack(B, track, track.progressAt(0, 0.65, -300 + gap), 0, 0);
    A.refreshFrame(); B.refreshFrame();
    const x0 = Math.hypot(B.pos.x - A.pos.x, B.pos.z - A.pos.z); collideCars(A, B, {});
    return Math.hypot(B.pos.x - A.pos.x, B.pos.z - A.pos.z) - x0;
  };
  assert.ok(nose(mini, 3.4) === 0, 'Minis 3.4 m nose to tail are clear of each other');
  assert.ok(nose(mini, 2.8) > 0, 'but 2.8 m apart they touch');
});

test('Race: being wrecked is not game over - you smoulder, then come back with full health and a few seconds of protection', () => {
  const a = arena(-300, 0, 'race'), P = a.derby.player, d = a.derby;
  d._damage(P, 'back', 9999, null);
  assert.equal(P.wrecked, true);
  assert.equal(d.over, false, 'the race goes on');
  assert.ok(!d.events.some((e) => e.type === 'over'));
  d.time += DERBY.respawnDelay - 0.5; d.step(0.01, null);
  assert.equal(P.wrecked, true, 'still waiting');
  d.time += 1; d.step(0.01, null);
  assert.equal(P.wrecked, false, 'back in the race');
  assert.ok(d.events.some((e) => e.type === 'respawn'));
  assert.equal(P.health.worst, 1, 'full health');
  d._damage(P, 'front', 50, null);
  assert.equal(P.health.worst, 1, 'protected just after respawning');
  d.time += DERBY.respawnGrace + 0.1;
  d._damage(P, 'front', 50, null);
  assert.ok(P.health.worst < 1, 'damage counts again after the grace');
});

test('Demolition: nobody is replaced, and clearing the field wins; in Race rivals are replaced', () => {
  const track = dragTrack(), car = new Vehicle();
  placeOnTrack(car, track, track.progressAt(0, 0.65, -300), 0, 0);
  const d = new Derby(); d.enabled = true; d.start(track, car, 2, 7, 'demolition');
  assert.equal(d.demolition, true); assert.equal(d.lastStanding, false);
  d.time = DERBY.grace + 1;
  for (const f of d.rivals) { f.age = 99; d._damage(f, 'front', 9999, d.player); }
  d.step(0.01, null);
  assert.equal(d.over, true); assert.equal(d.won, true);
  const r = new Derby(); r.enabled = true; r.start(track, car, 2, 7, 'race');
  assert.equal(r.demolition, false);
});

test('a hungry field hunts you more, from further away and for longer', () => {
  const track = dragTrack();
  const share = (bias, ahead) => {
    let hunting = 0, total = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const car = new Vehicle(), player = new Vehicle();
      placeOnTrack(car, track, track.progressAt(0, 0.65, -400), 0, 20);
      placeOnTrack(player, track, track.progressAt(0, 0.65, -400 + ahead), 0, 20);
      const drv = new Driver(mulberry(seed), 0.3), ctx = { player, cars: [car, player], barrels: null, huntBias: bias };
      for (let i = 0; i < 20 / DT; i += 4) {
        drv.drive(car, track, ctx, DT * 4);
        if (i % 60 === 0) { total++; if (drv.target) hunting++; }
      }
    }
    return hunting / total;
  };
  const calm = share(0, 120), hungry = share(1, 120);
  assert.ok(hungry > calm + 0.2, `hungry ${hungry.toFixed(2)} vs calm ${calm.toFixed(2)}`);
  assert.ok(share(1, 280) > share(0, 280), 'and it hunts from further off');
});

test('rival skill: higher skill laps faster, and the default (no skill) is unchanged Normal', async () => {
  const { skillOf } = await import('../src/ai.js');
  assert.equal(skillOf({}), 0.5); assert.equal(skillOf(null), 0.5); assert.equal(skillOf({ skill: 9 }), 1.5, 'the top of the scale is 1.5 (Expert)');
  const track = new Track(makeTemplate('speedway'));
  const lap = (skill) => {
    const car = new Vehicle(); car.opts.assist = 0.7;
    const drv = new Driver(mulberry(1), 0.3); drv.cruise = 34;
    placeOnRoad(car, track, 0, 0, 0);
    const ctx = { player: null, cars: [car], skill };
    let dist = 0, last = track.progressAt(car.pos.x, car.pos.y, car.pos.z), t = 0;
    for (; t < 120; t += DT) {
      if (Math.round(t / DT) % 4 === 0) drv.drive(car, track, ctx, DT * 4);
      car.step(DT, drv.input, track); car.events.length = 0;
      if (Math.round(t / DT) % 30 === 0) { const s = track.progressAt(car.pos.x, car.pos.y, car.pos.z); let ds = s - last; if (ds < -track.length / 2) ds += track.length; dist += ds; last = s; }
      if (dist >= track.length) return t;
    }
    return Infinity;
  };
  const easy = lap(0.2), normal = lap(0.5), hard = lap(0.75), expert = lap(1);
  assert.ok(easy > normal && normal > hard && hard > expert, `${easy} ${normal} ${hard} ${expert}`);
  assert.ok(normal / expert > 1.1, 'Expert should be at least 10% quicker than Normal');
});

test('a replacement with no wreck to take over is dropped just behind the player, never out ahead of the field', () => {
  const track = new Track(makeTemplate('speedway'));
  const player = new Vehicle();
  placeOnRoad(player, track, 600, 0, 0);
  const derby = new Derby(); derby.start(track, player, 4, 5);
  const ps = track.progressAt(player.pos.x, player.pos.y, player.pos.z), L = track.length;
  for (let i = 0; i < 4; i++) {
    derby._replacementS.length = 0;                     // nothing queued: the old code picked anywhere on the lap
    const f = derby._spawn();
    assert.ok(f, 'spawned');
    let d = track.progressAt(f.car.pos.x, f.car.pos.y, f.car.pos.z) - ps; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
    assert.ok(d < -30 && d > -260, `spawned ${d.toFixed(0)} m from the player`);
  }
});

test('damage affects driving: a hurt rear end is slower, a hurt side pulls the car, and a fresh car is unchanged', () => {
  const track = new Track(makeTemplate('speedway'));
  const run = (hurt, seconds, input) => {
    const car = new Vehicle(); placeOnRoad(car, track, 100, 0, 0);
    Object.assign(car.hurt, hurt);
    const start = car.pos.clone ? car.pos.clone() : { x: car.pos.x, z: car.pos.z };
    for (let i = 0; i < seconds / DT; i++) { car.step(DT, input, track); car.events.length = 0; }
    return car;
  };
  const gas = { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false };
  const fresh = run({}, 6, gas), rear = run({ back: 0.8 }, 6, gas);
  assert.ok(rear.speed < fresh.speed * 0.95, `rear damage ${rear.speed.toFixed(1)} vs ${fresh.speed.toFixed(1)}`);
  assert.ok(rear.speed > fresh.speed * 0.7, 'but it limps, it does not crawl');
  const straight = (hurt) => { const c = new Vehicle(); placeOnRoad(c, track, 100, 0, 22); Object.assign(c.hurt, hurt); let yaw = 0; for (let i = 0; i < 1.5 / DT; i++) { c.step(DT, { ...gas, throttle: 0.3 }, track); c.events.length = 0; yaw += c.angVel.dot(c.ay) * DT; } return yaw; };
  const y0 = straight({}), yl = straight({ left: 0.8 }), yr = straight({ right: 0.8 });
  assert.ok(yl - y0 > 0.05 && y0 - yr > 0.05, `a hurt left side pulls left (+), a hurt right side pulls right (-): ${y0.toFixed(3)} ${yl.toFixed(3)} ${yr.toFixed(3)}`);
});

test('the derby keeps each car\'s hurt fractions in step with its health', () => {
  const track = new Track(makeTemplate('speedway'));
  const player = new Vehicle(); placeOnRoad(player, track, 100, 0, 0);
  const derby = new Derby(); derby.enabled = true; derby.damageEnabled = true; derby.start(track, player, 2, 3);
  derby.player.health.hit('back', derby.player.health.max.back * 0.5);
  derby.step(DT, null);
  assert.ok(Math.abs(player.hurt.back - 0.5) < 0.01 && player.hurt.front === 0, JSON.stringify(player.hurt));
  derby.stop();
  assert.equal(player.hurt.back, 0, 'plain racing: no damage');
});

test('damage takes things away: stall, no nitro with a wrecked rear, no drift with a wrecked front, roof costs speed, a hurt side turns less', () => {
  const track = new Track(makeTemplate('speedway'));
  const gas = { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false };
  const fresh = () => { const c = new Vehicle(); placeOnRoad(c, track, 100, 0, 0); return c; };
  const go = (c, secs, inp) => { for (let i = 0; i < secs / DT; i++) { c.step(DT, inp, track); c.events.length = 0; } return c; };
  // stalled: no throttle until restarted, then it cranks for a moment
  const st = fresh(); st.engineOff = true; go(st, 2, gas);
  assert.ok(st.speed < 0.5, `a stalled car does not move (${st.speed.toFixed(2)})`);
  st.restartEngine(); go(st, 0.5, gas); assert.ok(st.engineOff, 'still cranking');
  go(st, 3, gas); assert.ok(!st.engineOff && st.speed > 8, `drives again after the restart (${st.speed.toFixed(1)})`);
  // nitro and drift lockouts
  const nit = fresh(); nit.hurt.back = 0.8; go(nit, 1, gas); go(nit, 1, { ...gas, boost: true }); assert.ok(!nit.boosting, 'no nitro with the rear over 75% gone');
  const ok = fresh(); go(ok, 1, gas); go(ok, 0.5, { ...gas, boost: true }); assert.ok(ok.boosting, 'nitro works on a healthy car');
  const dr = fresh(); dr.hurt.front = 0.8; go(dr, 3, gas); go(dr, 0.2, { ...gas, handbrake: true }); assert.ok(!dr.handbrake, 'no drift with the front over 75% gone');
  // roof: lower top speed
  const a = go(fresh(), 14, gas), b = fresh(); b.hurt.roof = 0.8; go(b, 14, gas);
  assert.ok(b.speed < a.speed * 0.92, `roof damage lowers speed ${b.speed.toFixed(1)} vs ${a.speed.toFixed(1)}`);
  // sides: less lock towards the hurt side
  const turn = (hurt, steer) => { const c = new Vehicle(); placeOnRoad(c, track, 100, 0, 20); Object.assign(c.hurt, hurt); for (let i = 0; i < 0.6 / DT; i++) { c.step(DT, { ...gas, throttle: 0.4, steer }, track); c.events.length = 0; } return Math.abs(c.steerAngle); };
  assert.ok(turn({ left: 0.8 }, 1) < turn({}, 1) * 0.85, 'a hurt left side turns left less');
  assert.ok(turn({ right: 0.8 }, -1) < turn({}, -1) * 0.85, 'a hurt right side turns right less');
});

test('a big hit stalls the engine, a small one does not, and a rival turns the key itself', () => {
  const track = new Track(makeTemplate('speedway'));
  const player = new Vehicle(); placeOnRoad(player, track, 100, 0, 0);
  const derby = new Derby(); derby.enabled = true; derby.damageEnabled = true; derby.start(track, player, 2, 3);
  derby.time = 10; derby.player.graceUntil = 0;
  derby._damage(derby.player, 'back', derby.player.health.max.back * 0.05, null);
  assert.ok(!player.engineOff, 'a small knock is fine');
  derby._damage(derby.player, 'front', derby.player.health.max.front * 0.6, null);
  assert.ok(player.engineOff, 'a hard hit stalls it');
  assert.ok(derby.events.some((e) => e.type === 'stall' && e.isPlayer));
  const r = derby.fighters.find((f) => !f.isPlayer); r.age = 99;
  derby._damage(r, 'front', r.health.max.front * 0.4, null);
  assert.ok(r.car.engineOff, 'a rival can stall too');
  for (let i = 0; i < 8 / DT; i++) { derby.step(DT, null); player.step(DT, { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, track); r.car.step(DT, r.inp || { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, track); }
  assert.ok(!r.car.engineOff && player.engineOff, 'the rival restarted itself; you have to restart yours');
});

test('rivals honk before an impact, but only now and then', () => {
  const track = new Track(makeTemplate('speedway'));
  const player = new Vehicle(); placeOnRoad(player, track, 300, 0, 0);
  const derby = new Derby(); derby.enabled = true; derby.damageEnabled = true; derby.start(track, player, 3, 8);
  derby.time = 10;
  const r = derby.fighters.find((f) => !f.isPlayer);
  placeOnRoad(r.car, track, 285, 0, 26);                       // a rival charging up behind you
  r.car.vel.set(0, 0, 0); r.car.vel.copy(r.car.az).scale(26); r.inp = { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false };
  const honks = [];
  for (let i = 0; i < 0.6 / DT; i++) { derby.step(DT, null); for (const e of derby.events) if (e.type === 'honk') honks.push(e); derby.events.length = 0; player.step(DT, { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, track); }
  assert.ok(honks.length >= 1, 'a rival about to rear-end you honks');
  assert.ok(honks.length <= 1, 'but only once');
  // the whole field is rate limited: parked cars close by never honk
  const a2 = new Vehicle(); placeOnRoad(a2, track, 300, 0, 0);
  const d2 = new Derby(); d2.enabled = true; d2.damageEnabled = true; d2.start(track, a2, 3, 8); d2.time = 10;
  let n = 0; for (let i = 0; i < 20 / DT; i++) { d2.step(DT, null); for (const e of d2.events) if (e.type === 'honk') n++; d2.events.length = 0; }
  assert.ok(n <= 3, `a quiet field is a quiet field (${n} honks)`);
});

test('a rival that cannot turn itself round (a lost cause) is, in the end, put back on the road facing forwards', () => {
  const track = new Track(makeTemplate('speedway'));
  const player = new Vehicle(); placeOnRoad(player, track, 100, 0, 0);
  const derby = new Derby(); derby.enabled = true; derby.damageEnabled = true; derby.start(track, player, 2, 5);
  derby.time = 20;
  const r = derby.fighters.find((f) => !f.isPlayer); r.age = 99;
  r.driver.drive = () => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false });   // a driver that can't sort itself out
  placeOnRoad(r.car, track, 700, 0, 0); placeOnRoad(player, track, 680, 0, 0);             // (in plain sight of the player)
  r.car.reset(r.car.pos, { x: -r.car.az.x, y: r.car.az.y, z: -r.car.az.z, clone() { return this; } }, r.car.ay, 0);   // turn it round
  const fwd = () => { const fr = track.frameAt(track.progressAt(r.car.pos.x, r.car.pos.y, r.car.pos.z)); return r.car.az.x * fr.fx + r.car.az.z * fr.fz; };
  assert.ok(fwd() < -0.5, 'starts facing backwards: ' + fwd());
  const stop = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
  let reset = -1;
  for (let i = 0; i < 17 / DT; i++) {
    derby.step(DT, null); player.step(DT, stop, track); derby.events.length = 0;
    if (reset < 0 && fwd() > 0.5) reset = i * DT;
  }
  assert.ok(reset > 9 && reset < 15.5, `reset after 10-14 s (${reset.toFixed(2)})`);
});

test('a rival that has spun round turns itself round with a three-point turn: no teleporting', () => {
  const track = new Track(makeTemplate('speedway'));
  const player = new Vehicle(); placeOnRoad(player, track, 100, 0, 0);
  const derby = new Derby(); derby.enabled = true; derby.damageEnabled = true; derby.start(track, player, 2, 5);
  derby.time = 20;
  const r = derby.fighters.find((f) => !f.isPlayer); r.age = 99;
  placeOnRoad(r.car, track, 700, 0, 0); placeOnRoad(player, track, 680, 0, 0);
  r.car.reset(r.car.pos, { x: -r.car.az.x, y: r.car.az.y, z: -r.car.az.z, clone() { return this; } }, r.car.ay, 0);
  const fwd = () => { const fr = track.frameAt(track.progressAt(r.car.pos.x, r.car.pos.y, r.car.pos.z)); return r.car.az.x * fr.fx + r.car.az.z * fr.fz; };
  const stop = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
  let jump = 0, back = -1, px = r.car.pos.x, pz = r.car.pos.z;
  for (let i = 0; i < 12 / DT; i++) {
    derby.step(DT, null); player.step(DT, stop, track); derby.events.length = 0;
    jump = Math.max(jump, Math.hypot(r.car.pos.x - px, r.car.pos.z - pz)); px = r.car.pos.x; pz = r.car.pos.z;
    if (back < 0 && fwd() > 0.5) back = i * DT;
  }
  assert.ok(back > 0 && back < 10, `it turned round (${back})`);
  assert.ok(jump < 2, `never jumped (${jump.toFixed(2)} m in one step)`);
});

test('engine-start sound is shipped, loaded and played on restart', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  assert.ok(existsSync(new URL('../sounds/engine-start.mp3', import.meta.url)));
  assert.match(readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8'), /load\('engineStart', 'sounds\/engine-start\.mp3'\)/);
  assert.match(readFileSync(new URL('../src/engineOff.js', import.meta.url), 'utf8'), /engineStart/);
});

test('repairs: every wreck uses one, you come back until the last, then the car is scrap (game over)', () => {
  const a = arena(-300, 0, 'race'); a.derby.repairsMax = 3; a.derby.start(a.track, a.car, 0, 7, 'race'); a.derby.time = DERBY.grace + 1;
  const P = a.derby.player, overs = [];
  assert.equal(a.derby.repairs, 3);
  for (let n = 1; n <= 4; n++) {                                                // three spanners: three comebacks, and the fourth wreck is scrap
    a.derby._damage(P, 'front', 5000, null);
    assert.equal(P.wrecked, true);
    assert.equal(a.derby.repairs, Math.max(0, 3 - n));
    for (const e of a.derby.events) if (e.type === 'over') overs.push(e);
    a.derby.events.length = 0;
    if (n < 4) {
      assert.equal(a.derby.over, false, 'not over yet');
      a.derby.time = P.respawnAt + 0.01; a.derby.step(DT);                      // the repair comes through
      assert.equal(P.wrecked, false, 'repaired and back on the road');
      a.derby.time += DERBY.respawnGrace + 1;
    }
  }
  assert.equal(a.derby.over, true);
  assert.equal(overs.length, 1);
  assert.equal(overs[0].scrap, true);
});

test('repairs: no budget (or Demolition) behaves as before', () => {
  const a = arena(-300, 0, 'race');
  assert.equal(a.derby.repairsMax, Infinity);
  a.derby._damage(a.derby.player, 'front', 5000, null);
  assert.equal(a.derby.over, false);
  assert.ok(Number.isFinite(a.derby.player.respawnAt));
});

test('repairs: flying off the track costs a spanner, and the last one scraps the car', () => {
  const a = arena(-300, 0, 'race'); a.derby.repairsMax = 1; a.derby.start(a.track, a.car, 0, 7, 'race'); a.derby.time = DERBY.grace + 1;
  const P = a.derby.player, overs = [];
  assert.equal(a.derby.repairs, 1);
  a.car.pos.y = -20; a.derby.step(DT);                                          // fell off the world
  assert.equal(a.derby.repairs, 0, 'the spanner is used');
  assert.equal(a.derby.over, true, 'the 3-2-1 reset holds the game guard');
  for (let i = 0; i < 4 / DT; i++) a.derby.step(DT);                            // 3-2-1 and back on the road
  assert.equal(P.wrecked, false);
  assert.equal(a.derby.over, false);
  a.car.pos.y = -20; a.derby.events.length = 0; a.derby.step(DT);               // off again: the last repair
  for (const e of a.derby.events) if (e.type === 'over') overs.push(e);
  assert.equal(a.derby.repairs, 0);
  assert.equal(overs.length, 1); assert.equal(overs[0].scrap, true);
  for (let i = 0; i < 4 / DT; i++) a.derby.step(DT);
  assert.equal(a.derby.over, true, 'scrap stays scrap: no way back');
});

test('a rival is repaired and comes back three times; the fourth wreck is scrap and stays on the track', () => {
  const a = arena(-300, 0, 'race'); a.derby.damageEnabled = true; a.derby.count = 1;
  let f = rival(a, 40, 0); f.raceSlot = 1;
  const wreckIt = (x) => { x.health.hit('front', x.health.max.front * 10); a.derby._wreck(x, 'front'); };
  for (let n = 1; n <= DERBY.repairs; n++) {
    wreckIt(f);
    assert.equal(a.derby._replacementS.length, 1, `wreck ${n} is replaced`);
    a.derby._replacementS.length = 0;
    f = rival(a, 40, 0); f.raceSlot = 1;                 // (the replacement takes the same slot)
  }
  wreckIt(f);
  assert.equal(a.derby._replacementS.length, 0, 'the next wreck is not replaced');
  assert.equal(f.scrap, true);
  assert.equal(a.derby.count, 0);
});

test('Last One Standing is single-life: the first wreck ends your round (no spanners, no comeback)', () => {
  const a = arena(-300, 0, 'demolition'); a.derby.repairsMax = DERBY.repairsDemolition; a.derby.start(a.track, a.car, 0, 7, 'demolition'); a.derby.time = DERBY.grace + 1;
  assert.equal(DERBY.repairsDemolition, 0);
  const P = a.derby.player;
  a.derby._damage(P, 'front', 5000, null);
  assert.equal(a.derby.over, true, 'first wreck: out');
  assert.ok(a.derby.events.some((e) => e.type === 'over'));
});

test('a rival that was wrecked comes back behind its wreck - never ahead of where it died, or ahead of a player who is past it', () => {
  const track = new Track(makeTemplate('speedway'));
  const player = new Vehicle();
  placeOnRoad(player, track, 600, 0, 0);
  const derby = new Derby(); derby.start(track, player, 4, 5);
  const L = track.length, ps = track.progressAt(player.pos.x, player.pos.y, player.pos.z);
  for (const behind of [15, 40, 90]) {
    derby._replacementS.length = 0;
    const wreckS = ((ps - behind) % L + L) % L;                       // the wreck is `behind` metres behind the player
    derby._replacementS.push({ s: wreckS, raceSlot: 2 });
    const f = derby._spawn();
    assert.ok(f, 'spawned');
    let d = track.progressAt(f.car.pos.x, f.car.pos.y, f.car.pos.z) - ps; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
    assert.ok(d < -behind + 1, `a wreck ${behind} m behind the player came back ${d.toFixed(0)} m from the player: it must be behind the wreck`);
    derby._remove(f);
  }
});

test('Demolition: rivals hitting each other take only a share of the damage, so you get to them first', () => {
  const src = readFileSync(new URL('../src/derby.js', import.meta.url), 'utf8');
  assert.ok(DERBY.rivalClash > 0 && DERBY.rivalClash < 1);
  assert.match(src, /crashDamage\(H\.mu, H\.closing\) \* \(this\.demolition && !a\.isPlayer && !b\.isPlayer \? DERBY\.rivalClash : 1\)/);
});

test('Demolition Day: a home button starts the Bed Pan with 8 rivals, each a different vehicle, whatever the options say', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(html, /<button id="btn-demo"[^>]*>Demolition Day <small>Crash, bang, wallop what a picture!<\/small>/);
  assert.ok(html.indexOf('id="btn-palace"') < html.indexOf('id="btn-demo"') && html.indexOf('id="btn-demo"') < html.indexOf('id="btn-multiplayer-top"'), 'below Racing at the Palace');
  assert.match(css, /#menu #btn-demo \{ background: #9f5212/);
  assert.match(main, /const demoDef = \(\) => \{ const d = makeTemplate\('oval'\); d\.demoDay = true; return d; \}/);
  assert.match(main, /\$\('btn-demo'\)\.onclick = \(\) => homePick\('btn-demo', 'Demolition Day', demoDef, startDriving\)/);
  assert.match(main, /demoDay \? 8 : opts\.rivals \* 2/);
  assert.match(main, /derby\.enabled = !net && \(\(!testDrive && \(opts\.rivals > 0 \|\| demoDay\)\) \|\| solo\)/);
});

test('Demolition Day: rivals are tougher and drive at full skill; every other game is untouched', () => {
  const track = new Track(makeTemplate('oval')), player = new Vehicle();
  const run = (brutal) => {
    const d = new Derby(); d.enabled = true; d.brutal = brutal; d.start(track, player, 3, 7, 'demolition');
    d.time = 10; const f = d.rivals[0]; f.age = 10;
    d._damage(f, 'front', 20, null);
    return f.health.hp.front;
  };
  assert.ok(DERBY.brutalArmour > 0 && DERBY.brutalArmour < 1);
  assert.ok(run(true) > run(false), 'the same hit costs a brutal rival less');
});

test('no spanners in the racing games: one wreck ends the race (and shows no scrap message)', () => {
  const a = arena(-300, 0, 'race'); a.derby.repairsMax = 0; a.derby.start(a.track, a.car, 0, 7, 'race'); a.derby.time = DERBY.grace + 1;
  a.derby._damage(a.derby.player, 'front', 5000, null);
  assert.equal(a.derby.over, true);
  assert.ok(a.derby.events.some((e) => e.type === 'over' && !e.scrap));
});

test('coming back after an off-track 3-2-1 keeps your damage exactly as it was (no repair)', () => {
  const src = readFileSync(new URL('../src/derbyOffTrackRecovery.js', import.meta.url), 'utf8');
  const fin = src.slice(src.indexOf('function finishPlayerReset'), src.indexOf('function stepPlayerRecovery'));
  assert.ok(!/new Health/.test(fin) && !/repaired/.test(fin));
});
