import { modelBytes } from './modelCache.js';
import { caravanBlocked, CARAVAN_DESKTOP_ONLY } from './caravanPhone.js';
import * as THREE from 'three';
import { CarVisual, RIVAL_LOOKS, MODEL } from './carVisual.js';
import { CAR } from './vehicle.js';
import { SPECS } from './damage.js';
import { Multiplayer } from './multiplayer.js';
import { TOW_CARS, CARAVAN_INFO } from './caravan.js';
import { assetUrl } from './assetVersion.js';
import { vehiclePhysicsProfile } from './vehiclePhysicsProfiles.js';
import { TIER_NAMES, detectTier, probeDevice } from './quality.js';

// Player vehicle catalogue. Add the model here and point `physicsProfile` at the matching
// entry in vehiclePhysicsProfiles.js. Physics stays platform-independent and shared by all modes.
export const VEHICLES = [
  { id: 'escort', name: 'The Furry Dice Special', url: 'cars/escort-shrink.glb', fit: 'auto', targetLength: 4.05, damageMul: 1.15, physicsProfile: 'escort' },
  { id: 'bmw', name: 'German Beema', url: 'cars/bmw-SHRINK.glb', fit: 'auto', targetLength: 4.33, damageMul: 1.0, physicsProfile: 'bmw' },
  {
    id: 'mini',
    name: 'Mini Roundabout',
    description: 'A pocket-sized classic! Change the plugs and pot-noodle your way around corners.',
    url: 'cars/mini-SHRINK.glb',
    fit: 'auto',
    targetLength: 3.05,
    damageMul: 1.2,                  // pocket-sized: not much metal to crumple
    physicsProfile: 'mini',
    neutralBody: true,               // off-white paint: rivals recolour the body panels rather than turning the hue (see carVisual recolour)
  },
  {
    id: 'french-cheese',
    name: 'French Cheese',
    description: 'A bouncy French classic! Smooth enough to carry 24 eggs across a field!',
    url: 'cars/french-cheese-SHRINK.glb',
    fit: 'auto',
    targetLength: 3.83,
    damageMul: 1.25,                 // tin-can bodywork: crumples easily
    physicsProfile: 'french-cheese',
  },
  {
    id: 'panda',
    name: 'Cuddly Panda',
    description: 'Eats, shoots and leaves!',
    url: 'cars/panda-SHRINK.glb',
    fit: 'auto',
    targetLength: 3.54,
    damageMul: 1.15,                 // small and light: not much to crumple
    physicsProfile: 'panda',
  },
  {
    id: 'mobility-car',
    name: 'Mobile Chariot',
    description: 'A fiberglass deathtrap which rolled with the times... literally!',
    url: 'cars/mobility-car-SHRINK.glb',
    fit: 'auto',
    targetLength: 2.9,
    damageMul: 1.4,                  // fibreglass shell: cracks up at the first knock
    physicsProfile: 'mobility-car',
  },
  {
    id: 'volvo',
    name: 'Swedish Meatballs',
    description: 'Handy for shifting junk up hills!',
    url: 'cars/volvo-SHRINK.glb',
    fit: 'auto',
    targetLength: 4.79,
    damageMul: 0.9,                  // built like a brick: takes 10% less from every hit
    physicsProfile: 'volvo',
  },
  {
    id: 'saab',
    name: 'WASAABI',
    description: 'I used to be a JET you know!',
    url: 'cars/saab-SHRINK.glb',
    fit: 'auto',
    targetLength: 4.66,
    damageMul: 0.95,                 // solid Swedish steel: a touch tougher than average
    physicsProfile: 'saab',
  },
  {
    id: 'v8-pilot',
    name: 'Classic Oil Burner',
    description: "Mum drove it, Dad fixed it. A smokin' V8 bruiser!",
    url: 'cars/v8-pilot-SHRINK.glb',
    fit: 'auto',
    targetLength: 4.44,
    damageMul: 0.85,                 // a bruiser: takes 15% less from every hit
    physicsProfile: 'v8-pilot',
  },
  {
    id: 'campervan',
    name: 'Happy Camper',
    url: 'cars/campervan-shrink.glb',
    fit: 'auto',
    targetLength: 4.50,
    damageMul: 1.1,                  // thin tin: crumples a little easier
    physicsProfile: 'campervan',
  },
  {
    id: 'bus',
    name: 'Rootmaster',
    description: "She's got a ticket to ride... and she don't care!",
    url: 'cars/bus-SHRINK.glb',
    fit: 'auto',
    targetLength: 6.4,               // a real Routemaster is 8.4m: shortened so it still fits the tracks
    damageMul: 0.7,                  // a double-decker full of steel: shrugs most hits off
    physicsProfile: 'bus',
  },
  {
    id: 'big-apple',
    name: 'Big Apple',
    description: 'A fair ride and double the cost for tourists!',
    url: 'cars/yellow-taxi-SHRINK.glb',
    fit: 'auto',
    targetLength: 5.2,
    damageMul: 0.8,                  // a big old yellow cab: built like a tank
    physicsProfile: 'big-apple',
  },
  { id: 'car', name: 'Mr Muscle', url: 'cars/dodge-shrink.glb', fit: 'auto', targetLength: 4.89, damageMul: 0.95, physicsProfile: 'car' },
  {
    id: 'police',
    name: 'Hills Street Blue',
    description: 'And Hey!... let\'s be careful out there.',
    url: 'cars/police-car-SHRINK.glb',
    fit: 'auto',
    targetLength: 5.0,
    damageMul: 0.95,                 // a big old cruiser: a touch tougher than average
    physicsProfile: 'police',
  },
  {
    id: 'morris-traveller',
    name: 'The Morris Dancer',
    description: 'A woodie! Half-timbered, upright and cheerful, it dances round the corners rather than racing round them.',
    url: 'cars/morris-traveller-SHRINK.glb',
    fit: 'auto',
    targetLength: 3.75,
    damageMul: 1.1,                  // a light 1960s estate
    physicsProfile: 'morris-traveller',
  },
  {
    id: 'milk-float',
    name: 'The Gold Top',
    description: 'Silent, heavy and quick off the mark! Top of the milk, bottom of the speed chart, and the crates rattle on every corner.',
    url: 'cars/milk-float-SHRINK.glb',
    fit: 'auto',
    targetLength: 3.7,
    damageMul: 0.95,                 // a tall steel box on a heavy battery frame
    physicsProfile: 'milk-float',
    neutralBody: true,
  },
  {
    id: 'mini-cooper',
    name: 'Mini Cooper',
    description: 'The giant-killer of 1960s touring cars! Tiny, tuned and cheeky round the corners.',
    url: 'cars/mini-cooper-SHRINK.glb',
    fit: 'auto',
    targetLength: 3.05,
    damageMul: 1.2,                  // pocket-sized: not much metal to crumple
    physicsProfile: 'mini-cooper',
    neutralBody: true,
    classic: true,                   // one of the period racing cars
  },
  {
    id: 'austin-a40',
    name: 'Austin A40',
    description: 'The A40 Farina! A tidy little British saloon with a big boot and bigger ambitions.',
    url: 'cars/austin-a40-SHRINK.glb',
    fit: 'auto',
    targetLength: 3.75,
    damageMul: 1.1,                  // a light 1960s saloon
    physicsProfile: 'austin-a40',
    neutralBody: true,
    classic: true,                   // one of the period racing cars
  },
  {
    id: 'hillman-imp',
    name: 'Hillman Imp',
    description: 'The Imp! Rear engine, flickable, and a giant-killer in the touring car races.',
    url: 'cars/hillman-imp-SHRINK.glb',
    fit: 'auto',
    targetLength: 3.43,
    damageMul: 1.1,
    physicsProfile: 'hillman-imp',
    neutralBody: true,
    classic: true,                   // one of the period racing cars
  },
  {
    id: 'jaguar-mk2',
    name: 'Jaguar MK2',
    description: 'The Mk2 Jaguar! Big, fast, and the touring car champion that every other saloon wanted to beat.',
    url: 'cars/jaguar-mk2-SHRINK.glb',
    fit: 'auto',
    targetLength: 4.58,
    damageMul: 1.0,
    physicsProfile: 'jaguar-mk2',
    neutralBody: true,
    classic: true,                   // one of the period racing cars
  },
  {
    id: 'ford-anglia',
    name: 'Ford Anglia',
    description: 'The Anglia 105E! Backwards-sloping rear window, forwards-sloping attitude.',
    url: 'cars/ford-anglia-SHRINK.glb',
    fit: 'auto',
    targetLength: 3.98,
    damageMul: 1.1,                  // a light 1960s saloon
    physicsProfile: 'ford-anglia',
    neutralBody: true,
    classic: true,                   // one of the period racing cars
  },
  {
    id: 'lotus-cortina',
    name: 'Lotus Cortina',
    description: 'Team Lotus, 1964! Light, white and sideways round every corner. The first of the classic racers.',
    url: 'cars/lotus-cortina-SHRINK.glb',
    fit: 'auto',
    targetLength: 4.19,
    damageMul: 1.05,                 // a thin-skinned 1960s racer
    physicsProfile: 'lotus-cortina',
    neutralBody: true,               // white paint: rivals recolour the body panels rather than turning the hue
    classic: true,                   // one of the period racing cars (the set Racing at the Palace offers)
  },
  {
    id: 'motor-home', name: 'The Marriage Wrecker', url: 'cars/motorhome-SHRINK.glb',
    fit: 'auto', targetLength: 4.85, damageMul: 0.8, physicsProfile: 'motor-home',
  },
];

// Every device now loads the same car files (they are small enough: about 0.5-1.5 MB each, the same textures on phones and computers).
// modelUrl stays as the one place that turns a car's identity (`url`, which multiplayer matches on) into the file to fetch.
export function modelUrl(url) { return url; }

const KEY = 'cr.vehicle';
const MP_RESTORE_KEY = 'cr.mpVehicleRestore';
const fallback = VEHICLES.find((v) => v.id === 'car');      // (the Dodge: what an unknown vehicle id turns into)
const DEFAULT_ID = 'escort';      // (the car you start with, until you pick another: The Furry Dice Special)

// Keep a pristine copy of the original car dimensions before a selected vehicle profile mutates CAR.
// Remote multiplayer cars must use THEIR dimensions, not the local player's Motor Home dimensions.
const BASE_CAR = {
  mass: CAR.mass,
  wheelbase: CAR.wheelbase,
  frontWeight: CAR.frontWeight,
  track: CAR.track,
  wheelRadius: CAR.wheelRadius,
  mountY: CAR.mountY,
  inertia: { ...CAR.inertia },
  susp: { ...CAR.susp },
  tyre: { ...CAR.tyre },
  engine: { ...CAR.engine },
  aero: { ...CAR.aero },
  steer: { ...CAR.steer },
  boost: { ...CAR.boost },
  brakeBias: CAR.brakeBias,
  wallBounce: CAR.wallBounce,
};

// A mode can lend the player a particular vehicle for a while without touching their saved choice (The Getaway: the Dodge or the police car).
let forced = null;
export function forceVehicle(id) { forced = id ? vehicleById(id).id : null; }
export const forcedVehicle = () => forced;

export function selectedVehicle() {
  if (forced) return vehicleById(forced);
  let id = DEFAULT_ID;
  try { id = localStorage.getItem(KEY) || id; } catch { /* storage unavailable */ }
  return VEHICLES.find((v) => v.id === id) || VEHICLES.find((v) => v.id === DEFAULT_ID);
}

export function vehicleById(id) {
  return VEHICLES.find((v) => v.id === id) || fallback;
}

// Kick off the selected GLB download as soon as this module loads. modelCache.js keeps the bytes, so the car's scene
// takes them the moment it asks for the model (and never downloads them a second time), reducing the blank wait.
try { modelBytes(assetUrl(modelUrl(selectedVehicle().url))).catch(() => {}); } catch { /* preload is optional */ }

export function physicsForVehicle(config) {
  const p = vehiclePhysicsProfile(config?.physicsProfile || config?.id || 'car');
  return {
    ...BASE_CAR,
    ...p,
    inertia: { ...BASE_CAR.inertia, ...p.inertia },
    susp: { ...BASE_CAR.susp, ...p.susp },
    tyre: { ...BASE_CAR.tyre, ...p.tyre },
    engine: { ...BASE_CAR.engine, ...p.engine },
    aero: { ...BASE_CAR.aero, ...p.aero },
    steer: { ...BASE_CAR.steer, ...p.steer },
    boost: { ...BASE_CAR.boost, ...p.boost },
  };
}

export function multiplayerVehicleSpec(id) {
  const config = vehicleById(id);
  const p = physicsForVehicle(config);
  const body = p.body || {};
  return {
    id: config.id,
    mass: Math.max(400, Number(p.mass) || BASE_CAR.mass),
    width: Math.max(1.2, Number(body.width) || 1.85),
    length: Math.max(2.5, Number(body.length) || Number(config.targetLength) || 4.60),
    damageMul: Math.max(0.5, Math.min(1.5, Number(p.mpDamageMul ?? config.damageMul ?? 1) || 1)),
  };
}

function restHeightForVehicle(config) {
  const sp = physicsForVehicle(config);
  const sprungFront = sp.mass * sp.frontWeight / 2;
  const staticCompression = sprungFront * 9.81 / sp.susp.kFront;
  return sp.wheelRadius + (sp.susp.free - staticCompression) - sp.mountY;
}

function makeHull(b) {
  const p = [];
  const hx = b.width / 2, hz = b.length / 2;
  const rhx = b.roofWidth / 2, rhz = b.roofLength / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    p.push(new THREE.Vector3(hx * sx, b.bottom, hz * sz));
    p.push(new THREE.Vector3(hx * sx, b.shoulder, hz * sz));
    p.push(new THREE.Vector3(rhx * sx, b.roof, rhz * sz));
  }
  p.push(new THREE.Vector3(hx, b.shoulder, 0), new THREE.Vector3(-hx, b.shoulder, 0));
  p.push(new THREE.Vector3(0, b.roof, rhz), new THREE.Vector3(0, b.roof, -rhz));
  return p;
}

const CAR_DEFAULTS = { ...CAR };       // (before any profile is applied)
const specCache = new Map();
/** The full Vehicle spec for one catalogue vehicle (a copy of CAR with that vehicle's physics): what a rival of that kind drives with. */
export function specForVehicle(cfg) {
  if (specCache.has(cfg.id)) return specCache.get(cfg.id);
  const p = physicsForVehicle(cfg);
  const s = {
    ...CAR_DEFAULTS,
    mass: p.mass, frontWeight: p.frontWeight, wheelbase: p.wheelbase, track: p.track, wheelRadius: p.wheelRadius, mountY: p.mountY,
    inertia: { ...p.inertia }, susp: { ...p.susp }, tyre: { ...p.tyre }, engine: { ...p.engine },
    brakeTotal: (p.brakeG ?? 1.35) * p.mass * 9.81, brakeBias: p.brakeBias, wallBounce: p.wallBounce,
    aero: { ...p.aero }, steer: { ...p.steer }, boost: { ...p.boost },
    profileName: p.reference || cfg.name,
    rollGuard: p.rollGuard || 0,
  };
  if (p.body) { s.hull = makeHull(p.body); s.body = { width: p.body.width, length: p.body.length }; }
  specCache.set(cfg.id, s);
  return s;
}

/** Jamboree: the vehicles a rival can be - everything, the bus, campervan and motorhome too. (List a vehicle id here to keep it out.) */
export const JAMBOREE_EXCLUDE = [];
export const jamboreePool = () => VEHICLES.filter((v) => !JAMBOREE_EXCLUDE.includes(v.id));

// Apply the selected profile BEFORE main.js creates its Vehicle. Physics and damage toughness
// now live in the same vehicle definition instead of a separate side-effect module.
// (a small deep copy of plain data: structuredClone would stop the whole game starting on an older browser, from before 2022)
const deepCopy = (v) => (v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(deepCopy) : Object.fromEntries(Object.keys(v).map((k) => [k, deepCopy(v[k])])));
const PLAIN_CAR = deepCopy(CAR);                 // the car as written in vehicle.js, so a swap starts clean (a key one vehicle adds must not leak into the next)
const PLAYER_MUL = deepCopy(SPECS.player.mul || null);
export function applySelectedProfile() {
  const cfg = selectedVehicle();
  for (const k of Object.keys(CAR)) if (!(k in PLAIN_CAR)) delete CAR[k];
  Object.assign(CAR, deepCopy(PLAIN_CAR), specForVehicle(cfg));

  const base = PLAYER_MUL || {};
  if (cfg.damageMul && cfg.damageMul !== 1) {
    SPECS.player.mul = {
      front: (base.front ?? 1) * cfg.damageMul,
      back: (base.back ?? 1) * cfg.damageMul,
      left: (base.left ?? 1) * cfg.damageMul,
      right: (base.right ?? 1) * cfg.damageMul,
      roof: (base.roof ?? 1) * cfg.damageMul,
    };
  } else if (PLAYER_MUL) SPECS.player.mul = { ...PLAYER_MUL }; else delete SPECS.player.mul;
}

/** The game (main.js) registers how to change vehicle without a reload; until it does (or when it cannot), a change reloads the page as it used to. */
// (kept on window: bootstrap.js loads this file with a ?v= query and main.js without, so there are two copies of the module)
export function onVehicleSwap(fn) { window.__swapVehicle = fn; }
export function pickVehicle(id, reload = () => location.reload()) {
  try { localStorage.setItem(KEY, vehicleById(id).id); } catch { /* storage unavailable */ }
  if (window.__swapVehicle) { try { if (window.__swapVehicle(vehicleById(id).id) !== false) return; } catch (e) { console.warn('vehicle swap failed, reloading', e); } }
  reload();
}

applySelectedProfile();

/**
 * A little gallery of every vehicle (a picture and a name each) instead of a dropdown, so all the choices are visible at a
 * glance. The pictures are cars/thumbs/<id>.webp - made by tools/make-vehicle-thumbs.py; a car without one just shows its name.
 * Picking a different car calls `onPick(id)` (which reloads the page, as the physics profile is chosen before the game starts).
 */
function buildVehicleGallery(onPick, extraClass = '') {
  const gallery = document.createElement('div');
  gallery.className = `vgallery ${extraClass}`.trim();
  gallery.setAttribute('role', 'radiogroup');
  gallery.setAttribute('aria-label', 'Choose your vehicle');
  const current = selectedVehicle().id;
  for (const vehicle of VEHICLES) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'vcard';
    card.dataset.id = vehicle.id;
    if (vehicle.classic) card.dataset.classic = '1';
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', String(vehicle.id === current));
    card.title = vehicle.description ? `${vehicle.name} - ${vehicle.description}` : vehicle.name;
    const img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.draggable = false;
    img.addEventListener('error', () => img.remove());
    img.src = assetUrl(`cars/thumbs/${vehicle.id}.webp`);
    const name = document.createElement('span');
    name.textContent = vehicle.name;
    card.append(img, name);
    card.addEventListener('click', () => { if (vehicle.id !== selectedVehicle().id) onPick(vehicle.id); });
    gallery.appendChild(card);
  }
  window.addEventListener('vehiclechange', () => { const now = selectedVehicle().id; for (const c of gallery.querySelectorAll('.vcard[data-id]')) if (c.dataset.id !== 'caravan') c.setAttribute('aria-checked', String(c.dataset.id === now)); });
  return gallery;
}

function addVehicleSelector() {
  const slot = document.getElementById('menu-vehicle-choice');
  if (!slot || slot.querySelector('.vgallery')) return;
  const heading = document.createElement('div');
  heading.className = 'vgallery-title';
  heading.textContent = 'Choose your vehicle';
  const gallery = buildVehicleGallery((id) => pickVehicle(id));
  slot.append(heading, gallery);
  addCaravanCard(gallery);
}

/**
 * The caravan sits in the gallery as a card of its own. It is greyed out until a car that can tow it (see TOW_CARS) is picked;
 * after that, clicking it hitches / unhitches it. The state lives in the hidden #opt-caravan checkbox that main.js saves.
 */
function addCaravanCard(gallery) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'vcard caravan-card';
  card.dataset.id = 'caravan';
  card.setAttribute('role', 'checkbox');
  const img = new Image();
  img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
  img.addEventListener('error', () => img.remove());
  img.src = assetUrl('cars/thumbs/caravan.webp');
  const name = document.createElement('span');
  name.textContent = CARAVAN_INFO.name;
  card.append(img, name);
  let towable = TOW_CARS.includes(selectedVehicle().id);
  const blocked = caravanBlocked();
  const checkbox = () => document.getElementById('opt-caravan');
  const sync = () => {
    const on = towable && !blocked && !!checkbox()?.checked;
    card.classList.toggle('disabled', !towable || blocked);
    card.classList.toggle('on', on);
    card.setAttribute('aria-checked', String(on));
    card.setAttribute('aria-disabled', String(!towable));
    card.title = blocked ? `${CARAVAN_INFO.name} - ${CARAVAN_DESKTOP_ONLY}` : towable ? `${CARAVAN_INFO.name} - ${CARAVAN_INFO.blurb}` : `${CARAVAN_INFO.name} - pick The Furry Dice Special, Swedish Meatballs, WASAABI or German Beema to tow it`;
  };
  card.addEventListener('click', () => {
    const cb = checkbox();
    if (blocked) { window.dispatchEvent(new Event('caravan-desktop-only')); return; }
    if (!towable || !cb) return;
    cb.checked = !cb.checked;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
    sync();
  });
  window.addEventListener('change', (e) => { if (e.target?.id === 'opt-caravan') sync(); });
  window.addEventListener('vehiclechange', () => { towable = TOW_CARS.includes(selectedVehicle().id); sync(); });
  addEventListener('load', sync);
  sync();
  gallery.appendChild(card);
}

// Multiplayer gets its own obvious vehicle selector on BOTH the Create and Join screens.
// Changing vehicle needs one reload because the local physics profile is chosen before main.js
// creates the Vehicle. Preserve the form and reopen the same multiplayer screen afterwards.
function rememberMultiplayerScreen(screen) {
  const data = {
    screen,
    homeName: document.getElementById('mp-name')?.value || '',
    joinName: document.getElementById('mp-join-name')?.value || '',
    code: document.getElementById('mp-code')?.value || '',
  };
  try { sessionStorage.setItem(MP_RESTORE_KEY, JSON.stringify(data)); } catch { /* storage unavailable */ }
}

function changeMultiplayerVehicle(id, screen) {
  pickVehicle(id, () => { rememberMultiplayerScreen(screen); location.reload(); });          // (swapped in place when it can be; the reload is the fallback)
}

function addMultiplayerVehicleSelector(containerId, selectId, screen) {
  const container = document.getElementById(containerId);
  if (!container || container.querySelector('.vgallery')) return;

  const nameInput = document.getElementById(screen === 'join' ? 'mp-join-name' : 'mp-name');
  const nameLabel = nameInput?.closest('label');
  if (!nameLabel) return;

  const field = document.createElement('div');
  field.className = 'mp-field';
  field.id = selectId;
  const gallery = buildVehicleGallery((id) => changeMultiplayerVehicle(id, screen), 'small');
  addCaravanCard(gallery);
  field.append('Vehicle', gallery);
  nameLabel.insertAdjacentElement('afterend', field);
}

function restoreMultiplayerScreenAfterReload() {
  let data = null;
  try {
    const raw = sessionStorage.getItem(MP_RESTORE_KEY);
    if (raw) data = JSON.parse(raw);
    sessionStorage.removeItem(MP_RESTORE_KEY);
  } catch { /* storage unavailable */ }
  if (!data) return;

  addEventListener('load', () => {
    setTimeout(() => {
      document.getElementById('btn-multiplayer')?.click();
      if (data.homeName) document.getElementById('mp-name').value = data.homeName;
      if (data.screen === 'join') {
        document.getElementById('mp-join-show')?.click();
        if (data.joinName) document.getElementById('mp-join-name').value = data.joinName;
        if (data.code) document.getElementById('mp-code').value = data.code;
      }
    }, 0);
  }, { once: true });
}

// White/grey motor-home textures do not respond much to the car's hue-rotation recolouring.
// Keep the Motorhome's existing broad tint, but give the dark BMW its own texture recolouring
// so the paint becomes a proper rival colour instead of black with coloured edges.
const bmwTextureCache = new WeakMap();
const bmwMaterialBase = new WeakMap();

function isBmwDetailMaterial(m) {
  const name = String(m?.name || '').toLowerCase();
  return /glass|window|windscreen|windshield|tyre|tire|wheel|rim|chrome|light|lamp|indicator|bumper|trim|plate|number|badge|grill|grille|mirror|interior|seat/.test(name)
    || m?.transparent || (m?.opacity ?? 1) < 0.98;
}

function recolourBmwPaintTexture(source, look) {
  if (!source?.image || !look?.tint) return null;
  let perTexture = bmwTextureCache.get(source);
  if (!perTexture) bmwTextureCache.set(source, perTexture = new Map());
  const key = look.tint >>> 0;
  if (perTexture.has(key)) return perTexture.get(key);

  let out = null;
  try {
    const img = source.image;
    const w = img.width || img.naturalWidth || img.videoWidth;
    const h = img.height || img.naturalHeight || img.videoHeight;
    if (!w || !h) throw new Error('texture image has no size');

    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const image = ctx.getImageData(0, 0, w, h);
    const px = image.data;

    const tr = (key >> 16) & 255;
    const tg = (key >> 8) & 255;
    const tb = key & 255;
    const targetMax = Math.max(1, tr, tg, tb);

    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
      const sat = hi - lo;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      // The source BMW paint is very dark and mostly neutral. Work on dark/medium-low-saturation
      // pixels, but leave absolute black alone so tyre gaps, deep trim and shadows stay black.
      if (luma < 18 || luma > 150 || sat > 58) continue;

      // Fade in through the darkest tones and fade out before bright chrome/reflections.
      const darkIn = Math.max(0, Math.min(1, (luma - 18) / 28));
      const brightOut = Math.max(0, Math.min(1, (150 - luma) / 45));
      const neutral = Math.max(0, Math.min(1, (58 - sat) / 42));
      const strength = darkIn * brightOut * neutral;
      if (strength <= 0) continue;

      // Lift black paint enough for the rival colour to read, while preserving the source shading.
      const value = 0.30 + (luma / 150) * 0.78;
      const nr = Math.min(255, tr / targetMax * 255 * value);
      const ng = Math.min(255, tg / targetMax * 255 * value);
      const nb = Math.min(255, tb / targetMax * 255 * value);
      px[i] = r + (nr - r) * strength;
      px[i + 1] = g + (ng - g) * strength;
      px[i + 2] = b + (nb - b) * strength;
    }

    ctx.putImageData(image, 0, 0);
    out = source.clone();
    out.image = canvas;
    out.needsUpdate = true;
  } catch (e) {
    console.warn('Could not selectively recolour German Beema paint texture.', e);
  }

  perTexture.set(key, out);
  return out;
}

function applyBmwLook(view, look, sourceView = null) {
  if (view.vehicleId !== 'bmw') return false;
  const colourVariant = view._bmwColourVariant === true;
  const sourceMats = sourceView?.mats || null;

  for (let i = 0; i < (view.mats || []).length; i++) {
    const m = view.mats[i];
    if (!m) continue;

    let base = bmwMaterialBase.get(m);
    if (!base) {
      const sourceMat = sourceMats?.[i];
      base = {
        map: sourceMat?.map || m.map,
        color: (sourceMat?.color || m.color).clone(),
      };
      bmwMaterialBase.set(m, base);
    }

    m.map = base.map;
    m.color.copy(base.color);

    if (colourVariant && look && !isBmwDetailMaterial(m)) {
      if (base.map) {
        const tex = recolourBmwPaintTexture(base.map, look);
        if (tex) m.map = tex;
      } else {
        m.color.set(look.tint);
      }
    }

    m.userData.base = m.color.clone();
    m.needsUpdate = true;
  }

  // Keep the simple far-distance proxy colour-coded without calling setPaint(), which would
  // re-enter _applyOwnLook. The player's own BMW is deliberately left in its original paint.
  if (colourVariant && look && view.material) {
    view.material.color.set(look.tint);
    view.material.userData.base = view.material.color.clone();
  }
  view._lookKey = -1;
  return true;
}

function tintMotorHome(view, look) {
  if (!look || view.vehicleId !== 'motor-home') return;
  for (const m of view.mats || []) {
    if (!m) continue;
    m.color.set(look.tint);
    m.userData.base = m.color.clone();
    m.needsUpdate = true;
  }
  view._lookKey = -1;
}

const originalApplyOwnLook = CarVisual.prototype._applyOwnLook;
CarVisual.prototype._applyOwnLook = function patchedApplyOwnLook() {
  if (applyBmwLook(this, this._ownLook)) return;
  originalApplyOwnLook.call(this);
  tintMotorHome(this, this._ownLook);
};

// Keep the existing, carefully measured car alignment. For differently modelled vehicles,
// load them normally, then fit the visible mesh to the selected physics footprint and ground it.
const originalLoad = CarVisual.prototype.load;
CarVisual.prototype.load = async function patchedVehicleLoad(url, explicitConfig) {
  const config = explicitConfig || (url ? VEHICLES.find((v) => v.url === url) || null : selectedVehicle());
  const profile = config ? physicsForVehicle(config) : null;
  if (config) {
    this.vehicleId = config.id;
    // A directly loaded BMW is the local/player car unless an adopt path marks this visual as remote afterwards.
    if (config.id === 'bmw') this._bmwColourVariant = false;
  }

  // Size the temporary loading car roughly like the selected vehicle so the player never starts
  // a race with an apparently empty track while a larger GLB is still downloading/decoding.
  if (profile?.body && this.placeholder) {
    this.placeholder.scale.set(profile.body.width / 1.85, 1, (config.targetLength || profile.body.length) / 4.85);
  }

  await originalLoad.call(this, assetUrl(modelUrl(url || config.url)));

  if (!config || !this.model) return;
  if (config.neutralBody) for (const m of this.mats || []) if (m.map) m.map.userData.neutralBody = true;

  const model = this.model;
  const holder = this.holder;

  // Re-apply the known-good original car measurements for a measured vehicle. Detach the
  // model while measuring it so Box3 cannot accidentally include the player's current world
  // position. That race could make the normal car end up far below the road if the GLB finished
  // loading after the menu/track had already positioned visual.root.
  if (config.fit === 'measured') {
    const wb = BASE_CAR.wheelbase;
    const s = wb / (MODEL.rearAxleX - MODEL.frontAxleX);
    const a = (1 - BASE_CAR.frontWeight) * wb;
    const restHeight = restHeightForVehicle(config);

    holder.remove(model);
    model.scale.setScalar(s);
    if (!MODEL.flip) {
      holder.rotation.y = Math.PI / 2;
      model.position.set(-MODEL.frontAxleX * s - a, 0, -MODEL.centerZ * s);
    } else {
      holder.rotation.y = -Math.PI / 2;
      model.position.set(a - MODEL.rearAxleX * s, 0, MODEL.centerZ * s);
    }
    model.updateMatrixWorld(true);
    const groundBox = new THREE.Box3().setFromObject(model);
    if (!groundBox.isEmpty() && Number.isFinite(groundBox.min.y)) {
      model.position.y = -restHeight - groundBox.min.y;
    } else {
      model.position.y = -restHeight - MODEL.groundY * s;
    }
    holder.add(model);
    this.restHeight = restHeight;
    return;
  }

  if (config.fit !== 'auto') return;

  holder.remove(model);

  model.position.set(0, 0, 0);
  model.scale.setScalar(1);
  model.updateMatrixWorld(true);

  let box = new THREE.Box3().setFromObject(model);
  if (box.isEmpty()) {
    holder.add(model);
    return;
  }

  const size = box.getSize(new THREE.Vector3());
  const longAxis = Math.max(size.x, size.z);
  const targetLength = profile?.body?.length || config.targetLength || 4.85;
  if (longAxis > 1e-6) model.scale.setScalar(targetLength / longAxis);

  model.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;

  // Ground every auto-fitted visible vehicle by the same suspension/rest-height rule as
  // the measured original car. Using body.bottom here made several cars look 5-11 cm airborne
  // even though their physics wheels were correctly resting on the road.
  const restHeight = restHeightForVehicle(config);
  model.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(model);
  model.position.y += -restHeight - box.min.y;

  holder.rotation.y = config.flip ? -Math.PI / 2 : Math.PI / 2;
  holder.add(model);
  this.restHeight = restHeight;
};

// Rivals normally clone the local player's model. In multiplayer another player may have chosen
// a different vehicle, so load that vehicle once instead of cloning the wrong one.
const originalAdopt = CarVisual.prototype.adopt;
CarVisual.prototype.adopt = function patchedAdopt(src, look) {
  const wanted = vehicleById(look?.vehicleId || src.vehicleId || fallback.id);

  // BMW rivals/remotes must start from a clean GLB, not from the already-recoloured clone path.
  // This keeps the local player's real dark paint untouched and gives every rival its own colour.
  if (wanted.id === 'bmw' && look) {
    if (this.loaded && this.vehicleId === 'bmw') {
      this._bmwColourVariant = true;
      this.setOwnLook(look);
      return true;
    }
    if (!this._bmwLoading) {
      this._bmwLoading = true;
      this.load(wanted.url, wanted)
        .then(() => {
          this.vehicleId = 'bmw';
          this._bmwColourVariant = true;
          this.setOwnLook(look);
        })
        .catch((e) => console.warn('Could not load German Beema rival.', e))
        .finally(() => { this._bmwLoading = false; });
    }
    return false;
  }
  if (wanted.id !== (src.vehicleId || fallback.id)) {
    if (this.loaded && this.vehicleId === wanted.id) return true;
    if (!this._vehicleLoading) {
      this._vehicleLoading = true;
      this.load(wanted.url, wanted)
        .then(() => {
          this._bmwColourVariant = wanted.id === 'bmw';
          if (look) this.setOwnLook(look);
        })
        .catch((e) => console.warn('Could not load remote player vehicle.', e))
        .finally(() => { this._vehicleLoading = false; });
    }
    return false;
  }

  const ok = originalAdopt.call(this, src, look);
  if (!ok) return ok;
  this.vehicleId = src.vehicleId;
  tintMotorHome(this, look);
  return ok;
};

// ---------------------------------------------------------------- multiplayer vehicle identity
/** Is this player towing the caravan? (ticked, and on a car that can tow it) */
function towingNow() {
  if (!TOW_CARS.includes(selectedVehicle().id)) return false;
  const cb = document.getElementById('opt-caravan');
  if (cb) return !!cb.checked;
  try { return !!JSON.parse(localStorage.getItem('cr.opts') || '{}').caravan; } catch { return false; }
}
// Keep the existing multiplayer protocol intact and add one small optional message. Each player
// announces their vehicle after joining; the host stores it in the normal lobby roster and
// broadcasts that roster. Old/missing values safely fall back to the car.
function syncVehicleLooks(players) {
  for (const p of players || []) {
    if (!Number.isInteger(p.hue) || !RIVAL_LOOKS[p.hue]) continue;
    RIVAL_LOOKS[p.hue].vehicleId = vehicleById(p.vehicleId).id;
  }
}

function wrapVehicleHandlers(net) {
  if (net._vehicleHandlersWrapped) return;
  net._vehicleHandlersWrapped = true;

  const onLobby = net.h.onLobby;
  net.h.onLobby = (players, ...rest) => {
    syncVehicleLooks(players);
    return onLobby?.(players, ...rest);
  };

  const onState = net.h.onState;
  net.h.onState = (id, state) => {
    const info = net.players.get(id);
    if (info && Number.isInteger(info.hue) && RIVAL_LOOKS[info.hue]) {
      RIVAL_LOOKS[info.hue].vehicleId = vehicleById(info.vehicleId).id;
    }
    return onState?.(id, state);
  };
}

const originalCreateRoom = Multiplayer.prototype.createRoom;
Multiplayer.prototype.createRoom = async function patchedCreateRoom(name, ...rest) {   // ...rest: createRoom(name, resumeCode) re-opens a saved room
  wrapVehicleHandlers(this);
  const code = await originalCreateRoom.call(this, name, ...rest);
  const mine = this.players.get(this.selfId);
  if (mine) {
    mine.vehicleId = selectedVehicle().id;
    mine.caravan = towingNow();
    syncVehicleLooks(this.players.values());
    this._broadcastLobby();
  }
  return code;
};

const originalJoinRoom = Multiplayer.prototype.joinRoom;
Multiplayer.prototype.joinRoom = async function patchedJoinRoom(code, name, ...rest) {
  wrapVehicleHandlers(this);
  const joined = await originalJoinRoom.call(this, code, name, ...rest);
  if (this.hostConn && this.hostConn.open) {
    this.hostConn.send({ t: 'vehicle', vehicleId: selectedVehicle().id, caravan: towingNow() });
  }
  return joined;
};

// A guest who rejoined a lobby (the host's tab was paused or reloaded) tells the host which car they picked, as on first joining.
const originalRejoinOpen = Multiplayer.prototype._onRejoinOpen;
Multiplayer.prototype._onRejoinOpen = function patchedRejoinOpen(conn) {
  originalRejoinOpen.call(this, conn);
  conn.send({ t: 'vehicle', vehicleId: selectedVehicle().id, caravan: towingNow() });
};

const originalHostMessage = Multiplayer.prototype._onHostMessage;
Multiplayer.prototype._onHostMessage = function patchedHostMessage(id, msg) {
  if (msg && msg.t === 'vehicle') {
    const p = this.players.get(id);
    if (!p) return;
    p.vehicleId = vehicleById(msg.vehicleId).id;
    p.caravan = !!msg.caravan && TOW_CARS.includes(p.vehicleId);
    syncVehicleLooks(this.players.values());
    this._broadcastLobby();
    return;
  }
  return originalHostMessage.call(this, id, msg);
};

const originalLeave = Multiplayer.prototype.leave;
Multiplayer.prototype.leave = function patchedLeave() {
  for (const look of RIVAL_LOOKS) delete look.vehicleId;
  return originalLeave.call(this);
};

addVehicleSelector();
addMultiplayerVehicleSelector('mp-home', 'mp-vehicle', 'home');
addMultiplayerVehicleSelector('mp-join', 'mp-join-vehicle', 'join');
restoreMultiplayerScreenAfterReload();