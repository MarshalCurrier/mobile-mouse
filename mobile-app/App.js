import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as ScreenOrientation from 'expo-screen-orientation';

import DiscoveryScreen from './src/screens/DiscoveryScreen';
import ControllerScreen from './src/screens/ControllerScreen';
import MediaPlayerScreen from './src/screens/MediaPlayerScreen';
import PowerScreen from './src/screens/PowerScreen';
import PresentationScreen from './src/screens/PresentationScreen';
import GamepadScreen from './src/screens/GamepadScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import colors from './src/theme/colors';
import { getLastDevice } from './src/services/storage';
import { getSettings } from './src/services/settings';

const Stack = createNativeStackNavigator();

const AppDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bgBase,
    card: colors.bgSurface,
    border: colors.border,
    text: colors.textPrimary,
    primary: colors.accent,
    notification: colors.accent,
  },
};

export default function App() {
  const [initialRoute, setInitialRoute] = useState(null);
  const [initialParams, setInitialParams] = useState(null);

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  }, []);

  useEffect(() => {
    Promise.all([getLastDevice(), getSettings()]).then(([device, settings]) => {
      if (settings.autoConnect && device && device.host && device.port) {
        setInitialRoute('Controller');
        setInitialParams({ ...device, autoConnect: true });
      } else {
        setInitialRoute('Discovery');
      }
    });
  }, []);

  if (!initialRoute) {
    return (
      <SafeAreaProvider>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
    <SafeAreaProvider>
      <NavigationContainer theme={AppDarkTheme}>
        <Stack.Navigator
          initialRouteName={initialRoute}
          screenOptions={{
            headerStyle: { backgroundColor: colors.bgSurface },
            headerTintColor: colors.textPrimary,
            headerTitleStyle: { color: colors.textPrimary },
            contentStyle: { backgroundColor: colors.bgBase },
          }}
        >
          <Stack.Screen
            name="Discovery"
            component={DiscoveryScreen}
            options={{ title: 'Mobile Mouse' }}
          />
          <Stack.Screen
            name="Controller"
            component={ControllerScreen}
            initialParams={initialRoute === 'Controller' ? initialParams : undefined}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="MediaPlayer"
            component={MediaPlayerScreen}
            options={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="Power"
            component={PowerScreen}
            options={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="Presentation"
            component={PresentationScreen}
            options={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="Gamepad"
            component={GamepadScreen}
            options={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  loading: {
    flex: 1,
    backgroundColor: colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
