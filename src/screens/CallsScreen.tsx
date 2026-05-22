import React, { useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Phone, PhoneIncoming, PhoneOutgoing, PhoneMissed, Video, PhoneCall } from 'lucide-react-native';
import { format } from 'date-fns';
import { useCallStore } from '../store/callStore';
import { useContactsStore } from '../store/contactsStore';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';
import { CallRecord } from '../types';

function CallIcon({ record }: { record: CallRecord }) {
  const { colors } = useTheme();
  const isMissed = record.status === 'missed' || record.status === 'declined';
  const iconColor = isMissed ? colors.error : colors.primary;
  if (isMissed) return <PhoneMissed size={14} color={iconColor} />;
  if (record.direction === 'incoming') return <PhoneIncoming size={14} color={iconColor} />;
  return <PhoneOutgoing size={14} color={iconColor} />;
}

function formatDuration(secs?: number): string {
  if (!secs) return '';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${s}s`;
}

export default function CallsScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const { callRecords, loadCallRecords } = useCallStore();
  const { contacts } = useContactsStore();

  useEffect(() => { loadCallRecords(); }, []);

  const getContact = (peerId: string) => contacts.find(c => c.id === peerId);

  const startCall = (peerId: string, peerName: string, avatarColor: string) => {
    navigation.navigate('Chat', { peerId, name: peerName, avatarColor });
  };

  if (callRecords.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.title}>Calls</Text>
        </View>
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <PhoneCall size={36} color={colors.primaryMid} />
          </View>
          <Text style={styles.emptyTitle}>No calls yet</Text>
          <Text style={styles.emptyText}>Your call history appears here</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Calls</Text>
      </View>
      <FlatList
        data={callRecords}
        keyExtractor={r => r.id}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const contact = getContact(item.peerId);
          const avatarColor = contact?.avatarColor ?? colors.primary;
          const isMissed = item.status === 'missed' || item.status === 'declined';
          return (
            <TouchableOpacity
              style={styles.row}
              onPress={() => startCall(item.peerId, item.peerName, avatarColor)}
              activeOpacity={0.7}
            >
              <Avatar name={item.peerName} size="md" color={avatarColor} />
              <View style={styles.info}>
                <View style={styles.nameRow}>
                  <Text style={[styles.name, isMissed && styles.nameMissed]}>
                    {item.peerName}
                  </Text>
                  <CallIcon record={item} />
                  {item.type === 'video' && <Video size={12} color={colors.textSecondary} />}
                </View>
                <Text style={styles.meta}>
                  {format(new Date(item.startedAt), 'MMM d · h:mm a')}
                  {item.duration ? ` · ${formatDuration(item.duration)}` : ''}
                  {' · Encrypted'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.callBtn}
                onPress={() => startCall(item.peerId, item.peerName, avatarColor)}
              >
                <Phone size={18} color={colors.primary} />
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 72 }} />}
      />
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  title: { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12, backgroundColor: colors.background },
  info: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  nameMissed: { color: colors.error },
  meta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  callBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: colors.textPrimary },
  emptyText: { fontSize: 14, color: colors.textSecondary },
});
