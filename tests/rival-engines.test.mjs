// Other cars' engines are heard as they come near: nearest few only, louder when closer, silent when far or muted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.window = globalThis.window || {};
const { Sound } = await import('../src/audio.js');

function make() {
  const s = new Sound(), voices = [];
  const param = () => ({ value: 0, last: null, setTargetAtTime(v) { this.last = v; } });
  s.ctx = { currentTime: 0, createBufferSource: () => { const n = { playbackRate: param(), connect: () => n, start() {} }; return n; }, createGain: () => { const g = { gain: param(), connect: () => g }; voices.push(g); return g; } };
  s.sfx = {}; s.buf = { engine: { n: 'petrol' } }; s.ready = true; return { s, voices };
}
const at = (key, x, rpm = 5000) => ({ key, id: null, x, z: 0, rpm });

test('only the nearest three cars within range get an engine voice, and nearer is louder', () => {
  const { s, voices } = make();
  s.rivalEngines([at('a', 10), at('b', 20), at('c', 30), at('d', 40), at('far', 500)], 0, 0);
  assert.equal(s._rv.length, 3);
  const g = s._rv.map((v) => v.e.gain.gain.last);
  assert.ok(g[0] > g[1] && g[1] > g[2] && g[2] > 0, g.join());
  assert.deepEqual(s._rv.map((v) => v.key), ['a', 'b', 'c']);
});
test('a car that drives away goes quiet, and muting silences everyone', () => {
  const { s } = make();
  s.rivalEngines([at('a', 10)], 0, 0); assert.ok(s._rv[0].e.gain.gain.last > 0);
  s.rivalEngines([at('a', 200)], 0, 0); assert.equal(s._rv[0].e.gain.gain.last, 0);
  s.rivalEngines([at('a', 10)], 0, 0, 0); assert.equal(s._rv[0].e.gain.gain.last, 0);
});
test('a car keeps its voice, and a pass-by lowers the pitch as it goes away', () => {
  const { s } = make();
  s.rivalEngines([at('a', 10)], 0, 0, 1, 0.1); const near = s._rv[0].e.src.playbackRate.last;
  s.rivalEngines([at('a', 14)], 0, 0, 1, 0.1); const away = s._rv[0].e.src.playbackRate.last;
  assert.equal(s._rv.length, 1); assert.ok(away < near, `${away} < ${near}`);
});
test('the race loop feeds them (not online)', () => {
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /if \(!net\) sound\.rivalEngines\(/);
});
