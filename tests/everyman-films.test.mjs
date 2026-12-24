import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/landmarks.js', import.meta.url), 'utf8');
test('the Everyman canopy shows Passport to Palace and Jurassic Park, and nothing else', () => {
  assert.match(src, /FILMS = \[\['PASSPORT', 'TO PALACE'\], \['JURASSIC', 'PARK'\]\]/);
  for (const old of ['DUNE', 'AVENGERS', 'DOOMSDAY']) assert.ok(!src.includes(old), old + ' is gone');
  assert.match(src, /\[cg, '#f4f4f4'\], \[cge, '#fff'\]/, 'drawn on both the picture and the glow');
});
