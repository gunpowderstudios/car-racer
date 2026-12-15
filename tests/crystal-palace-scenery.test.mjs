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
  assert.ok(!nearScenery(300, 300), 'open ground is not');
});

test('the stage builds the hill and keeps trees level with it', () => {
  const src = readFileSync(new URL('../src/stage.js', import.meta.url), 'utf8');
  assert.match(src, /track\.def\.scenery === 'crystalpalace'/);
  assert.match(src, /buildCrystalPalaceView\(track,/);
  assert.match(src, /hillHeight\(x, z\)/);
  assert.match(src, /this\.groundLevel = -0\.35;/, 'every track starts from the normal ground level again');
});

test('Crystal Palace has only the parcel boxes you placed in the editor', async () => {
  const { CRYSTAL_PALACE } = await import('../src/crystalPalaceData.js');
  assert.equal(makeTemplate('crystalpalace').props.filter((p) => p.type === 'boxes').length, CRYSTAL_PALACE.props.filter((p) => p.type === 'boxes').length);
});

test('side roads: start inside the main road (no gap), are kept by the track file, and show in the editor as movable lighter roads', async () => {
  const { reachInto, sideRoadsOf, normalizeSideRoads } = await import('../src/crystalPalaceScenery.js');
  const { normalizeTrack } = await import('../src/track.js');
  const { makeTemplate } = await import('../src/templates.js');
  const r = { pts: [[-136.8, -114.5], [-143.6, -148.6]] }, ext = reachInto(r.pts);
  assert.equal(ext.length, r.pts.length + 1);
  assert.ok(Math.hypot(ext[0][0] - r.pts[0][0], ext[0][1] - r.pts[0][1]) > 10, 'it starts 12 m back, under the main road');
  const def = makeTemplate('crystalpalace');
  assert.equal(sideRoadsOf(def).length, 0, 'no side roads for now');
  def.sideRoads = [{ name: 'Test Hill', pts: [[1, 2], [30.04, 40], ['x', 3]] }];
  const back = normalizeTrack(JSON.parse(JSON.stringify(def)));
  assert.deepEqual(back.sideRoads, [{ name: 'Test Hill', pts: [[1, 2], [30, 40]] }]);
  assert.equal(normalizeTrack({ ...makeTemplate('speedway'), sideRoads: def.sideRoads }).sideRoads, undefined, 'only Crystal Palace uses them');
  assert.equal(normalizeSideRoads('nope'), null);
  const fs = await import('node:fs');
  const ed = fs.readFileSync(new URL('../src/editor.js', import.meta.url), 'utf8');
  assert.match(ed, /_hitSide/); assert.match(ed, /type: 'side'/); assert.match(ed, /rgba\(210,225,255,0\.20\)/);
});

test('the four named Crystal Palace buildings get their own painted fronts', async () => {
  const fs = await import('node:fs');
  const lm = fs.readFileSync(new URL('../src/landmarks.js', import.meta.url), 'utf8'), bv = fs.readFileSync(new URL('../src/buildingView.js', import.meta.url), 'utf8');
  for (const k of ['everyman', 'westowhouse', 'bambino', 'zola', 'iceland', 'crystalpantry', 'whitehart', 'alma', 'greekchurch', 'nando', 'alistair', 'tofu', 'sparrowhawk', 'palazzo', 'dsolo', 'albert', 'morley', 'rotibro', 'kims', 'bluetit', 'sainsbury', 'martinco', 'booksellercrow', 'library', 'sefgrove']) assert.ok(lm.includes("'" + k + "'"), k + ' is recognised by name');
  assert.match(bv, /landmarkFor\(b\.name\)/); assert.match(bv, /landmarkFront\(lm, W, H\)/);
  const { CRYSTAL_PALACE } = await import('../src/crystalPalaceData.js');
  const names = CRYSTAL_PALACE.props.filter((p) => p.type === 'building' && p.name).map((p) => p.name.toLowerCase());
  for (const n of ['everyman cinema', 'the westow house', 'bambino', "zola's", 'iceland', 'crystal pantry cafe', 'the white hart', 'the alma', 'greek church', "nando's", 'alistairs', 'tofu', 'the sparrowhawk', "d-solo's", 'royal albert', "morley's", 'roti bros', "kim's newsagents", 'palazzo bar pizzeria', 'blue tit', "sainsbury's"]) assert.ok(names.includes(n), n + ' is on the track');
});
