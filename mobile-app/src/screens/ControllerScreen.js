import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Keyboard,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  View,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';

import colors from '../theme/colors';
import Connection from '../services/connection';
import { clearLastDevice } from '../services/storage';
import { setSendFn } from '../services/sendRef';
import TrackpadView from '../components/TrackpadView';

const MAX_AUTO_CONNECT_FAILURES = 3;

const CONNECTION_STATE = {
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  RECONNECTING: 'reconnecting',
};

const STATUS_COLORS = {
  [CONNECTION_STATE.CONNECTED]: colors.ok,
  [CONNECTION_STATE.CONNECTING]: colors.warn,
  [CONNECTION_STATE.RECONNECTING]: colors.warn,
  [CONNECTION_STATE.DISCONNECTED]: colors.danger,
};

const STATUS_LABELS = {
  [CONNECTION_STATE.CONNECTED]: 'Connected',
  [CONNECTION_STATE.CONNECTING]: 'Connecting…',
  [CONNECTION_STATE.RECONNECTING]: 'Reconnecting…',
  [CONNECTION_STATE.DISCONNECTED]: 'Disconnected',
};

const SHORTCUTS = [
  { label: 'All',   key: 'a', mods: ['ctrl'] },
  { label: 'Copy',  key: 'c', mods: ['ctrl'] },
  { label: 'Cut',   key: 'x', mods: ['ctrl'] },
  { label: 'Paste', key: 'v', mods: ['ctrl'] },
  { label: 'Undo',  key: 'z', mods: ['ctrl'] },
  { label: 'Redo',  key: 'z', mods: ['ctrl', 'shift'] },
];

const MODIFIERS = ['ctrl', 'alt', 'shift', 'meta'];
const MOD_LABELS = { ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', meta: '⌘' };

const ARROWS = [
  { label: '◀', key: 'ArrowLeft' },
  { label: '▲', key: 'ArrowUp' },
  { label: '▼', key: 'ArrowDown' },
  { label: '▶', key: 'ArrowRight' },
];

const SPECIAL_KEYS = [
  { label: 'Esc', key: 'Escape' },
  { label: 'Tab', key: 'Tab' },
  { label: 'Del', key: 'Delete' },
  { label: 'Home', key: 'Home' },
  { label: 'End', key: 'End' },
  { label: 'F1', key: 'F1' },
  { label: 'F2', key: 'F2' },
  { label: 'F3', key: 'F3' },
  { label: 'F4', key: 'F4' },
  { label: 'F5', key: 'F5' },
  { label: 'F6', key: 'F6' },
  { label: 'F7', key: 'F7' },
  { label: 'F8', key: 'F8' },
  { label: 'F9', key: 'F9' },
  { label: 'F10', key: 'F10' },
  { label: 'F11', key: 'F11' },
  { label: 'F12', key: 'F12' },
];

export default function ControllerScreen({ route, navigation }) {
  const { host, port, name, autoConnect } = route.params;

  useKeepAwake();

  const [connectionState, setConnectionState] = useState(CONNECTION_STATE.CONNECTING);
  const [kbOpen, setKbOpen] = useState(false);
  const [kbExtras, setKbExtras] = useState(false);
  const [activeMods, setActiveMods] = useState(new Set());
  const [inputText, setInputText] = useState('');

  const connectionRef = useRef(null);
  const failureCountRef = useRef(0);
  const everConnectedRef = useRef(false);
  const inputRef = useRef(null);
  const lastTextRef = useRef('');

  const goToDiscovery = useCallback(() => {
    if (connectionRef.current) connectionRef.current.destroy();
    clearLastDevice();
    navigation.reset({ index: 0, routes: [{ name: 'Discovery' }] });
  }, [navigation]);

  useEffect(() => {
    const conn = new Connection(host, port);
    conn.onOpen = () => {
      everConnectedRef.current = true;
      failureCountRef.current = 0;
      setConnectionState(CONNECTION_STATE.CONNECTED);
    };
    conn.onClose = () => {
      setConnectionState(CONNECTION_STATE.DISCONNECTED);
      failureCountRef.current += 1;
      if (autoConnect && !everConnectedRef.current &&
          failureCountRef.current >= MAX_AUTO_CONNECT_FAILURES) {
        goToDiscovery();
      }
    };
    conn.onStateChange = state => {
      if (state === CONNECTION_STATE.RECONNECTING) setConnectionState(CONNECTION_STATE.RECONNECTING);
    };
    conn.connect();
    connectionRef.current = conn;
    return () => conn.destroy();
  }, [host, port, autoConnect, goToDiscovery]);

  const send = useCallback((type, data) => {
    if (connectionRef.current) connectionRef.current.send(type, data);
  }, []);

  useEffect(() => {
    setSendFn(send);
    return () => setSendFn(null);
  }, [send]);

  // Keyboard helpers
  const sendWithMods = useCallback((key) => {
    send('key.combo', { key, modifiers: [...activeMods] });
    if (activeMods.size > 0) setActiveMods(new Set());
  }, [send, activeMods]);

  const toggleMod = useCallback((mod) => {
    setActiveMods(prev => {
      const next = new Set(prev);
      if (next.has(mod)) next.delete(mod); else next.add(mod);
      return next;
    });
  }, []);

  const handleTextChange = useCallback((text) => {
    const prev = lastTextRef.current;

    // Detect Enter via newline character (most reliable on Android)
    if (text.includes('\n')) {
      sendWithMods('Enter');
      // Strip the newline and keep the rest
      text = text.replace(/\n/g, '');
    } else if (text.length > prev.length) {
      const added = text.slice(prev.length);
      if (activeMods.size > 0) {
        for (const ch of added) send('key.combo', { key: ch, modifiers: [...activeMods] });
        setActiveMods(new Set());
      } else {
        send('key.type', { text: added });
      }
    }

    // Detect Backspace via text getting shorter
    if (text.length < prev.length && !text.includes('\n')) {
      const deleted = prev.length - text.length;
      for (let i = 0; i < deleted; i++) {
        sendWithMods('Backspace');
      }
    }

    lastTextRef.current = text;
    setInputText(text);
  }, [send, activeMods, sendWithMods]);

  const handleSubmit = useCallback(() => {
    sendWithMods('Enter');
  }, [sendWithMods]);

  const toggleKeyboard = useCallback(() => {
    setKbOpen(prev => {
      if (!prev) {
        setTimeout(() => inputRef.current?.focus(), 100);
      } else {
        inputRef.current?.blur();
        setKbExtras(false);
      }
      return !prev;
    });
  }, []);

  // Auto-close keyboard panel when native keyboard is dismissed
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      setKbOpen(false);
      setKbExtras(false);
    });
    return () => sub.remove();
  }, []);

  const TOOLS = [
    { label: '♫', screen: 'MediaPlayer' },
    { label: '📊', screen: 'Presentation' },
    { label: '🎮', screen: 'Gamepad' },
    { label: '⏻', screen: 'Power' },
    { label: '⚙', screen: 'Settings' },
  ];

  const dotColor = STATUS_COLORS[connectionState] ?? colors.textMuted;
  const statusLabel = STATUS_LABELS[connectionState] ?? 'Unknown';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bgSurface} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header row 1: device info + switch */}
        <View style={styles.headerRow}>
          <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
          <Text style={styles.deviceName} numberOfLines={1}>
            {name}
            {connectionState !== CONNECTION_STATE.CONNECTED
              ? ` · ${statusLabel}`
              : ''}
          </Text>
          <TouchableOpacity style={styles.switchButton} onPress={goToDiscovery}>
            <Text style={styles.switchButtonText}>{'Switch ›'}</Text>
          </TouchableOpacity>
        </View>

        {/* Header row 2: tool tabs */}
        <View style={styles.tabsRow}>
          {TOOLS.map(tool => (
            <TouchableOpacity
              key={tool.screen}
              style={styles.tabButton}
              onPress={() => navigation.navigate(tool.screen)}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <Text style={styles.tabButtonText}>{tool.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Trackpad — fills available space */}
        <View style={styles.content}>
          <TrackpadView send={send} />
        </View>

        {/* Keyboard toggle */}
        <TouchableOpacity
          style={[styles.kbToggle, kbOpen && styles.kbToggleActive]}
          onPress={toggleKeyboard}
          activeOpacity={0.8}
        >
          <Text style={[styles.kbToggleText, kbOpen && styles.kbToggleTextActive]}>
            {kbOpen ? '▼ Hide Keyboard' : '⌨ Keyboard'}
          </Text>
        </TouchableOpacity>

        {/* Keyboard area */}
        {kbOpen && (
          <View style={styles.kbPanel}>
            {/* Extra commands (expandable) */}
            {kbExtras && (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.kbRow}
                >
                  {SHORTCUTS.map((sc, i) => (
                    <TouchableOpacity
                      key={i}
                      style={styles.kbBtn}
                      onPress={() => send('key.combo', { key: sc.key, modifiers: sc.mods })}
                    >
                      <Text style={styles.kbBtnText}>{sc.label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <View style={styles.kbModRow}>
                  {MODIFIERS.map(mod => (
                    <TouchableOpacity
                      key={mod}
                      style={[styles.kbMod, activeMods.has(mod) && styles.kbModActive]}
                      onPress={() => toggleMod(mod)}
                    >
                      <Text style={[styles.kbModText, activeMods.has(mod) && styles.kbModTextActive]}>
                        {MOD_LABELS[mod]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <View style={styles.spacer} />
                  {ARROWS.map(a => (
                    <TouchableOpacity
                      key={a.key}
                      style={styles.kbArrow}
                      onPress={() => sendWithMods(a.key)}
                    >
                      <Text style={styles.kbArrowText}>{a.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.kbRow}
                >
                  {SPECIAL_KEYS.map(sk => (
                    <TouchableOpacity
                      key={sk.key}
                      style={styles.kbSpecial}
                      onPress={() => sendWithMods(sk.key)}
                    >
                      <Text style={styles.kbSpecialText}>{sk.label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            {/* Commands toggle */}
            <TouchableOpacity
              style={[styles.kbExtrasToggle, kbExtras && styles.kbExtrasToggleActive]}
              onPress={() => setKbExtras(prev => !prev)}
              activeOpacity={0.8}
            >
              <Text style={[styles.kbExtrasText, kbExtras && styles.kbExtrasTextActive]}>
                {kbExtras ? '▼ Hide Commands' : '▲ Commands'}
              </Text>
            </TouchableOpacity>

            {/* Text input */}
            <TextInput
              ref={inputRef}
              style={styles.kbInput}
              value={inputText}
              onChangeText={handleTextChange}
              onSubmitEditing={handleSubmit}
              placeholder="Type here..."
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={true}
              autoComplete="off"
              blurOnSubmit={false}
              returnKeyType="send"
              multiline={false}
            />
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bgBase },
  flex: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  deviceName: {
    flex: 1, color: colors.textPrimary, fontSize: 13, fontWeight: '600',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    justifyContent: 'space-around',
  },
  tabButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonText: { fontSize: 16 },
  switchButton: {},
  switchButtonText: { color: colors.accent, fontSize: 13, fontWeight: '600' },
  content: { flex: 1, backgroundColor: colors.bgBase },

  // Keyboard toggle
  kbToggle: {
    paddingVertical: 12,
    backgroundColor: colors.bgSurface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  kbToggleActive: { backgroundColor: colors.accentGlow, borderTopColor: colors.accent },
  kbToggleText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
  kbToggleTextActive: { color: colors.accent },

  // Keyboard panel
  kbPanel: {
    backgroundColor: colors.bgSurface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 6,
    paddingVertical: 8,
  },
  kbRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
  },
  kbBtn: {
    paddingHorizontal: 14, paddingVertical: 8,
    backgroundColor: colors.bgElevated, borderWidth: 1, borderColor: colors.border, borderRadius: 6,
  },
  kbBtnText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  kbModRow: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10,
  },
  kbMod: {
    paddingHorizontal: 12, paddingVertical: 8,
    backgroundColor: colors.bgInput, borderWidth: 1, borderColor: colors.border, borderRadius: 6,
  },
  kbModActive: { backgroundColor: colors.accent, borderColor: colors.accentDim },
  kbModText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  kbModTextActive: { color: '#fff' },
  spacer: { flex: 1 },
  kbArrow: {
    width: 36, height: 36, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.bgElevated, borderWidth: 1, borderColor: colors.border, borderRadius: 6,
  },
  kbArrowText: { color: colors.textPrimary, fontSize: 14 },
  kbSpecial: {
    paddingHorizontal: 12, paddingVertical: 8,
    backgroundColor: colors.bgElevated, borderWidth: 1, borderColor: colors.border, borderRadius: 6,
    minWidth: 40, alignItems: 'center',
  },
  kbSpecialText: { color: colors.textSecondary, fontSize: 11, fontWeight: '500' },
  kbExtrasToggle: {
    paddingVertical: 8,
    alignItems: 'center',
    marginHorizontal: 10,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
  },
  kbExtrasToggleActive: {
    backgroundColor: colors.accentGlow,
    borderColor: colors.accent,
  },
  kbExtrasText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  kbExtrasTextActive: { color: colors.accent },
  kbInput: {
    marginHorizontal: 10,
    backgroundColor: colors.bgBase,
    borderWidth: 1, borderColor: colors.border, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 10,
    color: colors.textPrimary, fontSize: 16,
  },
});
