import { useState } from 'react';
import {
  Animated,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import colors from '../theme/colors';
import { getSendFn } from '../services/sendRef';

function AnimatedButton({ style, onPress, children, testID }) {
  const scale = new Animated.Value(1);

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.92,
      useNativeDriver: true,
      bounciness: 0,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  };

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      testID={testID}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}

export default function MediaPlayerScreen({ navigation }) {
  const [shuffleActive, setShuffleActive] = useState(false);
  const [repeatActive, setRepeatActive] = useState(false);

  const doSend = (type, data) => {
    const send = getSendFn();
    if (typeof send === 'function') {
      send(type, data);
    }
  };

  const handleShuffle = () => {
    setShuffleActive(prev => !prev);
    doSend('media.control', { action: 'shuffle' });
  };

  const handleRepeat = () => {
    setRepeatActive(prev => !prev);
    doSend('media.control', { action: 'repeat' });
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
        <Text style={styles.headerTitle}>Music</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.body}>
        {/* Visual area */}
        <View style={styles.artArea}>
          <View style={styles.artPlaceholder}>
            <Text style={styles.artIcon}>{'♫'}</Text>
          </View>
          <Text style={styles.nowPlaying}>Now Playing</Text>
        </View>

        {/* Transport controls */}
        <View style={styles.transportRow}>
          <AnimatedButton
            style={styles.btnTransport}
            onPress={() => doSend('media.control', { action: 'prev' })}
          >
            <Text style={styles.transportIcon}>{'⏮'}</Text>
          </AnimatedButton>

          <AnimatedButton
            style={styles.btnPlayPause}
            onPress={() => doSend('media.control', { action: 'play_pause' })}
          >
            <Text style={styles.playPauseIcon}>{'⏯'}</Text>
          </AnimatedButton>

          <AnimatedButton
            style={styles.btnTransport}
            onPress={() => doSend('media.control', { action: 'next' })}
          >
            <Text style={styles.transportIcon}>{'⏭'}</Text>
          </AnimatedButton>
        </View>

        {/* Shuffle / Repeat */}
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, shuffleActive && styles.toggleActive]}
            onPress={handleShuffle}
            activeOpacity={0.7}
          >
            <Text style={[styles.toggleIcon, shuffleActive && styles.toggleIconActive]}>
              {'🔀'}
            </Text>
            <Text style={[styles.toggleLabel, shuffleActive && styles.toggleLabelActive]}>
              Shuffle
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toggleBtn, repeatActive && styles.toggleActive]}
            onPress={handleRepeat}
            activeOpacity={0.7}
          >
            <Text style={[styles.toggleIcon, repeatActive && styles.toggleIconActive]}>
              {'🔁'}
            </Text>
            <Text style={[styles.toggleLabel, repeatActive && styles.toggleLabelActive]}>
              Repeat
            </Text>
          </TouchableOpacity>
        </View>

        {/* Volume */}
        <View style={styles.volumeRow}>
          <AnimatedButton
            style={styles.btnVolume}
            onPress={() => doSend('media.control', { action: 'vol_down' })}
          >
            <Text style={styles.volumeIcon}>{'🔉'}</Text>
            <Text style={styles.volumeLabel}>Vol-</Text>
          </AnimatedButton>

          <AnimatedButton
            style={styles.btnVolume}
            onPress={() => doSend('media.control', { action: 'mute' })}
          >
            <Text style={styles.volumeIcon}>{'🔇'}</Text>
            <Text style={styles.volumeLabel}>Mute</Text>
          </AnimatedButton>

          <AnimatedButton
            style={styles.btnVolume}
            onPress={() => doSend('media.control', { action: 'vol_up' })}
          >
            <Text style={styles.volumeIcon}>{'🔊'}</Text>
            <Text style={styles.volumeLabel}>Vol+</Text>
          </AnimatedButton>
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
  },
  headerTitle: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 50,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 40,
  },

  // Art area
  artArea: {
    alignItems: 'center',
    gap: 16,
  },
  artPlaceholder: {
    width: 160,
    height: 160,
    borderRadius: 20,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artIcon: {
    fontSize: 64,
    color: colors.textMuted,
  },
  nowPlaying: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },

  // Transport
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  btnTransport: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transportIcon: {
    fontSize: 28,
  },
  btnPlayPause: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.accentGlow,
    borderWidth: 2,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPauseIcon: {
    fontSize: 40,
  },

  // Shuffle / Repeat toggles
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleActive: {
    backgroundColor: colors.accentGlow,
    borderColor: colors.accent,
  },
  toggleIcon: {
    fontSize: 18,
  },
  toggleIconActive: {
    opacity: 1,
  },
  toggleLabel: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  toggleLabelActive: {
    color: colors.accent,
    fontWeight: '600',
  },

  // Volume
  volumeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
  },
  btnVolume: {
    width: 80,
    height: 64,
    borderRadius: 14,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  volumeIcon: {
    fontSize: 22,
  },
  volumeLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
});
