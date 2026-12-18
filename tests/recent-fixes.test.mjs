import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const solo = readFileSync(new URL('../src/soloRacePosition.js', import.meta.url), 'utf8');
const multiplayer = readFileSync(new URL('../src/multiplayerRace.js', import.meta.url), 'utf8');
const celebration = readFileSync(new URL('../src/raceCelebration.js', import.meta.url), 'utf8');
const camper = readFileSync(new URL('../src/campervanVehicle.js', import.meta.url), 'utf8');
const vehicleChoice = readFileSync(new URL('../src/vehicleChoice.js', import.meta.url), 'utf8');
const vehicleProfiles = readFileSync(new URL('../src/vehiclePhysicsProfiles.js', import.meta.url), 'utf8');
const templates = readFileSync(new URL('../src/templates.js', import.meta.url), 'utf8');
const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const editor = readFileSync(new URL('../src/editor.js', import.meta.url), 'utf8');
const editorPreview = readFileSync(new URL('../src/editorPreview.js', import.meta.url), 'utf8');
const cameraOrbit = readFileSync(new URL('../src/cameraOrbit.js', import.meta.url), 'utf8');
const assetVersion = readFileSync(new URL('../src/assetVersion.js', import.meta.url), 'utf8');
const versionFile = readFileSync(new URL('../src/version.js', import.meta.url), 'utf8');
const serviceWorker = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const inputFile = readFileSync(new URL('../src/input.js', import.meta.url), 'utf8');
const vehicle = readFileSync(new URL('../src/vehicle.js', import.meta.url), 'utf8');

test('multiplayer core finish banner uses selected race length without an off-by-one', () => {
  assert.match(main, /const mpRaceLaps = \(\) =>/);
  assert.match(main, /idx >= mpRaceLaps\(\)/);
  assert.match(main, /maxLap: net \? mpRaceLaps\(\) : null/);
  assert.doesNotMatch(main, /MP_RACE_LAPS/);
});

test('solo race field size stays fixed when original rivals wreck', () => {
  assert.match(solo, /total: startingRivalCount \+ 1/);
  assert.match(solo, /const total = field\.total/);
  assert.doesNotMatch(solo, /const total = field\.rivals\.length \+ 1/);
});

test('all local race finishes use the shared large finish overlay', () => {
  assert.match(solo, /carracer-player-finish/);
  assert.match(multiplayer, /carracer-player-finish/);
  assert.match(celebration, /YOU CAME \$\{ordinal\(place\)\}!/);
  assert.match(celebration, /race-finish-active #derby-score/);
  assert.match(celebration, /race-finish-active #dmg-card/);
});

test('campervan rivals recolour only the original red body texture', () => {
  assert.match(camper, /function recolourCamperBodyTexture/);
  assert.match(camper, /dominance = r - Math\.max\(g, b\)/);
  assert.match(camper, /r < g \* 1\.12/);
  assert.match(camper, /m\.map = tex/);
  assert.doesNotMatch(camper, /m\.color\.set\(look\.tint\)/);
});


test('German Beema is available with its own size and handling profile', () => {
  assert.match(vehicleChoice, /id: 'bmw', name: 'German Beema', url: 'cars\/bmw-SHRINK\.glb'/);
  assert.match(vehicleChoice, /targetLength: 4\.33/);
  assert.match(vehicleProfiles, /wheelbase: 2\.57/);
  assert.match(vehicleProfiles, /body: \{ width: 1\.72, length: 4\.33/);
  assert.match(vehicleProfiles, /bmw: \{/);
  assert.match(vehicleProfiles, /mass: 1080/);
  assert.match(vehicleProfiles, /peakTorque: 201/);
});


test('random circuits scatter barrels, and no chickens', () => {
  assert.match(templates, /scatter\('barrel', 6 \+ Math\.floor\(rnd\(\) \* 7\)\)/);
  assert.doesNotMatch(templates, /scatter\('chicken'/);
});


test('German Beema keeps local paint and loads clean independently-coloured rival copies', () => {
  assert.match(vehicleChoice, /function recolourBmwPaintTexture/);
  assert.match(vehicleChoice, /const colourVariant = view\._bmwColourVariant === true/);
  assert.match(vehicleChoice, /if \(wanted\.id === 'bmw' && look\)/);
  assert.match(vehicleChoice, /this\.load\(wanted\.url, wanted\)/);
  assert.match(vehicleChoice, /this\._bmwColourVariant = true/);
  assert.match(vehicleChoice, /this\.setOwnLook\(look\)/);
  assert.match(vehicleChoice, /if \(config\.id === 'bmw'\) this\._bmwColourVariant = false/);
  assert.doesNotMatch(vehicleChoice, /applyBmwLook\(this, look, src\)/);
});






test('zero key resets the track editor 3D view', () => {
  assert.match(editorPreview, /resetView\(\) \{/);
  assert.match(editorPreview, /this\.yaw = 0;/);
  assert.match(editorPreview, /this\.pitch = 0\.5/);
  assert.match(editorPreview, /this\.zoom = 1/);
  assert.match(editorPreview, /dblclick'.*resetView/s);
  assert.match(editor, /e\.key === '0'.*resetView/);
  assert.match(indexHtml, /<b>0<\/b> resets the 3D view/);
});




test('3D reset pauses auto-rotation so the straight view is visible', () => {
  assert.match(editorPreview, /this\.yaw = 0;/);
  assert.match(editorPreview, /this\.spin = false;\s+\/\/ hold the reset view briefly/);
  assert.match(editorPreview, /e\.preventDefault\(\)/);
  assert.match(editorPreview, /e\.stopPropagation\(\)/);
});


test('gameplay camera resets with double-click or zero', () => {
  assert.match(cameraOrbit, /addEventListener\('dblclick'/);
  assert.match(cameraOrbit, /e\.key !== '0' && e\.key !== 'r'/);
  assert.match(cameraOrbit, /cam\.snap\(\)/);
  assert.match(indexHtml, /<kbd>R<\/kbd> Reset view/);
  assert.match(indexHtml, /<kbd>B<\/kbd> Back on road/);
  assert.match(indexHtml, /double-click the game view to centre the camera/);
});






test('vehicle model cache busting follows the game version', () => {
  const gameVersion = versionFile.match(/VERSION = '([^']+)'/)?.[1];
  const modelVersion = assetVersion.match(/ASSET_VERSION = '([^']+)'/)?.[1];
  assert.equal(modelVersion, gameVersion);
  assert.match(vehicleChoice, /assetUrl\(modelUrl\(url \|\| config\.url\)\)/);
  assert.match(vehicleChoice, /modelBytes\(assetUrl\(modelUrl\(selectedVehicle\(\)\.url\)\)/);
  assert.match(serviceWorker, /const MODEL = \/\\\.glb\$\/i/);
  assert.match(serviceWorker, /MODEL\.test\(url\.pathname\)/);
});




test('auto-fitted vehicles ground their visible model at suspension rest height', () => {
  assert.match(vehicleChoice, /const restHeight = restHeightForVehicle\(config\);/);
  assert.match(vehicleChoice, /model\.position\.y \+= -restHeight - box\.min\.y/);
  assert.doesNotMatch(vehicleChoice, /Number\.isFinite\(bodyBottom\) \? bodyBottom/);
});


test('grass plane stays below low road sections to avoid z-fighting', () => {
  const stage = readFileSync(new URL('../src/stage.js', import.meta.url), 'utf8');
  assert.match(stage, /this\.groundLevel = -0\.35/);
  assert.match(stage, /this\.ground\.position\.set\(camPos\.x, this\.groundLevel, camPos\.z\)/);
  assert.doesNotMatch(stage, /this\.ground\.position\.set\(camPos\.x, 0, camPos\.z\)/);
});


test('off-track player reset uses a stronger vertical hop without forced cartwheeling', () => {
  const recovery = readFileSync(new URL('../src/derbyOffTrackRecovery.js', import.meta.url), 'utf8');
  assert.match(recovery, /const PLAYER_EXPLOSION_LIFT = 4\.8/);
  assert.match(recovery, /c\.vel\.y \+= PLAYER_EXPLOSION_LIFT/);
  assert.doesNotMatch(recovery, /function addPlayerTumble/);
  assert.doesNotMatch(recovery, /PLAYER_TUMBLE_/);
});


test('mobile brake label damage chart and braking tyre sound are clearer', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  const audio = readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8');
  assert.match(indexHtml, /id="t-brake">Brake<br><small>\/ R<\/small>/);
  assert.match(css, /#dmg-card \{[^}]*width: 88px/s);
  assert.match(audio, /const brakeSkid = car\.gear > 0 && car\.onGround && car\.speed > 4/);
  assert.match(audio, /car\.brk \* clamp01/);
  assert.match(audio, /Math\.max\(Math\.min\(1, car\.skidLevel\), brakeSkid \* 0\.72\)/);
});


test('multiplayer lobby shows both Share invite and Copy link, on phones too', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(indexHtml, /id="mp-share"[^>]*>Share invite<\/button>/);
  assert.match(indexHtml, /id="mp-copy"[^>]*>Copy link<\/button>/);
  assert.doesNotMatch(css, /#mp-copy \{ display: none/);
});


test('handbrake drift assist holds a controllable slide instead of forcing a spin', () => {
  assert.match(vehicle, /_updateDriftAssist\(dt, input, handNow\)/);
  assert.match(vehicle, /this\.driftTarget = sign \* this\.driftBase/);
  assert.match(vehicle, /this\.driftBase \+ intoCorner \* 0\.14/);
  assert.match(vehicle, /this\.angVel\.addScaled\(this\._kickYaw|this\.angVel\.addScaled\(this\.ay, this\._kickYaw \* step\)/);
  assert.match(vehicle, /this\.driftBlend \*= Math\.exp\(-dt \/ 0\.55\)/);
  assert.match(vehicle, /_applyDriftYawAssist\(\)/);
  assert.match(vehicle, /const yawAccel = clamp\(-error \* 9\.5 - yawRate \* 2\.5/);
  assert.match(vehicle, /const driftRearGrip = !w\.front \? 1 - 0\.34 \* this\.driftBlend : 1/);
  assert.match(vehicle, /const lockedHB = this\.handbrake && !this\.driftActive && !this\.tight && this\.speed <= 7 && !w\.front/);
});


test('drift control labels match the new assisted drift behaviour', () => {
  assert.match(indexHtml, /id="t-hand">Drift<\/button>/);
  assert.match(indexHtml, /id="ctl-hand"><kbd class="wide">Shift<\/kbd> Drift<\/span>/);
  assert.match(indexHtml, /id="hand-flag">Drift<\/div>/);
  assert.match(indexHtml, /Shift drift/);
});


test('multiplayer join retries a temporarily unavailable mobile host', () => {
  const mpCore = readFileSync(new URL('../src/multiplayer.js', import.meta.url), 'utf8');
  assert.match(mpCore, /joinRoom\(code, name, \{ retryMs = 120000/);
  assert.match(mpCore, /e\?\.peerType !== 'peer-unavailable'/);
  assert.match(mpCore, /Room \${roomCode} is waking up/);
  assert.match(mpCore, /_joinRoomAttempt\(roomCode, connectMs\)/);
  assert.match(main, /finally \{[\s\S]*net\?\.resume\(\)/);
});


test('assisted drift keeps throttle and acceleration', () => {
  assert.match(vehicle, /if \(this\.handbrake && !this\.driftActive && !this\.tight && this\.speed <= 7\) drive = 0/);
  assert.doesNotMatch(vehicle, /if \(this\.handbrake\) drive = 0/);
});


test('Drift applies throttle on desktop mobile and gamepad', () => {
  assert.match(inputFile, /kk\('gas'\) \|\| kk\('drift'\) \|\| t\.gas \|\| t\.hand \|\| this\.pad\.hand \? 1 : 0/);
  assert.match(inputFile, /handbrake: kk\('drift'\) \|\| t\.hand \|\| this\.pad\.hand/);
});

test('Drift deliberately initiates left or right powered slides', () => {
  assert.match(vehicle, /Math\.abs\(steer\) > 0\.08\s*\? -Math\.sign\(steer\)/);
  assert.match(vehicle, /this\.driftBase = clamp\(0\.30 \+ Math\.abs\(steer\) \* 0\.16/);
  assert.match(vehicle, /this\._kickYaw = -sign \* \(0\.65 \+ Math\.abs\(steer\) \* 0\.45\)/);      // (the starting twist, given over a third of a second)
  assert.match(vehicle, /this\.angVel\.addScaled\(this\.ay, this\._kickYaw \* step\)/);
});


test('barrel blast gives the car a big push and a jolt upwards', () => {
  const propsFile = readFileSync(new URL('../src/props.js', import.meta.url), 'utf8');
  assert.match(propsFile, /carPush: 11,/);
  assert.match(propsFile, /carLift: 0\.9,/);
});


test('desktop Drift no longer brakes when Shift is pressed before steering', () => {
  assert.match(vehicle, /const atDriftSpeed = this\.onGround && this\.fwdSpeed > 5 && this\.speed > 7/);
  assert.match(vehicle, /if \(handNow && !this\.driftActive && atDriftSpeed && wantsCorner\)/);
  assert.match(vehicle, /if \(!handNow \|\| !atDriftSpeed\) \{\s*this\.driftActive = false/);
  assert.match(vehicle, /if \(this\.handbrake && !this\.driftActive && !this\.tight && this\.speed <= 7\) drive = 0/);
  assert.match(vehicle, /const lockedHB = this\.handbrake && !this\.driftActive && !this\.tight && this\.speed <= 7 && !w\.front/);
});


test('race AI stays full-size and supports a zero-rival lap-time mode', () => {
  const derbyFile = readFileSync(new URL('../src/derby.js', import.meta.url), 'utf8');
  assert.match(indexHtml, /option value="0">0 — Lap time only<\/option>/);
  assert.match(main, /derby\.enabled = !net && \(\(!testDrive && \(opts\.rivals > 0 \|\| demoDay\)\) \|\| solo\)/);
  assert.match(main, /derby\.damageEnabled = derby\.enabled;/);
  assert.match(main, /v\.root\.scale\.setScalar\(1\)/);
  assert.doesNotMatch(main, /f\.expire\) k = 1 - f\.expireT/);
  assert.match(derbyFile, /this\.enabled = false; this\.damageEnabled = true/);
  assert.match(derbyFile, /if \(!this\.damageEnabled \|\| f\.wrecked \|\| hp <= 0\) return/);
  assert.match(derbyFile, /!this\.damageEnabled && f\.flipT > 3/);
});


test('1972 VW Type 2 camper uses period-correct size and 1600 drivetrain character', () => {
  const camper = vehicleProfiles.slice(vehicleProfiles.indexOf('campervan: {'));   // the camper's profile (vehiclePhysicsProfiles.js)
  assert.match(vehicleChoice, /targetLength: 4\.50/);
  assert.match(camper, /1972 VW Type 2 1600 campervan/);
  assert.match(camper, /mass: 1280/);
  assert.match(camper, /frontWeight: 0\.44/);
  assert.match(camper, /wheelbase: 2\.40/);
  assert.match(camper, /track: 1\.41/);
  assert.match(camper, /peakTorque: 242/);      // (a stock 1600 makes 106: this camper is tuned to take about 8.7 s to 60 mph)
  assert.match(camper, /gears: \[3\.80, 2\.06, 1\.26, 0\.82\]/);
  assert.match(camper, /finalDrive: 5\.375/);
  assert.match(camper, /aero: \{ drag: 0\.80, down: 0\.08 \}/);
});


test('menu vehicle selector has a rotating 3D preview and playful blurbs', () => {
  const preview = readFileSync(new URL('../src/menuVehiclePreview.js', import.meta.url), 'utf8');
  const bootstrap = readFileSync(new URL('../src/bootstrap.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(indexHtml, /id="menu-vehicle-preview"/);
  assert.match(indexHtml, /id="menu-vehicle-canvas"/);
  assert.match(bootstrap, /import '\.\/menuVehiclePreview\.js\?v=17\.27'/);
  assert.match(preview, /Big, loud and happiest going sideways/);
  assert.match(preview, /Your Dad\\'s favourite! Light, lively and always up for a scrap/);
  assert.match(preview, /Great engineering and boringly reliable, Wunderbar!/);
  assert.match(preview, /Put the kettle on dear!.*Slow, huge and deeply annoying if you\\'re stuck behind it/);
  assert.match(preview, /Peace, love and absolutely no hurry whatsoever/);
  assert.match(preview, /yaw \+= dt \* 0\.26/);
  assert.match(preview, /pointerdown/);
  assert.match(preview, /dragging/);
  assert.match(preview, /GLTFLoader/);
  assert.match(indexHtml, /id="menu-vehicle-choice"[\s\S]*id="track-list"[\s\S]*class="options"[\s\S]*id="menu-vehicle-preview"/);
  assert.match(vehicleChoice, /const slot = document\.getElementById\('menu-vehicle-choice'\)/);
  assert.match(css, /\.menu-vehicle-preview \{/);
  assert.match(css, /#menu-vehicle-canvas \{[\s\S]*cursor: grab/);
  assert.doesNotMatch(css, /background: linear-gradient\(145deg, rgba\(27,18,51,\.38\)/);
  assert.match(css, /@media \(max-width: 980px\)/);
});


test('oval template is displayed as Deep Pan Pizza', () => {
  const templates = readFileSync(new URL('../src/templates.js', import.meta.url), 'utf8');
  assert.match(templates, /oval:\s*\{\s*name: 'Deep Pan Pizza'/);
});


test('mobile menu orders vehicle preview, then the car grid, then race options, then tracks', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(css, /#menu-vehicle-choice \{ order: 6;/);
  assert.match(css, /#menu-vehicle-preview \{\s*order: 5;/);
  assert.match(css, /#menu \.options \{ order: 7; \}/);
  assert.match(css, /#track-list \{ order: 8; \}/);
  assert.match(css, /@media \(max-width: 980px\)/);
});

test('keys: R resets the camera view, B is back on road, Backspace/Delete restart; gamepad has d-pad, reset view and connect notice', () => {
  const input = readFileSync(new URL('../src/input.js', import.meta.url), 'utf8');
  const km = readFileSync(new URL('../src/keymap.js', import.meta.url), 'utf8');       // (the keys moved to the remappable key map)
  assert.match(km, /\['reset', 'Back on the road', \['KeyB'\]\]/);
  assert.match(km, /\['restart', 'Restart race', \['Backspace', 'Delete'\]\]/);
  assert.doesNotMatch(input, /KeyR: onReset/);
  assert.match(input, /buttons\[14\]/);
  assert.match(input, /edge\('view', 11/);
  assert.match(input, /gamepadconnected/);
  assert.match(cameraOrbit, /ctl-reset-view/);
});

test('laps count on a circuit (and only there): the lap index follows race.max on circuits, and stays put in an arena', () => {
  assert.match(main, /const idx = lapped \? Math\.floor\(race\.max \/ L\) : race\.index;/);
});

test('Handling: there is one model, Arcade (the stability layer is always on); the old Standard option is gone', () => {
  assert.doesNotMatch(indexHtml, /id="opt-handling"/);
  assert.match(main, /opts\.handling = 'arcade';/);
  assert.match(main, /car\.opts\.stability = 1;/);
});

test('the bus and the motorhome start every race on the High camera', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /\['bus', 'motor-home'\]\.includes\(selectedVehicle\(\)\.id\)/);
  assert.match(src, /chase\.mode = phone \|\| big \? 1 : 0/);
});

test('a new point in the editor can be made a jump without crashing, and a crash tells you the track was kept', () => {
  const ed = readFileSync(new URL('../src/editor.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ed, /\$\('ed-lip-o'\)\.textContent = h\.gap \? `\$\{h\.lip\.toFixed/, 'the lip readout no longer assumes a lip');
  assert.match(ed, /if \(h\.gap\) \{ if \(!Number\.isFinite\(\+h\.lip\)/, 'ticking Gap gives the point a lip and kick');
  assert.match(main, /copied automatically a moment ago/, 'the crash screen says the track was kept');
});

test('Test my hardware: the cog has the button and the verdict is plain English', async () => {
  const { verdict } = await import('../src/hardwareTest.js');
  const { readFileSync } = await import('node:fs');
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /id="btn-hwtest"/);
  assert.equal(verdict(60, 55).cls, 'ok'); assert.equal(verdict(40, 20).cls, 'meh'); assert.equal(verdict(18, 10).cls, 'bad'); assert.equal(verdict(0, 0).cls, 'meh');
});

test('Test Drive from the editor has no rivals, and the replay blur is for the TV and chase cameras (not the top view)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="ed-drive"[^>]*>Test Drive</);
  assert.match(main, /derby\.enabled = !net && \(\(!testDrive/);
  assert.match(main, /pendingTest = true; startDriving\(d\)/);
  assert.match(main, /&& dofCam === 'TV';/); assert.doesNotMatch(main, /dofCam === 'Chase'/); assert.doesNotMatch(main, /Shadows turned off to keep the game smooth/);
  assert.match(main, /tierName === 'high' \|\| tierName === 'medium'\) && !device\.touch/, 'desktop only');
  assert.match(readFileSync(new URL('../src/replayMode.js', import.meta.url), 'utf8'), /R\.camMode = mode/);
});

test('Test my hardware graph: draws a series, marks its peak and dip', async () => {
  const { drawGraph } = await import('../src/hardwareTest.js');
  const calls = []; const g = new Proxy({}, { get: (_, k) => (k === 'arc' ? (...a) => calls.push(a) : () => {}), set: () => true });
  const cv = { clientWidth: 300, width: 0, height: 0, getContext: () => g };
  const r = drawGraph(cv, [60, 58, 20, 59, 61], [2], { goodHigh: true });
  assert.equal(r.min, 20); assert.equal(r.max, 61); assert.equal(calls.length, 2, 'a dot on the peak and one on the dip');
  assert.deepEqual(drawGraph(cv, [5], [], {}), { min: 0, max: 0 });
});

test('Buckle up! follows the laps the player picked (it is no longer forced to one lap)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/raceSettings.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /quickRace\)\s*return 1/);
});

test('a boost donut paints skid marks from the rear tyres', () => {
  const vehicle = readFileSync(new URL('../src/vehicle.js', import.meta.url), 'utf8');
  assert.match(vehicle, /this\.tight && !w\.front\) w\.skid = Math\.max\(w\.skid, 0\.85\)/);
});

test('cars come down faster off road humps (extra weight in the air, only on tracks with humps)', () => {
  const v = readFileSync(new URL('../src/vehicle.js', import.meta.url), 'utf8');
  assert.match(v, /export const AIR_WEIGHT = 1\.3;/);
  assert.match(v, /this\.onGround \|\| !\(track && track\.bumps\) \? 1 : AIR_WEIGHT/);
});

test('the win message waits until the car is really over the line (a shortcut cannot finish the race early)', () => {
  assert.match(solo, /tr\.progressAt\(me\.pos\.x, me\.pos\.y, me\.pos\.z\) < tr\.length \/ 2/);
  assert.match(solo, /game\.race\.index >= raceLaps\(\) && \(past \|\| finishShown\)/);
});

test('on phones the speedometer and damage chart are hidden and the Getaway satnav sits top left', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(css, /\(pointer: coarse\) \{\s*#speed-plate, #dmg-card \{ display: none !important; \}/);
  const gw = readFileSync(new URL('../src/getawayHud.js', import.meta.url), 'utf8');
  assert.match(gw, /body\.getaway #minimap\{left:8px;right:auto/);
});

test('a music notes button sits with the round buttons, and the round-arrow button restarts the race from the top right', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="mq-music"/); assert.match(html, /id="mq-restart"/); assert.match(html, /id="mq-reset"/);
  assert.match(main, /\['mq-reset', 'reset'\]/); assert.match(main, /Tap again to restart/);
  assert.match(main, /\$\('mq-music'\)\.classList\.toggle\('off', !sound\.musicOn\)/);
});

test('the winners podium is drawn 30% bigger', () => {
  const pod = readFileSync(new URL('../src/podium.js', import.meta.url), 'utf8');
  assert.match(pod, /const ZOOM = 1\.3;/);
  assert.match(pod, /cam\.position\.set\(0, 0\.7 \+ 2\.7 \/ ZOOM, 12\.5 \/ ZOOM\)/);
});

test('the replay shows a lap timer for your own car', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const rp = readFileSync(new URL('../src/replayMode.js', import.meta.url), 'utf8');
  assert.match(main, /type: 'lap', idx/); assert.match(html, /id="rp-lap"/);
  assert.match(rp, /function lapText/); assert.match(rp, /el\.lap\.textContent/);
});

test('a Race Day championship shows the podium only after the last stage, with the overall standings', () => {
  const solo = readFileSync(new URL('../src/soloRacePosition.js', import.meta.url), 'utf8');
  const story = readFileSync(new URL('../src/storyMode.js', import.meta.url), 'utf8');
  assert.match(solo, /!\(window\.__story\?\.active && !window\.__story\.single\)/);
  assert.match(story, /const finale = through && i === stages\(\)\.length - 1 && !state\.single/);
  assert.match(story, /carracer-race-podium/);
});

test('The Getaway online: roles, snapshots and the mirror game', async () => {
  const { pickRoles, snapshotGame, applySnapshot, cleanSnapshot } = await import('../src/getawayNet.js');
  const { GetawayGame, townLayout } = await import('../src/getaway.js');
  assert.deepEqual(pickRoles(['b', 'a'], () => 0), { robber: 'a', police: 'b' });
  assert.deepEqual(pickRoles(['b', 'a'], () => 0.9), { robber: 'b', police: 'a' });
  const L = townLayout(), host = new GetawayGame(L), guest = new GetawayGame(L);
  const bag = host.loose()[0];
  host.step(0.1, { x: bag.x, z: bag.z }, { x: 0, z: 0 });                   // the robber takes the bag
  const wire = JSON.parse(JSON.stringify(snapshotGame(host, 1)));
  assert.ok(cleanSnapshot(wire, host.bags.length));
  assert.equal(cleanSnapshot({ ...wire, bags: [] }, host.bags.length), null);
  applySnapshot(guest, wire);
  assert.equal(guest.robberBag.id, bag.id); assert.equal(guest.alarm, true);
  assert.equal(guest.safehouse.x, host.safehouse.x); assert.equal(guest.bags.length, host.bags.length);
  for (let i = 0; i < 3; i++) { host.ramCoolUntil = 0; host.step(0.1, { x: 0, z: 0 }, { x: 0, z: 0 }, [12]); }     // three hard rams: the robbery is stopped
  applySnapshot(guest, JSON.parse(JSON.stringify(snapshotGame(host, 2))));
  assert.equal(guest.strikes, 1); assert.equal(guest.robberBag, null); assert.equal(guest.alarm, false);
});

test('The Getaway online is wired into the multiplayer lobby and the game loop', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const on = readFileSync(new URL('../src/getawayOnline.js', import.meta.url), 'utf8');
  assert.match(main, /value="getaway">The Getaway \(exactly 2 players\)/);
  assert.match(main, /gwRobber: pickRoles\(/); assert.match(main, /getaway\.online\) gwOnlineStep\(\)/);
  assert.match(main, /if \(getaway\) gwOnlineContact\(closing\)/); assert.match(main, /onGetaway: \(fromId, m\)/);
  assert.match(on, /t: 'gw', k: 'snap'/); assert.match(on, /k: 'ram'/);
});

test('online Getaway: no laps choice, and cars keep their original paint', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /const gwLaps = \(\) =>/); assert.match(main, /\/\^The Getaway\/\.test\(o\.track\)/);
  assert.match(main, /const look = plain \? null :/); assert.match(main, /visual\.setOwnLook\(getaway \? null : RIVAL_LOOKS\[mine\.hue\]\)/);
});

test('online Getaway waits for a player whose window is in the background instead of dropping them', () => {
  const mp = readFileSync(new URL('../src/multiplayer.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(mp, /this\.staleMs \|\| STALE_PLAYER_MS/);
  assert.match(main, /net\.staleMs = trackDef && trackDef\.getaway \? 45000 : null/);
  assert.match(main, /Waiting for the other player/);
});

test('pulling away hard leaves skid marks', () => {
  const v = readFileSync(new URL('../src/vehicle.js', import.meta.url), 'utf8');
  assert.match(v, /w\.driven && this\.fwdSpeed > 0 && this\.speed < 7 && this\.thr > 0\.9 && !this\.tight/);
});

test('the version files are never empty, and the home preview fits the whole vehicle', () => {
  const v = readFileSync(new URL('../src/version.js', import.meta.url), 'utf8'), a = readFileSync(new URL('../src/assetVersion.js', import.meta.url), 'utf8');
  assert.match(v, /export const VERSION = '\d+\.\d+'/); assert.match(a, /export const ASSET_VERSION = '\d+\.\d+'/);
  const pv = readFileSync(new URL('../src/menuVehiclePreview.js', import.meta.url), 'utf8');
  assert.match(pv, /const fits = \(d\) =>/); assert.match(pv, /fitBox && Math\.abs\(camera\.aspect - fitAspect\)/);
});

test('the home page vehicle fills over half the screen width on a computer (and shrinks to fit a short window, v17.800)', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(min-width: 981px\) \{ #menu-vehicle-preview \{ width: clamp\(380px, min\(56vw, calc\(/);
});

test('multiplayer is on for touch screens, but The Getaway is not offered there, and the invite cover cannot hide a failure', async () => {
  const { readFileSync } = await import('node:fs'); const s = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!/MP_OFF\b(?<!GETAWAY_MP_OFF)/.test(s.replace(/GETAWAY_MP_OFF/g, '')) && /GETAWAY_MP_OFF \? ''/.test(s));
  assert.ok(/setTimeout\(\(\) => \{ if \(document\.documentElement\.classList\.contains\('invite-loading'\)\) drop\(\)/.test(h));
});

test('music is off until the player turns it on', async () => {
  const { readFileSync } = await import('node:fs'); const s = readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8');
  assert.ok(/this\.musicOn = localStorage\.getItem\('cr\.music'\) === '1'/.test(s));
});

test('the shadow map is rebuilt when the game comes back, so the scene cannot stay black', async () => {
  const { readFileSync } = await import('node:fs'); const s = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), g = readFileSync(new URL('../src/stage.js', import.meta.url), 'utf8');
  assert.ok(/visibilitychange', \(\) => \{ if \(!document\.hidden\) stage\.resetShadowMap\(\)/.test(s) && /webglcontextrestored/.test(s) && /resetShadowMap\(\) \{/.test(g));
});

test('The Getaway always has the 1980s look: no ?retro switch is left', () => {
  const view = readFileSync(new URL('../src/getawayView.js', import.meta.url), 'utf8'), stg = readFileSync(new URL('../src/stage.js', import.meta.url), 'utf8');
  assert.doesNotMatch(view, /\bRETRO\b/); assert.doesNotMatch(stg, /\bRETRO\b/); assert.doesNotMatch(view + stg, /noretro/);
  assert.match(view, /WALLS_RETRO\[Math\.floor\(r\(\) \* WALLS_RETRO\.length\)\]/); assert.match(stg, /this\._look\(track\)/); assert.match(stg, /retro = !!d\.getaway/);
});

test('The Getaway: the police player hears the police radio (sounds/police-radio.mp3) during a robbery, as well as the siren', () => {
  const aud = readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8');
  assert.match(aud, /fetch\('sounds\/police-radio\.mp3'\)/); assert.match(aud, /radioLoop\(on\)/);
  assert.match(aud, /s\.start\(t, Math\.random\(\) \* Math\.max\(0, b\.duration - 45\)\)/, 'a different bit of the clip each time');
  assert.doesNotMatch(aud, /load\('policeRadio'/, 'not fetched for everyone: only the police player');
  assert.match(main, /sound\.radioLoop\(G\.role === 'police' && G\.game\.alarm && !G\.game\.over && !paused && mode === 'drive'\)/);
  assert.match(main, /if \(G\.role === 'police'\) sound\.preloadRadio\(\)/);
  assert.ok((main.match(/sound\.radioLoop\(false\)/g) || []).length >= 3, 'stopped when the game ends, the menu opens or the mode changes');
  assert.ok(existsSync(new URL('../sounds/police-radio.mp3', import.meta.url)));
});
