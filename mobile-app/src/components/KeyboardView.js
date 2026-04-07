import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from 'react-native';
import colors from '../theme/colors';

// ---------------------------------------------------------------------------
// Key definitions
// ---------------------------------------------------------------------------

const SHORTCUTS = [
  { label: 'All',   key: 'a', modifiers: ['ctrl'] },
  { label: 'Copy',  key: 'c', modifiers: ['ctrl'] },
  { label: 'Cut',   key: 'x', modifiers: ['ctrl'] },
  { label: 'Paste', key: 'v', modifiers: ['ctrl'] },
  { label: 'Undo',  key: 'z', modifiers: ['ctrl'] },
  { label: 'Redo',  key: 'z', modifiers: ['ctrl', 'shift'] },
];

// Rows: each entry is { label, key, type }
// type: 'char' | 'modifier' | 'special'
const ROWS = [
  [
    { label: '`',  key: '`',         type: 'char' },
    { label: '1',  key: '1',         type: 'char' },
    { label: '2',  key: '2',         type: 'char' },
    { label: '3',  key: '3',         type: 'char' },
    { label: '4',  key: '4',         type: 'char' },
    { label: '5',  key: '5',         type: 'char' },
    { label: '6',  key: '6',         type: 'char' },
    { label: '7',  key: '7',         type: 'char' },
    { label: '8',  key: '8',         type: 'char' },
    { label: '9',  key: '9',         type: 'char' },
    { label: '0',  key: '0',         type: 'char' },
    { label: '-',  key: '-',         type: 'char' },
    { label: '=',  key: '=',         type: 'char' },
    { label: '⌫',  key: 'backspace', type: 'special' },
  ],
  [
    { label: 'Tab', key: 'tab',      type: 'special' },
    { label: 'Q',   key: 'q',        type: 'char' },
    { label: 'W',   key: 'w',        type: 'char' },
    { label: 'E',   key: 'e',        type: 'char' },
    { label: 'R',   key: 'r',        type: 'char' },
    { label: 'T',   key: 't',        type: 'char' },
    { label: 'Y',   key: 'y',        type: 'char' },
    { label: 'U',   key: 'u',        type: 'char' },
    { label: 'I',   key: 'i',        type: 'char' },
    { label: 'O',   key: 'o',        type: 'char' },
    { label: 'P',   key: 'p',        type: 'char' },
    { label: '[',   key: '[',        type: 'char' },
    { label: ']',   key: ']',        type: 'char' },
    { label: '\\',  key: '\\',       type: 'char' },
  ],
  [
    { label: 'Esc', key: 'escape',   type: 'special' },
    { label: 'A',   key: 'a',        type: 'char' },
    { label: 'S',   key: 's',        type: 'char' },
    { label: 'D',   key: 'd',        type: 'char' },
    { label: 'F',   key: 'f',        type: 'char' },
    { label: 'G',   key: 'g',        type: 'char' },
    { label: 'H',   key: 'h',        type: 'char' },
    { label: 'J',   key: 'j',        type: 'char' },
    { label: 'K',   key: 'k',        type: 'char' },
    { label: 'L',   key: 'l',        type: 'char' },
    { label: ';',   key: ';',        type: 'char' },
    { label: "'",   key: "'",        type: 'char' },
    { label: '↩',   key: 'enter',    type: 'special' },
  ],
  [
    { label: '⇧',   key: 'shift',    type: 'modifier' },
    { label: 'Z',   key: 'z',        type: 'char' },
    { label: 'X',   key: 'x',        type: 'char' },
    { label: 'C',   key: 'c',        type: 'char' },
    { label: 'V',   key: 'v',        type: 'char' },
    { label: 'B',   key: 'b',        type: 'char' },
    { label: 'N',   key: 'n',        type: 'char' },
    { label: 'M',   key: 'm',        type: 'char' },
    { label: ',',   key: ',',        type: 'char' },
    { label: '.',   key: '.',        type: 'char' },
    { label: '/',   key: '/',        type: 'char' },
    { label: '⇧',   key: 'shift',    type: 'modifier' },
  ],
  [
    { label: 'Ctrl', key: 'ctrl',    type: 'modifier' },
    { label: 'Alt',  key: 'alt',     type: 'modifier' },
    { label: '⌘',    key: 'meta',    type: 'modifier' },
    { label: ' ',    key: 'space',   type: 'special',  flex: 4 },
    { label: '◀',    key: 'left',    type: 'special' },
    { label: '▲',    key: 'up',      type: 'special' },
    { label: '▼',    key: 'down',    type: 'special' },
    { label: '▶',    key: 'right',   type: 'special' },
    { label: 'Del',  key: 'delete',  type: 'special' },
  ],
];

// Shift map: unshifted → shifted character
const SHIFT_MAP = {
  '`': '~',  '1': '!',  '2': '@',  '3': '#',  '4': '$',
  '5': '%',  '6': '^',  '7': '&',  '8': '*',  '9': '(',
  '0': ')',  '-': '_',  '=': '+',  '[': '{',  ']': '}',
  '\\': '|', ';': ':',  "'": '"',  ',': '<',  '.': '>',  '/': '?',
};

const MODIFIER_KEYS = new Set(['shift', 'ctrl', 'alt', 'meta']);

// ---------------------------------------------------------------------------
// KeyboardView
// ---------------------------------------------------------------------------

export default function KeyboardView({ send }) {
  // Active modifiers: Set of modifier key names
  const [activeModifiers, setActiveModifiers] = useState(new Set());
  // Keys currently pressed (for visual feedback)
  const [pressedKeys, setPressedKeys] = useState(new Set());

  const markPressed = useCallback((id) => {
    setPressedKeys((prev) => new Set([...prev, id]));
    setTimeout(() => {
      setPressedKeys((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 120);
  }, []);

  const clearModifiers = useCallback(() => {
    setActiveModifiers(new Set());
  }, []);

  const toggleModifier = useCallback((modKey) => {
    setActiveModifiers((prev) => {
      const next = new Set(prev);
      if (next.has(modKey)) {
        next.delete(modKey);
      } else {
        next.add(modKey);
      }
      return next;
    });
  }, []);

  const handleKeyPress = useCallback(
    (keyDef, pressId) => {
      markPressed(pressId);

      if (keyDef.type === 'modifier') {
        toggleModifier(keyDef.key);
        return;
      }

      const mods = [...activeModifiers];

      if (keyDef.type === 'special') {
        send('key.combo', { key: keyDef.key, modifiers: mods });
        clearModifiers();
        return;
      }

      // type === 'char'
      if (mods.length > 0) {
        // If the only active modifier is shift and there are no others,
        // send as key.type with shifted char instead of combo
        const nonShiftMods = mods.filter((m) => m !== 'shift');
        if (nonShiftMods.length === 0) {
          // Shift only — apply shift map or uppercase
          const shifted =
            SHIFT_MAP[keyDef.key] || keyDef.key.toUpperCase();
          send('key.type', { text: shifted });
        } else {
          // Ctrl/Alt/Meta combo — send as key.combo
          send('key.combo', { key: keyDef.key, modifiers: mods });
        }
        clearModifiers();
      } else {
        send('key.type', { text: keyDef.key });
      }
    },
    [activeModifiers, send, markPressed, toggleModifier, clearModifiers],
  );

  const handleShortcut = useCallback(
    (shortcut) => {
      send('key.combo', { key: shortcut.key, modifiers: shortcut.modifiers });
    },
    [send],
  );

  return (
    <View style={styles.container}>
      {/* Shortcuts row */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.shortcutsScroll}
        contentContainerStyle={styles.shortcutsContent}
      >
        {SHORTCUTS.map((sc) => (
          <TouchableOpacity
            key={sc.label}
            style={styles.shortcutBtn}
            onPress={() => handleShortcut(sc)}
            activeOpacity={0.65}
          >
            <Text style={styles.shortcutLabel}>{sc.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Keyboard rows */}
      <View style={styles.keyboard}>
        {ROWS.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.row}>
            {row.map((keyDef, keyIndex) => {
              const pressId = `${rowIndex}-${keyIndex}`;
              const isModifierActive =
                keyDef.type === 'modifier' &&
                activeModifiers.has(keyDef.key);
              const isPressed = pressedKeys.has(pressId);

              return (
                <Pressable
                  key={pressId}
                  style={[
                    styles.key,
                    keyDef.flex ? { flex: keyDef.flex } : null,
                    keyDef.type === 'special' && styles.keySpecial,
                    keyDef.type === 'modifier' && styles.keyModifier,
                    isModifierActive && styles.keyModifierActive,
                    isPressed && styles.keyPressed,
                  ]}
                  onPress={() => handleKeyPress(keyDef, pressId)}
                >
                  <Text
                    style={[
                      styles.keyLabel,
                      keyDef.type === 'special' && styles.keyLabelSpecial,
                      isModifierActive && styles.keyLabelModifierActive,
                    ]}
                    numberOfLines={1}
                  >
                    {keyDef.key === 'space' ? '' : keyDef.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const KEY_HEIGHT = 38;
const KEY_MARGIN = 2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgBase,
    paddingBottom: 8,
  },

  // Shortcuts bar
  shortcutsScroll: {
    maxHeight: 44,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  shortcutsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
  },
  shortcutBtn: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    backgroundColor: colors.bgElevated,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shortcutLabel: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },

  // Keyboard
  keyboard: {
    flex: 1,
    paddingHorizontal: 4,
    paddingTop: 6,
    gap: KEY_MARGIN * 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: KEY_MARGIN,
    marginBottom: KEY_MARGIN,
  },

  // Individual keys
  key: {
    flex: 1,
    height: KEY_HEIGHT,
    backgroundColor: colors.bgElevated,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 22,
  },
  keySpecial: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.border,
  },
  keyModifier: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.border,
  },
  keyModifierActive: {
    backgroundColor: colors.accentGlow,
    borderColor: colors.accent,
  },
  keyPressed: {
    backgroundColor: colors.bgInput,
    borderColor: colors.accentDim,
  },

  keyLabel: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '500',
  },
  keyLabelSpecial: {
    color: colors.textSecondary,
    fontSize: 11,
  },
  keyLabelModifierActive: {
    color: colors.accent,
    fontWeight: '700',
  },
});
