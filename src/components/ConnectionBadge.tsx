import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CheckCircle, Clock, WifiOff, Wifi } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';

type State = 'connected' | 'connecting' | 'disconnected' | 'failed';

interface Props {
  state: State;
  compact?: boolean;
}

export default function ConnectionBadge({ state, compact = false }: Props) {
  const { colors } = useTheme();

  const CONFIG: Record<State, { label: string; bg: string; text: string; icon: any }> = {
    connected:    { label: 'Connected P2P', bg: colors.successLight, text: colors.successDark, icon: CheckCircle },
    connecting:   { label: 'Connecting...', bg: colors.primaryLight, text: colors.primaryDark, icon: Clock },
    disconnected: { label: 'Offline',       bg: colors.surfaceAlt,   text: colors.textSecondary, icon: WifiOff },
    failed:       { label: 'Failed',        bg: colors.errorLight,   text: colors.error,         icon: WifiOff },
  };

  const cfg = CONFIG[state];
  const Icon = cfg.icon;
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }, compact && styles.badgeCompact]}>
      <Icon size={compact ? 9 : 11} color={cfg.text} />
      {!compact && <Text style={[styles.label, { color: cfg.text }]}>{cfg.label}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  badgeCompact: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6 },
  label: { fontSize: 10, fontWeight: '600' },
});
