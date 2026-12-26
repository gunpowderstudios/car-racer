// Car Racer - main entry. Wires physics, rendering, HUD, audio, menu and editor together.
import { assetUrl } from './assetVersion.js';
import { GAME_SPEED } from './gameSpeed.js';
import * as THREE from 'three';
import { Track, SURF, normalizeTrack, analyzeTrack, PARKED_ONLY } from './track.js';
import { Vehicle } from './vehicle.js';
import { Derby, DERBY, collideVanCar } from './derby.js';
import { IDLE } from './ai.js';
import { ZONE_LABEL, DAMAGE, TOUGHNESS, PLAYER_TOUGHNESS, blastFraction, crashDamage, zoneAt, wallDamage, roofDentHp } from './damage.js';
import { DENT } from './dentMath.js';
import { arenaInfo, arenaPlayerStart, arenaClearSpot } from './arena.js';
import { ReplayRecorder } from './replay.js';
import { createReplayMode } from './replayMode.js';
import { ReplayDof } from './replayDof.js';
import { Life, LIFE } from './mplife.js';
import { V3, lerp } from './math.js';
import { Missiles } from './missile.js';
import { makeTemplate, makeRandomTrack, quickRaceName, MENU_TRACKS, TEMPLATE_KEYS, TEMPLATE_INFO } from './templates.js';
import { Stage } from './stage.js';
import { WheelFlyers } from './wheelDebris.js';
import { setHoles } from './dents.js';
import { CarVisual, ChaseCamera, RIVAL_LOOKS, warmRivalLooks } from './carVisual.js';
import { SkidMarks, Particles, Scorch, Debris } from './effects.js';
import { Props } from './props.js';
import { Assault, COURSE } from './assault.js';
import { GetawayGame, townLayout, rescuePose, route, safehouseRoute, roundRoute } from './getaway.js';
import './getawayOnline.js';
import { pickRoles, snapshotGame, applySnapshot, cleanSnapshot } from './getawayNet.js';
import { GetawayDriver, TrafficDriver } from './getawayAI.js';
import { getawayHudShow, getawayHudUpdate, getawayPop, showGetawayResult, hideGetawayResult, drawGetawayMap, getawayCompass } from './getawayHud.js';
import { assaultHudShow, assaultHudUpdate, assaultPop, showResult, hideResult } from './assaultHud.js';
import { startRaceLights, cancelRaceLights } from './raceLights.js';
import { Weeval, WEEVAL, weevalDef, newRun } from './weeval.js';
import { TargetScore } from './targetScore.js';
import { weevalHudShow, weevalHudUpdate, weevalPop, showWeevalCard, hideWeevalCard } from './weevalHud.js';
import { PropsView } from './propsView.js';
import { FirePits } from './firePits.js';
import { FirePitView } from './firePitsView.js';
import { Input, PAD_ACTIONS, describeBinding } from './input.js';
import { KEY_ACTIONS, keyLabel } from './keymap.js';
import { Sound, musicGain } from './audio.js';
import { reshowPodium } from './podium.js';
import { saveCustomMusic, getCustomMusic, clearCustomMusic } from './customMusic.js';
import { Hud, fmtTime } from './hud.js';
import { Editor } from './editor.js';
import { EditorPreview } from './editorPreview.js';
import { packedFromHash, unpackTrack } from './trackLink.js';
import { Multiplayer } from './multiplayer.js';
import { openHardwareTest } from './hardwareTest.js';
import { TIERS, TIER_NAMES, detectTier, probeDevice, AdaptiveRes, PowerSaveHint } from './quality.js';
import { createChatUI } from './mpChat.js';
import { VERSION } from './version.js';
import { selectedVehicle, multiplayerVehicleSpec, vehicleById, VEHICLES, specForVehicle, jamboreePool, applySelectedProfile, onVehicleSwap, forceVehicle, forcedVehicle, pickVehicle } from './vehicleChoice.js';
import { obbOverlap } from './obbOverlap.js';
import { Caravan, HITCH, TOW_CARS, CARAVAN_INFO } from './caravan.js';
import { remoteCarHitsVan, carHitsRemoteVan } from './mpVanContacts.js';
import { CaravanView } from './caravanView.js';
import { caravanBlocked, CARAVAN_DESKTOP_ONLY } from './caravanPhone.js';

const $ = (id) => document.getElementById(id);
let DT = 1 / 120;   // physics step; set from the quality tier below (60 Hz on low-end phones)
const PAINTS = [['Tail-light red', 0xd9482b], ['Sodium yellow', 0xe8b02a], ['Racing green', 0x2f6b4a], ['Police white', 0xe4e1d8], ['Midnight', 0x2a2f5c]];

// ------------------------------------------------------------------ storage
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked */ } },
};
const savedOpts = store.get('cr.opts', {});
const qParam = new URLSearchParams(location.search).get('q');
const forcedQuality = TIER_NAMES.includes(qParam) ? qParam : TIER_NAMES.includes(savedOpts.quality) ? savedOpts.quality : null;   // ?q=low|medium|high beats the saved choice
const device = probeDevice();
{ // the replay's TV logo again, on the menu (its own copy, with its own gradient ids: the original sits in a hidden bar)
  const src = document.getElementById('rp-logo'), slot = document.getElementById('menu-tv-logo');
  if (src && slot) slot.innerHTML = src.outerHTML.replace('id="rp-logo"', 'id="menu-tv-svg"').replace(/rpl-(amber|red)/g, 'rplm-$1');
  const hudSlot = document.getElementById('hud-logo');            // and above the speedometer while you race (a computer only: a phone keeps its screen clear)
  const reSlot = document.getElementById('re-logo-slot');
  if (src && reSlot) reSlot.innerHTML = src.outerHTML.replace('id="rp-logo"', 'id="re-tv-svg"').replace(/rpl-(amber|red)/g, 'rple-$1');
  if (src && hudSlot) hudSlot.innerHTML = src.outerHTML.replace('id="rp-logo"', 'id="hud-tv-svg"').replace(/rpl-(amber|red)/g, 'rplh-$1');
}
const tierName = detectTier({ forced: forcedQuality, ...device });
const tier = TIERS[tierName];
// Shadows and rival count default from the tier until the player picks their own.
const opts = Object.assign({ assist: true, kmh: false, shadow: tier.shadow, paint: 0, derby: true, holes: true, mode: 'jamboree', skill: 'hard', caravan: false, repairs: 3, horn: true, rivals: tier.rivals, quality: 'auto', chat: 'all' }, savedOpts);
if (!savedOpts.holesOnByDefault) { opts.holes = true; opts.holesOnByDefault = true; }     // Holy Moley became the default: everyone gets it on once (a saved "off" from before then was just the old default); switching it off afterwards sticks
opts.handling = 'arcade';    // one handling model throughout: old saved Standard settings are intentionally ignored
if (opts.mode !== 'race' && opts.mode !== 'jamboree') opts.mode = 'jamboree';   // migrate old saved Demolition mode out of the simplified Options
if (!opts.repairs5) { opts.repairs5 = true; if (opts.repairs === 10) opts.repairs = 5; }      // (5 repairs was the default for a while)
if (!opts.repairs3) { opts.repairs3 = true; if (opts.repairs === 5) opts.repairs = 3; }      // 3 repairs per race is the new default (a choice of 10 or Unlimited stays)
if (!opts.jamDefault) { opts.jamDefault = true; if (opts.mode === 'race') opts.mode = 'jamboree'; }      // Jamboree became the default race: people who had never picked another mode move across once
const physicsHz = device.touch && tierName === 'medium' ? 60 : tier.physicsHz;   // Medium touch: same tested handling at half the CPU step rate
DT = 1 / physicsHz;
CarVisual.aniso = tier.aniso;
CarVisual.dentMax = tier.dentMax;
setHoles(!!opts.holes);                                  // Holy Moley (real damage): deep dents tear holes in the body, and pieces fly off
CarVisual.onHole = (v, b) => {
  const w = new THREE.Vector3(b.x, b.y, b.z); v.root.localToWorld(w);
  const paint = v === visual ? PAINTS[opts.paint][1] : rivalPaint();
  debris.burst(w.x, w.y, w.z, 0, 0, 0.9, paint, 7 + Math.round(b.size * 6));             // panel pieces thrown off
  for (let i = 0; i < 8; i++) particles.spark(w.x, w.y, w.z, (Math.random() - 0.5) * 9, 2 + Math.random() * 5, (Math.random() - 0.5) * 9);
};
CarVisual.texMax = tierName === 'high' ? 0 : 1024;          // phones: car textures at 1024px instead of 2048
const userTracks = () => store.get('cr.tracks', {});
const bestKey = (t) => `${t.def.name}|${Math.round(t.length)}`;

// ------------------------------------------------------------------- set-up
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier.aa, powerPreference: 'high-performance' });
// A big tablet screen (a 12.9" iPad Pro is 5.6 million pixels at 2x) is held to about 4.2 million: 25% fewer pixels there, no change on any phone,
// any smaller tablet or any desktop (the adaptive resolution still steps down from this on a slow one).
const TOUCH_PIXEL_BUDGET = 4.2e6;
const baseRatio = Math.min(devicePixelRatio || 1, tier.pixelRatio, device.touch ? Math.sqrt(TOUCH_PIXEL_BUDGET / Math.max(1, innerWidth * innerHeight)) : Infinity);
renderer.setPixelRatio(baseRatio);
renderer.shadowMap.enabled = opts.shadow; renderer.shadowMap.type = tier.shadowType === 'pcfsoft' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 7000);
const stage = new Stage(renderer, tier);
stage.setShadows(opts.shadow);
// Coming back to the game (from another app, or after the phone dropped the graphics context) rebuilds the shadow map, so the scene can not stay black
document.addEventListener('visibilitychange', () => { if (!document.hidden) stage.resetShadowMap(); });
renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault(), false);
renderer.domElement.addEventListener('webglcontextrestored', () => { stage.resetShadowMap(); }, false);
const car = new Vehicle(); car.lockMul = 1.15;      // your wheels turn 15% further at low speed (tighter turns); the rivals keep the old lock, which is what their driving is tuned to
car.mpEqual = true;                          // every vehicle pulls and tops out the same (MP_EQUAL)
car.gripMul = 1.25;                           // 25% more tyre grip on every tyre: the player's car slides less (rivals keep 1)
car.turnMul = 1;                           // (steering angle multiplier: 1 = the normal lock; raise it for tighter turns)
car.donutOk = true;                          // Boost at walking pace swings the back end round (the player only)
let visual = new CarVisual(stage.scene, car.restHeight);       // (let: picking another vehicle on the menu swaps it, see swapVehicle)
const caravan = new Caravan(HITCH[selectedVehicle().id] || HITCH.escort), caravanView = new CaravanView(stage.scene);   // The Furry Dice Special (the 70s saloon) can tow a caravan (see caravan.js)
/** Should there be a caravan on the car right now? Only if asked for and on a car that can tow it (in multiplayer too: the others see it through the state reports). */
let vanHudShown = -1;
/** The caravan's health, under the car's damage card (0 = wrecked). */
function vanHud(van) {
  const box = document.getElementById('van-dmg'); if (!box) return;
  const pct = van ? Math.max(0, Math.round(100 * van.health / van.spec.hp)) : -1;
  if (pct === vanHudShown) return; vanHudShown = pct;
  box.hidden = pct < 0; if (pct < 0) return;
  const f = document.getElementById('van-dmg-fill'); f.style.width = pct + '%'; f.style.background = pct > 60 ? '#6fd36f' : pct > 25 ? '#ffb31f' : '#e8392c';
  document.getElementById('van-dmg-n').textContent = pct;
}
if (caravanBlocked() && opts.caravan) { opts.caravan = false; store.set('cr.opts', opts); }       // a phone cannot tow (see caravanPhone.js): a saved 'on' from before is switched off
window.addEventListener('caravan-desktop-only', () => toast(CARAVAN_DESKTOP_ONLY));
let getaway = null;     // The Getaway: cops and robbers in the town (getaway.js) - null on every other track
const caravanWanted = () => !caravanBlocked() && !!opts.caravan && TOW_CARS.includes(selectedVehicle().id) && !caravanView.failed;
function syncCaravan() {
  if (getaway || !caravanWanted()) { car.tow = null; caravanView.visible = false; caravanView.capture(null); return; }
  caravan.track = track; car.tow = caravan; caravan.reset(car);
  caravanView.visible = true;
  const ready = () => { Object.assign(caravan.spec, { dAxle: caravanView.dims.dAxle, wheelR: caravanView.dims.wheelR, length: caravanView.dims.length, width: caravanView.dims.width, rear: caravanView.dims.rear, front: caravanView.dims.front }); if (car.tow) { caravan.reset(car); caravanView.snap(caravan); } };
  if (caravanView.loaded) { ready(); return; }
  caravanView.snap(caravan);
  caravanView.load().then((d) => { if (d) ready(); else { opts.caravan = false; store.set('cr.opts', opts); const cb = $('opt-caravan'); if (cb) cb.checked = false; car.tow = null; toast('The caravan model could not be loaded.'); } });
}
// A slim "Loading car" bar while the model downloads. It only appears if the download takes a moment (a cached car never shows it).
let loadBarT = 0;
function loadBar(frac) {
  const el = $('car-load'); if (!el) return;
  if (frac >= 1 || frac < 0) { clearTimeout(loadBarT); loadBarT = 0; el.hidden = true; return; }
  $('car-load-fill').style.width = Math.round(frac * 100) + '%';
  if (!loadBarT) loadBarT = setTimeout(() => { el.hidden = false; }, 350);
}
function wireVisual(visual) {
visual.setPaint(PAINTS[opts.paint][1]);
visual.onLoad = (v) => {
  $('swatches').hidden = v.textured;            // a textured car brings its own paint
  loadBar(1);
  warmRivalLooks(v, tier.arenaField, (t) => renderer.initTexture(t));       // paint the rivals' colours now, in idle time, not mid-race
};
visual.onProgress = (done, total) => { if (done < 0) loadBar(-1); else loadBar(total > 0 ? Math.min(0.98, done / total) : 0.5); };
visual.load();
}
wireVisual(visual);
const chase = new ChaseCamera(camera);
const skid = new SkidMarks(stage.scene);
const particles = new Particles(stage.scene);
particles.setQuality(tier.fx, tier.smokeCap);
const debris = new Debris(stage.scene, tier.debris);
const debrisQ = Track.newQuery();
const wheelFlyers = new WheelFlyers();
const debrisGround = (x, z, y) => (track ? track.groundAt(x, z, y + 1, debrisQ).y : 0);
/** Spray crash debris. `speed` is the impact speed; small bumps throw nothing. */
function crashDebris(x, y, z, speed, paint, bx = 0, bz = 0, scale = 1) {
  if (scale === 1 && speed < 5) return;           // small bumps throw nothing (a wreck, scale > 1, always does)
  const power = Math.min(1, (speed - 4) / 16);
  debris.burst(x, y, z, bx, bz, power, paint, Math.round((2 + power * 9) * scale));
}
const rivalPaint = () => RIVAL_LOOKS[(Math.random() * RIVAL_LOOKS.length) | 0].tint;
const scorch = new Scorch(stage.scene);
skid.clock = scorch.clock = () => simTime;          // (each mark notes when it was laid, for the replay)
const props = new Props();
const propsView = new PropsView(stage.scene);
const firePits = new FirePits(), firePitView = new FirePitView(stage.scene);
const hud = new Hud(); hud.setUnits(opts.kmh);
const sound = new Sound();
let lounge = null, loungeWait = false;                  // the menu music (see loungeOn below): a plain audio element, because a browser will not start the game's own sound system before a click
const derby = new Derby();
const views = new Map();            // rival id -> CarVisual
const towHit = { closing: 0, mu: 0, x: 0, y: 0, z: 0 };
const towViews = new Map();         // rivals' caravan pictures, by rival id
const rivalKind = new Map();     // rival id -> vehicle id (kept after it is gone, so the replay can still show it)
window.__rivalName = (id) => { const k = rivalKind.get(id); return k ? vehicleById(k)?.name || null : null; };      // (the replay and podium call a rival by its vehicle's name)
const kindSrc = new Map();       // vehicle id -> hidden CarVisual
const jamLooks = new Map();
const viewPool = [];                // visuals of rivals that have gone, ready to be reused
const derbyBest = () => store.get('cr.derby', {});
let overAt = 0, overInfo = null;    // when to pop up the game-over card, and what it says

let mode = 'menu', track = null, def = null, hasPlayed = false;

// ------------------------------------------------------------------ multiplayer (see src/multiplayer.js)
let net = null;                     // active Multiplayer session, or null in single-player
const life = new Life();            // this player's health, being wrecked and respawning in multiplayer (see mplife.js)
const mpBoomSeen = new Set();       // barrels (by prop index) already announced or heard about, so nothing echoes
let mpFinished = false;             // multiplayer only: has this player completed the selected race distance
let mpRaceStart = null;             // sim time the current multiplayer race began (lap 1 crossing)
const remotePlayers = new Map();    // peer id -> {name, hue, view, prev, cur, recvAt, label}
const mpViewPool = [];              // spare CarVisuals for remote players, kept apart from the AI-rival pool
let paused = false;
const prevPos = new THREE.Vector3(), curPos = new THREE.Vector3(), prevQ = new THREE.Quaternion(), curQ = new THREE.Quaternion();
const drawPos = new THREE.Vector3(), drawQ = new THREE.Quaternion(), velV = new THREE.Vector3();
let acc = 0, last = performance.now(), simTime = 0, fps = 60, orbit = 0, frameNo = 0;
let hornVoice = null, frozen = false;
const hornOn = () => opts.horn !== false;      // the cog's Horn option
let throttleNow = 0, wallSpot = null;
const race = { unwrapped: 0, max: 0, lastS: null, index: -1, lapStart: null, laps: 0, best: null, reverseT: 0, lastTime: null };
const safe = { s: 0, off: 0, t: 0 };
const mapDots = [];
const trouble = { flipped: 0, lost: 0 };

// ------------------------------------------------------------------ adaptive resolution and the ?perf overlay
// While driving, a second of slow frames (twice running) lowers the render resolution a step; a long smooth
// run raises it again. At the floor it turns off shadows, then the mirror, rather than stay choppy.
const adapt = new AdaptiveRes({ min: tier.minScale });
function applyResolution() { renderer.setPixelRatio(baseRatio * adapt.scale); }
const isPhone = matchMedia('(pointer: coarse)').matches;
const GETAWAY_MP_OFF = isPhone;   // The Getaway is not offered in multiplayer on phones and tablets for now (the game play still needs tweaking)
function adaptFeed(rawDt) {
  const r = adapt.feed(rawDt);
  if (!r) return;
  if (r === 'floor') {
    if (particles.density > 0.35) { particles.density = Math.max(0.3, particles.density * 0.6); return; }          // thin out the smoke first: it costs a draw call per puff and is the least missed
    if (opts.shadow) { opts.shadow = false; stage.setShadows(false); $('opt-shadow').checked = false; }
    else if (mirror.on) { toggleMirror(); toast('Mirror turned off to keep the game smooth.'); }
    return;
  }
  applyResolution();
}
const perf = new URLSearchParams(location.search).has('perf') ? { el: null, nextAt: 0 } : null;
if (perf) renderer.info.autoReset = false;   // several render() calls per frame (main view + mirror): count them all
function perfUpdate(now) {
  if (!perf || now < perf.nextAt) return;
  perf.nextAt = now + 500;
  if (!perf.el) {
    perf.el = document.createElement('pre');
    perf.el.style.cssText = 'position:fixed;left:6px;bottom:6px;margin:0;padding:4px 6px;z-index:9999;pointer-events:none;font:11px/1.35 monospace;color:#9f9;background:rgba(0,0,0,.6);border-radius:4px;white-space:pre';
    document.body.appendChild(perf.el);
  }
  const i = renderer.info;
  perf.el.textContent = `${tierName}  ${fps.toFixed(0)} fps  res ${(baseRatio * adapt.scale).toFixed(2)}x  ${physicsLabel}\n` +
    `car load ${visual.loadMs ?? '-'} ms  ` + `calls ${i.render.calls}  tris ${(i.render.triangles / 1000).toFixed(0)}k  geo ${i.memory.geometries}  tex ${i.memory.textures}`;
}
const physicsLabel = `${physicsHz}Hz`;

const input = new Input({
  onReset: () => mode === 'drive' && backOnRoad(),
  onRestart: () => mode === 'drive' && restartRace(),
  onPadConnect: () => mode === 'drive' && hud.banner('Controller connected', 1600),
  onCamera: () => mode === 'drive' && cameraKey(),
  onPause: () => togglePause(),
  onBoom: () => selfDestruct(),
  onRocket: () => fireRocket(),
  onReplay: () => startReplay(),
  onMenu: () => (mode === 'drive' ? (testDrive && editor.def ? openEditor(editor.def, true) : showMenu()) : null),      // (a Test Drive from the editor: Esc goes back to the editor, not the home screen)
  onEditor: () => mode === 'drive' && (testDrive && editor.def ? openEditor(editor.def, true) : openEditor(def)),
  onDebug: () => { const d = $('debug'); d.hidden = !d.hidden; },
  onMusic: () => { sound.setEnabled('music', !sound.musicOn); syncSoundUI(); },
  onMirror: () => mode === 'drive' && toggleMirror(),
});

// M on the home screen turns the menu music on or off too (the driving keys only listen during a race)
addEventListener('keydown', (e) => {
  if (mode !== 'menu' || e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable) return;
  sound.setEnabled('music', !sound.musicOn); syncSoundUI(); menuMusic();
});

// ------------------------------------------------------------ rear-view mirror
// A second camera looking back from just behind the car renders into a texture, which is drawn
// left-right flipped (like a real mirror) into the #mirror frame at the top of the screen.
const mirror = {
  on: false, el: $('mirror'),
  cam: new THREE.PerspectiveCamera(48, 4, 0.3, 1800),
  rt: new THREE.WebGLRenderTarget(1, 1, { samples: tier.aa ? 4 : 0 }),
  scene: new THREE.Scene(), ortho: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2),
  off: new THREE.Vector3(), tilt: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.05, 0, 0)),
};
{
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: mirror.rt.texture, depthTest: false, depthWrite: false }));
  quad.scale.x = -1;   // the mirror flip
  mirror.scene.add(quad); mirror.ortho.position.z = 1;
}
function toggleMirror() { mirror.on = !mirror.on; mirror.drawn = false; mirror.el.hidden = !mirror.on; hud.banner('Mirror ' + (mirror.on ? 'on' : 'off'), 900); }
function renderMirror() {
  const r = mirror.el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  // in the derby the mirror sits under the score card, and the kill feed under the mirror
  const score = $('derby-score'), feed = $('feed');
  if (!score.hidden) { mirror.el.style.top = score.getBoundingClientRect().bottom + 6 + 'px'; feed.style.top = r.bottom + 6 + 'px'; }
  else if (mirror.el.style.top) { mirror.el.style.top = ''; feed.style.top = ''; }
  const pr = renderer.getPixelRatio(), bw = 3, w = r.width - bw * 2, h = r.height - bw * 2;
  const tw = Math.round(w * pr * tier.mirrorScale), th = Math.round(h * pr * tier.mirrorScale);
  if (mirror.rt.width !== tw || mirror.rt.height !== th) { mirror.rt.setSize(tw, th); mirror.drawn = false; }
  mirror.cam.aspect = w / h; mirror.cam.updateProjectionMatrix();
  mirror.cam.position.copy(drawPos).add(mirror.off.set(0, 1.35, -2.7).applyQuaternion(drawQ));
  mirror.cam.quaternion.copy(drawQ).multiply(mirror.tilt);   // camera looks down -Z, which is the car's rear
  if (!mirror.drawn || frameNo % tier.mirrorEvery === 0) {   // lower tiers redraw the mirror every 2nd/3rd frame and show the last picture in between
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;                   // reuse the shadow map from the main view
    renderer.setRenderTarget(mirror.rt); renderer.render(stage.scene, mirror.cam); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = shadows;
    mirror.drawn = true;
  }
  const x = r.left + bw, y = innerHeight - r.bottom + bw;
  renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h);
  renderer.autoClear = false; renderer.render(mirror.scene, mirror.ortho); renderer.autoClear = true;
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}

// ------------------------------------------------------------ in-game sound cog
function syncSoundUI() {
  $('opt-sfx').checked = $('hud-sfx').checked = sound.sfxOn;
  $('opt-music').checked = $('hud-music').checked = sound.musicOn;
  $('eq-fx').value = sound.sfxVol; $('eq-bts').value = sound.musicVol; $('eq-music').setAttribute('aria-pressed', String(sound.musicOn));
  $('hud-sfxvol').value = sound.sfxVol; $('hud-musicvol').value = sound.musicVol;
  $('cog').classList.toggle('off', !sound.sfxOn && !sound.musicOn);
  $('mq-music').classList.toggle('off', !sound.musicOn); $('mq-music').setAttribute('aria-pressed', String(sound.musicOn));
  menuMusic();
}
// On touch screens the action buttons (restart, camera...) move under the cog and open with it; desktop keeps its bar.
const cogMenuOnly = matchMedia('(pointer: coarse)').matches;
if (cogMenuOnly) { $('sound-ctl').appendChild($('controls')); $('controls').hidden = true; $('cog').title = $('cog').ariaLabel = 'Menu and sound'; }
function setSoundPop(open) { $('sound-pop').hidden = !open; if (cogMenuOnly) $('controls').hidden = !open; $('cog').setAttribute('aria-expanded', String(open)); }
$('cog').addEventListener('click', (e) => { e.stopPropagation(); setSoundPop($('sound-pop').hidden); e.currentTarget.blur(); });
for (const [id, kind] of [['hud-sfx', 'sfx'], ['hud-music', 'music']]) {
  $(id).addEventListener('change', (e) => { sound.setEnabled(kind, e.target.checked); syncSoundUI(); e.target.blur(); });   // blur so Space stays the handbrake
}
$('mq-music').addEventListener('pointerdown', (e) => e.preventDefault());       // (never take focus, so Space stays the boost)
$('mq-music').addEventListener('click', (e) => { const on = !sound.musicOn; if (on && sound.musicVol === 0) sound.setVolume('music', 0.5); sound.setEnabled('music', on); syncSoundUI(); e.currentTarget.blur(); });
{ // the little 80s equaliser (desktop): bars follow the master output
  const bars = []; for (let i = 0; i < 14; i++) { const b = document.createElement('i'); $('eq-bars').appendChild(b); bars.push(b); }
  const data = new Uint8Array(32);
  setInterval(() => { if (!$('eq').offsetParent) return; const an = sound.ready && sound.analyser; if (an) an.getByteFrequencyData(data);
    bars.forEach((b, i) => b.style.setProperty('--h', an ? Math.min(1, data[i + 1] / 230).toFixed(2) : '0')); }, 66);
  $('eq-music').addEventListener('click', (e) => { const on = !sound.musicOn; if (on && sound.musicVol === 0) sound.setVolume('music', 0.5); sound.setEnabled('music', on); syncSoundUI(); e.currentTarget.blur(); });
  for (const [id, kind] of [['eq-fx', 'sfx'], ['eq-bts', 'music']]) $(id).addEventListener('input', (e) => { sound.setVolume(kind, e.target.value); if (kind === 'music' && +e.target.value > 0 && !sound.musicOn) { sound.setEnabled('music', true); } syncSoundUI(); });
  for (const id of ['eq-fx', 'eq-bts']) $(id).addEventListener('change', (e) => e.target.blur());
}
for (const [id, kind] of [['hud-sfxvol', 'sfx'], ['hud-musicvol', 'music']]) $(id).addEventListener('input', (e) => sound.setVolume(kind, e.target.value));
addEventListener('pointerdown', (e) => { if (!$('sound-ctl').contains(e.target)) setSoundPop(false); });
syncSoundUI();

// ------------------------------------------------------- on-screen controls bar
const controlActions = {
  restart: () => restartRace(), reset: () => backOnRoad(),
  camera: () => cameraKey(),
  mirror: () => toggleMirror(),
  edit: () => openEditor(def), menu: () => showMenu(),
  share: () => shareRace(), pause: () => togglePause(), boom: () => selfDestruct(), replay: () => startReplay(),
};
for (const b of document.querySelectorAll('#controls button[data-act]')) {
  b.addEventListener('pointerdown', (e) => e.preventDefault());   // never take focus, so Space stays the boost
  b.addEventListener('click', () => { if (mode === 'drive') controlActions[b.dataset.act](); b.blur(); if (cogMenuOnly) setSoundPop(false); });
}
for (const [id, act] of [['mq-mirror', 'mirror'], ['mq-reset', 'reset'], ['mq-boom', 'boom']]) {
  const b = $(id); if (!b) continue;
  b.addEventListener('pointerdown', (e) => e.preventDefault());
  b.addEventListener('click', () => { if (mode === 'drive') controlActions[act](); b.blur(); });
}
{ // Restart sits in the corner and asks twice: the first tap lights it up, a second tap within a few seconds restarts (so a stray thumb cannot lose the race)
  const rb = $('mq-restart'); let armed = 0;
  rb.addEventListener('pointerdown', (e) => e.preventDefault());
  rb.addEventListener('click', () => {
    if (mode !== 'drive') return;
    if (armed && performance.now() < armed) { armed = 0; rb.classList.remove('armed'); controlActions.restart(); rb.blur(); return; }
    armed = performance.now() + 2800; rb.classList.add('armed'); hud.banner('Tap again to restart', 1400);
    setTimeout(() => { if (performance.now() >= armed) { armed = 0; rb.classList.remove('armed'); } }, 2900);
    rb.blur();
  });
}

// --------------------------------------------------------------------- track
let demoDay = false;      // Demolition Day: the Bed Pan with 8 rivals, each a different vehicle, whatever the options say
let targetScore = null;      // a bullseye on an ordinary track: land on it for points (targetScore.js)
let weeval = null, weevalRun = null;      // Weeval Knievel: the bus jump (weeval.js) - null on every other track; weevalRun is the whole ten-stage run, which outlives each stage's track
let assault = null;     // Apple Crumple: the solo obstacle course (assault.js) - null on every other track
let raceResume = null;        // set when you press E during a race: the editor then shows "Back to race", which carries on with this very race (the track in the game is not touched by editing)
let testDrive = false, pendingTest = false;      // Test Drive from the editor: just your own car on the track, no rivals (any other way of loading a track clears it)
function loadTrack(newDef) {
  raceResume = null;                                                                  // (a different track: the old race cannot be carried on)
  testDrive = pendingTest; pendingTest = false;
  demoDay = !!newDef?.demoDay;
  def = normalizeTrack(newDef);
  track = new Track(def); window.__raceLaps?.syncFor?.(def);
  chase.low = !!def.lowCam; chase.arena = def.mode === 'lastStanding' ? arenaInfo(track) : null;      // (see pickStartCamera)
  stage.setTrack(track);
  assault = def.assault && !net ? new Assault(track) : null; assaultHudShow(!!assault);
  weeval = def.weeval && !net ? new Weeval(track, def.weeval.custom ? (weevalRun = newRun()) : weevalRun || (weevalRun = newRun())) : null; if (!weeval) weevalRun = null; weevalHudShow(!!weeval);
  targetScore = !weeval && !net ? new TargetScore(track) : null; if (targetScore && !targetScore.any) targetScore = null;
  document.body.classList.toggle('course', !!(assault || weeval));
  getaway = def.getaway ? makeGetaway() : null; getawayHudShow(!!getaway); gwRoster(getaway); syncGetawayVehicle();
  hud.buildMap(track);
  skid.clear(); particles.clear(); debris.clear(); scorch.clear();
  props.load(track, def.props, def.mode === 'lastStanding' && def.name === 'Deep Pan Pizza' ? 3 : 1, def.mode === 'lastStanding' && def.name === 'Deep Pan Pizza' ? 1.5 : 1, def.mode === 'lastStanding' && def.name === 'Deep Pan Pizza' ? 0.75 : 1); propsView.build(props, def.mode === 'lastStanding' && def.name === 'Deep Pan Pizza');      // (the pizza's drums are green, like peppers)
  firePits.load(track); firePitView.load(firePits);
  race.best = store.get('cr.best', {})[bestKey(track)] ?? null;
  race.laps = 0; race.lapStart = null; race.lastTime = null;
  placeCar(track.startS(12), 0, 0);
  derbyStart();
  window.__game = { caravan, caravanView, wheelFlyers, get chatUI() { return chatUI; }, get net() { return net; }, set net(v) { net = v; }, get remotePlayers() { return remotePlayers; }, get mpHandlers() { return mpHandlers; }, debris, tier, adaptFeed, car, camera, visual, get track() { return track; }, get assault() { return assault; }, get weeval() { return weeval; }, get getaway() { return getaway; }, get arena() { return track?.def?.mode === 'lastStanding'; }, race, opts, renderer, stage, sim, respawn, props, derby, views };
}

function placeCar(s, offset = 0, speed = 0, keepRace = false) {
  s = track.restartS(s);                                      // (a spiral ramp with no barriers sends you back to its foot)
  const L = track.length, f = track.frameAt(s);
  const h = car.restHeight + 0.08;
  car.reset(new V3(f.x + f.lx * offset + f.nx * h, f.y + f.ly * offset + f.ny * h, f.z + f.lz * offset + f.nz * h),
    new V3(f.fx, f.fy, f.fz), new V3(f.nx, f.ny, f.nz), speed);
  car.opts.assist = opts.assist ? 0.7 : 0; car.opts.stability = 1;
  syncPose(); prevPos.copy(curPos); prevQ.copy(curQ);
  race.lastS = track.progressAt(car.pos.x, car.pos.y, car.pos.z);
  if (keepRace) {
    // stay in the same lap: move `unwrapped` to the nearest equivalent of the new position
    let u = Math.floor(race.unwrapped / L) * L + s;
    while (u - race.unwrapped > L / 2) u -= L;
    while (race.unwrapped - u > L / 2) u += L;
    race.unwrapped = u;
  } else {
    race.unwrapped = race.max = s > L / 2 ? s - L : s;
    race.index = Math.floor(race.max / L);
  }
  safe.s = s; safe.off = offset; safe.t = 0;
  chase.snap(); trouble.flipped = trouble.lost = 0; acc = 0;
  syncCaravan();
}

/** The Oval has no start line: you begin near one end of the floor, facing the middle. */
function placeCarInArena(away, spot) {
  const A = arenaInfo(track), p = spot || (away ? arenaClearSpot(A, away) : arenaPlayerStart(A));
  car.reset(new V3(p.x, A.y + car.restHeight + 0.08, p.z), new V3(p.fx, 0, p.fz), new V3(0, 1, 0), 0);
  car.opts.assist = opts.assist ? 0.7 : 0; car.opts.stability = 1;
  syncPose(); prevPos.copy(curPos); prevQ.copy(curQ);
  race.lastS = track.progressAt(car.pos.x, car.pos.y, car.pos.z);
  safe.s = race.lastS; safe.off = 0; safe.t = 0;
  chase.snap(); trouble.flipped = trouble.lost = 0; acc = 0;
}

/** Red, Red, Green! on the grid for any race against rivals (Race Day and multiplayer run their own; Demolition, arenas and Apple Crumple are not races). */
function raceStartLights() {
  if (net || assault || weeval || !derby.enabled || derby.demolition || track?.def?.mode === 'lastStanding' || window.__story?.active) return;
  frozen = true;
  startRaceLights(() => { frozen = false; }, (f, d, g) => sound.beep(f, d, g));
}
/** Back to the start line with a fresh lap and a full boost tank. */
function restartRace() {
  setPaused(false);
  if (getaway && getaway.game.over) return;            // the result card is up: only its buttons carry on
  if (getaway && getaway.online) return;               // (online, only the host starts another round, from the result card)
  if (getaway) { getawayRound(getaway.role); return; }
  if (weeval) { weevalNew(); return; }
  race.laps = 0; race.lapStart = null; race.lastTime = null; race.reverseT = 0;
  skid.clear(); particles.clear(); debris.clear(); scorch.clear(); props.reset(); firePits.reset(); stage.weevalView?.reset(); targetScore?.reset();       // (the cardboard stacks stand up again)
  placeCar(track.startS(12), 0, 0);
  car.boostFuel = 1;
  derbyStart();
  if (assault) { assaultCountdown(); return; }
  hud.banner(derby.demolition ? 'Last one standing wins!' : derby.enabled ? 'Race! Wrecked? You respawn' : 'Get to the start line', 1400);
  raceStartLights();
}

// ------------------------------------------------------- Apple Crumple (the solo obstacle course, see assault.js)
/** Three red lights and Go! with the car held still; the clock starts when you cross the line. */
function assaultCountdown() {
  assaultCard = null; assault.reset(); assaultHudShow(true); hideResult(); skid.clear();
  props.reset(); firePits.reset(); derby.repairPlayer?.();
  frozen = true; hud.banner('Apple Crumple - beat the clock!', 1800);
  startRaceLights(() => { frozen = false; }, (f, d, g) => sound.beep(f, d, g));
}
/** Back on the road at your last checkpoint (or the start). `why`: 'wreck' (the +10 s was charged when it blew up), 'fall' or 'reset' (+5 s). */
function assaultRespawn(why) {
  if (why !== 'wreck' && assault.state === 'running') {
    const s = assault.penalise(why === 'fall' ? 'fall' : 'reset');
    assaultPop(`+${s}s ${why === 'fall' ? 'Fell off' : 'Reset'}`, 1500);
  }
  const L = track.length;
  placeCar(((assault.cpS % L) + L) % L, 0, 0, true);
  race.reverseT = 0;
  if (assault.state === 'running') hud.banner(assault.next ? `Back at checkpoint ${assault.next}` : 'Back at the start', 1200);
}
let assaultCard = null;                                   // the last result card's contents (it comes back after a replay)
function showAssaultCard() { if (assaultCard) showResult(...assaultCard, restartRace, showMenu, startReplay); }
const assaultBest = () => store.get('cr.apple', {}).best ?? null;
/** What the course did this step: hits, checkpoints, penalties, the finish. */
function assaultEvents() {
  for (const e of assault.events) {
    if (e.type === 'start') { hud.banner('Go!', 800); sound.beep(880, 0.3, 0.2); }
    else if (e.type === 'checkpoint') {
      derby.repairPlayer(); sound.beep(660, 0.15, 0.2); setTimeout(() => sound.beep(990, 0.25, 0.2), 140);
      assaultPop(`Checkpoint ${e.index}/${e.of} - repaired! Next stage ${assault.limit}s`, 1900);
    } else if (e.type === 'sfx') {
      sound.cue(e.name, e.name === 'hammer' ? 0.9 : 1, e.dist);
    } else if (e.type === 'hoop') {
      if (e.through) assaultPop('THROUGH THE HOOP!', 2200); else assaultPop('Missed the hoop! +10s', 2200);
    } else if (e.type === 'penalty') {
      if (e.why === 'wreck') assaultPop(`+${e.seconds}s Wrecked!`, 2200);
    } else if (e.type === 'hit') {
      const sp = Math.max(6, e.speed);
      sound.hit(sp, 'car'); chase.impact(sp * 1.4); recHit(e.x, e.y, e.z, sp, 'car');
      for (let i = 0; i < Math.min(12, 4 + sp * 0.5); i++) particles.spark(e.x, e.y, e.z, (Math.random() - 0.5) * 8, 2 + Math.random() * 4, (Math.random() - 0.5) * 8);
      crashDebris(e.x, e.y, e.z, sp, PAINTS[opts.paint][1]);
      if (e.kind === 'press') particles.blast(e.x, e.y - 0.4, e.z, 0.8);
    } else if (e.type === 'finished' || e.type === 'timeout' || e.type === 'scrapped') {
      const r = e.result, all = store.get('cr.apple', {}), prev = all.best ?? null, isBest = r.state === 'finished' && (prev == null || r.time < prev);
      if (isBest) { all.best = r.time; store.set('cr.apple', all); }
      hud.banner(r.state === 'finished' ? 'Finished!' : 'Out of time!', 1800);
      if (r.state === 'finished') sound.cue('fireworks', 1, 0);
      assaultCard = [r, isBest ? r.time : prev, isBest];
      setTimeout(() => { if (assault && !assault.active && mode === 'drive') showAssaultCard(); }, 1600);
    }
  }
  assault.events.length = 0;
}

// ------------------------------------------------------- Weeval Knievel (the bus jump, see weeval.js)
let weevalBoxSnd = 0;                                     // (the cardboard crunch plays at most every 140 ms: hundreds of boxes would be a roar)
let weevalCard = null;                                    // the last result card's contents (it comes back after a replay)
const weevalStore = () => store.get('cr.weeval', {});
/** A fresh attempt at this stage: the car back on the platform, repaired. `how`: 'first' (the lights), 'retry' (after a failed try) or 'reset' (put back before the jump, free). */
function weevalAttempt(how) {
  hideWeevalCard(); weevalCard = null; setPaused(false); cancelRaceLights();
  skid.clear(); particles.clear(); debris.clear(); scorch.clear(); props.reset(); firePits.reset();
  placeCar(track.startS(12), 0, 0);
  car.boostFuel = 1; race.reverseT = 0;
  derbyStart();
  derby.repairPlayer?.(); if (derby.player) derby._wheelsOn?.(derby.player); visual.restoreWheels?.(); visual.clearDents(); visual.setLook(1, 0); if (derby.player) hud.setDamage(derby.player.health);      // every try starts with a whole car: armour, wheels and all
  weeval.reset(); stage.weevalView?.reset(); wr.t = null; frozen = true;
  const go = () => { if (weeval && weeval.state === 'ready') { frozen = false; weeval.go(); } };
  if (how === 'first') { hud.banner(weeval.custom ? (weeval.L.buses ? `Stunt jump: ${weeval.L.buses} bus${weeval.L.buses === 1 ? '' : 'es'}!` : 'Stunt jump!') : `Stage ${weeval.stage}: ${weeval.L.buses} buses!`, 1800); startRaceLights(go, (f, d, g) => sound.beep(f, d, g)); }
  else { hud.banner(how === 'retry' ? `Try again - ${weeval.tries} ${weeval.tries === 1 ? 'try' : 'tries'} left` : 'Back at the top', 1100); setTimeout(go, 900); }
}
/** A whole new run from stage 1. */
function weevalNew() { const d = weeval?.custom ? track.def : weevalDef(1); weevalRun = newRun(); loadTrack(d); weevalAttempt('first'); }
/** On to the next stage: a new track (more buses, a longer gap), the same run. */
function weevalNext() { if (!weeval.advance()) { weevalNew(); return; } loadTrack(weevalDef(weevalRun.stage)); weevalAttempt('first'); }
const RING_WORDS = ['BULLSEYE!', 'So close!', 'On target', 'Outer ring'];
function weevalEvents() {
  for (const e of weeval.events) {
    if (e.type === 'launch') hud.banner('Airborne!', 900);
    else if (e.type === 'touch') {
      weevalPop(e.ring >= 0 ? RING_WORDS[e.ring] : 'On the ramp', `${e.points} pts` + (e.flat ? ' + flat landing' : ' - bumpy landing'));
      chase.impact(Math.min(14, 3 + e.air * 2));
    } else if (e.type === 'clear') {
      const st = weevalStore(), cust = weeval.custom, bkey = 'cr.stunt.' + (track.def.name || ''), best = cust ? Math.max(store.get(bkey, 0), e.total) : Math.max(st.best || 0, e.total), stage = Math.max(st.stage || 0, e.stage);
      if (cust) store.set(bkey, best); else store.set('cr.weeval', { best, stage });
      const lines = [e.ring >= 0 ? `${RING_WORDS[e.ring]} ${e.ringPoints} pts` : `On the ramp ${e.ringPoints} pts`, e.flat ? 'Level landing +' + WEEVAL.flatBonus : 'Bumpy landing - no bonus', e.clean ? 'No damage +' + WEEVAL.cleanBonus : 'Car damaged - no bonus', `Total ${e.total}` + (e.total >= best ? ' - best ever!' : ` - best ${best}`)];
      weevalCard = e.done
        ? { title: cust ? 'Stunt cleared!' : 'Weeval Knievel complete!', big: `${e.total}`, lines: cust ? lines : [`All ${WEEVAL.stages} stages cleared`, ...lines.slice(0, 3)], buttons: [{ label: 'Play again (Enter)', run: weevalNew }, ...(weeval.tries > 1 ? [{ label: `Go again (-1 try, ${weeval.tries - 1} left)`, alt: true, run: () => { if (weeval.goAgain()) weevalAttempt('retry'); } }] : []), { label: 'Watch replay', alt: true, run: startReplay }, { label: 'Menu (Esc)', alt: true, run: showMenu }] }
        : { title: `Stage ${e.stage} clear!`, big: `+${e.points}`, lines, buttons: [{ label: 'Next stage (Enter)', run: weevalNext }, ...(weeval.tries > 1 ? [{ label: `Go again (-1 try, ${weeval.tries - 1} left)`, alt: true, run: () => { if (weeval.goAgain()) weevalAttempt('retry'); } }] : []), { label: 'Watch replay', alt: true, run: startReplay }, { label: 'Menu (Esc)', alt: true, run: showMenu }] };
      setTimeout(() => { if (weeval && weeval.state === 'clear' && mode === 'drive') showWeevalCardNow(); }, 1600);
    } else if (e.type === 'fail') {
      const why = { short: 'Too short - you landed in the buses!', exploded: 'BOOM! You hit the explosives!', wrecked: 'Wrecked!', flipped: 'You landed upside down!', reset: 'Reset' }[e.why] || 'Missed!';
      const cust = weeval.custom, total = weeval.run.total, best = cust ? Math.max(store.get('cr.stunt.' + (track.def.name || ''), 0), total) : Math.max(weevalStore().best || 0, total);
      if (e.over && !cust) store.set('cr.weeval', { best, stage: Math.max(weevalStore().stage || 0, e.stage) });
      weevalCard = e.over
        ? { title: 'Run over!', big: `${total}`, lines: [why, e.why === 'exploded' ? (cust ? 'Game over' : `Game over on stage ${e.stage}`) : (cust ? 'Out of tries' : `Out of tries on stage ${e.stage}`), total >= best && total > 0 ? 'New best score!' : `Best ${best}`], buttons: [{ label: 'Play again (Enter)', run: weevalNew }, { label: 'Watch replay', alt: true, run: startReplay }, { label: 'Menu (Esc)', alt: true, run: showMenu }] }
        : { title: why, lines: [`${cust ? 'Stunt' : 'Stage ' + e.stage}: ${e.tries} ${e.tries === 1 ? 'try' : 'tries'} left`], buttons: [{ label: 'Try again (Enter)', run: () => weevalAttempt('retry') }, { label: 'Watch replay', alt: true, run: startReplay }, { label: 'Menu (Esc)', alt: true, run: showMenu }] };
      setTimeout(() => { if (weeval && (weeval.state === 'failed' || weeval.state === 'over') && mode === 'drive') showWeevalCardNow(); }, e.why === 'short' || e.why === 'wrecked' ? 1500 : 1000);
    }
  }
  weeval.events.length = 0;
}
// The cardboard boxes in a replay: they are not recorded, so they are played again from the car's recorded path (the same hits, the same tumble), and rebuilt from the start whenever the film is rewound or jumped about.
const wrq = new THREE.Quaternion(), wrAx = new THREE.Vector3(), wrAy = new THREE.Vector3(), wrAz = new THREE.Vector3();
const wr = { t: null, prev: null, car: { pos: { x: 0, y: 0, z: 0 }, vel: new THREE.Vector3(), speed: 0, ax: wrAx, ay: wrAy, az: wrAz } };
function weevalReplayBoxes(R) {
  const v = stage.weevalView, p = R.player; if (!v || !p) return;
  const L = (weeval || v).L, step = (nt, dt) => {
    const e = p.sample(nt).find((q) => q.isPlayer); if (!e) { wr.prev = null; return; }
    const c = wr.car; wrq.set(e.qx, e.qy, e.qz, e.qw); wrAx.set(1, 0, 0).applyQuaternion(wrq); wrAy.set(0, 1, 0).applyQuaternion(wrq); wrAz.set(0, 0, 1).applyQuaternion(wrq);
    if (wr.prev && dt > 0) c.vel.set((e.x - wr.prev.x) / dt, (e.y - wr.prev.y) / dt, (e.z - wr.prev.z) / dt); else c.vel.set(0, 0, 0);
    c.pos.x = e.x; c.pos.y = e.y; c.pos.z = e.z; c.speed = c.vel.length(); wr.prev = { x: e.x, y: e.y, z: e.z };
    const air = e.x > L.lipX && e.x < L.gapEnd + 8 && e.y > L.lipY - 6;
    v.update(dt, { state: air ? 'air' : 'run' }, c);
  };
  const t = R.t;
  if (wr.t == null || t < wr.t - 1e-3 || t - wr.t > 0.6) { v.reset(); wr.prev = null; wr.t = p.t0; }       // rewound or jumped: start the boxes over and play them up to now
  let n = 0;
  while (wr.t < t - 1e-4 && n++ < 6000) { const nt = Math.min(t, wr.t + 1 / 30); step(nt, nt - wr.t); wr.t = nt; }
}
function showWeevalCardNow() { if (weevalCard) showWeevalCard(weevalCard); }

/** The player asked to be put back on the road (B or the pad's Y): it costs a spanner while there are any left. (A recovery the game does by itself is free.) */
function backOnRoad() {
  if (weeval) { if (weeval.state === 'run') weevalAttempt('reset'); return; }         // (a reset before the jump just takes you back to the top, free; after it there is no going back)
  if (assault && !assault.active) return;
  if (derby.over || (derby.enabled && derby.player?.wrecked)) return;
  const costs = !assault && derby.enabled && Number.isFinite(derby.repairsMax) && derby.repairs > 0;      // (on the obstacle course a reset costs time, not a spanner)
  respawn();
  if (costs) { derby.repairs--; hud.setRepairs(derby.repairs, derby.repairsMax); hud.banner(`Back on the road - spanner used, ${derby.repairs} left`, 1500); }
}
function respawn(why = 'reset') {
  if (derby.over || (derby.enabled && derby.player?.wrecked)) return;      // a wreck stays put until its respawn is due
  if (assault) { assaultRespawn(why); return; }
  if (weeval) { if (weeval.state === 'run') weevalAttempt('reset'); return; }
  if (getaway) { placeCarInArena(null, rescuePose(getaway.L, car.pos.x, car.pos.z)); race.reverseT = 0; hud.banner(why === 'fall' ? 'Off the map - back on a street' : why === 'flip' ? 'Upside down - back on your feet' : 'Back on your feet', 1400); return; }
  if (track.def.mode === 'lastStanding') { placeCarInArena(derby.rivals.filter((f) => !f.wrecked).map((f) => f.car.pos)); race.reverseT = 0; return; }      // the arena has no road: back on a clear patch of floor, away from the rivals (the road's own line runs over the humps)
  const hw = track.hw[Math.floor(safe.s / track.ds) % track.n];
  placeCar((safe.s - 6 + track.length) % track.length, Math.max(-hw + 4, Math.min(hw - 4, safe.off)), 0, true);
  race.reverseT = 0;
  hud.banner('Back on the road', 1000);
}

/** Advance the simulation by `seconds` without rendering (used by automated tests). */
function sim(seconds, inp) {
  const full = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false, ...inp };
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    car.step(DT, typeof inp === 'function' ? inp(i * DT) : full, track);
    if (car.tow && !derby.enabled) { car.refreshFrame(); collideVanCar(car.tow, car, towHit); }   // (with rivals, derby.step does this)
    if (derby.enabled) derby.step(DT, props.barrels);
    props.step(DT, derby.enabled ? derby.cars : car); firePits.step(DT, car, derby); simTime += DT / GAME_SPEED; car.events.length = 0; props.events.length = 0; derby.events.length = 0;
    if (i % 2 === 0) updateRace(2 * DT);
  }
  syncPose(); prevPos.copy(curPos); prevQ.copy(curQ); chase.snap(); acc = 0;
}

function syncPose() {
  curPos.set(car.pos.x, car.pos.y, car.pos.z); curQ.set(car.rot.x, car.rot.y, car.rot.z, car.rot.w);
}

// ---------------------------------------------------------------- lap logic
function updateRace(dt) {
  const L = track.length, s = track.progressNear(car.pos.x, car.pos.y, car.pos.z, race.lastS);
  const lapped = !derby.lastStanding && track.def.mode !== 'lastStanding';      // an arena has no laps and no wrong way (in multiplayer too, where the derby itself is switched off)
  if (lapped && race.lastS != null) {
    let d = s - race.lastS; if (d < -L / 2) d += L; if (d > L / 2) d -= L;
    if (Math.abs(d) < 60) {
      race.unwrapped += d;
      race.reverseT = d < -0.02 && car.speed > 6 ? race.reverseT + dt : Math.max(0, race.reverseT - dt * 2);
    }
  }
  race.lastS = s;
  if (race.unwrapped > race.max) race.max = race.unwrapped;
  const idx = lapped ? Math.floor(race.max / L) : race.index;    // laps only count on a circuit; an arena stays at its start index
  if (!assault && idx > race.index) {
    race.index = idx; replayRec.event(simTime, { type: 'lap', idx });       // (the replay shows the lap timer from these)
    if (idx === 0) { race.lapStart = simTime; race.laps = 1; if (net) mpRaceStart = simTime; hud.banner('Go!', 900); }
    else if (idx > 0 && race.lapStart != null) {
      const t = simTime - race.lapStart; race.lastTime = t;
      const improved = race.best == null || t < race.best;
      if (improved) { race.best = t; const b = store.get('cr.best', {}); b[bestKey(track)] = t; store.set('cr.best', b); }
      race.lapStart = simTime; race.laps = idx + 1;
      if (net && !mpFinished && idx >= mpRaceLaps()) {
        mpFinished = true;
        hud.banner(`Finished! ${fmtTime(simTime - (mpRaceStart ?? simTime))}`, 3200);
      } else {
        hud.banner(improved ? `Best lap ${fmtTime(t)}` : `Lap ${fmtTime(t)}`, 2200);
      }
    }
  }
  if (lapped && race.reverseT > 1.6) { hud.banner('Wrong way', 700); }

  // remember a safe spot to come back to
  safe.t += dt;
  if (safe.t > 0.4 && car.onGround && car.ay.y > 0.8 && car.speed > 0.5) {
    const q = track.query(car.pos.x, car.pos.y, car.pos.z, undefined, 1);
    if (q.surface === SURF.ROAD && Math.abs(q.d) < q.hw - 1.5) { safe.s = q.s; safe.off = q.d; safe.t = 0; }
  }
  // stuck on the roof, or fell off the world?
  trouble.flipped = car.ay.y < 0.5 && car.speed < 4 ? trouble.flipped + dt : 0;   // on the roof OR propped up on its side
  const q2 = track.query(car.pos.x, car.pos.y + 0.5, car.pos.z, undefined, 1.2);
  trouble.lost = q2.surface === SURF.BASE && car.pos.y < 2 ? trouble.lost + dt : 0;
  if (!getaway && trouble.flipped > 2) respawn();            // (The Getaway has its own, gentler check: see getawayStep)
  else if (trouble.lost > 1.4 || car.pos.y < -30) respawn('fall');
}

// ------------------------------------------------------------------ physics
function stepPhysics(dt) {
  if (frozen || paused) return;                                            // the story-mode results panel is up: hold the race still
  const raw = input.read();
  const inp = derby.over || (derby.enabled && derby.player?.wrecked) || (assault && !assault.active && assault.state !== 'ready') || (weeval && !weeval.active && weeval.state !== 'ready') || (getaway && getaway.game.over) ? IDLE : net && life.dead ? MP_WRECKED_INPUT : raw;   // once you are wrecked, nobody is driving
  throttleNow = inp.throttle;
  if (raw.horn && !hornVoice && hornOn()) { hornVoice = sound.hornStart(selectedVehicle().id) || {}; replayRec.event(simTime, { type: 'honk', x: car.pos.x, y: car.pos.y, z: car.pos.z, pitch: 1, own: true, veh: selectedVehicle().id }); } else if (!raw.horn && hornVoice) { hornVoice.stop?.(); hornVoice = null; }   // hold H to honk (stops by itself after a moment)
  acc += dt * GAME_SPEED; let n = 0;                         // (the whole game runs a little faster than the clock on the wall)
  while (acc >= DT && n < 6) {
    prevPos.copy(curPos); prevQ.copy(curQ);
    car.step(DT, inp, track);
    if (car.tow) {
      caravanView.capture(car.tow);
      for (const e of car.tow.events) caravanEvent(e);
      car.tow.events.length = 0;
    }
    if (net) { mpCollideLocal(); mpVanContacts(); }             // soft, local-only push out of remote cars (and caravans)
    if (track.rollers) track.stepRollers(DT, derby.enabled ? derby.cars : [car], net ? (i) => net.sendRoll(i) : null, net ? mpWatchers() : null);                  // boulders waiting by the road roll out when a car comes near
    if (track.rollers) for (const r of track.rollers) {          // a boulder starts rolling: the rumble (louder the closer it is)
      if (r.state === 'roll' && !r.heard) { r.heard = true; sound.cue('boulder', 1, Math.hypot(r.x - car.pos.x, r.z - car.pos.z)); }
      else if (r.state !== 'roll') r.heard = false;
    }
    if (assault) { assault.step(DT, car, race.unwrapped, derby); if (assault.events.length) assaultEvents(); }
    if (weeval) { weeval.step(DT, car, derby.player?.health); if (weeval.events.length) weevalEvents(); }
    if (targetScore) { targetScore.step(DT, car); for (const e of targetScore.events) { weevalPop(RING_WORDS[e.ring], `${e.points} pts` + (e.flat ? ' + flat landing' : ' - bumpy landing') + (e.points !== targetScore.total ? ` (total ${e.total})` : '')); chase.impact(Math.min(14, 3 + e.air * 2)); } targetScore.events.length = 0; }
    if (derby.enabled) derby.step(DT, props.barrels);          // rivals, crashes, damage (reads this step's wall hits before they are cleared below)
    if (getaway) { if (getaway.online) gwOnlineStep(); else getawayStep(); }
    if (towViews.size) for (const f of derby.fighters) if (f.car.tow && !f.isPlayer) towViews.get(f.id)?.capture(f.car.tow);   // the rivals' caravans, now they have moved
    props.step(DT, derby.enabled ? derby.cars : car); firePits.step(DT, car, derby);
    syncPose(); acc -= DT; n++; simTime += DT / GAME_SPEED;
    if (props.events.length) { propEvents(); }
    if (firePits.events.length) { for (const e of firePits.events) if (e.type === 'sfx') sound.cue(e.name, 1, e.dist); firePits.events.length = 0; }
    if (derby.events.length) { derbyEvents(); }
    if (car.events.length) {
      for (const e of car.events) {
        sound.hit(e.speed, e.type); chase.impact(e.speed); recHit(e.x, e.y, e.z, e.speed, e.type);
        if (net) {                                          // multiplayer has no derby, so it dents the car itself: walls, and the roof when rolling
          if (e.type === 'wall') mpDentAt(e.x, e.y, e.z, wallDamage(car.mass, e.speed));
          else if (e.type === 'ground') { car.refreshFrame(); if (zoneAt(car, e.x, e.y, e.z) === 'roof') mpDentAt(e.x, e.y, e.z, roofDentHp(e.speed)); }
        }
        if (e.type === 'wall') { wallSpot = { x: e.x, y: e.y, z: e.z, t: simTime }; for (let i = 0; i < Math.min(10, 2 + e.speed); i++) particles.spark(e.x, e.y, e.z, car.vel.x * 0.3, 2, car.vel.z * 0.3); crashDebris(e.x, e.y, e.z, e.speed, PAINTS[opts.paint][1], -car.vel.x * 0.3, -car.vel.z * 0.3); }
      }
      car.events.length = 0;
    }
  }
  if (n === 6) acc = 0;
  updateRace(dt);
}

/** Turn what the props did this step into noise, fire and shaking. */
function propEvents() {
  for (const e of props.events) {
    if (e.type === 'blast') {
      particles.blast(e.x, e.y, e.z);
      if (e.y - e.gy < 1.5) scorch.add(e.x, e.gy, e.z, e.nx, e.ny, e.nz, 2.6);     // not for one that went off in mid-air
      sound.explode(e.dist); replayRec.event(simTime, { type: 'prop', kind: 'blast', x: e.x, y: e.y, z: e.z });
      chase.impact(Math.max(0, 1 - e.dist / e.radius) * 24);
      if (e.lethal && weeval && e.dist < DAMAGE.lethal.radius) weeval.explode();         // Weeval Knievel: a skull barrel ends the whole run
      if (derby.damageEnabled) derby.blast(e.x, e.y, e.z, e.lethal ? DAMAGE.lethal : DAMAGE.barrel);
      if (net) mpBarrelBlast(e);
    } else if (e.type === 'clang') { sound.clang(e.speed, e.dist); replayRec.event(simTime, { type: 'prop', kind: 'clang', x: e.x, y: e.y, z: e.z, speed: e.speed }); }
  }
  props.events.length = 0;
}

/** Something happened to your caravan: a knock (sound, sparks, a shake) or the hitch giving way. */
function caravanEvent(e) {
  if (e.type === 'van-wrecked') {
    hud.banner('Caravan wrecked! Wheels off - drag it home', 2200);
    particles.blast(e.x, e.y + 0.4, e.z, 1.2);
    crashDebris(e.x, e.y + 0.6, e.z, 16, 0xdfe9e0, 0, 0, 1.6);
    wheelFlyers.launch(caravanView, car.vel, 0.7);
    return;
  }
  if (e.type === 'van-scrape') {                                    // dragging the wreck: a trail of sparks
    for (let i = 0; i < 2; i++) particles.spark(e.x, e.y, e.z, (Math.random() - 0.5) * 4, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 4);
    return;
  }
  if (e.type !== 'van') return;
  caravanView.dent(e);
  sound.hit(e.speed, e.kind === 'wall' ? 'wall' : 'car'); chase.impact(e.speed * 0.6); recHit(e.x, e.y, e.z, e.speed, e.kind === 'wall' ? 'wall' : 'car');
  const n = Math.min(8, 2 + e.speed * 0.4);
  for (let i = 0; i < n; i++) particles.spark(e.x, e.y, e.z, (Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5);
}

// ------------------------------------------------------- The Getaway (cops and robbers in a small town, see getaway.js)
const GW_VEHICLE = { robber: 'car', police: 'police' };                 // the robber is the Dodge, the police the police car
const TRAFFIC_CARS = ['big-apple', 'mini', 'volvo', 'panda', 'bmw'];      // the ordinary cars that drive about the town (a few kinds, so few models to load)
const gwOther = (r) => (r === 'robber' ? 'police' : 'robber');
let gwOnlineRobber = null;       // online: who the host made the robber this round (it comes with the start message)
function makeGetaway() {
  const L = townLayout();
  if (net) {                      // two players online: you and the one other driver in the room, roles from the host's start message
    const foeId = [...net.players.keys()].find((id) => id !== net.selfId) || null, role = gwOnlineRobber === net.selfId ? 'robber' : 'police';
    return { L, role, ai: null, online: true, foeId, seq: 0, snapAt: 0, game: new GetawayGame(L), rams: [], flipT: 0, resultAt: 0, card: null, t: 0, out: [], pending: [] };
  }
  const role = store.get('cr.gwRole', 'robber') === 'police' ? 'police' : 'robber';
  return { L, role, ai: gwOther(role), game: new GetawayGame(L), rams: [], flipT: 0, resultAt: 0, card: null, t: 0, out: [] };
}
/** Online, each side's car is its role's (the Dodge or the police car) on both screens: the roster is set from the roles, and put back afterwards. */
const gwRosterSaved = new Map();
function gwRoster(G) {
  if (!net) { gwRosterSaved.clear(); return; }
  if (G && G.online) {
    for (const p of net.players.values()) {
      if (!gwRosterSaved.has(p.id)) gwRosterSaved.set(p.id, p.vehicleId);
      p.vehicleId = p.id === gwOnlineRobber ? GW_VEHICLE.robber : GW_VEHICLE.police;
      if (Number.isInteger(p.hue) && RIVAL_LOOKS[p.hue]) RIVAL_LOOKS[p.hue].vehicleId = p.vehicleId;
    }
    for (const rp of remotePlayers.values()) mpReleasePlayer(rp);        // (their car is drawn again as the right one)
  } else if (gwRosterSaved.size) {
    for (const p of net.players.values()) if (gwRosterSaved.has(p.id)) { p.vehicleId = gwRosterSaved.get(p.id); if (Number.isInteger(p.hue) && RIVAL_LOOKS[p.hue]) RIVAL_LOOKS[p.hue].vehicleId = vehicleById(p.vehicleId).id; }
    gwRosterSaved.clear();
    for (const rp of remotePlayers.values()) mpReleasePlayer(rp);
  }
}
/** The Getaway has its own cars: the Dodge for the robber, the police car for the police (and the vehicle you chose comes back afterwards). */
function syncGetawayVehicle() {
  const want = getaway ? GW_VEHICLE[getaway.role] : null;
  if ((forcedVehicle() || null) === want) return;
  forceVehicle(want);
  applySelectedProfile(); car.respec();
  const old = visual; visual = new CarVisual(stage.scene, car.restHeight); wireVisual(visual); old.dispose(); clearViews(); flushViewPool();
  const id = selectedVehicle().id; caravan.hitch = { ...(HITCH[id] || HITCH.escort) };
  { const cb = $('opt-caravan'); if (cb) cb.checked = !!opts.caravan && TOW_CARS.includes(id) && !caravanBlocked(); }
  window.dispatchEvent(new Event('vehiclechange'));
  syncCaravan();
}
function getawaySetup() {
  const G = getaway, skill = Math.max(0.3, Math.min(1, derby.skill ?? 0.7));
  let copN = 0;                                          // (each police car gets the next job number: tail, cut off, watch the safehouse, ...)
  return {
    L: G.L, role: G.ai,
    makeDriver: (rng) => new GetawayDriver(rng, G.game, G.ai, skill, copN++),
    makeTraffic: (rng) => new TrafficDriver(rng, G.game),
    traffic: device.touch ? 4 : 11, extraPolice: device.touch ? 3 : 6,
    kind: (() => { const v = vehicleById(GW_VEHICLE[G.ai]); return { id: v.id, spec: specForVehicle(v), damageMul: v.damageMul, hitch: null }; })(),
    rescue: (c, others) => { const p = rescuePose(G.L, c.pos.x, c.pos.z, others); c.reset(new V3(p.x, track.py[0] + c.restHeight + 0.08, p.z), new V3(p.fx, 0, p.fz), new V3(0, 1, 0), 0); },
  };
}
function placeGetawayCar() {
  const G = getaway; G.out.length = 0; G.game.reset(); G.rams.length = 0; G.flipT = 0; G.resultAt = 0; G.card = null; G.t = 0;
  placeCarInArena(null, G.role === 'robber' ? G.L.robberStart : G.L.policeStart);
  car.boostFuel = 1;
}
/** A fresh round as `role` (a new random safehouse, both cars back at their ends of town). */
function getawayRound(role) {
  const G = getaway; G.role = role; G.ai = gwOther(role); store.set('cr.gwRole', role);
  hideGetawayResult(); syncGetawayVehicle();
  derbyStart();
  startDriving(null);
}
function startGetaway(role) { setHash(slugOf('getaway') + '/' + role); store.set('cr.gwRole', role); hideTrackPreview(); startDriving(makeTemplate('getaway')); }
function getawayBegin() {
  const G = getaway;
  hud.banner(G.role === 'robber' ? 'ROBBER: grab a bag, reach the safehouse!' : 'POLICE: stop the robbers!', 2400);
  frozen = true; startRaceLights(() => { frozen = false; }, (f, d, g) => sound.beep(f, d, g));
  if (G.role === 'police') sound.preloadRadio();           // (the police radio chatter is a big clip: fetched only for the police player)
}
const gwChime = (notes, gap = 130, g = 0.2) => notes.forEach((f, i) => setTimeout(() => sound.beep(f, 0.2, g), i * gap));
// ---- wear and tear: The Getaway uses the same damage as the other races (zones, dents, holes, stalls, wrecks - see derby.js). Every car is hurt, the town traffic too (a wrecked town car is replaced elsewhere after 12 s).
// A wrecked robber means the police win; a wrecked police car is out for 6 s and then back at the police start. A drop in the garage repairs the robber.
const gwPct = (f) => (f && f.health ? Math.round(100 * f.health.worst) : 100);
function gwWreck(e) {
  const G = getaway; if (!G || G.game.over) return;
  const f = e.isPlayer ? derby.player : derby.fighters.find((x) => x.id === e.id); if (!f) return;
  const robber = f.isPlayer ? G.role === 'robber' : (f === derby.rivals[0] && G.ai === 'robber');
  if (robber) {                    // the robber blew up: a strike against him, the round starts again, and both cars are mended and back at their starts after a few seconds
    const rb = f.car, pl = G.role === 'robber' ? derby.rivals[0]?.car : car;
    if (G.ramBlow) G.ramBlow = false;                // (the third ram already counted its strike)
    else G.game.robberDown({ x: rb.pos.x, z: rb.pos.z }, pl ? { x: pl.pos.x, z: pl.pos.z } : null);
    if (!G.game.over && !f.isPlayer) G.out.push({ f, until: G.game.time + 6, town: false, start: 'robber' });
    return;
  }
  if (f.isPlayer) getawayPop('Your car is wrecked! Back in 6 seconds', 2600);
  else G.out.push({ f, until: G.game.time + (f.cop || f === derby.rivals[0] ? 6 : 12), town: !f.cop && f !== derby.rivals[0] });       // (a wrecked town car is a hulk in the road for a while, then a new one is on its way elsewhere)
}
/** Where a mended town car comes back: a junction at least 70 m from you and from the other side's car. */
function townSpot(G) {
  const far = (n, q) => Math.hypot(n.x - q.x, n.z - q.z) > 70, f = derby.rivals[0], c = G.L.nodes.filter((n) => far(n, car.pos) && (!f || far(n, f.car.pos)));
  return (c.length ? c : G.L.nodes)[Math.floor(Math.random() * (c.length || G.L.nodes.length))];
}
function gwOutStep(G) {
  for (let i = G.out.length - 1; i >= 0; i--) {
    const o = G.out[i]; if (G.game.time < o.until) continue;
    G.out.splice(i, 1); derby.reviveFighter(o.f);
    const c = o.f.car, at = o.town ? townSpot(G) : o.start === 'robber' ? G.L.robberStart : G.L.policeStart, p = rescuePose(G.L, at.x, at.z, derby.cars.filter((x) => x !== c));
    c.reset(new V3(p.x, track.py[0] + c.restHeight + 0.08, p.z), new V3(p.fx, 0, p.fz), new V3(0, 1, 0), 0); derby._pose(o.f, o.f.cur); derby._pose(o.f, o.f.prev);
  }
}
/** After a drop the garage door comes down (solid, so nobody drives in after the robber) and the robber reappears at another junction across town. */
function getawayDoor(G) {
  const g = G.game, d = g.door;
  if (!d) { if (G.doorBlock) { const i = track.blocks.indexOf(G.doorBlock); if (i >= 0) track.blocks.splice(i, 1); G.doorBlock = null; } return; }
  const shut = g.doorAmount() >= 0.8;
  if (shut && !G.doorBlock) { G.doorBlock = { x0: d.gx - 5, x1: d.gx + 5, z0: d.mouth - 0.4, z1: d.mouth + 0.4, kind: 'door', y: track.py[0], h: 14 }; track.blocks.push(G.doorBlock); }
  if (!shut && G.doorBlock) { const i = track.blocks.indexOf(G.doorBlock); if (i >= 0) track.blocks.splice(i, 1); G.doorBlock = null; }
  if (d.moved || g.time < d.t + 1.5 || g.over) return;
  d.moved = true;
  const me = G.role === 'robber', foe = G.online ? null : derby.rivals[0], foeCar = G.online ? gwFoeCar() : foe?.car, police = me ? foeCar : car, rob = me ? car : foeCar;
  if (G.online && !me) return;                           // (online, the robber's own screen is the one that moves him; the police just see him go)
  if (!rob || !police) return;
  const cands = G.L.nodes.filter((n) => Math.hypot(n.x - police.pos.x, n.z - police.pos.z) > 90 && Math.hypot(n.x - d.gx, n.z - d.mouth) > 45);
  const n = (cands.length ? cands : G.L.nodes)[Math.floor(Math.random() * (cands.length || G.L.nodes.length))], p = rescuePose(G.L, n.x, n.z, derby.cars.filter((c) => c !== rob));
  if (me) placeCarInArena(null, p);
  else { rob.reset(new V3(p.x, track.py[0] + rob.restHeight + 0.08, p.z), new V3(p.fx, 0, p.fz), new V3(0, 1, 0), 0); derby._pose(foe, foe.cur); derby._pose(foe, foe.prev); }
  getawayPop(me ? 'The garage door shuts - you are away!' : 'The garage door shuts - the robber has slipped away!', 2200);
}
let gwShotPop = 0;                                    // (the 'Shots fired!' message shows at most every four seconds)
function getawayStep() {
  const G = getaway, f = derby.rivals[0]; if (!f || G.game.over) return;
  const rams = G.rams, copIds = new Set(derby.rivals.filter((x) => x.cop).map((x) => x.id)); rams.length = 0;
  for (const e of derby.events) if (e.type === 'hit' && e.kind === 'car' && (e.a === 0 || e.b === 0) && (e.a === 1 || e.b === 1 || copIds.has(e.a) || copIds.has(e.b))) rams.push(e.speed);       // (only car against car, you and the other side: traffic does not knock the bag out)
  const mine = { x: car.pos.x, z: car.pos.z }, theirs = { x: f.car.pos.x, z: f.car.pos.z };
  G.game.step(DT, G.role === 'robber' ? mine : theirs, G.role === 'robber' ? theirs : mine, rams, G.role === 'robber' ? derby.rivals.filter((x) => x.cop).map((x) => ({ x: x.car.pos.x, z: x.car.pos.z })) : null);
  getawayDoor(G); gwOutStep(G);
  if (G.role === 'robber' && !G.online && derby.player) for (const x of derby.rivals) {       // the police fire at you (see GetawayDriver._aim): a hit chips the car, and you hear it
    const sh = x.cop && x.driver ? x.driver.fire : null; if (!sh) continue; x.driver.fire = null;
    if (!sh.hit || x.wrecked) { if (Math.hypot(x.car.pos.x - car.pos.x, x.car.pos.z - car.pos.z) < 40) sound.hit(2, 'car', 0); continue; }
    derby.shoot(x, derby.player); sound.hit(7, 'car', 0);
    if (performance.now() - (gwShotPop || 0) > 4000) { gwShotPop = performance.now(); getawayPop('Shots fired!', 900); }
  }
  if (G.game.events.length) getawayEvents();
  if (car.ay.y < 0.3 && car.speed < 3) { G.flipT += DT; if (G.flipT > 3) { G.flipT = 0; respawn('flip'); } } else G.flipT = 0;       // upside down for good: stood back up at a junction
}
function getawayEvents() {
  const G = getaway, g = G.game, me = G.role;
  for (const e of g.events) {
    if (e.type === 'pickup') { gwChime([660, 990]); getawayPop(me === 'robber' ? 'Got the cash! The police are alerted - sirens on! Follow the red line!' : 'Robbery in progress! Follow the red line!', 2400); }
    else if (e.type === 'ram') { if (e.count >= e.need && !G.online) { G.ramBlow = true; derby.blowUp(G.role === 'robber' ? derby.player : derby.rivals[0]); } sound.hit(14, 'car'); getawayPop(me === 'police' ? `Hit! ${e.count}/${e.need}` : `Rammed! ${e.count}/${e.need}`, 1100); }
    else if (e.type === 'wrecked') { gwChime([440, 330, 220], 100); getawayPop(me === 'police' ? `Robber blown up! Strike ${e.count}/${g.L.T.jail}` : `Your car blew up! Strike ${e.count}/${g.L.T.jail} - back in 6 seconds`, 2800); }
    else if (e.type === 'stopped') { if (G.online && me === 'robber') { placeCarInArena(null, G.L.robberStart); car.boostFuel = 1; } gwChime([440, 330, 220], 100); getawayPop(me === 'police' ? `Robbery stopped! Strike ${e.count}/${g.L.T.jail}` : `Robbery stopped! Strike ${e.count}/${g.L.T.jail} - the cash is back in the bank`, 2600); }
    else if (e.type === 'deliver') { gwChime([523, 659, 784, 1047], 110); { if (!G.online) derby.repairFighter(me === 'robber' ? derby.player : derby.rivals[0]); } getawayPop(g.over ? `Safe! ${e.count}/${g.goal}` : `Safe! ${e.count}/${g.goal} - the safehouse has moved!`, 2400); }
    else if (e.type === 'spawn' && g.time > 0.5) { gwChime([880], 100, 0.18); }
    else if (e.type === 'win') getawayFinish(e);
  }
  g.events.length = 0;
}
function getawayFinish(e) {
  const G = getaway, me = G.role, won = e.who === me, rob = e.who === 'robber';
  gwChime(won ? [523, 659, 784, 1047, 1319] : [392, 330, 262, 196], 150, 0.34);
  const t = Math.round(e.time), mm = Math.floor(t / 60), ss = String(t % 60).padStart(2, '0');
  const wrecked = e.why === 'wrecked';
  const title = rob ? (me === 'robber' ? 'You got away with it!' : 'They got away!') : wrecked ? (me === 'police' ? 'Robber wrecked!' : 'Wrecked! Busted!') : (me === 'police' ? 'Robber busted!' : 'Busted! Off to jail');
  G.card = {
    title, again: G.online ? (net?.isHost ? 'Play again (random sides)' : 'Waiting for the host to start the next round') : `Play again as ${gwOther(me)} (Enter)`,
    lines: [rob ? `${e.robbed} bags safe in the safehouse` : wrecked ? `The getaway car is a wreck` : `Three strikes - the robber is in jail`, `Bags safe ${e.robbed} · strikes ${e.strikes}`, `Time ${mm}:${ss}`],
  };
  G.resultAt = performance.now() + 1700; sound.sirenLoop(null); sound.radioLoop(false);
}
function showGetawayCard() {
  const G = getaway; if (!G?.card) return;
  if (G.online) showGetawayResult(G.card, () => { if (net?.isHost) gwOnlineAgain(); }, showMenu, null);       // (no replay online; only the host can start the next round)
  else showGetawayResult(G.card, () => getawayRound(gwOther(G.role)), showMenu, startReplay);
}
// ---- online (two players): the host runs the rules from both cars, the other screen mirrors them (getawayNet.js, getawayOnline.js)
const gwFoeShim = { pos: { x: 0, y: 0, z: 0 }, az: { x: 1, z: 0 } }, gwFoeObj = { car: gwFoeShim };
/** The other driver's car as something with a position, or null while there is no one (or no report from them yet). */
function gwFoeCar() {
  const G = getaway, p = G && G.foeId ? remotePlayers.get(G.foeId) : null, c = p && p.cur;
  if (!c) return null;
  gwFoeShim.pos.x = c.x; gwFoeShim.pos.y = c.y; gwFoeShim.pos.z = c.z;
  gwFoeShim.az.x = 2 * (c.qx * c.qz + c.qw * c.qy); gwFoeShim.az.z = 1 - 2 * (c.qx * c.qx + c.qy * c.qy);
  return gwFoeShim;
}
const G_foe = (G) => (G.online ? (gwFoeCar() ? gwFoeObj : null) : derby.rivals[0]);
function gwOnlineStep() {
  const G = getaway, g = G.game, host = net.isHost, now = performance.now();
  const fp = G.foeId ? remotePlayers.get(G.foeId) : null, quiet = host ? !!fp && now - (fp.recvAt || now) > 2500 : !!G.lastSnapAt && now - G.lastSnapAt > 2500 && now - (fp?.recvAt || now) > 2500;
  if (quiet !== !!G.waiting) { G.waiting = quiet; if (quiet) hud.banner('Waiting for the other player\u2026 (their window may be in the background)', 60000); else hud.banner('Back in action!', 1200); }
  if (quiet) return;                                    // (the rules stand still until they are back)
  if (host && !g.over) {
    const foe = gwFoeCar();
    if (foe) {
      const mine = { x: car.pos.x, z: car.pos.z }, theirs = { x: foe.pos.x, z: foe.pos.z }, rob = G.role === 'robber';
      g.step(DT, rob ? mine : theirs, rob ? theirs : mine, G.rams, null);
    }
    G.rams.length = 0;
    const ev = g.events.length ? g.events.map((e) => ({ ...e })) : null;
    if (ev || ++G.snapAt % 6 === 0) net.sendGetawaySnap(snapshotGame(g, ++G.seq), ev);
  } else if (!host && !g.over) g.time += DT;             // (the host's snapshots set the clock a few times a second; in between it just runs on)
  getawayDoor(G);
  if (g.events.length) getawayEvents();
  if (car.ay.y < 0.3 && car.speed < 3) { G.flipT += DT; if (G.flipT > 3) { G.flipT = 0; respawn('flip'); } } else G.flipT = 0;
}
/** A hard knock between the two cars was felt on this screen (mpCollideLocal): if you are the robber, it is a ram. */
function gwOnlineContact(closing) {
  const G = getaway; if (!G || !G.online || G.role !== 'robber' || G.game.over) return;
  if (net.isHost) G.rams.push(closing); else net.sendGetawayRam(closing);
}
/** Host only: another round, new random sides, for both screens. */
function gwOnlineAgain() {
  const ids = [...net.players.keys()], r = pickRoles(ids);
  hideGetawayResult();
  net.startGame({ ...makeTemplate('getaway'), gwRobber: r.robber });
}
function gwOnlineMessage(fromId, m) {
  const G = getaway; if (!G || !G.online) return;
  if (m.k === 'ram') { if (net.isHost && G.role === 'police' && !G.game.over) G.rams.push(m.speed); }
  else if (m.k === 'snap' && !net.isHost) {
    const s = cleanSnapshot(m.s, G.game.bags.length); if (!s) return;
    G.lastSnapAt = performance.now();
    applySnapshot(G.game, s);
    for (const e of m.ev) G.game.events.push(e);
  }
}
function getawayFrame() {
  const G = getaway, f = G_foe(getaway); G.t += 1 / 60;
  { const rf = G.role === 'robber' ? derby.player : f, pf = G.role === 'police' ? derby.player : f; getawayHudUpdate(G.game, G.role, { robber: gwPct(rf), police: gwPct(pf) }); }
  getawayCompass(car.az.x, car.az.z);
  sound.radioLoop(G.role === 'police' && G.game.alarm && !G.game.over && !paused && mode === 'drive');      // (the radio crackles while a robbery is on, as well as the siren)
  sound.sirenLoop(f && G.game.alarm && !G.game.over && !paused && mode === 'drive' ? (G.role === 'police' ? 30 : G.online ? Math.hypot(f.car.pos.x - car.pos.x, f.car.pos.z - car.pos.z) : Math.min(...derby.rivals.filter((x) => x.cop).map((x) => Math.hypot(x.car.pos.x - car.pos.x, x.car.pos.z - car.pos.z)))) : null);       // the police siren sounds only during a robbery (you carry a bag): you hear it from anywhere, louder the nearer it is
  if ((G.lineT = (G.lineT || 0) + 1) % 4 === 0 || !G.line) {            // the red satnav line: the robber follows it to the bag and then the safehouse, the police to the robber (only during a robbery)
    const g = G.game; let to = null;
    if (!g.over) { if (G.role === 'robber') { const b = g.robberBag ? g.safehouse : g.loose()[0]; if (b) to = { x: b.x, z: b.z }; } else if (g.alarm && f) to = { x: f.car.pos.x, z: f.car.pos.z }; }
    let line = null;
    if (to) {
      const pts = G.role === 'robber' && g.robberBag && g.safehouse.gx !== undefined ? safehouseRoute(G.L, g.safehouse, car.pos.x, car.pos.z, car.az.x, car.az.z, car.speed) : route(G.L, car.pos.x, car.pos.z, car.az.x, car.az.z, to.x, to.z, car.speed), P = [{ x: car.pos.x, z: car.pos.z }, ...pts];
      while (P.length > 2 && Math.hypot(P[1].x - P[0].x, P[1].z - P[0].z) < 14 && (P[0].x - P[1].x) * (P[2].x - P[1].x) + (P[0].z - P[1].z) * (P[2].z - P[1].z) > 0) P.splice(1, 1);
      line = P.length > 1 ? roundRoute(G.L, P) : null;
    }
    G.line = line || [];
    stage.setGetawayRoute(line);
  }
  drawGetawayMap(G.game, G.role, car, f ? f.car : null, G.t, G.line, derby.rivals.filter((x) => x.cop).map((x) => x.car));
  if (G.resultAt && performance.now() > G.resultAt) { G.resultAt = 0; showGetawayCard(); }
}

// ------------------------------------------------------- destruction derby
const home2 = !/[?&]classic\b/.test(location.search);       // the new home screen (the old one is still at ?classic)
let menuBackdrop = false, jamBuilt = false;      // the grid behind the home screen is a Jamboree on a computer; a phone or tablet keeps it plain, so it does not load a dozen models before anyone has pressed start
/** The stunt buses of an ordinary track are real parked Rootmasters (they shove, dent and wreck like any car); a stunt-jump track keeps its solid buses. */
function busCars(d) {
  if (!d || d.weeval) return [];
  return (d.props || []).filter((p) => p.type === 'bus').map((p) => ({ type: 'vehicle', x: p.x, z: p.z, y: p.y + (p.up || 0), exactY: (p.up || 0) > 0.5 ? p.y + p.up + 0.05 : undefined, mode: 'static', car: 'bus', yaw: (p.rot || 0) * Math.PI / 180 }));
}
function derbyStart() {
  rocketsReset();
  // AI rivals run independently on each browser, so keep multiplayer human-only.
  // Rival count and Destruction are separate: 0 rivals is pure lap-time mode; with Destruction
  // off the same AI cars simply race and recover instead of taking damage.
  const raceCars = (def && def.props || []).filter((p) => p.type === 'vehicle' && p.mode === 'race');                  // race cars the track maker put down: the rivals you have to beat
  const placedCars = busCars(def).concat((def && def.props || []).filter((p) => p.type === 'vehicle' && p.mode !== 'race' && p.car !== PARKED_ONLY));           // the other cars the track maker put on the track in the editor
  const designRace = raceCars.length > 0 && !getaway && !(track && track.def && track.def.mode === 'lastStanding') && !weeval && !assault && !net;      // (their race cars ARE the field)
  const placedSolo = !designRace && placedCars.length > 0 && !getaway && !(track && track.def && track.def.mode === 'lastStanding') && (testDrive || !(opts.rivals > 0 || demoDay));      // (a Test Drive with placed cars: no rivals, but the cars are real and take real damage, like Apple Crumple)
  const solo = !!(assault || weeval) || placedSolo;
  const gw = !!getaway && !getaway.online;      // The Getaway: exactly one computer car, the other side, and nobody is hurt (online there are no computer cars: the other side is a person)
  derby.enabled = !net && ((!testDrive && (opts.rivals > 0 || demoDay)) || solo); if (designRace) derby.enabled = true;          // (the track maker's race cars are the field, even in a Test Drive) if (gw) derby.enabled = !net; derby.brutal = demoDay;
  const arena = !!(track && track.def && track.def.mode === 'lastStanding');           // The Oval: twice the rivals, all fighting each other
  const mixedKinds = derby.enabled && !solo && !designRace && (demoDay || opts.mode === 'jamboree' || opts.mode === 'demolition') && !(menuBackdrop && device.touch); jamBuilt = mixedKinds;
  const jamboree = mixedKinds && opts.mode === 'jamboree';                              // (the rules of a Jamboree: a race. Demolition keeps its own rules)
  derby.pool = mixedKinds ? jamboreePoolForRace() : null;                               // Wacky Racing and Demolition: every rival is a different vehicle
  derby.towing = derby.enabled && !solo && !designRace && !palaceRace() && caravanWanted();                                      // Jamboree: only some rivals tow, and never the buses (see Derby.add)
  const field = solo ? 0 : designRace ? raceCars.length : Math.min(arena ? Math.min(tier.arenaField, demoDay ? 8 : opts.rivals * 2) : opts.rivals, derby.towing && !mixedKinds ? 4 : 99);
  // Damage is always on when there are rivals. Race: wrecked means a respawn. Demolition: wrecked means out, last one standing wins.
  derby.damageEnabled = derby.enabled;
  derby.getawaySetup = gw ? getawaySetup() : null;
  if (gw) { derby.pool = trafficPool(); derby.towing = true; }       // (every kind of civilian car, bus and camper too; some of the ones that can tow have a caravan on the back)
  derby.repairsMax = derby.enabled && !arena ? 0 : Infinity;      // no spanners (lives) in any racing game, Race Day included: the first wreck puts you out of the race
  derby.slotKinds = designRace ? raceCars.map((p) => { const v = p.car ? vehicleById(p.car) : selectedVehicle(); return v ? { id: v.id, spec: specForVehicle(v), damageMul: v.damageMul, hitch: HITCH[v.id] || null } : null; }) : null;      // (the first race car is rival 1, and so on)
  if (derby.enabled) derby.start(track, car, gw ? 1 : field, (Math.random() * 1e9) | 0, jamboree || solo || designRace ? 'race' : opts.mode); else derby.stop();
  if (derby.enabled && !gw && !arena && placedCars.length) derby.addPlaced(placedCars, (id) => { const v = id ? vehicleById(id) : selectedVehicle(); return v && (!id || v.id === id) ? { id: v.id, spec: specForVehicle(v), damageMul: v.damageMul, hitch: HITCH[v.id] || null } : null; });
  document.body.classList.toggle('arena', derby.demolition);                            // no laps in an arena or a demolition: the lap card goes
  if (gw) placeGetawayCar(); else if (arena) placeCarInArena();
  clearViews(); rivalKind.clear(); overAt = 0; overInfo = null;
  { const h = car.hurt; if (h) h.front = h.back = h.left = h.right = h.roof = 0; for (const w of car.wheels) w.lost = false; car.engineOff = false; car.crank = 0; visual.restoreWheels?.(); }      // a game cancelled half way must not leave its damage (lost wheels, a stalled engine) on the car for the next one
  replayRec.reset(); replayRec.off = !!net;                                              // a new race: a new replay (and none at all in multiplayer)
  visual.setLook(1, 0); visual.clearDents();
  hud.derbyMode(derby.damageEnabled);
  if (solo || gw) hud.d.score.hidden = true;                                                    // (no rivals to score against: just the damage chart)
  if (derby.damageEnabled) { hud.setScore(0, 0, derby.alive); hud.setDamage(derby.player.health); }
}

/** Turn what the derby did this step into noise, fire, shaking and messages. */
const groundQ = Track.newQuery();
function derbyEvents() {
  for (const e of derby.events) {
    if (e.type === 'hit') {
      recHit(e.x, e.y, e.z, e.speed, e.kind);
      sound.hit(e.speed, e.kind === 'wall' ? 'wall' : 'car', e.dist);
      if (e.player) chase.impact(e.speed);
      const n = Math.min(10, 2 + e.speed * 0.5);
      for (let i = 0; i < n; i++) particles.spark(e.x, e.y, e.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6);
      if (e.dist < 70 && !(e.player && e.kind === 'wall')) crashDebris(e.x, e.y, e.z, e.speed, e.player ? PAINTS[opts.paint][1] : rivalPaint());   // (the player's own wall hits are done above)
    } else if (e.type === 'damage') {
      if (e.isPlayer) hud.setDamage(derby.player.health, e.zone);
      if (e.lx !== undefined) { const v = e.isPlayer ? visual : views.get(e.id); if (v && v.loaded) v.addDent(e.lx, e.ly, e.lz, e.dentHp ?? e.hp); replayRec.event(simTime, { type: 'dent', id: e.isPlayer ? 'p' : e.id, lx: e.lx, ly: e.ly, lz: e.lz, hp: e.dentHp ?? e.hp }); }   // a visible dent where it hit
    } else if (e.type === 'wheelOff') {
      const wf = e.isPlayer ? derby.player : derby.fighters.find((x) => x.id === e.id), wv = e.isPlayer ? visual : views.get(e.id);
      if (wv) wheelFlyers.launchOne(wv, e.i, wf && wf.car.vel);
      for (let k = 0; k < 14; k++) particles.spark(e.x, e.y - 0.2, e.z, (Math.random() - 0.5) * 8 + (wf ? wf.car.vel.x * 0.5 : 0), 2 + Math.random() * 4, (Math.random() - 0.5) * 8 + (wf ? wf.car.vel.z * 0.5 : 0));
      sound.clang(14, e.dist ?? (e.isPlayer ? 0 : derby._dist(e.x, e.y, e.z)));
      if (e.isPlayer) chase.impact(10);
      replayRec.event(simTime, { type: 'wheelOff', id: e.isPlayer ? 'p' : e.id, i: e.i, vx: wf ? wf.car.vel.x : 0, vz: wf ? wf.car.vel.z : 0 });
    } else if (e.type === 'wreck') {
      { const wf0 = e.isPlayer ? derby.player : derby.fighters.find((x) => x.id === e.id); if (wf0) for (const w of wf0.car.wheels) w.lost = true; }      // (a wrecked car has no wheels: its body sits down on the road)
      if (e.isPlayer && assault) { assault.penalise('wreck'); }
      if (e.isPlayer && weeval) weeval.wreck();
      particles.blast(e.x, e.y, e.z, e.isPlayer ? 2 : 1.6);
      crashDebris(e.x, e.y + 0.4, e.z, 20, e.isPlayer ? PAINTS[opts.paint][1] : rivalPaint(), 0, 0, 2.6);
      const g = track.groundAt(e.x, e.z, e.y + 0.6, groundQ);
      if (e.y - g.y < 2.5) scorch.add(e.x, g.y, e.z, g.nx, g.ny, g.nz, 3.4);
      sound.explode(e.dist);
      if (e.dist < 45) chase.impact(Math.max(0, 1 - e.dist / 45) * 22);
      { const wf = e.isPlayer ? derby.player : derby.fighters.find((x) => x.id === e.id), wv = e.isPlayer ? visual : views.get(e.id); if (wv) wheelFlyers.launch(wv, wf && wf.car.vel);   // the wheels fly off
        replayRec.event(simTime, { type: 'wreck', id: e.isPlayer ? 'p' : e.id, x: e.x, y: e.y, z: e.z, isPlayer: !!e.isPlayer, vx: wf ? wf.car.vel.x : 0, vz: wf ? wf.car.vel.z : 0 }); }
      props.shock(e.x, e.y, e.z, 8);                  // a burning car sets off drums beside it
      if (e.isPlayer) hud.setDamage(derby.player.health, e.zone);
      if (getaway) gwWreck(e);
    } else if (e.type === 'repaired') {
      if (!e.isPlayer) { views.get(e.id)?.clearDents(); replayRec.event(simTime, { type: 'clear', id: e.id }); } else { visual.clearDents(); replayRec.event(simTime, { type: 'clear', id: 'p' }); visual.setLook(1, 0); hud.setDamage(derby.player.health); }
    } else if (e.type === 'award') {
      hud.feed(`+${e.points} ${e.label}`);
      if (e.kind === 'takedown' && missiles.give()) { rocketHud(); hud.banner(`+1 rocket (${missiles.ammo})`, 900); }          // a takedown earns a rocket back, three at most
    } else if (e.type === 'honk') {
      const hf = derby.fighters.find((x) => x.id === e.id), veh = hf ? hf.vehicleId : undefined;      // (a rival bus rings its bell and a rival police car wails its siren, not a horn)
      sound.honk(e.dist, e.pitch, veh);
      if (hf) replayRec.event(simTime, { type: 'honk', x: hf.car.pos.x, y: hf.car.pos.y, z: hf.car.pos.z, pitch: e.pitch, veh });
    } else if (e.type === 'respawn' && !e.isPlayer) {
      views.get(e.id)?.clearDents(); replayRec.event(simTime, { type: 'clear', id: e.id });
    } else if (e.type === 'respawn' && getaway) {
      { const st = getaway.role === 'robber' ? getaway.L.robberStart : getaway.L.policeStart; placeCarInArena(null, rescuePose(getaway.L, st.x, st.z, derby.cars.filter((x) => x !== car))); } visual.clearDents(); replayRec.event(simTime, { type: 'clear', id: 'p' }); visual.setLook(1, 0); hud.setDamage(derby.player.health); hud.banner('Back on the beat!', 1400);
    } else if (e.type === 'respawn') {
      respawn('wreck'); visual.clearDents(); replayRec.event(simTime, { type: 'clear', id: 'p' }); visual.setLook(1, 0); hud.setDamage(derby.player.health);
      hud.banner(Number.isFinite(derby.repairsMax) ? `Repaired! ${derby.repairs} repair${derby.repairs === 1 ? '' : 's'} left` : 'Respawned - back in the race!', 1600);
    } else if (e.type === 'over' && window.__story?.active) {
      hud.banner("Wrecked - you're out of the race!", 1700); setTimeout(() => window.__story?.wrecked?.(), 1800);      // Race Day: the stage card says you're out
    } else if (e.type === 'over' && weeval) {
      weeval.wreck();                                              // (no spanners: the first wreck ends the try; the result card comes from weevalEvents)
    } else if (e.type === 'over' && assault) {
      assault.scrap(); hud.banner('Wrecked!', 1700);                // the course ends with the car scrapped (the result card shows)
    } else if (e.type === 'over') {
      const key = bestKey(track), all = derbyBest(), prev = all[key] || 0, isBest = e.score > prev;
      if (isBest) { all[key] = e.score; store.set('cr.derby', all); }
      overInfo = e.scrap
        ? { score: e.score, takedowns: e.takedowns, best: Math.max(prev, e.score), isBest, zone: derby.demolition ? 'No repairs left - the car is scrap' : 'Your car blew up', title: derby.demolition ? 'Unrepairable!' : "You're out of the race!" }
        : e.won
        ? { score: e.score, takedowns: e.takedowns, best: Math.max(prev, e.score), isBest, zone: 'Every rival wrecked', title: 'Last one standing!' }
        : { score: e.score, takedowns: e.takedowns, best: Math.max(prev, e.score), isBest, zone: `${ZONE_LABEL[e.zone]} destroyed` };
      overAt = performance.now() + 1800;
      hud.banner(e.scrap ? (derby.demolition ? 'No repairs left!' : "You're out of the race!") : e.won ? 'Last one standing!' : 'Wrecked', 1700);
    }
  }
  derby.events.length = 0;
}

// ----- how the rivals look
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const MP_DELAY = 110;      // ms: how far behind the latest report the other players' cars are drawn
function makeView(f) {
  const key = f.vehicleId ? f.hue + ':' + f.vehicleId : f.hue;
  let v = (viewPool[key] || (viewPool[key] = [])).pop();
  if (!v) { v = new CarVisual(stage.scene, car.restHeight); v.setPaint(RIVAL_LOOKS[f.hue].tint); v.hue = f.hue; v.poolKey = key; }
  if (f.vehicleId) rivalKind.set(f.id, f.vehicleId);
  v.root.visible = true; v.root.scale.setScalar(1); v.clearDents(); v.setNight(stage.night, false);
  views.set(f.id, v);
  return v;
}
// Jamboree: every rival is a different vehicle. Each kind is loaded once into a hidden "source" car that the rivals of that kind clone.
function kindSource(vid) {
  let t = kindSrc.get(vid);
  if (!t) {
    const cfg = vehicleById(vid);
    t = new CarVisual(stage.scene, new Vehicle(specForVehicle(cfg)).restHeight); t.root.visible = false;   // (this kind's own ride height, not the player's)
    t.load(cfg.url, cfg);
    kindSrc.set(vid, t);
  }
  return t;
}
/** Give a rival's view its model (a clone of the player's, or of its own kind in Jamboree). False until the model has loaded. */
function adoptView(v, hue, vid) {
  if (!vid || vid === selectedVehicle().id) return visual.loaded && v.adopt(visual, palaceRace() ? null : RIVAL_LOOKS[hue]);      // (the Palace field keeps each car's own paint)
  const src = kindSource(vid);
  if (!src.loaded) return false;
  return v.adopt(src, null);                                      // Jamboree rivals keep each vehicle's original colours
}
function trafficPool() {                                          // the ordinary cars, bus and so on that fill the town (never the police car or the robber's Dodge; a phone gets five kinds only)
  let list = VEHICLES.filter((v) => v.id !== 'police' && v.id !== 'car');
  for (let i = list.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [list[i], list[j]] = [list[j], list[i]]; }
  list = list.slice(0, device.touch ? 3 : 7);                  // (a different handful each round: every model is a download, so not all of them at once)
  return list.map((v) => ({ id: v.id, spec: specForVehicle(v), damageMul: v.damageMul, hitch: HITCH[v.id] || null }));
}
const palaceRace = () => !!(def && def.scenery === 'palacecircuit');                // Racing at the Palace: the field is picked at random from the classic racers
function jamboreePoolForRace() {                                  // (a phone or tablet gets four kinds only, so it never holds a dozen models)
  let list = palaceRace() ? VEHICLES.filter((v) => v.classic) : jamboreePool().filter((v) => v.id !== selectedVehicle().id);
  if (device.touch) { for (let i = list.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [list[i], list[j]] = [list[j], list[i]]; } list = list.slice(0, 4); }
  return list.map((v) => ({ id: v.id, spec: specForVehicle(v), damageMul: v.damageMul, hitch: HITCH[v.id] || null }));
}
function releaseView(id) {
  const v = views.get(id); if (!v) return;
  const bar = rivalBars.get(id); if (bar) { bar.el.remove(); rivalBars.delete(id); }
  v.restoreWheels(); v.root.visible = false; (viewPool[v.poolKey ?? v.hue] || (viewPool[v.poolKey ?? v.hue] = [])).push(v); views.delete(id);
}
/** Rival models that were recycled still wear the car they cloned: after you pick another car they must all be built again from the new one. */
function flushViewPool() { for (const k of Object.keys(viewPool)) { for (const v of viewPool[k]) { v.root.removeFromParent?.(); v.dispose?.(); } delete viewPool[k]; } }
function clearViews() { for (const id of [...views.keys()]) releaseView(id); for (const id of [...towViews.keys()]) dropTowView(id); }

// ----- the rivals' caravans (each in its rival's colour)
function dropTowView(id) { const tv = towViews.get(id); if (!tv) return; stage.scene.remove(tv.root); towViews.delete(id); }
function syncTowViews(a) {
  for (const f of derby.fighters) {
    if (f.isPlayer) continue;
    const van = f.car.tow;
    if (!van || f.gone) { dropTowView(f.id); continue; }
    let tv = towViews.get(f.id);
    if (!tv) { if (!caravanView.loaded) continue; tv = caravanView.cloneFor(stage.scene, RIVAL_LOOKS[f.hue]); towViews.set(f.id, tv); tv.snap(van); }
    tv.update(a);
    if (tv.wrecked && !tv._wheelsOff) wheelFlyers.launch(tv, van.vel, 0.7);                                   // a rival's wrecked caravan loses its wheels too
    const dx = tv.root.position.x - camera.position.x, dz = tv.root.position.z - camera.position.z;
    tv.root.visible = dx * dx + dz * dz < 300 * 300;
  }
  for (const id of [...towViews.keys()]) if (!derby.fighters.some((f) => f.id === id && !f.gone)) dropTowView(id);
}

// ----- a small health bar floating over each rival, so you can see who is weak (same look as the multiplayer ones)
const rivalBars = new Map();                                      // rival id -> {el, fill}
const rivalBarV = new THREE.Vector3();
function syncRivalBar(f, v) {
  let b = rivalBars.get(f.id);
  const dist = v.root.position.distanceTo(camera.position);
  if (f.wrecked || !v.root.visible || dist > 150) { if (b) b.el.style.display = 'none'; return; }
  if (!b) {
    const el = document.createElement('div'); el.className = 'mp-label ai-bar';
    const bar = document.createElement('div'); bar.className = 'mp-health';
    const fill = document.createElement('div'); fill.className = 'mp-health-fill';
    bar.appendChild(fill); el.appendChild(bar); $('mp-labels').appendChild(el);
    b = { el, fill }; rivalBars.set(f.id, b);
  }
  camera.updateMatrixWorld();                                    // the camera has moved since the last render: project with its current matrix, or the bars lag behind the cars
  rivalBarV.set(v.root.position.x, v.root.position.y + 2.3, v.root.position.z).project(camera);
  if (rivalBarV.z > 1) { b.el.style.display = 'none'; return; }
  const h = Math.max(0, Math.min(1, f.health.worst));
  b.el.style.display = ''; b.el.style.opacity = String(Math.max(0.2, 1 - dist / 150));
  b.el.style.left = (rivalBarV.x * 0.5 + 0.5) * innerWidth + 'px';
  b.el.style.top = (-rivalBarV.y * 0.5 + 0.5) * innerHeight + 'px';
  b.fill.style.width = Math.round(h * 100) + '%';
  b.fill.style.background = h > 0.5 ? '#6bd66b' : h > 0.2 ? '#e8b13a' : '#d94b3a';
}

/** Place each rival's visual at its (interpolated) physics pose. At most two new ones are built per frame. */
function syncViews(a) {
  let made = 0, adopted = 0;
  let nearSet = null;                                                       // The Oval: the few cars closest to the camera always get the full model
  if (derby.lastStanding && tier.arenaNear && !device.touch) {
    const ds = [];
    for (const f of derby.fighters) { if (f.isPlayer || f.gone) continue; const p = f.cur; ds.push([(p.x - camera.position.x) ** 2 + (p.z - camera.position.z) ** 2, f.id]); }
    ds.sort((x, y) => x[0] - y[0]); nearSet = new Set(ds.slice(0, tier.arenaNear).map((e) => e[1]));
  }
  for (const f of derby.fighters) {
    if (f.isPlayer) continue;
    let v = views.get(f.id);
    if (f.gone) { if (v) releaseView(f.id); continue; }
    if (!v) { if (made >= 2) continue; v = makeView(f); made++; }
    if (!v.loaded && adopted < 2 && adoptView(v, f.hue, f.vehicleId)) adopted++;      // a couple a frame, so the game never freezes
    const p = f.prev, c = f.cur;
    v.root.position.set(lerp(p.x, c.x, a), lerp(p.y, c.y, a), lerp(p.z, c.z, a));
    qa.set(p.qx, p.qy, p.qz, p.qw); qb.set(c.qx, c.qy, c.qz, c.qw);
    v.root.quaternion.slerpQuaternions(qa, qb, a);
    // Rivals stay full-size. Wrecks remain believable hulks instead of shrinking like toys.
    v.root.scale.setScalar(1);
    const dx = v.root.position.x - camera.position.x, dz = v.root.position.z - camera.position.z;
    const d2 = dx * dx + dz * dz;
    v.leanOnLostWheels?.();
    v.root.visible = d2 < 300 * 300;                                           // 200,000 triangles each: skip the far ones
    if (v._wheelsOff && !f.wrecked && !f.car.wheelsLost) v.restoreWheels();     // safety net: only a wreck, or a wheel knocked off, goes without wheels
    if (d2 < 60 * 60) v.setWheels(f.car);                                      // wheels steer and spin on the cars near enough to see them
    const lod = derby.lastStanding ? tier.arenaLod : tier.lodDist;                          // the arena is all in view, so far cars go to boxes sooner
    if (lod) v.setFar(!(nearSet && nearSet.has(f.id)) && d2 > (v._far ? lod * 0.7 : lod) ** 2);   // wide hysteresis stops LOD flicker near the boundary
    v.setLook(f.wrecked ? 0.1 : 1 - 0.55 * (1 - f.health.worst), f.flash);
    syncRivalBar(f, v);
  }
}

// ----- smoke and fire
const zoneLocal = { front: new V3(0, 0.45, 1.8), back: new V3(0, 0.4, -1.9), left: new V3(0.8, 0.4, 0.2), right: new V3(-0.8, 0.4, 0.2) };
const fxPos = new V3();
const fxNear = [];                                                    // damaged rivals close enough to smoke this frame, nearest first
function derbyFx(dt) {
  // Smoke costs a draw call per puff, so only the few nearest damaged rivals smoke (tier.fxCars); the rest just darken.
  fxNear.length = 0;
  for (const f of derby.fighters) {
    if (f.gone || f.isPlayer || f.wrecked) continue;
    const dx = f.car.pos.x - camera.position.x, dz = f.car.pos.z - camera.position.z, d2 = dx * dx + dz * dz;
    if (d2 < 110 * 110 && f.health.worst < 0.55) { f._fxD = d2; fxNear.push(f); }
  }
  if (fxNear.length > tier.fxCars) { fxNear.sort((a, b) => a._fxD - b._fxD); fxNear.length = tier.fxCars; }
  for (const f of derby.fighters) {
    if (f.gone) continue;
    const c = f.car;
    if (!f.isPlayer) {
      const dx = c.pos.x - camera.position.x, dz = c.pos.z - camera.position.z;
      if (dx * dx + dz * dz > 160 * 160) continue;
    }
    if (f.wrecked) {
      if (f.isPlayer || f.wreckT < DERBY.wreckLife || f.scrap) particles.burn(c.pos.x, c.pos.y, c.pos.z, c.vel.x, c.vel.z, dt, f.isPlayer ? 1 : f.scrap && f.wreckT >= DERBY.wreckLife ? 0.45 : Math.max(0.3, 1 - f.wreckT / DERBY.wreckLife));      // (a burnt-out hulk left on the track keeps burning, lower, and smoking)
      // the fire's died down, but a burnt-out hulk still smoulders - a thin trail rising up, for good
      else if (Math.random() < 1.4 * dt) particles.puff(c.pos.x + (Math.random() - 0.5) * 1.0, c.pos.y + 0.5, c.pos.z + (Math.random() - 0.5) * 1.0, 0, 0, 2.2 + Math.random() * 1.4, 3.4 + Math.random() * 2.0, 0x49454a);
      continue;
    }
    const w = f.health.worst;
    if (w >= 0.55) continue;
    if (!f.isPlayer && !fxNear.includes(f)) continue;                      // too far, or not among the nearest few smokers
    // hurt: smoke (and, when nearly dead, flames) from the weakest part
    c.toWorld(zoneLocal[f.health.worstZone], fxPos);
    const heavy = w < 0.25;
    if (Math.random() < (heavy ? 18 : 8) * dt) particles.puff(fxPos.x, fxPos.y, fxPos.z, c.vel.x, c.vel.z, heavy ? 1.9 : 1.4, 0.8 + Math.random() * 0.5, heavy ? 0x1d1b1d : 0x9d9893);
    if (heavy && Math.random() < 6 * dt) particles.flame(fxPos.x, fxPos.y, fxPos.z, c.vel.x * 0.5, 1.5, c.vel.z * 0.5);
  }
}

/** Spray off each wheel that is in a puddle (a bigger burst as it first hits the water). */
function waterSpray(c, dt) {
  if (!track.puddles || !track.puddles.length) return;
  for (let i = 0; i < 4; i++) {
    const w = c.wheels[i], wet = w.contact ? w.wet || 0 : 0, was = w._wasWet || 0;
    w._wasWet = wet;
    if (wet < 0.2 || c.speed < 2) continue;
    const p = w.contactPoint, power = Math.min(1.4, c.speed / 22);
    let ox = p.x - c.pos.x, oz = p.z - c.pos.z; const side = ox * c.ax.x + oz * c.ax.z; ox = c.ax.x * Math.sign(side || 1); oz = c.ax.z * Math.sign(side || 1);
    if (was < 0.2 && c.speed > 7) particles.splashBurst(p.x, p.y, p.z, c.vel.x, c.vel.z, power, ox, oz);
    if (Math.random() < Math.min(1, 55 * dt * (0.3 + power))) particles.splash(p.x, p.y, p.z, c.vel.x, c.vel.z, power * wet, ox, oz);
  }
}

const boostLocal = new V3(), boostPos = new THREE.Vector3();
function effects(dt) {
  for (let i = 0; i < 4; i++) {
    const w = car.wheels[i];
    if (w.contact && w.skid > 0.3) {
      skid.add(i, w.contactPoint, w.normal, car.vel);
      if (w.skid > 0.55 && Math.random() < 14 * dt) particles.puff(w.contactPoint.x, w.contactPoint.y, w.contactPoint.z, car.vel.x, car.vel.z, 1.2 + w.skid);
    } else skid.lift(i);
  }
  waterSpray(car, dt);
  if (derby.enabled) for (const f of derby.fighters) { if (f.isPlayer || f.gone || f.wrecked) continue; const dx = f.car.pos.x - camera.position.x, dz = f.car.pos.z - camera.position.z; if (dx * dx + dz * dz < 80 * 80) waterSpray(f.car, dt); }
  if (car.boosting) {
    // flames from twin exhausts under the rear bumper
    const n = Math.random() < 0.5 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 0.45 : -0.45;
      car.toWorld(boostLocal.set(side, -0.32, -2.5 - Math.random() * 0.15), boostPos);
      particles.flame(boostPos.x, boostPos.y, boostPos.z, car.vel.x - car.az.x * 9, car.vel.y - car.az.y * 9, car.vel.z - car.az.z * 9);
    }
  }
  if (car.scraping && wallSpot && simTime - wallSpot.t < 0.4 && Math.random() < 40 * dt) particles.spark(wallSpot.x, wallSpot.y, wallSpot.z, car.vel.x * 0.2, 1.5, car.vel.z * 0.2);
  if (derby.enabled) for (const f of derby.fighters) {                              // a wheel that has come off: the hub scrapes along the road and throws sparks
    const c = f.car; if (!c.wheelsLost || c.speed < 1) continue;                        // (slow shoves in a derby count: the hub still grinds)
    const rate = Math.min(40, 8 + c.speed * 3);
    for (const w of c.wheels) {
      if (!w.lost || Math.random() >= dt * rate) continue;
      const px = w.contact ? w.contactPoint.x : w.mount.x, py = w.contact ? w.contactPoint.y : w.mount.y - 0.3, pz = w.contact ? w.contactPoint.z : w.mount.z;      // (a hub bouncing just off the road still sparks)
      particles.spark(px, py + 0.05, pz, c.vel.x * 0.3 + (Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, c.vel.z * 0.3 + (Math.random() - 0.5) * 4);
    }
  }
  particles.update(dt); debris.update(dt, debrisGround); wheelFlyers.update(dt, debrisGround);
}

// ------------------------------------------------------------------- replay
// While you drive, a quiet recorder notes where every car is about 20 times a second (see replay.js); "Replay" plays it back from TV cameras.
const replayRec = new ReplayRecorder({ maxSeconds: tierName === 'low' ? 90 : 240 });
const rpEnts = [];                                                 // reused every note, so recording makes no garbage
function rpEnt(i) { return rpEnts[i] || (rpEnts[i] = { id: 0, hue: 0, isPlayer: false, x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, steer: 0, spin: [0, 0, 0, 0], health: 1, wrecked: false, van: null, rpm: 0, thr: 0, skid: 0, boost: false, cop: false, _van: new Array(9).fill(0) }); }
function rpFill(e, id, hue, isPlayer, c, health, wrecked) {
  e.rpm = c.rpm; e.thr = c.thr; e.boost = (c.boosting ? 1 : 0) + (c.scraping ? 2 : 0);          // (bit 2: scraping along a wall)
  const brakeSkid = c.gear > 0 && c.onGround && c.speed > 4 ? (c.brk || 0) * Math.min(1, Math.max(0, (c.speed - 4) / 12)) : 0;     // the same braking squeal the live sound makes
  e.skid = Math.max(Math.min(1, c.skidLevel || 0), brakeSkid * 0.72);
  e.id = id; e.hue = hue; e.isPlayer = isPlayer; e.x = c.pos.x; e.y = c.pos.y; e.z = c.pos.z;
  e.qx = c.rot.x; e.qy = c.rot.y; e.qz = c.rot.z; e.qw = c.rot.w; e.steer = c.steerAngle || 0;
  for (let i = 0; i < 4; i++) e.spin[i] = c.wheels[i].spin; e.health = health; e.wrecked = wrecked;
  const v = c.tow;
  if (v) { const a = e._van; a[0] = v.axle.x; a[1] = v.axle.y; a[2] = v.axle.z; a[3] = v.yaw; a[4] = v.pitch; a[5] = v.roll; a[6] = v.spin; a[7] = v.sway; a[8] = v.health / v.spec.hp; e.van = a; } else e.van = null;
}
function rpFillRemote(e, id, p, dt) {                                // another player's car in a multiplayer race, as it is drawn on our screen
  const r = p.view.root, s = p.cur;
  e.id = id; e.hue = p.hue || 0; e.isPlayer = false; e.x = r.position.x; e.y = r.position.y; e.z = r.position.z;
  e.qx = r.quaternion.x; e.qy = r.quaternion.y; e.qz = r.quaternion.z; e.qw = r.quaternion.w;
  e.steer = +s.steer || 0; p._rpSpin = ((p._rpSpin || 0) + Math.hypot(+s.vx || 0, +s.vz || 0) * dt / 0.33) % 6283;      // (the wheels turn at the speed it was going)
  for (let i = 0; i < 4; i++) e.spin[i] = p._rpSpin;
  e.health = Math.max(0, Math.min(1, s.health ?? 1)); e.wrecked = s.alive === false || (s.health ?? 1) <= 0; e.van = null; e.rpm = 0; e.thr = 0; e.skid = 0; e.boost = 0;
}
function recordReplay() {
  if (paused || frozen || simTime - replayRec.lastT < 0.049) return;
  if (net) {                                                       // multiplayer: you and everyone you can see (so the podium can offer a replay)
    const dt = Math.max(0.02, simTime - replayRec.lastT);
    let k = 0;
    rpFill(rpEnt(k++), 'p', 0, true, car, 1, !!life.dead);
    for (const [id, p] of remotePlayers) if (p.view && p.cur && p.view.loaded) rpFillRemote(rpEnt(k++), 'm' + id, p, dt);
    rpEnts.length = k;
    replayRec.record(simTime, rpEnts);
    return;
  }
  let n = 0;
  { const pe = rpEnt(n++); rpFill(pe, 'p', 0, true, car, derby.damageEnabled ? derby.player.health.worst : 1, !!(derby.enabled && derby.player.wrecked)); pe.cop = !!(getaway && getaway.role === 'police'); }
  if (derby.enabled) for (const f of derby.fighters) { if (f.isPlayer || f.gone) continue; const fe = rpEnt(n++); rpFill(fe, f.id, f.hue, false, f.car, f.health.worst, !!f.wrecked); fe.cop = !!(getaway && f.cop); }
  rpEnts.length = n;
  let rolls; if (track.rollers && track.rollers.length) { rolls = new Float32Array(track.rollers.length * 5); track.rollers.forEach((b, i) => { rolls.set([b.x, b.y, b.z, b.ang || 0, b.state === 'roll' ? 1 : b.state === 'wait' ? 0 : 2], i * 5); }); }
  let bars; if (props.barrels.length) {                                                    // every barrel (standing or gone, where, turned how, fuse): the replay puts them back as they were, blasts and all
    const nb = props.barrels.length, a = rpBarNow.length === nb * 9 ? rpBarNow : (rpBarNow = new Float32Array(nb * 9));
    for (let i = 0; i < nb; i++) { const b = props.barrels[i], o = i * 9; a[o] = b.alive ? 1 : 0; a[o + 1] = b.alive && b.fuse >= 0 ? b.fuse : -1; a[o + 2] = b.pos.x; a[o + 3] = b.pos.y; a[o + 4] = b.pos.z; a[o + 5] = b.q.x; a[o + 6] = b.q.y; a[o + 7] = b.q.z; a[o + 8] = b.q.w; }
    let same = rpBarLast && rpBarLast.length === a.length; if (same) for (let i = 0; i < a.length; i++) if (a[i] !== rpBarLast[i]) { same = false; break; }
    bars = same ? rpBarLast : (rpBarLast = a.slice());
  }
  let scrap; { let n = 0; for (const p of props.bits) if (p.life > 0) n++; if (n) { scrap = new Float32Array(n * 12); let o = 0; props.bits.forEach((p, i) => { if (p.life <= 0) return; scrap.set([i, p.pos.x, p.pos.y, p.pos.z, p.q.x, p.q.y, p.q.z, p.q.w, p.life, p.sx, p.sy, p.sz], o); o += 12; }); } }
  replayRec.record(simTime, rpEnts, assault ? assault.t : undefined, !!(getaway && getaway.game.alarm && !getaway.game.over), rolls, bars, firePits.pits.length ? firePits.t : undefined, scrap, rocketNotes());          // (Apple Crumple: and where its hammers and spinners were)
}
let rpBarNow = new Float32Array(0), rpBarLast = null;          // (the barrels as last noted: a note that has not changed reuses it)
const replayDof = new ReplayDof(renderer);
// Sounds in the replay: knocks and landings, the van's knocks, barrels, honks. A knock the live game reports twice (derby and car) is logged once.
let rpHitT = -9, rpHitX = 0, rpHitZ = 0;
function recHit(x, y, z, speed, kind) {
  if (speed <= 4) return;
  if (simTime - rpHitT < 0.15 && Math.hypot(x - rpHitX, z - rpHitZ) < 4) return;
  rpHitT = simTime; rpHitX = x; rpHitZ = z;
  replayRec.event(simTime, { type: 'hit', x, y, z, speed, kind });
}
let rpAdopt = 0, rpFrame = -1, replayMode = null;
const replay = () => replayMode || (replayMode = createReplayMode({
  $, canvas, rec: replayRec, sound, camera, chase, get visual() { return visual; }, caravanView, views, derby, tier, particles, debris, wheelFlyers, arenaInfo,
  getTrack: () => track, clearView: (c, t) => stage.clearView(c, t), showAllBuildings: () => stage.showAllBuildings(), inNet: () => !!net, setMode, setPaused, toast, debrisGround,
  viewFor(ent) {                                                    // the model that shows this car in the replay (rivals that have gone are brought back)
    if (ent.isPlayer) return visual;
    let v = views.get(ent.id);
    if (!v) v = makeView({ id: ent.id, hue: ent.hue, vehicleId: rivalKind.get(ent.id) });
    if (rpFrame !== frameNo) { rpFrame = frameNo; rpAdopt = 0; }
    if (!v.loaded && rpAdopt < 2 && adoptView(v, ent.hue, rivalKind.get(ent.id))) rpAdopt++;
    return v;
  },
  towFor(ent) { let tv = towViews.get(ent.id); if (!tv && caravanView.loaded) { tv = caravanView.cloneFor(stage.scene, RIVAL_LOOKS[ent.hue]); towViews.set(ent.id, tv); } return tv || null; },
  dropTow: (id) => dropTowView(id),
  releaseView,
  fx: {                                                            // (a TV mix: a knock is heard at a third of its real distance, so far-off crashes are not lost)
    hit(e) {
      const dist = 0.33 * Math.hypot(e.x - camera.position.x, e.y - camera.position.y, e.z - camera.position.z);
      sound.hit(e.speed, e.kind === 'wall' ? 'wall' : e.kind === 'ground' ? 'ground' : 'car', dist);
      const n = Math.min(10, 2 + e.speed * 0.5);
      for (let i = 0; i < n; i++) particles.spark(e.x, e.y, e.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6);
      if (e.speed > 4 && dist < 23) crashDebris(e.x, e.y, e.z, e.speed, rivalPaint());          // (the shards and glass of a knock, as in the race)
    },
    wreck(e) {
      const dist = 0.33 * Math.hypot(e.x - camera.position.x, e.y - camera.position.y, e.z - camera.position.z);
      particles.blast(e.x, e.y, e.z, e.isPlayer ? 2 : 1.6);
      crashDebris(e.x, e.y + 0.4, e.z, 20, e.isPlayer ? PAINTS[opts.paint][1] : rivalPaint(), 0, 0, 2.6);
      sound.explode(dist);
    },
    cars(ents, R, dt) { replayCarFx(ents, R, dt); },
    prop(e) {                                                       // barrels going off, drums clanging
      const dist = 0.33 * Math.hypot(e.x - camera.position.x, e.y - camera.position.y, e.z - camera.position.z);
      if (e.kind === 'blast') { particles.blast(e.x, e.y, e.z); sound.explode(dist); }
      else if (e.kind === 'clang') sound.clang(e.speed || 6, dist);
      else if (e.kind === 'rocket') sound.rocket(dist);
    },
    honk(e) {
      const dist = 0.33 * Math.hypot(e.x - camera.position.x, e.y - camera.position.y, e.z - camera.position.z);
      sound.honk(dist, e.pitch || 1, e.veh);
    },
  },
  resyncLive() {                                                    // back to the real race: the pictures jump straight to where the cars really are
    replayPropsDone(); replayRocketsDone();
    if (car.tow) { caravanView.visible = true; caravanView.snap(car.tow); } else { caravanView.visible = false; caravanView.capture(null); }
    for (const f of derby.fighters) { if (f.isPlayer || !f.car.tow) continue; towViews.get(f.id)?.snap(f.car.tow); }
    chase.snap();
  },
}));
// The barrels and fire pits in a replay: where they were at that moment of the race (they are noted with the cars). The real ones are put back when the replay ends.
let rpSaved = null;
function replayTrackProps(R) {
  if (!R.player) return;
  if (!rpSaved) { skid.replay.begin(); scorch.replay.begin(); rpSaved = { t: firePits.t, bits: props.bits.map((p) => ({ life: p.life, rest: p.rest, px: p.pos.x, py: p.pos.y, pz: p.pos.z, qx: p.q.x, qy: p.q.y, qz: p.q.z, qw: p.q.w, sx: p.sx, sy: p.sy, sz: p.sz })), barrels: props.barrels.map((b) => ({ alive: b.alive, asleep: b.asleep, fuse: b.fuse, px: b.pos.x, py: b.pos.y, pz: b.pos.z, qx: b.q.x, qy: b.q.y, qz: b.q.z, qw: b.q.w })) }; }
  skid.replay.show(R.t); scorch.replay.show(R.t);
  replayBits(R); replayRockets(R);
  const pc = R.player.pitClockAt(R.t); if (pc != null) firePits.t = pc;
  const bs = R.player.barrelsAt(R.t); if (!bs) return;
  const { A, B, k } = bs, n = Math.min(props.barrels.length, A.length / 9);
  for (let i = 0; i < n; i++) {
    const b = props.barrels[i], o = i * 9, alive = A[o] === 1;
    b.alive = alive; b.asleep = false; b.fuse = alive ? A[o + 1] : -1;
    if (!alive) continue;
    const bo = B[o] === 1 ? B : A, kk = bo === B ? k : 0, m = (j) => A[o + j] + (bo[o + j] - A[o + j]) * kk;
    b.pos.x = m(2); b.pos.y = m(3); b.pos.z = m(4);
    let qx = A[o + 5], qy = A[o + 6], qz = A[o + 7], qw = A[o + 8], bx = bo[o + 5], by = bo[o + 6], bz = bo[o + 7], bw = bo[o + 8];
    if (qx * bx + qy * by + qz * bz + qw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
    qx += (bx - qx) * kk; qy += (by - qy) * kk; qz += (bz - qz) * kk; qw += (bw - qw) * kk;
    const l = Math.hypot(qx, qy, qz, qw) || 1; b.q.x = qx / l; b.q.y = qy / l; b.q.z = qz / l; b.q.w = qw / l;
  }
}
function replayBits(R) {                                         // the scrap that flew off blown barrels, as it flew
  for (const p of props.bits) p.life = 0;
  const bs = R.player.bitsAt(R.t); if (!bs) return;
  const { A, B, k } = bs, at = new Map(); for (let o = 0; o < B.length; o += 12) at.set(B[o], o);
  for (let o = 0; o < A.length; o += 12) {
    const p = props.bits[A[o]], ob = at.get(A[o]), bo = ob !== undefined && k > 0 ? B : A, q = ob !== undefined && k > 0 ? ob : o, kk = bo === B ? k : 0, m = (j) => A[o + j] + (bo[q + j] - A[o + j]) * kk;
    if (!p) continue;
    p.pos.x = m(1); p.pos.y = m(2); p.pos.z = m(3); p.q.x = m(4); p.q.y = m(5); p.q.z = m(6); p.q.w = m(7); p.life = m(8); p.sx = A[o + 9]; p.sy = A[o + 10]; p.sz = A[o + 11];
  }
}
function replayPropsDone() {                                     // the replay is over: the barrels and pits go back to how the race left them
  if (!rpSaved) return;
  firePits.t = rpSaved.t;
  rpSaved.barrels.forEach((s, i) => { const b = props.barrels[i]; if (!b) return; b.alive = s.alive; b.asleep = s.asleep; b.fuse = s.fuse; b.pos.x = s.px; b.pos.y = s.py; b.pos.z = s.pz; b.q.x = s.qx; b.q.y = s.qy; b.q.z = s.qz; b.q.w = s.qw; });
  rpSaved.bits.forEach((s2, i) => { const p = props.bits[i]; p.life = s2.life; p.rest = s2.rest; p.pos.x = s2.px; p.pos.y = s2.py; p.pos.z = s2.pz; p.q.x = s2.qx; p.q.y = s2.qy; p.q.z = s2.qz; p.q.w = s2.qw; p.sx = s2.sx; p.sy = s2.sy; p.sz = s2.sz; });
  skid.replay.end(); scorch.replay.end();
  rpSaved = null; propsView.update(props, true);
}
// What the cars give off in the race, played again from the notes of each car: fire and smoke from wrecks and hurt cars, tyre smoke, boost flames, sparks from a car scraping or running on a bare hub.
const rpFxPrev = new Map(), rpFxQ = new THREE.Quaternion(), rpFxV = new THREE.Vector3();
function replayCarFx(ents, R, dt) {
  if (!(dt > 0)) return;
  const at = (e, x, y, z) => { rpFxQ.set(e.qx, e.qy, e.qz, e.qw); return rpFxV.set(x, y, z).applyQuaternion(rpFxQ).add({ x: e.x, y: e.y, z: e.z }); };
  for (const e of ents) {
    const pv = rpFxPrev.get(e.id), span = pv ? R.t - pv.t : 0;
    let vx = 0, vy = 0, vz = 0; if (pv && span > 0.001 && span < 0.5) { vx = (e.x - pv.x) / span; vy = (e.y - pv.y) / span; vz = (e.z - pv.z) / span; }
    if (pv) { pv.x = e.x; pv.y = e.y; pv.z = e.z; pv.t = R.t; } else rpFxPrev.set(e.id, { x: e.x, y: e.y, z: e.z, t: R.t });
    const cam = camera.position, dx = e.x - cam.x, dz = e.z - cam.z;
    if (dx * dx + dz * dz > 160 * 160) continue;
    const v = e.isPlayer ? visual : views.get(e.id), speed = Math.hypot(vx, vz), fwd = at(e, 0, 0, 1);
    const fx0 = fwd.x - e.x, fy0 = fwd.y - e.y, fz0 = fwd.z - e.z;
    if (e.wrecked) {
      const age = v && v._rpWreckT != null ? R.t - v._rpWreckT : 0;
      if (e.isPlayer || age < DERBY.wreckLife) particles.burn(e.x, e.y, e.z, vx, vz, dt, e.isPlayer ? 1 : Math.max(0.3, 1 - age / DERBY.wreckLife));
      else if (Math.random() < 1.4 * dt) particles.puff(e.x + (Math.random() - 0.5), e.y + 0.5, e.z + (Math.random() - 0.5), 0, 0, 2.2 + Math.random() * 1.4, 3.4 + Math.random() * 2, 0x49454a);
      continue;
    }
    if (e.health < 0.55) {                                                          // hurt: smoke (and flames when nearly dead) from the front
      const p = at(e, 0, 0.55, 1.3), heavy = e.health < 0.25;
      if (Math.random() < (heavy ? 18 : 8) * dt) particles.puff(p.x, p.y, p.z, vx, vz, heavy ? 1.9 : 1.4, 0.8 + Math.random() * 0.5, heavy ? 0x1d1b1d : 0x9d9893);
      if (heavy && Math.random() < 6 * dt) particles.flame(p.x, p.y, p.z, vx * 0.5, 1.5, vz * 0.5);
    }
    if (e.skid > 0.55 && speed > 3) for (const sx of [-0.8, 0.8]) if (Math.random() < 14 * dt) { const p = at(e, sx, -0.25, -1.2); particles.puff(p.x, p.y, p.z, vx, vz, 1.2 + e.skid); }
    if (e.boost) for (let i = 0, n = Math.random() < 0.5 ? 2 : 3; i < n; i++) { const p = at(e, i % 2 ? 0.45 : -0.45, -0.32, -2.5 - Math.random() * 0.15); particles.flame(p.x, p.y, p.z, vx - fx0 * 9, vy - fy0 * 9, vz - fz0 * 9); }
    if (e.scrape && speed > 3 && Math.random() < 40 * dt) { const p = at(e, (Math.random() < 0.5 ? -1 : 1) * 0.9, -0.2, 0); particles.spark(p.x, p.y, p.z, vx * 0.2, 1.5, vz * 0.2); }
    if (v && v._rpLost && speed > 1 && Math.random() < dt * Math.min(40, 8 + speed * 3)) { const p = at(e, 0.8, -0.4, 1.2); particles.spark(p.x, p.y + 0.05, p.z, vx * 0.3 + (Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, vz * 0.3 + (Math.random() - 0.5) * 4); }
  }
}
function startReplay() {
  if (mode !== 'drive') return false;
  if (net && !podiumReplay) return false;                                   // (in a multiplayer room the replay is only offered from the podium)
  hornVoice?.stop?.(); hornVoice = null;
  for (const p of remotePlayers.values()) if (p.view) p.view.root.visible = false;     // (the replay draws the other cars itself)
  if (!replay().enter()) { toast('Nothing to replay yet - drive for a few seconds first.'); return false; }
  return true;
}
let podiumReplay = false;                                                  // the replay was asked for on the multiplayer podium: show the podium again afterwards
window.addEventListener('carracer-podium-replay', () => { podiumReplay = true; if (!startReplay()) { podiumReplay = false; reshowPodium(); } });

// -------------------------------------------------------------------- frame
function frame(now) {
  requestAnimationFrame(frame);
  pollWait(now);
  const rawDt = (now - last) / 1000;
  const dt = Math.min(0.05, rawDt); last = now;
  fps += (1 / Math.max(dt, 1e-4) - fps) * 0.05;
  frameNo++;
  if (perf) renderer.info.reset();
  if (mode === 'drive' && !paused) adaptFeed(rawDt); else adapt.reset();
  const w = innerWidth, h = innerHeight;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  if (!track) { renderer.render(stage.scene, camera); return; }

  if (mode === 'replay') {
    // one picture of the replay (the same way every time: the extra frames of a quick film must be drawn exactly like the first, or the sky flickers)
    const drawReplayFrame = (dtStep) => {
      const f = replay().frame(dtStep);
      if (replay().state.skip && replay().state.realtime) return;          // a film with sound is made at real speed: a screen frame that is not a film frame is not drawn at all, which leaves the page free to keep the sound unbroken
      replayTrackProps(replay().state);
      propsView.update(props, true); firePitView.update(firePits);
      if (f) drawPos.set(f.x, f.y, f.z);
      stage.update(drawPos, camera.position); stage.updateRollers(replay().state.player?.rollersAt(replay().state.t));
      if (weeval || stage.weevalView) weevalReplayBoxes(replay().state);
      if (assault) { const at = replay().state.player?.hazardAt(replay().state.t); if (at != null) stage.updateAssault(Object.assign(Object.create(assault), { t: at })); }      // the hammers, spinners, rocks and presses move as they did in the run
      // cinematic depth of field: High tier on desktop only, and only while the replay is open (see replayDof.js)
      const dofCam = replay().state.camMode, dofOk = (tierName === 'high' || tierName === 'medium') && !device.touch && adapt.scale >= 0.8 && dofCam === 'TV';      // (only the trackside TV camera gets the blur; the chase, top and every other view stay sharp)
      if (dofOk) {
        if (!replayDof.on) replayDof.enable(tierName === 'high' ? 4 : 2);
        replayDof.render(stage.scene, camera, f ? camera.position.distanceTo(drawPos) : 20, tierName === 'high' ? 1.4 : 1.1);
      } else { if (replayDof.on) replayDof.disable(); renderer.render(stage.scene, camera); }
      replay().afterRender();
    };
    drawReplayFrame(dt);
    // Quick film: no need to wait for real time, so wind on several extra frames each tick
    if (replay().turbo()) {
      const t0 = performance.now();
      while (replay().turbo() && performance.now() - t0 < 12) {
        drawReplayFrame(1 / 30);
        if (replay().state.held || replay().state.skip) break;      // the encoder is behind: let it catch up before drawing more
      }
    }
    perfUpdate(now);
    return;
  }
  if (replayDof.on) replayDof.disable();
  if (mode === 'drive') {
    stepPhysics(dt);
    recordReplay();
    const a = acc / DT;
    drawPos.copy(prevPos).lerp(curPos, a); drawQ.copy(prevQ).slerp(curQ, a);
    velV.set(car.vel.x, car.vel.y, car.vel.z);
    chase.bonnet = visual.loaded ? visual.bonnetCam : null;
    chase.boosting = car.boosting; chase.towLen = car.tow ? car.tow.spec.length : 0;
    const spec = net && life.out ? mpSpecStep(0) : null;                                        // knocked out of a derby: the camera follows a player who is still in
    if (spec) { mpSpecP.copy(spec.view.root.position); mpSpecQ.copy(spec.view.root.quaternion); mpSpecV.set(+spec.cur.vx || 0, +spec.cur.vy || 0, +spec.cur.vz || 0); chase.update(dt, mpSpecP, mpSpecQ, mpSpecV, track); }
    else chase.update(dt, drawPos, drawQ, velV, track);
    mpSpecLabel(spec);
    if (!paused) effects(dt);
    hud.update(car, { lap: race.laps, time: race.lapStart != null ? simTime - race.lapStart : null, best: race.best,

      maxLap: net ? mpRaceLaps() : null, finished: mpFinished });
    if (assault) assaultHudUpdate(assault);
    if (weeval) weevalHudUpdate(weeval, opts.kmh, car.fwdSpeed);
    if (derby.damageEnabled) {
      hud.setScore(derby.score, derby.takedowns, derby.alive);
      hud.setRepairs(derby.repairs, derby.repairsMax);
      hud.setDamage(derby.player.health);
      if (!paused) derbyFx(dt);
      visual.setLook(derby.player.wrecked ? 0.3 : 1 - 0.5 * (1 - derby.player.health.worst), derby.player.flash);
      mapDots.length = 0;
      for (const f of derby.fighters) if (!f.isPlayer && !f.gone) mapDots.push({ x: f.car.pos.x, z: f.car.pos.z, wreck: f.wrecked });
      if (overAt && performance.now() > overAt) { overAt = 0; hud.showGameOver(overInfo); }
    }
    if (getaway) getawayFrame(); else hud.drawMap(car, derby.enabled ? mapDots : null);
    sound.update(car, paused ? 0 : throttleNow, !paused && !derby.over && !car.engineOff);
    rocketFrame(dt);
    if (!net) sound.rivalEngines(derby.fighters.filter((f) => !f.isPlayer && !f.gone && !f.wrecked && f.car).map((f, i) => ({ key: f.car, id: f.vehicleId, x: f.car.pos.x, z: f.car.pos.z, rpm: f.car.rpm })), car.pos.x, car.pos.z, paused || derby.over ? 0 : 1, dt);          // (the nearest few rivals are heard as they come close)
    if (!$('debug').hidden) debugText();
    if (net) {
      if (life.respawnDue(simTime)) { respawn(); mpClearDents(); hud.banner('Respawned - back in the race!', 1600); }   // same lap, on the road, protected for a moment
      visual.setLook(life.dead ? 0.15 : 1, 0);                                                       // your own wreck goes dark, as it does on everyone else's screen
      net.sendState({ x: car.pos.x, y: car.pos.y, z: car.pos.z, qx: car.rot.x, qy: car.rot.y, qz: car.rot.z, qw: car.rot.w,
        vx: car.vel.x, vy: car.vel.y, vz: car.vel.z, steer: car.steerAngle, health: life.health, ts: performance.now(),
        van: car.tow ? mpVanState(car.tow) : null,
        out: life.out, alive: !(derby.enabled && derby.player && derby.player.wrecked) && !life.dead });
      mpSyncRemote();
    }
  } else {
    drawPos.copy(curPos); drawQ.copy(curQ);
    if (mode === 'menu') {
      orbit += dt * 0.105;
      const f = weeval ? { x: weeval.L.lipX + weeval.L.gap / 2, y: weeval.L.lipY, z: weeval.L.cz || 0 } : track.frameAt(0), R = weeval ? 110 : 46;      // (the bus jump is watched from the middle of the gap)
      camera.position.set(f.x + Math.cos(orbit) * R, f.y + 16 + Math.sin(orbit * 0.7) * 3, f.z + Math.sin(orbit) * R);
      camera.lookAt(f.x, f.y + 1.2, f.z); camera.fov = 52; camera.updateProjectionMatrix();
      chase.snap();
    }
    sound.update(car, 0, false);
  }
  visual.setNight(stage.night, true);
  visual.root.position.copy(drawPos); visual.root.quaternion.copy(drawQ); visual.leanOnLostWheels?.();
  if (visual._wheelsOff && !(derby.enabled && derby.player?.wrecked) && !(net && life.dead) && !(derby.enabled && car.wheelsLost)) visual.restoreWheels();   // safety net: a car that is not wrecked always has its wheels on
  visual.setWheels(car);
  if (car.tow) { car.tow.track = track; caravanView.update(mode === 'drive' ? acc / DT : 1); }
  vanHud(car.tow);
  if (derby.enabled || views.size) { syncViews(mode === 'drive' ? acc / DT : 1); syncTowViews(mode === 'drive' ? acc / DT : 1); }
  propsView.update(props); firePitView.update(firePits);
  stage.update(drawPos, camera.position); stage.updateRollers(); stage.updateAssault(assault); if (weeval || stage.weevalView) { const hit = stage.updateWeeval(1 / 60, weeval, car, derby.enabled ? derby.cars.filter((c) => c !== car) : undefined); if (hit) { car.vel.scale(Math.max(0.45, 1 - hit * 0.011)); if (performance.now() - (weevalBoxSnd || 0) > 140) { weevalBoxSnd = performance.now(); sound.clang?.(3, 0); } } } stage.updateGetaway(getaway?.game, 1 / 60, getaway?.role);
  renderer.render(stage.scene, camera);
  if (mode === 'drive' && mirror.on && !$('hud').hidden) renderMirror();
  perfUpdate(now);
}

function debugText() {
  const w = car.wheels;
  $('debug').textContent =
    `fps ${fps.toFixed(0)}  speed ${(car.speed * 3.6).toFixed(0)} km/h  gear ${car.gear}  rpm ${car.rpm.toFixed(0)}\n` +
    `slip body ${(car.sideSlip * 57.3).toFixed(1)} deg  steer ${(car.steerAngle * 57.3).toFixed(1)} deg  assist ${(car.assistAngle * 57.3).toFixed(1)}\n` +
    `wheel load  ${w.map((x) => x.load.toFixed(0).padStart(5)).join(' ')}\n` +
    `wheel slip  ${w.map((x) => (x.slipAngle * 57.3).toFixed(0).padStart(5)).join(' ')}\n` +
    `lap ${race.laps} progress ${race.unwrapped.toFixed(0)} / ${track.length.toFixed(0)} m` +
    (getaway ? `\nGETAWAY engineOff ${car.engineOff} crank ${car.crank.toFixed(2)} throttle ${car.thr.toFixed(2)} hp ${gwPct(derby.player)} out ${getaway.out.length} over ${getaway.game.over} paused ${paused} frozen ${frozen} wrecked ${derby.player?.wrecked}` : '');
}

// --------------------------------------------------------------------- modes
/** P: hold the whole race still (single player only; in multiplayer everyone else keeps going). */
function setPaused(v) {
  paused = !!v; $('pause-card').hidden = !paused;
  const pb = document.querySelector('#controls [data-act="pause"]'); if (pb) pb.lastChild.textContent = paused ? ' Resume' : ' Pause';
  if (paused) { hornVoice?.stop?.(); hornVoice = null; sound.update(car, 0, false); }
}
$('pause-card').addEventListener('click', () => setPaused(false));   // (on a phone: tap the card to carry on)
/** X: stuck? Blow your car up. With rivals it is a proper wreck (the race puts you back on the road); alone, a fireball and then back on the road. */
// ------------------------------------------------------------ rockets (L): three a game, straight ahead, blows up any vehicle it hits (as though that driver had pressed X)
const missiles = new Missiles();
const rocketGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.5, 8), rocketMat = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, emissive: 0x552200, roughness: 0.5, metalness: 0.4 });
const rocketNoseGeo = new THREE.ConeGeometry(0.11, 0.4, 8), rocketNoseMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.5 });
const rocketUp = new THREE.Vector3(0, 1, 0), rocketDir = new THREE.Vector3();
const rocketsAllowed = () => mode === 'drive' && !net && !getaway && !assault && !weeval && !paused && !derby.over && !(derby.enabled && derby.player?.wrecked);
function rocketHud() { const el = $('lap-rockets'); if (!el) return; const on = !net && !getaway && !assault && !weeval; el.hidden = !on; el.textContent = `Rockets: ${missiles.ammo}  (L)`; }
function rocketsReset() { for (const s of missiles.shots) if (s.mesh) stage.scene.remove(s.mesh); missiles.reset(); rocketHud(); }
function fireRocket() {
  if (!rocketsAllowed()) return;
  if (missiles.ammo <= 0) { hud.banner('No rockets left!', 900); return; }
  const f = new THREE.Vector3(car.az.x, car.az.y, car.az.z).normalize();
  if (!missiles.fire({ x: car.pos.x, y: car.pos.y, z: car.pos.z }, f)) return;
  const g = new THREE.Group(), body = new THREE.Mesh(rocketGeo, rocketMat), nose = new THREE.Mesh(rocketNoseGeo, rocketNoseMat); nose.position.y = 0.95; g.add(body, nose);
  stage.scene.add(g); missiles.shots[missiles.shots.length - 1].mesh = g; sound.rocket(0); replayRec.event(simTime, { type: 'prop', kind: 'rocket', x: car.pos.x, y: car.pos.y, z: car.pos.z }); rocketHud(); hud.banner(`Rocket away! ${missiles.ammo} left`, 800);
}
function rocketNotes() {                                                                    // the rockets in flight, for the replay's notes (6 numbers each)
  const n = missiles.shots.length; if (!n) return undefined;
  const a = new Float32Array(n * 6); missiles.shots.forEach((s, i) => a.set([s.x, s.y, s.z, s.dx, s.dy, s.dz], i * 6)); return a;
}
const replayRocketMeshes = [];
function replayRockets(R) {                                                                 // the replay draws the rockets where they were, with their flame and smoke
  const rk = R.player.rocketsAt(R.t), A = rk ? rk.A : null, n = A ? A.length / 6 : 0;
  while (replayRocketMeshes.length < n) { const g = new THREE.Group(), b = new THREE.Mesh(rocketGeo, rocketMat), c = new THREE.Mesh(rocketNoseGeo, rocketNoseMat); c.position.y = 0.95; g.add(b, c); stage.scene.add(g); replayRocketMeshes.push(g); }
  replayRocketMeshes.forEach((g, i) => {
    g.visible = i < n; if (i >= n) return;
    const o = i * 6, m = (j) => A[o + j] + (rk.B[o + j] - A[o + j]) * rk.k;
    g.position.set(m(0), m(1), m(2)); g.quaternion.setFromUnitVectors(rocketUp, rocketDir.set(m(3), m(4), m(5)).normalize());
    particles.flame(m(0) - m(3) * 1.1, m(1) - m(4) * 1.1, m(2) - m(5) * 1.1, 0, 0, 0); particles.puff(m(0) - m(3) * 1.6, m(1) - m(4) * 1.6, m(2) - m(5) * 1.6, 0, 0, 1.1);
  });
}
function replayRocketsDone() { for (const g of replayRocketMeshes) g.visible = false; }
function rocketFrame(dt) {
  if (!missiles.shots.length) return;
  const targets = derby.fighters.filter((f) => !f.isPlayer && !f.gone && !f.wrecked && f.car).map((f) => ({ key: f, x: f.car.pos.x, y: f.car.pos.y + 0.6, z: f.car.pos.z }));
  const done = missiles.update(paused ? 0 : dt, targets);
  for (const s of missiles.shots) {
    const g = s.mesh; if (!g) continue;
    g.position.set(s.x, s.y, s.z); g.quaternion.setFromUnitVectors(rocketUp, rocketDir.set(s.dx, s.dy, s.dz));
    particles.flame(s.x - s.dx * 1.1, s.y - s.dy * 1.1, s.z - s.dz * 1.1, 0, 0, 0); particles.puff(s.x - s.dx * 1.6, s.y - s.dy * 1.6, s.z - s.dz * 1.6, 0, 0, 1.1);
  }
  for (const d of done) {
    if (d.shot.mesh) stage.scene.remove(d.shot.mesh);
    particles.blast(d.x, d.y, d.z, d.hit ? 2 : 1); sound.explode(0); replayRec.event(simTime, { type: 'prop', kind: 'blast', x: d.x, y: d.y, z: d.z });
    if (d.hit) { if (derby.player) d.hit.key.lastHit = { by: derby.player.id, t: derby.time }; derby.blowUp(d.hit.key); chase.impact(6); }          // (your rocket, so it counts as your takedown)
  }
}

function selfDestruct() {
  if (mode !== 'drive' || net || paused) return;
  if (derby.enabled && derby.selfDestruct()) return;
  mpExplodeAt(car.pos.x, car.pos.y + 0.4, car.pos.z); wheelFlyers.launch(visual, car.vel); chase.impact(18);
  setTimeout(() => { if (mode === 'drive' && !net) respawn(); }, 900);
}
function togglePause() { if (mode === 'drive' && !net) setPaused(!paused); }
function setMode(m) {
  setPaused(false);
  if (m !== 'drive') camera.up.set(0, 1, 0);                                                  // (the Overhead camera turns the camera's up round)
  if (m !== 'drive') { setSoundPop(false); sound.sirenLoop(null); sound.radioLoop(false); }
  if (m === 'drive' && podiumReplay) { podiumReplay = false; setTimeout(reshowPodium, 0); }          // back from the replay: the podium is still there
  mode = m; document.body.className = 'mode-' + m + (derby.demolition ? ' arena' : '') + ((assault || weeval) ? ' course' : '') + (getaway ? ' getaway' : '') + (home2 ? ' home2' : '');
  $('hud').hidden = m !== 'drive';
  $('ed-back-race').hidden = !(m === 'edit' && raceResume);
  $('back-editor').hidden = !(m === 'drive' && testDrive && !matchMedia('(pointer: coarse)').matches);
  if (m === 'drive' && assault && !assault.active && assaultCard) showAssaultCard();
  if (m === 'drive' && weeval && weevalCard && (weeval.state === 'clear' || weeval.state === 'failed' || weeval.state === 'over')) showWeevalCardNow();       // back from the replay: the card is still there
  if (m === 'drive' && getaway && getaway.game.over && getaway.card) showGetawayCard();       // back from the replay: the result card is still there       // back from the replay: the result card is still there
  $('touch').hidden = !(m === 'drive' && matchMedia('(pointer: coarse)').matches);
  input.enabled = m === 'drive';
  menuMusic();
}
function showMenu() {
  raceResume = null;
  mpTeardown(); cancelRaceLights(); frozen = false; assaultHudShow(false); weevalHudShow(false);
  sound.sirenLoop(null); sound.radioLoop(false);
  if (weeval) { weevalRun = null; menuBackdrop = true; loadTrack(makeTemplate('speedway')); menuBackdrop = false; }      // (the high ramp is left behind: the home screen has a plain track under it)
  if (getaway) { hideGetawayResult(); menuBackdrop = true; loadTrack(makeTemplate('speedway')); menuBackdrop = false; }      // (the town is left behind: your own car comes back, and the home screen has a plain track under it)
  setMode('menu'); renderMenu(); setHash('');
}
// Every game starts on the normal Chase camera on a computer (C still cycles as usual); a touch screen (phone or tablet), the bus and the motorhome start on the High camera.
function pickStartCamera() {
  chase.arena = track.def.mode === 'lastStanding' ? arenaInfo(track) : null;               // the open arenas also have the Overhead camera
  chase.low = !!track.def.lowCam;                 // The Twister (roads stacked above each other): the normal cameras, kept out from behind the road above
  const phone = matchMedia('(pointer: coarse)').matches;
  const big = ['bus', 'motor-home'].includes(selectedVehicle().id);           // the bus and the motorhome are so big that they start on the High camera
  chase.mode = phone || big ? 1 : 0; chase.ready = false;
}
// ----- changing vehicle on the menu: no page reload, so the menu music (and everything else) just carries on.
// The player's Vehicle is rebuilt for the new spec (CAR is rewritten in place), a fresh model is loaded, the caravan hitch moves, the rivals are dealt again.
function swapVehicle(id) {
  if (net) return false;                                     // (in a multiplayer room everyone has to agree on the car: the reload path stays)
  if (mode !== 'menu') return false;
  applySelectedProfile();
  car.respec();
  const old = visual; visual = new CarVisual(stage.scene, car.restHeight); wireVisual(visual); old.dispose();
  clearViews(); flushViewPool();                              // (the rivals in Send in the clones were copies of the old car)
  caravan.hitch = { ...(HITCH[id] || HITCH.escort) };
  { const cb = $('opt-caravan'); if (cb) cb.checked = !!opts.caravan && TOW_CARS.includes(id) && !caravanBlocked(); }   // (the saved choice only shows on a car that can tow)
  window.dispatchEvent(new Event('vehiclechange'));
  syncCaravan();
  if (track) { placeCar(track.startS(12), 0, 0); car.boostFuel = 1; derbyStart(); pickStartCamera(); }
  return true;
}
onVehicleSwap(swapVehicle);

// ----- the race waits for its cars: pressing Play (or opening the game) holds on the home screen, with a bar, until every car has loaded,
// so nobody drives off among the plain grey boxes that stand in for a car that is still downloading.
let pendingStart = false, waitInit = true, waitSince = performance.now();
function loadProgress() {
  let done = visual.loaded ? 1 : 0, total = 1;
  if (!net && derby.enabled) for (const f of derby.fighters) { if (f.isPlayer || f.gone) continue; if (getaway && f !== derby.rivals[0]) continue; total++; if (views.get(f.id)?.loaded) done++; }
  if (!net && !getaway && (car.tow || derby.towing) && !caravanView.failed) { total++; if (caravanView.loaded) done++; }
  return { done, total };
}
// Menu music: the chosen tune (Lounge unless changed) plays on the loading bar and on the menu while Music is ticked, and carries on while you pick your
// racing options. (Choosing a vehicle swaps the car in place now; the saved position only matters if a reload ever happens, e.g. the multiplayer fallback.) A browser will not
// play sound until a click or key press has happened, so it is tried again on the first one. It stops when a race starts (the game's own music takes over).
function musicWanted() { return mode === 'menu' && sound.musicOn && !sound.ready; }
function menuMusic() { if (musicWanted()) loungeOn(); else loungeOff(); }
let resumeAt = null;                                                             // (where the tune had got to before the vehicle-change reload; read once, as the Audio may be made more than once)
try { resumeAt = JSON.parse(sessionStorage.getItem('cr.musicpos') || 'null'); } catch { /* none */ }
async function loungeOn() {
  if (!musicWanted()) return;
  if (document.readyState !== 'complete') {                       // (let the page itself finish loading before the tune starts to download)
    if (!loungeWait) { loungeWait = true; addEventListener('load', () => setTimeout(() => { loungeWait = false; loungeOn(); }, 400), { once: true }); }
    return;
  }
  try {
    const rawUrl = await sound.trackUrl();
    if (!rawUrl) return;
    const url = rawUrl.startsWith('blob:') ? rawUrl : assetUrl(rawUrl);
    if (lounge && lounge._url !== url) { lounge.pause(); lounge = null; }
    if (!lounge) {
      lounge = new Audio(url); lounge._url = url; lounge.loop = true; lounge.onerror = () => { lounge = null; };
      const saved = resumeAt;
      if (saved && saved.u === sound.track && Date.now() - saved.t < 20000) {
        const at = saved.p + (Date.now() - saved.t) / 1000, a = lounge;
        a.addEventListener('loadedmetadata', () => { if (a.duration > 1) a.currentTime = at % a.duration; }, { once: true });
      }
    }
    lounge.volume = Math.min(1, 0.9 * musicGain(sound.track) * sound.musicVol);   // (the same loudness as the in-game music: its level x master 0.9 x the music slider)
     if (lounge.paused) lounge.play().catch(() => {});
  } catch { /* no sound available */ }
}
function loungeOff() {
  const a = lounge; if (!a || a.paused) return;
  let v = a.volume; const fade = setInterval(() => { v -= 0.1; if (v <= 0.02) { clearInterval(fade); a.pause(); a.currentTime = 0; a.volume = 0.5; } else a.volume = v; }, 40);
}
addEventListener('pagehide', () => { try { if (lounge && !lounge.paused) sessionStorage.setItem('cr.musicpos', JSON.stringify({ u: sound.track, p: lounge.currentTime, t: Date.now() })); } catch { /* storage unavailable */ } });
{
  const retry = () => { if (mode === 'menu') loungeOn(); };
  addEventListener('pointerdown', retry, true); addEventListener('keydown', retry, true);
  for (const id of ['hud-track', 'opt-track']) { const el = $(id); if (el) { el.value = sound.track; el.addEventListener('change', async (e) => {
    let choice = e.target.value;
    if (choice === 'custom') {
      try { if (!(await getCustomMusic())?.blob) choice = 'lounge'; } catch { choice = 'lounge'; }
    }
    await sound.setTrack(choice);
    for (const o of ['hud-track', 'opt-track']) if ($(o)) $(o).value = choice;
    if (lounge) { lounge.pause(); lounge = null; }
    menuMusic(); e.target.blur();
  }); } }

  const fileInput = $('opt-music-file'), fileName = $('custom-music-name'), clearMusic = $('clear-custom-music');
  const showCustomName = async () => {
    try {
      const item = await getCustomMusic();
      fileName.textContent = item?.name ? item.name : '';
      if (clearMusic) clearMusic.hidden = !item?.blob;
      return item;
    } catch {
      fileName.textContent = '';
      if (clearMusic) clearMusic.hidden = true;
      return null;
    }
  };
  showCustomName();
  if (clearMusic) clearMusic.addEventListener('click', async () => {
    try {
      await clearCustomMusic();
      if (sound.track === 'custom') await sound.setTrack('lounge');
      for (const o of ['hud-track', 'opt-track']) if ($(o)) $(o).value = sound.track === 'custom' ? 'lounge' : sound.track;
      if (lounge) { lounge.pause(); lounge = null; }
      await showCustomName();
      menuMusic();
      toast('Custom music reset');
    } catch {
      toast('Could not reset custom music');
    }
    clearMusic.blur();
  });
  if (fileInput) fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('audio/')) { toast('Please choose an audio file'); fileInput.value = ''; return; }
    try {
      await saveCustomMusic(file);
      fileName.textContent = file.name;
      if (clearMusic) clearMusic.hidden = false;
      await sound.setTrack('custom');
      sound.setEnabled('music', true);
      for (const o of ['hud-track', 'opt-track']) if ($(o)) $(o).value = 'custom';
      if ($('opt-music')) $('opt-music').checked = true;
      if ($('hud-music')) $('hud-music').checked = true;
      if (lounge) { lounge.pause(); lounge = null; }
      menuMusic();
      syncSoundUI();
      toast('Custom music saved on this device');
    } catch {
      toast('Could not save that music file');
    }
    fileInput.value = '';
  });
}
function pollWait(now) {
  if (!pendingStart && !waitInit) return;
  if (sound.ready && lounge && !lounge.paused) loungeOff();                   // (the game's own music has taken over)
  const { done, total } = loadProgress(), el = $('race-wait');
  const ready = done >= total || now - waitSince > 30000;            // (a car that never arrives must not hold the game for ever)
  if (ready) {
    waitInit = false; el.hidden = true; document.body.classList.remove('waiting');
    if (pendingStart) { pendingStart = false; beginDriving(); }
    return;
  }
  $('rw-fill').style.width = Math.round(done / total * 100) + '%';
  $('rw-n').textContent = `${done}/${total}`;
  if (now - waitSince > 250) { if (el.hidden) loungeOn(); el.hidden = false; document.body.classList.add('waiting'); }      // (a cached game is ready in a blink: no flash of a bar)
}
function startDriving(newDef) {
  sound.init(); pickStartCamera();
  if (newDef && newDef.scenery === 'palacecircuit' && !net && !selectedVehicle().classic) pickVehicle('mini-cooper');      // however the circuit is reached (menu, address, replay), only a classic racer drives it
  sound.setEngineKind(selectedVehicle().id);                              // (The Gold Top, the milk float, whines like an electric motor; init() above is still loading its sounds, so this is in time)
  car.mpEqual = true;                                                     // (all vehicles share one speed now)
  if (pendingStart) return;
  if (newDef) loadTrack(newDef);
  else if (!hasPlayed && derby.enabled && (opts.mode === 'jamboree' || opts.mode === 'demolition') && !jamBuilt) derbyStart();       // (the grid behind the menu was a plain one)
  const { done, total } = loadProgress();
  if (done < total && !net) { pendingStart = true; waitSince = performance.now(); return; }          // the cars are still arriving: pollWait() starts the race when they are in
  beginDriving();
}
function beginDriving() {
  hasPlayed = true; setMode('drive'); last = performance.now();
  { const tn = $('lap-track'); if (tn) tn.textContent = def?.name || ''; }                                  // the track's name sits in the lap card, to remember it
  if (!net) { const k = ownLinkKey(); if (k && k !== 'getaway') setTrackAddress(k); else setHash(k ? slugOf(k) : ''); $('share-btn').hidden = !k; }        // the address bar shows this game's own link, ready to copy and send (nothing for an edited or random track)
  if (assault) { assaultCountdown(); return; }
  if (weeval) { weevalAttempt('first'); return; }
  if (getaway) { if (!getaway.online) getawayBegin(); return; }        // (online, mpBeginDrive does the banner and the lights, so both screens start together)
  hud.banner(derby.demolition ? 'Last one standing wins!' : derby.enabled ? 'Race! Wrecked? You respawn' : 'Get to the start line', 1600);
  raceStartLights();
}
function backToRace() {
  if (!raceResume || raceResume.track !== track || mode !== 'edit') return;
  raceResume = null; editor.close(); setMode('drive'); last = performance.now();
  hud.banner('Back in the race', 900);
}
function openEditor(d, keepUndo) {
  // the editor needs a mouse and a big screen - on touch devices just say so
  if (matchMedia('(pointer: coarse)').matches) { toast('The track editor only works on a desktop computer.'); return; }
  const fromRace = mode === 'drive' && !testDrive && !net && !getaway && track;          // (E during a normal race: the editor offers to come back to it)
  if (fromRace) raceResume = { track }; else if (mode !== 'edit') raceResume = null;
  if (!keepUndo && offerAutosave()) return;
  setMode('edit'); editor.open(d || def || makeTemplate('speedway'), keepUndo);
}
/** The editor keeps a copy of the track being edited (cr.autosave) until you Save it, so a reload, a crash or a trip to the menu never loses the work. The first time you
 *  go INTO the editor after loading the page, offer to carry on where you left off (never at the menu or while driving). Returns true when it opened that copy instead. */
let autosaveOffered = false;
function offerAutosave() {
  if (autosaveOffered) return false;
  autosaveOffered = true;
  let saved = null; try { saved = JSON.parse(localStorage.getItem('cr.autosave') || 'null'); } catch { /* blocked or damaged */ }
  if (!saved || !saved.def) return false;
  const mins = Math.max(1, Math.round((Date.now() - saved.t) / 60000)), name = String(saved.def.name || 'your track').slice(0, 40);
  const ago = mins < 60 ? mins + ' min' : mins < 2880 ? Math.round(mins / 60) + ' h' : Math.round(mins / 1440) + ' days';
  if (window.confirm(`You were editing "${name}" (unsaved, ${ago} ago). Carry on where you left off?`)) {
    try { setMode('edit'); editor.open(normalizeTrack(saved.def)); return true; } catch { toast('Sorry, that copy could not be opened.'); return false; }
  }
  try { localStorage.removeItem('cr.autosave'); } catch { /* blocked */ }
  return false;
}

const editor = window.__editor = new Editor({
  toast, vehicles: () => VEHICLES.map((v) => ({ id: v.id, name: v.name })).concat([{ id: PARKED_ONLY, name: `${CARAVAN_INFO.name} (caravan, always parked)` }]),
  preview: new EditorPreview($('ed-3d-canvas')),
  onDrive: (d) => {
    editor.close(); store.set('cr.draft', d);
    const a = analyzeTrack(new Track(d));
    pendingTest = true; startDriving(d);
    if (a.tight.length || a.crossings.length) toast('Heads up: this track has problems the editor flagged.');
  },
  onClose: (d) => { editor.close(); store.set('cr.draft', d); if (!track) loadTrack(makeTemplate('speedway')); showMenu(); },
  onSave: (d) => { saveUserTrack(d); editor.markSaved(); toast(`Saved "${d.name}". It is in the track list.`); },
});

function saveUserTrack(d) {
  const all = userTracks(); all[d.name] = normalizeTrack(d); store.set('cr.tracks', all);
}
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show'); t.classList.remove('sticky');
  clearTimeout(toast._t); toast._t = null; toast._off?.(); toast._off = null;
  if (document.body.classList.contains('mode-edit') && String(msg).length > 60) {            // a long message in the editor (what just changed, and why) stays until you click away or press the X
    t.classList.add('sticky');
    const x = document.createElement('button'); x.type = 'button'; x.className = 'toast-x'; x.textContent = '\u00d7'; x.setAttribute('aria-label', 'Close message'); t.appendChild(x);
    const close = () => { t.classList.remove('show', 'sticky'); toast._off?.(); toast._off = null; };
    const away = (e) => { if (e.target === t || t.contains(e.target)) { if (e.target === x) close(); return; } close(); };
    setTimeout(() => document.addEventListener('pointerdown', away, true), 0);
    toast._off = () => document.removeEventListener('pointerdown', away, true);
    return;
  }
  toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------------------------------------------------------------------- menu
/** Choose a track from the list: its 3D view comes up on the right (where the vehicle was) and Go! starts it. */
let trackPreview = null, chosenDef = null;
// ---- the new home screen: pick a game, its track comes up behind the vehicle, PLAY starts it (see body.home2 in style.css)
let homeSel = null;
function homeUnpick() { document.body.classList.remove('palace-mode'); homeSel = null; $('home-play').hidden = true; document.querySelectorAll('#menu .btn-sel').forEach((b) => b.classList.remove('btn-sel')); }
function homePick(btnId, title, make, go) {
  const d = make(); homeSel = { d, go };
  document.body.classList.toggle('palace-mode', btnId === 'btn-palace');
  menuBackdrop = true; try { loadTrack(d); } catch { homeSel = null; } finally { menuBackdrop = false; }
  document.querySelectorAll('#menu .btn-sel').forEach((b) => b.classList.remove('btn-sel')); $(btnId).classList.add('btn-sel');
  $('home-play-what').textContent = d.name === title ? title : `${title}: ${d.name}`; $('home-play').hidden = !homeSel;
  hideTrackPreview();
}
function hideTrackPreview() { if (!$('btn-palace')?.classList.contains('btn-sel')) document.body.classList.remove('palace-mode'); chosenDef = null; document.body.classList.remove('track-chosen'); $('menu-track-preview').hidden = true; document.body.classList.remove('live-track'); trackPreview?.stop(); }
function chooseTrack(d, blurb) {
  document.body.classList.toggle('palace-mode', d.name === 'Crystal Palace Circuit' && !net);          // the circuit is for the classic racers only: the car gallery shows just those
  chosenDef = d; { const k = [...TEMPLATE_KEYS, 'apple', 'crystalpalace', 'palacecircuit'].find((x) => x !== 'random' && makeTemplate(x).name === d.name); if (k) setTrackAddress(k); else if (d.name === 'Got the hump' || /hump/i.test(d.name)) setHash('got-the-hump'); } window.__raceLaps?.syncFor?.(d);
  if (d.name === 'Crystal Palace Circuit' && !net) {                      // the 1960s circuit starts with a classic racer (the Lotus Cortina) and clones of it (you can change either afterwards)
    if (opts.mode !== 'jamboree') { opts.mode = 'jamboree'; store.set('cr.opts', opts); const md = $('opt-mode'); if (md) md.value = 'jamboree'; }      // (a Jamboree race: the rivals are a mixed field, here picked from the classic racers)
    if (!selectedVehicle().classic) pickVehicle('mini-cooper');
  }
  let t; try { t = new Track(d); } catch { toast('That track could not be read.'); return; }
  if (!trackPreview) { try { trackPreview = new EditorPreview($('menu-track-canvas')); } catch { startDriving(d); return; } }
  $('menu-track-name').textContent = d.name; $('menu-track-blurb').textContent = blurb;
  $('menu-track-preview').hidden = false; document.body.classList.add('track-chosen');
  trackPreview.setTrack(t); trackPreview.spin = true; trackPreview.play();
  $('menu-track-preview').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (livePreview(d)) { document.body.classList.add('live-track'); trackPreview.stop(); }      // (the big 3D backdrop shows the track now, so the little turning window is not needed)
  else document.body.classList.remove('live-track');
}
/** Choosing a track also loads it behind the menu, so the big 3D orbit shows the track you picked instead of the last one you drove. The Getaway has no Choose step (its Robber and Police buttons start it straight away), so it keeps the old backdrop. Picking a different track while a game is paused gives that game up, like starting the new one would. */
function livePreview(d) {
  if (mode !== 'menu' || net || pendingStart || d.getaway) return false;
  if (hasPlayed && def && d.name === def.name) return true;             // (the game in progress is already on screen: keep it to resume)
  try {
    loadTrack(d);
    assaultHudShow(false); weevalHudShow(false); document.body.classList.remove('course');       // (the obstacle course and the bus jump load their scoreboards; the menu does not want them yet)
    if (hasPlayed) { hasPlayed = false; document.querySelectorAll('#track-list li.resume-row').forEach((x) => x.remove()); }
    return true;
  } catch { return false; /* the backdrop stays as it was */ }
}
// ---- a web address for every game: bangersandsmash.co.uk/#the-getaway (the menu opens on that track), #the-getaway/robber or /police starts it
const slugOf = (k) => (k === 'random' ? 'got-the-hump' : makeTemplate(k).name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const HOME_PATH = window.__HOME_PATH || location.pathname;       // the game's own address, kept when the bar shows a track page instead
const setHash = (h) => { try { history.replaceState(null, '', HOME_PATH + location.search + (h ? '#' + h : '')); } catch { /* blocked */ } };
/** Show a track's page address (bangersandsmash.co.uk/crystal-palace/) in the bar, so copying it gives the link with its own social preview; tracks without a page (the obstacle course, Got the hump) keep the # form. */
const setTrackAddress = (k) => {
  if (k === 'apple' || k === 'random') { setHash(slugOf(k)); return; }
  try { history.replaceState(null, '', HOME_PATH.replace(/[^/]*$/, '') + slugOf(k) + '/' + location.search); } catch { /* blocked */ }
};
function openFromHash() {
  const h = location.hash.replace(/^#/, ''); if (!h || h.startsWith('t=') || mode !== 'menu') return;
  const [slug0, opt] = h.split('/'), slug = slug0 === 'crystal-palace' ? 'crystal-palace-triangle' : slug0, li = [...document.querySelectorAll('#track-list li[data-slug]')].find((x) => x.dataset.slug === slug);
  if (!li) return;
  const det = li.closest('details'); if (det) det.open = true;
  document.querySelectorAll('#track-list li.linked').forEach((x) => x.classList.remove('linked')); li.classList.add('linked');
  li.scrollIntoView({ block: 'center' });
  if (slug === slugOf('getaway')) { if (opt === 'robber' || opt === 'police') startGetaway(opt); return; }
  li.querySelector('button')?.click();                         // (the same as pressing Choose: the track's preview and the vehicle picker, not a race)
}
addEventListener('hashchange', openFromHash);
const menuGroupOpen = {};
function renderMenu() {
  hideTrackPreview(); homeUnpick();
  const box = $('track-list'); box.innerHTML = '';
  let ul = box;
  const row = (name, meta, cls, buttons) => {
    const li = document.createElement('li'); if (cls) li.className = cls;
    li.innerHTML = `<div class="t-name"></div><div class="t-meta"></div><div class="t-btns"></div>`;
    li.querySelector('.t-name').textContent = name; li.querySelector('.t-meta').textContent = meta;
    const bx = li.querySelector('.t-btns');
    for (const [label, fn, c] of buttons) { const b = document.createElement('button'); b.textContent = label; if (c) b.className = c; b.onclick = fn; bx.appendChild(b); }
    ul.appendChild(li); return li;
  };
  // Tracks are grouped under headings that open and close (the open ones are remembered while the menu is redrawn)
  const group = (title, note) => {
    const det = document.createElement('details'); det.className = 'track-group'; det.open = menuGroupOpen[title] !== false;
    det.ontoggle = () => { menuGroupOpen[title] = det.open; };
    const sm = document.createElement('summary'); sm.textContent = title; det.appendChild(sm);
    const list = document.createElement('ul'); list.className = 'track-list';
    if (note) { const li = document.createElement('li'); li.className = 'soon'; li.textContent = note; list.appendChild(li); }
    det.appendChild(list); box.appendChild(det); ul = list;
  };
  const addTemplate = (k) => {
    const d = k === 'random' ? makeRandomTrack() : makeTemplate(k), t = new Track(d);
    const info = TEMPLATE_INFO[k];
    row(d.name, info, '', [['Choose', () => chooseTrack(d, info)]]).dataset.slug = slugOf(k);      // (the obstacle course is not editable)
  };
  if (track && hasPlayed) { const keep = ul; ul = document.createElement('ul'); ul.className = 'track-list'; box.appendChild(ul); row(`Resume ${def.name}`, 'Carry on where you left off', '', [['Resume', () => startDriving(null)]]).classList.add('resume-row'); ul = keep; }
  { ul = document.createElement('ul'); ul.className = 'track-list'; box.appendChild(ul); }           // (one plain list, no headings: every track the game has, except the ones that stay under Driving Tests)
  for (const k of MENU_TRACKS) addTemplate(k);
  group('Driving Tests'); addTemplate('crystalpalace'); addTemplate('palacecircuit');
  { const d = makeTemplate('getaway'); row(d.name, TEMPLATE_INFO.getaway, '', [['Robber', () => startGetaway('robber')], ['Police', () => startGetaway('police')]]).dataset.slug = slugOf('getaway'); }
  if (Object.keys(userTracks()).length) group('My tracks');
  for (const [name, d] of Object.entries(userTracks())) {
    let km = '?'; try { km = (new Track(d).length / 1000).toFixed(1); } catch { /* broken file */ }
    row(name, 'Made in the editor', 'mine', [
      ['Choose', () => chooseTrack(d, 'Made in the editor')],
      ['Delete', () => { const a = userTracks(); delete a[name]; store.set('cr.tracks', a); renderMenu(); }, 'danger'],
    ]);
  }
}

function bindMenu() {
  $('menu-track-go').onclick = () => { if (chosenDef) { const d = chosenDef; hideTrackPreview(); startDriving(d); } };
  const bindOpt = (id, key, fn) => { const el = $(id); el.checked = key === 'sfx' ? sound.sfxOn : key === 'music' ? sound.musicOn : opts[key]; el.onchange = () => { fn(el.checked); store.set('cr.opts', opts); }; };
  { const co = $('caravan-opt'), cb = $('opt-caravan');          // The caravan option (a card in the vehicle gallery; the Saloon, Volvo, Saab and BMW can tow it)
    co.hidden = true; cb.checked = !!opts.caravan && TOW_CARS.includes(selectedVehicle().id);   // the checkbox just holds the state; the Hastings 2000 card in the vehicle gallery is the control
    cb.onchange = () => { opts.caravan = cb.checked; store.set('cr.opts', opts); syncCaravan(); if (track) derbyStart(); toast(cb.checked ? 'Caravan hitched up!' : 'Caravan unhitched.'); };
  }
  bindOpt('opt-assist', 'assist', (v) => { opts.assist = v; car.opts.assist = v ? 0.7 : 0; });
  const SKILL = { easy: 0.2, normal: 0.6, hard: 1.3, expert: 1.5 };
  const skillOf = (v) => (v in SKILL ? v : 'hard');
  const sk = $('opt-skill'); sk.value = skillOf(opts.skill); derby.skill = SKILL[sk.value];
  sk.onchange = () => { opts.skill = skillOf(sk.value); derby.skill = SKILL[opts.skill]; store.set('cr.opts', opts); toast('Rivals: ' + sk.options[sk.selectedIndex].text.split(' - ')[0]); sk.blur(); };
  const md = $('opt-mode'); md.value = opts.mode === 'race' ? 'race' : 'jamboree';
  md.onchange = () => { opts.mode = md.value === 'race' ? 'race' : 'jamboree'; store.set('cr.opts', opts); if (track) derbyStart(); };
  const rv = $('opt-rivals'); rv.value = String(opts.rivals);
  rv.onchange = () => { opts.rivals = +rv.value; store.set('cr.opts', opts); if (track) derbyStart(); };
  $('go-again').onclick = () => { hud.hideGameOver(); restartRace(); };
  $('go-menu').onclick = () => showMenu();
  $('go-replay').onclick = () => startReplay();
  sound.hornOn = opts.horn !== false;
  { const det = $('key-test'), mapEl = $('key-map'), km = input.keymap;           // Options > Keyboard controls: click an action, press its new key
    const draw = () => {
      mapEl.textContent = '';
      for (const [id, label] of KEY_ACTIONS) {
        const l = document.createElement('span'), b = document.createElement('button'); l.textContent = label; b.type = 'button';
        b.textContent = km.codes(id).map(keyLabel).join(' / ') || 'Not set'; b.classList.toggle('custom', km.isCustom(id));
        b.onclick = () => {
          input.keyLearn = null; b.classList.add('waiting'); b.textContent = 'Press a key...';
          input.keyLearn = { action: id, done: (r, code) => {
            if (r && !r.ok) toast(r.reason === 'reserved' ? `${keyLabel(code)} is used by the game for something else` : 'That key cannot be used');
            else if (r?.swapped) toast(`Swapped with ${KEY_ACTIONS.find((a) => a[0] === r.swapped)[1]}`);
            draw();
          } };
        };
        mapEl.append(l, b);
      }
    };
    det.addEventListener('toggle', () => { if (det.open) draw(); else input.keyLearn = null; });
    $('key-map-reset').onclick = () => { km.reset(); draw(); toast('Keyboard controls reset'); };
  }
  { const det = $('pad-test'), idl = $('pad-id'), last = $('pad-last'), NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
    const mapEl = $('pad-map'), defaults = Object.fromEntries(PAD_ACTIONS.map((a) => [a[0], a[2]]));
    const drawMap = () => {                                                  // one row per action: tap it, then press the button you want
      mapEl.textContent = '';
      for (const [id, label] of PAD_ACTIONS) {
        const l = document.createElement('span'), b = document.createElement('button'); l.textContent = label; b.type = 'button';
        const own = input.bindingFor(id); b.textContent = own ? describeBinding(own, input.padInfo.standard) : defaults[id] + ' (default)';
        b.onclick = () => {
          if (!input.padInfo.connected) { toast('Plug in a controller first'); return; }
          b.classList.add('waiting'); b.textContent = 'Press a button...';
          input.startLearn(id, () => drawMap());
        };
        mapEl.append(l, b);
      }
    };
    det.addEventListener('toggle', () => { if (det.open) drawMap(); else input.cancelLearn(); });
    $('pad-map-reset').onclick = () => { input.clearMap(); drawMap(); toast('Controller buttons reset'); };
    setInterval(() => { if (det.open && mode !== 'drive') input.poll(); }, 40);      // (on the menu nothing else reads the pad; fast enough to catch a short tap)
    setInterval(() => {
      if (!det.open) return;
      const i = input.padInfo;
      idl.textContent = i.connected ? `${i.id} - ${i.standard ? 'standard layout' : 'non-standard layout (buttons may differ)'}` : 'No controller found. Plug one in and press a button.';
      const on = i.down.map((v, n) => (v ? n : -1)).filter((n) => n >= 0);
      last.textContent = i.connected ? (on.length ? 'Pressed now: ' + on.map((n) => `button ${n} (${NAMES[n] || '?'})`).join(', ') : i.last >= 0 ? `Last pressed: button ${i.last} (${NAMES[i.last] || '?'})` : 'Press a button...') + (i.axes.length ? ' | axes: ' + i.axes.map((a) => a.toFixed(1)).join(' ') : '') : '';
    }, 120);
  }
  bindOpt('opt-holes', 'holes', (v) => { opts.holes = v; setHoles(v); });
  bindOpt('opt-horn', 'horn', (v) => { opts.horn = v; sound.hornOn = v; if (!v) { hornVoice?.stop?.(); hornVoice = null; } });
  bindOpt('opt-kmh', 'kmh', (v) => { opts.kmh = v; hud.setUnits(v); });
  bindOpt('opt-shadow', 'shadow', (v) => { opts.shadow = v; stage.setShadows(v); });
  // Graphics quality: antialiasing, shadow type/size and texture filtering are fixed when the page loads, so a change reloads it.
  const qsel = $('opt-quality'); qsel.value = TIER_NAMES.includes(opts.quality) ? opts.quality : 'auto';
  const csel = $('opt-chat'); csel.value = ['all', 'quick', 'off'].includes(opts.chat) ? opts.chat : 'all';
  csel.onchange = () => { opts.chat = csel.value; store.set('cr.opts', opts); chatUI.applyMode(); };
  $('btn-hwtest').addEventListener('pointerdown', (e) => e.preventDefault());      // never take focus, so Space stays the handbrake
  $('btn-hwtest').onclick = () => { setSoundPop(false); openHardwareTest(() => {
    const i = renderer.info;
    return { tier: tierName, quality: opts.quality, fps, res: baseRatio * adapt.scale, maxRes: baseRatio, physicsHz, shadows: opts.shadow, mirror: mirror.on, rivals: derby.enabled ? derby.fighters.length - 1 : 0,
      alive: props.alive, heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0, calls: i.render.calls, tris: i.render.triangles, geo: i.memory.geometries, tex: i.memory.textures, gpu: device.gpu, cores: device.cores, memory: device.memory, screen: `${innerWidth}x${innerHeight} at ${(devicePixelRatio || 1).toFixed(1)}x`, loadMs: visual.loadMs };
  }, (q) => { qsel.value = q; qsel.onchange(); }); };
  qsel.onchange = () => {
    opts.quality = qsel.value; store.set('cr.opts', opts);
    if (net) { toast('Graphics quality will change next time the game loads.'); return; }   // don't drop a multiplayer room
    location.reload();
  };
  bindOpt('opt-sfx', 'sfx', (v) => { sound.setEnabled('sfx', v); syncSoundUI(); });
  bindOpt('opt-music', 'music', (v) => { if (v) sound.init(); sound.setEnabled('music', v); syncSoundUI(); });
  const sw = $('swatches');
  PAINTS.forEach(([name, hex], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.title = name; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name);
    b.style.background = '#' + hex.toString(16).padStart(6, '0'); b.setAttribute('aria-checked', String(i === opts.paint));
    b.onclick = () => { opts.paint = i; visual.setPaint(hex); store.set('cr.opts', opts); [...sw.children].forEach((c, j) => c.setAttribute('aria-checked', String(j === i))); };
    sw.appendChild(b);
  });
  $('btn-new').onclick = () => { if (editor.def) { openEditor(editor.def, true); return; }      // (the track you were editing is still there after a trip to the menu: carry on with it, undo history and all)
    const d = makeTemplate('speedway'); d.name = 'My track'; openEditor(d); };
  const quickDef = () => { const d = makeRandomTrack(); d.name = quickRaceName(); d.quickRace = true; if (opts.mode !== 'race') opts.mode = 'jamboree'; return d; };
  const weevalGo = (d) => { weevalRun = newRun(); startDriving(d); };                      // Weeval Knievel: the bus jump, from stage 1
  const palaceDef = () => { if (opts.mode !== 'jamboree') { opts.mode = 'jamboree'; store.set('cr.opts', opts); const md = $('opt-mode'); if (md) md.value = 'jamboree'; } return makeTemplate('palacecircuit'); };      // Racing at the Palace: the 1960s circuit, a classic racer, a field picked from the classic racers
  const demoDef = () => { const d = makeTemplate('oval'); d.demoDay = true; return d; };   // Demolition Day: always Deep Pan Pizza, Last One Standing
  if (home2) {                                                                              // the new home screen: a big button picks the game and shows its track behind the vehicle; PLAY starts it
    $('btn-play-now').onclick = () => homePick('btn-play-now', 'Quick Race', quickDef, startDriving);
    $('btn-palace').onclick = () => { const cl = selectedVehicle().classic; homePick('btn-palace', 'Racing at the Palace', palaceDef, startDriving); setTrackAddress('palacecircuit'); if (!cl) pickVehicle('mini-cooper'); };
    $('btn-weeval').onclick = () => homePick('btn-weeval', 'Weeval Knievel', () => weevalDef(1), weevalGo);
    $('btn-demo').onclick = () => homePick('btn-demo', 'Demolition Day', demoDef, startDriving);
    $('home-play-go').onclick = () => { if (homeSel) { const { d, go } = homeSel; go(d); } };
    const cog = $('home-cog'), openOpts = (on) => { document.body.classList.toggle('options-open', on); cog.setAttribute('aria-expanded', String(on)); if (on) document.querySelector('#menu details.options').open = true; };
    cog.onclick = () => openOpts(!document.body.classList.contains('options-open'));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('options-open')) { openOpts(false); e.stopPropagation(); } }, true);
    document.addEventListener('pointerdown', (e) => { if (document.body.classList.contains('options-open') && !e.target.closest('#home-cog, #menu details.options')) openOpts(false); });
    setTimeout(() => { const g = document.querySelector('#menu-vehicle-choice .vgallery'), c = g?.querySelector('.vcard[aria-checked="true"]'); if (g && c) g.scrollLeft = Math.max(0, c.offsetLeft - 40); }, 800);      // (the chosen vehicle is in view)
  } else {
    $('btn-play-now').onclick = () => startDriving(quickDef());
    $('btn-palace').onclick = () => { if (!selectedVehicle().classic) pickVehicle('mini-cooper'); startDriving(palaceDef()); };
    $('btn-weeval').onclick = () => weevalGo(weevalDef(1));
    $('btn-demo').onclick = () => startDriving(demoDef());
  }
  $('btn-new-top').onclick = () => $('btn-new').click();                          // the same Design-a-track! button, up with the others
  $('btn-multiplayer-top').onclick = () => $('btn-multiplayer').click();         // the same Multiplayer button, up beside Buckle up!
  $('import-file').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const d = normalizeTrack(JSON.parse(await f.text())); new Track(d);
      saveUserTrack(d); renderMenu(); toast(`Imported "${d.name}".`);
    } catch { toast('That file is not a valid track.'); }
  };
}

// -------------------------------------------------------------- multiplayer
// Spectating: a driver knocked out of a derby follows the players still in it. C (or the camera button) moves on to the next one.
let mpSpecId = null;
const mpSpecP = new THREE.Vector3(), mpSpecQ = new THREE.Quaternion(), mpSpecV = new THREE.Vector3();
function mpSpectatables() { const out = []; for (const [id, p] of remotePlayers) if (p.view && p.cur && !p.cur.out && p.cur.alive !== false && (p.cur.health ?? 1) > 0) out.push([id, p]); return out; }
/** The player being watched (dir 1 = the next one); null when nobody is left to watch. */
function mpSpecStep(dir) {
  const list = mpSpectatables(); if (!list.length) { mpSpecId = null; return null; }
  let i = list.findIndex(([id]) => id === mpSpecId);
  if (dir || i < 0) i = (((i < 0 ? 0 : i + dir) % list.length) + list.length) % list.length;
  mpSpecId = list[i][0]; return list[i][1];
}
function cameraKey() { if (net && life.out && mpSpectatables().length > 1) mpSpecStep(1); else hud.banner(chase.cycle() + ' camera', 900); }
const touchCamera = $('t-camera');
if (touchCamera) touchCamera.addEventListener('pointerdown', (e) => { e.preventDefault(); cameraKey(); touchCamera.blur(); });
function mpSpecLabel(p) {
  let el = $('mp-spectate');
  if (!el) {
    el = document.createElement('div'); el.id = 'mp-spectate'; el.hidden = true;
    el.style.cssText = 'position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:30;padding:6px 16px;border-radius:999px;background:rgba(27,18,51,.88);border:2px solid #ffb31f;color:#f6d9b0;font:700 17px "Barlow Condensed",Arial,sans-serif;letter-spacing:.04em;pointer-events:none;white-space:nowrap';
    document.body.appendChild(el);
  }
  el.hidden = !p; if (p) el.textContent = `Watching ${p.name}  \u00b7  C: next player`;
}
const mpLabelV = new THREE.Vector3();
const MP_DAMAGE_HP_SCALE = 140 * TOUGHNESS * PLAYER_TOUGHNESS; // derby crash HP converted onto multiplayer's single 0..1 health bar
const mpRaceLaps = () => Math.max(1, Math.min(3, Math.round(window.__raceLaps?.get?.() || 1)));  // host-selected multiplayer race length
const MP_WRECKED_INPUT = Object.freeze({ throttle: 0, brake: 0, steer: 0, handbrake: true, boost: false });   // a wrecked car just sits there
const MP_MAX_HIT_DAMAGE = 0.4;        // even the hardest single hit can't wreck you outright
const MP_BARREL_DAMAGE = 0.35;        // health a barrel takes off at point blank (inside 2 m), falling to nothing at 10 m
/** A crash has marked our own car at world point (x, y, z), `hp` hit points' worth: dent it here, and tell everyone else so their
 *  copy of our car shows the same dent. Only the owner decides - each player dents their own car - so nobody gets a double dent. */
let mpDentSentAt = 0;
function mpDentAt(x, y, z, hp) {
  if (!(hp >= DENT.minHp)) return;
  car.refreshFrame();
  const dx = x - car.pos.x, dy = y - car.pos.y, dz = z - car.pos.z;
  const lx = dx * car.ax.x + dy * car.ax.y + dz * car.ax.z, ly = dx * car.ay.x + dy * car.ay.y + dz * car.ay.z, lz = dx * car.az.x + dy * car.az.y + dz * car.az.z;
  if (visual.loaded) visual.addDent(lx, ly, lz, hp);
  const now = performance.now();
  if (net && now - mpDentSentAt > 90) {
    mpDentSentAt = now;
    net.sendDent({ x: +lx.toFixed(2), y: +ly.toFixed(2), z: +lz.toFixed(2), hp: +Math.min(hp, 100).toFixed(1) });
  }
}
/** The car has been put back together (we respawned): clear our dents here and on everyone else's screen. */
function mpClearDents() { visual.clearDents(); net?.sendDent({ clear: true }); }

/** Sound, sparks and a bit of smoke for a multiplayer ram - shared by both the rammer's and the
 *  target's side, so it feels and sounds the same crash from either end. */
function mpImpactFx(x, y, z, speed) {
  sound.hit(speed, 'car');
  chase.impact(speed);
  crashDebris(x, y, z, speed, rivalPaint());
  for (let i = 0, n = Math.min(8, 3 + speed * 0.3); i < n; i++) particles.spark(x, y, z, (Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4);
  for (let i = 0; i < 3; i++) particles.puff(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 1.2 + Math.random() * 0.6, 1 + Math.random() * 0.5, 0x9a9498);
}
/** Take health off the local player. Returns true if this was the blow that finished them (they explode). */
function mpTakeDamage(amount) {
  if (getaway) return false;                                  // (The Getaway online: the cars are not hurt, only rammed)
  if (life.damage(amount, simTime) !== 'died') return false;
  mpExplodeAt(car.pos.x, car.pos.y, car.pos.z); wheelFlyers.launch(visual, car.vel);
  if (life.out) hud.banner("You're out! Watch the rest battle it out (C = next player)", 4500);
  else hud.banner('Wrecked! Back in a moment...', LIFE.respawnDelay * 1000);
  return true;
}
/** A barrel has gone off on our copy of the track: tell everyone else (unless we only set it off because
 *  they told us to), and hurt ourselves if we're close - the derby's falloff, on the one shared health bar. */
function mpBarrelBlast(e) {
  if (e.i != null && !mpBoomSeen.has(e.i)) { mpBoomSeen.add(e.i); net.sendBoom(e.i); }
  const d = Math.hypot(car.pos.x - e.x, car.pos.y - e.y, car.pos.z - e.z), frac = blastFraction(DAMAGE.barrel, d);
  if (e.lethal && d < DAMAGE.lethal.radius - 0.5) mpTakeDamage(10);                    // a black-and-yellow barrel: wrecked outright
  else if (frac > 0) mpTakeDamage(MP_BARREL_DAMAGE * frac);
}
/** A player's health has just hit zero - the same fireball, scorch mark and explosion sound a barrel gives,
 *  wherever the car actually is (yours, or a remote player's last known position). */
function mpExplodeAt(x, y, z, dist = 0) {
  particles.blast(x, y, z);
  crashDebris(x, y + 0.4, z, 20, rivalPaint(), 0, 0, 2.6);
  scorch.add(x, y, z, 0, 1, 0, 2.6);
  sound.explode(dist);
}

/** Push the local car out of any remote car it's overlapping, and kill the closing speed - then, if we hit
 *  them hard enough, tell them about it so their end applies a matching shove. Still not real physics (we
 *  only ever see their last reported position), but both sides now actually react. */
/** Where the other players are (they count as watching a boulder, so it is not put back while they can see it). */
function mpWatchers() { const out = []; for (const p of remotePlayers.values()) if (p.cur) out.push(p.cur); return out; }
function mpCollideLocal() {
  const now = performance.now();
  const mine = multiplayerVehicleSpec(selectedVehicle().id);
  for (const [id, p] of remotePlayers) {
    if (!p.cur) continue;
    const info = net?.players.get(id);
    const theirs = multiplayerVehicleSpec(info?.vehicleId);
    if (Math.abs(car.pos.y - p.cur.y) > 3) continue;             // not roughly level - a jump, most likely
    // Each car is a rectangle (its real length and width) turned to face where it is heading. Two rectangles overlap unless some
    // axis separates them; the least-overlapping axis is the way out. (Circles sized by width alone let a long van merge into a short car.)
    const c = p.cur, mfx = car.az.x, mfz = car.az.z;
    const tfx = 2 * (c.qx * c.qz + c.qw * c.qy), tfz = 1 - 2 * (c.qx * c.qx + c.qy * c.qy);
    const ml = Math.hypot(mfx, mfz) || 1, tl = Math.hypot(tfx, tfz) || 1;
    const A = [mfx / ml, mfz / ml], B = [tfx / tl, tfz / tl];
    const dx = car.pos.x - c.x, dz = car.pos.z - c.z;
    if (dx * dx + dz * dz > 64) continue;                         // more than 8 m apart: nowhere near touching
    const mhl = mine.length * 0.48, mhw = mine.width * 0.48, thl = theirs.length * 0.48, thw = theirs.width * 0.48;
    const hit = obbOverlap(dx, dz, A, B, mhl, mhw, thl, thw);
    if (!hit) continue;
    const { overlap, nx, nz } = hit;
    const totalMass = mine.mass + theirs.mass;
    const myShare = theirs.mass / totalMass;
    const theirShare = mine.mass / totalMass;
    car.pos.x += nx * overlap * myShare;
    car.pos.z += nz * overlap * myShare;

    // A proper two-body impulse, like the solo game: we treat their car as a point of its real mass moving at its reported
    // velocity, and apply our half at the contact point (so an off-centre hit spins us). They do the same to theirs on their screen.
    mpP.set((car.pos.x + c.x) / 2, car.pos.y + 0.1, (car.pos.z + c.z) / 2); mpN.set(nx, 0, nz);
    car.velocityAt(mpP, mpV);
    const closing = Math.max(0, -((mpV.x - (+c.vx || 0)) * nx + (mpV.z - (+c.vz || 0)) * nz));
    if (closing > 0) {
      const mu = 1 / (car.invMassAt(mpN, mpP) + 1 / theirs.mass);
      const e = closing > 2 ? 0.25 : 0;
      car.impulseAt(mpN, (1 + e) * closing * mu, mpP);
      if (closing > 1 && now - (p.lastHitSent || 0) > 250) {
        p.lastHitSent = p.ownContactAt = now;
        const rawHp = crashDamage(mu, closing) * Math.min(2.5, Math.max(0.35, Math.sqrt(theirs.mass / car.mass)));
        mpCarHitDamage(rawHp, closing, mine, car.pos.x - nx, car.pos.z - nz, mpP.x, mpP.y + 0.5, mpP.z);
        net.sendHit(id, { nx: -nx, nz: -nz, overlap: overlap * theirShare, speed: Math.min(30, closing), attackerVehicleId: mine.id });
        if (getaway) gwOnlineContact(closing);
      }
    }
  }
}
const mpP = new V3(), mpN = new V3(), mpV = new V3();
/** What a car-to-car knock does to the local player: a dent where it landed, health off the bar, then sound, sparks and debris. */
function mpCarHitDamage(rawHp, speed, spec, dentX, dentZ, fx, fy, fz) {
  const amount = Math.min(MP_MAX_HIT_DAMAGE, (rawHp / MP_DAMAGE_HP_SCALE) * spec.damageMul);
  mpDentAt(dentX, car.pos.y + 0.15, dentZ, rawHp);
  if (!mpTakeDamage(amount)) mpImpactFx(fx, fy, fz, speed);
}

/** Caravans and other players' cars (see mpVanContacts.js): each side moves only what it owns. */
const mpFwd = new THREE.Vector3(), mpQ = new THREE.Quaternion();
function mpVanContacts() {
  if (!net) return;
  const mine = multiplayerVehicleSpec(selectedVehicle().id), van = car.tow;
  if (van) car.refreshFrame();
  for (const [id, p] of remotePlayers) {
    const c = p.cur; if (!c || c.alive === false) continue;
    const theirs = multiplayerVehicleSpec(net.players.get(id)?.vehicleId);
    mpFwd.set(0, 0, 1).applyQuaternion(mpQ.set(c.qx, c.qy, c.qz, c.qw));
    if (van) { const hit = remoteCarHitsVan(van, c, mpFwd.x, mpFwd.z, theirs); if (hit && hit.closing > 1.5) van.struck('car', hit.closing, hit.x, van.pos.y + 0.5, hit.z, crashDamage(hit.mu, hit.closing) * van.spec.carMul * van.broadside(hit.nx, hit.nz)); }
    carHitsRemoteVan(car, c.van, caravan.spec, mine);
  }
}
function mpMakeView(hue, vid, plain = false) {
  const key = plain ? 'plain:' + vid : hue + ':' + vid;                                   // a spare view only goes back to a player with the same car (and colour)
  let v = (mpViewPool[key] || (mpViewPool[key] = [])).pop();
  if (!v) { v = new CarVisual(stage.scene, car.restHeight); if (!plain) v.setPaint(RIVAL_LOOKS[hue].tint); v.hue = hue; v.poolKey = key; }
  v.root.visible = true; v.root.scale.setScalar(1); v.clearDents(); v.setNight(stage.night, false);
  return v;
}
function mpDropVan(p) { if (p.vanView) { p.vanView.root.removeFromParent(); p.vanView = null; } }
function mpReleasePlayer(p) {
  mpDropVan(p);
  if (p.view) { p.view.root.visible = false; (mpViewPool[p.view.poolKey] || (mpViewPool[p.view.poolKey] = [])).push(p.view); p.view = null; }
  if (p.label) { p.label.remove(); p.label = null; }
}
function mpTeardown() {
  chatUI.setActive(false);
  clearSavedRoom();                                           // leaving on purpose: nothing to resume
  if (!net && !remotePlayers.size) return;
  for (const p of remotePlayers.values()) mpReleasePlayer(p);
  remotePlayers.clear();
  if (net) { net.leave(); net = null; mpLobbyIds = null; }
  visual.setOwnLook(null);                                    // back to your own paint
  car.mpEqual = true;
}
/** What the others need to draw our caravan: where it is, how it is turned and rocking, its wheel angle and health (a fraction). */
const r3 = (v) => Math.round(v * 1000) / 1000;
function mpVanState(v) { return [r3(v.axle.x), r3(v.axle.y), r3(v.axle.z), r3(v.yaw), r3(v.pitch), r3(v.roll), r3(v.spin % 6.2832), r3(v.sway), r3(v.health / v.spec.hp)]; }
const mpVanObj = (a) => ({ axle: { x: a[0], y: a[1], z: a[2] }, yaw: a[3], pitch: a[4], roll: a[5], spin: a[6], sway: a[7], health: a[8], spec: { hp: 1 } });
/** Another player's caravan, drawn between the same two reports as their car. */
function mpSyncVan(p, a0, a1, rt, k) {
  const v1 = a1.s.van;
  if (!v1 || !Array.isArray(v1) || v1.length < 9 || !v1.every(Number.isFinite)) { mpDropVan(p); return; }
  if (!p.vanView) {
    if (caravanBlocked()) { mpDropVan(p); return; }                 // (a phone does not draw other players' caravans: it never loads the model)
    if (!caravanView.loaded) { caravanView.load(); return; }
    p.vanView = caravanView.cloneFor(stage.scene, RIVAL_LOOKS[p.hue]);
  }
  const v0 = a0.s.van && a0.s.van.length >= 9 && a0.s.van.every(Number.isFinite) ? a0.s.van : v1;
  const w = p.vanView; w._prev = w._cur = null;
  if (rt >= a1.t) { w.capture(mpVanObj(v1)); w.capture(mpVanObj(v1)); w.update(1); }
  else { w.capture(mpVanObj(v0)); w.capture(mpVanObj(v1)); w.update(k); }
  if (w.wrecked && !w._wheelsOff) wheelFlyers.launch(w, null, 0.7);
  w.root.visible = p.view.root.visible;
}
/** Move each remote player's car towards its latest reported state and keep its name label placed. */
function mpSyncRemote() {
  const now = performance.now();
  for (const [pid, p] of remotePlayers) {
    if (!p.cur || !p.buf || !p.buf.length) continue;
    const vid = vehicleById(net?.players.get(pid)?.vehicleId).id;        // the car THEY chose, not ours
    const plain = !!(getaway && getaway.online);                              // (The Getaway: the robber is always the original orange Dodge and the police car keeps its livery, nobody's player colour)
    if (!p.view) p.view = mpMakeView(p.hue, vid, plain);
    if (!p.view.loaded) {
      const look = plain ? null : { ...RIVAL_LOOKS[p.hue], vehicleId: vid };
      if (vid === selectedVehicle().id) { if (visual.loaded) p.view.adopt(visual, look); }
      else { const src = kindSource(vid); if (src.loaded) p.view.adopt(src, look); }      // each other kind is loaded once and cloned, as in Jamboree
    }
    const c = p.cur, b = p.buf;
    // Draw the car a little in the past (MP_DELAY), between two real reports, so a late or bunched-up packet doesn't make it jump:
    // the sender's clock is mapped onto ours with p.off (the quickest the packets have been getting here).
    const rt = now - (p.off || 0) - MP_DELAY;
    let i = b.length - 1; while (i > 0 && b[i - 1].t > rt) i--;
    const a0 = b[Math.max(0, i - 1)], a1 = b[i];
    let x, y, z, vk = 1;
    if (rt >= a1.t) {                                              // ahead of the newest report: carry on at its speed for a moment, then hold
      const dt = Math.min(0.2, (rt - a1.t) / 1000), s1 = a1.s;
      x = s1.x + (+s1.vx || 0) * dt; y = s1.y + (+s1.vy || 0) * dt; z = s1.z + (+s1.vz || 0) * dt;
      qa.set(s1.qx, s1.qy, s1.qz, s1.qw); p.view.root.quaternion.copy(qa);
    } else {
      const span = Math.max(1, a1.t - a0.t), k = Math.max(0, Math.min(1, (rt - a0.t) / span)), s0 = a0.s, s1 = a1.s;
      vk = k;
      x = lerp(s0.x, s1.x, k); y = lerp(s0.y, s1.y, k); z = lerp(s0.z, s1.z, k);
      qa.set(s0.qx, s0.qy, s0.qz, s0.qw); qb.set(s1.qx, s1.qy, s1.qz, s1.qw);
      p.view.root.quaternion.slerpQuaternions(qa, qb, k);
    }
    p.view.root.position.set(x, y, z);
    p.view.setLook(c.alive === false ? 0.15 : 1, 0);
    const dx = p.view.root.position.x - camera.position.x, dz = p.view.root.position.z - camera.position.z;
    const d2 = dx * dx + dz * dz;
    p.view.root.visible = d2 < 300 * 300;   // 200,000 triangles each: skip the far ones, same as AI rivals
    if (tier.lodDist) p.view.setFar(d2 > (p.view._far ? tier.lodDist * 0.7 : tier.lodDist) ** 2);
    mpSyncVan(p, a0, a1, rt, vk);
    if (!p.label) {
      p.label = document.createElement('div'); p.label.className = 'mp-label';
      const nameEl = document.createElement('div'); nameEl.className = 'mp-name'; nameEl.textContent = p.name;
      const bar = document.createElement('div'); bar.className = 'mp-health';
      p.healthFill = document.createElement('div'); p.healthFill.className = 'mp-health-fill';
      bar.appendChild(p.healthFill); p.label.append(nameEl, bar); $('mp-labels').appendChild(p.label);
    }
    const health = c.health ?? 1;
    if (health <= 0 && !p.exploded) { p.exploded = true; wheelFlyers.launch(p.view, null, 0.8); mpExplodeAt(p.view.root.position.x, p.view.root.position.y, p.view.root.position.z, camera.position.distanceTo(p.view.root.position)); }
    else if (health > 0) p.exploded = false;
    p.healthFill.style.width = Math.round(health * 100) + '%';
    p.healthFill.style.background = health > 0.5 ? '#6bd66b' : health > 0.2 ? '#e8b13a' : '#d94b3a';
    mpLabelV.set(p.view.root.position.x, p.view.root.position.y + 2.6, p.view.root.position.z);
    const dist = camera.position.distanceTo(p.view.root.position);
    camera.updateMatrixWorld();
    mpLabelV.project(camera);
    if (mpLabelV.z > 1 || dist > 220) { p.label.style.display = 'none'; continue; }
    p.label.style.display = ''; p.label.style.opacity = String(Math.max(0.15, 1 - dist / 220));
    const lx = (mpLabelV.x * 0.5 + 0.5) * innerWidth;
    p.label.style.left = (p.bubble ? Math.min(Math.max(lx, 110), innerWidth - 110) : lx) + 'px';   // keep a speech bubble on screen
    p.label.style.top = (-mpLabelV.y * 0.5 + 0.5) * innerHeight + 'px';
  }
}
function mpShow(id) {
  for (const s of ['mp-home', 'mp-join', 'mp-lobby']) $(s).hidden = s !== id;
  for (const e of ['mp-home-error', 'mp-join-error', 'mp-lobby-error']) $(e).hidden = true;
}
function mpErr(id, msg) { const el = $(id); el.textContent = msg; el.hidden = false; }
let mpLobbyIds = null;       // who was in the lobby last time it updated (null until we've seen it once, so joining doesn't chime for yourself)
function mpRenderLobby(players, hostId) {
  const ul = $('mp-players'); ul.innerHTML = '';
  let differs = false;
  for (const p of players) {
    const li = document.createElement('li'); li.textContent = p.name;
    const vh = document.createElement('span'); vh.className = 'mp-vehicle-tag'; vh.textContent = ` \u00b7 ${vehicleById(p.vehicleId).name}${p.caravan ? ' + caravan' : ''}`; li.appendChild(vh);
    if (p.id === hostId) { const tag = document.createElement('span'); tag.className = 'mp-host-tag'; tag.textContent = '(host)'; li.appendChild(tag); }
    if (p.v !== VERSION) {                                   // a different (or, for older games, unreported) version: chat and newer features may not work for them
      const old = document.createElement('span'); old.className = 'mp-old-tag'; old.textContent = p.v ? `(v${p.v})` : '(older version)'; li.appendChild(old);
      differs = true;
    }
    ul.appendChild(li);
  }
  $('mp-version-warning').hidden = !differs;
  if (net) {
    $('mp-start').hidden = !net.isHost;
    $('mp-start').disabled = players.length < 2;
    $('mp-need-more').hidden = !net.isHost || players.length >= 2;
    $('mp-waiting').hidden = net.isHost;
    const host = players.find((p) => p.id === hostId);
    $('mp-waiting').textContent = host ? `Connected! Waiting for ${host.name} to start the game\u2026` : 'Waiting for the host\u2026';
    $('mp-track-field').hidden = !net.isHost;
    $('mp-track-fixed').hidden = net.isHost;
    if (net.isHost) { $('mp-laps').value = String(mpRaceLaps()); mpSendOpts(); }
  }
}
/** Tell the other players which track and how many laps the host has picked (shown in their lobby). */
function mpSendOpts() {
  if (!net || !net.isHost) return;
  const sel = $('mp-track'), name = sel.options[sel.selectedIndex]?.text || '';
  net._sendAll({ t: 'opts', track: name, laps: mpRaceLaps() });
}
function mpBeginDrive(trackDef) {
  life.reset(); mpFinished = false; mpRaceStart = null; mpBoomSeen.clear();
  const mine = net.players.get(net.selfId);
  gwOnlineRobber = trackDef && trackDef.getaway ? trackDef.gwRobber || null : null;
  hideGetawayResult();                                              // (a result card from the round before)
  net.staleMs = trackDef && trackDef.getaway ? 45000 : null;          // (The Getaway: a player whose tab or app is in the background for a while is waited for, not dropped after 5 s)
  startDriving(trackDef || makeTemplate('speedway'));
  car.mpEqual = true;                                               // every car pulls and tops out the same in multiplayer (MP_EQUAL, vehicle.js)
  life.elimination = track.def.mode === 'lastStanding' && !getaway; mpSpecId = null;     // an arena (the Bed Pan, Deep Pan Pizza) is a last-one-standing derby: wrecked means out
  if (mine) visual.setOwnLook(getaway ? null : RIVAL_LOOKS[mine.hue]);       // your car, in the colour everyone else sees you in
  if (getaway) { placeCarInArena(null, getaway.role === 'robber' ? getaway.L.robberStart : getaway.L.policeStart); car.boostFuel = 1; hud.banner(getaway.role === 'robber' ? 'ROBBER: grab a bag, reach the safehouse!' : 'POLICE: stop the robbers!', 2400); }
  else { mpPlaceOnGrid();
  hud.banner(`Room ${net.roomCode} \u00b7 ${net.players.size} drivers`, 2200); }
  frozen = true;                                                    // held on the grid until the lights go out, same as Race Day
  startRaceLights(() => { frozen = false; }, (f, d, g) => sound.beep(f, d, g), trackDef?.lightHold);
}
/** Give each human player their own spot on the starting grid, same idea as the AI rivals' grid:
 *  a couple of cars per row, side by side. The order is sorted by peer id so every client computes
 *  the identical layout without needing to agree over the network. */
function mpPlaceOnGrid() {
  const roster = [...net.players.values()].sort((a, b) => a.id.localeCompare(b.id));
  const myIndex = Math.max(0, roster.findIndex((p) => p.id === net.selfId));
  const perRow = 2, row = Math.floor(myIndex / perRow), col = myIndex % perRow;
  const cols = Math.min(perRow, roster.length - row * perRow);
  const L = track.length;
  const rowGap = roster.some((p) => p.caravan) ? 14 : 8;            // caravans trail behind: leave room for them
  let s = track.startS(12) + row * rowGap; s = ((s % L) + L) % L;
  const lane = Math.max(2, track.frameAt(s).hw - 3);
  const off = cols > 1 ? (col - (cols - 1) / 2) * lane * 0.85 : 0;
  placeCar(s, off, 0);
}
// ----- keeping a hosted room across a page reload (the phone threw the tab away while you were in another app)
const ROOM_KEY = 'cr.mproom', ROOM_TTL = 15 * 60 * 1000;
const savedRoom = () => { const r = store.get(ROOM_KEY, null); return r && r.code && r.name && Date.now() - r.t < ROOM_TTL ? r : null; };
const saveRoom = (code, name) => store.set(ROOM_KEY, { code, name, t: Date.now() });
function clearSavedRoom() { try { localStorage.removeItem(ROOM_KEY); } catch { /* storage blocked */ } }
setInterval(() => { if (net && net.isHost && !net.started && net.selfName) saveRoom(net.roomCode, net.selfName); }, 30000);   // keep it fresh while you wait in the lobby
function updateResume() {
  const r = savedRoom(), b = $('mp-resume');
  b.hidden = !r; if (r) b.textContent = `Resume your room (${r.code})`;
}
/** A line of status in the multiplayer screens ("Reconnecting...", "The host is away..."); null clears it. */
function mpStatus(text) { const e = $('mp-status'); e.textContent = text || ''; e.hidden = !text; }

// ----- chat (see src/chat.js and src/mpChat.js)
const hueCss = (hue) => (hue != null && RIVAL_LOOKS[hue] ? '#' + RIVAL_LOOKS[hue].tint.toString(16).padStart(6, '0') : '#f6d9b0');
const chatUI = createChatUI({
  send: (m) => !!(net && net.sendChat(m)),
  nameOf: (id) => (net && net.players.get(id) ? net.players.get(id).name : 'Driver'),
  colorOf: (id) => hueCss(net && net.players.get(id) ? net.players.get(id).hue : null),
  isSelf: (id) => !!net && id === net.selfId,
  bubble: (id, text) => mpShowBubble(id, text),
  getMode: () => opts.chat,
  toast,
});
/** A speech bubble over a remote player's car (their name label already follows the car). */
function mpShowBubble(id, text) {
  const p = remotePlayers.get(id);
  if (!p || !p.label) return;
  if (p.bubble) { p.bubble.remove(); clearTimeout(p.bubbleTimer); }
  const b = document.createElement('div'); b.className = 'mp-bubble'; b.textContent = text;
  p.label.prepend(b); p.bubble = b;
  p.bubbleTimer = setTimeout(() => { b.remove(); if (p.bubble === b) p.bubble = null; }, 4500);
}

const mpHandlers = {
  version: () => VERSION,                                      // read when joining, not at load: version.js is still loading when this file runs
  onChat: (id, m) => chatUI.receive(id, m),
  onStatus: (text) => mpStatus(text),
  onLobby: (players, hostId) => {
    const ids = new Set(players.map((p) => p.id));
    if (mpLobbyIds && [...ids].some((id) => !mpLobbyIds.has(id))) sound.join();       // somebody new has come into the room
    mpLobbyIds = ids;
    mpRenderLobby(players, hostId);
  },
  onOpts: (o) => { $('mp-track-fixed').textContent = /^The Getaway/.test(o.track) ? `The host picked: ${o.track}` : `The host picked: ${o.track} \u00b7 ${o.laps} ${o.laps === 1 ? 'lap' : 'laps'}`; },
  onStart: (trackDef) => mpBeginDrive(trackDef),
  onState: (id, s) => {
    if (!net || id === net.selfId) return;
    let p = remotePlayers.get(id);
    if (!p) { const info = net.players.get(id); p = { name: info ? info.name : 'Driver', hue: info ? info.hue : 0 }; remotePlayers.set(id, p); }
    const rx = performance.now(), ts = Number.isFinite(s.ts) ? s.ts : rx;
    if (!p.buf || (p.cur && Math.hypot(s.x - p.cur.x, s.z - p.cur.z) > 15)) p.buf = [];   // a respawn (or back-on-road), not driving: snap, don't slide
    const sample = rx - ts;
    p.off = p.off == null ? sample : sample < p.off ? sample : p.off + (sample - p.off) * 0.02;   // follows the quickest packets, creeping up slowly if the connection slows
    p.buf.push({ t: ts, s }); if (p.buf.length > 24) p.buf.shift();
    p.cur = s; p.recvAt = rx;
  },
  onPlayerLeft: (id) => {
    if (getaway && getaway.online && !getaway.game.over) { hud.banner('The other player has left', 3000); getaway.game.over = true; getaway.game.events.length = 0; setTimeout(() => { if (getaway && getaway.online) showMenu(); }, 3200); }
    const p = remotePlayers.get(id);
    if (p) {
      // A departing player's car goes out with a bang at its last known position instead of just vanishing.
      // Use the rendered position when available so the explosion lines up with what this client is actually seeing.
      const pos = p.view?.root?.position || p.cur;
      if (pos && Number.isFinite(pos.x + pos.y + pos.z)) {
        mpExplodeAt(pos.x, pos.y + 0.35, pos.z, camera.position.distanceTo(new THREE.Vector3(pos.x, pos.y, pos.z)));
      }
      mpReleasePlayer(p);
      remotePlayers.delete(id);
    }
  },
  onGetaway: (fromId, m) => gwOnlineMessage(fromId, m),
  onRoll: (fromId, i) => track && track.rollerGo(i),
  onBoom: (fromId, i) => { if (!mpBoomSeen.has(i)) { mpBoomSeen.add(i); props.igniteRemote(i); } },
  onHit: (fromId, d) => {
    const from = remotePlayers.get(fromId);
    if (from && performance.now() - (from.ownContactAt || 0) < 400) return;     // we felt this knock ourselves already (see mpCollideLocal)
    const speed = Math.min(30, Math.max(0, +d.speed || 0)), overlap = Math.max(0, +d.overlap || 0);
    const victim = multiplayerVehicleSpec(selectedVehicle().id);
    const attackerInfo = net?.players.get(fromId);
    const attacker = multiplayerVehicleSpec(attackerInfo?.vehicleId || d.attackerVehicleId);
    const totalMass = victim.mass + attacker.mass;
    const mu = victim.mass * attacker.mass / totalMass;

    car.pos.x += d.nx * overlap;
    car.pos.z += d.nz * overlap;

    const restitution = speed > 2 ? 0.18 : 0;
    const impulse = (1 + restitution) * speed * mu;
    const dv = Math.min(18, impulse / victim.mass);
    car.vel.x += d.nx * dv;
    car.vel.z += d.nz * dv;

    // Same energy-based crash curve as the derby, converted to the multiplayer health bar.
    // The selected vehicle's multiplayer toughness then scales what actually gets through.
    const rawHp = crashDamage(mu, speed) * Math.min(2.5, Math.max(0.35, Math.sqrt(attacker.mass / victim.mass)));
    const amount = Math.min(MP_MAX_HIT_DAMAGE, (rawHp / MP_DAMAGE_HP_SCALE) * victim.damageMul);
    mpDentAt(car.pos.x - d.nx, car.pos.y + 0.15, car.pos.z - d.nz, rawHp);        // marked on the side that faces whoever hit us
    if (!mpTakeDamage(amount)) mpImpactFx(car.pos.x, car.pos.y + 0.6, car.pos.z, speed);
  },
  onDent: (fromId, d) => {
    const p = remotePlayers.get(fromId); if (!p || !p.view) return;
    if (d.clear) p.view.clearDents();
    else if (p.view.loaded) p.view.addDent(d.x, d.y, d.z, d.hp);
  },
  onError: (msg) => { toast(msg); showMenu(); },
};
function bindMultiplayer() {
  $('mp-track').innerHTML = TEMPLATE_KEYS.map((k) => `<option value="${k}">${k === 'random' ? 'Got the hump' : makeTemplate(k).name}</option>`).join('') + (GETAWAY_MP_OFF ? '' : '<option value="getaway">The Getaway (exactly 2 players)</option>');
  $('mp-track').value = 'random';
  // the same track and laps choice up on the first multiplayer screen, so the host sets the game up before creating the room
  $('mp-home-track').innerHTML = $('mp-track').innerHTML;
  const savedTrack = store.get('cr.mptrack', 'random');
  $('mp-home-track').value = TEMPLATE_KEYS.includes(savedTrack) || (savedTrack === 'getaway' && !GETAWAY_MP_OFF) ? savedTrack : 'random';
  $('mp-home-laps').value = String(mpRaceLaps());
  const homeToLobby = () => { $('mp-track').value = $('mp-home-track').value; store.set('cr.mptrack', $('mp-home-track').value); window.__raceLaps?.set?.(+$('mp-home-laps').value); $('mp-laps').value = $('mp-home-laps').value; mpSendOpts(); };
  $('mp-home-track').onchange = homeToLobby; $('mp-home-laps').onchange = homeToLobby;
  homeToLobby();
  $('btn-multiplayer').onclick = () => { setMode('mp'); mpShow('mp-home'); $('mp-name').value = store.get('cr.mpname', ''); updateResume(); };
  $('mp-back').onclick = () => { clearSavedRoom(); showMenu(); };
  $('mp-create').onclick = async () => {
    const name = $('mp-name').value.trim();
    if (!name) { mpErr('mp-home-error', 'Enter your name first.'); return; }
    store.set('cr.mpname', name);
    $('mp-create').disabled = true;
    try { net = new Multiplayer(mpHandlers); const code = await net.createRoom(name); saveRoom(code, name); chatUI.setActive(true); mpShow('mp-lobby'); $('mp-room-code').textContent = code; mpRenderLobby([...net.players.values()], net.selfId); }
    catch (e) { mpErr('mp-home-error', e.message); net = null; }
    $('mp-create').disabled = false;
  };
  $('mp-resume').onclick = async () => {
    const r = savedRoom(); if (!r) { updateResume(); return; }
    $('mp-resume').disabled = true; $('mp-create').disabled = true;
    try {
      net = new Multiplayer(mpHandlers);
      const code = await net.createRoom(r.name, r.code);
      saveRoom(code, r.name); chatUI.setActive(true); mpStatus(null); mpShow('mp-lobby'); $('mp-room-code').textContent = code; mpRenderLobby([...net.players.values()], net.selfId);
    } catch (e) { mpStatus(null); mpErr('mp-home-error', e.message); net = null; }
    $('mp-resume').disabled = false; $('mp-create').disabled = false;
  };
  $('mp-join-show').onclick = () => { mpShow('mp-join'); $('mp-join-name').value = store.get('cr.mpname', ''); };
  $('mp-join-go').onclick = async () => {
    const name = $('mp-join-name').value.trim(), code = $('mp-code').value.trim();
    if (!name) { mpErr('mp-join-error', 'Enter your name first.'); return; }
    if (!code) { mpErr('mp-join-error', 'Enter the room code.'); return; }
    store.set('cr.mpname', name);
    $('mp-join-go').disabled = true;
    try { net = new Multiplayer(mpHandlers); const joined = await net.joinRoom(code, name); chatUI.setActive(true); mpShow('mp-lobby'); $('mp-room-code').textContent = joined; }
    catch (e) { mpStatus(null); mpErr('mp-join-error', e.message); net = null; }
    $('mp-join-go').disabled = false;
  };
  const gwLaps = () => { const gw = $('mp-track').value === 'getaway', h = $('mp-home-track').value === 'getaway'; for (const [id, on] of [['mp-laps', gw], ['mp-home-laps', h]]) { const el = $(id); if (el) { el.hidden = on; if (el.previousElementSibling && el.previousElementSibling.tagName === 'LABEL') el.previousElementSibling.hidden = on; if (el.parentElement && el.parentElement.tagName === 'LABEL') el.parentElement.hidden = on; } } };
  $('mp-track').addEventListener('change', gwLaps); $('mp-home-track').addEventListener('change', gwLaps); gwLaps();
  $('mp-track').onchange = mpSendOpts;
  $('mp-laps').onchange = () => { window.__raceLaps?.set?.(+$('mp-laps').value); mpSendOpts(); };
  $('mp-start').onclick = () => {
    if (!net) return;
    const key = $('mp-track').value;
    if (key === 'getaway' && net.players.size !== 2) { toast('The Getaway is for exactly 2 players: one robber, one police. Pick another track for a bigger room.'); return; }
    clearSavedRoom();                                           // a started race is not something to resume
    if (key === 'getaway') { net.startGame({ ...makeTemplate('getaway'), gwRobber: pickRoles([...net.players.keys()]).robber }); return; }       // (the host picks who is the robber, at random)
    net.startGame(key === 'random' ? makeRandomTrack() : makeTemplate(key));
  };
  const inviteUrl = () => `${location.origin}${HOME_PATH}?room=${net.roomCode}`;
  const copyInvite = async (url) => { try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch { toast(url); } };
  $('mp-copy').onclick = () => net && copyInvite(inviteUrl());
  // The phone's own share sheet: on an iPhone you can pick WhatsApp and send from inside the sheet, without leaving the game.
  $('mp-share').hidden = typeof navigator.share !== 'function';
  $('mp-share').onclick = async () => {
    if (!net) return;
    const url = inviteUrl();
    try { await navigator.share({ title: 'Bangers and Smash!', text: `Join my game of Bangers and Smash! Room ${net.roomCode}`, url }); }
    catch (e) { if (!(e && e.name === 'AbortError')) copyInvite(url); }
    finally {
      // iOS may briefly suspend the host while the native share sheet/WhatsApp is open.
      // Re-register the room with the PeerJS broker immediately when the host returns.
      net?.resume();
    }
  };
}

// ---------------------------------------------------------------------- boot
addEventListener('error', (e) => {
  const f = $('fatal'); f.hidden = false;
  let kept = false; try { window.__editor?.visible && window.__editor._autosave(); kept = !!localStorage.getItem('cr.autosave'); } catch { /* storage blocked */ }
  f.textContent = 'Something broke:\n' + (e.error?.stack || e.message) + (kept ? '\n\nYour track in the editor was copied automatically a moment ago. Reload this page and press OK when it asks to get it back.' : '');
});
addEventListener('unhandledrejection', (e) => { console.error(e.reason); });
document.addEventListener('visibilitychange', () => { last = performance.now(); if (!document.hidden && net) net.resume(); });
addEventListener('online', () => { if (net) net.resume(); });

bindMenu();
bindMultiplayer();
// Cache the heavy files (car models, sounds, three.js) so repeat visits - especially on mobile data - load fast.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {}));
menuBackdrop = true; loadTrack(makeTemplate('speedway')); menuBackdrop = false;
renderMenu();
setMode('menu');
requestAnimationFrame(frame);
openFromHash();

const params = new URLSearchParams(location.search);
if (params.get('track') && TEMPLATE_KEYS.includes(params.get('track'))) {
  const key = params.get('track'), d = key === 'random' ? makeRandomTrack() : makeTemplate(key);
  if (params.get('edit')) openEditor(d); else if (params.get('drive') !== '0') startDriving(d);
} else if (!params.get('room') && savedRoom()) {
  const r = savedRoom();                                        // you were hosting a room and the page went away: offer to bring it back
  setMode('mp'); mpShow('mp-home'); $('mp-name').value = r.name; updateResume();
} else if (params.get('room')) {
  setMode('mp'); mpShow('mp-join');
  $('mp-join-name').value = store.get('cr.mpname', '');
  $('mp-code').value = params.get('room').toUpperCase();
}

// ----- share this race: the car, the caravan and the track exactly as it is now (edits included) as one link
/** The key of the game's own track being driven (so it has a short link such as #the-twister), or null for an edited, random or imported track. */
function ownLinkKey() {
  if (getaway) return 'getaway';
  if (!def) return null;
  return [...TEMPLATE_KEYS, 'apple', 'getaway', 'crystalpalace', 'palacecircuit'].find((k) => k !== 'random' && makeTemplate(k).name === def.name && JSON.stringify(normalizeTrack(makeTemplate(k))) === JSON.stringify(def)) || null;   // (def has been through normalizeTrack, so compare like with like)
}
async function shareRace() {
  if (net) { toast('In multiplayer, use the invite link from the lobby.'); return; }
  if (!def) return;
  try {
    // one of the game's own tracks, untouched, has its own short link (#the-twister); The Getaway has one too; an edited or random track goes as the full track link
    const key = ownLinkKey();
    if (!key) return;                                               // only the game's own tracks have a link to share (an edited track is shared as its JSON file)
    const url = key === 'apple' ? `${location.origin}${HOME_PATH}#${slugOf(key)}` : `${location.origin}/${slugOf(key)}/`;
    const what = def.name;
    if (matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function') {
      try { await navigator.share({ title: 'Bangers and Smash!', text: `Try my race: ${what}`, url }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast(`Link copied: ${what}. Send it to a friend!`); }
    catch { window.prompt('Copy this link and send it to a friend:', url); }
  } catch { toast('Could not make a link for this race.'); }
}
$('ed-back-race').onclick = (e) => { e.currentTarget.blur(); backToRace(); };
$('back-editor').onclick = (e) => { e.currentTarget.blur(); if (editor.def) openEditor(editor.def, true); };
$('home-btn').addEventListener('pointerdown', (e) => e.preventDefault());   // (never takes focus: Space stays the boost)
$('home-btn').addEventListener('click', (e) => { if (mode === 'edit') editor.cb.onClose(editor.def); else showMenu(); e.currentTarget.blur(); });
$('share-btn').addEventListener('pointerdown', (e) => e.preventDefault());   // never take focus, so Space stays the boost
$('share-btn').addEventListener('click', (e) => { if (mode === 'drive') shareRace(); e.currentTarget.blur(); });

// ----- a track a friend sent as a link (see src/trackLink.js): offer to drive it, edit it or keep it
async function openSharedTrack(packed) {
  const d = await unpackTrack(packed);
  const qs = new URLSearchParams(location.search), want = VEHICLES.find((v) => v.id === qs.get('car')), wantVan = qs.get('van') === '1';   // the sender's car and caravan (older links have neither)
  history.replaceState(null, '', HOME_PATH);                              // so a reload does not ask again
  if (!d) { toast('That track link did not work. Ask your friend to send it again.'); return; }
  const box = $('shared-track'), close = () => { box.hidden = true; };
  const km = (new Track(d).length / 1000).toFixed(2);
  $('shared-title').textContent = d.name; $('shared-info').textContent = `${km} km lap${want ? ` \u00b7 ${want.name}${wantVan && TOW_CARS.includes(want.id) && !caravanBlocked() ? ' + caravan' : ''}` : ''}`;
  $('shared-edit').hidden = matchMedia('(pointer: coarse)').matches;            // the editor needs a desktop computer
  const driveIt = (solo) => {
    close();
    if (want) {
      opts.caravan = wantVan && TOW_CARS.includes(want.id) && !caravanBlocked(); store.set('cr.opts', opts);
      if (want.id !== selectedVehicle().id) {                                       // a new car needs a fresh start: remember the track and drive it straight away after the reload
        try { sessionStorage.setItem('cr.shareDrive', packed); if (solo) sessionStorage.setItem('cr.shareSolo', '1'); localStorage.setItem('cr.vehicle', want.id); location.reload(); return; } catch { /* storage unavailable: drive with the current car */ }
      }
      syncCaravan();
    }
    pendingTest = !!solo;                                                         // solo: just your own car on the track, like a Test Drive from the editor
    startDriving(d);
  };
  $('shared-drive').onclick = () => driveIt(false);
  $('shared-solo').onclick = () => driveIt(true);
  $('shared-edit').onclick = () => { close(); openEditor(d); };
  $('shared-save').onclick = () => {
    const all = userTracks(); let name = d.name, n = 2;
    while (all[name]) name = `${d.name.slice(0, 34)} (${n++})`;                 // never overwrite a track you already have
    saveUserTrack({ ...d, name }); renderMenu(); toast(`Saved "${name}" to your tracks.`); close();
  };
  $('shared-mp').onclick = () => {                                              // save the track, go to the multiplayer screen with it already picked
    const all = userTracks(); let name = d.name, n = 2;
    if (all[name] && JSON.stringify(all[name]) !== JSON.stringify(d)) { while (all[name]) name = `${d.name.slice(0, 34)} (${n++})`; }
    if (!all[name]) saveUserTrack({ ...d, name });
    close(); $('btn-multiplayer').click();
    setTimeout(() => {                                                          // (the lobby's "My tracks" list is filled in just after the click)
      const home = $('mp-home-track'), lobby = $('mp-track'), key = `custom:${name}`;
      home.querySelector('optgroup[data-custom-tracks]')?.remove();
      const grp = lobby.querySelector('optgroup[data-custom-tracks]');
      if (grp) home.appendChild(grp.cloneNode(true));
      if ([...home.options].some((o) => o.value === key)) { home.value = key; home.dispatchEvent(new Event('change')); toast(`"${name}" is picked: enter your name and make a room.`); }
    }, 60);
  };
  $('shared-close').onclick = close;
  box.hidden = false;
  if (autoDrive) $(autoSolo ? 'shared-solo' : 'shared-drive').click();
}
let autoDrive = false, autoSolo = false;
{
  let again = null; try { again = sessionStorage.getItem('cr.shareDrive'); sessionStorage.removeItem('cr.shareDrive'); autoSolo = sessionStorage.getItem('cr.shareSolo') === '1'; sessionStorage.removeItem('cr.shareSolo'); } catch { /* storage unavailable */ }
  const packed = again || packedFromHash(location.hash);
  if (packed) { autoDrive = !!again; openSharedTrack(packed); }
}

// What the story mode (storyMode.js) needs from the game: start a track, go back to the menu, hold the race still, read the settings.
window.__app = { car, get visual() { return visual; }, replayRec, replay, sound, startDriving, showMenu, makeTemplate, opts, derby, freeze(v) { frozen = !!v; } };

// ---- "Get the app": Chrome, Edge, Silk (Fire tablets) and Android offer a real install; iPhone and iPad need Share > Add to Home Screen, so the button explains that
{
  const btn = document.getElementById('btn-install'); let offer = null;
  const standalone = () => (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (btn && !standalone()) {
    if (ios) btn.hidden = false;
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; btn.hidden = false; });
    addEventListener('appinstalled', () => { offer = null; btn.hidden = true; });
    btn.onclick = async () => {
      if (offer) { try { offer.prompt(); await offer.userChoice; } catch { /* closed */ } offer = null; btn.hidden = true; }
      else toast(ios ? 'Tap the Share button, then "Add to Home Screen"' : 'Use your browser menu, then "Install app" or "Add to Home screen"');
    };
  }
}
