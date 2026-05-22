import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { format } from 'date-fns';
import { Contact, Message } from '../types';
import { useTheme } from '../theme/ThemeContext';
import Avatar from './Avatar';

interface Props {
  contact: Contact;
  lastMessage?: Message | null;
  unreadCount?: number;
  isOnline?: boolean;
  onPress: () => void;
}

export default function ContactCard({ contact, lastMessage, unreadCount = 0, isOnline = false, onPress }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  
  const time = lastMessage ? format(new Date(lastMessage.timestamp), 'h:mm a') : '';
  const preview = lastMessage
    ? lastMessage.type === 'file'
      ? '📎 ' + (lastMessage.fileInfo?.name ?? 'File')
      : lastMessage.type === 'image'
      ? '🖼 Photo'
      : lastMessage.content
    : '';

  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <Avatar
        name={contact.displayName}
        size="md"
        color={contact.avatarColor}
        showOnline={isOnline}
      />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>{contact.displayName}</Text>
        {preview ? (
          <View style={styles.previewRow}>
            <Text style={styles.preview} numberOfLines={1}>{preview}</Text>
          </View>
        ) : (
          <Text style={styles.preview}>Tap to start chatting</Text>
        )}
      </View>
      <View style={styles.meta}>
        {time ? <Text style={styles.time}>{time}</Text> : null}
        {unreadCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.background,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  info: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  preview: { fontSize: 13, color: colors.textSecondary, marginTop: 2, flex: 1 },
  meta: { alignItems: 'flex-end', gap: 5 },
  time: { fontSize: 11, color: colors.textTertiary },
  badge: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: { color: colors.white, fontSize: 11, fontWeight: '700' },
});
