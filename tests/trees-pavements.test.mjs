import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeTrack, normalizeProps, stuntBlocks, Track, APRON, PAVE_W, PAVE_START, TREE } from '../src/track.js';
import { makeTemplate } from '../src/templates.js';
import { packTrack, unpackTrack } from '../src/trackLink.js';

test('trees: kept, sized sensibly, and solid at the trunk', () => {
  const p = normalizeProps([{ type: 'tree', x: 5, z: 6, y: 0 }, { type: 'tree', x: 1, z: 1, h: 999 }, { type: 'tree', x: 2, z: 2, h: 1 }]);
  assert.deepEqual(p.map((q) => q.h), [TREE.h, TREE.maxH, TREE.minH]);
  const b = stuntBlocks([p[0]], false);
  assert.equal(b.length, 1);
  assert.ok(b[0].x1 - b[0].x0 < 1.5);
});

test('pavements widen the flat strip outside the barriers, and with barriers or without', () => {
  const d = { ...makeTemplate('crystalpalace'), walls: true, pavements: false };
  assert.equal(new Track({ ...d }).apron, APRON);
  assert.equal(new Track({ ...d, pavements: true }).apron, APRON + PAVE_W);
  assert.equal(normalizeTrack({ ...d, walls: false, pavements: true }).pavements, true);
  assert.equal(new Track({ ...d, walls: false, pavements: true }).apron, PAVE_START + PAVE_W);
  assert.equal(new Track({ ...d, walls: false }).apron, 0);
});

test('a track with trees and pavements survives a share link', async () => {
  const d = makeTemplate('crystalpalace'); d.pavements = true;
  const back = await unpackTrack(await packTrack(d));
  assert.ok(back && back.pavements);
  assert.equal(back.props.filter((p) => p.type === 'tree').length, d.props.filter((p) => p.type === 'tree').length);
});

test('Sainsbury\'s no longer plants trees on the road; the editor has the tools', () => {
  const sh = readFileSync(new URL('../src/landmarkShops.js', import.meta.url), 'utf8');
  const a = sh.indexOf('export function sainsburysExtras'), body = sh.slice(a, sh.indexOf('// ----', a));
  assert.ok(!/CylinderGeometry|IcosahedronGeometry/.test(body));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="ed-tool-tree"/); assert.match(html, /id="ed-pave"/);
});

import { settingOf } from '../src/track.js';
test('settingOf: arena, woods, town and country, saved choice first', () => {
  assert.equal(settingOf({ mode: 'lastStanding', setting: 'town' }), 'arena');
  assert.equal(settingOf({ dirt: true, berm: true }), 'woods');
  assert.equal(settingOf({ props: [{ type: 'building' }] }), 'town');
  assert.equal(settingOf({ pavements: true }), 'town');
  assert.equal(settingOf({ props: [] }), 'country');
  assert.equal(settingOf({ setting: 'country', props: [{ type: 'building' }] }), 'country');
  assert.equal(normalizeTrack({ ...makeTemplate('speedway'), setting: 'woods' }).setting, 'woods');
});

test('vehicle list: the Dodge sits after the Big Apple, and the Furry Dice Special is the default', () => {
  const src = readFileSync(new URL('../src/vehicleChoice.js', import.meta.url), 'utf8');
  assert.ok(src.indexOf("id: 'car'") > src.indexOf("id: 'big-apple'"));
  assert.ok(src.indexOf("id: 'car'") < src.indexOf("id: 'police'"));
  assert.match(src, /DEFAULT_ID = 'escort'/);
});
