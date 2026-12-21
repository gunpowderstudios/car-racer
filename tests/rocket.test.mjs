// The rocket (L): three a game, straight ahead, blows up a vehicle it reaches.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Missiles, MISSILE } from '../src/missile.js';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ahead = { x: 0, y: 0, z: 1 };

test('three rockets a game, then none; reset gives them back', () => {
  const m = new Missiles();
  assert.ok(m.fire({ x: 0, y: 0, z: 0 }, ahead) && m.fire({ x: 0, y: 0, z: 0 }, ahead) && m.fire({ x: 0, y: 0, z: 0 }, ahead));
  assert.equal(m.fire({ x: 0, y: 0, z: 0 }, ahead), false); assert.equal(m.ammo, 0);
  m.reset(); assert.equal(m.ammo, 3); assert.equal(m.shots.length, 0);
});
test('a takedown gives one rocket back, never more than three', () => {
  const m = new Missiles(); assert.equal(m.give(), false, 'full already');
  m.fire({ x: 0, y: 0, z: 0 }, ahead); m.fire({ x: 0, y: 0, z: 0 }, ahead); assert.equal(m.ammo, 1);
  assert.ok(m.give()); assert.ok(m.give()); assert.equal(m.give(), false); assert.equal(m.ammo, 3);
  const main = read('src/main.js');
  assert.match(main, /e\.kind === 'takedown' && missiles\.give\(\)/);
  assert.match(main, /lastHit = \{ by: derby\.player\.id, t: derby\.time \}; derby\.blowUp/);
});
test('it flies straight and hits a car in its path, once', () => {
  const m = new Missiles(); m.fire({ x: 0, y: 0, z: 0 }, ahead);
  const car = { key: 'c', x: 0.8, y: 0.6, z: 60 }; let hit = null;
  for (let i = 0; i < 100 && !hit; i++) { const r = m.update(0.016, [car]); if (r.length) hit = r[0]; }
  assert.ok(hit && hit.hit === car, 'hit the car'); assert.equal(m.shots.length, 0);
  assert.ok(hit.z < 63 && hit.z > 55, 'near the car: ' + hit.z);
});
test('it misses a car off to the side or behind, and fizzles out at the end of its range', () => {
  const m = new Missiles(); m.fire({ x: 0, y: 0, z: 0 }, ahead);
  let end = null; for (let i = 0; i < 400 && !end; i++) { const r = m.update(0.016, [{ key: 'side', x: 12, y: 0.6, z: 50 }, { key: 'back', x: 0, y: 0.6, z: -20 }]); if (r.length) end = r[0]; }
  assert.ok(end && end.hit === null, 'no hit'); assert.ok(end.z > MISSILE.speed * MISSILE.life * 0.9, 'flew its full range');
});
test('it can hit a car passing through a fast frame (no tunnelling)', () => {
  const m = new Missiles(); m.fire({ x: 0, y: 0, z: 0 }, ahead);
  const r = m.update(0.2, [{ key: 'c', x: 0, y: 0.6, z: 12 }]);
  assert.equal(r[0]?.hit?.key, 'c');
});
test('wired up: L key, the recording, sound, ammo line, and the camera keeps R', () => {
  assert.match(read('src/input.js'), /rocket: onRocket/); assert.match(read('src/keymap.js'), /\['rocket', 'Fire a rocket', \['KeyL'\]\]/);
  assert.match(read('src/main.js'), /onRocket: \(\) => fireRocket\(\)/);
  assert.match(read('src/main.js'), /derby\.blowUp\(d\.hit\.key\)/);
  assert.match(read('src/main.js'), /rocketsReset\(\);/);
  assert.match(read('src/audio.js'), /missileBoom/);
  assert.ok(existsSync(new URL('../sounds/missile-boom.mp3', import.meta.url)));
  assert.match(read('index.html'), /id="lap-rockets"/);
  assert.match(read('src/cameraOrbit.js'), /e\.key !== 'r'/);
});

test('the replay remembers rockets in flight and shows them again', async () => {
  const { ReplayRecorder, ReplayPlayer } = await import('../src/replay.js');
  const car = (x) => [{ id: 'p', isPlayer: true, x, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 }];
  const rk = (z) => Float32Array.from([0, 1, z, 0, 0, 1]);
  const rec = new ReplayRecorder();
  rec.record(0, car(0)); rec.record(0.1, car(1), undefined, false, undefined, undefined, undefined, undefined, rk(10)); rec.record(0.2, car(2), undefined, false, undefined, undefined, undefined, undefined, rk(18)); rec.record(0.3, car(3));
  const p = new ReplayPlayer(rec);
  assert.equal(p.rocketsAt(0.0), null, 'none before the launch'); assert.equal(p.rocketsAt(0.3), null, 'none after it has gone off');
  const r = p.rocketsAt(0.15); assert.equal(r.A[2], 10); assert.equal(r.B[2], 18); assert.ok(r.k > 0.4 && r.k < 0.6);
  const m = read('src/main.js');
  assert.match(m, /function replayRockets\(R\)/); assert.match(m, /replayBits\(R\); replayRockets\(R\);/);
  assert.match(m, /kind: 'rocket'/); assert.match(m, /else if \(e\.kind === 'rocket'\) sound\.rocket\(dist\)/);
});
