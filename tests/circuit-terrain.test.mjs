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

test('Crystal Palace Circuit: barriers on, stadium and halls are solid, lake and skyline present', () => {
  const t = new Track(makeTemplate('palacecircuit'));
  assert.equal(t.def.walls, true);
  assert.notEqual(t.def.city, false);
  assert.ok(t.def.lakes && t.def.lakes.length >= 1, 'a lake');
  const hall = t.def.circuitBuildings.find((b) => b.kind === 'hall');
  const hit = (x, z) => t.blocks.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
  assert.ok(hit(hall.x, hall.z) || hit(hall.x + 2, hall.z + 2) || hit(hall.x + 4, hall.z), 'hall is solid');
  const st = t.def.circuitBuildings.find((b) => b.kind === 'stadium'), r = st.rot * Math.PI / 180;
  assert.ok(hit(st.x + (st.rx + 14) * Math.cos(r), st.z - (st.rx + 14) * Math.sin(r)), 'stadium stands are solid');
});

test('Crystal Palace Circuit: Victorian dinosaurs ring the lake and are solid', async () => {
  const { dinoLayout } = await import('../src/circuitBlocks.js');
  const t = new Track(makeTemplate('palacecircuit')), K = t.def.lakes[0], list = dinoLayout(K);
  assert.ok(list.length >= 10);
  const d = list[0];
  assert.ok(t.blocks.some((b) => d.x > b.x0 && d.x < b.x1 && d.z > b.z0 && d.z < b.z1), 'a dinosaur is solid');
});
