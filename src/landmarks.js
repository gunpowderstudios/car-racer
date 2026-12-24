// Real buildings, painted from photographs: when a building in the editor is called "Everyman Cinema" or "The Westow House" it gets its own front
// (instead of the plain rows of windows) and a few solid-looking extras (the cinema's canopy and neon sign, the pub's lamp post and wall).
// Everything is drawn with canvas paint, so there are no picture files to load. The front is the +z side of the building, the same side as the name board.
import * as THREE from 'three';
import * as S from './landmarkShops.js';

const key = (n) => String(n || '').toLowerCase().replace(/[^a-z]/g, '');

/** The landmark this building name stands for, or null for an ordinary building. */
export function landmarkFor(name) {
  const k = key(name);
  if (k.includes('everyman')) return LANDMARKS.everyman;
  if (k.includes('westowhouse')) return LANDMARKS.westow;
  if (k.includes('bambino')) return LANDMARKS.bambino;
  if (k.includes('zola')) return LANDMARKS.zolas;
  if (k.includes('iceland')) return LANDMARKS.iceland;
  if (k.includes('littlepalace') || k.includes('crystalpantry')) return LANDMARKS.cafe;
  if (k.includes('whitehart')) return LANDMARKS.whitehart;
  if (k.includes('alma')) return LANDMARKS.alma;
  if (k.includes('greekchurch') || k.includes('greekorthodox')) return LANDMARKS.church;
  if (k.includes('nando')) return LANDMARKS.nandos;
  if (k.includes('alistair')) return LANDMARKS.alistairs;
  if (k.includes('tofu')) return LANDMARKS.tofu;
  if (k.includes('sparrowhawk')) return LANDMARKS.sparrowhawk;
  if (k.includes('palazzo')) return LANDMARKS.palazzo;
  if (k.includes('martinco')) return LANDMARKS.martin;
  if (k.includes('booksellercrow')) return LANDMARKS.bookseller;
  if (k.includes('library')) return LANDMARKS.library;
  if (k.includes('sefgrove')) return LANDMARKS.sefgrove;
  if (k.includes('bluetit')) return LANDMARKS.bluetit;
  if (k.includes('sainsbury')) return LANDMARKS.sainsburys;
  if (k.includes('dsolo')) return LANDMARKS.dsolos;
  if (k.includes('albert')) return LANDMARKS.albert;
  if (k.includes('morley')) return LANDMARKS.morleys;
  if (k.includes('rotibro')) return LANDMARKS.roti;
  if (k.includes('kims') || k.includes('newsagent')) return LANDMARKS.kims;
  return null;
}

const P = 40;                      // painted pixels per metre of wall
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, rep = false) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const seeded = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

/** The material for the front of a landmark building (W x H metres), painted by its own painter. */
export function landmarkFront(lm, W, H) {
  const w = Math.round(W * P), h = Math.round(H * P), c = canvas(w, h), e = canvas(w, h), g = c.getContext('2d'), ge = e.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h);                     // (the second picture is what glows: lit windows, neon, bulbs)
  lm.paint(g, ge, w, h, W, H);
  return new THREE.MeshStandardMaterial({ map: tex(c), emissive: 0xffffff, emissiveMap: tex(e), emissiveIntensity: 1, roughness: 0.92, metalness: 0 });
}

// ------------------------------------------------------------------------------------------------------------------ Everyman Cinema (Westow Street)
// Photo layout is in photo pixels (facade 1910 across x 1380 tall, starting 100 px in from the left); it is scaled to the height and centred, with plain
// bays added each side when the building is wider than the photo.
function paintEveryman(g, e, w, h) {
  const s = h / 1380, ox = (w - 1910 * s) / 2, X = (x) => ox + (x - 100) * s, Y = (y) => (y - 10) * s;
  const R = (col, x0, y0, x1, y1, ctx = g) => { ctx.fillStyle = col; ctx.fillRect(X(x0), Y(y0), (x1 - x0) * s, (y1 - y0) * s); };
  const WALL = '#9d9d9f', DARK = '#4a4d51', PALE = '#b6b6b8', BLACK = '#15161a';
  g.fillStyle = WALL; g.fillRect(0, 0, w, h);
  R('#8c8c8f', 0, 10, 2200, 38); R('#8c8c8f', -400, 10, 100, 38);
  // weathering streaks
  const rnd = seeded(41); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(60,60,64,${0.03 + rnd() * 0.05})`; g.fillRect(rnd() * w, 0, 2 + rnd() * 5, h * (0.2 + rnd() * 0.5)); }
  // the big pale name across the top
  g.fillStyle = PALE; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `900 ${Math.round(300 * s / 0.72)}px Arial, Helvetica, sans-serif`;
  g.fillText('EVERYMAN', X(950), Y(305), 1230 * s);
  // dark band under the name, pilasters with capitals, window surrounds
  R(DARK, 270, 268, 1950, 296);
  const pilaster = (x0, x1, y0) => { R(DARK, x0 - 22, y0, x1 + 22, y0 + 52); R(DARK, x0, y0 + 52, x1, 830); R('#3c3f43', x0 + (x1 - x0) * 0.78, y0 + 52, x1, 830); };
  pilaster(272, 372, 318); pilaster(1527, 1650, 160); pilaster(1842, 1948, 160); pilaster(48, 150, 338);
  const win = (x0, y0, x1, y1, lit) => {
    g.fillStyle = '#262b31'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = lit ? '#ecd18c' : '#4b5663'; g.fillRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6);
    if (lit) { e.fillStyle = '#d9a94a'; e.fillRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6); } else { g.fillStyle = 'rgba(210,225,240,.22)'; g.fillRect(x0 + 3, y0 + 3, x1 - x0 - 6, (y1 - y0) * 0.35); }
    g.strokeStyle = '#25292e'; g.lineWidth = Math.max(1.5, s * 6);
    for (let k = 1; k < 3; k++) { g.beginPath(); g.moveTo(x0 + (x1 - x0) * k / 3, y0); g.lineTo(x0 + (x1 - x0) * k / 3, y1); g.stroke(); }
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x0, y0 + (y1 - y0) * k / 4); g.lineTo(x1, y0 + (y1 - y0) * k / 4); g.stroke(); }
  };
  const winP = (x0, y0, x1, y1, lit) => win(X(x0), Y(y0), X(x1), Y(y1), lit);
  R(DARK, 402, 292, 742, 616); R(WALL, 420, 420, 550, 596); winP(578, 382, 716, 592, false);
  R(DARK, 1122, 292, 1522, 612); winP(1156, 318, 1314, 530, true); R(WALL, 1342, 322, 1496, 482);
  R(DARK, 148, 402, 292, 626); winP(165, 432, 278, 618, false);
  winP(1668, 248, 1832, 470, false);
  // padding bays either side when the building is wider than the photo
  const bay = (cx) => { g.fillStyle = DARK; g.fillRect(cx - 80 * s, Y(402), 160 * s, 224 * s); win(cx - 58 * s, Y(430), cx + 58 * s, Y(618), false); };
  for (let cx = X(100) - 175 * s; cx > 30 * s; cx -= 290 * s) bay(cx);
  for (let cx = X(2010) + 175 * s; cx < w - 30 * s; cx += 290 * s) bay(cx);
  // the dark balcony band with its glass and railings
  R(DARK, 355, 690, 1612, 892); R('#2f3438', 455, 742, 1466, 832);
  for (let x = 455; x < 1466; x += 72) R('#1f2326', x, 742, x + 7, 832);
  R('#c79e4d', 0, 0, 0, 0);
  g.fillStyle = '#2b2e32'; g.fillRect(0, Y(788), w, 7 * s); g.fillRect(0, Y(812), w, 5 * s); g.fillRect(0, Y(862), w, 6 * s);
  g.fillStyle = '#d2a95a'; g.font = `600 ${Math.round(62 * s / 0.72)}px Georgia, "Times New Roman", serif`; g.fillText('EVERYMAN', X(885), Y(858), 470 * s);
  // the canopy sits in front of this black strip (see everymanExtras)
  g.fillStyle = BLACK; g.fillRect(0, Y(826), w, 160 * s);
  // ground floor: dark base, glowing entrance, posters, a Christmas tree
  g.fillStyle = '#3b3e41'; g.fillRect(0, Y(986), w, h - Y(986));
  R('#a5a5a6', 244, 990, 336, 1290); R('#a5a5a6', 1490, 990, 1614, 1290);
  R('#c98a3c', 430, 1000, 1482, 1388); e.fillStyle = '#f3b24e'; e.fillRect(X(430), Y(1000), 1052 * s, 388 * s);
  const gl = e.createLinearGradient(0, Y(1000), 0, Y(1388)); gl.addColorStop(0, '#ffe08a'); gl.addColorStop(1, '#c4702a'); e.fillStyle = gl; e.fillRect(X(430), Y(1000), 1052 * s, 388 * s);
  for (let x = 430; x <= 1482; x += 105) R(BLACK, x, 1000, x + 9, 1388);
  R(BLACK, 430, 1082, 1482, 1092); R(BLACK, 430, 1298, 1482, 1308);
  R('#e2572a', 692, 1090, 772, 1332); e.fillStyle = '#9a3a16'; e.fillRect(X(692), Y(1090), 80 * s, 242 * s);
  g.fillStyle = '#1f5a2c'; g.beginPath(); g.moveTo(X(1345), Y(1030)); g.lineTo(X(1410), Y(1335)); g.lineTo(X(1280), Y(1335)); g.closePath(); g.fill();
  const r2 = seeded(7); for (let i = 0; i < 60; i++) { const t = r2(), px = 1345 + (r2() - 0.5) * 130 * t, py = 1040 + t * 285; e.fillStyle = r2() < 0.7 ? '#ffe27a' : '#ff7a5a'; e.beginPath(); e.arc(X(px), Y(py), 3.2 * s + 0.8, 0, 7); e.fill(); g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(X(px), Y(py), 2.6 * s + 0.6, 0, 7); g.fill(); }
  R(BLACK, 55, 1090, 237, 1202); R('#f0f0f0', 80, 1100, 207, 1192); R('#e83f93', 80, 1100, 112, 1192); R(BLACK, 62, 1210, 238, 1338); R('#3a3030', 78, 1224, 222, 1324); R('#d9a98f', 120, 1255, 180, 1275);
  R(BLACK, 1748, 1024, 1962, 1172); R('#8a4a1a', 1764, 1040, 1946, 1156); e.fillStyle = '#6d3a14'; e.fillRect(X(1764), Y(1040), 182 * s, 116 * s); R('#2c4a2c', 1830, 1060, 1880, 1150);
  R(BLACK, 1748, 1178, 1962, 1308); R('#d3b37e', 1764, 1194, 1946, 1294); e.fillStyle = '#6a5636'; e.fillRect(X(1764), Y(1194), 182 * s, 100 * s);
  R('#7d7d80', 0, 1386, 2300, 1400); R('#7d7d80', -400, 1386, 100, 1400);
}

function everymanExtras(holder, W, H, D) {
  const grp = new THREE.Group(), black = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.7 });
  // the canopy: a black slab sticking out over the pavement with the films on it (Passport to Palace, Jurassic Park) and a string of yellow bulbs
  const cw = 1024, ch = 128, cc = canvas(cw, ch), cg = cc.getContext('2d'), ce = canvas(cw, ch), cge = ce.getContext('2d');
  cg.fillStyle = '#15161a'; cg.fillRect(0, 0, cw, ch); cge.fillStyle = '#000'; cge.fillRect(0, 0, cw, ch);
  cg.textBaseline = 'middle'; cg.textAlign = 'center';
  cg.fillStyle = '#d2a95a'; cg.font = '600 34px Georgia, serif'; cg.fillText('EVERYMAN CINEMA', cw * 0.1, ch * 0.5, 190); cg.fillText('EVERYMAN CINEMA', cw * 0.9, ch * 0.5, 190);
  const FILMS = [['PASSPORT', 'TO PALACE'], ['JURASSIC', 'PARK']];                 // (what's on at the Everyman: two lines each, on the canopy; the second picture makes them glow)
  for (const [ctx, col] of [[cg, '#f4f4f4'], [cge, '#fff']]) {
    ctx.fillStyle = col; ctx.font = '700 38px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    FILMS.forEach((f, i) => { const x = cw * (0.35 + i * 0.3); ctx.fillText(f[0], x, ch * 0.3, 260); ctx.fillText(f[1], x, ch * 0.68, 260); });
  }
  const front = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(cc), emissive: 0xffffff, emissiveMap: tex(ce), roughness: 0.8 });
  const depth = 1.7, top = H * 0.4, thick = H * 0.11;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(W, thick, depth), [black, black, black, black, front, black]);
  canopy.position.set(0, top - thick / 2, D / 2 + depth / 2); canopy.castShadow = true; canopy.receiveShadow = true; canopy.frustumCulled = false; grp.add(canopy);
  const n = Math.floor(W / 0.5), bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd45a }), n), m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { m.makeTranslation(-W / 2 + 0.25 + i * (W - 0.5) / Math.max(1, n - 1), top - thick - 0.12 + (i % 2 ? 0.1 : 0), D / 2 + depth - 0.1); bulbs.setMatrixAt(i, m); }
  bulbs.frustumCulled = false; grp.add(bulbs);
  // the hanging neon sign (EV / ERY / MAN in red), lettered on both faces
  const sc = canvas(128, 256), sg = sc.getContext('2d'), se = canvas(128, 256), sge = se.getContext('2d');
  sg.fillStyle = '#16171a'; sg.fillRect(0, 0, 128, 256); sge.fillStyle = '#000'; sge.fillRect(0, 0, 128, 256);
  for (const [ctx, col] of [[sg, '#ff4a3a'], [sge, '#ff4a3a']]) { ctx.fillStyle = col; ctx.font = '900 62px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('EV', 64, 46); ctx.fillText('ERY', 64, 128); ctx.fillText('MAN', 64, 210); }
  const sign = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(sc), emissive: 0xffffff, emissiveMap: tex(se), roughness: 0.6 });
  const neon = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.1, 1.6), [sign, sign, black, black, black, black]);
  neon.position.set(-1.6, H * 0.72, D / 2 + 1.0); neon.frustumCulled = false; neon.castShadow = true; grp.add(neon);
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ The Westow House (corner of Westow Hill)
function paintWestow(g, e, w, h) {
  const BRICK = '#b3924d', STUCCO = '#ebe5d4', NAVY = '#1c2a4c', SLATE = '#3b4350', rnd = seeded(5);
  g.fillStyle = BRICK; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(70,45,10,.10)'; g.fillRect(0, y, w, 1.5); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(60,40,10,${0.04 + rnd() * 0.06})`; g.fillRect(rnd() * w, rnd() * h * 0.7, 6 + rnd() * 10, 3); }
  const bays = [4, 4, 8, 4, 4, 4], total = bays.reduce((a, b) => a + b, 0), u = w / total, edges = [0]; bays.forEach((b, i) => edges.push(edges[i] + b * u));
  const F = (f) => f * h, glass = (x0, y0, x1, y1, lit) => {
    g.fillStyle = STUCCO; g.fillRect(x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12);
    g.fillStyle = lit ? '#e6b45a' : '#262b36'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (lit) { e.fillStyle = '#d29a3c'; e.fillRect(x0, y0, x1 - x0, y1 - y0); } else { g.fillStyle = 'rgba(160,185,215,.20)'; g.fillRect(x0, y0, x1 - x0, (y1 - y0) * 0.3); }
    g.strokeStyle = '#d9d3c1'; g.lineWidth = 3; g.beginPath(); g.moveTo((x0 + x1) / 2, y0); g.lineTo((x0 + x1) / 2, y1); g.moveTo(x0, y0 + (y1 - y0) * 0.42); g.lineTo(x1, y0 + (y1 - y0) * 0.42); g.stroke();
  };
  const tri = (x0, x1, yb, hh) => { g.fillStyle = STUCCO; g.beginPath(); g.moveTo(x0, yb); g.lineTo((x0 + x1) / 2, yb - hh); g.lineTo(x1, yb); g.closePath(); g.fill(); };
  const arc = (x0, x1, yb, hh) => { g.fillStyle = STUCCO; g.beginPath(); g.moveTo(x0, yb); g.quadraticCurveTo((x0 + x1) / 2, yb - hh * 2, x1, yb); g.closePath(); g.fill(); };
  // the mansard roof, its dormers and the two white gables
  g.fillStyle = SLATE; g.fillRect(0, 0, w, F(0.17));
  for (let y = 0; y < F(0.17); y += 8) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, w, 1.5); }
  bays.forEach((b, i) => {
    const cx = (edges[i] + edges[i + 1]) / 2, ww = Math.min(b * u * 0.4, 70);
    if (i === 0 || i === bays.length - 1) { g.fillStyle = STUCCO; g.beginPath(); g.moveTo(cx - b * u * 0.34, F(0.17)); g.lineTo(cx - b * u * 0.34, F(0.07)); g.lineTo(cx, 0); g.lineTo(cx + b * u * 0.34, F(0.07)); g.lineTo(cx + b * u * 0.34, F(0.17)); g.closePath(); g.fill(); glass(cx - ww / 2, F(0.075), cx + ww / 2, F(0.15), false); }
    else if (b === 4) { glass(cx - ww / 2, F(0.06), cx + ww / 2, F(0.15), false); tri(cx - ww / 2 - 10, cx + ww / 2 + 10, F(0.06) - 6, F(0.04)); }
  });
  // balustrade
  g.fillStyle = STUCCO; g.fillRect(0, F(0.17), w, F(0.012)); g.fillRect(0, F(0.215), w, F(0.014));
  for (let x = 4; x < w; x += 15) g.fillRect(x, F(0.182), 7, F(0.033));
  // quoins: stucco blocks up each bay edge
  for (let i = 1; i < bays.length; i++) { const x = edges[i] - 14; g.fillStyle = STUCCO; g.fillRect(x, F(0.23), 28, F(0.49)); g.fillStyle = 'rgba(80,60,30,.35)'; for (let y = F(0.23); y < F(0.72); y += F(0.035)) g.fillRect(x, y, 28, 2); }
  g.fillStyle = STUCCO; g.fillRect(0, F(0.23), 14, F(0.49)); g.fillRect(w - 14, F(0.23), 14, F(0.49));
  // two rows of windows (the middle bay is a wide triple), pediments over the lower row, wreaths in some
  bays.forEach((b, i) => {
    const x0 = edges[i], bw = b * u, cx = x0 + bw / 2, ww = b === 8 ? bw * 0.7 : bw * 0.36;
    for (const [y0, y1, lower] of [[0.265, 0.43, false], [0.525, 0.68, true]]) {
      if (b === 8) { glass(cx - ww / 2, F(y0), cx + ww / 2, F(y1), lower && i % 2 === 0); g.fillStyle = STUCCO; for (const k of [1, 2]) g.fillRect(cx - ww / 2 + ww * k / 3 - 5, F(y0), 10, F(y1 - y0)); }
      else glass(cx - ww / 2, F(y0), cx + ww / 2, F(y1), lower && (i % 2 === 1));
      if (lower) { (i % 2 ? arc : tri)(cx - ww / 2 - 12, cx + ww / 2 + 12, F(y0) - 7, F(0.05)); g.fillStyle = STUCCO; g.fillRect(cx - ww / 2 - 10, F(y1) + 6, ww + 20, 8); }
      else { g.fillStyle = STUCCO; g.fillRect(cx - ww / 2 - 10, F(y0) - 14, ww + 20, 8); }
      if (lower) { g.strokeStyle = '#2f6b3d'; g.lineWidth = 5; g.beginPath(); g.arc(cx, F(y0 + 0.07), 15, 0, 7); g.stroke(); g.fillStyle = '#c43a3a'; g.beginPath(); g.arc(cx + 9, F(y0 + 0.07) + 12, 3, 0, 7); g.fill(); }
    }
  });
  // the cornice over the ground floor
  g.fillStyle = STUCCO; g.fillRect(0, F(0.69), w, F(0.03)); for (let x = 0; x < w; x += 11) { g.fillStyle = 'rgba(70,60,40,.35)'; g.fillRect(x, F(0.712), 5, F(0.012)); }
  // the navy pub front: name board, big warm windows, pilasters
  g.fillStyle = NAVY; g.fillRect(0, F(0.72), w, h - F(0.72));
  g.fillStyle = '#121c36'; g.fillRect(0, F(0.725), w, F(0.075));
  const wh = F(0.055);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#f2f2f2'; g.font = `700 ${Math.round(wh * 0.85)}px Georgia, "Times New Roman", serif`; g.fillText('WESTOW', u * 1.2, F(0.762), u * 3);
  const tw = g.measureText('WESTOW').width; g.font = `400 ${Math.round(wh * 0.85)}px Georgia, "Times New Roman", serif`; g.fillText('HOUSE', u * 1.2 + Math.min(tw, u * 3) + 4, F(0.762), u * 2.5);
  bays.forEach((b, i) => {
    const x0 = edges[i], bw = b * u, pad = bw * 0.1;
    g.fillStyle = '#25345c'; g.fillRect(x0 - 8, F(0.80), 16, F(0.2));
    g.fillStyle = '#2d2519'; g.fillRect(x0 + pad, F(0.82), bw - 2 * pad, F(0.15));
    e.fillStyle = '#b87b2e'; e.fillRect(x0 + pad, F(0.82), bw - 2 * pad, F(0.15));
    g.fillStyle = '#e1a653'; for (let k = 0; k < 8; k++) { g.fillRect(x0 + pad + 6 + rnd() * (bw - 2 * pad - 12), F(0.84) + rnd() * F(0.09), 14, 10); }
    g.fillStyle = '#16213d'; const n = Math.round(bw / 52); for (let k = 0; k <= n; k++) g.fillRect(x0 + pad + k * (bw - 2 * pad) / n - 3, F(0.82), 6, F(0.15));
    g.fillRect(x0 + pad, F(0.88), bw - 2 * pad, 6);
  });
  // a little Christmas tree and a blue star by the corner
  const tx = w - u * 0.7; g.fillStyle = '#1f5a2c'; g.beginPath(); g.moveTo(tx, F(0.80)); g.lineTo(tx + 34, F(0.98)); g.lineTo(tx - 34, F(0.98)); g.closePath(); g.fill();
  for (let k = 0; k < 24; k++) { const t = rnd(), px = tx + (rnd() - 0.5) * 60 * t, py = F(0.81) + t * F(0.16); g.fillStyle = k % 2 ? '#e0a02a' : '#3f6fe0'; e.fillStyle = g.fillStyle; g.beginPath(); g.arc(px, py, 3.2, 0, 7); g.fill(); e.beginPath(); e.arc(px, py, 3.2, 0, 7); e.fill(); }
  g.fillStyle = '#3d6bff'; e.fillStyle = '#3d6bff'; for (const c of [g, e]) { c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 7 : 16, a = -Math.PI / 2 + k * Math.PI / 5; c.lineTo(tx + Math.cos(a) * r, F(0.775) + Math.sin(a) * r); } c.closePath(); c.fill(); }
}

function westowExtras(holder, W, H, D) {
  const grp = new THREE.Group(), black = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6 }), navy = new THREE.MeshStandardMaterial({ color: 0x1c2a4c, roughness: 0.9 }), leaf = new THREE.MeshStandardMaterial({ color: 0x2f5a2c, roughness: 1 });
  // the low navy wall along the pavement, with hedges behind it
  const wall = new THREE.Mesh(new THREE.BoxGeometry(W * 0.8, 1.0, 0.3), navy); wall.position.set(0, 0.5, D / 2 + 2.2); wall.castShadow = true; wall.receiveShadow = true; wall.frustumCulled = false; grp.add(wall);
  const rnd = seeded(11);
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.8 + rnd() * 0.4, 8, 6), leaf); b.position.set(-W * 0.36 + i * W * 0.09, 1.2, D / 2 + 1.7); b.scale.y = 0.85; b.castShadow = true; b.frustumCulled = false; grp.add(b); }
  // the tall black street lamp that stands in front of the pub
  const lx = W * 0.13, lz = D / 2 + 2.8, pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 6.4, 8), black); pole.position.set(lx, 3.2, lz); pole.castShadow = true; grp.add(pole);
  const arm = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 12, Math.PI), black); arm.position.set(lx - 0.55, 6.4, lz); grp.add(arm);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.28, 12), black); shade.position.set(lx - 1.1, 6.2, lz); grp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff1c4 })); bulb.position.set(lx - 1.1, 6.02, lz); grp.add(bulb);
  grp.traverse((o) => { o.frustumCulled = false; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ Bambino (vintage shop) and Zola's (cafe), side by side on Westow Hill
function paintBambino(g, e, w, h) {
  const rnd = seeded(23), F = (f) => f * h, G = (f) => f * w;
  // the brick terrace above the shop: yellow stock brick, a red band, two sash windows and a chimney
  g.fillStyle = '#8a7a5a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < F(0.43); y += 7) { g.fillStyle = 'rgba(40,30,15,.22)'; g.fillRect(0, y, w, 1.5); }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd() < 0.3 ? '120,60,40' : '50,40,25'},${0.08 + rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * F(0.43), 9, 4); }
  g.fillStyle = '#9b4a3a'; g.fillRect(0, F(0.30), w, F(0.025));
  for (const cx of [0.28, 0.66]) { const x0 = G(cx) - 22, x1 = G(cx) + 22; g.fillStyle = '#e6dfcd'; g.fillRect(x0 - 6, F(0.07) - 6, x1 - x0 + 12, F(0.2) + 12); g.fillStyle = '#44586c'; g.fillRect(x0, F(0.07), x1 - x0, F(0.2)); g.fillStyle = 'rgba(220,230,240,.3)'; g.fillRect(x0, F(0.07), x1 - x0, F(0.06)); g.fillStyle = '#e6dfcd'; g.fillRect(x0, F(0.165), x1 - x0, 4); g.fillRect(G(cx) - 2, F(0.07), 4, F(0.2)); }
  g.fillStyle = '#b36d50'; g.fillRect(G(0.84), 0, 34, F(0.2));
  // the cream shop front
  g.fillStyle = '#ead7a0'; g.fillRect(0, F(0.43), w, h - F(0.43));
  g.fillStyle = '#f2e5b8'; g.fillRect(0, F(0.43), w, F(0.03)); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, F(0.46), w, 4);
  g.fillStyle = '#4a3d28'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `italic 600 ${Math.round(F(0.022))}px Georgia, serif`; g.fillText('@BambinoVintageShop', G(0.08), F(0.445), G(0.4));
  g.textAlign = 'right'; g.fillText('07956 323164', G(0.94), F(0.445), G(0.3));
  g.fillStyle = '#2a2118'; g.fillRect(G(0.3), F(0.53), G(0.5), F(0.12)); g.strokeStyle = '#6a5a3a'; g.lineWidth = 3; g.strokeRect(G(0.3) + 3, F(0.53) + 3, G(0.5) - 6, F(0.12) - 6);
  g.fillStyle = '#e2c98a'; g.textAlign = 'center'; g.font = `900 ${Math.round(F(0.075))}px Georgia, "Times New Roman", serif`; g.fillText('BAMBINO', G(0.55), F(0.592), G(0.46));
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, F(0.66), w, F(0.08));
  g.fillStyle = '#26262a'; g.fillRect(G(0.06), F(0.745), G(0.74), F(0.04));
  // the roller shutter (a grille over the dark shop window, then solid slats), the pale door with its fanlight, and the side pillars
  g.fillStyle = '#2d251d'; g.fillRect(G(0.1), F(0.79), G(0.66), F(0.11));
  for (let i = 0; i < 70; i++) { g.fillStyle = ['#7a5a3a', '#b99a52', '#566a8a', '#a8a8a0'][i % 4]; g.fillRect(G(0.12) + rnd() * G(0.62), F(0.80) + rnd() * F(0.08), 12, 18); }
  g.fillStyle = '#d6b94e'; g.fillRect(G(0.42), F(0.805), G(0.1), F(0.095)); g.strokeStyle = '#3a3426'; g.lineWidth = 2; g.strokeRect(G(0.42), F(0.805), G(0.1), F(0.095));
  g.fillStyle = '#1d1d20'; g.fillRect(G(0.1), F(0.9), G(0.66), F(0.085)); for (let y = F(0.9); y < F(0.985); y += 7) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(G(0.1), y, G(0.66), 2); }
  g.strokeStyle = 'rgba(30,30,32,.7)'; g.lineWidth = 2; for (let y = F(0.79); y < F(0.9); y += 7) { g.beginPath(); g.moveTo(G(0.1), y); g.lineTo(G(0.76), y); g.stroke(); }
  g.fillStyle = '#18181a'; g.fillRect(G(0.1), F(0.79), 6, F(0.195)); g.fillRect(G(0.43), F(0.79), 5, F(0.195)); g.fillRect(G(0.76), F(0.79), 6, F(0.195));
  g.fillStyle = '#e8d49a'; g.fillRect(G(0.8), F(0.79), G(0.13), F(0.195)); g.fillStyle = '#2a2a2c'; g.fillRect(G(0.81), F(0.795), G(0.11), F(0.03));
  g.fillStyle = '#f0e2bc'; g.fillRect(G(0.815), F(0.83), G(0.1), F(0.155)); g.strokeStyle = '#b8a674'; g.lineWidth = 2; for (const [a, b, c, d] of [[0.825, 0.84, 0.045, 0.055], [0.87, 0.84, 0.04, 0.055], [0.825, 0.91, 0.045, 0.06], [0.87, 0.91, 0.04, 0.06]]) g.strokeRect(G(a), F(b), G(c), F(d));
  g.fillStyle = '#d3bf86'; g.fillRect(0, F(0.5), G(0.05), h - F(0.5)); g.fillRect(G(0.95), F(0.5), G(0.05), h - F(0.5));
  g.fillStyle = '#7c7a74'; g.fillRect(0, F(0.985), w, h - F(0.985));
}

function paintZolas(g, e, w, h) {
  const rnd = seeded(31), F = (f) => f * h, G = (f) => f * w;
  // the white-painted wall above the shop, with a dark frame round the shop front
  g.fillStyle = '#d7d8d2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(90,90,80,${0.03 + rnd() * 0.07})`; g.fillRect(rnd() * w, 0, 3 + rnd() * 8, F(0.3 + rnd() * 0.4)); }
  g.fillStyle = '#2b2f33'; g.fillRect(0, 0, w, F(0.04)); g.fillStyle = '#a9a9a3'; g.fillRect(0, F(0.04), w, F(0.012));
  g.fillStyle = '#28363e'; g.fillRect(G(0.62), F(0.12), G(0.25), F(0.22)); g.fillStyle = '#c8c8c2'; g.fillRect(G(0.62) - 5, F(0.12) - 5, G(0.25) + 10, 5);
  g.fillStyle = '#1d282f'; g.fillRect(0, F(0.42), w, F(0.1)); g.fillStyle = '#2f3d45'; g.fillRect(0, F(0.52), w, 6);
  g.fillStyle = '#2a343b'; for (const x of [0, w - G(0.06)]) { g.fillRect(x, F(0.4), G(0.06), h - F(0.4)); g.fillStyle = '#3a4a54'; g.fillRect(x - 4, F(0.4), G(0.06) + 8, F(0.04)); g.fillStyle = '#2a343b'; }
  // the glass front, glowing warm (the awning hangs in front of it)
  g.fillStyle = '#12171a'; g.fillRect(G(0.06), F(0.52), G(0.88), F(0.47));
  e.fillStyle = '#6d4a1e'; e.fillRect(G(0.1), F(0.62), G(0.8), F(0.3));
  for (let i = 0; i < 30; i++) { g.fillStyle = ['#f1ede0', '#c98b3d', '#3d7a52'][i % 3]; g.fillRect(G(0.12) + rnd() * G(0.74), F(0.6) + rnd() * F(0.26), 12, 16); }
  g.fillStyle = '#12171a'; for (let x = 0.06; x <= 0.94; x += 0.145) g.fillRect(G(x) - 3, F(0.52), 6, F(0.47));
  g.fillStyle = '#8a8680'; g.fillRect(0, F(0.985), w, h - F(0.985));
}

function zolasExtras(holder, W, H, D) {
  const grp = new THREE.Group(), navy = new THREE.MeshStandardMaterial({ color: 0x1c2748, roughness: 0.9, side: THREE.DoubleSide }), leaf = new THREE.MeshStandardMaterial({ color: 0x4f7a52, roughness: 1 });
  // the big navy awning, sloping out over the pavement, with the name in pale blue
  const c = canvas(1024, 512), g = c.getContext('2d'); g.fillStyle = '#1c2748'; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = 'rgba(255,255,255,.05)'; for (let x = 0; x < 1024; x += 64) g.fillRect(x, 0, 3, 512);
  g.fillStyle = '#8fc0ee'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 230px Arial, Helvetica, sans-serif'; g.fillText('ZOLA’S', 512, 270, 880);
  const m = new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.85, side: THREE.DoubleSide });
  const aw = W * 0.92, top = H * 0.5, dy = 2.0, dz = 2.3, L = Math.hypot(dy, dz), th = Math.asin(dz / L);
  const awning = new THREE.Mesh(new THREE.PlaneGeometry(aw, L), m); awning.rotation.x = -th; awning.position.set(0, top - dy / 2, D / 2 + dz / 2); awning.castShadow = true; awning.frustumCulled = false; grp.add(awning);
  const val = new THREE.Mesh(new THREE.BoxGeometry(aw, 0.45, 0.06), navy); val.position.set(0, top - dy - 0.2, D / 2 + dz); val.frustumCulled = false; grp.add(val);
  // planters with plants on the pavement
  for (let i = 0; i < 3; i++) { const x = -W * 0.2 + i * W * 0.22, box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 0.8), navy); box.position.set(x, 0.4, D / 2 + 1.6); box.castShadow = true; grp.add(box); const pl = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), leaf); pl.position.set(x, 1.05, D / 2 + 1.6); pl.scale.y = 0.8; grp.add(pl); }
  grp.traverse((o) => { o.frustumCulled = false; });
  holder.add(grp);
}

export const LANDMARKS = {
  everyman: { body: '#9c9c9e', paint: paintEveryman, extras: everymanExtras },
  westow: { body: '#b3924d', paint: paintWestow, extras: westowExtras },
  bambino: { body: '#8a7a5a', paint: paintBambino, extras: null },
  zolas: { body: '#d7d8d2', paint: paintZolas, extras: zolasExtras },
  iceland: { body: '#c8b9b0', paint: S.paintIceland, extras: null },
  cafe: { body: '#b99d5f', paint: S.paintCafe, extras: S.cafeExtras },
  whitehart: { body: '#b79c5f', paint: S.paintWhiteHart, extras: S.whiteHartExtras },
  alma: { body: '#a4aec6', paint: S.paintAlma, extras: null },
  church: { body: '#a39b88', paint: S.paintChurch, extras: S.churchExtras },
  nandos: { body: '#6a6f74', paint: S.paintNandos, extras: null },
  alistairs: { body: '#e6e3dc', paint: S.paintAlistairs, extras: S.alistairsExtras },
  tofu: { body: '#e6e3dc', paint: S.paintTofu, extras: S.tofuExtras },
  sparrowhawk: { body: '#b79c60', paint: S.paintSparrowhawk, extras: S.sparrowhawkExtras },
  palazzo: { body: '#e0dccb', paint: S.paintPalazzo, extras: null },
  bookseller: { body: '#4d4e50', paint: S.paintBookseller, extras: null },
  martin: { body: '#b9a98a', paint: S.paintMartin, extras: null },
  library: { body: '#b3573b', paint: S.paintLibrary, extras: null },
  sefgrove: { body: '#a9573e', paint: S.paintSefgrove, extras: null },
  bluetit: { body: '#8c7b46', paint: S.paintBlueTit, extras: null },
  sainsburys: { body: '#3b3f42', paint: S.paintSainsburys, extras: S.sainsburysExtras },
  dsolos: { body: '#efeeea', paint: S.paintDSolos, extras: S.dSolosExtras },
  albert: { body: '#9c4f36', paint: S.paintAlbert, extras: S.albertExtras },
  morleys: { body: '#d1262b', paint: S.paintMorleys, extras: S.morleysExtras },
  roti: { body: '#eceae4', paint: S.paintRoti, extras: S.rotiExtras },
  kims: { body: '#a85c40', paint: S.paintKims, extras: S.kimsExtras },
};
