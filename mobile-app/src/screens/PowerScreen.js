import { useEffect, useRef, useState } from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getSendFn } from '../services/sendRef';
import colors from '../theme/colors';

const CONFIRM_TIMEOUT_MS = 3000;

const POWER_BUTTONS = [
  { id: 'lock',     label: 'Lock',     icon: '🔒', action: 'lock',     safe: true  },
  { id: 'sleep',    label: 'Sleep',    icon: '😴', action: 'sleep',    safe: true  },
  { id: 'logoff',   label: 'Log Off',  icon: '🚪', action: 'logoff',   safe: true  },
  { id: 'restart',  label: 'Restart',  icon: '🔄', action: 'restart',  safe: false },
  { id: 'shutdown', label: 'Shutdown', icon: '⏻', action: 'shutdown', safe: false },
];

export default function PowerScreen({ navigation }) {
  // Map of action id -> boolean: whether that button is in confirm state
  const [confirming, setConfirming] = useState({});
  const timers = useRef({});

  const doSend = (type, data) => {
    const send = getSendFn();
    if (typeof send === 'function') send(type, data);
  };

  // Clear all timers on unmount
  useEffect(() => {
    return () => {
      Object.values(timers.current).forEach(t => clearTimeout(t));
    };
  }, []);

  const handlePress = (btn) => {
    if (btn.safe) {
      doSend('power.control', { action: btn.action });
      return;
    }

    if (confirming[btn.id]) {
      // Second tap — execute
      clearTimeout(timers.current[btn.id]);
      setConfirming(prev => ({ ...prev, [btn.id]: false }));
      doSend('power.control', { action: btn.action });
    } else {
      // First tap — enter confirm state
      setConfirming(prev => ({ ...prev, [btn.id]: true }));
      timers.current[btn.id] = setTimeout(() => {
        setConfirming(prev => ({ ...prev, [btn.id]: false }));
      }, CONFIRM_TIMEOUT_MS);
    }
  };

  const renderButton = (btn) => {
    const isConfirming = !btn.safe && confirming[btn.id];

    return (
      <TouchableOpacity
        key={btn.id}
        style={[styles.powerBtn, isConfirming && styles.powerBtnConfirm]}
        onPress={() => handlePress(btn)}
        activeOpacity={0.7}
      >
        <Text style={styles.powerIcon}>{btn.icon}</Text>
        <Text style={[styles.powerLabel, isConfirming && styles.powerLabelConfirm]}>
          {isConfirming ? 'Confirm?' : btn.label}
        </Text>
        {!btn.safe && !isConfirming && (
          <Text style={styles.powerHint}>hold to confirm</Text>
        )}
      </TouchableOpacity>
    );
  };

  // Split into rows of 2 for the grid
  const rows = [];
  for (let i = 0; i < POWER_BUTTONS.length; i += 2) {
    rows.push(POWER_BUTTONS.slice(i, i + 2));
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bgSurface} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.backText}>{'‹ Back'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Power</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.body}>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.gridRow}>
            {row.map(btn => renderButton(btn))}
            {/* If last row has odd button, add invisible spacer to keep alignment */}
            {row.length === 1 && <View style={styles.powerBtnSpacer} />}
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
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

  body: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 16,
  },

  gridRow: {
    flexDirection: 'row',
    gap: 16,
  },

  powerBtn: {
    flex: 1,
    minHeight: 130,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 20,
  },
  powerBtnConfirm: {
    backgroundColor: 'rgba(232,93,93,0.18)',
    borderColor: colors.danger,
  },
  powerBtnSpacer: {
    flex: 1,
  },

  powerIcon: {
    fontSize: 36,
  },
  powerLabel: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  powerLabelConfirm: {
    color: colors.danger,
    fontWeight: '700',
  },
  powerHint: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '400',
    textAlign: 'center',
    marginTop: 2,
  },
});
