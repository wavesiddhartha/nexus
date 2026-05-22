import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform,
  Alert, ActionSheetIOS, Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import {
  ArrowLeft, Phone, Video, Paperclip, Send, Lock,
  CheckCircle, Clock, Mic, MicOff, CornerUpLeft, X, Star,
} from 'lucide-react-native';
import Animated, {
  FadeIn, useSharedValue, useAnimatedStyle, withSpring,
} from 'react-native-reanimated';
import { useChatsStore } from '../store/chatsStore';
import { useContactsStore } from '../store/contactsStore';
import { useCallStore } from '../store/callStore';
import { useSettingsStore } from '../store/settingsStore';
import MessageBubble from '../components/MessageBubble';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';
import WebRTCService from '../services/webrtc/WebRTCService';
import SignalingService from '../services/webrtc/SignalingService';
import AudioRecorder from '../services/AudioRecorder';
import DisappearingMessages from '../services/DisappearingMessages';
import { Message } from '../types';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';

function TypingIndicator() {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.typingWrap}>
      <View style={styles.typingBubble}>
        {[0,1,2].map(i => <View key={i} style={[styles.dot, { opacity: 0.4 + i*0.2 }]} />)}
      </View>
    </Animated.View>
  );
}

function ConnectionBadge({ state }: { state: string }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const connected = state === 'connected';
  return (
    <View style={[styles.connBadge, connected ? styles.connBadgeOk : styles.connBadgeWait]}>
      {connected
        ? <CheckCircle size={10} color={colors.successDark} />
        : <Clock size={10} color={colors.primaryDark} />}
      <Text style={[styles.connText, connected ? styles.connTextOk : styles.connTextWait]}>
        {connected ? 'Connected P2P' : 'Connecting...'}
      </Text>
    </View>
  );
}

function ReplyBanner({ replyTo, onClear }: { replyTo: Message; onClear: () => void }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  return (
    <View style={styles.replyBanner}>
      <CornerUpLeft size={14} color={colors.primary} />
      <View style={styles.replyBannerInfo}>
        <Text style={styles.replyBannerName}>
          {replyTo.direction === 'sent' ? 'You' : 'Them'}
        </Text>
        <Text style={styles.replyBannerContent} numberOfLines={1}>{replyTo.content}</Text>
      </View>
      <TouchableOpacity onPress={onClear}>
        <X size={16} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

export default function ChatScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { peerId, name, avatarColor } = route.params;

  const { colors } = useTheme();
  const styles = getStyles(colors);

  const { messages, loadMessages, sendMessage, receiveMessage, setTyping, typingPeers, updateStatus } = useChatsStore();
  const { clearUnread } = useContactsStore();
  const { startOutgoingCall } = useCallStore();
  const settings = useSettingsStore();

  const [input, setInput] = useState('');
  const [connState, setConnState] = useState('disconnected');
  const [recording, setRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const peerMessages = messages[peerId] ?? [];
  const isTyping = typingPeers[peerId] ?? false;

  useEffect(() => {
    loadMessages(peerId);
    clearUnread(peerId);
    SignalingService.initiateConnection(peerId);

    const onConnState = ({ peerId: pid, state }: any) => { if (pid === peerId) setConnState(state); };
    const onMessage   = ({ peerId: pid, content, type, id }: any) => { if (pid === peerId) receiveMessage(pid, content, type, id); };
    const onTyping    = ({ peerId: pid, isTyping: t }: any) => { if (pid === peerId) setTyping(pid, t); };
    const onRead      = ({ peerId: pid, messageId }: any) => { if (pid === peerId) updateStatus(pid, messageId, 'read'); };
    const onOpen      = ({ peerId: pid }: any) => { if (pid === peerId) setConnState('connected'); };

    WebRTCService.on('connectionStateChange', onConnState);
    WebRTCService.on('message', onMessage);
    WebRTCService.on('typing', onTyping);
    WebRTCService.on('readReceipt', onRead);
    WebRTCService.on('channelOpen', onOpen);

    return () => {
      WebRTCService.off('connectionStateChange', onConnState);
      WebRTCService.off('message', onMessage);
      WebRTCService.off('typing', onTyping);
      WebRTCService.off('readReceipt', onRead);
      WebRTCService.off('channelOpen', onOpen);
    };
  }, [peerId]);

  const scrollToBottom = () => setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    setReplyTo(null);
    const expiry = DisappearingMessages.getExpiryTime(peerId);
    const msg = sendMessage(peerId, text, 'text');
    if (expiry) updateStatus(peerId, msg.id, 'sent');
    const ok = await WebRTCService.sendMessage(peerId, text, 'text', msg.id);
    updateStatus(peerId, msg.id, ok ? 'sent' : 'failed');
    scrollToBottom();
  }, [input, peerId, replyTo]);

  const handleInputChange = (text: string) => {
    setInput(text);
    if (settings.typingIndicators) {
      WebRTCService.sendTyping(peerId, text.length > 0);
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
      typingTimeout.current = setTimeout(() => WebRTCService.sendTyping(peerId, false), 2500);
    }
  };

  const startRecording = async () => {
    const granted = await AudioRecorder.requestPermission();
    if (!granted) { Alert.alert('Permission required', 'Microphone access is needed for voice messages.'); return; }
    const ok = await AudioRecorder.startRecording();
    if (!ok) return;
    setRecording(true);
    setRecordDuration(0);
    recordTimer.current = setInterval(() => setRecordDuration(d => d + 1), 1000);
  };

  const stopRecording = async (send = true) => {
    if (recordTimer.current) clearInterval(recordTimer.current);
    setRecording(false);
    setRecordDuration(0);
    if (!send) { await AudioRecorder.cancelRecording(); return; }
    const result = await AudioRecorder.stopRecording();
    if (!result) return;
    const msg = sendMessage(peerId, '🎤 Voice message', 'audio');
    updateStatus(peerId, msg.id, 'sent');
    scrollToBottom();
  };

  const sendSelectedFile = async (uri: string, name: string, mimeType: string) => {
    const type = mimeType.startsWith('image/')
      ? 'image'
      : mimeType.startsWith('video/')
      ? 'video'
      : 'file';

    const fileInfo = {
      name,
      size: 0,
      mimeType,
      localUri: uri,
      transferProgress: 0,
    };

    const msg = sendMessage(peerId, `📎 Sending: ${name}`, type, fileInfo);

    const success = await WebRTCService.sendFile(peerId, uri, name, mimeType, (pct) => {
      useChatsStore.setState((state: any) => {
        const chatList = state.messages[peerId] ?? [];
        const updated = chatList.map((m: any) =>
          m.id === msg.id
            ? { ...m, fileInfo: m.fileInfo ? { ...m.fileInfo, transferProgress: pct } : undefined }
            : m
        );
        return { messages: { ...state.messages, [peerId]: updated } };
      });
    });

    if (success) {
      updateStatus(peerId, msg.id, 'sent');
    } else {
      updateStatus(peerId, msg.id, 'failed');
      Alert.alert('Send Failed', 'Make sure the peer is connected P2P.');
    }
    scrollToBottom();
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Need permission to access gallery.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const uri = asset.uri;
        const name = asset.fileName || uri.split('/').pop() || 'photo.jpg';
        const mimeType = asset.mimeType || 'image/jpeg';
        sendSelectedFile(uri, name, mimeType);
      }
    } catch (e) {
      console.log('Pick image error:', e);
    }
  };

  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Need permission to access camera.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const uri = asset.uri;
        const name = asset.fileName || uri.split('/').pop() || 'photo.jpg';
        const mimeType = asset.mimeType || 'image/jpeg';
        sendSelectedFile(uri, name, mimeType);
      }
    } catch (e) {
      console.log('Take photo error:', e);
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const uri = asset.uri;
        const name = asset.name || 'document';
        const mimeType = asset.mimeType || 'application/octet-stream';
        sendSelectedFile(uri, name, mimeType);
      }
    } catch (e) {
      console.log('Pick document error:', e);
    }
  };

  const handleAttach = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['Cancel', 'Photo Library', 'Camera', 'Document'], cancelButtonIndex: 0 },
        i => {
          if (i === 1) pickImage();
          if (i === 2) takePhoto();
          if (i === 3) pickDocument();
        }
      );
    } else {
      Alert.alert('Attach File', 'Choose source:', [
        { text: 'Photo Library', onPress: pickImage },
        { text: 'Camera', onPress: takePhoto },
        { text: 'Document', onPress: pickDocument },
        { text: 'Cancel', style: 'cancel' }
      ]);
    }
  };

  const handleReact = (messageId: string, emoji: string) => {
    WebRTCService.sendTyping(peerId, false); // reuse channel for now
  };

  const handleLongPress = (msg: Message) => {
    Alert.alert('Message', '', [
      { text: 'Reply',  onPress: () => setReplyTo(msg) },
      { text: msg.isStarred ? 'Unstar' : 'Star', onPress: () => {} },
      { text: 'Copy',   onPress: () => {} },
      { text: 'Delete', style: 'destructive', onPress: () => {} },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const startCall = (type: 'voice' | 'video') => {
    startOutgoingCall(peerId, name, avatarColor ?? colors.primary, type);
    navigation.navigate('Call');
  };

  const showMicBtn = !input.trim();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.headerCenter}
          onPress={() => navigation.navigate('ContactDetail', { peerId, name, avatarColor })}
          activeOpacity={0.7}
        >
          <Avatar name={name} size="sm" color={avatarColor} />
          <View style={styles.headerInfo}>
            <Text style={styles.headerName}>{name}</Text>
            <ConnectionBadge state={connState} />
          </View>
        </TouchableOpacity>
        <View style={styles.callBtns}>
          <TouchableOpacity style={styles.callBtn} onPress={() => startCall('voice')}>
            <Phone size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.callBtn} onPress={() => startCall('video')}>
            <Video size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={peerMessages}
          keyExtractor={m => m.id}
          contentContainerStyle={styles.messages}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          ListHeaderComponent={
            <View style={styles.e2eNotice}>
              <Lock size={12} color={colors.primary} />
              <Text style={styles.e2eText}>End-to-end encrypted · No one else can read this</Text>
            </View>
          }
          renderItem={({ item }) => (
            <MessageBubble
              message={item}
              onLongPress={() => handleLongPress(item)}
              onReact={emoji => handleReact(item.id, emoji)}
              onReply={() => setReplyTo(item)}
            />
          )}
          ItemSeparatorComponent={() => <View style={{ height: 4 }} />}
          ListFooterComponent={isTyping ? <TypingIndicator /> : null}
          showsVerticalScrollIndicator={false}
        />

        {/* Reply banner */}
        {replyTo && <ReplyBanner replyTo={replyTo} onClear={() => setReplyTo(null)} />}

        {/* Recording overlay */}
        {recording && (
          <View style={styles.recordingBar}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>Recording {recordDuration}s — slide to cancel</Text>
            <TouchableOpacity onPress={() => stopRecording(false)}>
              <X size={18} color={colors.error} />
            </TouchableOpacity>
          </View>
        )}

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TouchableOpacity style={styles.attachBtn} onPress={handleAttach}>
            <Paperclip size={20} color={colors.textSecondary} />
          </TouchableOpacity>
          <TextInput
            style={styles.input}
            placeholder="Message..."
            placeholderTextColor={colors.textTertiary}
            value={input}
            onChangeText={handleInputChange}
            multiline
            maxLength={4000}
          />
          {showMicBtn ? (
            <TouchableOpacity
              style={[styles.sendBtn, styles.sendBtnActive]}
              onLongPress={startRecording}
              onPressOut={() => recording && stopRecording(true)}
            >
              <Mic size={18} color={colors.white} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.sendBtn, styles.sendBtnActive]} onPress={handleSend}>
              <Send size={18} color={colors.white} />
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: 8, backgroundColor: colors.background },
  backBtn: { padding: 4 },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerInfo: { flex: 1 },
  headerName: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  connBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, alignSelf: 'flex-start', marginTop: 2 },
  connBadgeOk: { backgroundColor: colors.successLight },
  connBadgeWait: { backgroundColor: colors.primaryLight },
  connText: { fontSize: 10, fontWeight: '600' },
  connTextOk: { color: colors.successDark },
  connTextWait: { color: colors.primaryDark },
  callBtns: { flexDirection: 'row', gap: 4 },
  callBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  messages: { paddingHorizontal: 12, paddingVertical: 8, gap: 4, backgroundColor: colors.background },
  e2eNotice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10, marginBottom: 4 },
  e2eText: { fontSize: 12, color: colors.textTertiary },
  typingWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4, paddingLeft: 12 },
  typingBubble: { flexDirection: 'row', gap: 4, backgroundColor: colors.surfaceAlt, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 18, borderBottomLeftRadius: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.textTertiary },
  replyBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.primaryLight, borderTopWidth: 1, borderTopColor: colors.border },
  replyBannerInfo: { flex: 1 },
  replyBannerName: { fontSize: 12, fontWeight: '700', color: colors.primary },
  replyBannerContent: { fontSize: 12, color: colors.textSecondary },
  recordingBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.errorLight },
  recordingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.error },
  recordingText: { flex: 1, fontSize: 13, color: colors.error, fontWeight: '500' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 8, backgroundColor: colors.background },
  attachBtn: { padding: 6, marginBottom: 2 },
  input: { flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1.5, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, fontSize: 15, color: colors.textPrimary, maxHeight: 100 },
  sendBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginBottom: 1 },
  sendBtnActive: { backgroundColor: colors.primary },
});
