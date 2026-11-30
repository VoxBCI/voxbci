import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { writeOnboardingSeen } from '@/api/session-storage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { FloatingPill, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const PAGES = [
  {
    title: 'Welcome to VoxBCI',
    body: 'A brain-computer interface that helps turn neural intent into clear communication.',
  },
  {
    title: 'Real-time telemetry',
    body: 'Monitor EEG signals and device status live, with a clear view of what your headset is doing.',
  },
  {
    title: 'Connect and communicate',
    body: 'Pair your headset, track readings, and stay connected when it matters most.',
  },
];

export default function OnboardingScreen() {
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [mounted, setMounted] = useState(false);
  const width = mounted ? windowWidth : 0;
  const scrollRef = useRef<any>(null);
  const fade = useRef(new Animated.Value(1)).current;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const finishedRef = useRef(false);

  const finish = async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    await writeOnboardingSeen();
    Animated.timing(fade, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) router.replace('/auth');
    });
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width);
    const clamped = Math.max(0, Math.min(PAGES.length - 1, nextIndex));
    setIndex((prev) => (prev === clamped ? prev : clamped));
  };

  useEffect(() => {
    if (index !== PAGES.length - 1) return;
    const timer = setTimeout(() => {
      void finish();
    }, 1000);
    return () => clearTimeout(timer);
  }, [index]);

  return (
    <ThemedView style={styles.container}>
      <Animated.View style={[styles.container, { opacity: fade }]}>
        <View pointerEvents="none" style={[styles.bottomHalf, { backgroundColor: theme.secondary }]} />

        <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onMomentumScrollEnd={onScroll}
        scrollEventThrottle={16}>
        {PAGES.map((page) => (
          <View key={page.title} style={[styles.page, { width }]}>
            <View style={styles.copy}>
              <ThemedText type="title" style={styles.title}>
                {page.title}
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.body}>
                {page.body}
              </ThemedText>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {PAGES.map((page, i) => (
            <View
              key={page.title}
              style={[
                styles.dot,
                { backgroundColor: i === index ? theme.text : theme.secondary },
              ]}
            />
          ))}
        </View>
      </View>
      </Animated.View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bottomHalf: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    bottom: 0,
  },

  page: {
    flex: 1,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    gap: Spacing.five,
  },

  copy: {
    gap: Spacing.two,
  },
  title: {
    textAlign: 'center',
  },
  body: {
    textAlign: 'center',
    lineHeight: 22,
  },
  footer: {
    paddingHorizontal: Spacing.three,
    paddingBottom: FloatingPill.inset,
    gap: Spacing.three,
    alignItems: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
