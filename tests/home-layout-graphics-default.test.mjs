// Enhanced graphics are the default on every screen; the home screen's car and Buckle up! panel fit the window height.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the Enhanced graphics are always on: no switch, no ?visual link flag, no saved setting, and every track gets the look', () => {
  const src = read('src/stage.js');
  assert.match(src, /this\.clearTrack\(\); this\._look\(track\);\n    this\._enhancedLook\(track\);/);
  assert.ok(!/URLSearchParams|location\.search/.test(src), 'no link flag may switch the look');
  assert.ok(!/localStorage/.test(src), 'no stored setting may switch the look');
  assert.ok(!/graphics-look-toggle|_toggleTrial|_showTrialToggle|trialTrack|trialCandidate|realismEnabled|_realismLook/.test(src), 'the old Original/Enhanced switch is gone');
  assert.ok(!/realismTrial/.test(read('src/carVisual.js')), 'every car is tagged for its blob shadow');
  assert.match(read('src/carVisual.js'), /this\.root\.userData\.contactRest = restHeight;/);
});

test('home screen: the car preview and the chosen-track panel are limited by the window height as well as its width', () => {
  const css = read('css/style.css');
  assert.match(css, /#menu-vehicle-preview \{ width: clamp\(380px, min\(56vw, calc\(\(100vh - clamp\(120px, 18vh, 240px\) - 215px\) \* 1\.8\)\), 1250px\)/);
  assert.match(css, /body\.track-chosen \{ --cw: clamp\(320px, min\(46vw, calc\(\(100vh - 370px\) \* 1\.9\)\), 1000px\); \}/);
});

test('the stylesheet link carries the release number so laptops fetch the new layout', () => {
  assert.match(read('index.html'), /css\/style\.css\?v=17\.\d+"/);
});
