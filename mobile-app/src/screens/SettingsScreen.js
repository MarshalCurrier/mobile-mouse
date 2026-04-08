import { useEffect, useState, useCallback } from 'react';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';

import colors from '../theme/colors';
import { getSettings, updateSettings } from '../services/settings';
import { clearLastDevice } from '../services/storage';

export default function SettingsScreen({ navigation }) {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  const update = useCallback(async (key, value) => {
    const merged = await updateSettings({ [key]: value });
    setSettings(merged);
  }, []);

  const handleClearLastDevice = useCallback(async () => {
    await clearLastDevice();
  }, []);

  if (!settings) return null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bgSurface} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>{'‹ Back'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Connection */}
        <Text style={styles.sectionTitle}>Connection</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowInfo}>
              <Text style={styles.rowLabel}>Auto-connect on startup</Text>
              <Text style={styles.rowDesc}>Connect to the last used device when the app opens</Text>
            </View>
            <Switch
              value={settings.autoConnect}
              onValueChange={v => update('autoConnect', v)}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.row} onPress={handleClearLastDevice}>
            <View style={styles.rowInfo}>
              <Text style={styles.rowLabel}>Forget last device</Text>
              <Text style={styles.rowDesc}>Clear saved connection and show device list on next launch</Text>
            </View>
            <Text style={styles.actionText}>Clear</Text>
          </TouchableOpacity>
        </View>

        {/* Trackpad */}
        <Text style={styles.sectionTitle}>Trackpad</Text>
        <View style={styles.card}>
          <View style={styles.rowColumn}>
            <View style={styles.rowSpread}>
              <Text style={styles.rowLabel}>Sensitivity</Text>
              <Text style={styles.rowValue}>{settings.sensitivity.toFixed(1)}x</Text>
            </View>
            <Slider
              style={styles.slider}
              minimumValue={0.5}
              maximumValue={4.0}
              step={0.1}
              value={settings.sensitivity}
              onSlidingComplete={v => update('sensitivity', Math.round(v * 10) / 10)}
              minimumTrackTintColor={colors.accent}
              maximumTrackTintColor={colors.border}
              thumbTintColor={colors.accent}
            />
            <View style={styles.sliderLabels}>
              <Text style={styles.sliderLabel}>Slow</Text>
              <Text style={styles.sliderLabel}>Fast</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.rowInfo}>
              <Text style={styles.rowLabel}>Vibrate on tap</Text>
              <Text style={styles.rowDesc}>Haptic feedback when tapping the trackpad</Text>
            </View>
            <Switch
              value={settings.vibrateOnTap}
              onValueChange={v => update('vibrateOnTap', v)}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* Display */}
        <Text style={styles.sectionTitle}>Display</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowInfo}>
              <Text style={styles.rowLabel}>Keep screen on</Text>
              <Text style={styles.rowDesc}>Prevent the screen from turning off while connected</Text>
            </View>
            <Switch
              value={settings.keepScreenOn}
              onValueChange={v => update('keepScreenOn', v)}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* About */}
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Version</Text>
            <Text style={styles.rowValue}>0.2.7</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.rowLabel}>App</Text>
            <Text style={styles.rowValue}>Mobile Mouse</Text>
          </View>
        </View>

        <View style={styles.bottomPad} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bgBase },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backText: { color: colors.accent, fontSize: 16, fontWeight: '500' },
  headerTitle: { flex: 1, color: colors.textPrimary, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  headerSpacer: { width: 50 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 16,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  rowColumn: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowSpread: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowInfo: { flex: 1 },
  rowLabel: { color: colors.textPrimary, fontSize: 15, fontWeight: '500' },
  rowDesc: { color: colors.textMuted, fontSize: 12, marginTop: 2, lineHeight: 16 },
  rowValue: { color: colors.textSecondary, fontSize: 14, fontFamily: 'monospace' },
  actionText: { color: colors.danger, fontSize: 14, fontWeight: '500' },
  divider: { height: 1, backgroundColor: colors.border, marginLeft: 16 },
  slider: { marginTop: 12, marginHorizontal: -4 },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sliderLabel: { color: colors.textMuted, fontSize: 11 },
  bottomPad: { height: 40 },
});
