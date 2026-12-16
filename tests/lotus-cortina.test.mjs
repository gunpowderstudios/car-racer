import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { vehiclePhysicsProfile } from '../src/vehiclePhysicsProfiles.js';

test('Lotus Cortina: listed, small, with four separate named wheels', () => {
  const src = readFileSync(new URL('../src/vehicleChoice.js', import.meta.url), 'utf8');
  assert.match(src, /id: 'lotus-cortina',\s*name: 'Lotus Cortina'/);
  assert.match(src, /physicsProfile: 'lotus-cortina'/);
  const v = { url: 'cars/lotus-cortina-SHRINK.glb' };
  assert.ok(existsSync(new URL('../cars/thumbs/lotus-cortina.webp', import.meta.url)));
  const buf = readFileSync(new URL('../' + v.url, import.meta.url));
  assert.ok(buf.length < 1.5e6, 'file is small: ' + buf.length);
  const len = buf.readUInt32LE(12);
  const j = JSON.parse(buf.slice(20, 20 + len).toString());
  const names = j.nodes.map((n) => n.name);
  for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) assert.ok(names.includes(n), n);
  assert.ok(j.nodes.filter((n) => /^Wheel_/.test(n.name)).every((n) => n.extras && n.extras.wheel));
  const b = vehiclePhysicsProfile('lotus-cortina').body;
  assert.ok(b.width > 1.3 && b.width / b.length > 0.34 && b.width / b.length < 0.6);
});

test('Mini Cooper: listed as a classic racer with four separate named wheels and a picture', () => {
  const src = readFileSync(new URL('../src/vehicleChoice.js', import.meta.url), 'utf8');
  assert.match(src, /id: 'mini-cooper',\s*name: 'Mini Cooper'/);
  assert.match(src, /physicsProfile: 'mini-cooper',[\s\S]*?classic: true/);
  assert.ok(existsSync(new URL('../cars/thumbs/mini-cooper.webp', import.meta.url)));
  const buf = readFileSync(new URL('../cars/mini-cooper-SHRINK.glb', import.meta.url));
  assert.ok(buf.length < 1.5e6);
  const j = JSON.parse(buf.slice(20, 20 + buf.readUInt32LE(12)).toString());
  const names = j.nodes.map((n) => n.name);
  for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) assert.ok(names.includes(n), n);
  assert.match(readFileSync(new URL('../src/vehiclePhysicsProfiles.js', import.meta.url), 'utf8'), /'mini-cooper': \{/);
});

test('Ford Anglia: listed as a classic racer with separate named wheels and a picture; the Palace field is drawn from the classics', () => {
  const src = readFileSync(new URL('../src/vehicleChoice.js', import.meta.url), 'utf8');
  assert.match(src, /id: 'ford-anglia',\s*name: 'Ford Anglia'/);
  assert.match(src, /physicsProfile: 'ford-anglia',[\s\S]*?classic: true/);
  assert.ok(existsSync(new URL('../cars/thumbs/ford-anglia.webp', import.meta.url)));
  const buf = readFileSync(new URL('../cars/ford-anglia-SHRINK.glb', import.meta.url));
  const j = JSON.parse(buf.slice(20, 20 + buf.readUInt32LE(12)).toString());
  const names = j.nodes.map((n) => n.name);
  for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) assert.ok(names.includes(n), n);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /palaceRace\(\) \? VEHICLES\.filter\(\(v\) => v\.classic\)/);
});

test('Austin A40: listed as a classic racer with separate named wheels, a profile and a picture', () => {
  const src = readFileSync(new URL('../src/vehicleChoice.js', import.meta.url), 'utf8');
  assert.match(src, /id: 'austin-a40',\s*name: 'Austin A40'/);
  assert.match(src, /physicsProfile: 'austin-a40',[\s\S]*?classic: true/);
  assert.match(readFileSync(new URL('../src/vehiclePhysicsProfiles.js', import.meta.url), 'utf8'), /'austin-a40': \{/);
  assert.ok(existsSync(new URL('../cars/thumbs/austin-a40.webp', import.meta.url)));
  const buf = readFileSync(new URL('../cars/austin-a40-SHRINK.glb', import.meta.url));
  const j = JSON.parse(buf.slice(20, 20 + buf.readUInt32LE(12)).toString());
  const names = j.nodes.map((n) => n.name);
  for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) assert.ok(names.includes(n), n);
});

test('Hillman Imp: listed as a classic racer with separate named wheels, a profile and a picture', () => {
  const src = readFileSync(new URL('../src/vehicleChoice.js', import.meta.url), 'utf8');
  assert.match(src, /id: 'hillman-imp',\s*name: 'Hillman Imp'/);
  assert.match(src, /physicsProfile: 'hillman-imp',[\s\S]*?classic: true/);
  assert.match(readFileSync(new URL('../src/vehiclePhysicsProfiles.js', import.meta.url), 'utf8'), /'hillman-imp': \{/);
  assert.ok(existsSync(new URL('../cars/thumbs/hillman-imp.webp', import.meta.url)));
  const buf = readFileSync(new URL('../cars/hillman-imp-SHRINK.glb', import.meta.url));
  const j = JSON.parse(buf.slice(20, 20 + buf.readUInt32LE(12)).toString());
  const names = j.nodes.map((n) => n.name);
  for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) assert.ok(names.includes(n), n);
});

test('Jaguar MK2: listed as a classic racer with separate named wheels, a profile and a picture', () => {
  const src = readFileSync(new URL('../src/vehicleChoice.js', import.meta.url), 'utf8');
  assert.match(src, /id: 'jaguar-mk2',\s*name: 'Jaguar MK2'/);
  assert.match(src, /physicsProfile: 'jaguar-mk2',[\s\S]*?classic: true/);
  assert.match(readFileSync(new URL('../src/vehiclePhysicsProfiles.js', import.meta.url), 'utf8'), /'jaguar-mk2': \{/);
  assert.ok(existsSync(new URL('../cars/thumbs/jaguar-mk2.webp', import.meta.url)));
  const buf = readFileSync(new URL('../cars/jaguar-mk2-SHRINK.glb', import.meta.url));
  const j = JSON.parse(buf.slice(20, 20 + buf.readUInt32LE(12)).toString());
  const names = j.nodes.map((n) => n.name);
  for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) assert.ok(names.includes(n), n);
});

test('Palace circuit: banner posts are solid, it starts on 2 laps, and picking Racing at the Palace starts in the Mini Cooper', () => {
  const blocks = readFileSync(new URL('../src/circuitBlocks.js', import.meta.url), 'utf8');
  assert.match(blocks, /export const BANNER_S = \[0\.14, 0\.47, 0\.76\]/);
  assert.match(blocks, /banner posts are solid/);
  assert.match(readFileSync(new URL('../src/circuitScenery.js', import.meta.url), 'utf8'), /BANNER_S\[i\]/);
  assert.match(readFileSync(new URL('../src/crystalPalaceCircuitData.js', import.meta.url), 'utf8'), /"defaultLaps": 2,/);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(!main.includes("pickVehicle('lotus-cortina')"));
  assert.ok(main.includes("pickVehicle('mini-cooper')"));
});

test('the Palace circuit is for the classic racers only: gallery filter from the track list too, and a guard when the race starts', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /toggle\('palace-mode', d\.name === 'Crystal Palace Circuit'/);
  assert.match(main, /function startDriving\(newDef\) \{\n  sound\.init\(\); pickStartCamera\(\);\n  if \(newDef && newDef\.scenery === 'palacecircuit' && !net && !selectedVehicle\(\)\.classic\) pickVehicle\('mini-cooper'\)/);
  assert.match(readFileSync(new URL('../css/style.css', import.meta.url), 'utf8'), /body\.palace-mode #menu-vehicle-choice \.vcard:not\(\[data-classic\]\) \{ display: none; \}/);
});
