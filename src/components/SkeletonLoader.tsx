import React, { useEffect } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeContext';

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function SkeletonBlock({ width = '100%', height = 16, borderRadius = 6, style }: SkeletonProps) {
  const { colors } = useTheme();
  const opacity = useSharedValue(0.4);
  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(withTiming(1, { duration: 700 }), withTiming(0.4, { duration: 700 })),
      -1, false
    );
  }, []);
  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[
        styles.block,
        { width: width as any, height, borderRadius, backgroundColor: colors.border },
        animStyle,
        style,
      ]}
    />
  );
}

export function ContactCardSkeleton() {
  return (
    <View style={styles.contactRow}>
      <SkeletonBlock width={50} height={50} borderRadius={25} />
      <View style={styles.contactInfo}>
        <SkeletonBlock width="60%" height={14} />
        <SkeletonBlock width="85%" height={12} style={{ marginTop: 6 }} />
      </View>
      <SkeletonBlock width={32} height={12} borderRadius={4} />
    </View>
  );
}

export function MessageSkeleton({ sent = false }) {
  return (
    <View style={[styles.msgRow, sent ? styles.msgRowSent : styles.msgRowRecv]}>
      <SkeletonBlock width={sent ? '55%' : '65%'} height={38} borderRadius={16} />
    </View>
  );
}

const styles = StyleSheet.create({
  block: {},
  contactRow: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  contactInfo: { flex: 1, gap: 6 },
  msgRow: { paddingHorizontal: 12, paddingVertical: 4 },
  msgRowSent: { alignItems: 'flex-end' },
  msgRowRecv: { alignItems: 'flex-start' },
});
