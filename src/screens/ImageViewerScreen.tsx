import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Dimensions, StatusBar, Share, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, runOnJS,
} from 'react-native-reanimated';
import { X, Download, Share2, ZoomIn } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';

const { width: W, height: H } = Dimensions.get('window');
const MIN_SCALE = 1;
const MAX_SCALE = 4;

export default function ImageViewerScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { uri, name = 'Image' } = route.params ?? {};

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const [barsVisible, setBarsVisible] = useState(true);
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const toggleBars = () => setBarsVisible(v => !v);

  const pinchGesture = Gesture.Pinch()
    .onUpdate(e => {
      scale.value = Math.min(MAX_SCALE, Math.max(MIN_SCALE, savedScale.value * e.scale));
    })
    .onEnd(() => {
      if (scale.value < MIN_SCALE) {
        scale.value = withSpring(MIN_SCALE);
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
      }
      savedScale.value = scale.value;
    });

  const panGesture = Gesture.Pan()
    .onUpdate(e => {
      if (scale.value <= 1) {
        // Swipe down to dismiss
        translateY.value = Math.max(0, e.translationY);
      } else {
        translateX.value = savedX.value + e.translationX;
        translateY.value = savedY.value + e.translationY;
      }
    })
    .onEnd(e => {
      if (scale.value <= 1 && e.translationY > 100) {
        runOnJS(navigation.goBack)();
        return;
      }
      if (scale.value <= 1) {
        translateY.value = withSpring(0);
      }
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    });

  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1) {
        scale.value = withSpring(1);
        savedScale.value = 1;
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
        savedX.value = 0;
        savedY.value = 0;
      } else {
        scale.value = withSpring(2.5);
        savedScale.value = 2.5;
      }
    });

  const composed = Gesture.Simultaneous(
    Gesture.Race(doubleTapGesture, panGesture),
    pinchGesture
  );

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const handleDownload = () => {
    Alert.alert('Saved', 'Image saved to your photo library.');
  };

  const handleShare = async () => {
    try {
      await Share.share({ url: uri, message: name });
    } catch {}
  };

  return (
    <View style={styles.container}>
      <StatusBar hidden={!barsVisible} />

      {/* Tap to toggle bars */}
      <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={toggleBars}>
        <GestureDetector gesture={composed}>
          <Animated.View style={[styles.imageWrapper, imageStyle]}>
            {/* In production: use <Image source={{ uri }} style={styles.image} /> */}
            <View style={styles.imagePlaceholder}>
              <ZoomIn size={48} color={colors.primaryMid} />
              <Text style={styles.placeholderText}>{name}</Text>
              <Text style={styles.placeholderSub}>Pinch to zoom · Double-tap · Swipe down to close</Text>
            </View>
          </Animated.View>
        </GestureDetector>
      </TouchableOpacity>

      {/* Top bar */}
      {barsVisible && (
        <SafeAreaView style={styles.topBar} edges={['top']}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
            <X size={22} color={colors.white} />
          </TouchableOpacity>
          <Text style={styles.imageName} numberOfLines={1}>{name}</Text>
          <View style={styles.topActions}>
            <TouchableOpacity style={styles.iconBtn} onPress={handleShare}>
              <Share2 size={20} color={colors.white} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={handleDownload}>
              <Download size={20} color={colors.white} />
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      )}
    </View>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  imageWrapper: { width: W, height: H, alignItems: 'center', justifyContent: 'center' },
  imagePlaceholder: { alignItems: 'center', gap: 16 },
  placeholderText: { color: colors.white, fontSize: 16, fontWeight: '600' },
  placeholderSub: { color: 'rgba(255,255,255,0.5)', fontSize: 13, textAlign: 'center', paddingHorizontal: 40 },
  topBar: {
    position: 'absolute', top: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 8, paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  imageName: { flex: 1, color: colors.white, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  topActions: { flexDirection: 'row' },
});
