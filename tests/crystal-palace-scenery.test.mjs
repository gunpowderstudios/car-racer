import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hillHeight, nearScenery, extendRoad, CP_DROP, CP_ROADS, CP_LABELS, CP_GRID } from '../src/crystalPalaceScenery.js';
import { makeTemplate } from '../src/templates.js';
import { Track, normalizeTrack } from '../src/track.js';

test('Crystal Palace stands on a hill: level on top, falling away to the land far below', () => {
  assert.equal(hillHeight(0, 0), -0.35, 'the town itself is at the usual grass level');
  assert.equal(hillHeight(25, 20), -0.35);
  assert.ok(Math.abs(hillHeight(-500, -500) - (-0.35 - CP_DROP)) < 1e-9, 'far away it is the low land');
  const edge = [CP_GRID.x0, CP_GRID.x1].flatMap((x) => [CP_GRID.z0, CP_GRID.z1].map((z) => hillHeight(x, z)));
  edge.forEach((h) => assert.ok(Math.abs(h - (-0.35 - CP_DROP)) < 1e-9, 'the edge of the hill meets the low land with no step'));
  for (let x = 40; x < 600; x += 7) assert.ok(hillHeight(x, 20) <= hillHeight(x - 7, 20) + 1e-9, 'it only ever falls away from the town');
  assert.equal(hillHeight(274, -232), -0.35, 'the tower stands on level ground');
});

test('the roads that lead away start at the track and run down the hill', () => {
  const T = new Track(makeTemplate('crystalpalace'));
  assert.equal(T.def.scenery, 'crystalpalace', 'the template says it has the hill, and the track keeps that');
  assert.equal(normalizeTrack({ scenery: 'crystalpalace', handles: [] }).scenery, 'crystalpalace');
  assert.equal(normalizeTrack({ scenery: 'nonsense', handles: [] }).scenery, undefined);
  for (const r of CP_ROADS) {
    const near = Math.min(...Array.from({ length: 400 }, (_, i) => { const f = T.frameAt(i * T.length / 400); return Math.hypot(f.x - r.pts[0][0], f.z - r.pts[0][1]); }));
    assert.ok(near < 16, r.name + ' starts at a corner of the track (' + near.toFixed(1) + ' m away)');
    const line = extendRoad(r.pts);
    const end = line[line.length - 1];
    assert.ok(Math.hypot(end[0] - line[0][0], end[1] - line[0][1]) > 1000, r.name + ' goes a long way');
    assert.ok(hillHeight(end[0], end[1]) < -CP_DROP, r.name + ' ends at the bottom of the hill');
  }
});

test('road names go on real stretches of road, and trees keep off the roads', () => {
  const T = new Track(makeTemplate('crystalpalace'));
  for (const L of CP_LABELS) { assert.ok(T.handleS[L.a] !== undefined && T.handleS[L.b] !== undefined, L.lines.join(' ') + ' has handles'); assert.ok(L.lines.length <= 2); }
  const names = new Set(CP_LABELS.map((l) => l.lines.join(' ')));
  assert.deepEqual([...names].sort(), ['CHURCH ROAD', 'WESTOW HILL', 'WESTOW STREET']);
  assert.ok(nearScenery(CP_ROADS[0].pts[1][0], CP_ROADS[0].pts[1][1]), 'a point on Gipsy Hill is on a road');
  assert.ok(!nearScenery(300, 300), 'open ground is not');
});

test('the stage builds the hill and keeps trees level with it', () => {
  const src = readFileSync(new URL('../src/stage.js', import.meta.url), 'utf8');
  assert.match(src, /track\.def\.scenery === 'crystalpalace'/);
  assert.match(src, /buildCrystalPalaceView\(track,/);
  assert.match(src, /hillHeight\(x, z\)/);
  assert.match(src, /this\.groundLevel = -0\.35;/, 'every track starts from the normal ground level again');
});

test('Crystal Palace has stacks of parcel boxes on its road, well spaced and clear of the start', () => {
  const d = makeTemplate('crystalpalace'), T = new Track(d), stacks = d.props.filter((p) => p.type === 'boxes');
  assert.equal(stacks.length, 8);
  const again = makeTemplate('crystalpalace').props.filter((p) => p.type === 'boxes');
  assert.deepEqual(again, stacks, 'always the same places');
  const start = T.frameAt(0);
  for (const b of stacks) {
    assert.ok(Math.abs(T.query(b.x, 40, b.z).d) < T.hw[0], 'on the road');
    assert.ok(Math.hypot(b.x - start.x, b.z - start.z) > 50, 'not at the start');
  }
  for (let i = 0; i < stacks.length; i++) for (let j = i + 1; j < stacks.length; j++) assert.ok(Math.hypot(stacks[i].x - stacks[j].x, stacks[i].z - stacks[j].z) > 40);
});
