import test from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../src/track.js';
import { makeTemplate } from '../src/templates.js';

test('Crystal Palace Circuit: real LiDAR heights, about 2.24 km lap, ground meets the road', () => {
  const t = new Track(makeTemplate('palacecircuit'));
  assert.ok(t.terrain, 'has terrain');
  assert.ok(Math.abs(t.length - 2240) < 120, 'lap length ' + t.length);
  let lo = 1e9, hi = -1e9; const F = {};
  for (let s = 0; s < t.length; s += 10) { const f = t.frameAt(s, F); lo = Math.min(lo, f.y); hi = Math.max(hi, f.y); }
  assert.ok(hi - lo > 25 && hi - lo < 36, 'relief ' + (hi - lo));
  const q = {}, F2 = {};
  for (let s = 0; s < t.length; s += 40) {
    const f = t.frameAt(s, F2); let prev = null;
    for (let d = 0; d <= 60; d += 2) {
      const x = f.x + f.nx * (t.def.width / 2 + d), z = f.z + f.nz * (t.def.width / 2 + d);
      t.query(x, 1e4, z, q, 2);
      if (prev !== null) assert.ok(Math.abs(q.y - prev) < 4.5, 'ground jump at ' + s + '/' + d);
      prev = q.y;
    }
  }
});
