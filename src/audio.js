// WebAudio: engine (pitch follows RPM), tyre squeal, impacts, scrape and music.
import { getCustomMusic } from './customMusic.js';
// Uses the sound files in /sounds; falls back to a synthesised engine if they are missing.
// Every tune is brought to the same loudness (measured, EBU R128: lounge -18.3, fairground -16.1, rock -19.3, lift -17.6 LUFS; relative to the quietest), and the music as a whole sits a little under the sound effects.
export const MUSIC_BASE = 0.17;
export const TRACK_GAIN = { lounge: 0.89, fairground: 0.63, rock: 1, editing: 0.83, custom: 1 };
export const musicGain = (name) => MUSIC_BASE * (TRACK_GAIN[name] ?? 1);
export const TRACKS = ['lounge', 'fairground', 'rock', 'editing', 'custom'];       // built-ins plus one user-supplied track kept in IndexedDB
const RIVAL_VOICES = 3, RIVAL_RANGE = 45;                                             // (how many other cars are heard at once, and how near they must be, in metres)
export class Sound {
  constructor() {
    this.ctx = null; this.ready = false;
    this.sfxOn = localStorage.getItem('cr.sfx') !== '0';
    this.musicOn = localStorage.getItem('cr.music') === '1';                        // (off unless the player has turned it on)
    this.sfxVol = +(localStorage.getItem('cr.sfxvol') ?? 0.8);                      // (effects at 80% unless the player changes it)
    this.musicVol = +(localStorage.getItem('cr.musicvol') ?? 0.5);                  // (in-game music at 50% unless the player changes it; the menu has its own volume)
    this.track = TRACKS.includes(localStorage.getItem('cr.musictrack')) ? localStorage.getItem('cr.musictrack') : 'lounge';
    this.buf = {};
    this.engineChar = { pitch: 1, gain: 1 };                                          // this car's voice (see ENGINE_CHAR)
    this.engineId = null;
    this.engineKind = 'petrol';                                                       // 'electric' = the milk float's whine (set by setEngineKind before a drive)
  }

  async init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 64; this.analyser.smoothingTimeConstant = 0.7; this.master.connect(this.analyser);   // (feeds the little equaliser)
    this.tapNode = null;
    this.sfx = c.createGain(); this.sfx.gain.value = this.sfxOn ? this.sfxVol : 0; this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = this.musicOn ? musicGain(this.track) * this.musicVol : 0; this.music.connect(this.master);
    // (a url can be a list: the first one this browser can decode wins - older Safari cannot play Ogg, so the engine loop also comes as an MP3)
    const load = async (name, url) => { for (const u of [].concat(url)) { try { const r = await fetch(u); this.buf[name] = await c.decodeAudioData(await r.arrayBuffer()); return; } catch { /* try the next, or go without */ } } };
    await Promise.all([
      load('engine', ['sounds/engine-loop-loud.ogg', 'sounds/engine-loop-loud.mp3']), load('electric', ['sounds/electric-loop.ogg', 'sounds/electric-loop.mp3']), load('milkBottles', 'sounds/milk-bottles.mp3'), load('missileBoom', 'sounds/missile-boom.mp3'), load('screech', 'sounds/tyre-screech.mp3'),
      load('crash', 'sounds/crash.mp3'), load('shunt', 'sounds/shunt.mp3'), load('scrape', 'sounds/scrape.mp3'),
      load('explosion', 'sounds/explosion.mp3'), load('busBell', 'sounds/bus-bell.mp3'), load('policeSiren', 'sounds/police-siren.mp3'), load('barrel', 'sounds/barrel.mp3'),
      load('engineStart', 'sounds/engine-start.mp3'),
      load('crusher', 'sounds/crusher.mp3'), load('flame', 'sounds/flame.mp3'), load('hammer', 'sounds/hammer.mp3'), load('fireworks', 'sounds/fireworks.mp3'), load('boulder', 'sounds/boulder.mp3'),      // (Apple Crumple's hazards and the finish; the game just goes without if a file is missing)
    ]);
    await this._loadMusicBuffer(this.track);
    await this._loadOwn();                                                              // (the selected car's own engine recording, if it has one)
    this.engine = this._engineLoop();
    this.screech = this._loop('screech', this.sfx, 0);
    this.scrape = this._loop('scrape', this.sfx, 0);
    if (!this.engine) this._synth();
    this._boostRush();
    if (this.buf.music) this.musicLoop = this._loop('music', this.music, 1, false);
    this.ready = true;
  }

  /** The engine loop for the current kind: The Gold Top (milk float) hums and whines like an electric motor instead of growling. Falls back to the petrol loop if its file is missing. */
  _engineLoop() {
    const own = ENGINE_LOOPS[this.engineId];
    if (own && this.buf.engineOwn && this.buf.engineOwn.id === this.engineId) {       // this car's own recording
      this.buf.ownLoop = this.buf.engineOwn.buffer;
      const e = this._loop('ownLoop', this.sfx, 0); if (e) e.own = own; return e;
    }
    const e = this.engineKind === 'electric' && this.buf.electric ? this._loop('electric', this.sfx, 0) : this._loop('engine', this.sfx, 0);
    if (e && this.engineKind === 'electric' && this.buf.electric) e.electric = true;
    return e;
  }
  /** Fetch the selected car's own engine recording, if it has one (it plays on the next _engineLoop). Resolves true when it is ready. */
  async _loadOwn() {
    const id = this.engineId, own = ENGINE_LOOPS[id];
    if (!own || !this.ctx) return false;
    if (this.buf.engineOwn && this.buf.engineOwn.id === id) return true;
    for (const u of own.url) { try { const r = await fetch(u); const buffer = await this.ctx.decodeAudioData(await r.arrayBuffer()); this.buf.engineOwn = { id, buffer }; return true; } catch { /* try the next, or go without */ } }
    return false;
  }
  /** Call with the player's vehicle id before a drive; the loop is swapped at once if the sound system is already running. */
  setEngineKind(vehicleId) {
    this.engineChar = ENGINE_CHAR[vehicleId] || { pitch: 1, gain: 1 };
    const kind = vehicleId === 'milk-float' ? 'electric' : 'petrol';
    if (kind === this.engineKind && vehicleId === this.engineId) return;
    this.engineKind = kind; this.engineId = vehicleId;
    if (!this.ready || !this.ctx) return;                                    // (before init has finished: init picks the loop itself)
    const swap = () => {
      if (vehicleId !== this.engineId) return;
      const old = this.engine;
      if (old && !old.synth) { try { old.src.stop(); } catch { /* already stopped */ } try { old.gain.disconnect(); } catch { /* ignore */ } }
      this.engine = this._engineLoop();
      if (!this.engine) this._synth();
    };
    if (ENGINE_LOOPS[vehicleId] && !(this.buf.engineOwn && this.buf.engineOwn.id === vehicleId)) this._loadOwn().then(swap); else swap();
  }

  /** The music file for the chosen track (the loading screen plays it before the sound system exists). */
  async trackUrl() {
    if (this.track !== 'custom') return `sounds/${this.track}-music.mp3`;
    try {
      const item = await getCustomMusic();
      if (!item?.blob) return null;
      if (this._customObjectUrl) URL.revokeObjectURL(this._customObjectUrl);
      this._customObjectUrl = URL.createObjectURL(item.blob);
      return this._customObjectUrl;
    } catch { return null; }
  }

  async _loadMusicBuffer(name) {
    try {
      let data;
      if (name === 'custom') {
        const item = await getCustomMusic();
        if (!item?.blob) return false;
        data = await item.blob.arrayBuffer();
      } else {
        const r = await fetch(`sounds/${name}-music.mp3`);
        data = await r.arrayBuffer();
      }
      this.buf.music = await this.ctx.decodeAudioData(data);
      return true;
    } catch { return false; }
  }
  /** Pick the music: it is remembered, and swapped in at once if the game's sound is already running. */
  async setTrack(name) {
    if (!TRACKS.includes(name) || name === this.track) return;
    this.track = name;
    try { localStorage.setItem('cr.musictrack', name); } catch { /* storage unavailable */ }
    if (!this.ctx || !this.ready || this._film) return;                   // (a film in the making has its own soundtrack; the choice is picked up when it ends)
    if (!this._film && this.music) this.music.gain.value = this.musicOn ? musicGain(name) * this.musicVol : 0;
    await this._swapMusic(name);
  }
  /** Decode a music file and loop it in place of the current one. */
  async _swapMusic(name) {
    this._want = name;
    try {
      let data;
      if (name === 'custom') {
        const item = await getCustomMusic();
        if (!item?.blob) return;
        data = await item.blob.arrayBuffer();
      } else {
        const r = await fetch(`sounds/${name}-music.mp3`);
        data = await r.arrayBuffer();
      }
      const buf = await this.ctx.decodeAudioData(data);
      if (this._want !== name) return;                                    // (changed again while it loaded)
      try { this.musicLoop && this.musicLoop.src.stop(); } catch { /* already stopped */ }
      this.buf.music = buf; this.musicLoop = this._loop('music', this.music, 1, false);
    } catch { /* keep the old music */ }
  }
  /** The soundtrack of a film being made: a track name or 'off'; null puts the game's own music back. */
  async filmTrack(choice, fx = true) {
    if (!this.ctx || !this.ready) return;
    if (choice === 'custom') choice = 'off';                    // user-uploaded audio is for gameplay only, never movie export
    if (choice === null) {
      if (!this._film) return;
      this._film = null; this.music.gain.value = this.musicOn ? musicGain(this.track) * this.musicVol : 0; this.sfx.gain.value = this.sfxOn ? this.sfxVol : 0;
      if (this._want !== this.track) await this._swapMusic(this.track);
      return;
    }
    this._film = choice; this.sfx.gain.value = fx ? 0.5 : 0;      // (effects can be left out of the film; in a film they are at 50%)
    if (choice === 'off') { this.music.gain.value = 0; return; }
    this.music.gain.value = musicGain(choice) * 0.8;                       // (a film's soundtrack is at 80%, whatever the in-game music slider says)
    await this._swapMusic(choice);                                        // (from the top, so the tune starts with the film)
  }

  /** Speakers on or off (a video being made is recorded silently from the mix, so the player does not have to listen to it). */
  speakers(on) { try { if (!this.master || !this.ctx) return; if (on && !this._spk) { this.master.connect(this.ctx.destination); this._spk = true; } else if (!on && this._spk !== false) { this.master.disconnect(this.ctx.destination); this._spk = false; } } catch { /* already in that state */ } }
  /** A second output of the mix as a MediaStream, for recording a video with sound (made on first use). */
  tap() {
    if (!this.ctx || !this.ctx.createMediaStreamDestination) return null;
    if (!this.tapNode) { this.tapNode = this.ctx.createMediaStreamDestination(); this.master.connect(this.tapNode); }
    return this.tapNode.stream;
  }
  /** Loads the sound recorder (an AudioWorklet, which runs on the audio thread, so a busy page cannot make it miss or chop any sound). Safe to call twice. */
  prepareCapture() {
    const c = this.ctx;
    if (!c || !c.audioWorklet || typeof AudioWorkletNode === 'undefined') return Promise.resolve(false);
    if (!this._capReady) {
      const code = 'class Cap extends AudioWorkletProcessor{constructor(){super();this.l=new Float32Array(2048);this.r=new Float32Array(2048);this.n=0;this.on=true;this.port.onmessage=()=>{this.on=false;};}'
        + 'process(i){const a=i[0];if(a&&a[0]){const L=a[0],R=a[1]||a[0];this.l.set(L,this.n);this.r.set(R,this.n);this.n+=L.length;if(this.n>=2048){const l=this.l.slice(),r=this.r.slice();this.port.postMessage({l,r},[l.buffer,r.buffer]);this.n=0;}}return this.on;}}'
        + "registerProcessor('bs-cap',Cap);";
      const url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      this._capReady = c.audioWorklet.addModule(url).then(() => true).catch(() => false).finally(() => URL.revokeObjectURL(url));
    }
    return this._capReady;
  }
  /** Hands the mixed sound out as raw samples (left, right) for the video encoder; returns a function that stops it. */
  capture(cb) {
    if (!this.ctx) return null;
    const c = this.ctx, mute = c.createGain(); mute.gain.value = 0;
    if (this._capReady && c.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
      try {
        const node = new AudioWorkletNode(c, 'bs-cap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
        node.port.onmessage = (e) => { if (e.data && e.data.l) cb(e.data.l, e.data.r); };
        this.master.connect(node); node.connect(mute); mute.connect(c.destination);
        return () => {                                       // (sound already on its way still arrives for a moment after this, so nothing at the very end is lost)
          try { this.master.disconnect(node); node.port.postMessage(0); } catch { /* gone */ }
          setTimeout(() => { try { node.port.onmessage = null; node.disconnect(); mute.disconnect(); } catch { /* gone */ } }, 1500);
        };
      } catch { /* fall back to the older recorder below */ }
    }
    if (!c.createScriptProcessor) return null;
    const sp = c.createScriptProcessor(4096, 2, 2);
    sp.onaudioprocess = (e) => cb(e.inputBuffer.getChannelData(0).slice(), e.inputBuffer.getChannelData(Math.min(1, e.inputBuffer.numberOfChannels - 1)).slice());
    this.master.connect(sp); sp.connect(mute); mute.connect(c.destination);
    return () => { try { this.master.disconnect(sp); } catch { /* gone */ } sp.onaudioprocess = null; sp.disconnect(); mute.disconnect(); };
  }
  _loop(name, dest, gain, pitched = true) {
    const b = this.buf[name]; if (!b) return null;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true;
    const g = this.ctx.createGain(); g.gain.value = gain;
    s.connect(g).connect(dest); s.start();
    return { src: s, gain: g, pitched };
  }

  _synth() {
    const c = this.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 700; g.gain.value = 0;
    o1.connect(lp); o2.connect(lp); lp.connect(g).connect(this.sfx); o1.start(); o2.start();
    this.engine = { synth: [o1, o2, lp], gain: g };
  }

  /** Filtered noise loop for the boost; silent until the car boosts. */
  _boostRush() {
    const c = this.ctx, len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = last; }
    const src = c.createBufferSource(); src.buffer = b; src.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.8;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(bp).connect(g).connect(this.sfx); src.start();
    this.rush = { gain: g, filter: bp };
  }

  setEnabled(kind, on) {
    localStorage.setItem(kind === 'music' ? 'cr.music' : 'cr.sfx', on ? '1' : '0');
    if (kind === 'music') { this.musicOn = on; if (this.music && !this._film) this.music.gain.value = on ? musicGain(this.track) * this.musicVol : 0; }
    else { this.sfxOn = on; if (this.sfx && !this._film) this.sfx.gain.value = on ? this.sfxVol : 0; }
  }

  /** Volume 0..1 for in-game music or effects (the cog menu sliders). */
  setVolume(kind, v) {
    v = Math.max(0, Math.min(1, +v || 0));
    try { localStorage.setItem(kind === 'music' ? 'cr.musicvol' : 'cr.sfxvol', String(v)); } catch { /* storage unavailable */ }
    if (kind === 'music') { this.musicVol = v; if (this.music && !this._film) this.music.gain.value = this.musicOn ? musicGain(this.track) * v : 0; }
    else { this.sfxVol = v; if (this.sfx && !this._film) this.sfx.gain.value = this.sfxOn ? v : 0; }
  }

  /** `level` (0..1) and `pitch` (1 = normal) let a replay hear a car from the camera: quieter far off, and shifted as it passes. */
  /** Other cars' engines as they come near: the nearest few (RIVAL_VOICES) each get a quiet copy of the engine loop, louder the closer they are, pitched by their own revs,
   *  with a little pass-by drop in pitch as one goes away. `cars` = [{key, id, x, z, rpm}]; (lx, lz) = where you are; `on` = 0 mutes them (paused, over). */
  rivalEngines(cars, lx, lz, on = 1, dt = 0.016) {
    if (!this.ready || !this.ctx || !this.buf.engine) return;
    const t = this.ctx.currentTime, V = this._rv || (this._rv = []);
    const near = [];
    for (const c of cars) { const d = Math.hypot(c.x - lx, c.z - lz); if (d < RIVAL_RANGE) near.push({ c, d }); }
    near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, RIVAL_VOICES);
    const used = new Set();
    for (const n of near) {                                                             // keep a car on the voice it already has, else give it a free one
      let v = V.find((q) => q.key === n.c.key);
      if (!v) { v = V.find((q) => q.key === null) || (V.length < RIVAL_VOICES ? (V.push({ e: this._loop('engine', this.sfx, 0), key: null, d: n.d }), V[V.length - 1]) : null); if (!v || !v.e) continue; v.key = n.c.key; v.d = n.d; }
      used.add(v);
      const ch = ENGINE_CHAR[n.c.id] || { pitch: 1, gain: 1 };
      const close = Math.max(0, 1 - n.d / RIVAL_RANGE), rpm = Math.max(900, n.c.rpm || 900);
      const closing = dt > 0 ? (n.d - v.d) / dt : 0; v.d = n.d;                           // + = moving away
      const dopp = 1 - Math.max(-1, Math.min(1, closing / 60)) * 0.12;                   // (exaggerated a little, so a pass-by is heard)
      v.e.src.playbackRate.setTargetAtTime((0.45 + (rpm / 7000) * 1.55) * (ch.pitch || 1) * dopp, t, 0.06);
      v.e.gain.gain.setTargetAtTime(on * 0.42 * close * close * (0.35 + 0.65 * Math.min(1, rpm / 6000)) * (ch.gain || 1), t, 0.08);
    }
    for (const v of V) if (!used.has(v)) { v.key = null; v.e?.gain.gain.setTargetAtTime(0, t, 0.08); }
  }

  update(car, throttle, active, level = 1, pitch = 1) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, on = active ? level : 0;
    const rpm = car.rpm, e = this.engine;
    pitch *= e && e.own ? 1 : this.engineChar.pitch;
    if (e) {
      // louder with the revs and the throttle, and now also with road speed: flat out at 30 m/s (about 67 mph) it is clearly louder than pottering along; coasting stays quieter
      const spd = Math.min(1, Math.max(0, car.speed || 0) / 30);
      const gain = Math.min(1, on * (0.18 + 0.5 * Math.max(throttle, 0.15) * (rpm / 7000) + 0.24 * spd * (0.4 + 0.6 * Math.min(1, Math.max(throttle, 0.15)))) * (e.own ? e.own.gain : this.engineChar.gain));
      if (e.synth) {
        const f = (28 + rpm / 60 * 2.1) * pitch;
        e.synth[0].frequency.setTargetAtTime(f, t, 0.03); e.synth[1].frequency.setTargetAtTime(f * 0.5, t, 0.03);
        e.synth[2].frequency.setTargetAtTime((400 + rpm * 0.35) * pitch, t, 0.05); e.gain.gain.setTargetAtTime(gain * 0.25, t, 0.05);
      } else {
        if (e.electric) {
          // a motor's whine rises with road speed (the float has one fixed gear, so rpm follows speed): a low hum when stopped, a high whine flat out
          const w = Math.min(1, rpm / 6900);
          e.src.playbackRate.setTargetAtTime((0.5 + 0.85 * w) * pitch, t, 0.06);
          e.gain.gain.setTargetAtTime(on * (0.14 + 0.5 * (0.35 + 0.65 * Math.max(throttle, 0.1)) * (0.25 + 0.75 * w)), t, 0.06);
        } else if (e.own) {
          // this car's own recording: slow at idle, faster as the revs climb (idle and top are set per car)
          const w = Math.min(1, Math.max(0, (rpm - 900) / 6000));
          e.src.playbackRate.setTargetAtTime((e.own.idle + (e.own.top - e.own.idle) * w) * pitch, t, 0.04);
          e.gain.gain.setTargetAtTime(gain, t, 0.05);
        } else {
          e.src.playbackRate.setTargetAtTime((0.45 + (rpm / 7000) * 1.55) * pitch, t, 0.04);
          e.gain.gain.setTargetAtTime(gain, t, 0.05);
        }
      }
    }
    if (this.screech) {
      // Hard braking should make the tyres talk even before the physics reports a full slide.
      // This uses the same smoothed brake input for keyboard, touch and gamepad, across every car.
      const brakeSkid = car.gear > 0 && car.onGround && car.speed > 4
        ? car.brk * clamp01((car.speed - 4) / 12)
        : 0;
      const tyreNoise = Math.max(Math.min(1, car.skidLevel), brakeSkid * 0.72);
      this.screech.gain.gain.setTargetAtTime(on * tyreNoise * 1.0, t, 0.05);
    }
    if (this.rush) {
      const b = on && car.boosting ? 1 : 0;
      this.rush.gain.gain.setTargetAtTime(b * 0.5, t, b ? 0.04 : 0.15);
      this.rush.filter.frequency.setTargetAtTime(500 + car.speed * 18, t, 0.1);
    }
    if (this.scrape) this.scrape.gain.gain.setTargetAtTime(on * (car.scraping ? 0.6 : 0), t, 0.04);
  }

  hit(speed, kind = 'wall', dist = 0) {
    if (!this.ready || !this.sfxOn) return;
    const near = clamp01(1 - dist / 90); if (near < 0.03) return;       // a crash across the track is quieter
    if (speed > 2.5 && kind !== 'ground') this.bottles(Math.min(1, 0.4 + speed / 14), dist);      // the milk float's crates rattle on top of a crash into a car or a wall (not for landings or scrapes along the ground)
    const b = this.buf[speed > 9 ? 'crash' : 'shunt'] || this.buf.crash; if (!b) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; s.playbackRate.value = 0.9 + Math.random() * 0.2; g.gain.value = Math.min(1, 0.45 + speed / 18) * (kind === 'ground' ? 0.7 : 1) * near;
    s.connect(g).connect(this.sfx); s.start();
  }

  /** One-shot sample. `dist` (m) fades it with distance; `cut` trims a long tail. */
  /** Starter motor + engine catching, played when the player restarts a stalled engine. */
  engineStart() { this._shot('engineStart', 1, 1, 0); }

  /** The milk float's bottles clinking in their crates, laid over a hit (only when the car being heard is The Gold Top). `gap` = the least time between two rattles. */
  bottles(gain = 1, dist = 0, gap = 0.3) {
    if (this.engineKind !== 'electric' || !this.ready || !this.ctx || !this.buf.milkBottles) return;
    const now = this.ctx.currentTime;
    if (this._bottleT !== undefined && now - this._bottleT < gap) return;
    this._bottleT = now;
    this._shot('milkBottles', gain, 0.94 + Math.random() * 0.12, dist);
  }

  _shot(name, gain, rate, dist = 0, cut = 0) {
    if (!this.ready || !this.sfxOn) return;
    const b = this.buf[name]; if (!b) return;
    const g = gain * (TRIM[name] ?? 1) * clamp01(1 - dist / 90); if (g < 0.02) return;      // (TRIM evens out the loudness of the different files)
    const s = this.ctx.createBufferSource(), gn = this.ctx.createGain(), t = this.ctx.currentTime;
    s.buffer = b; s.playbackRate.value = rate; gn.gain.setValueAtTime(g, t);
    if (cut) gn.gain.setTargetAtTime(0, t + cut, cut * 0.35);
    s.connect(gn).connect(this.sfx); s.start(t); if (cut) s.stop(t + cut * 2.5);
  }
  /** A named sound effect from the loaded files (Apple Crumple's hammer / crusher / flame / fireworks), `dist` metres away. */
  cue(name, gain = 1, dist = 0) { this._shot(name, gain, 1, dist); }
  /** A barrel going off. */
  /** The rocket going off (launch and boom in one recording). */
  rocket(dist = 0) { this._shot('missileBoom', 1, 1, dist); }
  explode(dist = 0) { this._shot('explosion', 1, 0.92 + Math.random() * 0.16, dist); }
  /** A drum being knocked about: a clang whose loudness follows how hard it was hit. */
  clang(speed, dist = 0) { this._shot('barrel', Math.min(1, 0.55 + speed / 12), 0.85 + Math.random() * 0.4, dist, 0.6); }
  /** A car horn: two close notes (a major third) in a buzzy, squashed tone. `pitch` makes each car's horn a little different. */
  _hornVoice(gain, pitch) {
    const c = this.ctx, t = c.currentTime, g = c.createGain(), lp = c.createBiquadFilter(), oscs = [];
    lp.type = 'lowpass'; lp.frequency.value = 1700; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.02);
    for (const [f, type] of [[392 * pitch, 'sawtooth'], [494 * pitch, 'square']]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(lp); o.start(t); oscs.push(o);
    }
    lp.connect(g).connect(this.sfx);
    let done = false;
    return { stop: (after = 0) => { if (done && after === 0) return; try { const n = c.currentTime + after; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, 0.025); for (const o of oscs) o.stop(n + 0.2); done = true; } catch { /* already stopped */ } } };
  }
  /** Hold-to-honk for the player: starts a voice and returns it; call .stop() on the voice when the key comes up. */
  hornStart(vehicleId) {
    if (!this.ready || !this.sfxOn || this.hornOn === false) return null;
    if (vehicleId === 'bus' && this.buf.busBell) { this._shot('busBell', 0.9, 1, 0); return { stop() {} }; }      // the Rootmaster rings its bell instead of honking (once per press)
    if (vehicleId === 'police' && this.buf.policeSiren) return this._siren();      // Hills Street Blue wails its siren for as long as H is held
    const v = this._hornVoice(0.18, 1); v.stop(1.6); return v;
  }
  /** The police car's siren: the clip loops while the key is down (and stops by itself after a few seconds, like a horn). */
  _siren() {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), g = c.createGain();
    s.buffer = this.buf.policeSiren; s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6, t + 0.05);
    s.connect(g).connect(this.sfx); s.start(t);
    let done = false;
    const stop = () => { if (done) return; done = true; const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, 0.06); s.stop(n + 0.4); };
    setTimeout(stop, 6000);
    return { stop };
  }
  /** The police siren in The Getaway, wailing for as long as it is kept going: louder the nearer the police car is (`dist` metres); `null` stops it. */
  sirenLoop(dist) {
    if (dist == null || !this.ready || !this.sfxOn || !this.buf.policeSiren) {
      if (this._sirenV) { const v = this._sirenV; this._sirenV = null; const n = this.ctx.currentTime; v.g.gain.cancelScheduledValues(n); v.g.gain.setTargetAtTime(0, n, 0.08); try { v.s.stop(n + 0.5); } catch { /* already stopped */ } }
      return;
    }
    if (!this._sirenV) {
      const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
      s.buffer = this.buf.policeSiren; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.sfx); s.start();
      this._sirenV = { s, g };
    }
    const near = clamp01(1 - dist / 190), want = 0.05 + 0.95 * near * near;          // always faintly audible across town, roaring when it is right behind you
    this._sirenV.g.gain.setTargetAtTime(want, this.ctx.currentTime, 0.12);
    this._sirenV.s.playbackRate.setTargetAtTime(1 + 0.08 * near, this.ctx.currentTime, 0.2);
  }
  /** Fetch the police radio chatter (a long clip: it is only wanted by someone playing the police in The Getaway, so it is not part of the normal sound load). */
  async preloadRadio() {
    if (this.buf.policeRadio || this._radioLoading || !this.ready) return;
    this._radioLoading = true;
    try { const r = await fetch('sounds/police-radio.mp3'); this.buf.policeRadio = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* no radio then */ }
    this._radioLoading = false;
  }
  /** The police radio in The Getaway, heard by the police player for as long as a robbery goes on: it starts part way into the clip (a different bit each time), once per robbery, and `false` stops it. */
  radioLoop(on) {
    if (!on || !this.ready || !this.sfxOn) {
      if (!on) this._radioUsed = false;
      if (this._radioV) { const v = this._radioV; this._radioV = null; const n = this.ctx.currentTime; v.g.gain.cancelScheduledValues(n); v.g.gain.setTargetAtTime(0, n, 0.15); try { v.s.stop(n + 0.8); } catch { /* already stopped */ } }
      return;
    }
    if (this._radioV || this._radioUsed) return;
    if (!this.buf.policeRadio) { this.preloadRadio(); return; }
    const c = this.ctx, b = this.buf.policeRadio, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime;
    s.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.7, t + 0.4); s.connect(g).connect(this.sfx);
    s.start(t, Math.random() * Math.max(0, b.duration - 45));
    const v = this._radioV = { s, g }; this._radioUsed = true;
    s.onended = () => { if (this._radioV === v) this._radioV = null; };
  }
  /** A rival's short honk (two toots), quieter with distance. */
  honk(dist = 0, pitch = 1, vehicleId = null) {
    if (!this.ready || !this.sfxOn || this.hornOn === false) return;
    if (vehicleId === 'bus' && this.buf.busBell) { this._shot('busBell', 0.9, 1, dist); return; }                         // (the replay: the Rootmaster's bell...
    if (vehicleId === 'police' && this.buf.policeSiren) { this._shot('policeSiren', 0.6, 1, dist, 1.2); return; }          // ...and the police siren, one wail for the press)
    const gain = 0.22 * clamp01(1 - dist / 70); if (gain < 0.03) return;
    const a = this._hornVoice(gain, pitch); a.stop(0.16);
    setTimeout(() => { if (this.ctx) { const b = this._hornVoice(gain, pitch); b.stop(0.2); } }, 230);
  }
  /** A short pure beep (the start lights): `freq` Hz for `dur` seconds. */
  beep(freq = 440, dur = 0.18, gain = 0.2) {
    if (!this.ready || !this.sfxOn || !this.ctx) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.setTargetAtTime(0, t + dur * 0.6, dur * 0.2);
    o.connect(g).connect(this.sfx); o.start(t); o.stop(t + dur + 0.1);
  }
  /** A friendly two-note chime: someone has joined the multiplayer room. */
  join() {
    this.beep(660, 0.16, 0.2);
    setTimeout(() => this.beep(880, 0.26, 0.2), 140);
  }
}

/** Per-sample volume trim, measured from the files so that they sit together (flame and engine start were far louder than a crash; the barrel clang far quieter). */
/**
 * Each car's engine voice. There is only one engine recording, so a car gets its own character by playing it higher or lower (`pitch`: small
 * buzzy engines high, big V8s and diesels low) and a little quieter or louder (`gain`). Cars not listed sound like the plain recording.
 */
export const ENGINE_CHAR = {
  escort: { pitch: 1.0, gain: 1.0 }, bmw: { pitch: 0.96, gain: 1.0 }, mini: { pitch: 1.18, gain: 0.95 }, 'french-cheese': { pitch: 1.15, gain: 0.9 },
  panda: { pitch: 1.15, gain: 0.9 }, 'mobility-car': { pitch: 1.22, gain: 0.85 }, volvo: { pitch: 0.9, gain: 1.0 }, saab: { pitch: 1.02, gain: 1.0 },
  'v8-pilot': { pitch: 0.72, gain: 1.1 }, campervan: { pitch: 0.88, gain: 1.0 }, bus: { pitch: 0.62, gain: 1.15 }, 'big-apple': { pitch: 0.82, gain: 1.05 },
  car: { pitch: 0.7, gain: 1.15 }, police: { pitch: 0.9, gain: 1.05 }, 'morris-traveller': { pitch: 1.08, gain: 0.9 }, 'milk-float': { pitch: 1.0, gain: 1.0 },
  'mini-cooper': { pitch: 1.2, gain: 0.95 }, 'austin-a40': { pitch: 1.08, gain: 0.92 }, 'hillman-imp': { pitch: 1.2, gain: 0.92 }, 'jaguar-mk2': { pitch: 0.85, gain: 1.05 },
  'ford-anglia': { pitch: 1.08, gain: 0.95 }, 'lotus-cortina': { pitch: 1.05, gain: 1.05 }, 'motor-home': { pitch: 0.7, gain: 1.05 },
};

/**
 * Cars with a real engine recording of their own (a seamless loop in sounds/). `idle` and `top` are the playback speeds at idle revs and at full revs:
 * the loop is played faster as the revs climb. `gain` is its loudness. Cars not listed use the shared recording with their ENGINE_CHAR voice.
 */
export const ENGINE_LOOPS = {
  car: { url: ['sounds/engine-dodge.ogg', 'sounds/engine-dodge.mp3'], idle: 0.9, top: 2.6, gain: 1.0 },       // Mr Muscle (the Dodge V8)
  bus: { url: ['sounds/engine-bus.ogg', 'sounds/engine-bus.mp3'], idle: 0.55, top: 1.7, gain: 1.0 },          // the Rootmaster diesel
};

const TRIM = { milkBottles: 0.8, flame: 0.45, engineStart: 0.5, fireworks: 0.7, boulder: 0.8, barrel: 1.5 };

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
