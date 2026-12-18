import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { quickRaceName } from '../src/templates.js';
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('Quick Race tracks get a made-up name, not Got the hump', () => {
  const names = new Set(Array.from({ length: 60 }, () => quickRaceName()));
  assert.ok(names.size > 10);
  for (const n of names) assert.match(n, /^\w+ [\w ]+$/);
  assert.match(main, /d\.name = quickRaceName\(\); d\.quickRace = true/);
});
test('the track name is shown in the lap card during a race', () => {
  assert.match(html, /id="lap-track"/);
  assert.match(main, /\$\('lap-track'\)[\s\S]{0,120}def\?\.name/);
});
