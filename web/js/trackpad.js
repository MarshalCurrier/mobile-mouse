/**
 * trackpad.js — Touch event handling and gesture recognition for Mobile Mouse.
 *
 * Usage:
 *   const tp = new Trackpad(element, sendFn, options);
 *   tp.destroy(); // cleanup
 */

class Trackpad {
  /**
   * @param {HTMLElement} el      - The trackpad container element
   * @param {Function}    send    - send(type, data) from Connection
   * @param {object}      opts
   * @param {number}      opts.sensitivity      - Mouse move multiplier (default 1.8)
   * @param {number}      opts.scrollSensitivity - Scroll multiplier (default 1.0)
   */
  constructor(el, send, opts = {}) {
    this._el   = el;
    this._send = send;

    this._sensitivity       = opts.sensitivity       ?? 1.8;
    this._scrollSensitivity = opts.scrollSensitivity ?? 1.0;

    // Active touch tracking by identifier
    this._touches = new Map(); // id → {x, y, startX, startY, startTime}

    // Gesture state
    this._gestureState = 'idle';
    // 'idle' | 'moving' | 'scrolling' | 'pinching' | 'dragging' | 'tapping'

    // Single finger tap/double-tap/long-press tracking
    this._tapTimer     = null;
    this._doubleTapTimer = null;
    this._longPressTimer = null;
    this._lastTapTime  = 0;
    this._tapCount     = 0;

    // Drag state
    this._dragging = false;

    // Pinch baseline distance
    this._pinchBaseDist = 0;

    // Three-finger swipe tracking
    this._swipeStarted = false;
    this._swipeStartPos = null;

    // Bind handlers
    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchMove  = this._onTouchMove.bind(this);
    this._onTouchEnd   = this._onTouchEnd.bind(this);

    el.addEventListener('touchstart', this._onTouchStart, { passive: false });
    el.addEventListener('touchmove',  this._onTouchMove,  { passive: false });
    el.addEventListener('touchend',   this._onTouchEnd,   { passive: false });
    el.addEventListener('touchcancel',this._onTouchEnd,   { passive: false });
  }

  destroy() {
    this._el.removeEventListener('touchstart', this._onTouchStart);
    this._el.removeEventListener('touchmove',  this._onTouchMove);
    this._el.removeEventListener('touchend',   this._onTouchEnd);
    this._el.removeEventListener('touchcancel',this._onTouchEnd);
    this._clearTimers();
  }

  setSensitivity(val) {
    this._sensitivity = Math.max(0.1, Math.min(5, val));
  }

  // ====================================================================
  // Touch start
  // ====================================================================
  _onTouchStart(e) {
    e.preventDefault();
    this._el.classList.add('tracking');

    for (const touch of e.changedTouches) {
      this._touches.set(touch.identifier, {
        id:        touch.identifier,
        x:         touch.clientX,
        y:         touch.clientY,
        startX:    touch.clientX,
        startY:    touch.clientY,
        startTime: Date.now(),
      });
    }

    const count = this._touches.size;

    if (count === 1) {
      this._gestureState = 'tapping';
      this._startLongPressTimer();
    } else if (count === 2) {
      this._cancelLongPress();
      this._gestureState = 'idle'; // will be resolved on first move
      this._pinchBaseDist = this._getTouchDistance();
      this._swipeStarted  = false;
    } else if (count === 3) {
      this._cancelLongPress();
      this._gestureState  = 'idle';
      this._swipeStarted  = false;
      this._swipeStartPos = this._getTouchCentroid();
    } else {
      this._cancelLongPress();
      this._gestureState = 'idle';
    }
  }

  // ====================================================================
  // Touch move
  // ====================================================================
  _onTouchMove(e) {
    e.preventDefault();
    if (this._touches.size === 0) return;

    // Compute deltas for all changed touches
    const deltas = new Map();
    for (const touch of e.changedTouches) {
      const prev = this._touches.get(touch.identifier);
      if (!prev) continue;
      deltas.set(touch.identifier, {
        dx: touch.clientX - prev.x,
        dy: touch.clientY - prev.y,
      });
      // Update current position
      this._touches.set(touch.identifier, {
        ...prev,
        x: touch.clientX,
        y: touch.clientY,
      });
    }

    const count = this._touches.size;

    // --- 1 finger: move or drag ---
    if (count === 1) {
      this._cancelLongPress(); // any significant movement cancels long press setup

      const [delta] = deltas.values();
      if (!delta) return;

      if (this._dragging) {
        // In drag mode: send mouse move
        this._sendMove(delta.dx, delta.dy);
        return;
      }

      // Check if movement is beyond noise threshold
      const [t] = this._touches.values();
      const movedX = Math.abs(t.x - t.startX);
      const movedY = Math.abs(t.y - t.startY);
      if (movedX > 4 || movedY > 4) {
        this._gestureState = 'moving';
        this._sendMove(delta.dx, delta.dy);
      }
      return;
    }

    // --- 2 fingers: scroll or pinch ---
    if (count === 2) {
      const [t1, t2] = this._touches.values();
      const d1 = deltas.get(t1.id) ?? { dx: 0, dy: 0 };
      const d2 = deltas.get(t2.id) ?? { dx: 0, dy: 0 };

      // Average movement of both fingers
      const avgDx = (d1.dx + d2.dx) / 2;
      const avgDy = (d1.dy + d2.dy) / 2;

      // Current distance between fingers
      const curDist = this._getTouchDistance();

      // Determine: pinch or scroll?
      const distChange = Math.abs(curDist - this._pinchBaseDist);
      const scrollMag  = Math.sqrt(avgDx * avgDx + avgDy * avgDy);

      if (this._gestureState === 'idle') {
        // Commit to one gesture based on dominant signal
        if (distChange > 8) {
          this._gestureState = 'pinching';
        } else if (scrollMag > 3) {
          this._gestureState = 'scrolling';
        }
      }

      if (this._gestureState === 'scrolling') {
        const dx = -avgDx * this._scrollSensitivity;
        const dy = -avgDy * this._scrollSensitivity;
        this._send('mouse.scroll', { dx: Math.round(dx), dy: Math.round(dy) });
      } else if (this._gestureState === 'pinching') {
        if (this._pinchBaseDist > 0) {
          const scale  = curDist / this._pinchBaseDist;
          const center = this._getTouchCentroid();
          this._send('gesture.pinch', {
            scale:   Math.round(scale * 100) / 100,
            centerX: Math.round(center.x),
            centerY: Math.round(center.y),
          });
          this._pinchBaseDist = curDist; // incremental — send relative changes
        }
      }
      return;
    }

    // --- 3 fingers: swipe ---
    if (count === 3) {
      if (this._swipeStarted) return; // already sent
      const cur = this._getTouchCentroid();
      if (!this._swipeStartPos) { this._swipeStartPos = cur; return; }

      const dx = cur.x - this._swipeStartPos.x;
      const dy = cur.y - this._swipeStartPos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 20) {
        this._swipeStarted = true;
        const dir = Math.abs(dx) > Math.abs(dy)
          ? (dx > 0 ? 'right' : 'left')
          : (dy > 0 ? 'down'  : 'up');
        this._send('gesture.swipe', { fingers: 3, direction: dir });
      }
      return;
    }
  }

  // ====================================================================
  // Touch end / cancel
  // ====================================================================
  _onTouchEnd(e) {
    e.preventDefault();

    const endedIds = new Set();
    for (const touch of e.changedTouches) {
      endedIds.add(touch.identifier);
    }

    // Snapshot finished touches before removing
    const endedTouches = [];
    for (const id of endedIds) {
      const t = this._touches.get(id);
      if (t) endedTouches.push({ ...t, endTime: Date.now() });
    }

    // Remove ended touches
    for (const id of endedIds) {
      this._touches.delete(id);
    }

    const remaining = this._touches.size;

    // ---- Was a single-finger gesture ----
    if (remaining === 0 && endedTouches.length === 1) {
      const t         = endedTouches[0];
      const duration  = t.endTime - t.startTime;
      const movedX    = Math.abs(t.x - t.startX);
      const movedY    = Math.abs(t.y - t.startY);
      const isTap     = duration < 200 && movedX < 10 && movedY < 10;

      this._cancelLongPress();

      if (this._dragging) {
        // End drag
        this._dragging = false;
        this._send('mouse.up', { button: 'left' });
        this._gestureState = 'idle';
        this._el.classList.remove('tracking');
        return;
      }

      if (isTap) {
        this._handleTap(t);
      }

      this._gestureState = 'idle';
    }

    // ---- Two-finger gesture ended ----
    if (remaining === 0 && endedTouches.length >= 2) {
      this._gestureState = 'idle';
      this._pinchBaseDist = 0;
    }

    // ---- Three-finger gesture ended ----
    if (remaining === 0 && endedTouches.length >= 3) {
      this._swipeStarted  = false;
      this._swipeStartPos = null;
      this._gestureState  = 'idle';
    }

    if (remaining === 0) {
      this._el.classList.remove('tracking');
    }

    // If fingers drop from 2→1, reset gesture so new 1-finger gesture can start fresh
    if (remaining === 1) {
      this._gestureState = 'idle';
      const [t] = this._touches.values();
      if (t) {
        // Reset start position for clean movement delta
        this._touches.set(t.id, { ...t, startX: t.x, startY: t.y, startTime: Date.now() });
      }
    }
  }

  // ====================================================================
  // Tap handling (single / double tap)
  // ====================================================================
  _handleTap(touch) {
    const now    = Date.now();
    const isDouble = (now - this._lastTapTime) < 300;

    this._showRipple(touch.x, touch.y);

    if (isDouble) {
      clearTimeout(this._doubleTapTimer);
      this._tapCount = 0;
      this._lastTapTime = 0;
      this._send('mouse.doubleclick', { button: 'left' });
    } else {
      this._lastTapTime = now;
      this._tapCount    = 1;
      // Delay single-click to wait for possible second tap
      this._doubleTapTimer = setTimeout(() => {
        if (this._tapCount === 1) {
          this._send('mouse.click', { button: 'left' });
        }
        this._tapCount    = 0;
        this._lastTapTime = 0;
      }, 300);
    }
  }

  // ====================================================================
  // Long press (drag initiation)
  // ====================================================================
  _startLongPressTimer() {
    this._cancelLongPress();
    this._longPressTimer = setTimeout(() => {
      // Only trigger if still single finger and barely moved
      if (this._touches.size !== 1) return;
      const [t] = this._touches.values();
      const moved = Math.hypot(t.x - t.startX, t.y - t.startY);
      if (moved > 12) return;

      this._dragging     = true;
      this._gestureState = 'dragging';
      this._send('mouse.down', { button: 'left' });
    }, 500);
  }

  _cancelLongPress() {
    clearTimeout(this._longPressTimer);
    this._longPressTimer = null;
  }

  // ====================================================================
  // Mouse movement with acceleration curve
  // ====================================================================
  _sendMove(rawDx, rawDy) {
    const mag = Math.sqrt(rawDx * rawDx + rawDy * rawDy);
    if (mag < 0.5) return;

    // Acceleration: faster when moving quickly, more precise when slow
    const accel = 1 + Math.min(mag / 12, 1.5);
    const scale = this._sensitivity * accel;

    const dx = rawDx * scale;
    const dy = rawDy * scale;

    this._send('mouse.move', {
      dx: Math.round(dx * 10) / 10,
      dy: Math.round(dy * 10) / 10,
    });
  }

  // ====================================================================
  // Helpers
  // ====================================================================
  _getTouchDistance() {
    const pts = [...this._touches.values()];
    if (pts.length < 2) return 0;
    const dx = pts[0].x - pts[1].x;
    const dy = pts[0].y - pts[1].y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  _getTouchCentroid() {
    const pts = [...this._touches.values()];
    if (pts.length === 0) return { x: 0, y: 0 };
    const x = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const y = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    return { x, y };
  }

  _showRipple(x, y) {
    const rect   = this._el.getBoundingClientRect();
    const ripple = document.createElement('div');
    ripple.className = 'trackpad-ripple';
    ripple.style.left = `${x - rect.left}px`;
    ripple.style.top  = `${y - rect.top}px`;
    this._el.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  }

  _clearTimers() {
    clearTimeout(this._tapTimer);
    clearTimeout(this._doubleTapTimer);
    clearTimeout(this._longPressTimer);
  }
}

window.Trackpad = Trackpad;
