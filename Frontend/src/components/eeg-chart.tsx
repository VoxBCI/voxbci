import { usePathname } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';

import { Fonts } from '@/constants/theme';
import {
  buildEegFrame,
  buildFlatEegFrame,
  EEG_CHANNELS,
  EEG_SAMPLE_RATE,
  EEG_WINDOW_SECONDS,
  type EegTrace,
} from '@/data/eeg';
import { useThemeScheme } from '@/hooks/use-theme';

const ROW_HEIGHT = 28;
const TOP_PADDING = 4;
const AXIS_HEIGHT = 14;
/** Fits channel labels. */
const GUTTER = 52;
const RIGHT_PADDING = 4;

/**
 * The card follows the component-surface rule: the page colour fills it and the
 * raised-surface colour (`Colors[scheme].secondary`) outlines it, so it sits
 * flush with the page and is defined by its stroke.
 */
const PALETTES = {
  light: {
    background: '#FFFFFF',
    border: '#D9E1F8',
    grid: 'rgba(0, 37, 76, 0.14)',
    midline: 'rgba(0, 37, 76, 0.07)',
    muted: 'rgba(0, 37, 76, 0.55)',
    /** Darker channel inks so the labels stay legible on the pale surface. */
    labelInk: {
      'CH 01': '#0284C7',
      'CH 02': '#0284C7',
      'CH 03': '#0284C7',
      'CH 04': '#0284C7',
      'CH 05': '#0284C7',
    } as Record<string, string>,
  },
  dark: {
    background: '#000000',
    border: '#262626',
    grid: 'rgba(148, 163, 184, 0.13)',
    midline: 'rgba(148, 163, 184, 0.07)',
    muted: 'rgba(226, 232, 240, 0.55)',
    /** On navy the trace colours already read well. */
    labelInk: {} as Record<string, string>,
  },
} as const;

type Palette = (typeof PALETTES)[keyof typeof PALETTES];

const MONO = Fonts.mono;

const PLOT_HEIGHT = ROW_HEIGHT * EEG_CHANNELS.length;
const SVG_HEIGHT = TOP_PADDING + PLOT_HEIGHT + AXIS_HEIGHT;

/** Straight line segments - real EEG traces aren't smoothed curves. */
function tracePath(
  samples: number[],
  width: number,
  centerY: number,
  halfHeight: number,
  range: number,
) {
  const step = width / (samples.length - 1);
  let d = '';

  for (let i = 0; i < samples.length; i += 1) {
    const x = i * step;
    const y = centerY - (samples[i] / range) * halfHeight;
    d += `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)} `;
  }

  return d;
}

function TimeAxis({
  width,
  palette,
  windowSeconds,
}: {
  width: number;
  palette: Palette;
  windowSeconds: number;
}) {
  const { ticks, labels } = useMemo(() => {
    const tickStep = windowSeconds <= 0.5 ? 0.05 : windowSeconds <= 1 ? 0.1 : 0.5;
    const labelStep = windowSeconds <= 0.5 ? 0.1 : windowSeconds <= 1 ? 0.5 : 1;
    const tickList: number[] = [];
    const labelList: { x: number; text: string; anchor: 'start' | 'middle' | 'end' }[] = [];
    const steps = Math.round(windowSeconds / tickStep);

    for (let i = 0; i <= steps; i += 1) {
      const second = Number((i * tickStep).toFixed(10));
      const x = (second / windowSeconds) * width;
      tickList.push(x);

      const isLabel = Math.abs(second / labelStep - Math.round(second / labelStep)) < 1e-6;
      if (isLabel) {
        const text = Number.isInteger(second) ? `${second}` : second.toFixed(1);
        if (text === '0' || text === '0.5') continue;
        labelList.push({
          x,
          text,
          anchor: i === 0 ? 'start' : i === steps ? 'end' : 'middle',
        });
      }
    }

    return { ticks: tickList, labels: labelList };
  }, [width, windowSeconds]);

  const baseline = TOP_PADDING + PLOT_HEIGHT;

  return (
    <G>
      {ticks.map((x) => (
        <Line
          key={`tick-${x}`}
          x1={x}
          x2={x}
          y1={baseline}
          y2={baseline + 3}
          stroke={palette.grid}
          strokeWidth={1}
        />
      ))}
      {labels.map((label) => (
        <SvgText
          key={`label-${label.text}`}
          x={label.x}
          y={baseline + 12}
          fill={palette.muted}
          fontFamily={MONO}
          fontSize={8}
          textAnchor={label.anchor}>
          {label.text}
        </SvgText>
      ))}
    </G>
  );
}

function Trace({ trace, row, width }: { trace: EegTrace; row: number; width: number }) {
  const { channel, samples } = trace;
  const halfHeight = (ROW_HEIGHT - 10) / 2;
  const centerY = TOP_PADDING + row * ROW_HEIGHT + ROW_HEIGHT / 2;
  const path = tracePath(samples, width, centerY, halfHeight, channel.range);

  return (
    <G>
      <Path
        d={path}
        fill="none"
        stroke={channel.color}
        strokeWidth={1}
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
    </G>
  );
}

export function EegChart({ streaming = false }: { streaming?: boolean }) {
  const pathname = usePathname();
  const onTelemetry = pathname === '/telemetry';
  const active = onTelemetry && streaming;
  const palette = PALETTES[useThemeScheme()];
  const { width: viewportWidth } = useWindowDimensions();
  const [elapsed, setElapsed] = useState(0);
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [windowSeconds, setWindowSeconds] = useState(EEG_WINDOW_SECONDS);
  const plotRef = useRef<View | null>(null);
  const pinchDist = useRef<number | null>(null);

  const clampWindow = (value: number) => Math.min(2, Math.max(0.1, value));

  useEffect(() => {
    const node = plotRef.current as any;
    if (!node?.addEventListener) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY;
      setWindowSeconds((current) => clampWindow(current * (delta > 0 ? 1.1 : 0.9)));
    };

    const getDist = (touches: TouchList) => {
      if (touches.length < 2) return null;
      const dx = touches[0].pageX - touches[1].pageX;
      const dy = touches[0].pageY - touches[1].pageY;
      return Math.sqrt(dx * dx + dy * dy);
    };

    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length < 2) return;
      event.preventDefault();
      const dist = getDist(event.touches);
      if (dist == null) return;
      if (pinchDist.current == null) {
        pinchDist.current = dist;
        return;
      }
      const ratio = dist / pinchDist.current;
      pinchDist.current = dist;
      // pinch out (fingers apart) => zoom in => smaller time window
      setWindowSeconds((current) => clampWindow(current / ratio));
    };

    const onTouchEnd = () => {
      pinchDist.current = null;
    };

    node.addEventListener('wheel', onWheel, { passive: false });
    node.addEventListener('touchmove', onTouchMove, { passive: false });
    node.addEventListener('touchend', onTouchEnd);
    node.addEventListener('touchcancel', onTouchEnd);
    return () => {
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('touchmove', onTouchMove);
      node.removeEventListener('touchend', onTouchEnd);
      node.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  useEffect(() => {
    if (!active) return;

    const id = setInterval(() => {
      setElapsed((value) => value + 0.015);
    }, 100);

    return () => clearInterval(id);
  }, [active]);

  const frame = useMemo(
    () => (streaming ? buildEegFrame(elapsed, windowSeconds) : buildFlatEegFrame(windowSeconds)),
    [elapsed, streaming, windowSeconds],
  );

  // `onLayout` is unreliable during web hydration, so derive a width from the
  // viewport and let the measured value refine it once the plot actually lays out.
  const estimatedCardWidth = Math.max(viewportWidth > 0 ? viewportWidth : 320, 240);
  const estimatedPlotWidth = Math.max(
    140,
    estimatedCardWidth - GUTTER - RIGHT_PADDING,
  );
  const plotWidth =
    measuredWidth > 0
      ? Math.max(140, measuredWidth - GUTTER - RIGHT_PADDING)
      : estimatedPlotWidth;
  const svgWidth = plotWidth + GUTTER + RIGHT_PADDING;

  const onLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setMeasuredWidth((current) => (Math.abs(current - next) < 0.5 ? current : next));
  };

  return (
    <View
      accessible
      accessibilityLabel={
        streaming
          ? `Five simulated EEG channels on a ${EEG_WINDOW_SECONDS} second rolling window, sampled at ${EEG_SAMPLE_RATE} hertz.`
          : 'EEG telemetry idle with flat baseline traces.'
      }
      style={[
        styles.card,
        { backgroundColor: palette.background, opacity: streaming ? 1 : 0.5 },
      ]}>
      <View ref={plotRef as any} onLayout={onLayout} style={styles.plotArea}>
        <Svg width="100%" height={SVG_HEIGHT} viewBox={`0 0 ${svgWidth} ${SVG_HEIGHT}`}>
          {EEG_CHANNELS.map((channel, row) => {
            const top = TOP_PADDING + row * ROW_HEIGHT;
            return (
              <G key={`row-${channel.id}`}>
                <Line
                  x1={GUTTER}
                  x2={svgWidth - RIGHT_PADDING}
                  y1={top + ROW_HEIGHT / 2}
                  y2={top + ROW_HEIGHT / 2}
                  stroke={palette.midline}
                  strokeWidth={1}
                  strokeDasharray={[2, 6]}
                />
                <SvgText
                  x={8}
                  y={top + ROW_HEIGHT / 2 + 4}
                  fill={palette.labelInk[channel.id] ?? channel.color}
                  fontFamily={MONO}
                  fontSize={11}
                  fontWeight="700"
                  opacity={0.5}
                  textAnchor="start">
                  {channel.id}
                </SvgText>
              </G>
            );
          })}

          <G transform={`translate(${GUTTER}, 0)`}>
            {frame.map((trace, row) => (
              <Trace key={trace.channel.id} trace={trace} row={row} width={plotWidth} />
            ))}
            <TimeAxis width={plotWidth} palette={palette} windowSeconds={windowSeconds} />
          </G>
        </Svg>
      </View>


    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: 0,
    paddingVertical: 6,
    paddingHorizontal: 0,
    gap: 2,
  },
  plotArea: {
    width: '100%',
    minHeight: SVG_HEIGHT,
    touchAction: 'none',
  } as any,

});
