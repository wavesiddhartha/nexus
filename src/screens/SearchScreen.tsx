import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  FlatList, TouchableOpacity, SectionList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Search, X, MessageCircle, User, ArrowLeft } from 'lucide-react-native';
import { format } from 'date-fns';
import { useContactsStore } from '../store/contactsStore';
import { useChatsStore } from '../store/chatsStore';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';
import { Contact, Message } from '../types';

interface SearchResult {
  type: 'contact' | 'message';
  contact?: Contact;
  message?: Message;
  peerId?: string;
  peerName?: string;
  avatarColor?: string;
}

export default function SearchScreen() {
  const navigation = useNavigation<any>();
  const { contacts } = useContactsStore();
  const { messages } = useChatsStore();
  const [query, setQuery] = useState('');
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const results = useCallback((): { title: string; data: SearchResult[] }[] => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();

    // Search contacts
    const contactResults: SearchResult[] = contacts
      .filter(c => c.displayName.toLowerCase().includes(q) || c.username?.toLowerCase().includes(q))
      .map(c => ({ type: 'contact', contact: c }));

    // Search messages
    const messageResults: SearchResult[] = [];
    for (const [peerId, msgs] of Object.entries(messages)) {
      const contact = contacts.find(c => c.id === peerId);
      for (const msg of msgs) {
        if (msg.type === 'text' && msg.content.toLowerCase().includes(q)) {
          messageResults.push({
            type: 'message',
            message: msg,
            peerId,
            peerName: contact?.displayName ?? 'Unknown',
            avatarColor: contact?.avatarColor,
          });
        }
      }
    }
    // Sort messages by recency
    messageResults.sort((a, b) => (b.message?.timestamp ?? 0) - (a.message?.timestamp ?? 0));

    const sections = [];
    if (contactResults.length > 0) sections.push({ title: 'Contacts', data: contactResults });
    if (messageResults.length > 0) sections.push({ title: `Messages (${messageResults.length})`, data: messageResults.slice(0, 30) });
    return sections;
  }, [query, contacts, messages]);

  const highlight = (text: string, query: string) => {
    if (!query) return <Text>{text}</Text>;
    const parts = text.split(new RegExp(`(${query})`, 'gi'));
    return (
      <Text>
        {parts.map((part, i) =>
          part.toLowerCase() === query.toLowerCase()
            ? <Text key={i} style={styles.highlight}>{part}</Text>
            : <Text key={i}>{part}</Text>
        )}
      </Text>
    );
  };

  const sections = results();
  const totalResults = sections.reduce((sum, s) => sum + s.data.length, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Search bar */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.primary} />
        </TouchableOpacity>
        <View style={styles.searchBar}>
          <Search size={16} color={colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search messages and contacts..."
            placeholderTextColor={colors.textTertiary}
            value={query}
            onChangeText={setQuery}
            autoFocus
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <X size={16} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {query.trim() === '' ? (
        <View style={styles.emptyState}>
          <Search size={48} color={colors.primaryMid} />
          <Text style={styles.emptyTitle}>Search NEXUS</Text>
          <Text style={styles.emptyText}>Search across all your contacts and messages</Text>
        </View>
      ) : sections.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.noResultsTitle}>No results</Text>
          <Text style={styles.noResultsText}>No matches for "{query}"</Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item, index) => `${item.type}-${index}`}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
            </View>
          )}
          renderItem={({ item }) => {
            if (item.type === 'contact' && item.contact) {
              return (
                <TouchableOpacity
                  style={styles.row}
                  onPress={() => navigation.navigate('Chat', {
                    peerId: item.contact!.id,
                    name: item.contact!.displayName,
                    avatarColor: item.contact!.avatarColor,
                  })}
                  activeOpacity={0.7}
                >
                  <Avatar name={item.contact.displayName} size="sm" color={item.contact.avatarColor} />
                  <View style={styles.rowInfo}>
                    <View style={styles.rowTop}>
                      <User size={12} color={colors.primary} />
                      <Text style={styles.rowName}>{highlight(item.contact.displayName, query)}</Text>
                    </View>
                    {item.contact.username && (
                      <Text style={styles.rowSub}>@{item.contact.username}</Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            }
            if (item.type === 'message' && item.message) {
              return (
                <TouchableOpacity
                  style={styles.row}
                  onPress={() => navigation.navigate('Chat', {
                    peerId: item.peerId,
                    name: item.peerName,
                    avatarColor: item.avatarColor,
                  })}
                  activeOpacity={0.7}
                >
                  <Avatar name={item.peerName ?? '?'} size="sm" color={item.avatarColor} />
                  <View style={styles.rowInfo}>
                    <View style={styles.rowTop}>
                      <MessageCircle size={12} color={colors.textTertiary} />
                      <Text style={styles.rowName}>{item.peerName}</Text>
                      <Text style={styles.rowTime}>
                        {format(new Date(item.message.timestamp), 'MMM d')}
                      </Text>
                    </View>
                    <Text style={styles.rowPreview} numberOfLines={2}>
                      {item.message.direction === 'sent' ? 'You: ' : ''}
                      {highlight(item.message.content, query)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            }
            return null;
          }}
        />
      )}
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: 8, backgroundColor: colors.headerBg },
  backBtn: { padding: 4 },
  searchBar: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontSize: 15, color: colors.textPrimary, paddingVertical: 9 },
  sectionHeader: { paddingHorizontal: 16, paddingVertical: 10, paddingTop: 16, backgroundColor: colors.background },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 12, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, backgroundColor: colors.cardBg },
  rowInfo: { flex: 1, gap: 3 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowName: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  rowTime: { fontSize: 11, color: colors.textTertiary },
  rowSub: { fontSize: 12, color: colors.primary },
  rowPreview: { fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
  highlight: { backgroundColor: colors.primaryLight, color: colors.primary, fontWeight: '700' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: colors.textPrimary, marginTop: 12 },
  emptyText: { fontSize: 14, color: colors.textSecondary, textAlign: 'center' },
  noResultsTitle: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
  noResultsText: { fontSize: 14, color: colors.textSecondary },
});
