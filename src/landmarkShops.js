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

// ------------------------------------------------------------------------------------------------------------------ D-SOLO's (Westow Hill)
export function paintDSolos(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(101), GREEN = '#1d4636', WHITE = '#efeeea';
  R(WHITE, 0, 0, 1, 1); R('#c6c7c4', 0, 0, 1, 0.1); k.speck(rnd, 0, 0, 1, 0.46, 120, 'rgba(120,120,110,A)', 9);
  // upper floor: raised panels and two sash windows with white surrounds
  R('#e1e0db', 0.1, 0.11, 0.9, 0.12); R('#e1e0db', 0.38, 0.13, 0.56, 0.34); R('#e6e5e0', 0.4, 0.15, 0.54, 0.32);
  for (const [x0, x1, b] of [[0.2, 0.34, '#2a3a78'], [0.62, 0.77, '#8d9fc2']]) { R('#dcdbd5', x0 - 0.03, 0.12, x1 + 0.03, 0.38); k.sash(x0, 0.15, x1, 0.34, '#f4f3ef', b); R('rgba(255,255,255,.28)', x0, 0.15, x1, 0.2); }
  R('#2a2d30', 0.14, 0.05, 0.155, 0.44);                                    // the black drainpipe
  R('#e8c23a', 0.89, 0.4, 0.95, 0.45); T('ADT', '#222', 0.92, 0.425, 0.02, '900', SANS, 0.05);
  for (const x of [0.2, 0.42, 0.68]) { R('#2a2d30', x, 0.41, x + 0.03, 0.44); R('#2a2d30', x - 0.01, 0.44, x + 0.04, 0.455); }
  // the name board and the green blind
  R('#e9e8e2', 0.02, 0.45, 0.98, 0.54); R(GREEN, 0.025, 0.465, 0.975, 0.525); R('#101f18', 0.025, 0.465, 0.975, 0.472);
  T("D-SOLO's", '#e6e2d4', 0.5, 0.497, 0.045, '700', SANS, 0.34);
  R('#183a2c', 0.02, 0.545, 0.74, 0.595); R('#2c6048', 0.02, 0.545, 0.74, 0.56); R('#6a6a62', 0.75, 0.55, 0.94, 0.6);
  for (let x = 0.76; x < 0.94; x += 0.03) R('#2c2f33', x, 0.552, x + 0.012, 0.598);
  // the open door, the window with its mannequins, the 23A door
  R(GREEN, 0.07, 0.6, 0.3, 0.99); R('#0c0d0f', 0.1, 0.63, 0.28, 0.95); R('#4a3f58', 0.12, 0.7, 0.26, 0.8); R('#6a4c3a', 0.15, 0.7, 0.18, 0.88); R('#3e5a70', 0.2, 0.72, 0.24, 0.84);
  R(GREEN, 0.3, 0.61, 0.69, 0.87); R('#9ea7ac', 0.315, 0.63, 0.675, 0.835); e.fillStyle = '#4a4a44'; e.fillRect(G(0.315), F(0.63), G(0.36), F(0.205));
  R('#2c3446', 0.35, 0.75, 0.42, 0.83); R('#c9a073', 0.46, 0.68, 0.53, 0.75); R('#7a7a3a', 0.46, 0.75, 0.53, 0.82); R('#eef0ee', 0.57, 0.76, 0.63, 0.83); R('#4a3a2c', 0.54, 0.8, 0.59, 0.83); R('#9bb0c8', 0.4, 0.82, 0.5, 0.835);
  R('#1d4636', 0.3, 0.865, 0.69, 0.985); R('#f1f0ec', 0.315, 0.885, 0.675, 0.895); R('#f1f0ec', 0.315, 0.96, 0.675, 0.97); R('#f1f0ec', 0.315, 0.885, 0.325, 0.97); R('#f1f0ec', 0.665, 0.885, 0.675, 0.97);
  R(WHITE, 0.69, 0.6, 0.73, 0.99); R(GREEN, 0.73, 0.62, 0.9, 0.975); R('#24543f', 0.745, 0.64, 0.885, 0.955); R('#d9d6c6', 0.79, 0.67, 0.83, 0.76); T('23A', '#cfd2c8', 0.81, 0.64, 0.025, '700', SERIF, 0.06); R('#e8e4d4', 0.79, 0.865, 0.835, 0.88);
  R('#d2d3d0', 0, 0.985, 1, 1);
}
export function dSolosExtras(holder, W, H, D) {
  const grp = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.8 });
  for (const x of [-W * 0.08, W * 0.2]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.1, 10), white); b.position.set(x, 0.55, D / 2 + 0.7); grp.add(b); }
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ The Royal Albert (a red-brick corner pub, Victorian, under a dark hipped roof)
export function paintAlbert(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(113), CREAM = '#e7dcc0', BLACK = '#15161a';
  R('#9c4f36', 0, 0, 1, 0.6); k.speck(rnd, 0, 0, 1, 0.6, 700, 'rgba(60,25,15,A)', 9); k.speck(rnd, 0, 0, 1, 0.6, 300, 'rgba(210,130,90,A)', 9);
  for (let y = 0.02; y < 0.58; y += 0.032) R('rgba(40,20,10,.22)', 0, y, 1, y + 0.003);
  // upper windows: black frames, leaded panes, lit net curtains
  for (const [x0, x1] of [[0.07, 0.19], [0.3, 0.55], [0.64, 0.74], [0.86, 0.96]]) { R(BLACK, x0 - 0.008, 0.1, x1 + 0.008, 0.43); R('#cfd2cf', x0, 0.115, x1, 0.415); R('#8a8f96', x0, 0.115, x1, 0.17); k.grid(x0, 0.115, x1, 0.415, Math.max(2, Math.round((x1 - x0) * 18)), 3, '#2a2c30', 3); e.fillStyle = '#2a2a22'; e.fillRect(G(x0), F(0.115), G(x1 - x0), F(0.3)); R('#2a2c30', x0 - 0.012, 0.43, x1 + 0.012, 0.445); }
  R(BLACK, 0, 0.55, 1, 0.64); R('#0d0e10', 0.28, 0.5, 0.6, 0.56);
  // cream pub front: name board, pilasters, leaded windows, the door with its scalloped fanlight
  R(CREAM, 0.05, 0.6, 0.7, 0.71); T('ROYAL ALBERT', '#1a1a1c', 0.375, 0.655, 0.055, '800', SERIF, 0.5);
  R(BLACK, 0, 0.64, 0.05, 1); R(CREAM, 0.05, 0.71, 0.09, 0.97); R(CREAM, 0.275, 0.71, 0.325, 0.97); R(CREAM, 0.46, 0.71, 0.5, 0.97); R(CREAM, 0.7, 0.62, 0.8, 0.97); R(CREAM, 0.8, 0.64, 0.85, 0.97);
  R('#101113', 0.09, 0.72, 0.275, 0.9); k.grid(0.09, 0.72, 0.275, 0.9, 4, 3, '#2d3036', 2); e.fillStyle = '#3a3220'; e.fillRect(G(0.1), F(0.74), G(0.16), F(0.15));
  R('#14151a', 0.325, 0.74, 0.46, 0.97); R('#1c1e24', 0.34, 0.8, 0.45, 0.92); R('#6c7a86', 0.35, 0.82, 0.44, 0.9); e.fillStyle = '#4a4a38'; e.fillRect(G(0.35), F(0.82), G(0.09), F(0.08));
  g.strokeStyle = '#4a4e56'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(G(0.355 + i * 0.02), F(0.745), G(0.018), Math.PI, 0); g.stroke(); }
  R('#101113', 0.5, 0.72, 0.7, 0.92); k.grid(0.5, 0.72, 0.7, 0.92, 4, 3, '#2d3036', 2); e.fillStyle = '#3a3220'; e.fillRect(G(0.51), F(0.74), G(0.18), F(0.16)); R('#2b2d31', 0.56, 0.86, 0.63, 0.9);
  R('#14151a', 0.85, 0.7, 1, 0.97); k.grid(0.87, 0.72, 0.99, 0.9, 3, 3, '#2d3036', 2);
  R('#1d1e22', 0.05, 0.93, 1, 1); R('#2b2c30', 0.05, 0.93, 1, 0.94);
  for (let x = 0.0; x < 0.04; x += 0.02) R('#eae6d2', x, 0.5, x + 0.01, 0.52, e);
  for (const x of [0.12, 0.26, 0.4, 0.55, 0.7, 0.84]) { R('#f4ecc8', x, 0.585, x + 0.012, 0.6, e); R('#d8d2b8', x, 0.585, x + 0.012, 0.6); }
}
export function albertExtras(holder, W, H, D) {
  const grp = new THREE.Group(), slate = new THREE.MeshStandardMaterial({ color: 0x4a4138, roughness: 0.95 }), brick = new THREE.MeshStandardMaterial({ color: 0x8f4a32, roughness: 1 }), blue = new THREE.MeshStandardMaterial({ color: 0x2c4a86, roughness: 0.8 }), iron = new THREE.MeshStandardMaterial({ color: 0x15161a });
  const roofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4); roofGeo.rotateY(Math.PI / 4); roofGeo.deleteAttribute('normal'); const flatGeo = roofGeo.toNonIndexed(); flatGeo.computeVertexNormals(); const roof = new THREE.Mesh(flatGeo, new THREE.MeshStandardMaterial({ color: 0x5b5247, roughness: 0.95, flatShading: true })); roof.scale.set(W + 0.7, 4.2, D + 0.7); roof.position.set(0, H + 2.1, 0); grp.add(roof);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, 0.25, D + 0.8), slate); lip.position.set(0, H + 0.1, 0); grp.add(lip);
  for (const x of [-W * 0.34, W * 0.36]) { const c = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.4, 1.3), brick); c.position.set(x, H + 2.2, -D * 0.12); grp.add(c); const cap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.25, 1.55), brick); cap.position.set(x, H + 3.9, -D * 0.12); grp.add(cap); }
  for (const x of [-W * 0.34, -W * 0.18]) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.7), blue); t.position.set(x, 0.75, D / 2 + 1.7); grp.add(t); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.08), blue); l.position.set(x + s * 0.7, 0.38, D / 2 + 1.7); grp.add(l); } const bn = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.3), blue); bn.position.set(x, 0.45, D / 2 + 2.15); grp.add(bn); }
  for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.05), iron); r.position.set(W * 0.12 + i * (W * 0.38 / 8), 0.6, D / 2 + 1.2); grp.add(r); }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(W * 0.38, 0.05, 0.05), iron); rail.position.set(W * 0.31, 1.2, D / 2 + 1.2); grp.add(rail);
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ Morley's (Westow Hill; red shop front under cream flats)
export function paintMorleys(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(127), RED = '#d1262b';
  R('#d9d0b2', 0, 0, 1, 0.22); k.speck(rnd, 0, 0, 1, 0.22, 140, 'rgba(120,100,70,A)', 9);
  for (const x of [0.07, 0.4, 0.73]) { R('#f0ede4', x - 0.02, 0.02, x + 0.22, 0.2); R('#6d7684', x, 0.04, x + 0.2, 0.18); R('rgba(230,238,248,.45)', x, 0.04, x + 0.2, 0.09); k.grid(x, 0.04, x + 0.2, 0.18, 2, 2, '#f0ede4', 3); }
  R('#bdbcb4', 0, 0.2, 1, 0.23);
  // the red fascia: gingham diamonds, big name, slogan
  R(RED, 0, 0.23, 1, 0.47); R('#a81d20', 0, 0.455, 1, 0.47); R('#eeeeee', 0, 0.465, 1, 0.48);
  for (const cx of [0.21, 0.93]) { g.save(); g.translate(G(cx), F(0.35)); g.rotate(Math.PI / 4); const s = F(0.09); g.fillStyle = '#f2eded'; g.fillRect(-s, -s, 2 * s, 2 * s); g.fillStyle = '#d1262b'; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) g.fillRect(-s + i * s / 3, -s + j * s / 3, s / 3, s / 3); g.restore(); }
  T("Morley's", '#fff', 0.56, 0.33, 0.12, 'italic 900', SANS, 0.46); T('MMM...  It Tastes Better', '#fff', 0.64, 0.42, 0.035, '700', SANS, 0.3);
  R('#fff', 0.01, 0.3, 0.075, 0.33, e); e.fillStyle = '#3a1a1a'; e.fillRect(G(0.03), F(0.26), G(0.5), F(0.16));
  // the shop below: red piers, a bright window of menu boards, a lit ATM
  R(RED, 0, 0.47, 1, 0.97); R('#a81d20', 0, 0.47, 1, 0.5);
  R('#171a1f', 0.3, 0.52, 0.64, 0.92); e.fillStyle = '#6a5a38'; e.fillRect(G(0.3), F(0.53), G(0.34), F(0.38));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) R(['#c98a3a', '#9a5a2a', '#d8a14a', '#a8452a'][(i + j) % 4], 0.32 + i * 0.075, 0.55 + j * 0.06, 0.38 + i * 0.075, 0.6 + j * 0.06);
  R('#f2f0e8', 0.4, 0.68, 0.46, 0.82); R('#e8a21a', 0.41, 0.69, 0.45, 0.76);
  R('#1d1f26', 0.67, 0.55, 0.79, 0.6); T('free cash', '#fff', 0.73, 0.578, 0.02, '700', SANS, 0.11); R('#14161c', 0.66, 0.52, 0.82, 0.92); R('#9aa1ac', 0.69, 0.62, 0.78, 0.86); e.fillStyle = '#394a66'; e.fillRect(G(0.69), F(0.62), G(0.09), F(0.2));
  R('#dedad0', 0.82, 0.58, 0.88, 0.62); R('#26292f', 0.0, 0.5, 0.3, 0.95); R('#4a1e1e', 0.05, 0.56, 0.24, 0.94); R('#101114', 0.08, 0.6, 0.21, 0.92);
  R('#14161a', 0, 0.93, 1, 1); k.speck(rnd, 0, 0.93, 1, 1, 60, 'rgba(255,255,255,A)', 5);
}
export function morleysExtras(holder, W, H, D) {
  const grp = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: 0xc21f26, roughness: 0.8, side: THREE.DoubleSide });
  const dy = 1.0, dz = 1.7, L = Math.hypot(dy, dz), a = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.3, L), cloth); a.rotation.x = -Math.asin(dz / L) + 0.0; a.position.set(-W * 0.35, H * 0.5 - dy / 2, D / 2 + dz / 2); grp.add(a);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0xc21f26, roughness: 0.6 })); disc.rotation.z = Math.PI / 2; disc.rotation.y = 0; disc.position.set(W * 0.465, H * 0.37, D / 2 + 0.5); disc.rotation.set(0, 0, 0); disc.rotation.x = Math.PI / 2; grp.add(disc);
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ Roti Bros (a street-food truck: white body, big ROTI BROS board, serving hatch under an awning, chalkboards)
export function paintRoti(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(139), INK = '#2a2c30';
  const X = (px) => (px - 130) / 1000, Y = (py) => (py - 75) / 360, box = (c, x0, y0, x1, y1, ctx = g) => R(c, X(x0), Y(y0), X(x1), Y(y1), ctx);
  R('#e8e7e1', 0, 0, 1, 1); k.speck(rnd, 0, 0, 1, 1, 160, 'rgba(120,115,100,A)', 8);
  box('#dcdbd4', 440, 75, 1130, 95);
  // the big board on the left: ROTI with a burger roundel in the O, then BROS
  T('R', INK, X(190), Y(172), 0.24, '300', SANS, 0.08); T('T', INK, X(345), Y(172), 0.24, '300', SANS, 0.07); T('I', INK, X(392), Y(172), 0.24, '300', SANS, 0.03);
  g.strokeStyle = INK; g.lineWidth = Math.max(3, w / 90); g.beginPath(); g.ellipse(G(X(272)), F(Y(172)), G(0.045), F(0.2), 0, 0, 7); g.stroke(); R(INK, X(252), Y(165), X(292), Y(172)); R(INK, X(252), Y(176), X(292), Y(180));
  T('B', INK, X(192), Y(278), 0.24, '300', SANS, 0.07); T('O', INK, X(268), Y(278), 0.26, '300', SANS, 0.09); T('S', INK, X(382), Y(278), 0.24, '300', SANS, 0.07); T('R', INK, X(318), Y(278), 0.0001, '300', SANS, 0.01);
  // the door-sized menu panel: a chalkboard over "TASTY FOOD"
  box('#1c1d20', 443, 135, 562, 392); box('#f1f0ea', 452, 144, 553, 290); box('#26282a', 458, 150, 548, 282); for (let y = 160; y < 275; y += 13) box('rgba(230,230,220,.55)', 466, y, 466 + 30 + rnd() * 45, y + 3);
  box('#1f2124', 462, 298, 548, 385); T('TASTY FOOD', '#e8e6dc', X(505), Y(350), 0.06, '700', SANS, 0.08);
  // the serving hatch: a white awning, the dark kitchen with its sign, and a mesh counter with cans
  box('#d4d3cd', 612, 125, 982, 160); box('#f4f3ee', 616, 122, 978, 150);
  box('#17171a', 618, 158, 952, 252); e.fillStyle = '#4a3622'; e.fillRect(G(X(620)), F(Y(165)), G(X(950) - X(620)), F(Y(250) - Y(165)));
  box('#2a2020', 840, 152, 948, 248); T('ROTI', '#e9e6df', X(893), Y(185), 0.06, '800', SANS, 0.09); T('BROS', '#e9e6df', X(893), Y(207), 0.06, '800', SANS, 0.09); T('KITCHEN', '#e0392b', X(893), Y(232), 0.05, '900', SANS, 0.1);
  for (const x of [660, 690, 720, 735]) box(['#c9553a', '#e8d3a0', '#c9553a', '#e8e6e0'][x % 4], x, 215, x + 12, 252);
  box('#9ca2a8', 614, 252, 952, 300); k.grid(X(614), Y(252), X(952), Y(300), 40, 2, '#838a90', 1); for (let x = 622; x < 700; x += 14) box(['#d84a3a', '#4a9a52', '#e8c43a'][x % 3], x, 268, x + 10, 298);
  box('#2f3237', 955, 115, 1088, 246); box('#f1f0ea', 953, 113, 1090, 120); for (let y = 130; y < 235; y += 14) box('rgba(230,230,220,.5)', 970, y, 970 + 20 + rnd() * 70, y + 3);
  // the wheel and the skirt
  box('#d6d4cc', 130, 392, 1130, 420); box('#17181a', 735, 345, 935, 420); box('#55575a', 780, 372, 890, 420);
  box('#8a8578', 130, 410, 1130, 435);
}
export function rotiExtras(holder, W, H, D) {
  const grp = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0xa85f2d, roughness: 0.9 }), grass = new THREE.MeshStandardMaterial({ color: 0x4a7a3a, roughness: 1 }), cloth = new THREE.MeshStandardMaterial({ color: 0xf2f1ec, roughness: 0.9 });
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(W * 1.15, 0.08, 3.4), grass); lawn.position.set(0, 0.04, D / 2 + 1.7); grp.add(lawn);
  for (const cx of [-0.22, 0.2]) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.8), wood); top.position.set(cx * W, 0.78, D / 2 + 1.8); grp.add(top);
    for (const sx of [-0.7, 0.7]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.7), wood); l.position.set(cx * W + sx, 0.39, D / 2 + 1.8); grp.add(l); }
    for (const dz of [-0.75, 0.75]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.28), wood); b.position.set(cx * W, 0.46, D / 2 + 1.8 + dz); grp.add(b); }
  }
  const stone = [0x9d9889, 0xa8a393, 0x8f8a7c].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }));      // the little stone wall along the front, with the Victory Place sign
  for (let i = 0, n = Math.round(W * 1.3 / 0.9); i < n; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72 + (i % 3) * 0.03, 0.5), stone[i % 3]); b.position.set(-W * 0.65 + 0.45 + i * 0.9, 0.37, D / 2 + 3.5); grp.add(b); }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.05), new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.8 })); sign.position.set(W * 0.05, 0.45, D / 2 + 3.77); grp.add(sign);
  const aw = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.35, 0.9), cloth); aw.rotation.x = -0.35; aw.position.set(W * 0.16, H * 0.74, D / 2 + 0.4); aw.material.side = THREE.DoubleSide; grp.add(aw);
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ The Bookseller Crow (Westow Hill: blue fascia and awning under a slate roof)
export function paintBookseller(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(50);
  const X = (px) => (px - 190) / 1180, Y = (py) => (py < 235 ? (py / 235) * 0.46 : 0.46 + ((py - 235) / 555) * 0.51), box = (c, x0, y0, x1, y1, ctx = g) => R(c, X(x0), Y(y0), X(x1), Y(y1), ctx);
  R('#4d4e50', 0, 0, 1, 1); k.speck(rnd, 0, 0, 1, 0.46, 700, 'rgba(20,20,22,A)', 9); k.speck(rnd, 0, 0, 1, 0.46, 300, 'rgba(150,150,150,A)', 7);
  for (let y = 0.03; y < 0.46; y += 0.045) R('rgba(15,15,18,.5)', 0, y, 1, y + 0.004);
  for (let y = 0, r = 0; y < 0.46; y += 0.045, r++) for (let x = (r % 2) * 0.04; x < 1; x += 0.08) R('rgba(15,15,18,.35)', x, y, x + 0.003, y + 0.045);
  box('#2a211e', 150, 160, 1400, 238); box('#6a3a30', 150, 232, 1400, 245);
  box('#7b3b2d', 160, 240, 255, 800); box('#7b3b2d', 1212, 240, 1290, 800); k.speck(rnd, X(160), Y(240), X(255), Y(800), 120, 'rgba(40,15,10,A)', 6);
  // the navy fascia: No. 50, THE BOOKSELLER CROW in gold capitals, the phone number
  box('#14305a', 255, 240, 1212, 345); box('#0e2446', 255, 335, 1212, 348);
  T('No. 50', '#c9b27a', X(320), Y(295), 0.035, '700', SANS, 0.07); T('THE BOOKSELLER CROW', '#cdb67e', X(740), Y(296), 0.05, '700', SERIF, 0.5); T('020 8771 8831', '#cdb67e', X(1120), Y(322), 0.022, '700', SANS, 0.12);
  // the dark doorway, then the big window full of books, behind the blue awning
  box('#0c0c10', 262, 400, 440, 795); box('#8a8e92', 240, 400, 262, 795); box('#a8acb0', 436, 400, 446, 795);
  box('#1a1e26', 446, 405, 1200, 770); e.fillStyle = '#5a4630'; e.fillRect(G(X(446)), F(Y(430)), G(X(1200) - X(446)), F(Y(770) - Y(430)));
  for (let i = 0; i < 90; i++) { const x = 455 + rnd() * 720, y = 440 + rnd() * 300; box(['#c9a15a', '#7a3030', '#2f5a7a', '#e6e0d0', '#4a6a3a', '#8a5a9a'][i % 6], x, y, x + 14 + rnd() * 30, y + 18 + rnd() * 40); }
  for (const y of [520, 620, 700]) box('#5b4a38', 446, y, 1200, y + 8);
  box('#9ea3a8', 446, 400, 1200, 410); box('#f0f0ee', 440, 768, 1205, 792);
  box('#22201e', 450, 410, 530, 570); box('#cfc6b0', 455, 415, 525, 470); box('#cfc6b0', 455, 480, 525, 520);
  // the blue awning with its white roller, the website and the social handles
  box('#1f52a8', 235, 355, 1320, 432); box('#f0f2f4', 222, 343, 1322, 366); box('#163f86', 235, 412, 1320, 432);
  T('booksellercrow.co.uk', '#fff', X(390), Y(388), 0.04, '600', SANS, 0.2); T('@booksellercrow', '#fff', X(1195), Y(412), 0.028, '600', SANS, 0.14);
  box('#d9d6cf', 1330, 240, 1500, 800); box('#8a8d90', 0, 792, 1500, 840); R('#6f6f6c', 0, 0.97, 1, 1);
}

// ------------------------------------------------------------------------------------------------------------------ Martin & Co (Westow Street: estate agents in a stock-brick terrace, white painted shop front)
export function paintMartin(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(8771);
  const X = (px) => (px - 140) / 1520, Y = (py) => (py - 20) / 1400, box = (c, x0, y0, x1, y1, ctx = g) => R(c, X(x0), Y(y0), X(x1), Y(y1), ctx), WHITE = '#f4f4f1', NAVY = '#1e3a64';
  R('#b9a98a', 0, 0, 1, 1); k.speck(rnd, 0, 0, 1, 1, 1500, 'rgba(70,60,40,A)', 6); k.speck(rnd, 0, 0, 1, 1, 500, 'rgba(235,225,195,A)', 6); for (let y = 0.004; y < 1; y += 0.0115) R('rgba(60,50,35,.15)', 0, y, 1, y + 0.0012);
  box('#8f8c82', 140, 20, 1640, 40);
  for (const x of [540, 800, 1170]) { box(WHITE, x - 12, 20, x + 235, 98); box('#6d737a', x, 28, x + 215, 92); for (let y = 36; y < 90; y += 11) box('rgba(235,235,235,.5)', x + 4, y, x + 211, y + 4); }
  box(WHITE, 450, 88, 1440, 128); for (const x of [490, 740, 1120]) box('#e8e6e0', x, 128, x + 30, 220);
  box('#8d7f68', 140, 130, 1900, 250);
  // the white fascia with its brackets: phone number, MARTIN&CO, the web address
  box('#ebebe7', 215, 235, 1640, 440); box(WHITE, 225, 248, 1630, 430); box('#d6d6d1', 215, 425, 1640, 440);
  T('020 8771 9990', NAVY, X(458), Y(307), 0.045, '800', SANS, 0.2); T('MARTIN&CO', NAVY, X(925), Y(325), 0.085, '900', SANS, 0.45); T('Lettings & Sales Crystal Palace', '#8c8f94', X(925), Y(362), 0.025, '400', SANS, 0.3); T('www.martincolondon.com', NAVY, X(1385), Y(350), 0.03, '700', SANS, 0.22);
  for (const x of [155, 1610]) { box(WHITE, x, 240, x + 70, 470); box('#d6d6d1', x + 8, 260, x + 62, 330); }
  // the two shop windows with blinds, the property cards, and the white door between
  for (const [x0, x1] of [[325, 775], [1150, 1500]]) { box(WHITE, x0 - 22, 405, x1 + 22, 1290); box('#322e2a', x0, 520, x1, 1255); box(WHITE, x0, 440, x1, 735); box('#dedfe0', x0, 410, x1, 510); e.fillStyle = '#7a7d80'; e.fillRect(G(X(x0)), F(Y(520)), G(X(x1) - X(x0)), F(Y(1255) - Y(520))); }
  for (const [x, y] of [[420, 735], [610, 735], [420, 855], [610, 855], [420, 978], [610, 978], [1305, 860], [1315, 978]]) { box('#c8d4e2', x - 2, y - 2, x + 148, y + 98); box('#2d62a8', x, y + 62, x + 144, y + 96); box('#a8b0a4', x + 6, y + 4, x + 138, y + 56); }
  box('#d96a2a', 1190, 905, 1255, 1090);
  box(WHITE, 858, 482, 1110, 1290); box('#e4e4e0', 868, 492, 1100, 640); box('#4a4a48', 882, 680, 1082, 1085); box('#1e5ab4', 940, 880, 1030, 970); box('#e8e8e4', 868, 1140, 1100, 1280);
  box('#3a3a38', 818, 1335, 1230, 1395); box('#2c2c2e', 270, 1335, 818, 1400);
  box(WHITE, 235, 1290, 840, 1320);
  box('#d88a1c', 1560, 520, 1665, 620); T('ADT', '#fff', X(1612), Y(570), 0.02, '800', SANS, 0.06);
  box('#1e6a3a', 0, 440, 150, 1400); box('#c42a2a', 0, 170, 140, 430);
}

// ------------------------------------------------------------------------------------------------------------------ Kim's Newsagents and Post Office (Westow Hill)
export function paintKims(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(151), BLUE = '#1a2fb4';
  R('#a85c40', 0, 0, 0.74, 0.74); k.speck(rnd, 0, 0, 0.74, 0.74, 800, 'rgba(70,30,20,A)', 8); k.speck(rnd, 0, 0, 0.74, 0.74, 300, 'rgba(220,150,110,A)', 8);
  for (let y = 0.01; y < 0.73; y += 0.02) R('rgba(50,25,15,.16)', 0, y, 0.74, y + 0.002);
  R('#c8b99a', 0.74, 0, 1, 0.8); k.speck(rnd, 0.74, 0, 1, 0.8, 200, 'rgba(110,95,70,A)', 8); R('#a79c80', 0.74, 0, 0.77, 0.8);
  for (const [y0, y1] of [[0.04, 0.2], [0.29, 0.45], [0.54, 0.7]]) for (const [x0, x1] of [[0.07, 0.22], [0.3, 0.45], [0.53, 0.69]]) { R('#e3dcc4', x0 - 0.02, y0 - 0.025, x1 + 0.02, y0 - 0.005); R('#e3dcc4', x0 - 0.012, y1 + 0.003, x1 + 0.012, y1 + 0.018); R('#f6f5f2', x0, y0, x1, y1); R('#9ba5ae', x0 + 0.008, y0 + 0.008, x1 - 0.008, y1 - 0.008); R('rgba(235,242,250,.4)', x0 + 0.008, y0 + 0.008, x1 - 0.008, y0 + (y1 - y0) * 0.35); k.grid(x0, y0, x1, y1, 2, 2, '#f6f5f2', 3); }
  R('#2b2d31', 0.9, 0.0, 0.935, 0.8);
  // the blue shop front: Kim's script, the trades line, the Post Office sign
  R(BLUE, 0, 0.745, 0.77, 0.86); R('#f4f4f6', 0.56, 0.73, 0.77, 0.85); R('#d9262c', 0.56, 0.835, 0.77, 0.85);
  g.fillStyle = '#d9262c'; g.beginPath(); g.arc(G(0.65), F(0.79), G(0.045), 0, 7); g.fill(); T('POST', '#fff', 0.65, 0.78, 0.014, '800', SANS, 0.06); T('OFFICE', '#fff', 0.65, 0.795, 0.014, '800', SANS, 0.06);
  T("Kim's", '#fff', 0.115, 0.78, 0.045, 'italic 600', SERIF, 0.15); T('NEWSAGENTS', '#fff', 0.34, 0.78, 0.05, '700', SANS, 0.3);
  T('STATIONERY • CONFECTIONERY • OFF LICENCE • PRINTING • TOBACCO', '#fff', 0.38, 0.835, 0.024, '600', SANS, 0.7);
  R(BLUE, 0, 0.86, 0.78, 0.985); R('#d6d8dc', 0.025, 0.875, 0.24, 0.955); R('#1f2024', 0.03, 0.88, 0.235, 0.95); e.fillStyle = '#586a7a'; e.fillRect(G(0.03), F(0.88), G(0.205), F(0.07));
  R('#d6d8dc', 0.26, 0.875, 0.34, 0.96); R('#c9ccd0', 0.35, 0.88, 0.44, 0.95); R('#dcdee2', 0.45, 0.875, 0.78, 0.96); e.fillStyle = '#6a6e54'; e.fillRect(G(0.45), F(0.88), G(0.31), F(0.075));
  for (let x = 0.47; x < 0.76; x += 0.04) for (const y of [0.89, 0.915, 0.94]) R(['#c9423a', '#e7c43a', '#4a9bd0', '#e8e3d8'][Math.floor((x * 100 + y * 50) % 4)], x, y, x + 0.03, y + 0.017);
  R('#f2cf2a', 0.4, 0.865, 0.48, 0.885, e); T('Mobile Laptop Repair', '#e7d03a', 0.5, 0.875, 0.014, '700', SANS, 0.15);
  R('#c8c0aa', 0.78, 0.8, 0.9, 1); R('#141417', 0.8, 0.84, 0.885, 0.98); R('#2b2d31', 0.82, 0.86, 0.865, 0.96); R('#6a6a64', 0.9, 0.8, 1, 1);
  R('#8f1f18', 0.93, 0.9, 0.99, 0.98); R('#c9c3a8', 0, 0.985, 1, 1);
}
export function kimsExtras(holder, W, H, D) {
  const grp = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xd8412f, roughness: 0.8 }), cream = new THREE.MeshStandardMaterial({ color: 0xf0e0c0, roughness: 0.9 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.05), s < 0 ? red : cream); p.position.set(-W * 0.26 + s * 0.05, 0.55, D / 2 + 1.1 + s * 0.28); p.rotation.x = s * 0.28; grp.add(p); }
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ Blue Tit (the corner of Gipsy Hill: yellow stock brick over a dusty-pink pub front)
export function paintBlueTit(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(163), PINK = '#b95f59', CREAM = '#d8d2bc';
  R('#8c7b46', 0, 0, 1, 0.58); k.speck(rnd, 0, 0, 1, 0.58, 900, 'rgba(50,40,15,A)', 8); k.speck(rnd, 0, 0, 1, 0.58, 400, 'rgba(200,180,110,A)', 8);
  for (let y = 0.012; y < 0.56; y += 0.022) R('rgba(40,30,10,.18)', 0, y, 1, y + 0.002);
  R('#a79f84', 0, 0, 1, 0.045); for (let x = 0.02; x < 1; x += 0.05) R('#8f876c', x, 0.045, x + 0.02, 0.06);
  // sash windows with stone surrounds (blinds and window boxes below the middle row)
  for (const [x0, x1, y0, y1] of [[0.14, 0.34, 0.1, 0.31], [0.44, 0.66, 0.06, 0.27], [0.76, 0.92, 0.08, 0.3], [0.14, 0.34, 0.37, 0.56], [0.44, 0.66, 0.36, 0.56], [0.76, 0.92, 0.37, 0.56]]) {
    R(CREAM, x0 - 0.03, y0 - 0.025, x1 + 0.03, y1 + 0.012); R('#3c4660', x0, y0, x1, y1); R('rgba(210,220,235,.35)', x0, y0, x1, y0 + (y1 - y0) * 0.4); R('#e6e3d6', x0 - 0.004, y0 + (y1 - y0) * 0.5 - 0.006, x1 + 0.004, y0 + (y1 - y0) * 0.5 + 0.006); k.grid(x0, y0, x1, y1, 2, 3, '#e6e3d6', 3);
    if (y0 > 0.3) { R('#e9e7df', x0 + 0.01, y0 + 0.01, x1 - 0.01, y1 - 0.02); k.grid(x0 + 0.01, y0 + 0.01, x1 - 0.01, y1 - 0.02, 1, 9, '#c8c5b8', 2); R('#2e3a2c', x0, y1 + 0.004, x1, y1 + 0.03); } }
  // the old GIPSY HILL street sign and the small white one
  R('#14151a', 0.4, 0.285, 0.66, 0.33); T('GIPSY HILL', '#e8e8e8', 0.53, 0.308, 0.032, '900', SERIF, 0.22); R('#f2f2f2', 0.69, 0.44, 0.79, 0.47); R('#222', 0.69, 0.44, 0.79, 0.445); T('GIPSY HILL', '#222', 0.74, 0.457, 0.014, '800', SANS, 0.09);
  R(CREAM, 0, 0.575, 1, 0.61); for (let x = 0.0; x < 1; x += 0.025) R('#b5ad94', x, 0.61, x + 0.012, 0.62);
  // the dusty-pink pub front: name board, big dark windows, door with the B roundel
  R(PINK, 0, 0.61, 1, 1); R('#a2514c', 0, 0.61, 1, 0.625); R('#c47067', 0.0, 0.66, 0.06, 0.97); R('#c47067', 0.58, 0.66, 0.66, 0.97); R('#c47067', 0.9, 0.66, 1, 0.97);
  R('#2a1f20', 0.07, 0.66, 0.57, 0.75); T('Blue Tit', '#f2e8e4', 0.2, 0.705, 0.06, '300', SANS, 0.22);
  for (const [x, c, y] of [[0.4, '#e0a43a', 0.71], [0.46, '#7e8c82', 0.71], [0.51, '#c8b0aa', 0.71], [0.55, '#5fb8a4', 0.71]]) { g.fillStyle = c; g.beginPath(); g.ellipse(G(x), F(y), G(0.022), F(0.02), x * 9, 0, 7); g.fill(); }
  R('#1a1c20', 0.09, 0.77, 0.34, 0.91); R('#262a30', 0.11, 0.79, 0.32, 0.9); R('#1a1c20', 0.38, 0.77, 0.56, 0.91); R('#2c3a2a', 0.4, 0.79, 0.54, 0.9); R('#b04a6a', 0.43, 0.84, 0.48, 0.88);
  e.fillStyle = '#403828'; e.fillRect(G(0.4), F(0.79), G(0.14), F(0.11)); R('#c47067', 0.06, 0.91, 0.58, 0.95); R('#a2514c', 0.06, 0.95, 0.58, 0.98);
  R('#d8d2d0', 0.7, 0.665, 0.84, 0.74); g.fillStyle = '#3a56c8'; g.beginPath(); g.arc(G(0.77), F(0.7), G(0.03), 0, 7); g.fill(); T('B', '#fff', 0.77, 0.703, 0.035, '800', SANS, 0.04);
  R('#1d1e22', 0.7, 0.76, 0.84, 0.96); R('#c47067', 0.72, 0.78, 0.82, 0.95); R('#a2514c', 0.72, 0.84, 0.82, 0.845); R('#25272b', 0.72, 0.78, 0.82, 0.83);
  R('#a2514c', 0, 0.975, 1, 1);
}

// ------------------------------------------------------------------------------------------------------------------ Sainsbury's (a low dark-roofed supermarket set back behind the trees, Westow Street)
export function paintSainsburys(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(173);
  R('#3b3f42', 0, 0, 1, 0.52); for (let y = 0.0; y < 0.52; y += 0.028) R('rgba(10,12,14,.38)', 0, y, 1, y + 0.004); k.speck(rnd, 0, 0, 1, 0.52, 400, 'rgba(120,130,125,A)', 10);
  R('#2b2e30', 0.34, 0.2, 0.66, 0.52); for (let y = 0.2; y < 0.52; y += 0.028) R('rgba(0,0,0,.3)', 0.34, y, 0.66, y + 0.004);
  T("Sainsbury's", '#e8561c', 0.5, 0.4, 0.09, 'italic 800', SANS, 0.26); e.fillStyle = '#7a2a0c'; e.font = `italic 800 ${Math.round(F(0.09))}px ${SANS}`; e.textAlign = 'center'; e.textBaseline = 'middle'; e.fillText("Sainsbury's", G(0.5), F(0.4), G(0.26));
  R('#555a5c', 0, 0.52, 1, 0.56); R('#2a2c2e', 0, 0.56, 1, 0.96);
  for (let x = 0.0; x < 1; x += 0.065) { R('#1a1c1e', x, 0.58, x + 0.05, 0.9); R('rgba(160,175,185,.22)', x, 0.58, x + 0.05, 0.66); }
  e.fillStyle = '#3a3a2c'; e.fillRect(G(0.1), F(0.62), G(0.8), F(0.2)); for (const x of [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82]) R('#2a2c2e', x, 0.58, x + 0.012, 0.9);
  for (const x of [0.02, 0.05, 0.93, 0.96]) R('#b3402e', x, 0.56, x + 0.012, 0.94);
  R('#f2c23a', 0.9, 0.56, 0.915, 0.6); R('#f2c23a', 0.08, 0.56, 0.095, 0.6);
  R('#6a6862', 0, 0.9, 1, 1); for (let x = 0.2; x < 0.8; x += 0.02) R('#55534e', x, 0.92, x + 0.012, 1);
}
export function sainsburysExtras(holder, W, H, D) {
  const grp = new THREE.Group(), slate = new THREE.MeshStandardMaterial({ color: 0x3b3f42, roughness: 0.95 });
  const rg = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4); rg.rotateY(Math.PI / 4); rg.deleteAttribute('normal'); const fg = rg.toNonIndexed(); fg.computeVertexNormals();
  const roof = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0x3b3f42, roughness: 0.95, flatShading: true })); roof.scale.set(W + 1.2, 3.0, D + 1.2); roof.position.set(0, H + 1.5, 0); grp.add(roof);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, 0.3, D + 1.4), slate); lip.position.set(0, H + 0.1, 0); grp.add(lip);
  grp.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.add(grp);
}

// ------------------------------------------------------------------------------------------------------------------ Norwood Library Hub (Westow Hill: the 1899 red-brick public library)
export function paintLibrary(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(1899);
  const X = (px) => (px / 1872 - 0.13) / 0.8, Y = (py) => py / 1500;                    // (positions below are read off the photograph: its pixels, cropped to the library)
  const box = (c, x0, y0, x1, y1, ctx = g) => R(c, X(x0), Y(y0), X(x1), Y(y1), ctx), STONE = '#b8a888', FRAME = '#2a2828', GLASS = '#6c7a86';
  R('#b3573b', 0, 0, 1, 1); k.speck(rnd, 0, 0, 1, 1, 1400, 'rgba(70,28,18,A)', 7); k.speck(rnd, 0, 0, 1, 1, 600, 'rgba(225,140,100,A)', 7);
  for (let y = 0.004; y < 0.96; y += 0.0105) R('rgba(60,25,15,.17)', 0, y, 1, y + 0.0012);
  // the gable: a stone outline stepping up to a point, with two carved shields and the date
  g.strokeStyle = STONE; g.lineWidth = Math.max(3, G(0.012)); g.beginPath(); g.moveTo(G(X(300)), F(Y(375))); g.lineTo(G(X(650)), F(Y(80))); g.lineTo(G(X(1000)), F(Y(290))); g.lineTo(G(X(1010)), F(Y(375))); g.stroke();
  box(STONE, 300, 372, 1010, 412); box('#9a8c70', 300, 408, 1010, 418);
  for (const x0 of [520, 665]) { box(STONE, x0 - 8, 262, x0 + 108, 388); box('#8d8068', x0, 275, x0 + 92, 372); box('#a99a7c', x0 + 14, 290, x0 + 78, 358); }
  T('A.D. 1899', '#8d8068', X(650), Y(235), 0.025, '600', SERIF, 0.16);
  // the pair of arched windows with their brick rings, and the library hub lettering on the glass
  for (const [x0, x1] of [[355, 592], [665, 922]]) {
    k.arch(X(x0 - 52), Y(430), X(x1 + 52), Y(720), '#c4472e'); k.arch(X(x0 - 14), Y(468), X(x1 + 14), Y(720), STONE);
    k.arch(X(x0), Y(478), X(x1), Y(716), FRAME); k.arch(X(x0 + 14), Y(492), X(x1 - 14), Y(704), GLASS);
    box(FRAME, x0 + 8, 572, x1 - 8, 586); box(FRAME, (x0 + x1) / 2 - 5, 492, (x0 + x1) / 2 + 5, 704); box('rgba(210,225,240,.25)', x0 + 14, 590, x1 - 14, 640);
  }
  T('UPPER NORWOOD', '#4d9a4a', X(500), Y(655), 0.03, '700', SANS, 0.17); T('LIBRARY HUB', '#c78a2a', X(790), Y(645), 0.03, '700', SANS, 0.16);
  box(STONE, 300, 690, 950, 728);
  // the white fascia: PUBLIC LIBRARY
  box('#f2f2ee', 312, 722, 935, 806); box('#9a9a94', 312, 800, 935, 808); T('PUBLIC', '#2f4a82', X(458), Y(770), 0.055, '700', SERIF, 0.17); T('LIBRARY', '#2f4a82', X(770), Y(762), 0.062, '700', SERIF, 0.25);
  box('#4a2a1c', 296, 812, 948, 856); for (let x = 300; x < 945; x += 28) box('#c4472e', x, 818, x + 15, 850);
  // the two big ground-floor windows, full of posters; the right one has a pale blind
  for (const [x0, y0, x1, y1, blind] of [[285, 895, 562, 1262, false], [640, 885, 935, 1268, true]]) {
    box(FRAME, x0 - 12, y0 - 10, x1 + 12, y1 + 8); box(blind ? '#e8ecee' : '#1d2127', x0, y0 + 70, x1, y1); box('#74808a', x0, y0, x1, y0 + 68); box(FRAME, x0, y0 + 66, x1, y0 + 76);
    box('#3c3e44', x0 + 30, y0 + 20, x1 - 30, y0 + 60); if (!blind) box('rgba(255,225,160,.25)', x0 + 30, y0 + 90, x1 - 20, y1 - 10, e);
    for (let i = 0; i < 26; i++) { const px = x0 + 20 + rnd() * (x1 - x0 - 70), py = y0 + 110 + rnd() * (y1 - y0 - 150); box(['#e8e4d4', '#4a78c0', '#d85a4a', '#f0d24a', '#9ad0a8', '#c8a0d8'][i % 6], px, py, px + 30 + rnd() * 25, py + 40 + rnd() * 40); }
  }
  // the lower side bay: stone cornice and frieze, louvred upper windows, ground windows, notice board, the arched door and the hanging sign
  box(STONE, 1010, 372, 1530, 410); box('#9a8c70', 1010, 408, 1530, 420); for (let x = 1030; x < 1520; x += 26) box('#5a2e22', x, 440, x + 12, 456);
  box(STONE, 1030, 462, 1530, 480);
  for (const [x0, y0, x1, y1] of [[1110, 535, 1262, 672], [1140, 872, 1318, 1085]]) { box(STONE, x0 - 22, y0 - 20, x1 + 22, y1 + 22); box(FRAME, x0 - 6, y0 - 6, x1 + 6, y1 + 6); box('#5a636c', x0, y0, x1, y1); for (let y = y0 + 12; y < y1; y += 22) box('rgba(210,215,220,.35)', x0 + 6, y, x1 - 6, y + 9); box(STONE, (x0 + x1) / 2 - 8, y0 - 6, (x0 + x1) / 2 + 8, y1 + 6); }
  box(STONE, 1060, 1085, 1460, 1128); box('#c9ccd0', 1160, 1130, 1335, 1252); box('#eef0f2', 1168, 1138, 1328, 1244); box('#a8bcd0', 1180, 1150, 1230, 1200); box('#d8b0b0', 1250, 1160, 1300, 1215);
  box(STONE, 1460, 940, 1598, 1410); k.arch(X(1475), Y(935), X(1585), Y(1400), '#c4472e'); k.arch(X(1496), Y(975), X(1566), Y(1395), '#15171a'); box('#3a4a60', 1516, 1060, 1560, 1395);
  box('#5a3a24', 1388, 878, 1462, 1012); box('#d8c9a8', 1402, 898, 1448, 960);
  // the dark brick plinth and the paving stone course above it
  box('#38343a', 0, 1310, 1880, 1450); for (let x = 0; x < 1880; x += 44) box('rgba(255,255,255,.07)', x, 1312, x + 2, 1450);
  box(STONE, 0, 1272, 1880, 1312);
  for (const [x0, y0] of [[160, 1238], [1000, 1255], [1235, 1255]]) box('#3a3638', x0, y0, x0 + 26, y0 + 22);
  R('#6f6c66', 0, 0.97, 1, 1);
}

// ------------------------------------------------------------------------------------------------------------------ Sefgrove Chemist (Westow Street: white painted flats over a charcoal shop front)
export function paintSefgrove(g, e, w, h) {
  const k = kit(g, e, w, h), { R, T, F, G } = k, rnd = seeded(181), CHAR = '#3b403d', LIME = '#b9dc8c';
  R('#e6e7e3', 0, 0.09, 1, 0.585); k.speck(rnd, 0, 0.09, 1, 0.585, 160, 'rgba(120,125,115,A)', 9);
  // the slate roof strip with its dormers, then the black gutter
  R('#5a5d60', 0, 0, 1, 0.09); for (let y = 0.0; y < 0.09; y += 0.02) R('rgba(0,0,0,.25)', 0, y, 1, y + 0.003);
  for (const x of [0.14, 0.33, 0.52, 0.72]) { R('#eceeea', x, 0.0, x + 0.1, 0.085); R('#8d98a3', x + 0.012, 0.012, x + 0.088, 0.075); }
  R('#26292b', 0, 0.085, 1, 0.1); R('#d3d4d0', 0, 0.37, 1, 0.385);
  // two floors of white sash windows with plain stone surrounds (the lower panes frosted)
  for (const [y0, y1, xs] of [[0.18, 0.33, [[0.15, 0.23], [0.32, 0.39], [0.52, 0.59], [0.7, 0.77]]], [0.42, 0.57, [[0.13, 0.2], [0.32, 0.4], [0.52, 0.6], [0.72, 0.8]]]]) for (const [x0, x1] of xs) {
    R('#d6d7d2', x0 - 0.02, y0 - 0.025, x1 + 0.02, y1 + 0.02); R('#f4f4f1', x0 - 0.005, y0 - 0.005, x1 + 0.005, y1 + 0.005); R('#6f7882', x0 + 0.005, y0 + 0.005, x1 - 0.005, y1 - 0.005);
    R('rgba(210,222,235,.35)', x0 + 0.005, y0 + 0.005, x1 - 0.005, y0 + (y1 - y0) * 0.4); R('#d9dde0', x0 + 0.005, y0 + (y1 - y0) * 0.58, x1 - 0.005, y1 - 0.005); R('#f4f4f1', x0, y0 + (y1 - y0) * 0.5, x1, y0 + (y1 - y0) * 0.55); R('#f4f4f1', (x0 + x1) / 2 - 0.003, y0, (x0 + x1) / 2 + 0.003, y1); }
  R('#26292b', 0.0, 0.1, 0.012, 0.6); R('#26292b', 0.988, 0.1, 1, 0.6);
  // the charcoal fascia: sefgrove in white, chemist in lime, established 1976, the green cross on the corner
  R(CHAR, 0, 0.585, 1, 0.675);
  T('sefgrove', '#f1f1ee', 0.5, 0.625, 0.07, '600', SANS, 0.2, 'right'); T('chemist', LIME, 0.5, 0.625, 0.07, '600', SANS, 0.2, 'left'); T('established 1976', '#e6e8e2', 0.62, 0.662, 0.018, '500', SANS, 0.16);
  e.fillStyle = '#9bc46f'; e.font = `600 ${Math.round(F(0.07))}px ${SANS}`; e.textAlign = 'left'; e.textBaseline = 'middle'; e.fillText('chemist', G(0.5), F(0.625), G(0.2));
  R('#1d201f', 0, 0.595, 0.06, 0.68); R('#58b64a', 0.02, 0.6, 0.04, 0.675, e); R('#58b64a', 0.008, 0.627, 0.052, 0.648, e); R('#58b64a', 0.02, 0.6, 0.04, 0.675); R('#58b64a', 0.008, 0.627, 0.052, 0.648);
  R(CHAR, 0.06, 0.68, 0.44, 0.73); T('TRAVEL CLINIC', LIME, 0.25, 0.705, 0.032, '700', SANS, 0.32); R(CHAR, 0.5, 0.68, 0.81, 0.73); T('TRAVEL CLINIC', '#e8eae4', 0.655, 0.705, 0.032, '700', SANS, 0.26);
  // left shop: a busy window of gift and beauty displays; right shop: the pharmacy shelves
  R('#202321', 0.06, 0.73, 0.44, 0.985); R('#cfd3d4', 0.075, 0.745, 0.425, 0.965); e.fillStyle = '#6a6a58'; e.fillRect(G(0.075), F(0.745), G(0.35), F(0.22));
  for (const [x0, x1, c] of [[0.08, 0.14, '#d97aa8'], [0.15, 0.21, '#6aa0d8'], [0.22, 0.29, '#e0b84a'], [0.3, 0.37, '#e8e6dc'], [0.38, 0.42, '#7ab87a']]) R(c, x0, 0.76, x1, 0.94);
  R('#2f6fb3', 0.14, 0.78, 0.2, 0.93); R('#e7c4d6', 0.22, 0.85, 0.29, 0.93); R('#d8dddd', 0.33, 0.78, 0.42, 0.94); R('#1a1c1b', 0.255, 0.745, 0.262, 0.965);
  R(CHAR, 0.44, 0.73, 0.5, 0.985); R('#202321', 0.5, 0.73, 0.81, 0.985); R('#d9dfdd', 0.515, 0.745, 0.795, 0.96); e.fillStyle = '#5a6a5a'; e.fillRect(G(0.515), F(0.745), G(0.28), F(0.215));
  for (const x of [0.52, 0.56, 0.63, 0.7, 0.75]) for (const y of [0.76, 0.81, 0.86, 0.91]) R(['#3f8a5a', '#e8eef0', '#5a9ad0', '#c9d2d6'][Math.floor(x * 80 + y * 30) % 4], x, y, x + 0.035, y + 0.035);
  R('#58b64a', 0.595, 0.84, 0.625, 0.885); R('#1a1c1b', 0.6, 0.745, 0.606, 0.96); R('#1a1c1b', 0.69, 0.745, 0.696, 0.96);
  R(CHAR, 0.81, 0.73, 1, 0.985); R('#8b9096', 0.82, 0.74, 0.93, 0.975); R('#7c8187', 0.835, 0.78, 0.915, 0.96); R('#d8dadc', 0.9, 0.84, 0.915, 0.85); R('#26292b', 0.93, 0.5, 1, 1);
  R('#8e8f8a', 0, 0.985, 1, 1);
}
