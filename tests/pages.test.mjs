import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { buildAll, pageList, slugify } from '../tools/build-pages.mjs';
import { makeTemplate } from '../src/templates.js';
const f = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the search pages on disk are up to date (run: node tools/build-pages.mjs)', () => {
  for (const [path, text] of Object.entries(buildAll())) {
    assert.ok(existsSync(new URL('../' + path, import.meta.url)), `${path} is missing`);
    assert.equal(f(path), text, `${path} is out of date`);
  }
});

test('every track page has its own title, description, canonical address and a Play link that opens that track', () => {
  const list = pageList(), titles = new Set(), descs = new Set();
  assert.ok(list.some((p) => p.key === 'crystalpalace'));
  for (const p of list) {
    const html = f(`${p.slug}/index.html`);
    assert.ok(p.title.length <= 70, `${p.slug} title is ${p.title.length} long`);
    assert.ok(p.desc.length >= 70 && p.desc.length <= 160, `${p.slug} description is ${p.desc.length} long`);
    assert.ok(!titles.has(p.title) && !descs.has(p.desc), `${p.slug} repeats another page`);
    titles.add(p.title); descs.add(p.desc);
    assert.ok(html.includes(`<link rel="canonical" href="https://bangersandsmash.co.uk/${p.slug}/">`));
    assert.ok(html.includes(`href="/#${p.slug}"`), `${p.slug} Play button`);
    assert.match(html, /<h1>.+<\/h1>/);
    assert.match(html, /application\/ld\+json/);
    if (p.hero) assert.ok(statSync(new URL('../' + p.hero.slice(1), import.meta.url)).size > 20000, `${p.slug} hero image`);
  }
});

test('the address a page opens (#slug) is the one the game opens on: the same rule as slugOf in main.js', () => {
  const m = f('src/main.js');
  assert.match(m, /\.toLowerCase\(\)\.replace\(\/\[\^a-z0-9\]\+\/g, '-'\)\.replace\(\/\^-\|-\$\/g, ''\)/);
  for (const p of pageList()) if (p.key !== 'getaway') assert.equal(p.slug, slugify(makeTemplate(p.key).name));
  assert.equal(slugify('The Getaway'), 'the-getaway');
  assert.ok(pageList().find((p) => p.key === 'crystalpalace').slug === 'crystal-palace-triangle');
});

test('the sitemap lists the game, the tracks index and every track page, and the index links to them all', () => {
  const sm = f('sitemap.xml'), idx = f('tracks/index.html');
  assert.match(sm, /<loc>https:\/\/bangersandsmash\.co\.uk\/<\/loc>/);
  assert.match(sm, /<loc>https:\/\/bangersandsmash\.co\.uk\/tracks\/<\/loc>/);
  for (const p of pageList()) { assert.ok(sm.includes(`<loc>${p.url}</loc>`), p.slug); assert.ok(idx.includes(`href="/${p.slug}/"`), p.slug); }
});

test('Crystal Palace page names the real places that are on the track', () => {
  const html = f('crystal-palace-triangle/index.html');
  for (const n of ['The White Hart', 'Everyman Cinema', 'Sefgrove Chemist', 'Palazzo Bar Pizzeria', 'Westow Hill']) assert.ok(html.includes(n), n);
});

test('the old /crystal-palace/ address points to the Crystal Palace Triangle and stays out of the sitemap', () => {
  const old = f('crystal-palace/index.html');
  assert.match(old, /rel="canonical" href="https:\/\/bangersandsmash\.co\.uk\/crystal-palace-triangle\/"/);
  assert.match(old, /noindex/);
  assert.ok(!f('sitemap.xml').includes('/crystal-palace/<'));
  assert.match(f('crystal-palace-triangle/index.html'), /<h1>Race the Crystal Palace Triangle<\/h1>/);
});
