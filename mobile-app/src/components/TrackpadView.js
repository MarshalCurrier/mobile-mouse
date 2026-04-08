import React, { useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import colors from '../theme/colors';

// ─── constants ───────────────────────────────────────────────────────────────

const SENSITIVITY        = 1.8;
const TAP_MAX_MS         = 200;
const TAP_MAX_MOVE_PX    = 10;
const DOUBLE_TAP_WAIT_MS = 300;
const LONG_PRESS_MS      = 500;
const LONG_PRESS_MAX_PX  = 12;
const COMMIT_THRESHOLD   = 2;   // px to commit from idle → moving
const MIN_MOVE           = 0.5; // px deadzone per event (matches web)
const SWIPE_MIN_PX       = 20;

// ─── helpers ─────────────────────────────────────────────────────────────────

function touchDist(t1, t2) {
  const dx = t1.x - t2.x;
  const dy = t1.y - t2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function applyAccel(dx, dy) {
  const speed  = Math.sqrt(dx * dx + dy * dy);
  const accel  = 1 + Math.min(speed / 12, 1.5);
  const factor = SENSITIVITY * accel;
  return { dx: dx * factor, dy: dy * factor };
}

function swipeDirection(cx, cy) {
  return Math.abs(cx) >= Math.abs(cy)
    ? (cx > 0 ? 'right' : 'left')
    : (cy > 0  ? 'down'  : 'up');
}

// Build a plain object keyed by touch id from a touches array.
// react-native-gesture-handler Manual gesture provides touch objects with
// .id, .x, .y (view-relative), .absoluteX, .absoluteY.
function indexTouches(touchesArray) {
  const map = {};
  for (let i = 0; i < touchesArray.length; i++) {
    map[touchesArray[i].id] = touchesArray[i];
  }
  return map;
}

// ─── component ───────────────────────────────────────────────────────────────

export default function TrackpadView({ send }) {

  // ── all mutable gesture state lives in refs — no setState during gestures ──

  // active touches keyed by touch id: { id, x, y }
  const touches       = useRef({});
  // gesture state machine
  // idle | moving | scrolling | pinching | dragging | swiping
  const gestureState  = useRef('idle');

  // single-finger bookkeeping
  const tapTimer      = useRef(null);
  const lpTimer       = useRef(null);
  const tapCount      = useRef(0);
  const touchStart    = useRef({ x: 0, y: 0, t: 0 });
  const totalMove     = useRef(0);

  // two-finger bookkeeping
  const prevPinchDist = useRef(null);
  const prevScrollMid = useRef(null);

  // three-finger bookkeeping
  const swipeFired    = useRef(false);
  const threeStart    = useRef({ x: 0, y: 0 });

  // hint opacity — only animated on first touch / last lift, never during moves
  const hintOpacity   = useRef(new Animated.Value(1)).current;

  // ── timer helpers ──────────────────────────────────────────────────────────
  const clearLpTimer  = useCallback(() => {
    if (lpTimer.current)  { clearTimeout(lpTimer.current);  lpTimer.current  = null; }
  }, []);

  const clearTapTimer = useCallback(() => {
    if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; }
  }, []);

  useEffect(() => {
    return () => {
      clearLpTimer();
      clearTapTimer();
    };
  }, [clearLpTimer, clearTapTimer]);

  // ── hint fade ──────────────────────────────────────────────────────────────
  const fadeHint = useCallback((toValue) => {
    Animated.timing(hintOpacity, {
      toValue,
      duration:          250,
      useNativeDriver:   true,
    }).start();
  }, [hintOpacity]);

  // ── centroid of the current active touch map ───────────────────────────────
  function centroidOf(map) {
    const list = Object.values(map);
    const sum  = list.reduce((acc, t) => ({ x: acc.x + t.x, y: acc.y + t.y }), { x: 0, y: 0 });
    return { x: sum.x / list.length, y: sum.y / list.length };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Single Manual gesture — handles ALL finger counts natively.
  //
  // Gesture.Manual() gives us onTouchesDown / onTouchesMove / onTouchesUp
  // callbacks that are processed on the native thread (no JS-bridge round-trip
  // per touch event). We call stateManager.activate() on first touch to move
  // the recognizer to ACTIVE state so subsequent events fire.
  //
  // event.allTouches contains ALL currently active touches each time any
  // finger moves, so we always have the full picture.
  // ─────────────────────────────────────────────────────────────────────────
  const manualGesture = useRef(
    Gesture.Manual()
      // ── touches down ────────────────────────────────────────────────────
      .onTouchesDown((event, stateManager) => {
        // Must activate so Move/Up fire
        stateManager.activate();

        const all = event.allTouches;

        // Merge new touches into our map — preserve previous positions so
        // the first move delta is calculated correctly.
        for (let i = 0; i < all.length; i++) {
          const t = all[i];
          if (!touches.current[t.id]) {
            touches.current[t.id] = { id: t.id, x: t.x, y: t.y };
          }
        }

        const count = Object.keys(touches.current).length;

        if (count === 1) {
          // Fade the hint away on first contact
          fadeHint(0);

          const t               = all[0];
          touchStart.current    = { x: t.x, y: t.y, t: Date.now() };
          totalMove.current     = 0;
          gestureState.current  = 'idle';

          clearLpTimer();
          lpTimer.current = setTimeout(() => {
            if (totalMove.current < LONG_PRESS_MAX_PX && gestureState.current === 'idle') {
              gestureState.current = 'dragging';
              send('mouse.down', { button: 'left' });
            }
          }, LONG_PRESS_MS);

        } else if (count === 2) {
          clearLpTimer();
          clearTapTimer();
          tapCount.current = 0;

          const list            = Object.values(touches.current);
          prevPinchDist.current = touchDist(list[0], list[1]);
          prevScrollMid.current = centroidOf(touches.current);
          gestureState.current  = 'idle';

        } else if (count >= 3) {
          clearLpTimer();
          clearTapTimer();
          tapCount.current      = 0;

          const c               = centroidOf(touches.current);
          threeStart.current    = { x: c.x, y: c.y };
          swipeFired.current    = false;
          gestureState.current  = 'idle';
        }
      })

      // ── touches move ────────────────────────────────────────────────────
      .onTouchesMove((event) => {
        const all   = event.allTouches;
        const count = all.length;

        // ── single finger ────────────────────────────────────────────────
        if (count === 1) {
          const t    = all[0];
          const prev = touches.current[t.id];
          if (!prev) {
            touches.current[t.id] = { id: t.id, x: t.x, y: t.y };
            return;
          }

          const rawDx = t.x - prev.x;
          const rawDy = t.y - prev.y;
          const step  = Math.sqrt(rawDx * rawDx + rawDy * rawDy);

          totalMove.current += step;
          touches.current[t.id] = { id: t.id, x: t.x, y: t.y };

          if (gestureState.current === 'dragging') {
            if (step < MIN_MOVE) return;
            const { dx, dy } = applyAccel(rawDx, rawDy);
            send('mouse.move', { dx, dy });
            return;
          }

          if (totalMove.current >= COMMIT_THRESHOLD) {
            clearLpTimer();
            if (gestureState.current === 'idle') {
              gestureState.current = 'moving';
            }
          }

          if (gestureState.current === 'moving') {
            if (step < MIN_MOVE) return;
            const { dx, dy } = applyAccel(rawDx, rawDy);
            send('mouse.move', { dx, dy });
          }

        // ── two fingers ──────────────────────────────────────────────────
        } else if (count === 2) {
          // Update positions for both touches
          const snapshots = {};
          for (let i = 0; i < all.length; i++) {
            const t        = all[i];
            snapshots[t.id] = touches.current[t.id] || { id: t.id, x: t.x, y: t.y };
            touches.current[t.id] = { id: t.id, x: t.x, y: t.y };
          }

          const list    = Object.values(touches.current).slice(0, 2);
          if (list.length < 2) return;

          const newDist = touchDist(list[0], list[1]);
          const newMid  = centroidOf(touches.current);

          if (prevPinchDist.current === null || prevScrollMid.current === null) {
            prevPinchDist.current = newDist;
            prevScrollMid.current = newMid;
            return;
          }

          const distDelta = newDist - prevPinchDist.current;
          const scrollDx  = newMid.x - prevScrollMid.current.x;
          const scrollDy  = newMid.y - prevScrollMid.current.y;
          const midMove   = Math.sqrt(scrollDx * scrollDx + scrollDy * scrollDy);

          // Commit gesture type if still undecided
          if (gestureState.current === 'idle') {
            if (Math.abs(distDelta) > 2) {
              gestureState.current = 'pinching';
            } else if (midMove > NOISE_THRESHOLD_PX) {
              gestureState.current = 'scrolling';
            }
          }

          if (gestureState.current === 'scrolling') {
            if (midMove < NOISE_THRESHOLD_PX) {
              prevScrollMid.current = newMid;
              return;
            }
            // Invert for natural scrolling
            send('mouse.scroll', { dx: -scrollDx, dy: -scrollDy });
          } else if (gestureState.current === 'pinching') {
            const scale = newDist / prevPinchDist.current;
            send('gesture.pinch', {
              scale,
              centerX: newMid.x,
              centerY: newMid.y,
            });
          }

          prevPinchDist.current = newDist;
          prevScrollMid.current = newMid;

        // ── three fingers ────────────────────────────────────────────────
        } else if (count >= 3) {
          // Update positions
          for (let i = 0; i < all.length; i++) {
            const t = all[i];
            touches.current[t.id] = { id: t.id, x: t.x, y: t.y };
          }

          if (swipeFired.current) return;

          const c         = centroidOf(touches.current);
          const cx        = c.x - threeStart.current.x;
          const cy        = c.y - threeStart.current.y;
          const magnitude = Math.sqrt(cx * cx + cy * cy);

          if (magnitude >= SWIPE_MIN_PX) {
            swipeFired.current   = true;
            gestureState.current = 'swiping';
            send('gesture.swipe', {
              fingers:   3,
              direction: swipeDirection(cx, cy),
            });
          }
        }
      })

      // ── touches up / cancelled ───────────────────────────────────────────
      .onTouchesUp((event, stateManager) => {
        const changedIds = event.changedTouches.map(t => t.id);
        changedIds.forEach(id => {
          delete touches.current[id];
        });

        const remaining = Object.keys(touches.current).length;

        if (remaining === 0) {
          // All fingers lifted — fade hint back in
          fadeHint(1);

          const wasGesture = gestureState.current;
          const elapsed    = Date.now() - touchStart.current.t;

          // ── dragging released ──
          if (wasGesture === 'dragging') {
            send('mouse.up', { button: 'left' });
            gestureState.current = 'idle';
            clearLpTimer();
            stateManager.end();
            return;
          }

          // ── cursor moving released ──
          if (wasGesture === 'moving') {
            gestureState.current = 'idle';
            clearLpTimer();
            stateManager.end();
            return;
          }

          // ── scroll / pinch / swipe released ──
          if (
            wasGesture === 'scrolling' ||
            wasGesture === 'pinching'  ||
            wasGesture === 'swiping'
          ) {
            prevPinchDist.current = null;
            prevScrollMid.current = null;
            gestureState.current  = 'idle';
            clearLpTimer();
            stateManager.end();
            return;
          }

          // ── potential tap (gesture still idle — finger barely moved) ──
          if (wasGesture === 'idle' && elapsed < TAP_MAX_MS && totalMove.current < TAP_MAX_MOVE_PX) {
            clearLpTimer();
            tapCount.current += 1;

            if (tapCount.current === 1) {
              // Wait briefly to see if a second tap arrives
              tapTimer.current = setTimeout(() => {
                tapCount.current = 0;
                send('mouse.click', { button: 'left' });
              }, DOUBLE_TAP_WAIT_MS);
            } else if (tapCount.current >= 2) {
              clearTapTimer();
              tapCount.current = 0;
              send('mouse.doubleclick', { button: 'left' });
            }
          } else {
            clearLpTimer();
            gestureState.current = 'idle';
          }

          prevPinchDist.current = null;
          prevScrollMid.current = null;
          stateManager.end();

        } else {
          // At least one finger still down — reset two/three-finger state so
          // the next stable touch configuration can reinitialize cleanly.
          prevPinchDist.current = null;
          prevScrollMid.current = null;
        }
      })
  ).current;

  // ─────────────────────────────────────────────────────────────────────────
  // button bar handlers
  // ─────────────────────────────────────────────────────────────────────────
  const handleLeftPress   = useCallback(() => send('mouse.click',  { button: 'left'   }), [send]);
  const handleMiddlePress = useCallback(() => send('mouse.click',  { button: 'middle' }), [send]);
  const handleRightIn     = useCallback(() => send('mouse.down',   { button: 'right'  }), [send]);
  const handleRightOut    = useCallback(() => {
    send('mouse.up',    { button: 'right' });
    send('mouse.click', { button: 'right' });
  }, [send]);

  // ─────────────────────────────────────────────────────────────────────────
  // scroll strip state
  // ─────────────────────────────────────────────────────────────────────────
  const scrollLastY = useRef(null);

  const scrollGesture = useRef(
    Gesture.Manual()
      .onTouchesDown((event, stateManager) => {
        stateManager.activate();
        const t = event.allTouches[0];
        if (t) scrollLastY.current = t.y;
      })
      .onTouchesMove((event) => {
        const t = event.allTouches[0];
        if (!t || scrollLastY.current === null) return;
        const dy = t.y - scrollLastY.current;
        scrollLastY.current = t.y;
        if (Math.abs(dy) > 0.5) {
          send('mouse.scroll', { dx: 0, dy: Math.round(-dy * 0.8) });
        }
      })
      .onTouchesUp((event, stateManager) => {
        scrollLastY.current = null;
        if (event.allTouches.length === 0) stateManager.end();
      })
  ).current;

  // ─────────────────────────────────────────────────────────────────────────
  // render
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <View style={styles.wrapper}>
      <View style={styles.trackpadRow}>
        {/* trackpad surface */}
        <GestureDetector gesture={manualGesture}>
          <View style={styles.surface}>
            <Animated.Text style={[styles.hint, { opacity: hintOpacity }]}>
              Drag to move · Tap to click
            </Animated.Text>
          </View>
        </GestureDetector>

        {/* scroll strip */}
        <GestureDetector gesture={scrollGesture}>
          <View style={styles.scrollStrip}>
            <Text style={styles.scrollArrow}>{'▲'}</Text>
            <View style={styles.scrollTrack}>
              <View style={styles.scrollThumb} />
            </View>
            <Text style={styles.scrollArrow}>{'▼'}</Text>
          </View>
        </GestureDetector>
      </View>

      {/* button bar */}
      <View style={styles.buttonBar}>
        <TouchableOpacity
          style={[styles.button, styles.buttonLeft]}
          onPress={handleLeftPress}
          activeOpacity={0.7}
        >
          <Text style={styles.buttonLabel}>Left</Text>
        </TouchableOpacity>

        <View style={styles.buttonDivider} />

        <TouchableOpacity
          style={[styles.button, styles.buttonMid]}
          onPress={handleMiddlePress}
          activeOpacity={0.7}
        >
          <Text style={styles.buttonLabel}>Mid</Text>
        </TouchableOpacity>

        <View style={styles.buttonDivider} />

        <TouchableOpacity
          style={[styles.button, styles.buttonRight]}
          onPressIn={handleRightIn}
          onPressOut={handleRightOut}
          activeOpacity={0.7}
        >
          <Text style={styles.buttonLabel}>Right</Text>
        </TouchableOpacity>
      </View>

      {/* media controls */}
      <View style={styles.mediaBar}>
        <TouchableOpacity
          style={styles.mediaButton}
          onPress={() => send('media.control', { action: 'vol_down' })}
          activeOpacity={0.7}
        >
          <Text style={styles.mediaButtonText}>{'🔉'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.mediaButton}
          onPress={() => send('media.control', { action: 'play_pause' })}
          activeOpacity={0.7}
        >
          <Text style={styles.mediaButtonText}>{'⏯'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.mediaButton}
          onPress={() => send('media.control', { action: 'vol_up' })}
          activeOpacity={0.7}
        >
          <Text style={styles.mediaButtonText}>{'🔊'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  wrapper: {
    flex:          1,
    flexDirection: 'column',
  },

  trackpadRow: {
    flex:          1,
    flexDirection: 'row',
    margin:        12,
    marginBottom:  6,
  },

  // trackpad
  surface: {
    flex:            1,
    backgroundColor: colors.bgSurface,
    borderWidth:     1,
    borderColor:     colors.border,
    borderRadius:    12,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    justifyContent:  'center',
    alignItems:      'center',
    overflow:        'hidden',
  },

  // scroll strip
  scrollStrip: {
    width:           56,
    backgroundColor: colors.bgElevated,
    borderWidth:     1,
    borderLeftWidth: 0,
    borderColor:     colors.border,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    alignItems:      'center',
    justifyContent:  'space-between',
    paddingVertical: 12,
  },
  scrollArrow: {
    color:    colors.textMuted,
    fontSize: 14,
  },
  scrollTrack: {
    flex:            1,
    width:           4,
    backgroundColor: colors.border,
    borderRadius:    2,
    marginVertical:  8,
    alignItems:      'center',
    justifyContent:  'center',
  },
  scrollThumb: {
    width:           4,
    height:          40,
    backgroundColor: colors.textMuted,
    borderRadius:    2,
  },
  hint: {
    color:             colors.textMuted,
    fontSize:          13,
    letterSpacing:     0.2,
    textAlign:         'center',
    paddingHorizontal: 24,
    pointerEvents:     'none',
  },

  // button bar
  buttonBar: {
    flexDirection:    'row',
    height:           52,
    marginHorizontal: 12,
    marginBottom:     12,
    marginTop:        6,
    borderWidth:      1,
    borderColor:      colors.border,
    borderRadius:     10,
    overflow:         'hidden',
    backgroundColor:  colors.bgSurface,
  },
  button: {
    flex:           1,
    justifyContent: 'center',
    alignItems:     'center',
  },
  buttonLeft: {},
  buttonMid: {
    borderLeftWidth:  1,
    borderRightWidth: 1,
    borderColor:      colors.border,
  },
  buttonRight: {},
  buttonDivider: {
    width:           1,
    backgroundColor: colors.border,
  },
  buttonLabel: {
    color:         colors.textSecondary,
    fontSize:      14,
    fontWeight:    '500',
    letterSpacing: 0.3,
  },

  // media controls
  mediaBar: {
    flexDirection:    'row',
    height:           36,
    marginHorizontal: 12,
    marginBottom:     12,
    gap:              8,
  },
  mediaButton: {
    flex:            1,
    justifyContent:  'center',
    alignItems:      'center',
    backgroundColor: colors.bgSurface,
    borderWidth:     1,
    borderColor:     colors.border,
    borderRadius:    8,
  },
  mediaButtonText: {
    fontSize: 16,
  },
});
