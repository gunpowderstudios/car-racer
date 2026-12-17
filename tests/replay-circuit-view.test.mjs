import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Track } from '../src/track.js';
import { makeTemplate } from '../src/templates.js';
import { circuitBlocks } from '../src/circuitBlocks.js';
import { lineHitsBuilding } from '../src/viewBlock.js';

test('Palace circuit: every building has its own solid blocks, and a replay camera behind one has it hidden', () => {
  const t = new Track(makeTemplate('palacecircuit')), per = [];
  circuitBlocks(t.def, (x, z) => t.terrain(x, z), t, per);
  assert.ok(per.length >= 4, 'buildings: ' + per.length);
  const lodge = per.find((p) => p.B.kind === 'lodge');
  assert.ok(lodge && lodge.blocks.length > 5, 'the lodge has blocks');
  const bl = { x: 0, z: 0, c: 1, s: 0, parts: lodge.blocks.map((b) => [b.x0, b.y, b.z0, b.x1, b.y + b.h, b.z1]) };
  const top = lodge.blocks[0].y + 10, B = lodge.B;
  assert.equal(lineHitsBuilding(bl, { x: B.x - 60, y: top, z: B.z }, { x: B.x + 60, y: top, z: B.z }), true, 'a camera behind the lodge: hidden');
  assert.equal(lineHitsBuilding(bl, { x: B.x - 60, y: top + 80, z: B.z + 150 }, { x: B.x + 60, y: top + 80, z: B.z + 150 }), false, 'a clear view: shown');
});

test('Palace circuit: the scenery builds one mesh per building and the stage hides them for the replay camera', () => {
  const sc = readFileSync(new URL('../src/circuitScenery.js', import.meta.url), 'utf8'), st = readFileSync(new URL('../src/stage.js', import.meta.url), 'utf8');
  assert.match(sc, /buildingMeshes/);
  assert.match(st, /circuitBlockers\(track, cs\)/);
  assert.match(st, /_fade\(B\.holder, lineHitsBuilding\(B, cam, to\) \? SEE_THROUGH : 1\)/);
  assert.ok(!/holder\.visible = !lineHits/.test(st), 'no more vanishing');
  assert.match(st, /\.\.\.\(this\.circuitBlockers \|\| \[\]\)\]; if \(!list\.length\) return;/);
});
