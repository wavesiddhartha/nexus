import React, { useEffect, useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  TextInput, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { QrCode, Bell, Plus, Wifi, Users, Search } from 'lucide-react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat,
  withSequence, withTiming, FadeInDown,
} from 'react-native-reanimated';
import { useContactsStore } from '../store/contactsStore';
import { useChatsStore } from '../store/chatsStore';
import { useGroupStore } from '../store/groupStore';
import ContactCard from '../components/ContactCard';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';
import { NearbyPeer, Contact } from '../types';

function NearbyCard({ peer, onPress }: { peer: NearbyPeer; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const pulse = useSharedValue(0.85);
  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(withTiming(1.18, { duration: 1100 }), withTiming(0.85, { duration: 1100 })),
      -1, true
    );
  }, []);
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: 1 - (pulse.value - 0.85) * 1.4,
  }));
  return (
    <TouchableOpacity style={styles.nearbyCard} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.nearbyAvatarWrap}>
        <Animated.View style={[styles.pulseRing, ringStyle]} />
        <Avatar name={peer.displayName} size="md" />
      </View>
      <Text style={styles.nearbyName} numberOfLines={1}>{peer.displayName.split(' ')[0]}</Text>
      <View style={styles.nearbyBadge}>
        <Wifi size={9} color={colors.primary} />
        <Text style={styles.nearbyBadgeText}>{peer.discoveredVia === 'ble' ? 'BT' : 'WiFi'}</Text>
      </View>
    </TouchableOpacity>
  );
}

function GroupRow({ group, lastMsg, onPress }: { group: any; lastMsg: any; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  return (
    <TouchableOpacity style={styles.groupRow} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.groupAvatar, { backgroundColor: group.avatarColor ?? colors.primary }]}>
        <Users size={20} color={colors.white} />
      </View>
      <View style={styles.groupInfo}>
        <Text style={styles.groupName}>{group.name}</Text>
        <Text style={styles.groupPreview} numberOfLines={1}>
          {lastMsg ? lastMsg.content : `${group.memberIds.length} members`}
        </Text>
      </View>
      <View style={styles.groupMeta}>
        {lastMsg && <Text style={styles.groupTime}>{new Date(lastMsg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>}
      </View>
    </TouchableOpacity>
  );
}

type Tab = 'chats' | 'groups';

export default function ContactsScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const { contacts, nearbyPeers, unreadCounts, loadContacts } = useContactsStore();
  const { getLastMessage } = useChatsStore();
  const { groups, getLastGroupMessage } = useGroupStore();
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>('chats');

  useEffect(() => { loadContacts(); }, []);

  const filtered = contacts.filter(c =>
    c.displayName.toLowerCase().includes(search.toLowerCase()) && !c.isBlocked
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadContacts();
    setRefreshing(false);
  }, []);

  const openChat = (c: Contact) =>
    navigation.navigate('Chat', { peerId: c.id, name: c.displayName, avatarColor: c.avatarColor });

  const openNearbyChat = (peer: NearbyPeer) =>
    navigation.navigate('Chat', { peerId: peer.peerId, name: peer.displayName });

  // Sort contacts: unread first, then by last message time
  const sorted = [...filtered].sort((a, b) => {
    const ua = unreadCounts[a.id] ?? 0;
    const ub = unreadCounts[b.id] ?? 0;
    if (ua !== ub) return ub - ua;
    const ma = getLastMessage(a.id);
    const mb = getLastMessage(b.id);
    return (mb?.timestamp ?? 0) - (ma?.timestamp ?? 0);
  });

  const totalUnread = Object.values(unreadCounts).reduce((a, b) => a + b, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>NEXUS</Text>
        <View style={styles.headerRight}>
          {totalUnread > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{totalUnread}</Text>
            </View>
          )}
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('QRScanner')}>
            <QrCode size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn}>
            <Bell size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Search size={16} color={colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search..."
            placeholderTextColor={colors.textTertiary}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['chats','groups'] as Tab[]).map(t => (
          <TouchableOpacity key={t} style={[styles.tab, tab===t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab===t && styles.tabTextActive]}>
              {t === 'chats' ? 'Chats' : 'Groups'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {tab === 'chats' && (
          <>
            {/* Nearby section */}
            {nearbyPeers.length > 0 && (
              <View>
                <View style={styles.sectionHeader}>
                  <Wifi size={12} color={colors.primary} />
                  <Text style={styles.sectionLabel}>Nearby</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.nearbyRow}>
                  {nearbyPeers.map((peer, i) => (
                    <Animated.View key={peer.peerId} entering={FadeInDown.delay(i * 60)}>
                      <NearbyCard peer={peer} onPress={() => openNearbyChat(peer)} />
                    </Animated.View>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Contacts */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLabel}>
                {search ? `Results (${filtered.length})` : 'Contacts'}
              </Text>
            </View>

            {sorted.length === 0 ? (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Plus size={32} color={colors.primaryMid} />
                </View>
                <Text style={styles.emptyTitle}>No contacts yet</Text>
                <Text style={styles.emptyText}>Scan a QR code to add your first contact</Text>
                <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('QRScanner')}>
                  <QrCode size={18} color={colors.white} />
                  <Text style={styles.emptyBtnText}>Scan QR Code</Text>
                </TouchableOpacity>
              </View>
            ) : (
              sorted.map((contact, i) => (
                <Animated.View key={contact.id} entering={FadeInDown.delay(i * 40)}>
                  <ContactCard
                    contact={contact}
                    lastMessage={getLastMessage(contact.id)}
                    unreadCount={unreadCounts[contact.id] ?? 0}
                    isOnline={nearbyPeers.some(p => p.peerId === contact.id)}
                    onPress={() => openChat(contact)}
                  />
                </Animated.View>
              ))
            )}
          </>
        )}

        {tab === 'groups' && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLabel}>Groups</Text>
            </View>
            {groups.length === 0 ? (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Users size={32} color={colors.primaryMid} />
                </View>
                <Text style={styles.emptyTitle}>No groups yet</Text>
                <Text style={styles.emptyText}>Create a group to chat with multiple people</Text>
                <TouchableOpacity
                  style={styles.emptyBtn}
                  onPress={() => navigation.navigate('CreateGroup')}
                >
                  <Plus size={18} color={colors.white} />
                  <Text style={styles.emptyBtnText}>Create Group</Text>
                </TouchableOpacity>
              </View>
            ) : (
              groups.map((group, i) => (
                <Animated.View key={group.id} entering={FadeInDown.delay(i * 40)}>
                  <GroupRow
                    group={group}
                    lastMsg={getLastGroupMessage(group.id)}
                    onPress={() => navigation.navigate('GroupChat', { groupId: group.id })}
                  />
                </Animated.View>
              ))
            )}
          </>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => tab === 'groups'
          ? navigation.navigate('CreateGroup')
          : navigation.navigate('QRScanner')
        }
      >
        <Plus size={26} color={colors.white} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4, backgroundColor: colors.background },
  logo: { fontSize: 26, fontWeight: '800', color: colors.primary, letterSpacing: -1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unreadBadge: { backgroundColor: colors.primary, borderRadius: 10, minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  unreadBadgeText: { color: colors.white, fontSize: 11, fontWeight: '700' },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  searchRow: { paddingHorizontal: 16, paddingBottom: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontSize: 14, color: colors.textPrimary, paddingVertical: 9 },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 4, marginBottom: 4 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', backgroundColor: colors.surfaceAlt },
  tabActive: { backgroundColor: colors.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  tabTextActive: { color: colors.white },
  scroll: { flex: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, paddingTop: 12 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6 },
  nearbyRow: { paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  nearbyCard: { width: 72, alignItems: 'center', gap: 6 },
  nearbyAvatarWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  pulseRing: { position: 'absolute', width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: colors.primary },
  nearbyName: { fontSize: 11, color: colors.textSecondary, fontWeight: '500', textAlign: 'center' },
  nearbyBadge: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.primaryLight, borderRadius: 8, paddingHorizontal: 5, paddingVertical: 2 },
  nearbyBadgeText: { fontSize: 9, color: colors.primary, fontWeight: '700' },
  groupRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: 12, backgroundColor: colors.cardBg },
  groupAvatar: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  groupInfo: { flex: 1 },
  groupName: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  groupPreview: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  groupMeta: { alignItems: 'flex-end' },
  groupTime: { fontSize: 11, color: colors.textTertiary },
  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32, gap: 12 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
  emptyText: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24, marginTop: 8 },
  emptyBtnText: { color: colors.white, fontWeight: '600', fontSize: 15 },
  fab: { position: 'absolute', bottom: 88, right: 16, width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
});
