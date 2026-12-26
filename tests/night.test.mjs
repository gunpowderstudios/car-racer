// Night tracks: the sky is kept, the editor offers it, the stage has a night look and cars get headlights only then.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
test('night is kept by the track, offered in the editor and chosen by the random maker', () => {
  assert.match(read('track.js'), /src\.sky === 'night'/);
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /<option value="night">/);
  assert.match(read('editor.js'), /e\.target\.value === 'night'/);
  assert.match(read('templates.js'), /'night'/);
});
test('the stage darkens, shows stars and the cars switch headlights on', () => {
  const st = read('stage.js'), cv = read('carVisual.js'), m = read('main.js');
  assert.match(st, /this\.stars\.visible = night/);
  assert.match(st, /if \(night\) \{/);
  assert.match(cv, /setNight\(on, real\)/); assert.match(cv, /new THREE\.SpotLight/);
  assert.match(m, /visual\.setNight\(stage\.night, true\)/);
  assert.equal((m.match(/setNight\(stage\.night, false\)/g) || []).length, 2, 'rivals get the cheap look');
});
