import React, { useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import colors from '../theme/colors';

// ─── constants ───────────────────────────────────────────────────────────────

const SENSITIVITY        = 1.8;
const TAP_MAX_MS         = 200;
const TAP_MAX_MOVE_PX    = 10;
const DOUBLE_TAP_WAIT_MS = 300;
const LONG_PRESS_MS      = 500;
const LONG_PRESS_MAX_PX  = 12;
const NOISE_THRESHOLD_PX = 4;
const SWIPE_MIN_PX       = 20;

// ─── helpers ─────────────────────────────────────────────────────────────────

function dist(t1, t2) {
  const dx = t1.pageX - t2.pageX;
  const dy = t1.pageY - t2.pageY;
  return Math.sqrt(dx * dx + dy * dy);
}

function applyAccel(dx, dy) {
  const speed = Math.sqrt(dx * dx + dy * dy);
  const accel  = 1 + Math.min(speed / 12, 1.5);
  const factor = SENSITIVITY * accel;
  return { dx: dx * factor, dy: dy * factor };
}

function swipeDirection(cx, cy) {
  return Math.abs(cx) >= Math.abs(cy)
    ? (cx > 0 ? 'right' : 'left')
    : (cy > 0 ? 'down'  : 'up');
}

// ─── component ───────────────────────────────────────────────────────────────

export default function TrackpadView({ send }) {

  // active touches keyed by identifier
  const touches   = useRef({});
  // gesture state machine
  const gesture   = useRef('idle'); // idle | moving | scrolling | pinching | dragging | swiping
  // single-finger bookkeeping
  const tapTimer  = useRef(null);
  const lpTimer   = useRef(null);
  const tapCount  = useRef(0);
  const touchStart = useRef({ x: 0, y: 0, t: 0 });
  const totalMove = useRef(0);
  // two-finger bookkeeping
  const prevPinchDist   = useRef(null);
  const prevScrollMid   = useRef(null);
  // three-finger bookkeeping
  const swipeFired      = useRef(false);
  const threeStart      = useRef({ x: 0, y: 0 });
  // hint opacity
  const hintOpacity = useRef(new Animated.Value(1)).current;

  const clearLpTimer  = () => { if (lpTimer.current)  { clearTimeout(lpTimer.current);  lpTimer.current  = null; } };
  const clearTapTimer = () => { if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; } };

  const fadeHint = useCallback((toValue) => {
    Animated.timing(hintOpacity, {
      toValue,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [hintOpacity]);

  // ── gesture cleanup on unmount ──
  useEffect(() => {
    return () => {
      clearLpTimer();
      clearTapTimer();
    };
  }, []);

  // ── centroid helpers ──
  const touchList = () => Object.values(touches.current);

  const centroid = (list) => {
    const sum = list.reduce((acc, t) => ({ x: acc.x + t.pageX, y: acc.y + t.pageY }), { x: 0, y: 0 });
    return { x: sum.x / list.length, y: sum.y / list.length };
  };

  // ─────────────────────────────────────────────────────────────────────────
  // touch start
  // ─────────────────────────────────────────────────────────────────────────
  const handleTouchStart = useCallback((e) => {
    fadeHint(0);

    const changedTouches = e.nativeEvent.changedTouches;
    changedTouches.forEach((t) => {
      touches.current[t.identifier] = { ...t };
    });

    const count = Object.keys(touches.current).length;

    if (count === 1) {
      const t = changedTouches[0];
      touchStart.current = { x: t.pageX, y: t.pageY, t: Date.now() };
      totalMove.current  = 0;
      gesture.current    = 'idle';

      // long-press timer
      clearLpTimer();
      lpTimer.current = setTimeout(() => {
        if (totalMove.current < LONG_PRESS_MAX_PX && gesture.current === 'idle') {
          gesture.current = 'dragging';
          send('mouse.down', { button: 'left' });
        }
      }, LONG_PRESS_MS);

    } else if (count === 2) {
      // cancel single-finger timers when second finger lands
      clearLpTimer();
      clearTapTimer();
      tapCount.current = 0;

      const list = touchList();
      prevPinchDist.current = dist(list[0], list[1]);
      prevScrollMid.current = centroid(list);
      gesture.current = 'idle'; // will be resolved on move

    } else if (count === 3) {
      clearLpTimer();
      clearTapTimer();
      tapCount.current = 0;

      const c = centroid(touchList());
      threeStart.current = { x: c.x, y: c.y };
      swipeFired.current = false;
      gesture.current    = 'idle';
    }
  }, [send, fadeHint]);

  // ─────────────────────────────────────────────────────────────────────────
  // touch move
  // ─────────────────────────────────────────────────────────────────────────
  const handleTouchMove = useCallback((e) => {
    const changedTouches = e.nativeEvent.changedTouches;
    // snapshot previous positions before update
    const prev = {};
    changedTouches.forEach((t) => {
      if (touches.current[t.identifier]) {
        prev[t.identifier] = { ...touches.current[t.identifier] };
      }
      touches.current[t.identifier] = { ...t };
    });

    const count = Object.keys(touches.current).length;

    // ── single finger ──────────────────────────────────────────────────────
    if (count === 1) {
      const t    = changedTouches[0];
      const p    = prev[t.identifier];
      if (!p) return;

      const rawDx = t.pageX - p.pageX;
      const rawDy = t.pageY - p.pageY;
      const step  = Math.sqrt(rawDx * rawDx + rawDy * rawDy);
      totalMove.current += step;

      if (gesture.current === 'dragging') {
        if (step < NOISE_THRESHOLD_PX) return;
        const { dx, dy } = applyAccel(rawDx, rawDy);
        send('mouse.move', { dx, dy });
        return;
      }

      if (totalMove.current >= NOISE_THRESHOLD_PX) {
        clearLpTimer(); // cancel long-press if finger moved too far

        if (gesture.current === 'idle') {
          gesture.current = 'moving';
        }
      }

      if (gesture.current === 'moving') {
        if (step < NOISE_THRESHOLD_PX) return;
        const { dx, dy } = applyAccel(rawDx, rawDy);
        send('mouse.move', { dx, dy });
      }

    // ── two fingers ────────────────────────────────────────────────────────
    } else if (count === 2) {
      const list = touchList();
      if (list.length < 2) return;

      const newDist = dist(list[0], list[1]);
      const newMid  = centroid(list);

      // determine gesture once we have prior state
      if (prevPinchDist.current === null || prevScrollMid.current === null) {
        prevPinchDist.current = newDist;
        prevScrollMid.current = newMid;
        return;
      }

      const distDelta  = newDist - prevPinchDist.current;
      const scrollDx   = newMid.x - prevScrollMid.current.x;
      const scrollDy   = newMid.y - prevScrollMid.current.y;
      const midMove    = Math.sqrt(scrollDx * scrollDx + scrollDy * scrollDy);

      // commit gesture type if still idle
      if (gesture.current === 'idle') {
        if (Math.abs(distDelta) > 2) {
          gesture.current = 'pinching';
        } else if (midMove > NOISE_THRESHOLD_PX) {
          gesture.current = 'scrolling';
        }
      }

      if (gesture.current === 'scrolling') {
        if (midMove < NOISE_THRESHOLD_PX) {
          prevScrollMid.current = newMid;
          return;
        }
        // invert for natural scrolling
        send('mouse.scroll', { dx: -scrollDx, dy: -scrollDy });
      } else if (gesture.current === 'pinching') {
        const scale = newDist / prevPinchDist.current;
        send('gesture.pinch', {
          scale,
          centerX: newMid.x,
          centerY: newMid.y,
        });
      }

      prevPinchDist.current = newDist;
      prevScrollMid.current = newMid;

    // ── three fingers ──────────────────────────────────────────────────────
    } else if (count === 3) {
      if (swipeFired.current) return;

      const c  = centroid(touchList());
      const cx = c.x - threeStart.current.x;
      const cy = c.y - threeStart.current.y;
      const magnitude = Math.sqrt(cx * cx + cy * cy);

      if (magnitude >= SWIPE_MIN_PX) {
        swipeFired.current = true;
        gesture.current    = 'swiping';
        send('gesture.swipe', {
          fingers:   3,
          direction: swipeDirection(cx, cy),
        });
      }
    }
  }, [send]);

  // ─────────────────────────────────────────────────────────────────────────
  // touch end
  // ─────────────────────────────────────────────────────────────────────────
  const handleTouchEnd = useCallback((e) => {
    const changedTouches = e.nativeEvent.changedTouches;
    changedTouches.forEach((t) => {
      delete touches.current[t.identifier];
    });

    const remaining = Object.keys(touches.current).length;

    if (remaining === 0) {
      fadeHint(1);

      const wasGesture = gesture.current;
      const elapsed    = Date.now() - touchStart.current.t;

      // ── dragging released ──
      if (wasGesture === 'dragging') {
        send('mouse.up', { button: 'left' });
        gesture.current = 'idle';
        clearLpTimer();
        return;
      }

      // ── moving released ──
      if (wasGesture === 'moving') {
        gesture.current = 'idle';
        clearLpTimer();
        return;
      }

      // ── scrolling / pinching / swiping released ──
      if (wasGesture === 'scrolling' || wasGesture === 'pinching' || wasGesture === 'swiping') {
        prevPinchDist.current = null;
        prevScrollMid.current = null;
        gesture.current       = 'idle';
        clearLpTimer();
        return;
      }

      // ── potential tap (gesture is still idle) ──
      if (wasGesture === 'idle' && elapsed < TAP_MAX_MS && totalMove.current < TAP_MAX_MOVE_PX) {
        clearLpTimer();
        tapCount.current += 1;

        if (tapCount.current === 1) {
          // wait to see if a second tap arrives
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
        // gesture ended without a recognizable action
        clearLpTimer();
        gesture.current = 'idle';
      }

      prevPinchDist.current = null;
      prevScrollMid.current = null;
    } else {
      // finger count dropped but not to zero — reset two/three finger state
      prevPinchDist.current = null;
      prevScrollMid.current = null;
    }
  }, [send, fadeHint]);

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
  // render
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <View style={styles.wrapper}>
      {/* trackpad surface */}
      <View
        style={styles.surface}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        <Animated.Text style={[styles.hint, { opacity: hintOpacity }]}>
          Drag to move · Tap to click · Two-finger scroll
        </Animated.Text>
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
    </View>
  );
}

// ─── styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  wrapper: {
    flex:            1,
    flexDirection:   'column',
  },

  // trackpad
  surface: {
    flex:            1,
    backgroundColor: colors.bgSurface,
    borderWidth:     1,
    borderColor:     colors.border,
    borderRadius:    12,
    margin:          12,
    marginBottom:    6,
    justifyContent:  'center',
    alignItems:      'center',
    overflow:        'hidden',
  },
  hint: {
    color:           colors.textMuted,
    fontSize:        13,
    letterSpacing:   0.2,
    textAlign:       'center',
    paddingHorizontal: 24,
    pointerEvents:   'none',
  },

  // button bar
  buttonBar: {
    flexDirection:   'row',
    height:          52,
    marginHorizontal: 12,
    marginBottom:    12,
    marginTop:       6,
    borderWidth:     1,
    borderColor:     colors.border,
    borderRadius:    10,
    overflow:        'hidden',
    backgroundColor: colors.bgSurface,
  },
  button: {
    flex:            1,
    justifyContent:  'center',
    alignItems:      'center',
  },
  buttonLeft: {
    // left button — no extra style needed; active state handled by activeOpacity
  },
  buttonMid: {
    borderLeftWidth:  1,
    borderRightWidth: 1,
    borderColor:      colors.border,
  },
  buttonRight: {
    // right button
  },
  buttonDivider: {
    width:           1,
    backgroundColor: colors.border,
  },
  buttonLabel: {
    color:           colors.textSecondary,
    fontSize:        14,
    fontWeight:      '500',
    letterSpacing:   0.3,
  },
});
