// More real Crystal Palace fronts, painted from street photographs (see landmarks.js for how they are used): Iceland, the cafe, The White Hart, The Alma,
// the Greek church, Nando's, Alistairs, Tofu, The Sparrowhawk and Palazzo. Each painter draws on the front (g) and on a second picture of what glows (e);
// positions are fractions of the wall (0 to 1 across and down).
import * as THREE from 'three';

const SERIF = 'Georgia, "Times New Roman", serif', SANS = 'Arial, Helvetica, sans-serif', IMPACT = 'Impact, "Arial Black", sans-serif';
const seeded = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const mkTex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** Drawing helpers in fractions of the wall. */
function kit(g, e, w, h) {
  const F = (f) => f * h, G = (f) => f * w;
  const R = (c, x0, y0, x1, y1, ctx = g) => { ctx.fillStyle = c; ctx.fillRect(G(x0), F(y0), G(x1 - x0), F(y1 - y0)); };
  const T = (txt, col, x, y, size, weight = '700', fam = SANS, maxW = 0.9, align = 'center', ctx = g) => { ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.font = `${weight} ${Math.max(6, Math.round(F(size)))}px ${fam}`; ctx.fillText(txt, G(x), F(y), G(maxW)); };
  const grid = (x0, y0, x1, y1, nx, ny, col, lw = 2) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let i = 1; i < nx; i++) { g.moveTo(G(x0 + (x1 - x0) * i / nx), F(y0)); g.lineTo(G(x0 + (x1 - x0) * i / nx), F(y1)); } for (let j = 1; j < ny; j++) { g.moveTo(G(x0), F(y0 + (y1 - y0) * j / ny)); g.lineTo(G(x1), F(y0 + (y1 - y0) * j / ny)); } g.stroke(); };
  const speck = (rnd, x0, y0, x1, y1, n, col, sz = 5) => { for (let i = 0; i < n; i++) { g.fillStyle = col.replace('A', (0.05 + rnd() * 0.12).toFixed(2)); g.fillRect(G(x0 + rnd() * (x1 - x0)), F(y0 + rnd() * (y1 - y0)), sz * (0.5 + rnd()), sz * (0.5 + rnd())); } };
  const sash = (x0, y0, x1, y1, frame, glassCol, lit = false) => { R(frame, x0 - 0.008, y0 - 0.012, x1 + 0.008, y1 + 0.012); R(glassCol, x0, y0, x1, y1); if (lit) R('#d9a94a', x0, y0, x1, y1, e); R('rgba(190,210,230,.25)', x0, y0, x1, y0 + (y1 - y0) * 0.3); grid(x0, y0, x1, y1, 2, 2, frame, Math.max(2, h / 200)); };
  const arch = (x0, y0, x1, y1, col) => { const r = (x1 - x0) / 2; g.fillStyle = col; g.beginPath(); g.moveTo(G(x0), F(y1)); g.lineTo(G(x0), F(y0) + G(r)); g.arc(G(x0 + r), F(y0) + G(r), G(r), Math.PI, 0); g.lineTo(G(x1), F(y1)); g.closePath(); g.fill(); };
  return { F, G, R, T, grid, speck, sash, arch };
}

// ------------------------------------------------------------------------------------------------------------------ Iceland (Westow Hill)
export function paintIceland(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(3), RED = '#d8372c';
  R('#c8b9b0', 0, 0, 1, 0.45); k.speck(rnd, 0, 0.1, 1, 0.45, 160, 'rgba(110,90,80,A)', 10);
  for (let x = 0.14; x < 1; x += 0.19) R('rgba(90,70,60,.25)', x, 0.1, x + 0.003, 0.45);
  R('#3a3d42', 0, 0.06, 1, 0.1); for (let x = 0.02; x < 1; x += 0.09) { R('#e8ece8', x, 0.0, x + 0.075, 0.06); R('#7d8c99', x + 0.006, 0.006, x + 0.069, 0.054); }
  R('#eceeed', 0, 0.45, 1, 0.64); R('#c9cccc', 0.62, 0.45, 1, 0.64); R(RED, 0, 0.52, 0.65, 0.545); R('#e87a3a', 0.8, 0.585, 1, 0.595);
  R('#4d4f52', 0.82, 0.56, 1, 0.64);
  R(RED, 0.63, 0.5, 0.8, 0.67); T('Iceland', '#fff', 0.715, 0.585, 0.085, '900', SANS, 0.15);
  R(RED, 0.05, 0.64, 0.545, 0.985); R('#14181c', 0.07, 0.67, 0.53, 0.94); R(RED, 0.54, 0.65, 0.82, 0.985); R('#14181c', 0.56, 0.675, 0.8, 0.94);
  e.fillStyle = '#44443a'; e.fillRect(G(0.07), F(0.67), G(0.46), F(0.27)); e.fillRect(G(0.56), F(0.675), G(0.24), F(0.265));
  for (let x = 0.09; x < 0.52; x += 0.06) R('#f3f0d8', x, 0.69, x + 0.04, 0.695, e);
  for (const x of [0.16, 0.24, 0.43]) { R('#f4d03a', x, 0.7, x + 0.045, 0.76); T('£1', '#222', x + 0.0225, 0.73, 0.04, '900'); }
  for (const x of [0.58, 0.64, 0.7, 0.76]) { R('#f4d03a', x, 0.74, x + 0.04, 0.84); R('#e8e3c8', x, 0.84, x + 0.04, 0.89); }
  R(RED, 0.2, 0.63, 0.21, 0.97); R(RED, 0.32, 0.63, 0.33, 0.97); R(RED, 0.43, 0.63, 0.44, 0.97);
  T('ENTRANCE', '#d8372c', 0.17, 0.925, 0.025, '600', SANS, 0.07); T('ENTRANCE', '#d8372c', 0.27, 0.925, 0.025, '600', SANS, 0.07);
  R('#7a2a2a', 0.84, 0.66, 0.88, 0.95); R('#d8372c', 0.84, 0.66, 0.88, 0.95);
  R('#5c5c58', 0, 0, 0.045, 1); k.speck(rnd, 0, 0, 0.045, 1, 120, 'rgba(255,255,255,A)', 5); R('#6f6f6b', 0.045, 0.97, 1, 1);
}

// ------------------------------------------------------------------------------------------------------------------ the Crystal Pantry Cafe (Westow Hill; called Little Palace Cafe on the map)
export function paintCafe(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(9);
  R('#b99d5f', 0, 0, 1, 0.6); for (let y = 0.0; y < 0.6; y += 0.012) R('rgba(60,40,15,.16)', 0, y, 1, y + 0.002);
  k.speck(rnd, 0, 0, 1, 0.6, 400, 'rgba(70,45,20,A)', 9); k.speck(rnd, 0, 0, 1, 0.6, 120, 'rgba(150,80,50,A)', 9);
  for (const [x, y] of [[0.35, 0.07], [0.7, 0.07], [0.35, 0.33], [0.7, 0.33]]) { R('#ece6d8', x - 0.07, y - 0.015, x + 0.07, y + 0.215); R('#3e4a58', x - 0.055, y, x + 0.055, y + 0.175); R('rgba(200,215,230,.3)', x - 0.055, y, x + 0.055, y + 0.05); R('#f4f0e6', x - 0.055, y + 0.085, x + 0.055, y + 0.092); R('#f4f0e6', x - 0.003, y, x + 0.003, y + 0.175); R('#d4cdbb', x - 0.08, y + 0.205, x + 0.08, y + 0.225); }
  R('#f0f0ec', 0, 0.52, 0.3, 1); R('#17181a', 0.05, 0.62, 0.16, 0.97);
  R('#14151a', 0.2, 0.55, 0.96, 0.66); T('CRYSTAL PANTRY CAFE', '#f4e2a0', 0.6, 0.605, 0.07, '900', IMPACT, 0.5);
  R('#1c1d20', 0.2, 0.66, 0.96, 0.725); T('BREAKFAST • LUNCH • DINNER • SNACKS', '#f4e2a0', 0.7, 0.695, 0.04, '800', SANS, 0.38);
  R('#2a2d33', 0.225, 0.68, 0.35, 0.72); T('020 8653 2791', '#f4f4f4', 0.29, 0.7, 0.03, '700', SANS, 0.11);
  for (const [x0, x1] of [[0.2, 0.26], [0.35, 0.42], [0.9, 0.96]]) { R('#16171a', x0, 0.72, x1, 0.985); k.speck(rnd, x0, 0.72, x1, 0.985, 40, 'rgba(255,255,255,A)', 6); }
  R('#e6e8e8', 0.26, 0.745, 0.35, 0.97); R('#2a2d32', 0.27, 0.77, 0.34, 0.88); R('#cfd2d2', 0.27, 0.88, 0.34, 0.965);
  R('#101214', 0.42, 0.735, 0.9, 0.92); R('#8f98aa', 0.42, 0.915, 0.9, 0.98);
  e.fillStyle = '#5a3d1c'; e.fillRect(G(0.43), F(0.78), G(0.46), F(0.13));
  R('#f2f0e6', 0.6, 0.8, 0.66, 0.9); T('ALL DAY BREAKFASTS', '#e8cf7a', 0.78, 0.8, 0.028, '700', SANS, 0.2); T('MADE DAILY SPECIALS', '#e8cf7a', 0.62, 0.76, 0.025, '700', SANS, 0.2);
  for (const x of [0.5, 0.62, 0.74, 0.84]) R('#c0392b', x, 0.88, x + 0.03, 0.9);
  R('#7a7a74', 0, 0.985, 1, 1);
}
export function cafeExtras(holder, W, H, D) {
  const grp = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0xb98a52, roughness: 0.8 }), blue = new THREE.MeshStandardMaterial({ color: 0x7d93bd, roughness: 0.9 });
  // the two wooden stools with blue cushions outside the cafe
  for (const x of [W * 0.08, W * 0.24]) {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 14), blue); seat.position.set(x, 0.72, D / 2 + 1.5); grp.add(seat);
    for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 6), wood); leg.position.set(x + dx, 0.35, D / 2 + 1.5 + dz); grp.add(leg); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 4, 12), wood); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.3, D / 2 + 1.5); grp.add(ring);
  }
  // the hanging CAFE blade sign and the A-board
  const sc = mkCanvas(64, 128), sg = sc.getContext('2d'); sg.fillStyle = '#17181a'; sg.fillRect(0, 0, 64, 128); sg.fillStyle = '#f4e2a0'; sg.font = '900 40px Impact, Arial, sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText('CAFE', 32, 64, 56);
  const sm = new THREE.MeshStandardMaterial({ color: 0xffffff, map: mkTex(sc), roughness: 0.7 }), blk = new THREE.MeshStandardMaterial({ color: 0x17181a });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 0.8), [sm, sm, blk, blk, blk, blk]); blade.position.set(-W * 0.4, H * 0.5, D / 2 + 0.5); grp.add(blade);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.06), new THREE.MeshStandardMaterial({ color: 0x23272b })); board.position.set(W * 0.42, 0.5, D / 2 + 1.2); board.rotation.x = -0.15; grp.add(board);
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ The White Hart (corner of Westow Street)
export function paintWhiteHart(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(14), BLUE = '#34476c';
  R('#b79c5f', 0, 0, 1, 0.7); for (let y = 0; y < 0.7; y += 0.012) R('rgba(60,40,15,.14)', 0, y, 1, y + 0.002);
  k.speck(rnd, 0, 0, 1, 0.7, 500, 'rgba(70,45,20,A)', 9); k.speck(rnd, 0, 0, 1, 0.7, 240, 'rgba(170,80,50,A)', 9);
  for (const y of [0.12, 0.38]) { R('#c4623e', 0, y, 1, y + 0.012); for (let x = 0; x < 1; x += 0.012) R('#e7c8a8', x, y + 0.012, x + 0.006, y + 0.022); }
  R('#3d4048', 0, 0, 1, 0.07);
  const win = (x, y, ww, hh, curtain) => { k.arch(x - 0.005, y - 0.02, x + ww + 0.005, y + hh, '#e6d6c0'); k.arch(x, y, x + ww, y + hh, '#2f3640'); R('rgba(200,215,230,.28)', x, y + ww / 2 * 0.8, x + ww, y + hh * 0.4); if (curtain) R('rgba(235,225,205,.85)', x, y + hh * 0.35, x + ww, y + hh); R('#eee8da', x, y + hh * 0.47, x + ww, y + hh * 0.48); R('#eee8da', x + ww / 2 - 0.002, y + ww, x + ww / 2 + 0.002, y + hh); R('#c9c0ae', x - 0.012, y + hh, x + ww + 0.012, y + hh + 0.02); R('#c4623e', x - 0.01, y - 0.045, x + ww + 0.01, y - 0.03); };
  for (const x of [0.04, 0.12, 0.26, 0.33, 0.4]) win(x, 0.44, 0.05, 0.2, x > 0.3);
  for (const x of [0.2, 0.52, 0.62]) win(x, 0.44, 0.05, 0.2, false);
  for (const x of [0.15, 0.23, 0.6, 0.7]) win(x, 0.16, 0.055, 0.18, false);
  R('#e4ddcf', 0.46, 0.14, 0.495, 0.36); R('#2f3640', 0.465, 0.15, 0.49, 0.35);
  // the blue pub front
  R(BLUE, 0, 0.7, 1, 1); R('#2b3b5c', 0, 0.7, 1, 0.74); R('#27354f', 0, 0.74, 0.55, 0.81); T('WHITE HART', '#9fb0cf', 0.27, 0.775, 0.045, '600', SANS, 0.2);
  for (const [x0, x1] of [[0.03, 0.17], [0.2, 0.34], [0.36, 0.5], [0.6, 0.78]]) { R('#12161e', x0, 0.83, x1, 0.95); e.fillStyle = '#5a4020'; e.fillRect(G(x0), F(0.83), G(x1 - x0), F(0.12)); k.grid(x0, 0.83, x1, 0.95, Math.round((x1 - x0) * 40), 6, '#2b3b5c', 2); }
  R('#27354f', 0.51, 0.8, 0.56, 0.97); R('#12161e', 0.52, 0.84, 0.55, 0.95);
  for (let i = 0; i < 18; i++) { const x = 0.05 + rnd() * 0.75; R('#e8d86a', x, 0.8, x + 0.012, 0.83); R('#3f7a3c', x - 0.003, 0.83, x + 0.015, 0.85); }
  R('#5a6579', 0, 0.97, 1, 1);
}
export function whiteHartExtras(holder, W, H, D) {
  const grp = new THREE.Group(), brick = new THREE.MeshStandardMaterial({ color: 0xb79c5f, roughness: 1 }), slate = new THREE.MeshStandardMaterial({ color: 0x5f646b, roughness: 0.85 }), bench = new THREE.MeshStandardMaterial({ color: 0x2f4fd0, roughness: 0.8 });
  // the brick tower on the corner, with its pointed slate roof and chimney
  const tx = W * 0.32, tz = D / 2 - 3.2, tower = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.4, 5.6), brick); tower.position.set(tx, H + 2.2, tz); grp.add(tower);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.5, 3.6, 4), slate); roof.rotation.y = Math.PI / 4; roof.position.set(tx, H + 4.4 + 1.8, tz); grp.add(roof);
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 0.9), brick); chim.position.set(tx + 1.9, H + 4.4, tz - 1.5); grp.add(chim);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.4, 4), slate); hat.rotation.y = Math.PI / 4; hat.position.set(-W * 0.22, H + 1.2, D / 2 - 3); grp.add(hat);       // (the gable on the left)
  // blue benches and tables out on the pavement
  for (let i = 0; i < 4; i++) { const x = -W * 0.3 + i * W * 0.2, t = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.7), bench); t.position.set(x, 0.75, D / 2 + 2.0); grp.add(t); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.4), bench); b.position.set(x, 0.45, D / 2 + 2.0 + s * 0.7); grp.add(b); } }
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ The Alma (Belvedere Road corner)
export function paintAlma(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(5), GREEN = '#4c5a3a';
  R('#a4aec6', 0, 0, 1, 0.68); k.speck(rnd, 0, 0, 1, 0.68, 220, 'rgba(70,80,110,A)', 12); R('#8d98b2', 0, 0.0, 1, 0.025);
  for (const x of [0.04, 0.9]) R('#8d98b2', x, 0.03, x + 0.06, 0.68);
  T('THE ALMÀ', '#e9e3cf', 0.5, 0.115, 0.1, '700', SERIF, 0.4); k.R('rgba(60,70,100,.35)', 0.3, 0.17, 0.7, 0.175);
  for (const x of [0.22, 0.46, 0.7]) { R('#e9e4d6', x - 0.012, 0.27, x + 0.112, 0.56); R('#2a2f3c', x, 0.285, x + 0.1, 0.52); R('rgba(190,205,225,.22)', x, 0.285, x + 0.1, 0.37); k.grid(x, 0.285, x + 0.1, 0.52, 3, 3, '#e9e4d6', 2); R('#c3bcaa', x - 0.02, 0.56, x + 0.12, 0.585); }
  R(GREEN, 0, 0.62, 0.88, 1); R('#3d4a2e', 0, 0.62, 0.88, 0.7); T('The Alma', '#e9e3cf', 0.28, 0.655, 0.05, '400', SERIF, 0.2); T('Pub & Garden', '#e9e3cf', 0.68, 0.655, 0.035, '400', SERIF, 0.2);
  for (const [x0, x1] of [[0.07, 0.3], [0.34, 0.48], [0.58, 0.86]]) { R('#16181a', x0, 0.72, x1, 0.92); e.fillStyle = '#6a4a20'; e.fillRect(G(x0), F(0.74), G(x1 - x0), F(0.15)); k.grid(x0, 0.72, x1, 0.92, 2, 2, GREEN, 3); for (let i = 0; i < 4; i++) { R('#f2ead0', x0 + 0.03 + i * (x1 - x0) / 4, 0.76, x0 + 0.05 + i * (x1 - x0) / 4, 0.79, e); } }
  for (const x of [0.07, 0.31, 0.5, 0.88]) R('#3a4a2c', x - 0.012, 0.7, x + 0.012, 0.98);
  R('#b9b1a0', 0.88, 0.7, 1, 1); R('#5c6b4a', 0, 0.94, 0.88, 1);
}

// ------------------------------------------------------------------------------------------------------------------ the Greek Orthodox church (Westow Hill)
export function paintChurch(g, e, w, h) {
  const k = kit(g, e, w, h), { R, F, G } = k, rnd = seeded(77), STONE = '#a39b88';
  R(STONE, 0, 0, 1, 1); k.speck(rnd, 0, 0, 1, 1, 900, 'rgba(60,55,45,A)', 14); k.speck(rnd, 0, 0, 1, 1, 400, 'rgba(235,225,200,A)', 14);
  const pale = '#c9c1a8', dark = '#2e3340';
  // buttresses and string courses
  for (const x of [0, 0.22, 0.63, 0.97]) R(pale, x, 0.12, x + 0.045, 1);
  R(pale, 0, 0.62, 1, 0.635); R(pale, 0, 0.45, 0.22, 0.46);
  // the great window with its rose, and the porch under it
  k.arch(0.3, 0.06, 0.62, 0.6, pale); k.arch(0.31, 0.08, 0.61, 0.6, dark);
  for (let x = 0.33; x < 0.6; x += 0.045) { R(pale, x, 0.2, x + 0.008, 0.6); }
  for (let y = 0.22; y < 0.6; y += 0.028) { R('rgba(60,90,110,.5)', 0.31, y, 0.61, y + 0.014); }
  g.fillStyle = '#5a6a80'; g.beginPath(); g.arc(G(0.46), F(0.2), G(0.07), 0, 7); g.fill(); g.strokeStyle = pale; g.lineWidth = 4; g.stroke();
  k.arch(0.34, 0.62, 0.58, 0.96, pale); k.arch(0.37, 0.67, 0.55, 0.96, '#201c1a'); R('#3a2e28', 0.4, 0.74, 0.48, 0.96);
  k.arch(0.1, 0.7, 0.19, 0.96, pale); k.arch(0.115, 0.73, 0.175, 0.96, '#241f1c');
  // the side bay with its two windows and quatrefoil
  k.arch(0.7, 0.47, 0.92, 0.82, pale); k.arch(0.72, 0.52, 0.9, 0.8, '#d2c8aa');
  for (const x of [0.73, 0.815]) { k.arch(x, 0.6, x + 0.065, 0.8, '#2a3446'); }
  g.fillStyle = '#4c3f55'; g.beginPath(); g.arc(G(0.81), F(0.545), G(0.03), 0, 7); g.fill();
  R('#262c34', 0.62, 0.64, 0.7, 0.72);
  R('#c8c0aa', 0.68, 0.86, 0.9, 0.93);
  R('#6c6a62', 0, 0.96, 1, 1);
}
export function churchExtras(holder, W, H, D) {
  const grp = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: 0xa39b88, roughness: 1 }), slate = new THREE.MeshStandardMaterial({ color: 0x6a6f78, roughness: 0.85 });
  // the steep gable over the nave and the bell tower with its tall spire on the left
  const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(0, 6); sh.lineTo(W / 2, 0); sh.closePath();
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }), [stone, stone]); gable.position.set(0, H, -D / 2); grp.add(gable);
  const tx = -W * 0.36, tz = D / 2 - 2.6, tower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 7, 4.4), stone); tower.position.set(tx, H + 3.5, tz); grp.add(tower);
  for (const s of [-1, 1]) { const lancet = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.6, 0.05), new THREE.MeshStandardMaterial({ color: 0x15181f })); lancet.position.set(tx + s * 1.0, H + 5.2, tz + 2.22); grp.add(lancet); }
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 12, 8), stone); spire.position.set(tx, H + 7 + 6, tz); grp.add(spire);
  for (const [dx, dz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) { const pin = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2, 6), stone); pin.position.set(tx + dx, H + 8, tz + dz); grp.add(pin); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W * 0.3, 0.2, D), slate); roof.position.set(W * 0.34, H * 0.6, 0); grp.add(roof);
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ Nando's (low building under a slate hip roof)
export function paintNandos(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(61);
  R('#6a6f74', 0, 0, 1, 0.36); for (let y = 0.0; y < 0.36; y += 0.022) R('rgba(20,22,26,.3)', 0, y, 1, y + 0.003); k.speck(rnd, 0, 0, 1, 0.36, 300, 'rgba(25,28,32,A)', 12);
  R('#33363a', 0, 0.36, 1, 0.44); R('#26282c', 0, 0.44, 1, 0.5);
  for (let x = 0.0; x < 1; x += 0.03) { R('#6b2c28', x, 0.445, x + 0.015, 0.49); R('#c46a3a', x + 0.007, 0.46, x + 0.011, 0.475); }
  T("Nando's", '#e8362c', 0.66, 0.41, 0.065, '900', SANS, 0.16); e.fillStyle = '#e8362c'; e.font = `900 ${Math.round(F(0.065))}px ${SANS}`; e.textAlign = 'center'; e.textBaseline = 'middle'; e.fillText("Nando's", G(0.66), F(0.41), G(0.16));
  R('#15171a', 0.03, 0.5, 0.97, 0.9); e.fillStyle = '#7a5226'; e.fillRect(G(0.05), F(0.52), G(0.9), F(0.33));
  for (const x of [0.1, 0.3, 0.5, 0.74, 0.92]) R('#4a2b25', x - 0.012, 0.5, x + 0.012, 0.9);
  for (const x of [0.4, 0.82]) { g.fillStyle = '#4d6a3c'; g.beginPath(); g.arc(G(x), F(0.64), G(0.03), 0, 7); g.fill(); R('#6b4a2a', x - 0.004, 0.66, x + 0.004, 0.76); }
  // the black lattice screen with orange and white discs, then the yellow wave and slate-blue base
  R('#17181b', 0.03, 0.6, 0.4, 0.82); const dr = seeded(8); for (let i = 0; i < 14; i++) { const cx = 0.05 + dr() * 0.33, cy = 0.62 + dr() * 0.18; g.fillStyle = i % 3 ? '#e8832c' : '#f1efe6'; g.beginPath(); g.arc(G(cx), F(cy), G(0.011), 0, 7); g.fill(); }
  g.strokeStyle = '#2b2d31'; g.lineWidth = 2; for (let x = 0.03; x < 0.4; x += 0.02) { g.beginPath(); g.moveTo(G(x), F(0.6)); g.lineTo(G(x + 0.02), F(0.82)); g.stroke(); }
  R('#e8b84a', 0.03, 0.8, 0.5, 0.86); R('#e8b84a', 0.72, 0.8, 0.95, 0.86); R('#46515f', 0.03, 0.86, 0.97, 0.98);
  for (let x = 0.04; x < 0.5; x += 0.045) { g.fillStyle = '#46515f'; g.beginPath(); g.arc(G(x + 0.02), F(0.82), G(0.014), Math.PI, 0); g.fill(); }
  R('#7a5e50', 0, 0.98, 1, 1);
}

// ------------------------------------------------------------------------------------------------------------------ Alistairs American Diner and Tofu, side by side
export function paintAlistairs(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(33);
  R('#e6e3dc', 0, 0, 1, 1); k.speck(rnd, 0, 0, 1, 0.4, 100, 'rgba(120,110,95,A)', 10);
  for (const x of [0.2, 0.55]) { R('#d9d4c4', x - 0.015, 0.06, x + 0.215, 0.3); R('#8b95a0', x, 0.075, x + 0.2, 0.27); R('rgba(240,244,250,.5)', x + 0.03, 0.075, x + 0.17, 0.27); R('#f0ede4', x - 0.015, 0.3, x + 0.215, 0.32); }
  for (let i = 0; i < 4; i++) { const x = 0.12 + i * 0.2; R('#1d1e20', x, 0.34, x + 0.07, 0.4); R('#26272a', x + 0.01, 0.31, x + 0.06, 0.34); }
  R('#5a3226', 0.05, 0.4, 0.95, 0.54); R('#3e2219', 0.05, 0.4, 0.95, 0.415); R('#4a281d', 0.03, 0.4, 0.09, 0.62); R('#4a281d', 0.91, 0.4, 0.97, 0.62);
  T('ALISTAIRS', '#e8dcc2', 0.5, 0.47, 0.085, '700', SERIF, 0.6);
  R('#1a1b1e', 0.1, 0.62, 0.9, 0.92); e.fillStyle = '#5a4222'; e.fillRect(G(0.1), F(0.62), G(0.8), F(0.2));
  R('#3b2318', 0.36, 0.6, 0.62, 0.92); k.grid(0.36, 0.6, 0.62, 0.92, 3, 4, '#25140e', 3); R('rgba(190,170,130,.5)', 0.38, 0.64, 0.6, 0.72);
  R('#a65a3c', 0.1, 0.8, 0.36, 0.92); R('#a65a3c', 0.62, 0.8, 0.9, 0.92); for (let y = 0.8; y < 0.92; y += 0.02) R('rgba(60,25,15,.4)', 0.1, y, 0.9, y + 0.003);
  for (let i = 0; i < 18; i++) R(['#c9a96a', '#d8d2c0', '#8aa0c0'][i % 3], 0.13 + rnd() * 0.2, 0.66 + rnd() * 0.12, 0.16 + rnd() * 0.2, 0.68 + rnd() * 0.12);
  R('#dcd8cc', 0, 0.92, 1, 1);
}
export function alistairsExtras(holder, W, H, D) {
  const grp = new THREE.Group(), c = mkCanvas(512, 256), g = c.getContext('2d'); g.fillStyle = '#1f3fa6'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#e8c04a'; g.beginPath(); g.ellipse(256, 130, 120, 62, 0, 0, 7); g.fill(); g.fillStyle = '#16294f'; g.beginPath(); g.ellipse(256, 130, 108, 52, 0, 0, 7); g.fill(); g.fillStyle = '#e8c04a'; g.font = 'italic 700 38px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Alistairs', 256, 128, 190);
  const m = new THREE.MeshStandardMaterial({ map: mkTex(c), roughness: 0.85, side: THREE.DoubleSide });
  const aw = W * 0.84, dy = 1.3, dz = 2.0, L = Math.hypot(dy, dz), top = H * 0.4, a = new THREE.Mesh(new THREE.PlaneGeometry(aw, L), m);
  a.rotation.x = -Math.asin(dz / L); a.position.set(0, top - dy / 2 + 0.2, D / 2 + dz / 2); grp.add(a);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(aw, 0.12, 0.06), new THREE.MeshStandardMaterial({ color: 0xc8352c })); edge.position.set(0, top - dy + 0.14, D / 2 + dz); grp.add(edge);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 1.0), new THREE.MeshStandardMaterial({ color: 0x15213d })); sign.position.set(-W * 0.42, H * 0.55, D / 2 + 0.7); grp.add(sign);
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

export function paintTofu(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(35);
  R('#e6e3dc', 0, 0, 1, 1); k.speck(rnd, 0, 0, 1, 0.4, 100, 'rgba(120,110,95,A)', 10);
  for (const x of [0.2, 0.62]) { R('#d9d4c4', x - 0.015, 0.06, x + 0.185, 0.3); R('#8b95a0', x, 0.075, x + 0.17, 0.27); R('rgba(240,244,250,.5)', x + 0.03, 0.075, x + 0.14, 0.27); R('#f0ede4', x - 0.015, 0.3, x + 0.185, 0.32); }
  R('#4f1f1f', 0.03, 0.36, 0.97, 0.56); R('#3c1717', 0.06, 0.39, 0.94, 0.53); R('#6a3a2c', 0.03, 0.36, 0.97, 0.375);
  T('TOFU', '#ecdca0', 0.55, 0.46, 0.11, '900', SANS, 0.3); T('EAST ASIAN CANTEEN', '#e8d9a0', 0.83, 0.5, 0.03, '700', SANS, 0.22); T('豆 小 廚', '#e8d9a0', 0.2, 0.46, 0.08, '700', SANS, 0.2);
  R('#ddd8c6', 0, 0.56, 1, 0.62); R('rgba(0,0,0,.18)', 0, 0.62, 1, 0.64);
  R('#4a2a1c', 0.04, 0.62, 0.96, 0.93); R('#1b1b1e', 0.5, 0.64, 0.92, 0.92); e.fillStyle = '#5e4624'; e.fillRect(G(0.52), F(0.65), G(0.38), F(0.25));
  R('#5a321f', 0.1, 0.63, 0.34, 0.93); R('#241410', 0.12, 0.66, 0.32, 0.9); k.grid(0.12, 0.66, 0.32, 0.9, 2, 3, '#5a321f', 3); R('#f2f2ee', 0.18, 0.72, 0.24, 0.76); T('OPEN', '#2a6a3a', 0.21, 0.74, 0.02, '700');
  for (const x of [0.5, 0.64, 0.78]) R('#4a2a1c', x, 0.64, x + 0.012, 0.92);
  R('#f0eee6', 0.36, 0.62, 0.42, 0.97); R('#e6e2d6', 0.92, 0.62, 1, 0.97);
  R('#dcd8cc', 0, 0.93, 1, 1);
}
export function tofuExtras(holder, W, H, D) {
  const grp = new THREE.Group(), cream = new THREE.MeshStandardMaterial({ color: 0xe9e0c8, roughness: 0.9 });
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, W * 0.78, 12), cream); roll.rotation.z = Math.PI / 2; roll.position.set(W * 0.1, H * 0.37, D / 2 + 0.4); grp.add(roll);
  const awn = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.76, 1.8), new THREE.MeshStandardMaterial({ color: 0xe3dcc4, roughness: 0.9, side: THREE.DoubleSide })); awn.rotation.x = -0.9; awn.position.set(W * 0.1, H * 0.37 - 0.55, D / 2 + 1.1); grp.add(awn);
  const sc = mkCanvas(128, 128), sg = sc.getContext('2d'); sg.fillStyle = '#4f1f1f'; sg.fillRect(0, 0, 128, 128); sg.fillStyle = '#ecdca0'; sg.font = '900 40px Arial, sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText('TOFU', 64, 64, 112);
  const sm = new THREE.MeshStandardMaterial({ color: 0xffffff, map: mkTex(sc) }), blk = new THREE.MeshStandardMaterial({ color: 0x3c1717 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 1.1), [sm, sm, blk, blk, blk, blk]); sign.position.set(W * 0.46, H * 0.55, D / 2 + 0.8); grp.add(sign);
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ The Sparrowhawk (Westow Street)
export function paintSparrowhawk(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(71), GOLD = '#c9a85a';
  R('#b79c60', 0, 0, 1, 0.5); k.speck(rnd, 0, 0, 1, 0.5, 300, 'rgba(70,45,20,A)', 9);
  for (const [x0, x1] of [[0.06, 0.3], [0.38, 0.62], [0.7, 0.94]]) { R('#ece9e2', x0, 0.04, x1, 0.4); R('#dcd8cf', x0 + 0.03, 0.09, x1 - 0.03, 0.35); R('rgba(0,0,0,.1)', x0 + 0.03, 0.09, x1 - 0.03, 0.1); }
  R('#e6e2d8', 0.7, 0.07, 0.93, 0.3); R('#97a0aa', 0.73, 0.1, 0.9, 0.27);
  R('#13161b', 0, 0.4, 1, 0.62); for (let y = 0.41; y < 0.6; y += 0.025) R('rgba(255,255,255,.06)', 0, y, 1, y + 0.003);
  R('#0c0e12', 0, 0.38, 1, 0.41); T('THE SPARROWHAWK', GOLD, 0.34, 0.47, 0.075, '900', SANS, 0.4); T('PUB & KITCHEN', GOLD, 0.72, 0.44, 0.04, '800', SANS, 0.22); T('PUB & KITCHEN', GOLD, 0.1, 0.5, 0.03, '800', SANS, 0.12);
  R('#0e1014', 0.43, 0.54, 0.96, 0.585); T('THE SPARROWHAWK', GOLD, 0.7, 0.563, 0.032, '800', SANS, 0.3); R('#0e1014', 0.06, 0.58, 0.3, 0.615); T('THE SPARROWHAWK', GOLD, 0.18, 0.597, 0.022, '800', SANS, 0.18);
  // windows with their transoms, warm leather chairs behind the glass
  for (const [x0, x1, y0] of [[0.44, 0.95, 0.6], [0.06, 0.29, 0.64]]) { R('#16181d', x0, y0, x1, 0.92); R('#232a33', x0 + 0.006, y0 + 0.01, x1 - 0.006, 0.9); e.fillStyle = '#5a3a18'; e.fillRect(G(x0), F(y0 + 0.1), G(x1 - x0), F(0.25)); k.grid(x0, y0, x1, 0.92, Math.round((x1 - x0) * 8), 1, '#16181d', 4); }
  for (const [x, c] of [[0.5, '#d78c3c'], [0.58, '#a9b83a'], [0.7, '#d78c3c'], [0.82, '#a9b83a'], [0.88, '#d78c3c']]) R(c, x, 0.8, x + 0.05, 0.88);
  for (const x of [0.3, 0.41, 0.965]) { R('#c99a84', x, 0.64, x + 0.03, 0.93); R('#17181c', x - 0.008, 0.62, x + 0.038, 0.645); R('#17181c', x - 0.008, 0.9, x + 0.038, 0.95); }
  R('#0f1115', 0.33, 0.66, 0.4, 0.97); R('#d9d2b6', 0.34, 0.68, 0.39, 0.78); R('#e8e4d4', 0.41, 0.7, 0.44, 0.82);
  R('#0c0e11', 0, 0.93, 1, 1); k.speck(rnd, 0, 0.93, 1, 1, 60, 'rgba(255,255,255,A)', 5);
}
export function sparrowhawkExtras(holder, W, H, D) {
  const grp = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xd6382b, roughness: 0.7 }), band = new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.5 });
  for (const x of [-W * 0.3, -W * 0.15]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 14), red); b.position.set(x, 0.48, D / 2 + 1.0); grp.add(b); for (const y of [0.1, 0.85]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.435, 0.435, 0.05, 14), band); r.position.set(x, y, D / 2 + 1.0); grp.add(r); } }
  const ab = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.06), new THREE.MeshStandardMaterial({ color: 0x1f2428 })); ab.position.set(W * 0.12, 0.55, D / 2 + 1.6); ab.rotation.x = -0.18; grp.add(ab);
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ Palazzo bar pizzeria (Westow Hill)
export function paintPalazzo(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(91), RED = '#c0302a';
  R('#e0dccb', 0, 0, 1, 0.55); k.speck(rnd, 0, 0, 1, 0.55, 260, 'rgba(110,100,80,A)', 12); R('#d0cbb8', 0, 0.0, 1, 0.03);
  for (const x of [0.1, 0.32, 0.55, 0.77]) for (const y of [0.05, 0.28]) { R('#d4cfbb', x - 0.025, y - 0.02, x + 0.115, y + 0.19); R('#2b303a', x, y, x + 0.09, y + 0.15); R('rgba(190,205,225,.2)', x, y, x + 0.09, y + 0.05); k.grid(x, y, x + 0.09, y + 0.15, 2, 2, '#e9e4d6', 2); R('#c8c2ae', x - 0.03, y + 0.15, x + 0.12, y + 0.17); if (y > 0.2) { g.fillStyle = '#d4cfbb'; g.beginPath(); g.moveTo(G(x - 0.035), F(y - 0.02)); g.lineTo(G(x + 0.045), F(y - 0.07)); g.lineTo(G(x + 0.125), F(y - 0.02)); g.closePath(); g.fill(); } }
  R('#16231a', 0, 0.55, 1, 1);
  for (const [x0, x1, t] of [[0.02, 0.33, 'BAR  PIZZERIA'], [0.38, 0.62, 'PALAZZO'], [0.67, 0.98, 'BAR  PIZZERIA']]) { R('#f1eeea', x0, 0.58, x1, 0.67); T(t, RED, (x0 + x1) / 2, 0.625, 0.065, '900', SERIF, x1 - x0 - 0.02); R('#101a14', x0, 0.69, x1, 0.95); R('#35403a', x0 + 0.01, 0.7, x1 - 0.01, 0.92); e.fillStyle = '#6a4a22'; e.fillRect(G(x0 + 0.01), F(0.72), G(x1 - x0 - 0.02), F(0.19)); R('#efe9de', x0 + 0.02, 0.82, x1 - 0.02, 0.88); R(RED, x0 + 0.02, 0.9, x1 - 0.02, 0.93); }
  R('#0e0f12', 0.52, 0.7, 0.6, 0.95); R('#28402f', 0.34, 0.58, 0.375, 0.98); R('#28402f', 0.635, 0.58, 0.665, 0.98);
  R('#7a7a74', 0, 0.97, 1, 1);
}
