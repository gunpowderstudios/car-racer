import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ReplayRecorder, ReplayPlayer } from '../src/replay.js';

const car = (x) => [{ id: 'p', hue: 0, isPlayer: true, x, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, steer: 0, spin: [0, 0, 0, 0], health: 1, wrecked: false, van: null }];
const bar = (alive, x, fuse = -1) => Float32Array.from([alive, fuse, x, 0.5, 0, 0, 0, 0, 1]);

test('the replay remembers the barrels: standing, blown up, and where they rolled', () => {
  const rec = new ReplayRecorder();
  rec.record(0, car(0), undefined, false, undefined, bar(1, 10), 0);
  rec.record(0.1, car(1), undefined, false, undefined, bar(1, 12, 0.3), 0.1);
  rec.record(0.2, car(2), undefined, false, undefined, bar(0, 12), 0.2);
  const p = new ReplayPlayer(rec);
  let b = p.barrelsAt(0.0); assert.equal(b.A[0], 1); assert.equal(b.A[2], 10);
  b = p.barrelsAt(0.05); assert.ok(b.k > 0.4 && b.k < 0.6, 'between two notes: ' + b.k); assert.equal(b.B[2], 12);
  b = p.barrelsAt(0.2); assert.equal(b.A[0], 0, 'gone after the blast');
  assert.ok(Math.abs(p.pitClockAt(0.05) - 0.05) < 1e-6, 'the fire pit clock follows the replay');
});

test('a replay with no barrels asks for none, and an unchanged set is stored once', () => {
  const rec = new ReplayRecorder(), same = bar(1, 5);
  rec.record(0, car(0)); rec.record(0.1, car(1));
  const p = new ReplayPlayer(rec);
  assert.equal(p.barrelsAt(0.05), null); assert.equal(p.pitClockAt(0.05), null);
  const r2 = new ReplayRecorder(); r2.record(0, car(0), undefined, false, undefined, same); r2.record(0.1, car(1), undefined, false, undefined, same);
  assert.strictEqual(r2.frames[0].b, r2.frames[1].b);
});

test('the game notes the barrels and fire pits while you drive, shows them in the replay and puts them back afterwards', () => {
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(m, /rolls, bars, firePits\.pits\.length \? firePits\.t : undefined, scrap, rocketNotes\(\)\)/);
  assert.match(m, /replayTrackProps\(replay\(\)\.state\);\n\s+propsView\.update\(props, true\)/);
  assert.match(m, /resyncLive\(\) \{[^\n]*\n\s+replayPropsDone\(\);/);
});

test('the replay remembers the scrap flying off blown barrels', () => {
  const rec = new ReplayRecorder();
  const bit = (x, life) => Float32Array.from([3, x, 1, 0, 0, 0, 0, 1, life, 0.3, 0.04, 0.2]);
  rec.record(0, car(0)); rec.record(0.1, car(1), undefined, false, undefined, undefined, undefined, bit(5, 1)); rec.record(0.2, car(2), undefined, false, undefined, undefined, undefined, bit(7, 0.8));
  const p = new ReplayPlayer(rec);
  assert.equal(p.bitsAt(0.0), null, 'none before the blast');
  const b = p.bitsAt(0.15); assert.equal(b.A[1], 5); assert.equal(b.B[1], 7); assert.ok(b.k > 0.4 && b.k < 0.6);
});

test('skid and scorch marks are logged with the time they were laid, and the replay shows them as they appeared; crash debris, fire, smoke, boost flames and sparks are played again', () => {
  const fxs = readFileSync(new URL('../src/effects.js', import.meta.url), 'utf8');
  assert.equal((fxs.match(/this\.log\.push\(\{ t: this\.clock\(\)/g) || []).length, 2);
  assert.match(fxs, /show\(t\) \{/);
  const m = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(m, /skid\.clock = scorch\.clock = \(\) => simTime/);
  assert.match(m, /skid\.replay\.show\(R\.t\); scorch\.replay\.show\(R\.t\);\n\s+replayBits\(R\);/);
  assert.match(m, /skid\.replay\.end\(\); scorch\.replay\.end\(\);/);
  assert.match(m, /cars\(ents, R, dt\) \{ replayCarFx\(ents, R, dt\); \}/);
  for (const w of ['particles.burn(', 'particles.flame(', 'particles.spark(', 'particles.puff(']) assert.ok(m.slice(m.indexOf('function replayCarFx')).includes(w), w);
  assert.match(m, /crashDebris\(e\.x, e\.y, e\.z, e\.speed, rivalPaint\(\)\);/);
  assert.match(readFileSync(new URL('../src/replayMode.js', import.meta.url), 'utf8'), /d\.fx\.cars\?\.\(ents, R, dt \* SPEEDS\[R\.speed\]\)/);
});
