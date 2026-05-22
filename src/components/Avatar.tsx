import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  color?: string;
  showOnline?: boolean;
  style?: ViewStyle;
}

const SIZES = {
  sm: 40,
  md: 50,
  lg: 64,
  xl: 88,
};

const FONT_SIZES = {
  sm: 15,
  md: 18,
  lg: 24,
  xl: 32,
};

const DOT_SIZES = {
  sm: 10,
  md: 12,
  lg: 14,
  xl: 16,
};

export default function Avatar({ name, size = 'md', color, showOnline = false, style }: AvatarProps) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  
  const dim = SIZES[size];
  const fontSize = FONT_SIZES[size];
  const dotSize = DOT_SIZES[size];
  const initial = name.charAt(0).toUpperCase();
  const bg = color ?? colors.primary;

  return (
    <View style={[styles.wrapper, style]}>
      <View style={[
        styles.circle,
        { width: dim, height: dim, borderRadius: dim / 2, backgroundColor: bg },
      ]}>
        <Text style={[styles.initial, { fontSize }]}>{initial}</Text>
      </View>
      {showOnline && (
        <View style={[
          styles.onlineDot,
          { width: dotSize, height: dotSize, borderRadius: dotSize / 2 },
        ]} />
      )}
    </View>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  wrapper: { position: 'relative' },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: colors.white,
    fontWeight: '700',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    backgroundColor: colors.online,
    borderWidth: 2,
    borderColor: colors.background,
  },
});
