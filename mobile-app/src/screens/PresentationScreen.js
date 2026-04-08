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

function padTwo(n) {
  return String(n).padStart(2, '0');
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${padTwo(m)}:${padTwo(s)}`;
}

export default function PresentationScreen({ navigation }) {
  const [laserActive, setLaserActive] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const intervalRef = useRef(null);

  const doSend = (type, data) => {
    const send = getSendFn();
    if (typeof send === 'function') send(type, data);
  };

  // Timer logic
  useEffect(() => {
    if (timerRunning) {
      intervalRef.current = setInterval(() => {
        setTimerSeconds(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [timerRunning]);

  const handleTimerToggle = () => {
    setTimerRunning(prev => !prev);
  };

  const handleTimerReset = () => {
    setTimerRunning(false);
    setTimerSeconds(0);
  };

  const handleLaser = () => {
    const next = !laserActive;
    setLaserActive(next);
    doSend('key.combo', { key: 'l', modifiers: ['ctrl'] });
  };

  const sendKey = (key, modifiers = []) => {
    doSend('key.combo', { key, modifiers });
  };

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
        <Text style={styles.headerTitle}>Presentation</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.body}>

        {/* Slideshow Start Controls */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SLIDESHOW</Text>
          <View style={styles.slideshowRow}>
            <TouchableOpacity
              style={[styles.slideshowBtn, styles.slideshowBtnAccent]}
              onPress={() => sendKey('F5', [])}
              activeOpacity={0.7}
            >
              <Text style={styles.slideshowBtnIcon}>{'▶'}</Text>
              <Text style={[styles.slideshowBtnLabel, styles.slideshowBtnLabelAccent]}>
                Start Slideshow
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.slideshowBtn}
              onPress={() => sendKey('F5', ['shift'])}
              activeOpacity={0.7}
            >
              <Text style={styles.slideshowBtnIcon}>{'▷'}</Text>
              <Text style={styles.slideshowBtnLabel}>From Current</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.slideshowBtn}
              onPress={() => sendKey('Escape', [])}
              activeOpacity={0.7}
            >
              <Text style={styles.slideshowBtnIcon}>{'✕'}</Text>
              <Text style={styles.slideshowBtnLabel}>End Show</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Giant Navigation Arrows */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>NAVIGATE</Text>
          <View style={styles.navRow}>
            <TouchableOpacity
              style={styles.navArrowBtn}
              onPress={() => sendKey('ArrowLeft', [])}
              activeOpacity={0.65}
            >
              <Text style={styles.navArrowIcon}>{'◀'}</Text>
              <Text style={styles.navArrowLabel}>Previous</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navArrowBtn}
              onPress={() => sendKey('ArrowRight', [])}
              activeOpacity={0.65}
            >
              <Text style={styles.navArrowIcon}>{'▶'}</Text>
              <Text style={styles.navArrowLabel}>Next</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Screen Controls */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SCREEN</Text>
          <View style={styles.screenRow}>
            <TouchableOpacity
              style={[styles.screenBtn, styles.screenBtnBlack]}
              onPress={() => sendKey('b', [])}
              activeOpacity={0.7}
            >
              <Text style={styles.screenBtnLabel}>Black</Text>
              <Text style={styles.screenBtnHint}>B</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.screenBtn, styles.screenBtnWhite]}
              onPress={() => sendKey('w', [])}
              activeOpacity={0.7}
            >
              <Text style={[styles.screenBtnLabel, styles.screenBtnLabelDark]}>White</Text>
              <Text style={[styles.screenBtnHint, styles.screenBtnHintDark]}>W</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.screenBtn, laserActive && styles.screenBtnLaserActive]}
              onPress={handleLaser}
              activeOpacity={0.7}
            >
              <Text style={[styles.screenBtnLabel, laserActive && styles.screenBtnLabelActive]}>
                {'Laser'}
              </Text>
              <Text style={[styles.screenBtnHint, laserActive && styles.screenBtnHintActive]}>
                {laserActive ? 'ON' : 'OFF'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Timer */}
        <View style={styles.timerSection}>
          <Text style={styles.timerDisplay}>{formatTime(timerSeconds)}</Text>
          <View style={styles.timerControls}>
            <TouchableOpacity
              style={[styles.timerBtn, timerRunning && styles.timerBtnStop]}
              onPress={handleTimerToggle}
              activeOpacity={0.7}
            >
              <Text style={[styles.timerBtnLabel, timerRunning && styles.timerBtnLabelStop]}>
                {timerRunning ? 'Stop' : 'Start'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.timerBtn}
              onPress={handleTimerReset}
              activeOpacity={0.7}
            >
              <Text style={styles.timerBtnLabel}>Reset</Text>
            </TouchableOpacity>
          </View>
        </View>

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
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 20,
  },

  section: {
    gap: 8,
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    paddingHorizontal: 4,
  },

  // Slideshow row
  slideshowRow: {
    flexDirection: 'row',
    gap: 10,
  },
  slideshowBtn: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 4,
  },
  slideshowBtnAccent: {
    backgroundColor: colors.accentGlow,
    borderColor: colors.accent,
  },
  slideshowBtnIcon: {
    fontSize: 18,
    color: colors.textSecondary,
  },
  slideshowBtnLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  slideshowBtnLabelAccent: {
    color: colors.accent,
  },

  // Navigation arrows
  navRow: {
    flexDirection: 'row',
    gap: 12,
  },
  navArrowBtn: {
    flex: 1,
    minHeight: 110,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  navArrowIcon: {
    fontSize: 52,
    color: colors.textPrimary,
    lineHeight: 58,
  },
  navArrowLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },

  // Screen controls
  screenRow: {
    flexDirection: 'row',
    gap: 10,
  },
  screenBtn: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 4,
  },
  screenBtnBlack: {
    backgroundColor: '#0a0a0a',
    borderColor: '#333',
  },
  screenBtnWhite: {
    backgroundColor: '#e8eaf0',
    borderColor: '#ccc',
  },
  screenBtnLaserActive: {
    backgroundColor: 'rgba(232,93,93,0.18)',
    borderColor: colors.danger,
  },
  screenBtnLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  screenBtnLabelDark: {
    color: '#111',
  },
  screenBtnLabelActive: {
    color: colors.danger,
  },
  screenBtnHint: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '500',
  },
  screenBtnHintDark: {
    color: '#555',
  },
  screenBtnHintActive: {
    color: colors.danger,
    opacity: 0.8,
  },

  // Timer
  timerSection: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 12,
  },
  timerDisplay: {
    color: colors.textPrimary,
    fontSize: 48,
    fontWeight: '200',
    fontVariant: ['tabular-nums'],
    letterSpacing: 4,
  },
  timerControls: {
    flexDirection: 'row',
    gap: 12,
  },
  timerBtn: {
    paddingHorizontal: 32,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  timerBtnStop: {
    backgroundColor: 'rgba(232,93,93,0.15)',
    borderColor: colors.danger,
  },
  timerBtnLabel: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  timerBtnLabelStop: {
    color: colors.danger,
  },
});
