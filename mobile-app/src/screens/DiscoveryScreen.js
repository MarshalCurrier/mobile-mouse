import { useEffect, useRef, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Zeroconf from 'react-native-zeroconf';

import colors from '../theme/colors';
import { saveLastDevice } from '../services/storage';

const NO_RESULTS_TIMEOUT_MS = 10000;

export default function DiscoveryScreen({ navigation }) {
  const [devices, setDevices] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [showEmpty, setShowEmpty] = useState(false);

  const zeroconfRef = useRef(null);
  const noResultsTimerRef = useRef(null);

  const clearNoResultsTimer = () => {
    if (noResultsTimerRef.current) {
      clearTimeout(noResultsTimerRef.current);
      noResultsTimerRef.current = null;
    }
  };

  const startScan = useCallback(() => {
    // Reset state
    setDevices([]);
    setShowEmpty(false);
    clearNoResultsTimer();

    // Tear down any existing instance
    if (zeroconfRef.current) {
      try {
        zeroconfRef.current.stop();
        zeroconfRef.current.removeDeviceListeners();
      } catch (_) {}
    }

    const zc = new Zeroconf();
    zeroconfRef.current = zc;

    zc.on('resolved', service => {
      const host =
        (service.addresses && service.addresses[0]) || service.host;
      if (!host) return;

      const device = {
        id: service.name,
        name: service.name,
        host,
        port: service.port,
      };

      setDevices(prev => {
        const exists = prev.some(d => d.id === device.id);
        if (exists) return prev;
        return [...prev, device];
      });

      // A device was found — cancel the "no results" timer
      clearNoResultsTimer();
      setShowEmpty(false);
    });

    zc.on('error', err => {
      console.warn('Zeroconf error:', err);
    });

    zc.scan('mobilemouse', 'tcp', 'local.');
    setScanning(true);

    // Start the no-results timer
    noResultsTimerRef.current = setTimeout(() => {
      setDevices(prev => {
        if (prev.length === 0) {
          setShowEmpty(true);
        }
        return prev;
      });
      setScanning(false);
    }, NO_RESULTS_TIMEOUT_MS);
  }, []);

  useEffect(() => {
    startScan();

    return () => {
      clearNoResultsTimer();
      if (zeroconfRef.current) {
        try {
          zeroconfRef.current.stop();
          zeroconfRef.current.removeDeviceListeners();
        } catch (_) {}
      }
    };
  }, [startScan]);

  const handleRetry = () => {
    startScan();
  };

  const handleSelectDevice = device => {
    const params = { host: device.host, port: device.port, name: device.name };
    saveLastDevice(params);
    navigation.navigate('Controller', params);
  };

  const renderDevice = ({ item }) => (
    <TouchableOpacity
      style={styles.deviceCard}
      onPress={() => handleSelectDevice(item)}
      activeOpacity={0.7}
    >
      <View style={styles.deviceIconWrapper}>
        <Text style={styles.deviceIcon}>{'>'}</Text>
      </View>
      <View style={styles.deviceInfo}>
        <Text style={styles.deviceName}>{item.name}</Text>
        <Text style={styles.deviceAddress}>
          {item.host}:{item.port}
        </Text>
      </View>
      <Text style={styles.deviceArrow}>{'›'}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.scanBar}>
        {scanning ? (
          <ActivityIndicator
            size="small"
            color={colors.accent}
            style={styles.scanIndicator}
          />
        ) : (
          <View style={[styles.scanDot, showEmpty && styles.scanDotIdle]} />
        )}
        <Text style={styles.scanLabel}>
          {scanning ? 'Scanning for devices...' : 'Scan complete'}
        </Text>
      </View>

      <FlatList
        data={devices}
        keyExtractor={item => item.id}
        renderItem={renderDevice}
        contentContainerStyle={
          devices.length === 0
            ? styles.emptyListContent
            : styles.listContent
        }
        onRefresh={handleRetry}
        refreshing={scanning}
        ListEmptyComponent={
          !scanning ? (
            <View style={styles.emptyState}>
              {showEmpty && (
                <>
                  <Text style={styles.emptyTitle}>No devices found</Text>
                  <Text style={styles.emptySubtitle}>
                    Make sure the Mobile Mouse server is running on your
                    computer and both devices are on the same network.
                  </Text>
                  <TouchableOpacity
                    style={styles.retryButton}
                    onPress={handleRetry}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.retryButtonText}>Retry</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  scanBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  scanIndicator: {
    marginRight: 10,
  },
  scanDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.ok,
    marginRight: 10,
  },
  scanDotIdle: {
    backgroundColor: colors.textMuted,
  },
  scanLabel: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  emptyListContent: {
    flex: 1,
    padding: 16,
  },
  deviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
  },
  deviceIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.accentGlow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  deviceIcon: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '700',
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  deviceAddress: {
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  deviceArrow: {
    color: colors.textMuted,
    fontSize: 22,
    lineHeight: 22,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 10,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 28,
  },
  retryButton: {
    backgroundColor: colors.accent,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});
