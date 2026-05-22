import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import {
  ArrowLeft, Users, Paperclip, Send, Lock,
  Mic, MoreVertical, Info,
} from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useGroupStore } from '../store/groupStore';
import { useContactsStore } from '../store/contactsStore';
import MessageBubble from '../components/MessageBubble';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';

export default function GroupChatScreen() {
  const route = routeOverride ? routeOverride : useRoute<any>();
  const navigation = useNavigation<any>();
  const { groupId } = route.params;

  const { colors } = useTheme();
  const styles = getStyles(colors);

  const { groups, groupMessages, sendGroupMessage } = useGroupStore();
  const { contacts } = useContactsStore();
  const [input, setInput] = useState('');
  const flatListRef = useRef<FlatList>(null);

  const group = groups.find(g => g.id === groupId);
  const messages = groupMessages[groupId] ?? [];

  if (!group) return null;

  const memberNames = group.memberIds
    .map(id => contacts.find(c => c.id === id)?.displayName ?? 'Unknown')
    .slice(0, 3)
    .join(', ');

  const handleSend = useCallback(() => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    sendGroupMessage(groupId, text);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
  }, [input, groupId]);

  const showGroupInfo = () => {
    Alert.alert(
      group.name,
      `${group.memberIds.length} members\nCreated ${new Date(group.createdAt).toLocaleDateString()}`,
      [
        { text: 'Leave Group', style: 'destructive', onPress: () => navigation.goBack() },
        { text: 'Done' },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.primary} />
        </TouchableOpacity>
        <View style={[styles.groupAvatarSmall, { backgroundColor: group.avatarColor ?? colors.primary }]}>
          <Users size={18} color={colors.white} />
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.headerName}>{group.name}</Text>
          <Text style={styles.headerSub} numberOfLines={1}>{memberNames}{group.memberIds.length > 3 ? ` +${group.memberIds.length - 3}` : ''}</Text>
        </View>
        <TouchableOpacity style={styles.menuBtn} onPress={showGroupInfo}>
          <Info size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={m => m.id}
          contentContainerStyle={styles.messages}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          ListHeaderComponent={
            <View style={styles.e2eNotice}>
              <Lock size={12} color={colors.primary} />
              <Text style={styles.e2eText}>End-to-end encrypted group chat</Text>
            </View>
          }
          renderItem={({ item }) => {
            const sender = contacts.find(c => c.id === item.peerId);
            const senderName = item.direction === 'sent' ? undefined : (sender?.displayName ?? 'Group Member');
            return (
              <MessageBubble
                message={item}
                senderName={senderName}
                onLongPress={() => {}}
              />
            );
          }}
          ItemSeparatorComponent={() => <View style={{ height: 4 }} />}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Users size={40} color={colors.primaryMid} />
              </View>
              <Text style={styles.emptyTitle}>Group Created</Text>
              <Text style={styles.emptyText}>Say hello to {group.memberIds.length} members!</Text>
            </View>
          }
        />

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TouchableOpacity style={styles.attachBtn}>
            <Paperclip size={20} color={colors.textSecondary} />
          </TouchableOpacity>
          <TextInput
            style={styles.input}
            placeholder={`Message ${group.name}...`}
            placeholderTextColor={colors.textTertiary}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={4000}
          />
          <TouchableOpacity
            style={[styles.sendBtn, input.trim() ? styles.sendBtnActive : {}]}
            onPress={handleSend}
            disabled={!input.trim()}
          >
            <Send size={18} color={input.trim() ? colors.white : colors.textTertiary} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Added support for unit tests or manual test mocks
export let routeOverride: any = null;
export function setRouteOverride(val: any) { routeOverride = val; }

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: 8, backgroundColor: colors.background },
  backBtn: { padding: 4 },
  groupAvatarSmall: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  headerInfo: { flex: 1 },
  headerName: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  headerSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  menuBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  messages: { paddingHorizontal: 12, paddingVertical: 8, gap: 4, flexGrow: 1, backgroundColor: colors.background },
  e2eNotice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10, marginBottom: 4 },
  e2eText: { fontSize: 12, color: colors.textTertiary },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 12 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
  emptyText: { fontSize: 14, color: colors.textSecondary },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 8, backgroundColor: colors.background },
  attachBtn: { padding: 6, marginBottom: 2 },
  input: { flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1.5, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, fontSize: 15, color: colors.textPrimary, maxHeight: 100 },
  sendBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginBottom: 1 },
  sendBtnActive: { backgroundColor: colors.primary },
});
