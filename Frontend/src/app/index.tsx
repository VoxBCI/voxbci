import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';

import { getSessionSnapshot, hydrateSession } from '@/api/session';
import { readOnboardingSeen } from '@/api/session-storage';
import { ThemedView } from '@/components/themed-view';
import { VoxLogo } from '@/components/vox-logo';

const SPLASH_DURATION_MS = 3000;
const LOGO_SIZE = 120;

export default function SplashRoute() {
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const [, , onboardingSeen] = await Promise.all([
        new Promise<void>((resolve) => setTimeout(resolve, SPLASH_DURATION_MS)),
        hydrateSession().catch(() => undefined),
        readOnboardingSeen().catch(() => false),
      ]);

      if (cancelled) return;

      const session = getSessionSnapshot();
      if (session.status === 'authenticated') {
        router.replace('/telemetry');
        return;
      }

      router.replace(onboardingSeen ? '/auth' : '/onboarding');
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <ThemedView style={styles.container}>
      <VoxLogo size={LOGO_SIZE} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
