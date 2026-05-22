import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Phone, PhoneOff } from 'lucide-react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, FadeIn,
} from 'react-native-reanimated';
import { useCallStore } from '../store/callStore';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';

function PulseRing() {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.6);
  useEffect(() => {
    scale.value = withRepeat(withSequence(withTiming(1.4, { duration: 800 }), withTiming(1, { duration: 800 })), -1, false);
    opacity.value = withRepeat(withSequence(withTiming(0, { duration: 800 }), withTiming(0.6, { duration: 800 })), -1, false);
  }, []);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));
  return <Animated.View style={[styles.pulseRing, style]} />;
}

export default function IncomingCallScreen() {
  const navigation = useNavigation<any>();
  const { incomingCall, acceptCall, declineCall } = useCallStore();
  const { colors } = useTheme();
  const styles = getStyles(colors);

  useEffect(() => {
    if (!incomingCall) navigation.goBack();
  }, [incomingCall]);

  if (!incomingCall) return null;

  const handleAccept = () => {
    acceptCall();
    navigation.replace('Call');
  };
  const handleDecline = () => {
    declineCall();
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Animated.View entering={FadeIn} style={styles.inner}>
        <View style={styles.topSection}>
          <Text style={styles.callTypeLabel}>
            {incomingCall.type === 'video' ? 'Incoming Video Call' : 'Incoming Voice Call'} · NEXUS Encrypted
          </Text>
          <Avatar name={incomingCall.peerName} size="xl" color={incomingCall.peerAvatarColor} style={{ marginTop: 16 }} />
          <Text style={styles.peerName}>{incomingCall.peerName}</Text>
          <View style={styles.p2pBadge}>
            <Text style={styles.p2pText}>P2P Direct · End-to-End Encrypted</Text>
          </View>
        </View>

        <View style={styles.actions}>
          <View style={styles.actionItem}>
            <TouchableOpacity style={styles.declineBtn} onPress={handleDecline}>
              <PhoneOff size={30} color={colors.white} />
            </TouchableOpacity>
            <Text style={styles.actionLabel}>Decline</Text>
          </View>
          <View style={styles.actionItem}>
            <View style={styles.acceptWrap}>
              <PulseRing />
              <TouchableOpacity style={styles.acceptBtn} onPress={handleAccept}>
                <Phone size={30} color={colors.white} />
              </TouchableOpacity>
            </View>
            <Text style={styles.actionLabel}>Accept</Text>
          </View>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 60, paddingHorizontal: 32 },
  topSection: { alignItems: 'center', gap: 12 },
  callTypeLabel: { fontSize: 14, color: colors.textSecondary, fontWeight: '500' },
  peerName: { fontSize: 28, fontWeight: '700', color: colors.textPrimary, marginTop: 12 },
  p2pBadge: { backgroundColor: colors.primaryLight, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6 },
  p2pText: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  actions: { flexDirection: 'row', gap: 48, alignItems: 'center' },
  actionItem: { alignItems: 'center', gap: 10 },
  declineBtn: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.callRed, alignItems: 'center', justifyContent: 'center' },
  acceptWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center', width: 80, height: 80 },
  pulseRing: { position: 'absolute', width: 80, height: 80, borderRadius: 40, borderWidth: 2, borderColor: colors.callGreen },
  acceptBtn: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.callGreen, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: '500' },
});
