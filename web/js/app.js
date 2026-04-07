/**
 * app.js — Main application entry point for Mobile Mouse.
 *
 * Wires together: Connection, Trackpad, Keyboard.
 * Handles: tab switching, wake lock, status bar, toasts, server messages.
 */

(function () {
  'use strict';

  // ====================================================================
  // DOM refs
  // ====================================================================
  const statusBar    = document.getElementById('status-bar');
  const statusText   = document.getElementById('status-text');
  const statusServer = document.getElementById('status-server');
  const toast        = document.getElementById('toast');
  const trackpadEl   = document.getElementById('trackpad');
  const kbPanel      = document.getElementById('panel-keyboard');
  const physInput    = document.getElementById('physical-input');

  // ====================================================================
  // State
  // ====================================================================
  let displayInfo  = null;
  let wakeLock     = null;
  let activeTab    = 'trackpad';
  let toastTimer   = null;

  // ====================================================================
  // Connection
  // ====================================================================
  const conn = new Connection();

  conn.onOpen = () => {
    setStatus('connected', 'Connected');
  };

  conn.onClose = () => {
    const delay = conn._retryDelay ?? 1000;
    const secs  = Math.round(delay / 1000);
    setStatus('reconnecting', `Reconnecting in ${secs}s…`);
    statusServer.textContent = '';
  };

  conn.onMessage = (type, data) => {
    switch (type) {
      case 'connection.established':
        handleConnectionEstablished(data);
        break;
      case 'display.info':
        handleDisplayInfo(data);
        break;
      case 'clipboard.data':
        handleClipboardData(data);
        break;
      case 'error':
        showToast(`Server: ${data.message ?? 'Unknown error'}`);
        break;
      default:
        // Ignore unknown / ping-response messages
        break;
    }
  };

  // ====================================================================
  // Server message handlers
  // ====================================================================
  function handleConnectionEstablished(data) {
    const name    = data.serverName ?? 'Desktop';
    const version = data.version    ?? '';
    statusServer.textContent = version ? `${name}  v${version}` : name;
    setStatus('connected', 'Connected');
  }

  function handleDisplayInfo(data) {
    displayInfo = data;
    console.info('[App] Display info:', data);
  }

  function handleClipboardData(data) {
    const text = data.text ?? '';
    if (!text) return;

    // Try to copy to phone clipboard
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        showToast('Clipboard copied to phone');
      }).catch(() => {
        showToast(`Clipboard: ${truncate(text, 40)}`);
      });
    } else {
      showToast(`Clipboard: ${truncate(text, 40)}`);
    }
  }

  // ====================================================================
  // Status bar
  // ====================================================================
  function setStatus(state, text) {
    statusBar.className = `status-bar status-${state}`;
    statusText.textContent = text;
  }

  // ====================================================================
  // Toast notification
  // ====================================================================
  function showToast(msg, durationMs = 2800) {
    clearTimeout(toastTimer);
    toast.textContent = msg;
    toast.classList.add('toast-visible');
    toastTimer = setTimeout(() => {
      toast.classList.remove('toast-visible');
    }, durationMs);
  }

  // ====================================================================
  // Tab / panel switching
  // ====================================================================
  const tabs   = document.querySelectorAll('.tab-btn');
  const panels = {
    trackpad: document.getElementById('panel-trackpad'),
    keyboard: document.getElementById('panel-keyboard'),
    media:    document.getElementById('panel-media'),
  };

  function switchTab(name) {
    if (name === activeTab) return;

    // Deactivate previous
    if (activeTab === 'keyboard') {
      keyboard.deactivate();
    }

    // Update buttons
    tabs.forEach(btn => {
      const isActive = btn.dataset.tab === name;
      btn.classList.toggle('tab-active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    // Update panels
    Object.entries(panels).forEach(([key, el]) => {
      const isActive = key === name;
      el.classList.toggle('panel-active', isActive);
      el.setAttribute('aria-hidden', String(!isActive));
    });

    activeTab = name;

    if (name === 'keyboard') {
      keyboard.activate();
    }
  }

  tabs.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ====================================================================
  // Click bar buttons
  // ====================================================================
  function setupClickBar() {
    const buttons = [
      { id: 'btn-left',   button: 'left'   },
      { id: 'btn-middle', button: 'middle' },
      { id: 'btn-right',  button: 'right'  },
    ];

    buttons.forEach(({ id, button }) => {
      const el = document.getElementById(id);
      if (!el) return;

      // Pointerdown/up for held right-click feel; click for left/middle
      el.addEventListener('pointerdown', () => {
        el.classList.add('btn-pressed');
        if (button === 'right') {
          conn.send('mouse.down', { button });
        }
      });
      el.addEventListener('pointerup', () => {
        el.classList.remove('btn-pressed');
        if (button === 'right') {
          conn.send('mouse.up',   { button });
          conn.send('mouse.click', { button });
        } else {
          conn.send('mouse.click', { button });
        }
      });
      el.addEventListener('pointercancel', () => {
        el.classList.remove('btn-pressed');
        if (button === 'right') conn.send('mouse.up', { button });
      });
      el.addEventListener('contextmenu', e => e.preventDefault());
    });
  }

  // ====================================================================
  // Media control buttons
  // ====================================================================
  function setupMediaControls() {
    document.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        conn.send('media.control', { action });
      });
    });
  }

  // ====================================================================
  // Wake Lock API
  // ====================================================================
  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => {
        // Re-acquire after tab becomes visible again
        wakeLock = null;
      });
      console.info('[App] Wake lock acquired');
    } catch (err) {
      console.warn('[App] Wake lock failed:', err);
    }
  }

  // Re-acquire wake lock when page becomes visible (e.g. after phone sleep)
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && !wakeLock) {
      await requestWakeLock();
    }
  });

  // ====================================================================
  // Prevent browser native gestures from interfering
  // ====================================================================
  function preventNativeGestures() {
    // Disable pull-to-refresh and overscroll on the whole document
    document.body.addEventListener('touchmove', (e) => {
      e.preventDefault();
    }, { passive: false });

    // Block the browser back-swipe on the trackpad
    document.addEventListener('contextmenu', e => e.preventDefault());
  }

  // ====================================================================
  // Instantiate modules
  // ====================================================================
  const trackpad = new Trackpad(
    trackpadEl,
    (type, data) => conn.send(type, data),
    { sensitivity: 1.8, scrollSensitivity: 1.0 },
  );

  const keyboard = new Keyboard(
    kbPanel,
    physInput,
    (type, data) => conn.send(type, data),
  );

  // ====================================================================
  // Init
  // ====================================================================
  function init() {
    setStatus('disconnected', 'Connecting…');
    preventNativeGestures();
    setupClickBar();
    setupMediaControls();
    conn.connect();
    requestWakeLock();
  }

  init();

  // ====================================================================
  // Utilities
  // ====================================================================
  function truncate(str, maxLen) {
    return str.length > maxLen ? str.slice(0, maxLen) + '…' : str;
  }

  // Expose for debugging in browser console
  window._mm = { conn, trackpad, keyboard, displayInfo: () => displayInfo };

}());
