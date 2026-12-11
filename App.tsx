import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, spacing, typography } from './src/constants/theme';
import { AppNavigator } from './src/navigation/AppNavigator';
import { localDataStore } from './src/services/localDataStore';

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    localDataStore
      .hydrate()
      .catch(() => {
        localDataStore.storageNotice =
          localDataStore.storageNotice ??
          'Saved data could not be loaded. The built-in catalogue is being used.';
      })
      .finally(() => {
        if (active) {
          setReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <View style={styles.frame}>
          {ready ? (
            <AppNavigator />
          ) : (
            <View style={styles.boot}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.bootText}>Loading saved bookings and profile</Text>
            </View>
          )}
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#E7EEEA',
    alignItems: 'center',
  },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.background,
  },
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  bootText: {
    ...typography.caption,
    textAlign: 'center',
  },
});
