const HEARTBEAT_INTERVAL_MS = 30_000;
const BACKOFF_INITIAL_MS = 1_000;
const BACKOFF_MAX_MS = 10_000;
const BACKOFF_MULTIPLIER = 2;

const STATE = {
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  RECONNECTING: 'reconnecting',
  DISCONNECTED: 'disconnected',
};

export default class Connection {
  // --- Public callbacks ---
  onOpen = null;
  onClose = null;
  onMessage = null;
  onStateChange = null;

  // --- Private fields ---
  #url;
  #host;
  #port;
  #useTLS;
  #ws = null;
  #state = STATE.DISCONNECTED;
  #destroyed = false;
  #triedFallback = false;

  #reconnectTimer = null;
  #heartbeatTimer = null;
  #reconnectDelay = BACKOFF_INITIAL_MS;
  #reconnectAttempts = 0;

  constructor(host, port, useTLS = false) {
    this.#host = host;
    this.#port = port;
    this.#useTLS = useTLS;
    this.#url = `${useTLS ? 'wss' : 'ws'}://${host}:${port}/ws`;
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  connect() {
    if (this.#destroyed) {
      console.warn('[Connection] connect() called on a destroyed instance');
      return;
    }
    if (this.#ws && this.#ws.readyState === WebSocket.CONNECTING) {
      return;
    }

    this.#setState(
      this.#reconnectAttempts === 0 ? STATE.CONNECTING : STATE.RECONNECTING
    );

    this.#clearReconnectTimer();
    this.#openSocket();
  }

  send(type, data = {}) {
    if (!this.#ws || this.#ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this.#ws.send(JSON.stringify({ type, data }));
      return true;
    } catch (err) {
      console.error('[Connection] send() failed:', err);
      return false;
    }
  }

  /**
   * Graceful close — stops reconnecting and closes the socket,
   * but the instance can be reused by calling connect() again.
   */
  close() {
    this.#destroyed = false; // allow future connect() calls
    this.#permanentClose();
  }

  /**
   * Permanent close — stops all timers and marks the instance as
   * unusable. Matches the destroy() contract.
   */
  destroy() {
    this.#destroyed = true;
    this.#permanentClose();
  }

  get state() {
    return this.#state;
  }

  get url() {
    return this.#url;
  }

  // ---------------------------------------------------------------------------
  // Private — socket lifecycle
  // ---------------------------------------------------------------------------

  #openSocket() {
    try {
      this.#ws = new WebSocket(this.#url);
    } catch (err) {
      console.error('[Connection] WebSocket constructor threw:', err);
      this.#scheduleReconnect();
      return;
    }

    this.#ws.onopen = () => this.#handleOpen();
    this.#ws.onclose = (event) => this.#handleClose(event);
    this.#ws.onerror = (event) => this.#handleError(event);
    this.#ws.onmessage = (event) => this.#handleMessage(event);
  }

  #handleOpen() {
    if (this.#destroyed) {
      this.#ws?.close();
      return;
    }

    this.#reconnectDelay = BACKOFF_INITIAL_MS;
    this.#reconnectAttempts = 0;

    this.#setState(STATE.CONNECTED);
    this.#startHeartbeat();

    if (typeof this.onOpen === 'function') {
      this.onOpen();
    }
  }

  #handleClose(event) {
    this.#stopHeartbeat();

    const wasConnected = this.#state === STATE.CONNECTED;

    if (typeof this.onClose === 'function') {
      this.onClose();
    }

    if (this.#destroyed) {
      this.#setState(STATE.DISCONNECTED);
      return;
    }

    // Only log unexpected closes; code 1000 is a normal closure.
    if (event.code !== 1000) {
      console.warn(
        `[Connection] Socket closed unexpectedly — code: ${event.code}, reason: "${event.reason}"`
      );
    }

    // If we never connected and haven't tried the other scheme, flip ws/wss
    if (!wasConnected && !this.#triedFallback) {
      this.#triedFallback = true;
      const altScheme = this.#url.startsWith('wss') ? 'ws' : 'wss';
      this.#url = `${altScheme}://${this.#host}:${this.#port}/ws`;
      console.log(`[Connection] Trying fallback: ${this.#url}`);
    }

    if (wasConnected) {
      this.#reconnectAttempts = 0;
      this.#triedFallback = false; // reset for future reconnects
    }

    this.#scheduleReconnect();
  }

  #handleError(event) {
    // React Native's WebSocket error events carry minimal info.
    console.error('[Connection] WebSocket error:', event.message ?? event);
    // onclose will fire immediately after; reconnect logic lives there.
  }

  #handleMessage(event) {
    let parsed;
    try {
      parsed = JSON.parse(event.data);
    } catch (err) {
      console.warn('[Connection] Received non-JSON message:', event.data);
      return;
    }

    const { type, data } = parsed;

    if (typeof type !== 'string') {
      console.warn('[Connection] Message missing "type" field:', parsed);
      return;
    }

    // Silently swallow pong replies from the server.
    if (type === 'pong') {
      return;
    }

    if (typeof this.onMessage === 'function') {
      this.onMessage(type, data ?? {});
    }
  }

  // ---------------------------------------------------------------------------
  // Private — reconnect with exponential backoff
  // ---------------------------------------------------------------------------

  #scheduleReconnect() {
    if (this.#destroyed) return;

    this.#reconnectAttempts += 1;
    this.#setState(STATE.RECONNECTING);

    const delay = Math.min(this.#reconnectDelay, BACKOFF_MAX_MS);
    console.log(
      `[Connection] Reconnecting in ${delay}ms (attempt ${this.#reconnectAttempts})`
    );

    this.#reconnectTimer = setTimeout(() => {
      this.#reconnectDelay = Math.min(
        this.#reconnectDelay * BACKOFF_MULTIPLIER,
        BACKOFF_MAX_MS
      );
      this.#openSocket();
    }, delay);
  }

  #clearReconnectTimer() {
    if (this.#reconnectTimer !== null) {
      clearTimeout(this.#reconnectTimer);
      this.#reconnectTimer = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Private — heartbeat
  // ---------------------------------------------------------------------------

  #startHeartbeat() {
    this.#stopHeartbeat();
    this.#heartbeatTimer = setInterval(() => {
      if (!this.send('ping', {})) {
        // Socket dropped between ticks; stop the timer — close handler
        // will handle reconnection.
        this.#stopHeartbeat();
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  #stopHeartbeat() {
    if (this.#heartbeatTimer !== null) {
      clearInterval(this.#heartbeatTimer);
      this.#heartbeatTimer = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Private — state
  // ---------------------------------------------------------------------------

  #setState(newState) {
    if (this.#state === newState) return;
    this.#state = newState;
    if (typeof this.onStateChange === 'function') {
      this.onStateChange(newState);
    }
  }

  // ---------------------------------------------------------------------------
  // Private — shared teardown
  // ---------------------------------------------------------------------------

  #permanentClose() {
    this.#clearReconnectTimer();
    this.#stopHeartbeat();

    if (this.#ws) {
      // Remove handlers so #handleClose doesn't schedule another reconnect.
      this.#ws.onopen = null;
      this.#ws.onclose = null;
      this.#ws.onerror = null;
      this.#ws.onmessage = null;

      if (
        this.#ws.readyState === WebSocket.OPEN ||
        this.#ws.readyState === WebSocket.CONNECTING
      ) {
        this.#ws.close(1000, 'closed by client');
      }

      this.#ws = null;
    }

    this.#reconnectDelay = BACKOFF_INITIAL_MS;
    this.#reconnectAttempts = 0;
    this.#setState(STATE.DISCONNECTED);
  }
}
