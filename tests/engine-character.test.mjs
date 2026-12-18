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
