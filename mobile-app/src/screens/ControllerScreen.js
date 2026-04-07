import { useEffect, useRef, useState, useCallback } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';

import colors from '../theme/colors';
import Connection from '../services/connection';
import { clearLastDevice } from '../services/storage';
import { setSendFn } from '../services/sendRef';
import TrackpadView from '../components/TrackpadView';
import KeyboardView from '../components/KeyboardView';

const TABS = ['Trackpad', 'Keyboard'];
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

export default function ControllerScreen({ route, navigation }) {
  const { host, port, name, autoConnect } = route.params;

  useKeepAwake();

  const [activeTab, setActiveTab] = useState('Trackpad');
  const [connectionState, setConnectionState] = useState(
    CONNECTION_STATE.CONNECTING,
  );

  const connectionRef = useRef(null);
  const failureCountRef = useRef(0);
  const everConnectedRef = useRef(false);

  const goToDiscovery = useCallback(() => {
    if (connectionRef.current) {
      connectionRef.current.destroy();
    }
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

      // If this was an auto-connect attempt and we never connected,
      // bail to discovery after MAX failures
      if (autoConnect && !everConnectedRef.current &&
          failureCountRef.current >= MAX_AUTO_CONNECT_FAILURES) {
        goToDiscovery();
      }
    };

    conn.onStateChange = state => {
      if (state === CONNECTION_STATE.RECONNECTING) {
        setConnectionState(CONNECTION_STATE.RECONNECTING);
      }
    };

    conn.connect();
    connectionRef.current = conn;

    return () => {
      conn.destroy();
    };
  }, [host, port, autoConnect, goToDiscovery]);

  const send = useCallback((type, data) => {
    if (connectionRef.current) {
      connectionRef.current.send(type, data);
    }
  }, []);

  useEffect(() => {
    setSendFn(send);
    return () => setSendFn(null);
  }, [send]);

  const TOOLS = [
    { label: '♫', screen: 'MediaPlayer' },
    { label: '📊', screen: 'Presentation' },
    { label: '🎮', screen: 'Gamepad' },
    { label: '⏻', screen: 'Power' },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Trackpad':
        return <TrackpadView send={send} />;
      case 'Keyboard':
        return <KeyboardView send={send} />;
      default:
        return null;
    }
  };

  const dotColor = STATUS_COLORS[connectionState] ?? colors.textMuted;
  const statusLabel = STATUS_LABELS[connectionState] ?? 'Unknown';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bgSurface} />

      {/* Status bar */}
      <View style={styles.statusBar}>
        <View style={styles.statusLeft}>
          <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
          <Text style={styles.statusLabel}>{statusLabel}</Text>
        </View>
        {connectionState === CONNECTION_STATE.CONNECTED && (
          <Text style={styles.serverName} numberOfLines={1}>
            {name}
          </Text>
        )}
        <View style={styles.toolsRow}>
          {TOOLS.map(tool => (
            <TouchableOpacity
              key={tool.screen}
              style={styles.toolButton}
              onPress={() => navigation.navigate(tool.screen)}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <Text style={styles.toolButtonText}>{tool.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={styles.switchButton}
          onPress={goToDiscovery}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.switchButtonText}>Devices</Text>
        </TouchableOpacity>
      </View>

      {/* Tab bar */}
      <View style={styles.tabBar}>
        {TABS.map(tab => {
          const isActive = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.tabItem, isActive && styles.tabItemActive]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.7}
            >
              <Text
                style={[styles.tabLabel, isActive && styles.tabLabelActive]}
              >
                {tab}
              </Text>
              {isActive && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Tab content */}
      <View style={styles.content}>{renderTabContent()}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  serverName: {
    flex: 2,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  toolsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  toolButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolButtonText: {
    fontSize: 14,
  },
  switchButton: {
    alignItems: 'flex-end',
  },
  switchButtonText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    position: 'relative',
  },
  tabItemActive: {
    backgroundColor: colors.accentGlow,
  },
  tabLabel: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  tabLabelActive: {
    color: colors.accent,
    fontWeight: '600',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '20%',
    right: '20%',
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.accent,
  },
  content: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
});
