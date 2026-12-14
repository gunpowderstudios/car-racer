import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeTrack, stuntBlocks, parkedCaravanBlocks, PARKED_ONLY } from '../src/track.js';
import { makeTemplate } from '../src/templates.js';

const van = (yaw, mode) => ({ type: 'vehicle', x: 10, z: 10, y: 0, car: 'caravan', yaw, mode });

test('a caravan from the editor is always parked, whatever mode it was given', () => {
  const d = makeTemplate('crystalpalace');
  d.props = [van(0, 'driving'), van(0.7, 'race')];
  const t = normalizeTrack(d);
  const vans = t.props.filter((p) => p.car === PARKED_ONLY);
  assert.equal(vans.length, 2);
  for (const p of vans) assert.equal(p.mode, 'static');
});

test('a parked caravan is solid, square on or turned', () => {
  for (const yaw of [0, Math.PI / 2, 0.7]) {
    const b = parkedCaravanBlocks(van(yaw, 'static'));
    assert.ok(b.length >= 1, 'has boxes');
    for (const k of b) assert.equal(k.kind, 'wall');
    assert.ok(stuntBlocks([van(yaw, 'static')], false).length >= 1);
  }
});

test('the game and editor know about the parked caravan', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /PARKED_ONLY/);
  assert.match(main, /p\.car !== PARKED_ONLY/);
  assert.match(readFileSync(new URL('../src/stage.js', import.meta.url), 'utf8'), /buildParkedCaravans/);
});
