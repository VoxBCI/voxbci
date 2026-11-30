import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { EegChart } from '@/components/eeg-chart';
import { HeadsetViewer, preloadHeadsetViewer } from '@/components/headset-viewer';
import { OutlinedView } from '@/components/outlined-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  CardLayout,
  FloatingPill,
  Fonts,
  MaxContentWidth,
  Radius,
  Spacing,
  StrokeWidth,
} from '@/constants/theme';
import { useTheme, useThemeScheme } from '@/hooks/use-theme';


type IntentReading = {
  id: string;
  intent: string;
  timestamp: string;
  confidence: number;
};

const DUMMY_READINGS: IntentReading[] = [
  { id: '1', intent: 'Attempted movement', timestamp: 'Today · 14:32:18', confidence: 0.94 },
  { id: '2', intent: 'Need food', timestamp: 'Today · 14:31:42', confidence: 0.91 },
  { id: '3', intent: 'Need restroom', timestamp: 'Today · 14:30:55', confidence: 0.88 },
  { id: '4', intent: 'Need water', timestamp: 'Today · 14:29:10', confidence: 0.93 },
  { id: '5', intent: 'Call caregiver', timestamp: 'Today · 14:27:36', confidence: 0.96 },
  { id: '6', intent: 'Feeling discomfort', timestamp: 'Today · 14:25:04', confidence: 0.84 },
  { id: '7', intent: 'Yes', timestamp: 'Today · 14:23:51', confidence: 0.97 },
  { id: '8', intent: 'No', timestamp: 'Today · 14:22:19', confidence: 0.95 },
  { id: '9', intent: 'Attempted movement', timestamp: 'Today · 14:20:48', confidence: 0.89 },
  { id: '10', intent: 'Need repositioning', timestamp: 'Today · 14:18:07', confidence: 0.86 },
];

const CONNECTED_BATTERY_PERCENT = 40;

/** Only warns at low battery: orange-red at 15% or lower. */
function batteryColor(percent: number, normalColor: string) {
  return percent <= 15 ? '#E5534B' : normalColor;
}





function LoadingCard({
  state,
  devices,
  connectedDevice,
  connectedExpanded,
  onConnect,
  onToggleConnected,
  onDisconnect,
  expansion,
}: {
  state: TelemetryState;
  devices: HeadsetDevice[];
  connectedDevice: HeadsetDevice | null;
  /** Whether the connected card is open at four times its compact height. */
  connectedExpanded: boolean;
  onConnect: (device: HeadsetDevice) => void;
  onToggleConnected: () => void;
  onDisconnect: () => void;
  /** Animated extra height of the expanded state, shared with the screen. */
  expansion: Animated.Value;
}) {
  const theme = useTheme();
  const scheme = useThemeScheme();


  const foregroundColor = theme.text;
  const secondaryColor = theme.textSecondary;
  const accentColor = scheme === 'dark' ? '#4DA3FF' : theme.accent;

  const cardStyle = [
    styles.card,
    styles.animatedCard,
    {
      height: Animated.add(BASE_CARD_MIN_HEIGHT, expansion),
      backgroundColor: theme.secondary,
      borderColor: theme.secondary,
      borderRadius: 50,
    },
  ];

  if (state === 'discovered' && devices.length > 0) {
    return (
      <Animated.View style={[...cardStyle, styles.discoveredCard, { height: 'auto', borderRadius: 20 }]}>
        <ScrollView
          style={styles.deviceListWrap}
          contentContainerStyle={styles.deviceListContent}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled>
          {devices.map((device) => (
            <View key={device.id} style={styles.deviceRow}>
              <View style={styles.deviceInfo}>
                <ThemedText type="smallBold" style={{ color: theme.text }} numberOfLines={1}>
                  {device.name}
                </ThemedText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Connect to ${device.name}`}
                onPress={() => onConnect(device)}
                style={({ pressed }) => [
                  styles.connectButton,
                  { borderColor: theme.text, opacity: pressed ? 0.85 : 1 },
                ]}>
                <ThemedText type="smallBold" style={{ color: theme.text }}>
                  Connect
                </ThemedText>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      </Animated.View>
    );
  }

  if (state === 'streaming' && connectedExpanded) {
    return (
      <Animated.View
        style={[
          styles.animatedCard,
          styles.connectedExpandedShell,
          {
            height: Animated.add(BASE_CARD_MIN_HEIGHT, expansion),
            backgroundColor: theme.secondary,
            borderColor: theme.secondary,
          },
        ]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="auto">
          <HeadsetViewer fill />
        </View>

        <View style={styles.connectedOverlay} pointerEvents="box-none">
          <View style={[styles.connectedHeader, styles.connectedHeaderCentered]}>
            <View style={[styles.connectedHeaderLeft, styles.connectedHeaderLeftCentered]}>
              <ThemedText
                type="smallBold"
                style={[styles.connectedName, { color: '#38BDF8' }]}
                numberOfLines={1}>
                {connectedDevice?.name ?? 'Connected headset'}
              </ThemedText>
              <ThemedText
                type="small"
                style={{ color: batteryColor(CONNECTED_BATTERY_PERCENT, secondaryColor) }}>
                {`: ${CONNECTED_BATTERY_PERCENT}%`}
              </ThemedText>
            </View>
          </View>

          <View style={styles.connectedOverlayBottom} pointerEvents="box-none">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Disconnect from ${connectedDevice?.name ?? 'headset'}`}
              onPress={onDisconnect}
              style={({ pressed }) => [
                styles.disconnectPill,
                {
                  backgroundColor: scheme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.45)',
                  opacity: pressed ? 0.7 : 1,
                },
              ]}>
              <ThemedText type="small" style={{ color: '#FFFFFF', fontWeight: '600' }}>
                Disconnect
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </Animated.View>
    );
  }

  const searching = state === 'searching';

  const content = (
    <>
      <View style={[styles.cardMain, state === 'streaming' && styles.cardMainCentered]}>
        <View style={[styles.statusLine, state === 'streaming' && styles.statusLineCentered]}>
          {searching ? (
            <ThemedText type="smallBold" style={{ color: foregroundColor }}>
              Searching for headset
            </ThemedText>
          ) : (
            <>
              <ThemedText
                type="smallBold"
                style={[styles.connectedName, { color: '#38BDF8' }]}
                numberOfLines={1}>
                {connectedDevice?.name ?? 'Connected headset'}
              </ThemedText>
              <ThemedText type="small" style={{ color: batteryColor(CONNECTED_BATTERY_PERCENT, secondaryColor) }}>
                {`: ${CONNECTED_BATTERY_PERCENT}%`}
              </ThemedText>
            </>
          )}
        </View>
      </View>
      {searching ? (
        <View style={styles.cardSide}>
          <ActivityIndicator size="small" color={secondaryColor} />
        </View>
      ) : null}
    </>
  );

  if (state === 'streaming') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Expand connection details"
        onPress={onToggleConnected}
        style={({ pressed }) => [{ opacity: pressed ? 0.96 : 1 }]}>
        <Animated.View style={cardStyle}>{content}</Animated.View>
      </Pressable>
    );
  }

  return <Animated.View style={cardStyle}>{content}</Animated.View>;
}

function hexToRgba(hex: string, alpha: number) {
  const normalized = hex.replace('#', '');
  const value = normalized.length === 3
    ? normalized.split('').map((c) => c + c).join('')
    : normalized;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function ReadingCard({ item, index }: { item: IntentReading; index: number }) {
  const theme = useTheme();
  const alpha = Math.max(0.2, 1 - index * 0.1);

  return (
    <OutlinedView
      style={[
        styles.card,
        { backgroundColor: hexToRgba(theme.secondary, alpha), borderColor: 'transparent' },
      ]}>
      <View style={styles.cardMain}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {item.intent}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {item.timestamp}
        </ThemedText>
      </View>
    </OutlinedView>
  );
}

type TelemetryState = 'searching' | 'discovered' | 'streaming';

type HeadsetDevice = { id: string; name: string };

const DUMMY_HEADSETS: HeadsetDevice[] = [
  { id: 'VB-A1F3', name: 'VoxBCI Neuroband' },
  { id: 'VB-B7C2', name: 'VoxBCI Neuroband Pro' },
  { id: 'VB-C4D8', name: 'VoxBCI Lite' },
  { id: 'VB-D9E1', name: 'VoxBCI Neuroband X' },
  { id: 'VB-E2F6', name: 'VoxBCI Air' },
];

const BASE_CARD_MIN_HEIGHT = FloatingPill.height;
const EXPANDED_CARD_MIN_HEIGHT = 320;

/** Distance from the viewport bottom to the status bar's bottom edge. */
const FLOATING_STATUS_BOTTOM = FloatingPill.inset + FloatingPill.height + Spacing.two;

/** Shared duration of the card resize and fill fade. */
const CARD_ANIMATION_MS = 300;

export default function TelemetryScreen() {
  const listData = useMemo(() => DUMMY_READINGS, []);

  const [telemetryState, setTelemetryState] = useState<TelemetryState>('searching');
  const [discoveredHeadsets, setDiscoveredHeadsets] = useState<HeadsetDevice[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<HeadsetDevice | null>(null);
  const [connectedExpanded, setConnectedExpanded] = useState(false);
  /** Animated height the lower half gains while the headset list is open. */
  const [expansion] = useState(() => new Animated.Value(0));
  const { height: viewportHeight } = useWindowDimensions();
  /** Lifts the expanded card so its middle sits at 50vh. */
  const [statusLift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (telemetryState !== 'searching') return;
    const id = setTimeout(() => {
      setDiscoveredHeadsets(DUMMY_HEADSETS);
      setTelemetryState('discovered');
    }, 5000);
    return () => clearTimeout(id);
  }, [telemetryState]);

  useEffect(() => {
    // Warm the 13 MB mesh while the user reads the compact connected card, so
    // opening it can start the dolly-in immediately.
    if (telemetryState === 'streaming') preloadHeadsetViewer();
  }, [telemetryState]);

  const onConnect = (device: HeadsetDevice) => {
    setConnectedDevice(device);
    setConnectedExpanded(false);
    setTelemetryState('streaming');
  };

  const onToggleConnected = () => {
    setConnectedExpanded((current) => !current);
  };

  const onDisconnect = () => {
    setConnectedExpanded(false);
    setConnectedDevice(null);
    setDiscoveredHeadsets([]);
    setTelemetryState('searching');
  };

  /**
   * How much taller the status card gets when the headset list or the connected
   * details open. The lower half absorbs that extra height and lifts by half of
   * it, so the card and logs stay centred instead of sinking downwards.
   */
  const targetExpansion =
    telemetryState === 'streaming' && connectedExpanded
      ? EXPANDED_CARD_MIN_HEIGHT - BASE_CARD_MIN_HEIGHT
      : 0;

  useEffect(() => {
    Animated.timing(expansion, {
      toValue: targetExpansion,
      duration: CARD_ANIMATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
      isInteraction: false,
    }).start();
  }, [expansion, targetExpansion]);

  // The discovered list wraps its content, so measure it instead of guessing.
  const [discoveredHeight, setDiscoveredHeight] = useState(0);
  const barExpanded =
    telemetryState === 'discovered' || (telemetryState === 'streaming' && connectedExpanded);
  const expandedHeight =
    telemetryState === 'streaming' && connectedExpanded
      ? EXPANDED_CARD_MIN_HEIGHT
      : telemetryState === 'discovered'
        ? discoveredHeight
        : 0;

  useEffect(() => {
    // The card's centre starts at viewportBottom - statusBottom - height/2.
    // Lift by the difference so the middle sits at 50vh.
    const lift =
      barExpanded && expandedHeight > 0
        ? FLOATING_STATUS_BOTTOM + expandedHeight / 2 - viewportHeight / 2
        : 0;

    Animated.timing(statusLift, {
      toValue: lift,
      duration: CARD_ANIMATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }, [barExpanded, expandedHeight, statusLift, viewportHeight]);

  const contentOpacity = useRef(new Animated.Value(1)).current;
  const dimmed = barExpanded || telemetryState === 'searching';

  useEffect(() => {
    Animated.timing(contentOpacity, {
      toValue: dimmed ? 0.25 : 1,
      duration: CARD_ANIMATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }, [contentOpacity, dimmed]);



  return (
    <ThemedView style={styles.screen}>
      <Animated.View style={[styles.topHalf, { opacity: contentOpacity }]}>
        <View style={styles.chartContent}>
          <EegChart streaming={telemetryState === 'streaming'} />
        </View>
      </Animated.View>

      <Animated.View style={[styles.bottomHalf, { opacity: contentOpacity }]}>
        <FlatList
          data={listData}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => <ReadingCard item={item} index={index} />}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      </Animated.View>

      {connectedExpanded ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close connection details"
          onPress={() => setConnectedExpanded(false)}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      <Animated.View
        style={[styles.floatingStatus, { transform: [{ translateY: statusLift }] }]}
        pointerEvents="box-none"
        onLayout={(event) => {
          if (telemetryState !== 'discovered') return;
          const next = event.nativeEvent.layout.height;
          setDiscoveredHeight((current) => (Math.abs(current - next) < 0.5 ? current : next));
        }}>
        <LoadingCard
          state={telemetryState}
          devices={discoveredHeadsets}
          connectedDevice={connectedDevice}
          connectedExpanded={connectedExpanded}
          onConnect={onConnect}
          onToggleConnected={onToggleConnected}
          onDisconnect={onDisconnect}
          expansion={expansion}
        />
      </Animated.View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    position: 'relative',
    // The lower half grows past the bottom edge when the headset list appears.
    overflow: 'hidden',
  },
  topHalf: {
    height: '25%',
    minHeight: 0,
    justifyContent: 'center',
  },
  bottomHalf: {
    position: 'absolute',
    top: '25%',
    left: 0,
    right: 0,
    minHeight: 0,
  },
  chartContent: {
    flex: 1,
    width: '100vw' as any,
    maxWidth: '100vw' as any,
    alignSelf: 'center',
    paddingTop: Spacing.one,
    paddingHorizontal: 0,
    paddingBottom: Spacing.one,
    minHeight: 0,
    justifyContent: 'center',
  },
  listContent: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingTop: CardLayout.gutter,
    paddingHorizontal: CardLayout.gutter,
    paddingBottom: FloatingPill.inset + FloatingPill.height + Spacing.two + BASE_CARD_MIN_HEIGHT + Spacing.three,
    gap: CardLayout.gap,
  },
  floatingStatus: {
    position: 'absolute',
    bottom: FLOATING_STATUS_BOTTOM,
    left: 0,
    right: 0,
    width: FloatingPill.width,
    maxWidth: FloatingPill.maxWidth,
    marginHorizontal: 'auto',
  },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    borderRadius: Radius.md,
    padding: Spacing.three,
  },
  animatedCard: {
    borderWidth: StrokeWidth,
    // Clips the device list while the card grows back into its compact height.
    overflow: 'hidden',
  },
  discoveredCard: {
    flexDirection: 'column',
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    gap: Spacing.two,
  },
  deviceList: {
    flex: 1,
    minHeight: 0,
  },
  deviceListWrap: {
    flexGrow: 0,
  },
  deviceListContent: {
    gap: Spacing.two,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  connectButton: {
    height: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: 'transparent',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceInfo: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  cardMain: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  cardMainCentered: {
    alignItems: 'center',
  },
  cardSide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusLineCentered: {
    justifyContent: 'center',
  },
  connectedName: {
    flexShrink: 1,
  },
  connectedCard: {
    justifyContent: 'space-between',
  },
  connectedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  connectedHeaderCentered: {
    justifyContent: 'center',
  },
  connectedHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flex: 1,
    minWidth: 0,
  },
  connectedHeaderLeftCentered: {
    flex: 0,
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: 'auto',
    maxWidth: '100%',
    justifyContent: 'center',
  },
  connectedExpandedShell: {
    borderRadius: 20,
  },
  connectedOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 20,
  },
  connectedOverlayBottom: {
    alignItems: 'center',
  },
  disconnectPill: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  connectedBody: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    width: '100%',
  },
  connectedFooter: {
    gap: Spacing.two,
  },
  battery: {
    textAlign: 'center',
  },
  disconnectButton: {
    alignSelf: 'stretch',
  },
  terminal: {
    fontSize: 14,
    lineHeight: 20,
  },
});
