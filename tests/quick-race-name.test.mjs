import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUICK_RACE_KEYS, makeTemplate } from '../src/templates.js';
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('Quick Race picks one of the game\'s own race tracks, never the arena or the random one', () => {
  assert.ok(QUICK_RACE_KEYS.length >= 8);
  assert.ok(!QUICK_RACE_KEYS.includes('random') && !QUICK_RACE_KEYS.includes('oval'));
  for (const k of QUICK_RACE_KEYS) { const d = makeTemplate(k); assert.ok(d.name && d.name !== 'Got the hump' && d.mode !== 'lastStanding', k); }
  assert.match(main, /makeTemplate\(QUICK_RACE_KEYS\[Math\.floor\(Math\.random\(\) \* QUICK_RACE_KEYS\.length\)\]\); d\.quickRace = true/);
});
test('the track name is shown in the lap card during a race', () => {
  assert.match(html, /id="lap-track"/);
  assert.match(main, /\$\('lap-track'\)[\s\S]{0,120}def\?\.name/);
});
