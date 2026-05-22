import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Alert, Vibration,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Camera, useCameraDevice, useCodeScanner } from 'react-native-vision-camera';
import { X, UserPlus, Check } from 'lucide-react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence, FadeIn,
} from 'react-native-reanimated';
import QRService from '../services/crypto/QRService';
import { useContactsStore } from '../store/contactsStore';
import SignalingService from '../services/webrtc/SignalingService';
import { useTheme } from '../theme/ThemeContext';
import Avatar from '../components/Avatar';
import { QRPayload } from '../types';

function ScanLine() {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const translateY = useSharedValue(0);
  useEffect(() => {
    translateY.value = withRepeat(
      withSequence(withTiming(200, { duration: 1800 }), withTiming(0, { duration: 1800 })),
      -1, false
    );
  }, []);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  return <Animated.View style={[styles.scanLine, style]} />;
}

function SuccessSheet({ payload, onChat, onDismiss }: {
  payload: QRPayload;
  onChat: () => void;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  return (
    <Animated.View entering={FadeIn.duration(300)} style={styles.successSheet}>
      <View style={styles.successHandle} />
      <View style={styles.successContent}>
        <View style={styles.successCheck}>
          <Check size={24} color={colors.white} />
        </View>
        <Text style={styles.successTitle}>Contact Added!</Text>
        <Avatar name={payload.displayName} size="lg" />
        <Text style={styles.successName}>{payload.displayName}</Text>
        <Text style={styles.successPeerId} numberOfLines={1}>
          nexus://{payload.peerId}
        </Text>
        <TouchableOpacity style={styles.chatBtn} onPress={onChat}>
          <Text style={styles.chatBtnText}>Start Chatting</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dismissBtn} onPress={onDismiss}>
          <Text style={styles.dismissBtnText}>Done</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

export default function QRScannerScreen() {
  const navigation = useNavigation<any>();
  const { addContact, contacts } = useContactsStore();
  const device = useCameraDevice('back');
  const [hasPermission, setHasPermission] = useState(false);
  const [scanned, setScanned] = useState<QRPayload | null>(null);
  const [processing, setProcessing] = useState(false);
  const { colors } = useTheme();
  const styles = getStyles(colors);

  useEffect(() => {
    Camera.requestCameraPermission().then(status => {
      setHasPermission(status === 'granted');
    });
  }, []);

  const codeScanner = useCodeScanner({
    codeTypes: ['qr'],
    onCodeScanned: (codes) => {
      if (processing || scanned) return;
      const value = codes[0]?.value;
      if (!value) return;
      setProcessing(true);
      const payload = QRService.decode(value);
      if (!payload || !QRService.validate(payload)) {
        setProcessing(false);
        return;
      }
      Vibration.vibrate(50);
      addContact({
        id: payload.peerId,
        displayName: payload.displayName,
        publicKey: payload.publicKey,
      });
      setScanned(payload);
      setProcessing(false);
    },
  });

  const handleChat = () => {
    if (!scanned) return;
    navigation.replace('Chat', {
      peerId: scanned.peerId,
      name: scanned.displayName,
    });
    SignalingService.initiateConnection(scanned.peerId);
  };

  if (!hasPermission) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: '#111' }]} edges={['top']}>
        <View style={styles.permissionBox}>
          <Text style={styles.permText}>Camera permission is required to scan QR codes.</Text>
          <TouchableOpacity style={styles.permBtn} onPress={() => Camera.requestCameraPermission()}>
            <Text style={styles.permBtnText}>Grant Permission</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      {device && (
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={!scanned}
          codeScanner={codeScanner}
        />
      )}

      {/* Dark overlay with cutout */}
      <View style={styles.overlay}>
        <View style={styles.overlayTop} />
        <View style={styles.overlayMiddle}>
          <View style={styles.overlaySide} />
          <View style={styles.scanArea}>
            {/* Corner brackets */}
            {[
              { top: 0, left: 0, borderTop: true, borderLeft: true },
              { top: 0, right: 0, borderTop: true, borderRight: true },
              { bottom: 0, left: 0, borderBottom: true, borderLeft: true },
              { bottom: 0, right: 0, borderBottom: true, borderRight: true },
            ].map((c, i) => (
              <View
                key={i}
                style={[
                  styles.corner,
                  c.top !== undefined ? { top: c.top } : { bottom: c.bottom },
                  c.left !== undefined ? { left: c.left } : { right: c.right },
                  c.borderTop ? { borderTopWidth: 3 } : {},
                  c.borderBottom ? { borderBottomWidth: 3 } : {},
                  c.borderLeft ? { borderLeftWidth: 3 } : {},
                  c.borderRight ? { borderRightWidth: 3 } : {},
                ]}
              />
            ))}
            <ScanLine />
          </View>
          <View style={styles.overlaySide} />
        </View>
        <View style={styles.overlayBottom}>
          <Text style={styles.hint}>Point at a NEXUS QR code</Text>
        </View>
      </View>

      {/* Close button */}
      <SafeAreaView style={styles.closeWrap} edges={['top']}>
        <TouchableOpacity style={styles.closeBtn} onPress={() => navigation.goBack()}>
          <X size={20} color={colors.white} />
        </TouchableOpacity>
      </SafeAreaView>

      {/* Success sheet */}
      {scanned && (
        <View style={styles.sheetOverlay}>
          <SuccessSheet
            payload={scanned}
            onChat={handleChat}
            onDismiss={() => navigation.goBack()}
          />
        </View>
      )}
    </View>
  );
}

const SCAN_SIZE = 240;

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111' },
  overlay: { ...StyleSheet.absoluteFillObject },
  overlayTop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  overlayMiddle: { flexDirection: 'row', height: SCAN_SIZE },
  overlaySide: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  scanArea: { width: SCAN_SIZE, height: SCAN_SIZE, overflow: 'hidden' },
  corner: { position: 'absolute', width: 28, height: 28, borderColor: colors.primary, borderRadius: 3 },
  scanLine: { position: 'absolute', left: 0, right: 0, top: 0, height: 2, backgroundColor: colors.primary, opacity: 0.9 },
  overlayBottom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', paddingTop: 28 },
  hint: { color: 'rgba(255,255,255,0.75)', fontSize: 15, fontWeight: '500' },
  closeWrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  closeBtn: { margin: 16, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  sheetOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' },
  successSheet: { backgroundColor: colors.modalBg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40 },
  successHandle: { width: 40, height: 4, backgroundColor: colors.border, borderRadius: 2, alignSelf: 'center', marginTop: 12 },
  successContent: { alignItems: 'center', paddingHorizontal: 32, paddingTop: 20, gap: 10 },
  successCheck: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  successTitle: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  successName: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
  successPeerId: { fontSize: 11, color: colors.textTertiary, fontFamily: 'Courier', maxWidth: '90%' },
  chatBtn: { width: '100%', backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  chatBtnText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  dismissBtn: { paddingVertical: 10 },
  dismissBtnText: { color: colors.textSecondary, fontSize: 15 },
  permissionBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  permText: { color: colors.white, fontSize: 16, textAlign: 'center' },
  permBtn: { backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  permBtnText: { color: colors.white, fontWeight: '700', fontSize: 15 },
});
