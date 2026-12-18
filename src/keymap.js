// Keyboard controls the player can change (Options > Keyboard controls). No DOM here, so it can be tested.
// Each action has a list of key codes (KeyboardEvent.code). Setting a key replaces that action's keys with the one pressed.
export const KEY_ACTIONS = [
  ['gas', 'Gas', ['KeyW', 'ArrowUp']], ['brake', 'Brake / reverse', ['KeyS', 'ArrowDown']],
  ['left', 'Steer left', ['KeyA', 'ArrowLeft']], ['right', 'Steer right', ['KeyD', 'ArrowRight']],
  ['boost', 'Boost', ['Space']], ['drift', 'Drift', ['ShiftLeft', 'ShiftRight']], ['horn', 'Horn', ['KeyH']],
  ['reset', 'Back on the road', ['KeyB']], ['restart', 'Restart race', ['Backspace', 'Delete']], ['camera', 'Camera', ['KeyC']],
  ['mirror', 'Rear-view mirror', ['KeyV']], ['pause', 'Pause', ['KeyP']], ['boom', 'Blow up your car', ['KeyX']],
  ['rocket', 'Fire a rocket', ['KeyL']], ['replay', 'Replay', ['KeyT']],
];
/** Keys that always keep their job (menu, debug, editor, music, camera reset), so they cannot be given to an action. */
export const RESERVED_KEYS = ['Escape', 'F3', 'KeyE', 'KeyM', 'KeyR', 'Digit0', 'Numpad0', 'Tab', 'Enter'];
const KEY = 'cr.keymap';

export function keyLabel(code) {
  const named = { Space: 'Space', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt', Backspace: 'Backspace', Delete: 'Delete', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\' };
  if (named[code]) return named[code];
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
}

export class KeyMap {
  constructor(storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
    this.storage = storage; this.own = {};
    try { const o = JSON.parse(storage?.getItem(KEY) || '{}'); for (const [id] of KEY_ACTIONS) if (Array.isArray(o[id])) this.own[id] = o[id].filter((c) => typeof c === 'string').slice(0, 4); } catch { this.own = {}; }
  }
  defaults(id) { return KEY_ACTIONS.find((a) => a[0] === id)?.[2] || []; }
  codes(id) { return this.own[id] || this.defaults(id); }
  /** Which action a key does (or null). */
  actionOf(code) { for (const [id] of KEY_ACTIONS) if (this.codes(id).includes(code)) return id; return null; }
  isCustom(id) { return !!this.own[id]; }
  /** Give `code` to `id`. A key another action was using goes to that action's loss; if that leaves it with no key it takes over what `id` had (a swap). Returns { ok, swapped, reason }. */
  set(id, code) {
    if (!KEY_ACTIONS.some((a) => a[0] === id)) return { ok: false, reason: 'unknown' };
    if (RESERVED_KEYS.includes(code)) return { ok: false, reason: 'reserved' };
    const old = this.codes(id).slice(); let swapped = null;
    for (const [other] of KEY_ACTIONS) {
      if (other === id) continue;
      const cs = this.codes(other);
      if (!cs.includes(code)) continue;
      const rest = cs.filter((c) => c !== code);
      this.own[other] = rest.length ? rest : old.filter((c) => c !== code);
      if (!rest.length) swapped = other;
    }
    this.own[id] = [code]; this._save();
    return { ok: true, swapped };
  }
  reset(id) { if (id) delete this.own[id]; else this.own = {}; this._save(); }
  _save() { try { this.storage?.setItem(KEY, JSON.stringify(this.own)); } catch { /* private mode */ } }
}
