import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('the editor has a Back to race button that carries on the race you left', () => {
  assert.match(html, /id="ed-back-race"[^>]*hidden/);
  assert.match(main, /const fromRace = mode === 'drive' && !testDrive && !net && !getaway && track;/);
  assert.match(main, /function backToRace\(\) \{[\s\S]*?raceResume\.track !== track[\s\S]*?editor\.close\(\); setMode\('drive'\); last = performance\.now\(\)/);
  assert.match(main, /\$\('ed-back-race'\)\.onclick/);
  assert.match(main, /\$\('ed-back-race'\)\.hidden = !\(m === 'edit' && raceResume\)/);
});
test('a new track, the menu, or the editor Test Drive forget the old race; the flag is declared before loadTrack runs', () => {
  assert.match(main, /function loadTrack\(newDef\) \{\n  raceResume = null;/);
  assert.match(main, /function showMenu\(\) \{\n  raceResume = null;/);
  assert.ok(main.indexOf('let raceResume = null;') < main.indexOf('function loadTrack('), 'declared first (no TDZ error at start-up)');
});
