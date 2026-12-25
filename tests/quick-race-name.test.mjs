import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MENU_TRACKS, quickRaceName } from '../src/templates.js';
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('one plain track list; the Palace tracks and The Getaway stay under Driving Tests', () => {
  assert.doesNotMatch(main, /group\('Wacky Racing'\)|group\('Stunt and Shunts'\)|Driving Tests \(beta\)/);
  assert.match(main, /group\('Driving Tests'\); addTemplate\('crystalpalace'\); addTemplate\('palacecircuit'\)/);
  for (const k of ['crystalpalace', 'palacecircuit', 'getaway']) assert.ok(!MENU_TRACKS.includes(k), k);
  assert.ok(MENU_TRACKS.length >= 13 && new Set(MENU_TRACKS).size === MENU_TRACKS.length);
});
test('Quick Race makes a new random track each time and gives it a made-up name', () => {
  const names = new Set(Array.from({ length: 60 }, () => quickRaceName()));
  assert.ok(names.size > 10);
  for (const n of names) assert.match(n, /^\w+ [\w ]+$/);
  assert.match(main, /const d = makeRandomTrack\(\); d\.name = quickRaceName\(\); d\.quickRace = true/);
});
test('the track name is shown in the lap card during a race', () => {
  assert.match(html, /id="lap-track"/);
  assert.match(main, /\$\('lap-track'\)[\s\S]{0,120}def\?\.name/);
});
