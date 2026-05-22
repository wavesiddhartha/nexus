import React, { useEffect, useRef } from 'react';
import { Text, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, withDelay, runOnJS,
} from 'react-native-reanimated';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';

const { width } = Dimensions.get('window');

export type ToastType = 'success' | 'error' | 'info';

interface ToastProps {
  message: string;
  type?: ToastType;
  duration?: number;
  onDismiss: () => void;
}

export function Toast({ message, type = 'info', duration = 3000, onDismiss }: ToastProps) {
  const { colors } = useTheme();
  
  const ICONS = {
    success: { Icon: CheckCircle, color: colors.success, bg: colors.successLight },
    error:   { Icon: AlertCircle, color: colors.error,   bg: colors.errorLight },
    info:    { Icon: Info,        color: colors.primary,  bg: colors.primaryLight },
  };

  const translateY = useSharedValue(-80);
  const opacity = useSharedValue(0);
  const { Icon, color, bg } = ICONS[type];

  useEffect(() => {
    translateY.value = withSpring(0, { damping: 14 });
    opacity.value = withTiming(1, { duration: 200 });
    const timer = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 250 });
      translateY.value = withTiming(-80, { duration: 250 }, () => runOnJS(onDismiss)());
    }, duration);
    return () => clearTimeout(timer);
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.toast, { backgroundColor: bg }, style]}>
      <Icon size={18} color={color} />
      <Text style={[styles.message, { color }]}>{message}</Text>
    </Animated.View>
  );
}

// Simple store for showing toasts
let toastCallback: ((msg: string, type: ToastType) => void) | null = null;

export function registerToastCallback(cb: (msg: string, type: ToastType) => void) {
  toastCallback = cb;
}

export function showToast(message: string, type: ToastType = 'info') {
  toastCallback?.(message, type);
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
    zIndex: 9999,
  },
  message: { flex: 1, fontSize: 14, fontWeight: '600' },
});
