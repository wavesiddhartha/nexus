import React from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import {
  Mic, MicOff, Volume2, VolumeX,
  Video, VideoOff, CameraOff, FlipHorizontal, PhoneOff,
} from 'lucide-react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeContext';
import { ActiveCall } from '../types';

interface Props {
  call: ActiveCall;
  onMute: () => void;
  onSpeaker: () => void;
  onCamera: () => void;
  onFlip: () => void;
  onEnd: () => void;
}

function ControlButton({
  icon: Icon,
  label,
  onPress,
  active = false,
  danger = false,
  size = 56,
}: {
  icon: any;
  label: string;
  onPress: () => void;
  active?: boolean;
  danger?: boolean;
  size?: number;
}) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={animStyle}>
      <TouchableOpacity
        style={[
          styles.ctrlBtn,
          { width: size, height: size, borderRadius: size / 2 },
          active && styles.ctrlActive,
          danger && styles.ctrlDanger,
        ]}
        onPress={() => {
          scale.value = withSpring(0.9, {}, () => { scale.value = withSpring(1); });
          onPress();
        }}
        activeOpacity={0.8}
      >
        <Icon
          size={size === 64 ? 28 : 22}
          color={active || danger ? colors.white : colors.textPrimary}
        />
      </TouchableOpacity>
      <Text style={[styles.ctrlLabel, active && { color: colors.primary }]}>{label}</Text>
    </Animated.View>
  );
}

export default function CallControls({ call, onMute, onSpeaker, onCamera, onFlip, onEnd }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <ControlButton icon={call.isMuted ? MicOff : Mic} label={call.isMuted ? 'Unmute' : 'Mute'} onPress={onMute} active={call.isMuted} />
        <ControlButton icon={PhoneOff} label="End" onPress={onEnd} danger size={64} />
        <ControlButton icon={call.isSpeaker ? Volume2 : VolumeX} label="Speaker" onPress={onSpeaker} active={call.isSpeaker} />
      </View>
      {call.type === 'video' && (
        <View style={[styles.row, { marginTop: 16 }]}>
          <ControlButton icon={call.isCameraOff ? CameraOff : Video} label={call.isCameraOff ? 'Camera Off' : 'Camera'} onPress={onCamera} active={call.isCameraOff} />
          <ControlButton icon={FlipHorizontal} label="Flip" onPress={onFlip} />
        </View>
      )}
    </View>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { paddingBottom: 8 },
  row: { flexDirection: 'row', gap: 24, justifyContent: 'center', alignItems: 'center' },
  ctrlBtn: {
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlActive: { backgroundColor: colors.primary },
  ctrlDanger: { backgroundColor: colors.callRed, width: 64, height: 64 },
  ctrlLabel: { textAlign: 'center', fontSize: 10, color: colors.textSecondary, marginTop: 6, fontWeight: '500' },
});
