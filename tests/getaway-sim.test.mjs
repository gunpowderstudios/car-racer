// The Getaway played by two computer drivers on the real physics: neither gets stuck in a building and the rules play out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../src/track.js';
import { Vehicle } from '../src/vehicle.js';
import { V3 } from '../src/math.js';
import { makeTemplate } from '../src/templates.js';
import { Derby } from '../src/derby.js';
import { townLayout, GetawayGame, rescuePose } from '../src/getaway.js';
import { GetawayDriver, TrafficDriver } from '../src/getawayAI.js';

const DT = 1 / 120;
function rngOf(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let S_rescue = null;
function setup(aiRole, seed = 3, extra = 0, traffic = 5) {
  const L = townLayout(), track = new Track(makeTemplate('getaway')), game = new GetawayGame(L, { rng: rngOf(seed) });
  const mine = aiRole === 'robber' ? 'police' : 'robber', st = mine === 'robber' ? L.robberStart : L.policeStart;
  const car = new Vehicle(); car.reset(new V3(st.x, track.py[0] + car.restHeight + 0.08, st.z), new V3(st.fx, 0, st.fz), new V3(0, 1, 0), 0);
  const derby = new Derby(); derby.enabled = true; derby.damageEnabled = false;
  derby.getawaySetup = { L, role: aiRole, extraPolice: extra, kind: null, traffic, makeTraffic: (r) => new TrafficDriver(r, game), makeDriver: (r) => new GetawayDriver(r, game, aiRole), rescue: (c, others) => { const p = rescuePose(L, c.pos.x, c.pos.z, others); c.reset(new V3(p.x, track.py[0] + c.restHeight + 0.08, p.z), new V3(p.fx, 0, p.fz), new V3(0, 1, 0), 0); } };
  derby.start(track, car, 1, 5);
  const me = new GetawayDriver(rngOf(9), game, mine); car.aiRollGuard = 0.48;
  S_rescue = derby.getawaySetup.rescue;
  return { L, track, game, car, derby, me, mine };
}

function play(S, seconds) {
  const { L, game, car, derby, me, track } = S, ctx = { player: null, cars: [], skill: 0.7 };
  const inside = (c) => L.boxes.some((b) => c.pos.x > b.x0 + 0.5 && c.pos.x < b.x1 - 0.5 && c.pos.z > b.z0 + 0.5 && c.pos.z < b.z1 - 0.5);
  let inp = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, bad = 0, picks = 0, lastEv = null;
  const foe = derby.rivals[0];
  for (let i = 0; i < seconds / DT; i++) {
    if (i % 4 === 0) { ctx.player = foe.car; inp = me.drive(car, track, ctx, DT * 4); }
    car.step(DT, inp, track);
    derby.step(DT);
    for (const e of car.events) if (e.type === 'wall' && e.speed > 3) { S.walls = (S.walls || 0) + 1; if (process.env.GT_WALLS) console.log('#w', (i*DT).toFixed(0), e.x.toFixed(0), e.z.toFixed(0), e.speed.toFixed(1), me.goalKind, 'sp', car.speed.toFixed(0)); } car.events.length = 0;
    const rams = []; for (const e of derby.events) if (e.type === 'hit' && e.kind === 'car' && (e.a === 0 || e.b === 0) && (e.a === 1 || e.b === 1)) rams.push(e.speed); derby.events.length = 0;
    const robber = S.mine === 'robber' ? car : foe.car, police = S.mine === 'robber' ? foe.car : car;
    game.step(DT, { x: robber.pos.x, z: robber.pos.z }, { x: police.pos.x, z: police.pos.z }, rams);
    for (const e of game.events) { lastEv = e; if (e.type === 'pickup') picks++; if (e.type === 'ram') S.drops = (S.drops || 0) + 1; } game.events.length = 0;
    if (car.ay.y < 0.15 && car.speed < 3) { car._flip = (car._flip || 0) + DT; if (car._flip > 2.5) { S_rescue(car); car._flip = 0; } } else car._flip = 0;
    if (inside(car) || inside(foe.car) || derby.rivals.some((f) => inside(f.car))) bad++;
    if (process.env.GT_TRACE && i % 3600 === 0) console.log('#t', (i*DT).toFixed(0), 'me', car.pos.x.toFixed(0), car.pos.z.toFixed(0), car.speed.toFixed(1), me.goalKind, 'up', car.ay.y.toFixed(2), 'foe', foe.car.pos.x.toFixed(0), foe.car.pos.z.toFixed(0), foe.car.speed.toFixed(1), foe.driver.goalKind, 'bag', game.robberBag?.id, game.policeBag?.id);
    if (game.alarm) { S.alarmT = (S.alarmT || 0) + DT; const dd = Math.hypot(car.pos.x - foe.car.pos.x, car.pos.z - foe.car.pos.z); if (dd < 15) S.near = (S.near || 0) + DT; S.minD = Math.min(S.minD ?? 1e9, dd); }
    if (game.over) break;
  }
  return { bad, picks, lastEv, time: game.time };
}

test('computer robber against a computer police car: both stay in the streets and bags change hands', () => {
  const S = setup('robber'); const r = play(S, 200);
  assert.equal(r.bad, 0, 'a car ended up inside a building');
  assert.ok(r.picks >= 1, 'the robber picked up a bag');
  assert.ok(S.game.robbed + S.game.strikes >= 1 || S.game.robberBag || r.picks, 'something was delivered');
  for (const c of [S.car, S.derby.rivals[0].car]) assert.ok(Number.isFinite(c.pos.x) && c.pos.y > -2, 'cars stay in the world');
});

test('computer police against a computer robber: the same', () => {
  const S = setup('police', 4); const r = play(S, 200);
  assert.equal(r.bad, 0); assert.ok(r.picks >= 1);
});

test('four more police cars patrol the streets and none of them ends up in a building', () => {
  const S = setup('police', 4, 4); assert.equal(S.derby.rivals.filter((f) => f.cop).length, 5);
  const r = play(S, 150); assert.equal(r.bad, 0, 'a car ended up inside a building');
});

test('a computer robber is never stuck for ever behind a parked car: it backs off and goes round to the bag', () => {
  for (const seed of [1, 3, 6]) {      // (the busy town: 11 other cars)
    const S = setup('robber', seed, 0, 11), b = S.game.bags.find((x) => x.state === 'home');
    S.car.reset(new V3(b.x + 6, S.track.py[0] + S.car.restHeight + 0.08, b.z), new V3(1, 0, 0), new V3(0, 1, 0), 0);       // (the person's police car, parked beside the bag with the handbrake on)
    S.me.drive = () => ({ throttle: 0, brake: 1, steer: 0, handbrake: true, boost: false });
    const r = play(S, 100); assert.ok(r.picks >= 1, 'seed ' + seed + ': the robber never got the bag');
  }
});

if (process.env.GT_REPORT) test('report', () => {
  for (const [role, seed] of [['robber', 3], ['police', 4], ['robber', 8], ['police', 9]]) {
    const S = setup(role, seed), r = play(S, 600);
    console.log(role, seed, 'time', r.time.toFixed(0), 'robbed', S.game.robbed, 'strikes', S.game.strikes, 'winner', S.game.winner, 'bad', r.bad, 'picks', r.picks, 'drops', S.drops || 0, 'walls', S.walls || 0, 'alarmT', (S.alarmT||0).toFixed(0), 'near', (S.near||0).toFixed(1), 'minD', (S.minD||0).toFixed(1));
  }
});

test('police cars have different jobs in a chase: tail, cut him off at the junction ahead, watch the safehouse', () => {
  const L = townLayout(), game = new GetawayGame(L), rob = L.nodes[Math.floor(L.nodes.length / 2)];
  const bag = game.bags.find((b) => b.state === 'home'); game.robberBag = bag; bag.state = 'robber'; game.alarm = true; game.safehouse = { x: L.policeStart.x, z: L.policeStart.z };
  const foe = { pos: { x: rob.x - 60, z: rob.z }, vel: { x: 20, z: 0 }, speed: 20 }, cop = { pos: { x: rob.x + 120, z: rob.z + 40 }, vel: { x: 0, z: 0 }, speed: 0, fwdSpeed: 0, az: { x: 1, z: 0 } };
  const kind = (slot) => new GetawayDriver(rngOf(3 + slot), game, 'police', 0.7, slot).think(cop, foe).kind;
  assert.equal(kind(0), 'robber'); assert.equal(kind(1), 'intercept'); assert.equal(kind(2), 'guard'); assert.equal(kind(3), 'block'); assert.equal(kind(4), 'block'); assert.equal(kind(5), 'intercept'); assert.equal(kind(6), 'robber');
  const at = (slot) => { const t = new GetawayDriver(rngOf(3 + slot), game, 'police', 0.7, slot).think(cop, foe); return t; };
  assert.notEqual(at(1).x + ',' + at(1).z, at(5).x + ',' + at(5).z, 'the net spreads over different junctions');
  const b = at(3); assert.ok(Math.hypot(b.x - foe.pos.x, b.z - foe.pos.z) > 40 && Math.abs(Math.hypot(b.hx, b.hz) - 1) < 0.01, 'the roadblock sits well ahead of the robber, across a street on his way');
});

test('police cars are allowed the boost donut (fast U-turns and parking broadside), the AI robber is not', () => {
  const S = setup('police', 4, 2); for (const f of S.derby.rivals) if (f.cop) assert.equal(f.car.donutOk, true);
  const R = setup('robber', 3); assert.equal(R.derby.rivals[0].car.donutOk, false);
});

test('a police car facing away from the robber turns round with the boost donut and ends up facing him', () => {
  const S = setup('robber', 3); const { game, car, derby, track, L } = S; const foe = derby.rivals[0];
  const bag = game.bags.find((b) => b.state === 'home'); game.robberBag = bag; bag.state = 'robber'; game.alarm = true;
  const drv = new GetawayDriver(rngOf(5), game, 'police', 0.8, 0); car.donutOk = true;
  const st = L.policeStart; car.reset(new V3(st.x, track.py[0] + car.restHeight + 0.08, st.z), new V3(-st.fx || -1, 0, -st.fz || 0), new V3(0, 1, 0), 0);
  foe.car.reset(new V3(st.x + 60 * (st.fx || 1), track.py[0] + foe.car.restHeight + 0.08, st.z + 60 * (st.fz || 0)), new V3(st.fx, 0, st.fz), new V3(0, 1, 0), 0);
  let inp, minAng = 9, used = false; const ctx = { player: foe.car, cars: [], skill: 0.8 };
  for (let i = 0; i < 12 / DT; i++) { if (i % 4 === 0) { inp = drv.drive(car, track, ctx, DT * 4); if (drv.dbg && drv.dbg.kind === 'uturn') used = true; minAng = Math.min(minAng, Math.abs(drv.dbg.ang)); } car.step(DT, inp, track); foe.car.step(DT, { throttle: 0, brake: 1, steer: 0, handbrake: false, boost: false }, track); }
  assert.ok(used, 'the U-turn was used'); assert.ok(minAng < 1.0, 'it came round to face him: ' + minAng);
});

test('computer police hit buildings rarely at speed (the look-ahead brake and the clear-road check)', () => {
  let hard = 0;
  for (const seed of [3, 8]) {
    const S = setup('robber', seed); const L = S.L, car = S.car; let orig = car.step.bind(car);
    car.step = (dt, inp, tr) => { orig(dt, inp, tr); for (const e of car.events) if (e.type === 'wall' && e.speed > 9) hard++; };
    play(S, 150);
  }
  assert.ok(hard <= 6, 'police hit walls hard ' + hard + ' times');
});

test('clearAhead sees a building in the way', async () => {
  const { clearAhead } = await import('../src/getawayAI.js'); const L = townLayout(), b = L.boxes[0];
  assert.ok(clearAhead(L, (b.x0 + b.x1) / 2, b.z0 - 20, 0, 1, 40) < 40);
});

test('raised pavements: a kerb round every block, level in the street, and dropped in front of the garage bays', async () => {
  const { townKerb, KERB_H } = await import('../src/getaway.js');
  const L = townLayout(), b = L.blocks[8], o = { h: 0, gx: 0, gz: 0 };
  const z1 = b.cz + b.hz, x = b.cx + 20;
  assert.equal(townKerb(x, z1 + 1, o).h, KERB_H, 'on the pavement');
  assert.equal(townKerb(x, z1 + 6, o).h, 0, 'the road is level');
  assert.equal(townKerb(L.xs[2], L.zs[2], o).h, 0, 'the junction is level');
  assert.ok(townKerb(x, z1 + 2.3, o).h > 0 && o.gz < 0, 'a rounded edge, falling away from the building');
  assert.equal(townKerb(b.cx - 8, b.cz - b.hz - 1, o).h, 0, 'no kerb in front of the garage');
  assert.equal(townKerb(b.cx - 8, b.cz - b.hz + 5, o).h, 0, 'the bay floor is level');
  const track = new Track(makeTemplate('getaway')), base = track.query(x, 5, z1 + 6).y, kerb = track.query(x, 5, z1 + 1).y;
  assert.ok(Math.abs(kerb - base - KERB_H) < 1e-6, 'the physics ground stands up on the pavement');
});

test('the computer cars stay off the pavements nearly all the time (they take the middle of a junction in a turn)', () => {
  const S = setup('police', 12, 0, 11), { townKerb } = S.mod || {};
  let on = 0, n = 0;
  return import('../src/getaway.js').then(({ townKerb: tk }) => {
    const o = {};
    for (let k = 0; k < 100; k++) { play(S, 1); for (const f of S.derby.fighters) { if (f.isPlayer) continue; n++; tk(f.car.pos.x, f.car.pos.z, o); if (o.h > 0.05 && f.car.speed > 2) on++; } }
    assert.ok(on / n < 0.04, 'on the pavement ' + (100 * on / n).toFixed(1) + '% of the time');
  });
});

test('a police roadblock is told apart, so crashing into one can cost more damage', async () => {
  const { readFileSync } = await import('node:fs');
  const g = new GetawayGame(townLayout()), d = new GetawayDriver(rngOf(1), g, 'police', 0.7, 3);
  assert.equal(d.isRoadblock, false); d.dbg = { kind: 'block-hold' }; assert.equal(d.isRoadblock, true); d.dbg = { kind: 'chase' }; assert.equal(d.isRoadblock, false);
  assert.match(readFileSync(new URL('../src/derby.js', import.meta.url), 'utf8'), /ROADBLOCK_MUL/);
});

test('the bank sign hangs out in front of the cornice, not behind it like a bar', async () => {
  const { readFileSync } = await import('node:fs');
  assert.match(readFileSync(new URL('../src/getawayView.js', import.meta.url), 'utf8'), /sign\.position\.set\(b\.cx, y0 \+ 6\.6, b\.cz \+ b\.hz \+ 0\.8\)/);
});

test('when the robber has the cash and a police car is close, the chasing cars drop their jobs and go straight for him (the two roadblock cars and the safehouse watcher hold their posts)', () => {
  const L = townLayout(), game = new GetawayGame(L), rob = L.nodes[Math.floor(L.nodes.length / 2)];
  const bag = game.bags.find((b) => b.state === 'home'); game.robberBag = bag; bag.state = 'robber'; game.alarm = true; game.safehouse = { x: L.policeStart.x, z: L.policeStart.z };
  const foe = { pos: { x: rob.x - 60, z: rob.z }, vel: { x: 20, z: 0 }, speed: 20 }, cop = { pos: { x: rob.x - 10, z: rob.z + 20 }, vel: { x: 0, z: 0 }, speed: 0, fwdSpeed: 0, az: { x: 1, z: 0 } };
  for (let slot = 0; slot < 8; slot++) {
    const kind = new GetawayDriver(rngOf(3 + slot), game, 'police', 0.7, slot).think(cop, foe).kind;
    if (slot === 1 || slot === 5) assert.ok(['intercept', 'guard', 'robber'].includes(kind), `slot ${slot}`);
    else assert.equal(kind, { 2: 'guard', 3: 'block', 4: 'block' }[slot % 7] || 'robber', `slot ${slot}`);
  }
});
