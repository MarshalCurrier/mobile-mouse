import React, { useRef, useCallback } from 'react';
import {
  View,
  Text,
  Animated,
  Pressable,
  StyleSheet,
} from 'react-native';
import colors from '../theme/colors';

// ---------------------------------------------------------------------------
// MediaButton
// ---------------------------------------------------------------------------

function MediaButton({ label, action, onPress, style, labelStyle }) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = useCallback(() => {
    Animated.spring(scale, {
      toValue: 0.94,
      useNativeDriver: true,
      speed: 50,
      bounciness: 0,
    }).start();
  }, [scale]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 40,
      bounciness: 4,
    }).start();
  }, [scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        style={[styles.button, style]}
        onPress={() => onPress(action)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      >
        <Text style={[styles.buttonLabel, labelStyle]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// MediaView
// ---------------------------------------------------------------------------

export default function MediaView({ send }) {
  const handlePress = useCallback(
    (action) => {
      send('media.control', { action });
    },
    [send],
  );

  return (
    <View style={styles.container}>
      {/* Volume row */}
      <View style={styles.row}>
        <MediaButton
          label="Vol -"
          action="vol_down"
          onPress={handlePress}
          style={styles.volBtn}
          labelStyle={styles.volLabel}
        />
        <MediaButton
          label="Mute"
          action="mute"
          onPress={handlePress}
          style={styles.volBtn}
          labelStyle={styles.volLabel}
        />
        <MediaButton
          label="Vol +"
          action="vol_up"
          onPress={handlePress}
          style={styles.volBtn}
          labelStyle={styles.volLabel}
        />
      </View>

      {/* Transport row */}
      <View style={styles.row}>
        <MediaButton
          label="⏮"
          action="prev"
          onPress={handlePress}
          style={styles.transportBtn}
          labelStyle={styles.transportIcon}
        />
        <MediaButton
          label="⏯"
          action="play_pause"
          onPress={handlePress}
          style={[styles.transportBtn, styles.playPauseBtn]}
          labelStyle={[styles.transportIcon, styles.playPauseIcon]}
        />
        <MediaButton
          label="⏭"
          action="next"
          onPress={handlePress}
          style={styles.transportBtn}
          labelStyle={styles.transportIcon}
        />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    backgroundColor: colors.bgBase,
    paddingHorizontal: 24,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },

  // Volume buttons — smaller
  volBtn: {
    width: 90,
    height: 70,
    backgroundColor: colors.bgElevated,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volLabel: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },

  // Transport buttons — larger
  transportBtn: {
    width: 90,
    height: 90,
    backgroundColor: colors.bgElevated,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transportIcon: {
    color: colors.textPrimary,
    fontSize: 28,
  },

  // Play/pause — biggest, accent border
  playPauseBtn: {
    width: 110,
    height: 110,
    borderColor: colors.accent,
    borderWidth: 2,
    backgroundColor: colors.bgElevated,
  },
  playPauseIcon: {
    fontSize: 38,
    color: colors.accent,
  },
});
