import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import colors from '../theme/colors';

const SHORTCUTS = [
  { label: 'All',   key: 'a', mods: ['ctrl'] },
  { label: 'Copy',  key: 'c', mods: ['ctrl'] },
  { label: 'Cut',   key: 'x', mods: ['ctrl'] },
  { label: 'Paste', key: 'v', mods: ['ctrl'] },
  { label: 'Undo',  key: 'z', mods: ['ctrl'] },
  { label: 'Redo',  key: 'z', mods: ['ctrl', 'shift'] },
];

const SPECIAL_ROWS = [
  [
    { label: 'Esc', key: 'Escape', w: 1 },
    { label: 'Tab', key: 'Tab', w: 1 },
    { label: 'Del', key: 'Delete', w: 1 },
    { label: 'Home', key: 'Home', w: 1 },
    { label: 'End', key: 'End', w: 1 },
    { label: 'PgUp', key: 'PageUp', w: 1 },
    { label: 'PgDn', key: 'PageDown', w: 1 },
  ],
  [
    { label: 'F1', key: 'F1', w: 1 },
    { label: 'F2', key: 'F2', w: 1 },
    { label: 'F3', key: 'F3', w: 1 },
    { label: 'F4', key: 'F4', w: 1 },
    { label: 'F5', key: 'F5', w: 1 },
    { label: 'F6', key: 'F6', w: 1 },
    { label: 'F7', key: 'F7', w: 1 },
    { label: 'F8', key: 'F8', w: 1 },
    { label: 'F9', key: 'F9', w: 1 },
    { label: 'F10', key: 'F10', w: 1 },
    { label: 'F11', key: 'F11', w: 1 },
    { label: 'F12', key: 'F12', w: 1 },
  ],
];

const MODIFIERS = ['ctrl', 'alt', 'shift', 'meta'];
const MOD_LABELS = { ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', meta: '⌘' };

const ARROWS = [
  { label: '◀', key: 'ArrowLeft' },
  { label: '▲', key: 'ArrowUp' },
  { label: '▼', key: 'ArrowDown' },
  { label: '▶', key: 'ArrowRight' },
];

export default function KeyboardView({ send }) {
  const [activeMods, setActiveMods] = useState(new Set());
  const [showTyping, setShowTyping] = useState(false);
  const [inputText, setInputText] = useState('');
  const inputRef = useRef(null);
  const lastTextRef = useRef('');

  const sendWithMods = useCallback((key) => {
    const mods = [...activeMods];
    send('key.combo', { key, modifiers: mods });
    if (activeMods.size > 0) setActiveMods(new Set());
  }, [send, activeMods]);

  const toggleMod = useCallback((mod) => {
    setActiveMods(prev => {
      const next = new Set(prev);
      if (next.has(mod)) next.delete(mod);
      else next.add(mod);
      return next;
    });
  }, []);

  const handleTextChange = useCallback((text) => {
    const prev = lastTextRef.current;
    if (text.length > prev.length) {
      const added = text.slice(prev.length);
      if (activeMods.size > 0) {
        for (const ch of added) {
          send('key.combo', { key: ch, modifiers: [...activeMods] });
        }
        setActiveMods(new Set());
      } else {
        send('key.type', { text: added });
      }
    }
    lastTextRef.current = text;
    setInputText(text);
  }, [send, activeMods]);

  const handleKeyPress = useCallback(({ nativeEvent }) => {
    if (nativeEvent.key === 'Backspace') {
      sendWithMods('Backspace');
      lastTextRef.current = inputText.slice(0, -1);
    } else if (nativeEvent.key === 'Enter') {
      sendWithMods('Enter');
      lastTextRef.current = inputText;
    }
  }, [sendWithMods, inputText]);

  const toggleTyping = useCallback(() => {
    setShowTyping(prev => {
      if (!prev) {
        setTimeout(() => inputRef.current?.focus(), 100);
      } else {
        inputRef.current?.blur();
      }
      return !prev;
    });
  }, []);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Shortcuts */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.shortcutRow}
        style={styles.shortcutScroll}
      >
        {SHORTCUTS.map((sc, i) => (
          <TouchableOpacity
            key={i}
            style={styles.shortcutBtn}
            onPress={() => send('key.combo', { key: sc.key, modifiers: sc.mods })}
            activeOpacity={0.7}
          >
            <Text style={styles.shortcutText}>{sc.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Modifiers + Arrows */}
      <View style={styles.modRow}>
        {MODIFIERS.map(mod => (
          <TouchableOpacity
            key={mod}
            style={[styles.modBtn, activeMods.has(mod) && styles.modBtnActive]}
            onPress={() => toggleMod(mod)}
            activeOpacity={0.7}
          >
            <Text style={[styles.modText, activeMods.has(mod) && styles.modTextActive]}>
              {MOD_LABELS[mod]}
            </Text>
          </TouchableOpacity>
        ))}
        <View style={styles.spacer} />
        {ARROWS.map(a => (
          <TouchableOpacity
            key={a.key}
            style={styles.arrowBtn}
            onPress={() => sendWithMods(a.key)}
            activeOpacity={0.7}
          >
            <Text style={styles.arrowText}>{a.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Special keys */}
      <View style={styles.specialSection}>
        {SPECIAL_ROWS.map((row, ri) => (
          <ScrollView
            key={ri}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.specialRow}
          >
            {row.map(sk => (
              <TouchableOpacity
                key={sk.key}
                style={styles.specialBtn}
                onPress={() => sendWithMods(sk.key)}
                activeOpacity={0.7}
              >
                <Text style={styles.specialText}>{sk.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ))}
      </View>

      {/* Empty space / fill */}
      <View style={styles.fill} />

      {/* Typing toggle + text area */}
      <TouchableOpacity
        style={[styles.typingToggle, showTyping && styles.typingToggleActive]}
        onPress={toggleTyping}
        activeOpacity={0.8}
      >
        <Text style={[styles.typingToggleText, showTyping && styles.typingToggleTextActive]}>
          {showTyping ? '▼ Hide Keyboard' : '▲ Open Keyboard'}
        </Text>
      </TouchableOpacity>

      {showTyping && (
        <View style={styles.typingArea}>
          <TextInput
            ref={inputRef}
            style={styles.textInput}
            value={inputText}
            onChangeText={handleTextChange}
            onKeyPress={handleKeyPress}
            placeholder="Start typing..."
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={true}
            autoComplete="off"
            multiline
            blurOnSubmit={false}
            textAlignVertical="top"
          />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  shortcutScroll: {
    maxHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bgSurface,
  },
  shortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  shortcutBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
  },
  shortcutText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  modRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
  },
  modBtnActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accentDim,
  },
  modText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  modTextActive: {
    color: '#fff',
  },
  spacer: {
    flex: 1,
  },
  arrowBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
  },
  arrowText: {
    color: colors.textPrimary,
    fontSize: 16,
  },
  specialSection: {
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  specialRow: {
    flexDirection: 'row',
    gap: 6,
  },
  specialBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    minWidth: 44,
    alignItems: 'center',
  },
  specialText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  fill: {
    flex: 1,
  },
  typingToggle: {
    paddingVertical: 14,
    backgroundColor: colors.bgSurface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  typingToggleActive: {
    backgroundColor: colors.accentGlow,
    borderTopColor: colors.accent,
  },
  typingToggleText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  typingToggleTextActive: {
    color: colors.accent,
  },
  typingArea: {
    height: 120,
    padding: 10,
    backgroundColor: colors.bgBase,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  textInput: {
    flex: 1,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    color: colors.textPrimary,
    fontSize: 16,
    lineHeight: 22,
  },
});
