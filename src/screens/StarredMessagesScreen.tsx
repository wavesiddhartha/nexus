import React from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, Star } from 'lucide-react-native';
import { format } from 'date-fns';
import { useChatsStore } from '../store/chatsStore';
import { useContactsStore } from '../store/contactsStore';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';
import { Message } from '../types';

export default function StarredMessagesScreen() {
  const navigation = useNavigation<any>();
  const { messages } = useChatsStore();
  const { contacts } = useContactsStore();
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const starred: (Message & { peerName: string; avatarColor?: string })[] = [];
  for (const [peerId, msgs] of Object.entries(messages)) {
    const contact = contacts.find(c => c.id === peerId);
    for (const msg of msgs) {
      if (msg.isStarred) {
        starred.push({
          ...msg,
          peerName: contact?.displayName ?? 'Unknown',
          avatarColor: contact?.avatarColor,
        });
      }
    }
  }
  starred.sort((a, b) => b.timestamp - a.timestamp);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>Starred Messages</Text>
        <View style={{ width: 30 }} />
      </View>

      {starred.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Star size={36} color={colors.primaryMid} />
          </View>
          <Text style={styles.emptyTitle}>No starred messages</Text>
          <Text style={styles.emptyText}>Long-press any message and tap Star to save it here</Text>
        </View>
      ) : (
        <FlatList
          data={starred}
          keyExtractor={m => m.id}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() => navigation.navigate('Chat', { peerId: item.peerId, name: item.peerName, avatarColor: item.avatarColor })}
              activeOpacity={0.7}
            >
              <Avatar name={item.peerName} size="sm" color={item.avatarColor} />
              <View style={styles.info}>
                <View style={styles.topRow}>
                  <Text style={styles.peerName}>{item.peerName}</Text>
                  <Text style={styles.time}>{format(new Date(item.timestamp), 'MMM d, h:mm a')}</Text>
                </View>
                <Text style={styles.preview} numberOfLines={3}>
                  {item.direction === 'sent' ? 'You: ' : ''}{item.content}
                </Text>
              </View>
              <Star size={14} color={colors.warning} fill={colors.warning} />
            </TouchableOpacity>
          )}
          ItemSeparatorComponent={() => (
            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 72 }} />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, backgroundColor: colors.headerBg },
  backBtn: { padding: 4 },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 13, gap: 12, backgroundColor: colors.cardBg },
  info: { flex: 1, gap: 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  peerName: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  time: { fontSize: 11, color: colors.textTertiary },
  preview: { fontSize: 14, color: colors.textSecondary, lineHeight: 19 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
  emptyText: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 },
});
