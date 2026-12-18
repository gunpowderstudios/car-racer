// The Gold Top (milk float) has an electric engine sound: a hum when stopped, a whine that rises with speed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.window = globalThis.window || {};
const { Sound } = await import('../src/audio.js');

function fakeCtx() {
  const calls = [];
  const param = (tag) => ({ value: 0, setTargetAtTime(v) { calls.push([tag, v]); } });
  const node = (extra = {}) => { const n = { connect: () => n, disconnect() {}, ...extra }; return n; };
  return { calls, ctx: { currentTime: 0, createBufferSource: () => node({ playbackRate: param('rate'), start() {}, stop() { calls.push(['stop']); } }), createGain: () => node({ gain: param('gain') }) } };
}
function make(kind) {
  const s = new Sound(), f = fakeCtx();
  s.ctx = f.ctx; s.sfx = {}; s.buf = { engine: { n: 'petrol' }, electric: { n: 'electric' } };
  s.engineKind = kind; s.engine = s._engineLoop(); s.ready = true; return { s, f };
}
const car = (rpm) => ({ rpm, speed: 0, gear: 1, onGround: true, brk: 0, skidLevel: 0, boosting: false, scraping: false });

test('the milk float uses the electric loop, every other car the petrol one', () => {
  const a = make('electric'), b = make('petrol');
  assert.equal(a.s.engine.src.buffer.n, 'electric'); assert.equal(a.s.engine.electric, true);
  assert.equal(b.s.engine.src.buffer.n, 'petrol'); assert.ok(!b.s.engine.electric);
});

test('electric whine: pitch and loudness rise with speed, and it is silent when the engine is off', () => {
  const { s, f } = make('electric');
  const rate = (rpm) => { f.calls.length = 0; s.update(car(rpm), 1, true); return f.calls.find((c) => c[0] === 'rate')[1]; };
  const lo = rate(900), hi = rate(6900);
  assert.ok(lo >= 0.5 && lo < 0.75, 'a low hum when stopped: ' + lo);
  assert.ok(hi > 1.2 && hi < 1.5, 'a high whine flat out: ' + hi);
  f.calls.length = 0; s.update(car(6900), 1, false);
  assert.equal(f.calls.find((c) => c[0] === 'gain')[1], 0);
});

test('setEngineKind swaps the loop on a running sound system and only for the milk float', () => {
  const { s, f } = make('petrol');
  s.setEngineKind('bmw'); assert.equal(s.engineKind, 'petrol'); assert.equal(s.engine.src.buffer.n, 'petrol');
  s.setEngineKind('milk-float'); assert.equal(s.engine.src.buffer.n, 'electric'); assert.ok(f.calls.some((c) => c[0] === 'stop'));
  s.setEngineKind('escort'); assert.equal(s.engine.src.buffer.n, 'petrol');
});

test('without the electric file the milk float falls back to the normal engine sound', () => {
  const s = new Sound(), f = fakeCtx();
  s.ctx = f.ctx; s.sfx = {}; s.buf = { engine: { n: 'petrol' } }; s.engineKind = 'electric';
  assert.equal(s._engineLoop().src.buffer.n, 'petrol');
});

test('the loop files exist and the game loads them (ogg first, mp3 for older Safari)', () => {
  for (const f of ['electric-loop.ogg', 'electric-loop.mp3']) assert.ok(existsSync(new URL('../sounds/' + f, import.meta.url)));
  assert.match(readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8'), /load\('electric', \['sounds\/electric-loop\.ogg', 'sounds\/electric-loop\.mp3'\]\)/);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /sound\.setEngineKind\(selectedVehicle\(\)\.id\);/);
});
