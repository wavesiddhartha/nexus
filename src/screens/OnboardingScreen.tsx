import React, { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, Dimensions, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock, Zap, Wifi, QrCode } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { MMKV } from 'react-native-mmkv';

const storage = new MMKV({ id: 'nexus-settings' });
const { width } = Dimensions.get('window');

const SLIDES = [
  {
    key: '1',
    icon: Lock,
    colorKey: 'primary',
    title: 'End-to-End\nEncrypted',
    subtitle: 'Every message uses the Signal Protocol — the same encryption trusted by journalists and activists worldwide. Not even we can read your messages.',
  },
  {
    key: '2',
    icon: Zap,
    colorKey: 'warning',
    title: 'Zero Cloud\nStorage',
    subtitle: 'Your messages live only on your device. Nothing is uploaded to any server — ever. Full P2P, direct between devices.',
  },
  {
    key: '3',
    icon: Wifi,
    colorKey: 'success',
    title: 'Nearby &\nWorldwide',
    subtitle: 'Automatically discover NEXUS users on your WiFi network. Or connect with anyone in the world using their Peer ID or QR code.',
  },
  {
    key: '4',
    icon: QrCode,
    colorKey: 'primary',
    title: 'No Account\nRequired',
    subtitle: 'Your identity is a cryptographic keypair generated on your device. No phone number, no email, no registration — just install and connect.',
  },
];

export default function OnboardingScreen({ onComplete }: { onComplete: () => void }) {
  const flatRef = useRef<FlatList>(null);
  const [current, setCurrent] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const next = () => {
    if (current < SLIDES.length - 1) {
      flatRef.current?.scrollToIndex({ index: current + 1 });
      setCurrent(current + 1);
    } else {
      storage.set('onboarded', 'true');
      onComplete();
    }
  };

  const skip = () => {
    storage.set('onboarded', 'true');
    onComplete();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Skip */}
      <TouchableOpacity style={styles.skipBtn} onPress={skip}>
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>

      {/* Slides */}
      <FlatList
        ref={flatRef}
        data={SLIDES}
        keyExtractor={s => s.key}
        horizontal pagingEnabled scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
        renderItem={({ item }) => {
          const Icon = item.icon;
          const iconColor = colors[item.colorKey as 'primary' | 'warning' | 'success'];
          return (
            <View style={[styles.slide, { width }]}>
              <View style={[styles.iconCircle, { backgroundColor: `${iconColor}18` }]}>
                <Icon size={56} color={iconColor} />
              </View>
              <Text style={styles.slideTitle}>{item.title}</Text>
              <Text style={styles.slideSubtitle}>{item.subtitle}</Text>
            </View>
          );
        }}
      />

      {/* Dots */}
      <View style={styles.dots}>
        {SLIDES.map((_, i) => {
          const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
          const opacity = scrollX.interpolate({ inputRange, outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' });
          const scaleX = scrollX.interpolate({ inputRange, outputRange: [1, 2.4, 1], extrapolate: 'clamp' });
          return (
            <Animated.View
              key={i}
              style={[styles.dot, { opacity, transform: [{ scaleX }] }]}
            />
          );
        })}
      </View>

      {/* Next / Get Started */}
      <View style={styles.bottom}>
        <TouchableOpacity style={styles.nextBtn} onPress={next}>
          <Text style={styles.nextBtnText}>
            {current === SLIDES.length - 1 ? 'Get Started' : 'Continue'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  skipBtn: { position: 'absolute', top: 56, right: 24, zIndex: 10 },
  skipText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 24 },
  iconCircle: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  slideTitle: { fontSize: 32, fontWeight: '800', color: colors.textPrimary, textAlign: 'center', lineHeight: 40, letterSpacing: -0.5 },
  slideSubtitle: { fontSize: 15, color: colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 32 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  bottom: { paddingHorizontal: 24, paddingBottom: 16 },
  nextBtn: { backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  nextBtnText: { color: colors.white, fontWeight: '700', fontSize: 17 },
});
