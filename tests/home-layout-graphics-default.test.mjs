// Enhanced graphics are the default on every screen; the home screen's car and Buckle up! panel fit the window height.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('Enhanced graphics are on unless the link says ?visual=0 (nothing else, no saved setting, turns them off)', () => {
  const src = read('src/stage.js');
  assert.match(src, /this\.realismEnabled = visualMode !== '0';/);
  assert.ok(!/localStorage[^;]*(visual|realism|enhanced)/i.test(src), 'no stored setting may switch Enhanced off at start-up');
  assert.match(src, /if \(this\.realismEnabled\) this\._realismLook\(track\);/);
});

test('home screen: the car preview and the chosen-track panel are limited by the window height as well as its width', () => {
  const css = read('css/style.css');
  assert.match(css, /#menu-vehicle-preview \{ width: clamp\(380px, min\(56vw, calc\(\(100vh - clamp\(120px, 18vh, 240px\) - 215px\) \* 1\.8\)\), 1250px\)/);
  assert.match(css, /body\.track-chosen \{ --cw: clamp\(320px, min\(46vw, calc\(\(100vh - 370px\) \* 1\.9\)\), 1000px\); \}/);
});

test('the stylesheet link carries the release number so laptops fetch the new layout', () => {
  assert.match(read('index.html'), /css\/style\.css\?v=17\.\d+"/);
});
