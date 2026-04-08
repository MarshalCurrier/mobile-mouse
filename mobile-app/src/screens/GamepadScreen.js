import { useState, useEffect } from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';

import colors from '../theme/colors';
import { getSendFn } from '../services/sendRef';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const doSend = (type, data) => {
  const send = getSendFn();
  if (typeof send === 'function') send(type, data);
};

const sendKey = (key) => doSend('key.combo', { key, modifiers: [] });

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/**
 * A single D-pad arm (Up / Down / Left / Right).
 * Fires on pressIn for instant tactile feel.
 */
function DPadButton({ label, keyName, style, labelStyle }) {
  const [pressed, setPressed] = useState(false);

  const handlePressIn = () => {
    setPressed(true);
    sendKey(keyName);
  };

  const handlePressOut = () => {
    setPressed(false);
  };

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[styles.dpadArm, pressed && styles.dpadArmPressed, style]}
    >
      <Text style={[styles.dpadArrowText, labelStyle]}>{label}</Text>
    </TouchableOpacity>
  );
}

/**
 * Classic cross-shaped D-pad built from a 3×3 grid.
 * Center cell is a dead zone with no action.
 */
function DPad() {
  return (
    <View style={styles.dpadContainer}>
      {/* Row 1: empty | Up | empty */}
      <View style={styles.dpadRow}>
        <View style={styles.dpadCorner} />
        <DPadButton label="▲" keyName="ArrowUp" style={styles.dpadUp} />
        <View style={styles.dpadCorner} />
      </View>

      {/* Row 2: Left | center dead zone | Right */}
      <View style={styles.dpadRow}>
        <DPadButton label="◀" keyName="ArrowLeft" style={styles.dpadLeft} />
        <View style={styles.dpadCenter} />
        <DPadButton label="▶" keyName="ArrowRight" style={styles.dpadRight} />
      </View>

      {/* Row 3: empty | Down | empty */}
      <View style={styles.dpadRow}>
        <View style={styles.dpadCorner} />
        <DPadButton label="▼" keyName="ArrowDown" style={styles.dpadDown} />
        <View style={styles.dpadCorner} />
      </View>
    </View>
  );
}

/**
 * A circular action button (A / B / X / Y).
 * Fires on pressIn, visual feedback via pressed state.
 */
function ActionButton({ label, keyName, baseColor }) {
  const [pressed, setPressed] = useState(false);

  const handlePressIn = () => {
    setPressed(true);
    sendKey(keyName);
  };

  const handlePressOut = () => {
    setPressed(false);
  };

  const btnStyle = [
    styles.actionBtn,
    { backgroundColor: pressed ? baseColor : colors.bgElevated },
    { borderColor: baseColor },
    pressed && styles.actionBtnPressed,
  ];

  const labelStyle = [
    styles.actionBtnLabel,
    { color: pressed ? colors.bgBase : baseColor },
  ];

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={btnStyle}
    >
      <Text style={labelStyle}>{label}</Text>
    </TouchableOpacity>
  );
}

/**
 * Diamond layout: Y on top, X on left, B on right, A on bottom.
 * Matches standard Xbox / PlayStation face-button layout.
 */
function ActionButtons() {
  return (
    <View style={styles.actionCluster}>
      {/* Top: Y */}
      <View style={styles.actionRow}>
        <ActionButton label="Y" keyName="i" baseColor="#f7c94d" />
      </View>

      {/* Middle: X and B */}
      <View style={[styles.actionRow, styles.actionMiddleRow]}>
        <ActionButton label="X" keyName="j" baseColor={colors.accent} />
        <View style={styles.actionGap} />
        <ActionButton label="B" keyName="l" baseColor={colors.danger} />
      </View>

      {/* Bottom: A */}
      <View style={styles.actionRow}>
        <ActionButton label="A" keyName="k" baseColor={colors.ok} />
      </View>
    </View>
  );
}

/**
 * Small menu button (Select / Start).
 */
function MenuButton({ label, keyName }) {
  const [pressed, setPressed] = useState(false);

  const handlePressIn = () => {
    setPressed(true);
    sendKey(keyName);
  };

  const handlePressOut = () => {
    setPressed(false);
  };

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[styles.menuBtn, pressed && styles.menuBtnPressed]}
    >
      <Text style={[styles.menuBtnLabel, pressed && styles.menuBtnLabelPressed]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/**
 * Shoulder button (L / R) — wide pill across the top corners.
 */
function ShoulderButton({ label, keyName, side }) {
  const [pressed, setPressed] = useState(false);

  const handlePressIn = () => {
    setPressed(true);
    sendKey(keyName);
  };

  const handlePressOut = () => {
    setPressed(false);
  };

  const sideRadius =
    side === 'left'
      ? { borderTopLeftRadius: 8, borderTopRightRadius: 20, borderBottomRightRadius: 20, borderBottomLeftRadius: 8 }
      : { borderTopLeftRadius: 20, borderTopRightRadius: 8, borderBottomLeftRadius: 20, borderBottomRightRadius: 8 };

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[styles.shoulderBtn, sideRadius, pressed && styles.shoulderBtnPressed]}
    >
      <Text style={[styles.shoulderBtnLabel, pressed && styles.shoulderBtnLabelPressed]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function GamepadScreen({ navigation }) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  useEffect(() => {
    ScreenOrientation.unlockAsync();
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={isLandscape ? [] : undefined}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bgSurface} hidden={isLandscape} />

      {/* Header — hidden in landscape */}
      {!isLandscape && (
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.backText}>{'‹ Back'}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Gamepad</Text>
          <View style={styles.headerSpacer} />
        </View>
      )}

      {/* Body */}
      <View style={styles.body}>

        {/* ── Shoulder buttons row ── */}
        <View style={styles.shoulderRow}>
          <ShoulderButton label="L" keyName="q" side="left" />
          <View style={styles.shoulderGap} />
          <ShoulderButton label="R" keyName="e" side="right" />
        </View>

        {/* ── Main controller area ── */}
        <View style={styles.mainRow}>

          {/* Left half: D-Pad */}
          <View style={styles.halfLeft}>
            <DPad />
          </View>

          {/* Center: Select / Start */}
          <View style={styles.centerColumn}>
            <MenuButton label="Select" keyName="Backspace" />
            <MenuButton label="Start" keyName="Enter" />
          </View>

          {/* Right half: Action buttons */}
          <View style={styles.halfRight}>
            <ActionButtons />
          </View>

        </View>

      </View>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

// D-pad arm size — each of the four direction cells
const DPAD_ARM = 64;
// D-pad center dead zone
const DPAD_CENTER = 44;
// Action button diameter
const ACTION_BTN = 62;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },

  // ── Header ──────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backText: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '500',
    minWidth: 60,
  },
  headerTitle: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  headerSpacer: {
    minWidth: 60,
  },

  // ── Body ────────────────────────────────────────────────────────────────
  body: {
    flex: 1,
    paddingHorizontal: 12,
    paddingBottom: 24,
    justifyContent: 'space-between',
  },

  // ── Shoulder row ────────────────────────────────────────────────────────
  shoulderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 16,
    paddingHorizontal: 4,
  },
  shoulderBtn: {
    flex: 1,
    height: 48,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shoulderBtnPressed: {
    backgroundColor: colors.accentGlow,
    borderColor: colors.accent,
  },
  shoulderBtnLabel: {
    color: colors.textSecondary,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 1,
  },
  shoulderBtnLabelPressed: {
    color: colors.accent,
  },
  shoulderGap: {
    width: 20,
  },

  // ── Main row ────────────────────────────────────────────────────────────
  mainRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  halfLeft: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halfRight: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerColumn: {
    width: 80,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },

  // ── D-Pad ───────────────────────────────────────────────────────────────
  dpadContainer: {
    // 3×3 grid, no extra wrapper needed
  },
  dpadRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dpadCorner: {
    width: DPAD_CENTER,
    height: DPAD_ARM,
  },
  dpadCenter: {
    width: DPAD_CENTER,
    height: DPAD_CENTER,
    backgroundColor: colors.bgBase,
    borderRadius: 4,
  },
  dpadArm: {
    width: DPAD_ARM,
    height: DPAD_ARM,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    // Arms get rounded outer corners only via specific style overrides below
  },
  dpadArmPressed: {
    backgroundColor: colors.accentGlow,
    borderColor: colors.accent,
  },
  dpadArrowText: {
    color: colors.textPrimary,
    fontSize: 22,
  },
  // Each arm gets rounded on its outer edge
  dpadUp: {
    width: DPAD_CENTER,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  dpadDown: {
    width: DPAD_CENTER,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  dpadLeft: {
    height: DPAD_CENTER,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  dpadRight: {
    height: DPAD_CENTER,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },

  // ── Action buttons ───────────────────────────────────────────────────────
  actionCluster: {
    alignItems: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionMiddleRow: {
    marginVertical: 4,
  },
  actionGap: {
    width: 12,
  },
  actionBtn: {
    width: ACTION_BTN,
    height: ACTION_BTN,
    borderRadius: ACTION_BTN / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnPressed: {
    // shadow-like glow — handled inline with backgroundColor
    opacity: 0.95,
  },
  actionBtnLabel: {
    fontSize: 20,
    fontWeight: '700',
  },

  // ── Menu buttons ────────────────────────────────────────────────────────
  menuBtn: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    width: 72,
  },
  menuBtnPressed: {
    backgroundColor: colors.accentGlow,
    borderColor: colors.accent,
  },
  menuBtnLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  menuBtnLabelPressed: {
    color: colors.accent,
  },
});
