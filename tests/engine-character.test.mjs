// Every car has its own engine voice, and engines get louder with road speed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.window = globalThis.window || {};
const { Sound, ENGINE_CHAR } = await import('../src/audio.js');

function make(id) {
  const calls = [];
  const param = (tag) => ({ value: 0, setTargetAtTime(v) { calls.push([tag, v]); }, setValueAtTime() {} });
  const node = (extra = {}) => { const n = { connect: () => n, disconnect() {}, ...extra }; return n; };
  const s = new Sound();
  s.ctx = { currentTime: 0, createBufferSource: () => node({ playbackRate: param('rate'), start() {}, stop() {} }), createGain: () => node({ gain: param('gain') }) };
  s.sfx = {}; s.buf = { engine: {}, electric: {}, milkBottles: {} };
  s.setEngineKind(id); s.engine = s._engineLoop(); s.ready = true;
  const read = (rpm, speed, throttle = 1) => { calls.length = 0; s.update({ rpm, speed, gear: 3, onGround: true, brk: 0, skidLevel: 0 }, throttle, true);
    return { rate: calls.find((c) => c[0] === 'rate')[1], gain: calls.find((c) => c[0] === 'gain')[1] }; };
  return { s, read };
}

test('every car in the gallery has an engine voice', () => {
  const ids = [...readFileSync(new URL('../src/vehicleChoice.js', import.meta.url), 'utf8').matchAll(/^\s*(?:\{\s*)?id: '([^']+)'/gm)].map((m) => m[1]);
  assert.ok(ids.length >= 20);
  assert.deepEqual(ids.filter((i) => !ENGINE_CHAR[i]), []);
  for (const [id, c] of Object.entries(ENGINE_CHAR)) assert.ok(c.pitch >= 0.5 && c.pitch <= 1.3 && c.gain >= 0.7 && c.gain <= 1.2, id);
});

test('small buzzy engines sound higher than big V8s and diesels at the same revs', () => {
  const at = (id) => make(id).read(4000, 15).rate;
  assert.ok(at('mini') > at('escort') && at('escort') > at('v8-pilot') && at('v8-pilot') > at('bus'));
  assert.ok(at('hillman-imp') > at('jaguar-mk2'));
});

test('the same engine is louder at speed than at a crawl, and coasting is quieter than full throttle', () => {
  for (const id of ['escort', 'mini', 'bus', 'car']) {
    const { read } = make(id);
    const slow = read(3500, 4).gain, fast = read(3500, 30).gain, coast = read(3500, 30, 0).gain;
    assert.ok(fast > slow + 0.1, `${id}: ${slow} -> ${fast}`);
    assert.ok(coast < fast, `${id} coasting`);
    assert.ok(read(7000, 40).gain <= 1, `${id} never above full volume`);
  }
});

test('the milk float keeps its own electric voice (unchanged pitch range)', () => {
  const { read } = make('milk-float');
  assert.ok(read(900, 0).rate < 0.75 && read(6900, 19).rate > 1.2);
});

import { existsSync } from 'node:fs';
const { ENGINE_LOOPS } = await import('../src/audio.js');

function makeOwn(id) {
  const m = make(id);
  m.s.buf.engineOwn = { id, buffer: { n: 'own-' + id } };       // (as if _loadOwn had fetched it)
  m.s.engine = m.s._engineLoop();
  return m;
}

test('Mr Muscle (the Dodge) and the bus play their own recordings; every other car the shared one', () => {
  for (const id of ['car', 'bus']) { const { s } = makeOwn(id); assert.equal(s.engine.src.buffer.n, 'own-' + id); assert.ok(s.engine.own); }
  const { s } = make('escort'); assert.ok(!s.engine.own);
  const o = make('mini'); o.s.buf.engineOwn = { id: 'car', buffer: { n: 'own-car' } }; o.s.engine = o.s._engineLoop(); assert.ok(!o.s.engine.own, 'a recording loaded for one car is never used by another');
});

test('an own recording plays slow at idle and faster as the revs climb, with its own pitch (not the shared-loop voice)', () => {
  for (const id of ['car', 'bus']) {
    const { read } = makeOwn(id), L = ENGINE_LOOPS[id];
    assert.ok(Math.abs(read(900, 0).rate - L.idle) < 1e-9, id + ' idle');
    assert.ok(Math.abs(read(6900, 30).rate - L.top) < 1e-9, id + ' top');
    const mid = read(3900, 15).rate; assert.ok(mid > L.idle && mid < L.top);
  }
});

test('the own-engine files ship as Ogg with an MP3 for older Safari, and the game loads them', () => {
  for (const [id, L] of Object.entries(ENGINE_LOOPS)) for (const u of L.url) assert.ok(existsSync(new URL('../' + u, import.meta.url)), id + ' ' + u);
  assert.deepEqual(Object.keys(ENGINE_LOOPS).filter((i) => !ENGINE_CHAR[i]), []);
});
