import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/http';
import { signInWithDevEmail, signInWithMicrosoftIdToken } from '@/api/session';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { FloatingPill, Radius, Spacing } from '@/constants/theme';
import { useSession } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';

WebBrowser.maybeCompleteAuthSession();

/** The CTA is white with black type in both palettes, like the Google button. */
const BUTTON_BACKGROUND = '#FFFFFF';
const BUTTON_TEXT = '#000000';

const DEV_EMAIL = process.env.EXPO_PUBLIC_DEV_EMAIL ?? 'demo@voxbci.app';
const MS_TENANT_ID = process.env.EXPO_PUBLIC_MS_TENANT_ID ?? '';
const MS_CLIENT_ID = process.env.EXPO_PUBLIC_MS_CLIENT_ID ?? '';
const MICROSOFT_LOGO = require('../../assets/images/microsoft-logo.png');

const discovery = MS_TENANT_ID
  ? {
      authorizationEndpoint: `https://login.microsoftonline.com/${MS_TENANT_ID}/oauth2/v2.0/authorize`,
      tokenEndpoint: `https://login.microsoftonline.com/${MS_TENANT_ID}/oauth2/v2.0/token`,
    }
  : null;

export default function AuthScreen() {
  const theme = useTheme();
  const session = useSession();
  const fade = useRef(new Animated.Value(0)).current;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [fade]);

  const redirectUri = AuthSession.makeRedirectUri(
    Platform.OS === 'web' ? { path: 'auth' } : undefined,
  );

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: MS_CLIENT_ID,
      scopes: ['openid', 'profile', 'email'],
      redirectUri,
      responseType: AuthSession.ResponseType.IdToken,
      extraParams: { nonce: 'voxbci-nonce' },
    },
    discovery,
  );

  useEffect(() => {
    if (session.status === 'authenticated') router.replace('/telemetry');
  }, [session.status]);

  useEffect(() => {
    const idToken =
      response?.type === 'success'
        ? response.params.id_token ?? response.authentication?.idToken
        : null;

    if (!idToken) {
      if (response?.type === 'error') {
        setError(response.params.error_description ?? 'Microsoft sign-in failed.');
        setBusy(false);
      }
      if (response?.type === 'dismiss' || response?.type === 'cancel') {
        setBusy(false);
      }
      return;
    }

    void (async () => {
      try {
        setBusy(true);
        setError(null);
        await signInWithMicrosoftIdToken(idToken);
        router.replace('/telemetry');
      } catch (cause) {
        setError(
          cause instanceof ApiError
            ? cause.isOffline
              ? 'Cannot reach the API. Check Backend/.'
              : cause.message
            : 'Microsoft sign-in failed. Please try again.',
        );
      } finally {
        setBusy(false);
      }
    })();
  }, [response]);

  const onMicrosoft = async () => {
    if (busy) return;
    if (!MS_CLIENT_ID || !MS_TENANT_ID) {
      setError('Microsoft sign-in is not configured (missing EXPO_PUBLIC_MS_* env vars).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await promptAsync(Platform.OS === 'web' ? { windowFeatures: { popup: true } } : undefined);
    } catch {
      setError('Could not open Microsoft sign-in.');
      setBusy(false);
    }
  };

  const onDevContinue = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await signInWithDevEmail(DEV_EMAIL);
      router.replace('/telemetry');
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.isOffline
            ? 'Cannot reach the local API. Run `npm run dev` in Backend/.'
            : cause.message
          : 'Sign-in failed. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const microsoftReady = !!request && !!MS_CLIENT_ID && !!MS_TENANT_ID;

  return (
    <ThemedView style={styles.container}>
      <Animated.View style={[styles.container, { opacity: fade }]}>
        <View pointerEvents="none" style={[styles.bottomHalf, { backgroundColor: theme.secondary }]} />

        <View style={styles.bottomArea}>
        <ThemedText themeColor="textSecondary" style={styles.subtitle}>
          {error ?? 'Sign in to continue'}
        </ThemedText>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy, disabled: busy || !microsoftReady }}
          disabled={busy || !microsoftReady}
          onPress={onMicrosoft}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: BUTTON_BACKGROUND, opacity: pressed || busy || !microsoftReady ? 0.8 : 1 },
          ]}>
          <View style={styles.buttonContent}>
            <Image source={MICROSOFT_LOGO} style={styles.microsoftLogo} resizeMode="contain" />
            <ThemedText style={[styles.buttonLabel, { color: BUTTON_TEXT }]}>
              {busy ? 'Signing in…' : 'Continue with Microsoft'}
            </ThemedText>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onDevContinue}
          style={({ pressed }) => [styles.devButton, { opacity: pressed || busy ? 0.6 : 1 }]}>
          <ThemedText type="small" themeColor="textSecondary">
            Use dev login
          </ThemedText>
        </Pressable>
      </View>
      </Animated.View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  subtitle: {
    textAlign: 'center',
  },
  bottomHalf: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bottomArea: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    width: FloatingPill.width,
    maxWidth: FloatingPill.maxWidth,
    marginHorizontal: 'auto',
    paddingBottom: FloatingPill.inset,
    alignItems: 'center',
    gap: Spacing.two,
  },
  button: {
    width: '100%',
    height: FloatingPill.height,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  microsoftLogo: {
    width: 20,
    height: 20,
  },
  buttonLabel: {
    fontWeight: '600',
  },
  devButton: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
  },
});
