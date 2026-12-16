// Builds the search-engine pages: one real address per track (bangersandsmash.co.uk/crystal-palace/), a /tracks/ index
// and sitemap.xml. Google ignores everything after a # so the game's own #crystal-palace links can't be found by a search;
// these pages can. Each one has its own title, description and a Play button that opens the game on that track.
//   node tools/build-pages.mjs          writes the files        (the tests check they are up to date)
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { makeTemplate, TEMPLATE_INFO } from '../src/templates.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://bangersandsmash.co.uk';
export const slugify = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');     // the same rule as slugOf() in main.js
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fit = (text, tail, max = 158) => { const room = max - tail.length - 1; let t = text; if (t.length > room) t = t.slice(0, room).replace(/\s+\S*$/, '').replace(/[,;:.!?-]+$/, '') + '…'; return `${t} ${tail}`; };

// what each page says beyond the one-line blurb already in the game (only a few tracks have a story worth telling)
const PALACE_PLACES = ['The White Hart', 'The Sparrowhawk', 'The Alma', 'The Westow House', 'Everyman Cinema', 'the Greek Orthodox church', 'Iceland', "Nando's", 'Palazzo Bar Pizzeria', "Zola's", 'Bambino', 'Royal Albert', 'Blue Tit', "Sainsbury's", 'Crystal Pantry Cafe', 'Sefgrove Chemist', "D-SOLO's", "Morley's", "Kim's Newsagents", 'Alistairs', 'Tofu', 'Roti Bros'];
const EXTRA = {
  palacecircuit: {
    hero: '/img/crystal-palace-circuit.jpg', alt: 'The Crystal Palace Circuit from above, round the park with the stadium and sports halls',
    title: 'Race the Crystal Palace Circuit – Bangers and Smash!',
    desc: 'Race the real Crystal Palace motor-racing circuit in your browser, the park track of Rindt and Hailwood, rebuilt in Bangers and Smash! Free, no download.',
    h1: 'Race the Crystal Palace Circuit',
    lead: 'Before the Triangle had its shops and pubs on the map, Crystal Palace Park had a racing circuit. This track is that circuit, traced from an aerial photo of the course and scaled to its real length.',
    body: [
      '<h2>A famous circuit in a park</h2><p>Racing began in the park in 1927 and the circuit was a favourite of British motor sport until the last meeting in 1972. The post-war lap was 1.39 miles (2.24 km), run clockwise round the park&rsquo;s own roads: the Terrace Straight past the start, round North Tower and down the Glade, then Park Curve and New Link and the long Stadium Straight beside the sports centre, finishing with Ramp Bend, Anerley Ramp, Maxim Rise and the Alley back up to South Tower.</p>',
      '<h2>Trees, lake and stadium</h2><p>The park&rsquo;s woods stand where they do in the photo, and the National Sports Centre and its halls sit beside the Stadium Straight. A race is five laps, and there are no barriers: the grass is the only thing between you and the trees.</p>',
      '<p class="fine">An unofficial, affectionate tribute based on the real circuit. Lap details from the public record.</p>'
    ]
  },
  crystalpalace: {
    title: 'Race the Crystal Palace Triangle – Bangers and Smash!',
    desc: 'Race round the Crystal Palace Triangle in your browser: Westow Hill, Westow Street, Church Road, the pubs, the Everyman and the TV mast. Free, no download.',
    hero: '/img/crystal-palace.jpg', alt: 'The White Hart pub and the Crystal Palace TV mast in the Bangers and Smash! Crystal Palace Triangle track',
    h1: 'Race the Crystal Palace Triangle',
    lead: 'The Crystal Palace Triangle is the little knot of shops and pubs on Westow Hill, Westow Street and Church Road in South East London. This track is a lap round it: Westow Hill, Westow Street and Church Road, with the Crystal Palace TV mast towering over the roofs, made by a Crystal Palace local.',
    body: [
      `<h2>The shops and pubs are the real ones</h2><p>Every front on the track was painted from a street photo, so you can race past ${PALACE_PLACES.map((p) => esc(p)).join(', ')}. The street names are painted along the middle of the road, the way a map shows them.</p>`,
      '<h2>Watch the traffic</h2><p>Buses and parked cars share the road, there are zebra crossings and traffic lights, and a couple of explosive barrels are waiting for anyone who cuts a corner. A race is three laps, and the two sharp turns at either end of the track are where it is won and lost.</p>',
      '<h2>Build your own version</h2><p>The Crystal Palace Triangle was made in the game&rsquo;s own track editor, and you can open it there, move the buildings and save your own version as a file to send to a friend.</p>',
      '<p class="fine">An unofficial, affectionate tribute. The shops and pubs shown belong to their owners and are not connected with this game.</p>'
    ]
  },
  getaway: {
    hero: '/img/the-getaway.jpg', alt: 'The Getaway: the banks of the little town seen from above',
    title: 'The Getaway – cops and robbers in Bangers and Smash!',
    desc: 'Rob the banks and get the cash to the safehouse, or chase the robbers down and put it back. A free two-player cops and robbers car game in your browser.',
    h1: 'The Getaway: cops and robbers',
    lead: 'A small town, a few banks and two sides. Play the robber and drive the cash to the safehouse, or play the cop and catch them first.',
    body: ['<h2>One against the AI, or two players</h2><p>Play it by yourself against the computer or with a friend on the same game. No download and no account: it runs in your browser or on your phone.</p>']
  },
  twister: {
    hero: '/img/the-twister.jpg', alt: 'The Twister spiral tower in Bangers and Smash!',
    desc: 'The Twister is a free browser racing track: a banked spiral that corkscrews up a tower, then a long, fast run back down. Play it in Bangers and Smash!',
    lead: 'A corkscrew: a banked spiral that climbs round a tower, with a long run back down.', body: []
  },
  thin: {
    hero: '/img/big-dipper.jpg', alt: 'Big Dipper track in Bangers and Smash!',
    desc: 'Big Dipper is a free browser racing track: a thin road high in the sky with no walls, then a huge dip into the water and back up. Play Bangers and Smash!',
    lead: 'A thin road high in the sky: no walls, banks, jumps and barrels, then a huge dip down into the water and back up.', body: []
  },
  soundwave: {
    hero: '/img/sound-waves.jpg', alt: 'Sound Waves track in Bangers and Smash!',
    desc: 'Sound Waves is a free browser racing track that goes up to 11: two crossroads and banking that flips at every crossing. Play it in Bangers and Smash!',
    lead: 'Pump up da\u2019 volume! A hi-fidelity criss-cross of a track that goes up to 11: two crossroads and banking that flips at every crossing.', body: []
  },
  bluebell: {
    hero: '/img/bluebell-woods.jpg', alt: 'Bluebell Woods dirt track in Bangers and Smash!',
    desc: 'Bluebell Woods is a free browser rally stage: a dirty, windy, bumpy dash through the trees with boulders and puddles to dodge. Play Bangers and Smash!',
    lead: 'A dirty, windy, bumpy rally stage through the woods. Watch out for boulders and puddles.', body: []
  },
  speedway: {
    hero: '/img/speedway-gonzales.jpg', alt: 'Speedway Gonzales banked track in Bangers and Smash!',
    desc: 'Speedway Gonzales is a free browser racing track: a fast, banked, Nascar-style oval where the paint gets scraped off. Play it in Bangers and Smash!',
    lead: 'A fast banked Nascar-style oval: paint-scraping, head-rush racing.', body: []
  },
  oval: {
    hero: '/img/deep-pan-pizza.jpg', alt: 'Deep Pan Pizza track, a pizza arena with pepperoni and olives, in Bangers and Smash!',
    desc: 'Deep Pan Pizza is a free browser racing track shaped like a pizza, with a cheesy pile-up of olives and exploding peppers. Play it in Bangers and Smash!',
    lead: 'A cheesy pizza-shaped pile-up of olives and exploding peppers!', body: []
  },
  technical: {
    hero: '/img/curly-wurly.jpg', alt: 'Curly Wurly twisty track in Bangers and Smash!',
    desc: 'Curly Wurly is a free browser racing track: a tight, twisty lunchtime snack with lots of braking and no room to relax. Play it in Bangers and Smash!',
    lead: 'A chewy, tight and twisty lunchtime snack, with lots of braking.', body: []
  },
  hills: {
    hero: '/img/the-hills-have-highs.jpg', alt: 'The hills have highs track in Bangers and Smash!',
    desc: 'The Hills Have Highs is a free browser racing track: a hillbilly scenic drive with steep drops to watch out for. Play it in Bangers and Smash!',
    lead: 'Your vacation destination in this hillbilly scenic drive. Watch out for steep drops.', body: []
  },
  barrels: {
    hero: '/img/roll-out-the-barrels.jpg', alt: 'Roll out the barrels track in Bangers and Smash!',
    desc: 'Roll out the barrels is a free browser racing track: an exploding minefield of a ride. Have a barrel of fun, or not, in Bangers and Smash!',
    lead: 'We\u2019ll have a barrel of fun... or not. An exploding minefield of a ride.', body: []
  },
  overpass: {
    hero: '/img/croydon-overpass.jpg', alt: 'Croydon Overpass track in Bangers and Smash!',
    title: 'Croydon Overpass – a track in Bangers and Smash!',
    desc: 'Straight Outta Croydon: a free browser racing track on a city of flyovers and underpasses in Technicolor South London. Play in Bangers and Smash!',
    h1: 'Croydon Overpass',
    lead: 'Straight Outta Croydon. The city that is South London in glorious Technicolor, with flyovers, underpasses and a lot of concrete.',
    body: []
  }
};

const TAIL = 'Free in your browser, no download. Play it in Bangers and Smash!';
export function pageList() {
  const list = [];
  for (const k of ['crystalpalace', 'palacecircuit', 'getaway', 'overpass', 'twister', 'thin', 'soundwave', 'bluebell', 'speedway', 'oval', 'technical', 'hills', 'barrels']) {
    const name = k === 'getaway' ? 'The Getaway' : makeTemplate(k).name, info = TEMPLATE_INFO[k], x = EXTRA[k] || {};
    const slug = slugify(name);
    list.push({
      key: k, name, slug, url: `${SITE}/${slug}/`, play: `/#${slug}`,
      title: x.title || `${name} – a track in Bangers and Smash!`,
      desc: x.desc || fit(info, TAIL),
      h1: x.h1 || name, lead: x.lead || info, body: x.body || [], hero: x.hero || null, alt: x.alt || ''
    });
  }
  return list;
}

const CSS = `:root{--bg:#1b1233;--panel:#2a1d4a;--ink:#f6d9b0;--dim:#b9a9d6;--amber:#ffb31f}
*{box-sizing:border-box}html{background:var(--bg)}
body{margin:0;background:var(--bg);color:var(--ink);font:18px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
main{max-width:760px;margin:0 auto;padding:20px 16px 56px}
nav{font-size:15px;color:var(--dim);margin-bottom:14px}nav a{color:var(--dim)}
h1{font:800 clamp(34px,8vw,56px)/1.02 Impact,"Arial Narrow",sans-serif;text-transform:uppercase;letter-spacing:.01em;margin:6px 0 12px;color:#fff}
h2{font-size:22px;margin:28px 0 6px;color:var(--amber)}p{margin:0 0 14px}a{color:var(--amber)}
.lead{font-size:21px}.fine{font-size:14px;color:var(--dim)}
.hero{display:block;width:100%;height:auto;border-radius:12px;margin:14px 0 18px;background:var(--panel)}
.play{display:inline-block;background:var(--amber);color:#1b1233;font-weight:800;font-size:22px;text-decoration:none;padding:14px 26px;border-radius:10px;margin:6px 0 10px}
.play:hover,.play:focus-visible{background:#ffd27a}
ul.tracks{list-style:none;padding:0;margin:18px 0;display:grid;gap:12px}
ul.tracks li{background:var(--panel);border-radius:10px;padding:14px 16px}ul.tracks a{font-weight:700;font-size:20px}ul.tracks p{margin:4px 0 0;font-size:16px;color:var(--dim)}
footer{margin-top:36px;font-size:14px;color:var(--dim)}`;

const head = (title, desc, url, image, extraLd) => `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="theme-color" content="#141414">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/png" href="/favicon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Bangers and Smash!">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="en_GB">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${image}">
<script type="application/ld+json">
${JSON.stringify(extraLd, null, 2)}
</script>
<style>${CSS}</style>
</head>
`;

const trackPage = (p) => {
  const image = SITE + (p.hero || '/src/share-card.png');
  const ld = [{
    '@context': 'https://schema.org', '@type': ['VideoGame', 'WebPage'], name: p.title, url: p.url, image, description: p.desc,
    applicationCategory: 'GameApplication', gamePlatform: 'Web browser', genre: ['Racing', 'Driving'], isAccessibleForFree: true, inLanguage: 'en',
    author: { '@type': 'Organization', name: 'Gunpowder Studios', url: 'https://www.gunpowderstudios.co.uk/' },
    isPartOf: { '@type': 'VideoGame', name: 'Bangers and Smash!', url: SITE + '/' }
  }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Bangers and Smash!', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Tracks', item: SITE + '/tracks/' },
      { '@type': 'ListItem', position: 3, name: p.name, item: p.url }]
  }];
  return head(p.title, p.desc, p.url, image, ld) + `<body>
<main>
<nav><a href="/">Bangers and Smash!</a> &rsaquo; <a href="/tracks/">Tracks</a> &rsaquo; ${esc(p.name)}</nav>
<h1>${esc(p.h1)}</h1>
<p class="lead">${esc(p.lead)}</p>
<p><a class="play" href="${p.play}">Play ${esc(p.name)} now</a></p>
${p.hero ? `<img class="hero" src="${p.hero}" width="1200" height="630" alt="${esc(p.alt)}">\n` : ''}${p.body.join('\n')}
<h2>About the game</h2>
<p>Bangers and Smash! is a free destruction derby racing game that runs in your browser or on your phone: no download, no login. Race solo against the rivals, play with friends, or build and share your own tracks.</p>
<p><a class="play" href="${p.play}">Play ${esc(p.name)}</a></p>
<footer>By <a href="https://www.gunpowderstudios.co.uk/">Gunpowder Studios</a> &middot; <a href="/tracks/">All tracks</a></footer>
</main>
</body>
</html>
`;
};

const indexPage = (list) => {
  const title = 'Tracks – Bangers and Smash! free browser racing game', desc = 'Every track in Bangers and Smash!, the free destruction derby racing game that runs in your browser: Crystal Palace Triangle, Crystal Palace Circuit, Croydon Overpass, the Twister and more.';
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: SITE + '/tracks/', description: desc, isPartOf: { '@type': 'VideoGame', name: 'Bangers and Smash!', url: SITE + '/' } }];
  return head(title, desc, SITE + '/tracks/', SITE + '/src/share-card.png', ld) + `<body>
<main>
<nav><a href="/">Bangers and Smash!</a> &rsaquo; Tracks</nav>
<h1>Tracks</h1>
<p class="lead">Pick a track and play it free in your browser.</p>
<ul class="tracks">
${list.map((p) => `<li><a href="/${p.slug}/">${esc(p.name)}</a><p>${esc(p.lead)}</p></li>`).join('\n')}
</ul>
<p><a class="play" href="/">Play Bangers and Smash!</a></p>
<footer>By <a href="https://www.gunpowderstudios.co.uk/">Gunpowder Studios</a></footer>
</main>
</body>
</html>
`;
};

const sitemap = (list) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE}/tracks/</loc>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
${list.map((p) => `  <url>
    <loc>${p.url}</loc>
    <changefreq>monthly</changefreq>
    <priority>${p.key === 'crystalpalace' ? '0.9' : '0.6'}</priority>
  </url>`).join('\n')}
</urlset>
`;

/** every generated file, as { 'crystal-palace/index.html': '<html>…' } */
export function buildAll() {
  const list = pageList(), out = { 'tracks/index.html': indexPage(list), 'sitemap.xml': sitemap(list) };
  for (const p of list) out[`${p.slug}/index.html`] = trackPage(p);
  // the town track used to live at /crystal-palace/: that address now points to the Triangle (canonical + refresh, kept out of the index)
  const tri = list.find((p) => p.key === 'crystalpalace');
  out['crystal-palace/index.html'] = `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><title>${esc(tri.title)}</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${tri.url}">
<meta http-equiv="refresh" content="0; url=/${tri.slug}/">
</head><body><p>This track is now <a href="/${tri.slug}/">${esc(tri.name)}</a>.</p></body></html>
`;
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = buildAll();
  for (const [path, text] of Object.entries(out)) { mkdirSync(dirname(join(ROOT, path)), { recursive: true }); writeFileSync(join(ROOT, path), text); }
  console.log(`wrote ${Object.keys(out).length} files:`, Object.keys(out).join(', '));
}
