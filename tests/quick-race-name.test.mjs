import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUICK_RACE_KEYS, MENU_TRACKS, makeTemplate } from '../src/templates.js';
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('one plain track list; the Palace tracks and The Getaway stay under Driving Tests', () => {
  assert.doesNotMatch(main, /group\('Wacky Racing'\)|group\('Stunt and Shunts'\)|Driving Tests \(beta\)/);
  assert.match(main, /group\('Driving Tests'\); addTemplate\('crystalpalace'\); addTemplate\('palacecircuit'\)/);
  for (const k of ['crystalpalace', 'palacecircuit', 'getaway']) assert.ok(!MENU_TRACKS.includes(k), k);
  assert.ok(MENU_TRACKS.length >= 13 && new Set(MENU_TRACKS).size === MENU_TRACKS.length);
});
test('Quick Race picks from the whole list, never a Palace track or The Getaway', () => {
  assert.deepEqual(QUICK_RACE_KEYS, MENU_TRACKS);
  for (const k of QUICK_RACE_KEYS) assert.ok(makeTemplate(k).name, k);
  assert.match(main, /QUICK_RACE_KEYS\[Math\.floor\(Math\.random\(\) \* QUICK_RACE_KEYS\.length\)\]/);
});
test('the track name is shown in the lap card during a race', () => {
  assert.match(html, /id="lap-track"/);
  assert.match(main, /\$\('lap-track'\)[\s\S]{0,120}def\?\.name/);
});
