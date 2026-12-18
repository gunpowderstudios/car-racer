// The Morris Dancer and The Gold Top: ordinary cars for the normal games, not Palace classics.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { VEHICLE_PHYSICS_PROFILES as P } from '../src/vehiclePhysicsProfiles.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const entry = (id) => read('src/vehicleChoice.js').match(new RegExp(`\\{\\s*id: '${id}',[\\s\\S]*?\\n  \\},`))?.[0];

for (const [id, name, file] of [['morris-traveller', 'The Morris Dancer', 'morris-traveller'], ['milk-float', 'The Gold Top', 'milk-float']]) {
  test(`${name}: listed as a normal car (not a classic) with a profile, a picture and four named wheels`, () => {
    const e = entry(id);
    assert.ok(e, 'registry entry');
    assert.ok(e.includes(`name: '${name}'`));
    assert.ok(!/classic:\s*true/.test(e), 'must not be a Palace classic');
    assert.ok(e.includes(`physicsProfile: '${id}'`));
    assert.ok(P[id] && P[id].mass > 0 && P[id].wheelRadius > 0);
    assert.ok(existsSync(new URL(`../cars/thumbs/${file}.webp`, import.meta.url)));
    const buf = readFileSync(new URL(`../cars/${file}-SHRINK.glb`, import.meta.url));
    const j = JSON.parse(buf.slice(20, 20 + buf.readUInt32LE(12)).toString());
    const names = j.nodes.map((n) => n.name);
    for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) assert.ok(names.includes(n), n);
  });
}

test('The Furry Dice Special stays first in the car list and is still the default', () => {
  const src = read('src/vehicleChoice.js');
  const ids = [...src.matchAll(/^\s*(?:\{\s*)?id: '([^']+)'/gm)].map((m) => m[1]);
  assert.equal(ids[0], 'escort');
  assert.ok(ids.includes('morris-traveller') && ids.includes('milk-float'));
  assert.match(src, /const DEFAULT_ID = 'escort'/);
});

test('every handling profile key appears once (a repeated key silently replaces the first one)', () => {
  const src = read('src/vehiclePhysicsProfiles.js');
  const keys = [...src.matchAll(/^  ('?)([A-Za-z0-9-]+)\1: \{/gm)].map((m) => m[2]);
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  assert.deepEqual(dup, []);
  assert.ok(keys.length > 20);
});

test('the Austin A40 keeps its own numbers (v17.788 had overwritten them with Jaguar ones)', () => {
  assert.equal(P['austin-a40'].wheelRadius, 0.31);
  assert.equal(P['austin-a40'].frontWeight, 0.55);
  assert.equal(P['jaguar-mk2'].wheelRadius, 0.33);
  assert.equal(P['hillman-imp'].frontWeight, 0.4);
});

test('The Gold Top is electric: one fixed gear and a modest top speed', () => {
  assert.deepEqual(P['milk-float'].engine.gears, [1.0]);
  assert.ok(P['milk-float'].engine.finalDrive >= 9);
});
