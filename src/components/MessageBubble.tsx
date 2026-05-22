import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Pressable } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, runOnJS } from 'react-native-reanimated';
import { format } from 'date-fns';
import { Play, Pause, CornerUpLeft } from 'lucide-react-native';
import { Message } from '../types';
import { useTheme } from '../theme/ThemeContext';
import FileTransferCard from './FileTransferCard';

const REACTIONS = ['❤️','👍','😂','😮','😢','🔥'];
const SWIPE_THRESHOLD = 60;

function ReactionPicker({ onSelect, onClose }: { onSelect:(e:string)=>void; onClose:()=>void }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  return (
    <Pressable style={styles.reactionOverlay} onPress={onClose}>
      <View style={styles.reactionPicker}>
        {REACTIONS.map(e => (
          <TouchableOpacity key={e} style={styles.reactionItem} onPress={() => { onSelect(e); onClose(); }}>
            <Text style={styles.reactionEmoji}>{e}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </Pressable>
  );
}

function AudioBubble({ message, isSent }: { message: Message; isSent: boolean }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [playing, setPlaying] = useState(false);
  const waveform = Array.from({ length: 20 }, (_, i) => 0.3 + Math.sin(i * 0.8) * 0.4);
  return (
    <View style={[styles.audioBubble, isSent ? styles.audioBubbleSent : styles.audioBubbleRecv]}>
      <TouchableOpacity style={styles.audioPlayBtn} onPress={() => setPlaying(p => !p)}>
        {playing
          ? <Pause size={18} color={isSent ? colors.white : colors.primary} />
          : <Play  size={18} color={isSent ? colors.white : colors.primary} />}
      </TouchableOpacity>
      <View style={styles.waveformContainer}>
        {waveform.map((amp, i) => (
          <View key={i} style={[
            styles.waveformBar,
            { height: Math.max(4, amp * 28),
              backgroundColor: isSent ? 'rgba(255,255,255,0.7)' : colors.primary }
          ]} />
        ))}
      </View>
      <Text style={[styles.audioDuration, isSent && { color: 'rgba(255,255,255,0.75)' }]}>
        {message.fileInfo?.duration ? `${Math.floor(message.fileInfo.duration/1000)}s` : '0s'}
      </Text>
    </View>
  );
}

interface Props {
  message: Message;
  onLongPress?: () => void;
  onReact?: (emoji: string) => void;
  onReply?: () => void;
  senderName?: string;
}

export default function MessageBubble({ message, onLongPress, onReact, onReply, senderName }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const isSent = message.direction === 'sent';
  const time = format(new Date(message.timestamp), 'h:mm a');
  const [showReactions, setShowReactions] = useState(false);
  const translateX = useSharedValue(0);

  const swipeGesture = Gesture.Pan()
    .activeOffsetX(isSent ? [-SWIPE_THRESHOLD, 0] : [0, SWIPE_THRESHOLD])
    .onUpdate(e => {
      const dx = isSent ? Math.min(0, e.translationX) : Math.max(0, e.translationX);
      translateX.value = dx * 0.4;
    })
    .onEnd(e => {
      const triggered = isSent ? e.translationX < -SWIPE_THRESHOLD*0.8 : e.translationX > SWIPE_THRESHOLD*0.8;
      if (triggered && onReply) runOnJS(onReply)();
      translateX.value = withSpring(0);
    });

  const animStyle = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));

  if (message.type === 'system') {
    return (
      <View style={styles.systemRow}>
        <View style={styles.systemMsg}><Text style={styles.systemText}>{message.content}</Text></View>
      </View>
    );
  }

  const renderContent = () => {
    const contentBody = () => {
      if (message.type === 'audio') return <AudioBubble message={message} isSent={isSent} />;
      if (message.type === 'file') return <FileTransferCard message={message} />;
      if (message.type === 'image' && message.fileInfo?.localUri) {
        return <Image source={{ uri: message.fileInfo.localUri }} style={styles.imageBubble} resizeMode="cover" />;
      }
      return (
        <View style={[styles.bubble, isSent ? styles.bubbleSent : styles.bubbleRecv]}>
          {message.replyTo && (
            <View style={[styles.replyPreview, isSent ? styles.replyPreviewSent : styles.replyPreviewRecv]}>
              <Text style={[styles.replyName, isSent && { color: 'rgba(255,255,255,0.8)' }]}>{message.replyTo.senderName}</Text>
              <Text style={[styles.replyContent, isSent && { color: 'rgba(255,255,255,0.65)' }]} numberOfLines={1}>{message.replyTo.content}</Text>
            </View>
          )}
          <Text style={isSent ? styles.textSent : styles.textRecv}>{message.content}</Text>
          {message.editedAt && <Text style={[styles.editedLabel, isSent && { color: 'rgba(255,255,255,0.5)' }]}>edited</Text>}
        </View>
      );
    };

    if (!isSent && senderName) {
      return (
        <View style={styles.groupMessageContainer}>
          <Text style={styles.senderName}>{senderName}</Text>
          {contentBody()}
        </View>
      );
    }
    return contentBody();
  };

  return (
    <>
      {showReactions && (
        <ReactionPicker onSelect={e => onReact?.(e)} onClose={() => setShowReactions(false)} />
      )}
      <GestureDetector gesture={swipeGesture}>
        <Animated.View style={[styles.row, isSent ? styles.rowSent : styles.rowRecv, animStyle]}>
          <TouchableOpacity
            onLongPress={() => { setShowReactions(true); onLongPress?.(); }}
            activeOpacity={0.85}
            delayLongPress={350}
          >
            {renderContent()}
            {(message.reactions?.length ?? 0) > 0 && (
              <View style={[styles.reactionsRow, isSent && { justifyContent: 'flex-end' }]}>
                <View style={styles.reactionsBubble}>
                  {[...new Set(message.reactions!.map(r => r.emoji))].map(e => (
                    <Text key={e} style={styles.reactionDisplay}>{e}</Text>
                  ))}
                  {message.reactions!.length > 1 && (
                    <Text style={styles.reactionCount}>{message.reactions!.length}</Text>
                  )}
                </View>
              </View>
            )}
          </TouchableOpacity>
          <View style={[styles.meta, isSent && { justifyContent: 'flex-end' }]}>
            {message.isStarred && <Text style={{ fontSize: 9 }}>⭐</Text>}
            <Text style={styles.time}>{time}</Text>
            {isSent && (
              <Text style={[styles.ticks, message.status === 'read' ? styles.ticksRead : styles.ticksDefault]}>
                {message.status === 'sending' ? '○' : message.status === 'failed' ? '✕' : '✓✓'}
              </Text>
            )}
          </View>
        </Animated.View>
      </GestureDetector>
    </>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  row: { gap: 2, flexDirection: 'column', maxWidth: '78%' },
  rowSent: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  rowRecv: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  bubbleSent: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleRecv: { backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 4 },
  textSent: { fontSize: 15, color: colors.white, lineHeight: 21 },
  textRecv: { fontSize: 15, color: colors.textPrimary, lineHeight: 21 },
  editedLabel: { fontSize: 10, color: colors.textTertiary, marginTop: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  time: { fontSize: 10, color: colors.textTertiary },
  ticks: { fontSize: 10 },
  ticksRead: { color: colors.primaryMid },
  ticksDefault: { color: colors.textTertiary },
  replyPreview: { borderLeftWidth: 3, paddingLeft: 8, marginBottom: 6, borderRadius: 2 },
  replyPreviewSent: { borderLeftColor: 'rgba(255,255,255,0.5)' },
  replyPreviewRecv: { borderLeftColor: colors.primary },
  replyName: { fontSize: 11, fontWeight: '700', color: colors.primary },
  replyContent: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  reactionsRow: { flexDirection: 'row', marginTop: 3 },
  reactionsBubble: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    backgroundColor: colors.surface, borderRadius: 12,
    paddingHorizontal: 8, paddingVertical: 3,
    borderWidth: 1, borderColor: colors.border,
  },
  reactionDisplay: { fontSize: 14 },
  reactionCount: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
  reactionOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 100, justifyContent: 'center', alignItems: 'center',
  },
  reactionPicker: {
    flexDirection: 'row', gap: 6, backgroundColor: colors.modalBg,
    borderRadius: 24, paddingHorizontal: 12, paddingVertical: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
    borderWidth: 1, borderColor: colors.border,
  },
  reactionItem: { padding: 4 },
  reactionEmoji: { fontSize: 24 },
  imageBubble: { width: 220, height: 160, borderRadius: 14 },
  systemRow: { alignSelf: 'center', marginVertical: 8 },
  systemMsg: { backgroundColor: colors.surfaceAlt, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 5 },
  systemText: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  audioBubble: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 18, minWidth: 200 },
  audioBubbleSent: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  audioBubbleRecv: { backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 4 },
  audioPlayBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  waveformContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2, height: 32 },
  waveformBar: { width: 3, borderRadius: 2 },
  audioDuration: { fontSize: 11, color: 'rgba(255,255,255,0.75)' },
  groupMessageContainer: {
    alignItems: 'flex-start',
    gap: 3,
  },
  senderName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginLeft: 4,
    marginBottom: 2,
  },
});
