/**
 * connection.js — WebSocket management for Mobile Mouse.
 *
 * Usage:
 *   const conn = new Connection();
 *   conn.onOpen    = () => {};
 *   conn.onClose   = () => {};
 *   conn.onMessage = (type, data) => {};
 *   conn.connect();
 *   conn.send('mouse.move', { dx: 5, dy: -3 });
 */

class Connection {
  constructor() {
    this._ws            = null;
    this._state         = 'disconnected'; // 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
    this._retryDelay    = 1000;
    this._retryTimer    = null;
    this._heartbeatTimer = null;
    this._destroyed     = false;

    // Callbacks — assign before calling connect()
    this.onOpen    = null;
    this.onClose   = null;
    this.onMessage = null;
  }

  get state() {
    return this._state;
  }

  /** Build the WebSocket URL from the current page location. */
  _buildUrl() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}/ws`;
  }

  connect() {
    if (this._destroyed) return;
    if (this._ws && (this._ws.readyState === WebSocket.CONNECTING ||
                     this._ws.readyState === WebSocket.OPEN)) return;

    this._setState('connecting');
    const url = this._buildUrl();

    try {
      this._ws = new WebSocket(url);
    } catch (err) {
      console.error('[Connection] WebSocket constructor error:', err);
      this._scheduleReconnect();
      return;
    }

    this._ws.onopen = () => {
      if (this._destroyed) { this._ws.close(); return; }
      this._retryDelay = 1000;   // reset backoff on successful connect
      this._setState('connected');
      this._startHeartbeat();
      if (this.onOpen) this.onOpen();
    };

    this._ws.onclose = (evt) => {
      this._stopHeartbeat();
      if (this._destroyed) return;
      console.info(`[Connection] WebSocket closed (code=${evt.code})`);
      this._setState('reconnecting');
      if (this.onClose) this.onClose();
      this._scheduleReconnect();
    };

    this._ws.onerror = (err) => {
      // onerror is always followed by onclose; log only.
      console.warn('[Connection] WebSocket error', err);
    };

    this._ws.onmessage = (evt) => {
      if (!this.onMessage) return;
      try {
        const msg = JSON.parse(evt.data);
        this.onMessage(msg.type, msg.data ?? {});
      } catch (e) {
        console.warn('[Connection] Failed to parse message:', evt.data);
      }
    };
  }

  /**
   * Send a typed message to the server.
   * @param {string} type  — e.g. 'mouse.move'
   * @param {object} data  — payload object
   */
  send(type, data = {}) {
    if (!this._ws || this._ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this._ws.send(JSON.stringify({ type, data }));
      return true;
    } catch (err) {
      console.error('[Connection] send error:', err);
      return false;
    }
  }

  /** Permanently close and stop reconnecting. */
  destroy() {
    this._destroyed = true;
    this._stopHeartbeat();
    clearTimeout(this._retryTimer);
    if (this._ws) {
      this._ws.onclose = null;
      this._ws.close();
      this._ws = null;
    }
    this._setState('disconnected');
  }

  // ---- private ----

  _setState(state) {
    this._state = state;
  }

  _scheduleReconnect() {
    if (this._destroyed) return;
    clearTimeout(this._retryTimer);
    const delay = this._retryDelay;
    console.info(`[Connection] Reconnecting in ${delay}ms…`);
    this._retryTimer = setTimeout(() => {
      if (!this._destroyed) this.connect();
    }, delay);
    // Exponential backoff: 1s → 2s → 4s → 8s → cap at 10s
    this._retryDelay = Math.min(this._retryDelay * 2, 10_000);
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this._heartbeatTimer = setInterval(() => {
      if (this._ws && this._ws.readyState === WebSocket.OPEN) {
        // Send a no-op ping that the server can ignore.
        // Using clipboard.get as a lightweight round-trip probe.
        this._ws.send(JSON.stringify({ type: 'ping', data: {} }));
      }
    }, 30_000);
  }

  _stopHeartbeat() {
    clearInterval(this._heartbeatTimer);
    this._heartbeatTimer = null;
  }
}

// Export as a global so app.js can instantiate it without a bundler.
window.Connection = Connection;
