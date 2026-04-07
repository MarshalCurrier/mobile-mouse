/**
 * keyboard.js — Virtual keyboard and physical keyboard capture for Mobile Mouse.
 *
 * Usage:
 *   const kb = new Keyboard(panelEl, physicalInputEl, sendFn);
 *   kb.destroy();
 */

class Keyboard {
  /**
   * @param {HTMLElement} panelEl       - #panel-keyboard
   * @param {HTMLElement} physicalInput - #physical-input (hidden <input>)
   * @param {Function}    send          - send(type, data) from Connection
   */
  constructor(panelEl, physicalInput, send) {
    this._panel  = panelEl;
    this._input  = physicalInput;
    this._send   = send;

    // Active modifier state: set of strings from {'shift','ctrl','alt','meta'}
    this._modifiers = new Set();

    // Track last physical input value to compute delta (avoid duplicate sends)
    this._lastInputValue = '';

    this._onKeyClick    = this._onKeyClick.bind(this);
    this._onModClick    = this._onModClick.bind(this);
    this._onShortcut    = this._onShortcut.bind(this);
    this._onPhysicalInput = this._onPhysicalInput.bind(this);
    this._onPhysicalKeydown = this._onPhysicalKeydown.bind(this);

    this._attachListeners();
  }

  destroy() {
    this._panel.removeEventListener('pointerdown', this._onKeyClick);
    this._input.removeEventListener('input',   this._onPhysicalInput);
    this._input.removeEventListener('keydown', this._onPhysicalKeydown);
  }

  /** Called when the keyboard panel becomes visible — focus the hidden input. */
  activate() {
    // Briefly focus so physical keyboard can type through it.
    // We don't trigger the software keyboard since the input is off-screen.
    this._input.focus({ preventScroll: true });
    this._input.value = '';
    this._lastInputValue = '';
  }

  deactivate() {
    this._input.blur();
  }

  // ====================================================================
  // Event wiring
  // ====================================================================
  _attachListeners() {
    // Virtual keyboard: delegate via pointerdown to avoid 300ms delay issues
    this._panel.addEventListener('pointerdown', (e) => {
      const key = e.target.closest('[data-key]');
      const mod = e.target.closest('[data-modifier]');
      const sc  = e.target.closest('[data-combo]');
      if (key) { e.preventDefault(); this._onKeyClick(key); }
      else if (mod) { e.preventDefault(); this._onModClick(mod); }
      else if (sc)  { e.preventDefault(); this._onShortcut(sc); }
    });

    // Physical keyboard capture via hidden input
    this._input.addEventListener('input',   this._onPhysicalInput);
    this._input.addEventListener('keydown', this._onPhysicalKeydown);
  }

  // ====================================================================
  // Virtual key press
  // ====================================================================
  _onKeyClick(el) {
    const key = el.dataset.key;
    if (!key) return;

    el.classList.add('key-pressed');
    requestAnimationFrame(() => el.classList.remove('key-pressed'));

    this._sendKey(key);
  }

  // ====================================================================
  // Modifier toggle
  // ====================================================================
  _onModClick(el) {
    const mod = el.dataset.modifier;
    if (!mod) return;

    if (this._modifiers.has(mod)) {
      this._modifiers.delete(mod);
      el.classList.remove('mod-active');
    } else {
      this._modifiers.add(mod);
      el.classList.add('mod-active');
    }

    // Sync all buttons sharing this modifier
    this._panel.querySelectorAll(`[data-modifier="${mod}"]`).forEach(btn => {
      btn.classList.toggle('mod-active', this._modifiers.has(mod));
    });
  }

  // ====================================================================
  // Shortcut buttons (Ctrl+C, etc.)
  // ====================================================================
  _onShortcut(el) {
    const key  = el.dataset.combo;
    const mods = el.dataset.mods ? el.dataset.mods.split(',') : [];
    if (!key) return;
    this._send('key.combo', { key, modifiers: mods });
  }

  // ====================================================================
  // Key dispatch: regular keys vs special keys vs with modifiers
  // ====================================================================
  _sendKey(key) {
    const modifiers = [...this._modifiers];
    const isSpecial = this._isSpecialKey(key);

    if (modifiers.length > 0 || isSpecial) {
      // key.combo — handle shift as content modifier for type chars
      const resolvedKey = this._resolveKey(key, modifiers);
      this._send('key.combo', {
        key:       resolvedKey,
        modifiers: modifiers.filter(m => m !== 'shift'), // shift handled in key name
      });
    } else {
      // Plain character — use key.type for natural text input
      this._send('key.type', { text: key });
    }

    // Auto-clear one-shot modifiers after use
    this._clearModifiers();
  }

  /**
   * Apply shift transformation for printable characters so the server
   * receives the correct character, while special keys pass through by name.
   */
  _resolveKey(key, modifiers) {
    if (!modifiers.includes('shift') || this._isSpecialKey(key)) return key;

    const shiftMap = {
      '`':'~', '1':'!', '2':'@', '3':'#', '4':'$', '5':'%',
      '6':'^', '7':'&', '8':'*', '9':'(', '0':')', '-':'_', '=':'+',
      '[':'{', ']':'}', '\\':'|', ';':':', "'":'"', ',':'<', '.':'>', '/':'?',
    };
    return shiftMap[key] ?? key.toUpperCase();
  }

  _isSpecialKey(key) {
    const specials = new Set([
      'Backspace','Delete','Tab','Enter','Escape',
      'ArrowLeft','ArrowRight','ArrowUp','ArrowDown',
      'Home','End','PageUp','PageDown',
      'F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F12',
      ' ',  // Space can be sent as key.type but treat as special when combined
    ]);
    return specials.has(key);
  }

  _clearModifiers() {
    if (this._modifiers.size === 0) return;
    this._modifiers.clear();
    this._panel.querySelectorAll('.key-modifier').forEach(el => {
      el.classList.remove('mod-active');
    });
  }

  // ====================================================================
  // Physical keyboard: keydown for special / combo keys
  // ====================================================================
  _onPhysicalKeydown(e) {
    const special = this._isSpecialKey(e.key);
    const hasModifier = e.ctrlKey || e.altKey || e.metaKey || e.shiftKey;

    if (special || hasModifier) {
      e.preventDefault(); // prevent the input's value from being modified

      const modifiers = [];
      if (e.ctrlKey)  modifiers.push('ctrl');
      if (e.altKey)   modifiers.push('alt');
      if (e.metaKey)  modifiers.push('meta');
      if (e.shiftKey && special) modifiers.push('shift'); // shift+arrow etc.

      this._send('key.combo', { key: e.key, modifiers });

      // Keep hidden input clean so input event can detect real text changes
      this._input.value = '';
      this._lastInputValue = '';
    }
    // else: let the input event fire naturally for regular characters
  }

  // ====================================================================
  // Physical keyboard: input event for printable characters
  // ====================================================================
  _onPhysicalInput(e) {
    const cur  = this._input.value;
    const prev = this._lastInputValue;

    if (cur.length > prev.length) {
      // Characters added
      const added = cur.slice(prev.length);
      if (added) {
        this._send('key.type', { text: added });
      }
    }
    // Deletions are handled by keydown (Backspace/Delete)

    // Reset the hidden input so it doesn't accumulate a long string
    this._input.value = '';
    this._lastInputValue = '';
  }
}

window.Keyboard = Keyboard;
