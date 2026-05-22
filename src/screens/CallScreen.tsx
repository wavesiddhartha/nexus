import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Lock, Wifi, WifiOff, AlertTriangle } from 'lucide-react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat,
  withSequence, withTiming, FadeIn,
} from 'react-native-reanimated';
import { RTCView } from 'react-native-webrtc';
import { useCallStore } from '../store/callStore';
import CallControls from '../components/CallControls';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';
import WebRTCService from '../services/webrtc/WebRTCService';
import ConnectionQuality, { Quality } from '../services/ConnectionQuality';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

function WaveBar({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const scale = useSharedValue(0.3);
  useEffect(() => {
    scale.value = withRepeat(
      withSequence(withTiming(1.0, { duration: 500 + delay }), withTiming(0.3, { duration: 500 + delay })),
      -1, false
    );
  }, []);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: scale.value }] }));
  return <Animated.View style={[styles.waveBar, style]} />;
}

function CallTimer({ startedAt }: { startedAt: number }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(iv);
  }, [startedAt]);
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');
  return <Text style={styles.timer}>{mm}:{ss}</Text>;
}

function QualityBadge({ quality }: { quality: Quality }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const cfg = {
    good: { icon: Wifi, color: colors.success, label: 'Good', bg: `${colors.success}22` },
    fair: { icon: Wifi, color: colors.warning, label: 'Fair', bg: `${colors.warning}22` },
    poor: { icon: WifiOff, color: colors.error, label: 'Poor', bg: `${colors.error}22` },
  }[quality];
  const Icon = cfg.icon;
  return (
    <View style={[styles.qualityBadge, { backgroundColor: cfg.bg }]}>
      <Icon size={11} color={cfg.color} />
      <Text style={[styles.qualityText, { color: cfg.color }]}>{cfg.label} signal</Text>
    </View>
  );
}

export default function CallScreen() {
  const navigation = useNavigation<any>();
  const { activeCall, toggleMute, toggleSpeaker, toggleCamera, endCall, updateCallStatus } = useCallStore();
  const [quality, setQuality] = useState<Quality>('good');
  const [localStream, setLocalStream] = useState<any>(null);
  const [remoteStream, setRemoteStream] = useState<any>(null);
  const { colors } = useTheme();
  const styles = getStyles(colors);

  useEffect(() => {
    if (!activeCall) { navigation.goBack(); return; }

    // Start quality monitor
    const onQuality = ({ peerId, quality: q }: any) => {
      if (peerId === activeCall.peerId) {
        setQuality(q);
      }
    };
    ConnectionQuality.on('quality', onQuality);

    // Get current local stream
    const lStream = WebRTCService.getLocalStream();
    if (lStream) {
      setLocalStream(lStream);
    }

    // Listen for remote stream
    const onRemoteStream = ({ peerId, stream }: any) => {
      if (peerId === activeCall.peerId) {
        setRemoteStream(stream);
      }
    };
    WebRTCService.on('remoteStream', onRemoteStream);

    // Auto active connection simulation (fallback)
    if (activeCall.status === 'calling') {
      const timer = setTimeout(() => updateCallStatus('active'), 1500);
      return () => {
        clearTimeout(timer);
        ConnectionQuality.off('quality', onQuality);
        WebRTCService.off('remoteStream', onRemoteStream);
      };
    }

    return () => {
      ConnectionQuality.off('quality', onQuality);
      WebRTCService.off('remoteStream', onRemoteStream);
    };
  }, [activeCall?.peerId]);

  const handleEnd = () => {
    if (activeCall) WebRTCService.endCall(activeCall.peerId);
    endCall();
    navigation.goBack();
  };

  if (!activeCall) return null;

  const isVideo = activeCall.type === 'video';
  const hasRemoteVideo = isVideo && remoteStream && remoteStream.toURL;
  const showLocalVideo = isVideo && localStream && localStream.toURL && !activeCall.isCameraOff;

  return (
    <SafeAreaView style={[styles.container, isVideo && styles.blackContainer]} edges={['top', 'bottom']}>
      <Animated.View entering={FadeIn.duration(300)} style={styles.inner}>
        
        {/* Native Video Rendering */}
        {hasRemoteVideo ? (
          <RTCView
            streamURL={remoteStream.toURL()}
            style={styles.remoteVideo}
            objectFit="cover"
          />
        ) : isVideo ? (
          <View style={styles.videoPlaceholder}>
            <Avatar
              name={activeCall.peerName}
              size="xl"
              color={activeCall.peerAvatarColor}
            />
            <Text style={styles.videoPlaceholderText}>Waiting for video feed...</Text>
          </View>
        ) : null}

        {/* Local Floating PiP (Picture in Picture) Camera Stream */}
        {showLocalVideo && (
          <View style={styles.pipContainer}>
            <RTCView
              streamURL={localStream.toURL()}
              style={styles.pipVideo}
              objectFit="cover"
            />
          </View>
        )}

        {/* HUD Elements Overlay */}
        <View style={[styles.hudOverlay, isVideo && styles.hudOverlayVideo]}>
          {/* Top Section */}
          <View style={styles.topSection}>
            <View style={[styles.encBadge, isVideo && styles.encBadgeVideo]}>
              <Lock size={11} color={isVideo ? colors.white : colors.primaryDark} />
              <Text style={[styles.encText, isVideo && styles.encTextVideo]}>End-to-end encrypted</Text>
            </View>

            {!hasRemoteVideo && (
              <>
                <Avatar
                  name={activeCall.peerName}
                  size="xl"
                  color={activeCall.peerAvatarColor}
                  style={{ marginTop: 28 }}
                />
                <Text style={styles.peerName}>{activeCall.peerName}</Text>
              </>
            )}

            {activeCall.status === 'calling' && <Text style={[styles.statusText, isVideo && styles.whiteText]}>Calling...</Text>}
            {activeCall.status === 'ringing' && <Text style={[styles.statusText, isVideo && styles.whiteText]}>Ringing...</Text>}
            {activeCall.status === 'active' && activeCall.startedAt && (
              <View style={styles.activeInfo}>
                <CallTimer startedAt={activeCall.startedAt} />
                <QualityBadge quality={quality} />
              </View>
            )}
          </View>

          {/* Voice Waveform (only for voice calls) */}
          {!isVideo && activeCall.status === 'active' && (
            <View style={styles.waveform}>
              {[0, 80, 160, 240, 320, 400, 480].map((d, i) => (
                <WaveBar key={i} delay={d} />
              ))}
            </View>
          )}

          {/* Controls */}
          <CallControls
            call={activeCall}
            onMute={toggleMute}
            onSpeaker={toggleSpeaker}
            onCamera={toggleCamera}
            onFlip={() => {}}
            onEnd={handleEnd}
          />
        </View>

      </Animated.View>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  blackContainer: { backgroundColor: '#0B090F' },
  inner: { flex: 1, position: 'relative' },
  remoteVideo: { ...StyleSheet.absoluteFillObject, backgroundColor: '#000' },
  videoPlaceholder: { ...StyleSheet.absoluteFillObject, backgroundColor: '#131118', justifyContent: 'center', alignItems: 'center', gap: 16 },
  videoPlaceholderText: { color: 'rgba(255, 255, 255, 0.6)', fontSize: 14, fontWeight: '500' },
  pipContainer: {
    position: 'absolute',
    top: 60,
    right: 16,
    width: 100,
    height: 150,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
    zIndex: 10,
  },
  pipVideo: { flex: 1 },
  hudOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    zIndex: 5,
  },
  hudOverlayVideo: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  topSection: { alignItems: 'center', gap: 12, width: '100%' },
  encBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.primaryLight, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 5 },
  encBadgeVideo: { backgroundColor: 'rgba(255, 255, 255, 0.15)' },
  encText: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  encTextVideo: { color: colors.white },
  peerName: { fontSize: 28, fontWeight: '700', color: colors.textPrimary, marginTop: 16 },
  statusText: { fontSize: 15, color: colors.textSecondary },
  whiteText: { color: 'rgba(255, 255, 255, 0.8)' },
  activeInfo: { alignItems: 'center', gap: 8, marginTop: 4 },
  timer: { fontSize: 20, fontWeight: '500', color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  qualityBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  qualityText: { fontSize: 11, fontWeight: '600' },
  waveform: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 56, justifyContent: 'center' },
  waveBar: { width: 4, height: 44, borderRadius: 4, backgroundColor: colors.primary },
});
