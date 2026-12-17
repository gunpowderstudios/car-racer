// Replay mode: plays what replay.js recorded back through the real car models, from TV-style cameras.
// main.js hands in the pieces of the game this needs (`d`); nothing here knows how a race works.
import * as THREE from 'three';
import { ReplayPlayer, ReplayCams, VIEWS } from './replay.js';
import { createMp4Saver, videoBitrate, WHATSAPP_BYTES, BIG_BYTES } from './mp4Save.js';
import { pickBestBit } from './bestBit.js';
import { assetUrl } from './assetVersion.js';
import { replayAlarmFlash } from './getawayHud.js';

const SPEEDS = [0.25, 0.5, 1, 2];
const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const qTmp = new THREE.Quaternion(), vTmp = new THREE.Vector3();
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function createReplayMode(d) {
  const $ = d.$;
  let wake = null, title0 = null;
  const desktop = !matchMedia('(pointer: coarse)').matches;           // making films is for a computer: a phone is for quick racing in your pocket
  const el = { lap: $('rp-lap'), bar: $('replay-bar'), play: $('rp-play'), seek: $('rp-seek'), time: $('rp-time'), speed: $('rp-speed'), view: $('rp-view-btn'), next: $('rp-next'), save: $('rp-save'), tvset: $('rp-tvset'), size: $('rp-size'), shape: $('rp-shape'), edit: $('rp-editing'), editFill: $('re-fill'), editPct: $('re-pct'), editCancel: $('re-cancel'), ready: $('rp-ready'), readyInfo: $('rr-info'), readySave: $('rr-save'), readyClose: $('rr-close'), note: $('rp-note'), prev: $('rp-prev'), track: $('rp-track'), fx: $('rp-fx'), exit: $('rp-exit'), label: $('rp-label') };
  const R = { active: false, player: null, cams: null, t: 0, evT: 0, playing: true, speed: 2, view: VIEWS.indexOf('Mix'), focusId: 'p', dragging: false, savedMode: 0, savedFov: 62, seen: new Set(), lastFocus: null, fv: new THREE.Vector3(), seekUi: 0, opening: false, lastV: { x: 0, z: 0 } };
  const fakeCar = { steerAngle: 0, wheels: [{ spin: 0 }, { spin: 0 }, { spin: 0 }, { spin: 0 }] };
  const fakeVan = { axle: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0, spin: 0, sway: 0, health: 1, spec: { hp: 1 } };
  const setVan = (v) => { const a = v.van; fakeVan.axle.x = a[0]; fakeVan.axle.y = a[1]; fakeVan.axle.z = a[2]; fakeVan.yaw = a[3]; fakeVan.pitch = a[4]; fakeVan.roll = a[5]; fakeVan.spin = a[6]; fakeVan.sway = a[7]; fakeVan.health = a[8]; return fakeVan; };

  // what the focus car sounds like from the camera: quieter with distance, and its pitch drops as it goes past (the Doppler effect)
  const hear = { rpm: 0, speed: 0, gear: 1, onGround: true, brk: 0, skidLevel: 0, boosting: false, scraping: false };
  let pitchNow = 1;
  function listen(f, vx, vz, dt) {
    const cam = d.camera.position;
    const dx = f.x - cam.x, dy = f.y - cam.y, dz = f.z - cam.z, dist = Math.hypot(dx, dy, dz) || 1;
    hear.rpm = f.rpm; hear.speed = Math.hypot(vx, vz); hear.skidLevel = f.skid; hear.boosting = f.boost; hear.scraping = !!f.scrape;
    const away = (vx * dx + vz * dz) / dist;                                    // m/s the car is moving away from the camera
    const slow = SPEEDS[R.speed] < 1 ? Math.sqrt(SPEEDS[R.speed]) : 1;          // slow motion drops the pitch
    const want = Math.max(0.8, Math.min(1.25, 343 / (343 + away))) * slow;
    pitchNow += (want - pitchNow) * Math.min(1, 6 * dt);
    const level = 0.22 + 0.78 * Math.pow(clamp01(1 - dist / 120), 1.6);
    d.sound.update(hear, f.wrecked ? 0 : Math.max(f.thr, 0.15), R.playing && !f.wrecked, level, pitchNow);
  }

  const viewById = (id) => (id === 'p' ? d.visual : d.views.get(id) || null);

  // ---- what happened (dents, wrecks, knocks): applied as the replay clock passes them
  function applyEvent(e, fx) {
    const v = viewById(e.id);
    if (e.type === 'dent') { if (v && v.loaded) v.addDent(e.lx, e.ly, e.lz, e.hp); }
    else if (e.type === 'clear') { if (v) { v.clearDents(); v._rpLost = false; v.restoreWheels(); } }
    else if (e.type === 'wheelOff') { if (v) { v._rpLost = true; d.wheelFlyers.launchOne(v, e.i, { x: fx ? e.vx || 0 : 0, z: fx ? e.vz || 0 : 0 }, fx ? 0.8 : 0.04); } }
    else if (e.type === 'wreck') { if (v) v._rpWreckT = e.t; if (v) d.wheelFlyers.launch(v, { x: fx ? e.vx || 0 : 0, z: fx ? e.vz || 0 : 0 }, fx ? 1 : 0.04); if (fx) d.fx.wreck(e); }
    else if (e.type === 'hit') { if (fx) d.fx.hit(e); }
    else if (e.type === 'prop') { if (fx) d.fx.prop(e); }
    else if (e.type === 'honk') { if (fx) d.fx.honk(e); }
  }
  // ---- the lap timer: the recorded lap events (crossing the line) give the lap number and the time since the last one, for your own car
  const lapFmt = (s) => { s = Math.max(0, s); return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; };
  function lapText(t) {
    const laps = d.rec.events.filter((e) => e.type === 'lap'); let k = -1;
    for (let i = 0; i < laps.length; i++) { if (laps[i].t <= t) k = i; else break; }
    if (k < 0) return laps.length ? 'Get to the line' : '';
    const e = laps[k], total = window.__raceLaps?.get?.() || 1;
    if (e.idx >= total) return `Finished ${lapFmt(e.t - (laps[k - 1] ? laps[k - 1].t : e.t))}`;
    return `Lap ${e.idx + 1}/${total}  ${lapFmt(t - e.t)}`;
  }
  /** Put every car's dents and wheels as they were at time t (after a jump), without any noise or smoke. */
  function rebuildTo(t) {
    d.visual.clearDents(); for (const v of d.views.values()) v.clearDents();
    for (const v of [d.visual, ...d.views.values()]) { v._rpLost = false; v.restoreWheels(); }
    for (const e of d.rec.events) { if (e.t > t) break; applyEvent(e, false); }
    R.evT = t;
  }

  if (el.ready) { el.readySave.onclick = () => R.ready && R.ready(); el.readyClose.onclick = () => { el.ready.hidden = true; R.ready = null; tabTitle(null); }; }
  function seek(t) {
    R.t = Math.max(R.player.t0, Math.min(R.player.t1, t));
    if (R.t < R.evT || R.t - R.evT > 1.5) rebuildTo(R.t);          // went back, or skipped ahead: rebuild rather than replay every knock
    R.cams.reset(); R.lastFocus = null; d.chase.snap();
  }

  // ---- the cars
  function place(ent) {
    const v = d.viewFor(ent);
    if (!v) return null;
    if (v._wheelsOff && !v._rpLost && !ent.wrecked && R.t - (v._rpWreckT ?? -1e9) > 0.5) v.restoreWheels();      // (as in the live game: only a wreck goes without wheels)
    if (v.loaded && !v._rpReady) { v._rpReady = true; R.fresh = true; }          // a car that has only just been built (or finished loading): it needs its dents so far
    v.root.visible = true; v.root.position.set(ent.x, ent.y, ent.z); v.root.quaternion.set(ent.qx, ent.qy, ent.qz, ent.qw); v.root.scale.setScalar(1); v.leanOnLostWheels?.();
    fakeCar.steerAngle = ent.steer; for (let i = 0; i < 4; i++) fakeCar.wheels[i].spin = ent.spin[i];
    v.setWheels(fakeCar);
    if (v.loaded) {
      const dx = ent.x - d.camera.position.x, dz = ent.z - d.camera.position.z, d2 = dx * dx + dz * dz;
      if (!ent.isPlayer) { v.root.visible = d2 < 300 * 300; const lod = (d.derby.lastStanding ? d.tier.arenaLod : d.tier.lodDist) * 2.5; if (lod) v.setFar(d2 > (v._far ? lod * 0.7 : lod) ** 2); }
      v.setLook(ent.wrecked ? (ent.isPlayer ? 0.3 : 0.1) : 1 - (ent.isPlayer ? 0.5 : 0.55) * (1 - ent.health), 0);
    }
    // a caravan behind it
    if (ent.isPlayer) {
      if (ent.van && d.caravanView.loaded) { d.caravanView.visible = true; d.caravanView.root.visible = true; d.caravanView.capture(setVan(ent)); d.caravanView.capture(fakeVan); d.caravanView.update(1); }
      else if (!ent.van) d.caravanView.root.visible = false;
    } else {
      const tv = ent.van ? d.towFor(ent) : (d.dropTow(ent.id), null);
      if (tv) { tv.root.visible = true; tv.capture(setVan(ent)); tv.capture(fakeVan); tv.update(1); }
    }
    return v;
  }

  // ---- the camera
  function aim(ents, dt) {
    let f = ents.find((e) => e.id === R.focusId);
    if (!f) { f = ents.find((e) => e.isPlayer) || ents[0]; if (f) R.focusId = f.id; }
    if (!f) return null;
    const cam = d.camera;
    // velocity from how far it moved since the last frame (the notes hold positions only)
    let vx = 0, vz = 0;
    if (R.lastFocus && dt > 0 && dt < 0.2) { vx = (f.x - R.lastFocus.x) / dt; vz = (f.z - R.lastFocus.z) / dt; }
    R.lastFocus = R.lastFocus || { x: 0, z: 0 }; R.lastFocus.x = f.x; R.lastFocus.z = f.z;
    R.lastV.x = vx; R.lastV.z = vz;
    qTmp.set(f.qx, f.qy, f.qz, f.qw); vTmp.set(0, 0, 1).applyQuaternion(qTmp);
    let mode = VIEWS[R.view];
    if (mode === 'Mix') {                                                    // a new camera every few seconds: trackside TV, chase, then from above
      const k = Math.floor(Math.max(0, R.t - R.player.t0) / 5) % 3;
      if (k !== R.mixK) { R.mixK = k; R.cams.reset(); d.chase.snap(); R.lastFocus = null; }
      mode = ['TV', 'Chase', 'Top'][k];
    }
    R.camMode = mode;                                                        // (what is actually on screen now: the depth of field is for the TV camera only)
    if (mode === 'Chase') {
      if (d.chase.mode !== 0) { d.chase.mode = 0; d.chase.ready = false; }
      d.chase.update(dt, R.fv.set(f.x, f.y, f.z), qTmp, { x: vx, y: 0, z: vz }, d.getTrack());
    } else {
      const o = R.cams.update(mode, dt, { x: f.x, y: f.y, z: f.z, vx, vz, fx: vTmp.x, fz: vTmp.z });
      cam.position.set(o.px, o.py, o.pz); cam.lookAt(o.tx, o.ty, o.tz);
      let dirty = false;
      if (cam.near !== 0.3) { cam.near = 0.3; dirty = true; }
      if (Math.abs(cam.fov - o.fov) > 0.05) { cam.fov = o.fov; dirty = true; }
      if (dirty) cam.updateProjectionMatrix();
    }
    d.clearView?.(cam.position, f);                                          // (a building in the way of the camera is hidden until it is clear)
    return f;
  }

  // cheesy lift music for the editing room (sounds/editing-music.mp3). It plays outside the game's own mix, so it is heard but never recorded into the film.
  let lift = null;
  function liftMusic(on) {
    try {
      if (on) { if (!lift) { lift = new Audio(assetUrl('sounds/editing-music.mp3')); lift.loop = true; lift.volume = 0.35; lift.onerror = () => { lift = null; }; } if (lift.paused) lift.play().catch(() => {}); }
      else if (lift && !lift.paused) { lift.pause(); lift.currentTime = 0; }
    } catch { /* no sound available */ }
  }

  // ---- the controls bar
  function syncUi() {
    el.play.textContent = R.playing ? '❚❚' : (R.t >= R.player.t1 - 1e-3 ? '↺' : '▶');
    el.speed.textContent = SPEEDS[R.speed] + '×';
    el.note.hidden = true;
    const quick = !!R.saving;
    { const v = $('re-vid'); if (v) { if (quick) { if (!v.getAttribute('src') && v.dataset.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause(); } }      // (the little film only downloads when the editing room first opens)
    if (el.edit) el.edit.hidden = !quick;                     // the dark "editing room" screen while the film is made
    document.body.classList.toggle('rp-saving', !!R.saving);
    if (!R.saving) { holdAwake(false); R.saveWall0 = null; R.lastPc = -1; if (!(el.ready && !el.ready.hidden)) tabTitle(null); }
    d.sound.speakers?.(!quick);                               // (while a film is made the game sound goes only into the film; the editing room has its own music)
    liftMusic(quick && !!(d.sound.sfxOn || d.sound.musicOn));      // (nobody wants lift music if they have the sound switched off)
    el.save.textContent = R.saving ? 'Cancel film' : 'Make my movie';
    if ($('re-sub')) $('re-sub').textContent = 'Pressing PLAY and RECORD at the same time is a little clunky, so keep this window open while we make your BLOCKBUSTER video!';
    el.view.textContent = VIEWS[R.view];
    const n = d.rec.table.find((c) => c.id === R.focusId);
    el.label.textContent = R.focusId === 'p' ? 'You' : (window.__rivalName?.(R.focusId) || 'Rival ' + (1 + d.rec.table.filter((c) => !c.isPlayer).findIndex((c) => c.id === R.focusId)));
  }
  function togglePlay() {
    if (R.saving) return;
    if (R.t >= R.player.t1 - 1e-3) { seek(R.player.t0); R.playing = true; }
    else R.playing = !R.playing;
    syncUi();
  }
  // ---- "Make my movie": the best bit of the replay, in the 1970s TV set, made as fast as the computer can (the music is laid on afterwards)
  function makeLogo() {                                                // the menu's TV logo as a picture (a still: fonts and animation do not come along inside an image)
    const img = new Image(), svg = document.getElementById('menu-tv-svg') || document.getElementById('rp-logo');
    if (!svg) return img;
    const css = 'text{font-family:Impact,"Arial Narrow",sans-serif;font-weight:900;letter-spacing:.02em}.rpl-big{font-size:33px}.rpl-small{font-size:15px}.rpl-tv{font-size:38px}.rpl-live{font-size:13px;letter-spacing:.08em}.rpl-burst{fill:#e8392c;stroke:#ffb31f;stroke-width:2;stroke-linejoin:round}';
    const src = svg.outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="204"').replace(/>/, '><style>' + css + '</style>');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    return img;
  }
  // ---- optional 1970s TV set around the video: the game picture is cropped to fill the screen cut-out of tv/tv-frame.webp
  const TV = { w: 1536, h: 1024, sx: 172, sy: 122, sw: 908, sh: 674 };   // the screen opening in the 1536x1024 picture (a little oversize, so the frame covers the edge)
  let tvImg = null;
  const musicClip = () => (d.sound.musicOn && d.sound._film && d.sound._film !== 'off' && d.sound._film !== 'custom' && d.sound.buf && d.sound.buf.music
    ? { buffer: d.sound.buf.music, vol: 0.7 } : null);      // exported movies only use an explicitly selected approved built-in soundtrack
  async function makeFilm() {                    // the whole race, with its sound
    if (!desktop || R.saving || R.making) return;
    R.making = true;
    try {
      try { if (el.size) localStorage.setItem('cr.filmsize', el.size.value); } catch { /* none */ }
      R.tall = !!(el.shape && el.shape.value === 'tall');                      // Tall (9:16, for Shorts and TikTok): the plain picture, never the TV set
      try { if (el.shape) localStorage.setItem('cr.filmshape', R.tall ? 'tall' : 'wide'); } catch { /* none */ }
      const inTv = !R.tall && (!el.tvset || el.tvset.checked);                             // "In a TV set" ticked: the 1970s set and logo; unticked: the plain picture
      try { if (el.tvset) localStorage.setItem('cr.filmtvset', inTv ? '1' : '0'); } catch { /* none */ }
      if (inTv && !(tvImg && tvImg.complete && tvImg.naturalWidth)) {
        tvImg = new Image();
        await new Promise((ok) => { tvImg.onload = ok; tvImg.onerror = () => { tvImg = null; ok(); }; tvImg.src = 'tv/tv-frame.webp'; });
      }
      if (inTv && !tvImg) { d.toast('Could not load the TV set, so no film this time'); return; }
      if (!(d.sound.ctx && (d.sound.ctx.audioWorklet || d.sound.ctx.createScriptProcessor))) { d.toast('This browser cannot record the game sound: try a recent Chrome or Edge'); return; }
      const hl = pickBestBit(R.player, 1e9); hl.cuts = null;                  // (the film uses the camera chosen on the replay screen: TV, Chase, Top or Mix)
      startSave(inTv ? tvImg : null, hl, null, true);
    } finally { R.making = false; }
  }
  function startSave(tv, hl, clip, realtime = false) {
    if (R.saving) return;
    R.realtime = realtime; R.wallPrev = null;
    R.saveStart = hl.start; R.saveEnd = hl.end; R.cuts = hl.cuts; R.quick = true;
    const filmLen = Math.max(1, R.saveEnd - R.saveStart), cv = d.canvas, small = !!(el.size && el.size.value === 'small');      // 'Small file' keeps it under WhatsApp's limit; the default is the best quality
    // each video frame is made on a second canvas: the 3D picture is cropped into the TV screen, the TV set goes over it and the TV logo is stamped on
    const out = document.createElement('canvas'), plain = !tv, tall = plain && !!R.tall; out.width = tall ? 1080 : 1920; out.height = tall ? 1920 : plain ? 1080 : 1280;      // (no TV set: a plain 16:9 film, or 9:16 for Shorts and TikTok)
    const octx = out.getContext('2d'), logo = makeLogo();
    let saver = null;
    /** The web address, bottom right of every film, in the game's yellow (#FFB320), with a dark edge so it reads on any picture. `px` is the text size, (right, bottom) the corner it sits in. */
    const stampUrl = (px, right, bottom) => {
      octx.save(); octx.font = `900 ${Math.round(px)}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`; octx.textAlign = 'right'; octx.textBaseline = 'alphabetic';
      octx.lineJoin = 'round'; octx.lineWidth = Math.max(2, px * 0.16); octx.strokeStyle = 'rgba(20,12,40,.85)'; octx.strokeText('bangersandsmash.co.uk', right, bottom);
      octx.fillStyle = '#FFB320'; octx.fillText('bangersandsmash.co.uk', right, bottom); octx.restore();
    };
    R.stamp = () => {
      if (plain) {
        const ca = cv.width / cv.height, ta = out.width / out.height, cw = ca > ta ? cv.height * ta : cv.width, ch = ca > ta ? cv.height : cv.width / ta;
        octx.drawImage(cv, (cv.width - cw) / 2, (cv.height - ch) / 2, cw, ch, 0, 0, out.width, out.height);
        if (logo.complete && logo.naturalWidth) { const lw = out.width * (tall ? 0.32 : 0.2), lh = lw * logo.naturalHeight / logo.naturalWidth, m = out.width * 0.02; octx.drawImage(logo, out.width - lw - m, m * 0.7, lw, lh); }      // the Bangers and Smash TV logo, top right, with or without the set
        stampUrl(out.width * (tall ? 0.05 : 0.024), out.width - out.width * 0.02, out.height - out.width * 0.02);
        if (saver && !R.held && !R.skip) saver.addFrame(out, R.t - R.saveStart);
        return;
      }
      const k = out.width / TV.w, x = TV.sx * k, y = TV.sy * k, w = TV.sw * k, h = TV.sh * k, ca = cv.width / cv.height, ta = w / h;
      const cw = ca > ta ? cv.height * ta : cv.width, ch = ca > ta ? cv.height : cv.width / ta;   // cover-crop the picture to the screen shape
      octx.fillStyle = '#000'; octx.fillRect(0, 0, out.width, out.height);
      octx.drawImage(cv, (cv.width - cw) / 2, (cv.height - ch) / 2, cw, ch, x, y, w, h);
      octx.drawImage(tv, 0, 0, out.width, out.height);
      if (logo.complete && logo.naturalWidth) { const lw = w * 0.287, lh = lw * logo.naturalHeight / logo.naturalWidth, m = w * 0.02 + 18 * k; octx.drawImage(logo, x + w - lw - m, y + m * 0.7, lw, lh); }
      stampUrl(w * 0.026, x + w - w * 0.02 - 18 * k, y + h - w * 0.02 - 8 * k);
      if (saver && !R.held && !R.skip) saver.addFrame(out, R.t - R.saveStart);
    };
    const finishWith = (blob) => {
      R.saving = null; syncUi();
      const file = new File([blob], `bangers-and-smash-${(window.__game?.track?.def?.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'race'}-replay.mp4`, { type: 'video/mp4' });
      const give = () => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      };
      R.ready = give; give();
      showReady(`${(blob.size / 1048576).toFixed(1)} MB, ${Math.round(filmLen)} seconds. It has gone to your downloads: Save film saves it again.`);
    };
    const pend = { state: 'recording', stop() { this.state = 'inactive'; } };
    R.saving = { rec: pend, cancel: false }; syncUi();
    seek(R.saveStart); R.speed = 2;
    const make = () => createMp4Saver({ width: out.width, height: out.height, seconds: filmLen, sound: d.sound, prefs: globalThis.__bsEncoderPrefs, audio: realtime, music: clip, maxBitrate: small ? (out.width * out.height > 1.3e6 ? 6e6 : 3.5e6) : (out.width * out.height > 1.3e6 ? 10e6 : 6e6), budget: small ? WHATSAPP_BYTES : BIG_BYTES }).catch(() => null);
    make().then((sv) => sv || (out.width = tall ? 720 : 1280, out.height = tall ? 1280 : plain ? 720 : 854, make())).then((sv) => {      // 1920 wide if this computer's encoder can, else 1280
      const me = R.saving;
      if (!me || me.rec !== pend) { sv && sv.cancel(); return; }
      if (me.cancel || pend.state === 'inactive') { sv && sv.cancel(); R.stamp = null; R.saving = null; syncUi(); return; }      // cancelled while the encoder was starting
      if (!sv) { R.stamp = null; R.saving = null; syncUi(); d.toast('This browser cannot make films: try a recent Chrome, Edge or Safari'); return; }
      saver = sv; R.saver = sv; R.nextT = null;
      me.rec = {
        state: 'recording',
        async stop() {
          if (this.state === 'inactive') return; this.state = 'inactive'; saver = null; R.saver = null;
          if (me.cancel) { sv.cancel(); R.saving = null; syncUi(); return; }
          let blob = null; try { blob = await sv.finish(); } catch { blob = null; }
          if (R.saving !== me) return;
          if (!blob) { R.saving = null; syncUi(); d.toast('Could not save the video'); return; }
          finishWith(blob);
        },
      };
      sv.start(); R.wallPrev = null; R.saveWall0 = performance.now(); holdAwake(true); R.playing = true; syncUi();
    });
  }
  // ---- a film that is being made: keep the screen awake, show how far on in the tab title, and a card when it is done (so you can walk away)
  function holdAwake(on) {
    try {
      if (on) { navigator.wakeLock && navigator.wakeLock.request('screen').then((w) => { if (R.saving) wake = w; else w.release(); }).catch(() => {}); }
      else if (wake) { wake.release().catch(() => {}); wake = null; }
    } catch { /* not supported */ }
  }
  function tabTitle(pct) {
    if (title0 == null) { if (pct == null) return; title0 = document.title; }
    document.title = pct == null ? title0 : (pct === 'ready' ? 'Film ready - ' : `Film ${pct}% - `) + title0.replace(/^Film[^-]*- /, '');
    if (pct == null) title0 = null;
  }
  function showReady(info) {
    if (el.ready) { el.readyInfo.textContent = info; el.ready.hidden = false; }
    tabTitle('ready'); d.toast('Your film is ready');
  }
  function stopSave(finished) {
    const s = R.saving; if (!s) return;
    R.stamp = null;
    s.cancel = !finished;
    if (s.rec.state !== 'inactive') s.rec.stop();
  }
  function cycleView() { R.view = (R.view + 1) % VIEWS.length; R.cams.reset(); d.chase.snap(); syncUi(); }
  function nextCar(ents, step = 1) {
    const list = (ents || R.player.sample(R.t)).map((e) => e.id);
    if (!list.length) return;
    R.focusId = list[(list.indexOf(R.focusId) + step + list.length) % list.length]; R.cams.reset(); R.lastFocus = null; d.chase.snap(); syncUi();
  }

  el.play.onclick = () => { if (!R.saving) togglePlay(); };
  // The soundtrack and effects chosen on the replay screen are what you hear in the replay and what goes into the movie.
  function applyReplaySound() { d.sound.filmTrack?.(el.track ? el.track.value : 'off', !el.fx || el.fx.checked); }
  if (el.track) {                                              // the film's soundtrack: one of the music tracks, or off (starts on the game's own choice)
    let saved = null; try { saved = localStorage.getItem('cr.filmtrack'); } catch { /* none */ }
    const currentFilmTrack = d.sound.track === 'custom' ? 'off' : d.sound.track;
    el.track.value = [...el.track.options].some((o) => o.value === saved) ? saved : (d.sound.musicOn ? currentFilmTrack : 'off');
    el.track.onchange = () => { applyReplaySound(); try { localStorage.setItem('cr.filmtrack', el.track.value); } catch { /* storage unavailable */ } el.track.blur(); };
    if (el.size) { try { el.size.value = localStorage.getItem('cr.filmsize') === 'small' ? 'small' : 'best'; } catch { /* none */ } }
    const syncShape = () => { if (el.tvset) { el.tvset.disabled = !!(el.shape && el.shape.value === 'tall'); } };
    if (el.shape) { try { el.shape.value = localStorage.getItem('cr.filmshape') === 'tall' ? 'tall' : 'wide'; } catch { /* none */ } el.shape.onchange = syncShape; syncShape(); }
    if (el.tvset) { try { el.tvset.checked = localStorage.getItem('cr.filmtvset') === '1'; } catch { /* none */ } }
    if (el.fx) { try { el.fx.checked = localStorage.getItem('cr.filmfx') !== '0'; } catch { /* none */ } el.fx.onchange = () => { applyReplaySound(); try { localStorage.setItem('cr.filmfx', el.fx.checked ? '1' : '0'); } catch { /* storage unavailable */ } el.fx.blur(); }; }
  }
  el.save.onclick = () => { if (R.saving) stopSave(false); else makeFilm(); };
  if (el.editCancel) el.editCancel.onclick = () => stopSave(false);
  if (!desktop) el.save.hidden = true;
  if (!desktop) for (const x of [el.shape, el.tvset]) { const l = x?.closest('label'); if (l) l.hidden = true; }      // (no film shape or TV-set choice on a phone: nothing to make a film with)
  el.speed.onclick = () => { if (R.saving) return; R.speed = (R.speed + 1) % SPEEDS.length; syncUi(); };
  el.view.onclick = () => cycleView();
  el.next.onclick = () => nextCar();
  if (el.prev) el.prev.onclick = () => nextCar(null, -1);
  el.exit.onclick = () => exit();
  const dock = $('rp-dock');                                          // a phone: the controls tuck down out of the way, a little tab brings them back (see index.html)
  const setDocked = (on) => { document.body.classList.toggle('rp-docked', on); dock?.setAttribute('aria-expanded', on ? 'false' : 'true'); };
  if (dock) dock.onclick = () => setDocked(!document.body.classList.contains('rp-docked'));
  const seekFromUi = () => { if (R.active) seek(R.player.t0 + (+el.seek.value / 1000) * Math.max(0.001, R.player.duration)); };
  el.seek.addEventListener('input', seekFromUi);
  el.seek.addEventListener('pointerdown', () => { R.dragging = true; });
  addEventListener('pointerup', () => { R.dragging = false; });
  for (const b of el.bar.querySelectorAll('button')) b.addEventListener('pointerdown', (e) => e.preventDefault());       // buttons never take focus: Space stays play/pause
  addEventListener('keydown', (e) => {
    if (!R.active || e.repeat || R.opening) return;          // (the very key press that opened the replay must not also close it)
    const k = e.code;
    if (k === 'Space' || k === 'KeyK') togglePlay();
    else if (k === 'ArrowRight') seek(R.t + 5);
    else if (k === 'ArrowLeft') seek(R.t - 5);
    else if (k === 'Escape' || k === 'KeyT') exit();
    else if (k === 'KeyV' || k === 'KeyC') cycleView();
    else if (k === 'KeyN') nextCar();
    else if (k === 'Digit1') { R.speed = 0; syncUi(); } else if (k === 'Digit2') { R.speed = 1; syncUi(); } else if (k === 'Digit3') { R.speed = 2; syncUi(); } else if (k === 'Digit4') { R.speed = 3; syncUi(); }
    else return;
    e.preventDefault();
  });

  function enter() {
    if (R.active || d.rec.empty) return false;
    R.player = new ReplayPlayer(d.rec);
    R.policeView = R.player.cars.some((c) => c.isPlayer && c.cop); if (R.policeView) d.sound.preloadRadio?.();
    const tr = d.getTrack();
    R.cams = new ReplayCams(tr, d.derby.lastStanding ? d.arenaInfo(tr) : null);
    R.savedMode = d.chase.mode; R.savedFov = d.camera.fov;
    R.t = R.player.t0; R.evT = R.t; R.playing = true; R.speed = 2; R.view = VIEWS.indexOf('Mix'); R.focusId = 'p'; R.lastFocus = null; R.seen.clear();
    d.setMode('replay'); applyReplaySound();
    { const v = $('re-vid'); if (v && !v.getAttribute('src') && v.dataset.src) { v.preload = 'auto'; v.src = v.dataset.src; } new Image().src = 'tv/tv-frame.webp'; }      // (warm the editing room up while the replay plays, so it is ready the moment a movie is made)
    R.active = true; R.opening = true; setTimeout(() => { R.opening = false; }, 0);          // (the key press that opened the replay is still being handled: it must not also close it)
    d.visual._rpReady = false; for (const v of d.views.values()) v._rpReady = false;
    rebuildTo(R.t);
    d.chase.mode = 0; d.chase.snap();
    el.bar.hidden = false; syncUi();
    setDocked(!desktop);                                              // on touch devices the replay starts with controls tucked away
    return true;
  }

  // The little full-screen box: hides every control (and takes the browser full screen where it can); the same box brings them back. Esc leaves full screen and shows them again.
  function cleanView(on) {
    document.body.classList.toggle('rp-clean', on);
    const b = $('rp-full'); if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    try {
      if (on && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      else if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } catch { /* full screen is optional: the controls are hidden either way */ }
  }
  { const b = $('rp-full'); if (b) { b.addEventListener('pointerdown', (e) => e.preventDefault()); b.onclick = () => cleanView(!document.body.classList.contains('rp-clean')); } }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('rp-clean')) cleanView(false); });
  function exit() {
    if (!R.active) return;
    if (R.saving) stopSave(false);
    if (el.ready) el.ready.hidden = true; R.ready = null; tabTitle(null);
    cleanView(false); d.showAllBuildings?.();
    d.sound.filmTrack?.(null); d.sound.sirenLoop?.(null); d.sound.radioLoop?.(false); replayAlarmFlash(false); R.active = false; el.bar.hidden = true; document.body.classList.remove('rp-docked'); d.sound.update(hear, 0, false);
    // cars that were only in the replay go back; the others get their true dents and wheels back
    for (const id of R.seen) if (id !== 'p' && !d.derby.fighters.some((f) => f.id === id && !f.gone)) { d.dropTow(id); d.releaseView(id); }
    rebuildTo(Infinity);
    d.chase.mode = R.savedMode; d.chase.snap();
    d.camera.fov = R.savedFov; d.camera.near = 0.3; d.camera.updateProjectionMatrix();
    d.setMode('drive');
    d.resyncLive();
    if (!d.derby.over && !d.inNet()) d.setPaused(true);               // back in the game, held still until you are ready
  }

  /** Called every frame while the replay is on. Returns the position the sun and shadows should follow. */
  function frame(dt) {
    const p = R.player;
    R.held = !!(R.saving && R.saver && (R.realtime ? R.saver.queue() > 80 : R.saver.busy()));        // (a film with sound runs at real speed and drops pictures rather than holding, so its sound is never chopped)        // saving a video and the encoder is behind: hold the replay still until it catches up
    R.skip = false;
    if (R.saving && R.saver) {
      // Saving a video: the replay moves on in exact 1/30 s steps, one step per video frame, paced to real time. Every frame of the video is then
      // evenly spaced however uneven the screen's own frame rate is (that unevenness is what made saved videos look jolty).
      const now = performance.now();
      if (R.nextT == null || R.nextT < now - 150) R.nextT = now;           // (fell behind: carry on from now)
      if (R.realtime && !R.held && now < R.nextT - 4) { R.skip = true; return R.lastF || null; }      // the whole-race film runs at real speed so the game sound lines up
      if (R.held) { R.skip = true; R.saver.setClock(R.t - R.saveStart + 0.1, R.held); return R.lastF || null; }      // not this frame's turn: the picture just stays as it was
      R.nextT += 1000 / 30; dt = 1 / 30;
      if (R.realtime) {                                                    // a film with sound follows the clock on the wall, so a slow computer repeats pictures but never lets the sound drift away from them (a long slow frame is still caught up in one step: if the replay clock lagged, the recorder threw away the sound it was ahead of, which cut the effects short)
        dt = Math.max(1 / 60, Math.min(1.5, (now - (R.wallPrev == null ? now - 1000 / 30 : R.wallPrev)) / 1000)); R.wallPrev = now;
      }
      R.saver.setClock(R.t - R.saveStart + (R.playing ? dt : 0) + 0.1, false);
    }
    if (R.playing && !R.held) {
      R.t += dt * SPEEDS[R.speed];
      const endT = R.saving ? R.saveEnd : p.t1;
      if (R.t >= endT) { R.t = endT; R.playing = false; if (R.saving) setTimeout(() => stopSave(true), 400); syncUi(); }
    }
    if (R.saving && R.cuts) {                                    // the film's camera cuts
      let v = -1; for (const c of R.cuts) if (c.t <= R.t) v = c.view;
      if (v >= 0 && v !== R.view) { R.view = v; R.cams.reset(); d.chase.snap(); syncUi(); }
    }
    const ents = p.sample(R.t);
    for (const e of ents) R.seen.add(e.id);
    const f = aim(ents, dt);
    if (f) listen(f, R.lastV.x, R.lastV.z, dt); else d.sound.update(hear, 0, false);
    {                                                            // The Getaway: while the alarm was on there are sirens and flashing lights, as in the game (louder the nearer a police car is to the camera)
      const alarm = !!(R.player && R.playing && p.alarmAt(R.t));
      let sd = null;
      if (alarm) { sd = 120; const cam = d.camera.position; for (const e of ents) if (e.cop && !e.wrecked) sd = Math.min(sd, Math.hypot(e.x - cam.x, e.y - cam.y, e.z - cam.z)); }
      d.sound.sirenLoop?.(sd); replayAlarmFlash(!!(p.alarmAt(R.t)));
      d.sound.radioLoop?.(alarm && R.policeView);                // (the police radio too, when the person was playing the police)
    }
    R.fresh = false;
    for (const e of ents) place(e);
    if (R.fresh) rebuildTo(R.t);
    else { for (const e of p.between(R.evT, R.t)) applyEvent(e, R.playing); if (R.t > R.evT) R.evT = R.t; }
    // cars that are not in this moment (not yet arrived, or gone) are hidden
    for (const [id, v] of d.views) if (!ents.some((e) => e.id === id)) v.root.visible = false;
    if (R.playing && !R.held) d.fx.cars?.(ents, R, dt * SPEEDS[R.speed]);                      // (the fire, smoke, flames and sparks the cars gave off)
    d.particles.update(dt * SPEEDS[R.speed]); d.debris.update(dt * SPEEDS[R.speed], d.debrisGround); d.wheelFlyers.update(dt * SPEEDS[R.speed], d.debrisGround);
    if (!R.dragging) el.seek.value = String(Math.round((R.t - p.t0) / Math.max(0.001, p.duration) * 1000));
    el.time.textContent = `${fmt(R.t - p.t0)} / ${fmt(p.duration)}`;
    if (el.lap) el.lap.textContent = R.focusId === 'p' ? lapText(R.t) : '';
    R.lastF = f;
    if (R.saving && R.saveWall0) {
      const pc = Math.max(0, Math.min(100, Math.round((R.t - R.saveStart) / Math.max(0.001, R.saveEnd - R.saveStart) * 100)));
      if (pc !== R.lastPc) { R.lastPc = pc; tabTitle(pc); }
    }
    if (R.saving && el.editFill) { const pc = Math.max(0, Math.min(100, Math.round((R.t - R.saveStart) / Math.max(0.001, R.saveEnd - R.saveStart) * 100))); el.editFill.style.width = pc + '%'; el.editPct.textContent = pc + '%'; }
    return f;
  }

  // Browsers stop drawing a tab you cannot see, so a film being made pauses when you look at another tab. Say so in the tab title (visible from the tab strip), and on coming back
  // carry on exactly where it stopped (no jump forward, no lost frames) with a note saying so.
  let hiddenWhileSaving = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (R.saving && R.saver) { hiddenWhileSaving = true; if (title0 == null) title0 = document.title; document.title = 'Film PAUSED, come back to this tab - ' + title0.replace(/^Film[^-]*- /, ''); }
    } else if (hiddenWhileSaving) {
      hiddenWhileSaving = false; R.wallPrev = null; R.nextT = null; R.lastPc = -1;
      if (R.saving) d.toast('Welcome back: your film carries on from where it paused');
      else tabTitle(null);
    }
  });
  /** Called by main.js right after the picture is drawn, while a video is being saved. */
  function afterRender() { if (R.saving && R.stamp) R.stamp(); }
  const turbo = () => !!(R.saving && R.saver && !R.realtime);
  return { enter, exit, frame, afterRender, turbo, togglePlay, get active() { return R.active; }, state: R };
}
