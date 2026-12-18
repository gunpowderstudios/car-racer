// Keyboard controls the player can change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KeyMap, KEY_ACTIONS, RESERVED_KEYS, keyLabel } from '../src/keymap.js';
const store = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; }, m }; };
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the defaults are the keys the game has always used', () => {
  const k = new KeyMap(store());
  assert.deepEqual(k.codes('gas'), ['KeyW', 'ArrowUp']); assert.deepEqual(k.codes('brake'), ['KeyS', 'ArrowDown']);
  assert.deepEqual(k.codes('boost'), ['Space']); assert.deepEqual(k.codes('rocket'), ['KeyL']);
  assert.equal(k.actionOf('KeyH'), 'horn'); assert.equal(k.actionOf('KeyQ'), null);
  const all = KEY_ACTIONS.flatMap((a) => a[2]); assert.equal(new Set(all).size, all.length, 'no default key is used twice');
  for (const r of RESERVED_KEYS) assert.ok(!all.includes(r), r + ' is reserved');
});
test('brake on Space: Space leaves Boost, which swaps to the brake\'s old keys; it is saved and reloaded', () => {
  const st = store(), k = new KeyMap(st);
  const r = k.set('brake', 'Space');
  assert.ok(r.ok && r.swapped === 'boost');
  assert.deepEqual(k.codes('brake'), ['Space']); assert.deepEqual(k.codes('boost'), ['KeyS', 'ArrowDown']);
  assert.equal(k.actionOf('Space'), 'brake');
  const again = new KeyMap(st); assert.deepEqual(again.codes('brake'), ['Space']); assert.ok(again.isCustom('brake'));
});
test('taking one of two keys from an action leaves it the other; reserved keys are refused; reset puts it all back', () => {
  const k = new KeyMap(store());
  const r = k.set('horn', 'ArrowUp'); assert.ok(r.ok && !r.swapped); assert.deepEqual(k.codes('gas'), ['KeyW']);
  assert.equal(k.set('horn', 'Escape').ok, false); assert.equal(k.set('horn', 'KeyM').reason, 'reserved');
  k.reset(); assert.deepEqual(k.codes('gas'), ['KeyW', 'ArrowUp']); assert.deepEqual(k.codes('horn'), ['KeyH']);
});
test('a broken saved value is ignored', () => {
  const k = new KeyMap({ getItem: () => '{nonsense', setItem() {} }); assert.deepEqual(k.codes('gas'), ['KeyW', 'ArrowUp']);
});
test('key names read nicely', () => { assert.equal(keyLabel('KeyQ'), 'Q'); assert.equal(keyLabel('Space'), 'Space'); assert.equal(keyLabel('ArrowUp'), '\u2191'); assert.equal(keyLabel('Digit5'), '5'); });
test('wired up: Input reads the key map, the panel is in Options', () => {
  const input = read('src/input.js');
  for (const id of ['gas', 'brake', 'left', 'right', 'boost', 'drift', 'horn']) assert.match(input, new RegExp(`kk\\('${id}'\\)`), id);
  assert.match(input, /this\.keyLearn/); assert.match(input, /keymap\.actionOf\(e\.code\)/);
  assert.match(read('index.html'), /id="key-map"/); assert.match(read('src/main.js'), /input\.keyLearn = \{ action: id/);
});
