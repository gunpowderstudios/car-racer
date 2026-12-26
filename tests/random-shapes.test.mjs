// The random track generator: loops, figure-of-eight with a bridge, figure-of-eight crossroads; day or dusk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRandomTrack } from '../src/templates.js';
import { Track, analyzeTrack } from '../src/track.js';

test('random tracks come in three shapes and two skies, and every one is clean', () => {
  const seen = { loop: 0, bridge: 0, cross: 0, day: 0, dusk: 0, night: 0 };
  for (let s = 1; s <= 120; s++) {
    const d = makeRandomTrack(s * 7919), a = analyzeTrack(new Track(d));
    assert.equal(a.tight.length, 0, 'no tight corner, seed ' + s); assert.equal(a.crossings.length, 0, 'no bad crossing, seed ' + s);
    seen[a.bridges.length ? 'bridge' : a.crossroads.length ? 'cross' : 'loop']++; seen[d.sky === 'day' ? 'day' : d.sky === 'night' ? 'night' : 'dusk']++;
    assert.ok(d.handles.length >= 14 && d.props.length > 0);
  }
  for (const [k, v] of Object.entries(seen)) assert.ok(v >= 8, `${k} turns up often enough: ${JSON.stringify(seen)}`);
});
test('a bridge track has a bridge and no crossroads; a crossroads track the other way round', () => {
  let b = null, c = null;
  for (let s = 1; s <= 200 && !(b && c); s++) { const a = analyzeTrack(new Track(makeRandomTrack(s * 104729))); if (a.bridges.length && !b) b = a; if (a.crossroads.length && !c) c = a; }
  assert.ok(b && b.crossroads.length === 0 && b.bridges.length >= 1);
  assert.ok(c && c.bridges.length === 0 && c.crossroads.length >= 1);
});
