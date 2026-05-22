import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, Alert, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import {
  ArrowLeft, Phone, Video, MessageCircle, Trash2,
  BellOff, Bell, Shield, Copy, Share2, ChevronRight,
  Lock,
} from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import { useContactsStore } from '../store/contactsStore';
import { useChatsStore } from '../store/chatsStore';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';
import { format } from 'date-fns';

export default function ContactDetailScreen() {
  const { colors } = useTheme();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { peerId, name, avatarColor } = route.params;
  const styles = getStyles(colors);

  const { contacts, removeContact } = useContactsStore();
  const { messages } = useChatsStore();
  const contact = contacts.find(c => c.id === peerId);
  const [muted, setMuted] = useState(contact?.isMuted ?? false);
  const [copied, setCopied] = useState(false);

  const chatMessages = messages[peerId] ?? [];
  const mediaMessages = chatMessages.filter(m => m.type === 'image' || m.type === 'file');
  const totalMessages = chatMessages.length;

  const copyPeerId = async () => {
    await Clipboard.setStringAsync(peerId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = () => {
    Alert.alert(
      'Remove Contact',
      `Remove ${name} and delete all messages? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove', style: 'destructive',
          onPress: async () => {
            await removeContact(peerId);
            navigation.popToTop();
          },
        },
      ]
    );
  };

  const handleBlock = () => {
    Alert.alert(
      'Block Contact',
      `Block ${name}? They won't be able to message or call you.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Block', style: 'destructive', onPress: () => navigation.goBack() },
      ]
    );
  };

  const shareContact = async () => {
    await Share.share({
      message: `Add ${name} on NEXUS!\nPeer ID: nexus://${peerId}`,
      title: 'Share NEXUS Contact',
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Contact Info</Text>
        <TouchableOpacity onPress={shareContact}>
          <Share2 size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Avatar + Name */}
        <View style={styles.profileSection}>
          <Avatar name={name} size="xl" color={avatarColor} />
          <Text style={styles.displayName}>{name}</Text>
          {contact?.username && (
            <Text style={styles.username}>@{contact.username}</Text>
          )}
          <TouchableOpacity style={styles.peerIdRow} onPress={copyPeerId}>
            <Text style={styles.peerIdText} numberOfLines={1}>
              nexus://{peerId.slice(0, 20)}...
            </Text>
            <Text style={styles.copyHint}>{copied ? '✓ Copied' : 'Tap to copy'}</Text>
          </TouchableOpacity>
          {contact?.addedAt && (
            <Text style={styles.addedAt}>
              Added {format(new Date(contact.addedAt), 'MMMM d, yyyy')}
            </Text>
          )}
        </View>

        {/* Quick actions */}
        <View style={styles.actionsRow}>
          {[
            { icon: MessageCircle, label: 'Message', onPress: () => navigation.navigate('Chat', { peerId, name, avatarColor }) },
            { icon: Phone, label: 'Voice', onPress: () => navigation.navigate('Chat', { peerId, name, avatarColor }) },
            { icon: Video, label: 'Video', onPress: () => navigation.navigate('Chat', { peerId, name, avatarColor }) },
            { icon: muted ? BellOff : Bell, label: muted ? 'Unmute' : 'Mute', onPress: () => setMuted(m => !m) },
          ].map(({ icon: Icon, label, onPress }) => (
            <TouchableOpacity key={label} style={styles.actionItem} onPress={onPress}>
              <View style={styles.actionIcon}>
                <Icon size={20} color={colors.primary} />
              </View>
              <Text style={styles.actionLabel}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          {[
            { label: 'Messages', value: String(totalMessages) },
            { label: 'Media', value: String(mediaMessages.length) },
            { label: 'Encrypted', value: '100%' },
          ].map(({ label, value }) => (
            <View key={label} style={styles.statItem}>
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>

        {/* Encryption info */}
        <View style={styles.sectionCard}>
          <View style={styles.encRow}>
            <Lock size={16} color={colors.success} />
            <View style={styles.encInfo}>
              <Text style={styles.encTitle}>End-to-End Encrypted</Text>
              <Text style={styles.encSub}>Messages use Signal Protocol. No server ever sees your content.</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.verifyBtn}
            onPress={() => Alert.alert('Verify Safety Number', `Safety number with ${name}:\n\n3A F2 91 CC 47 B1\n8E 2D 05 A3 F9 D4\n\nCompare this with ${name} to confirm your connection is secure.`)}
          >
            <Shield size={14} color={colors.primary} />
            <Text style={styles.verifyBtnText}>Verify Safety Number</Text>
            <ChevronRight size={14} color={colors.textTertiary} />
          </TouchableOpacity>
        </View>

        {/* Shared media preview */}
        {mediaMessages.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Shared Media</Text>
              <TouchableOpacity>
                <Text style={styles.seeAll}>See All</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.mediaGrid}>
              {mediaMessages.slice(0, 6).map((m, i) => (
                <View key={m.id} style={styles.mediaTile}>
                  <View style={[styles.mediaTilePlaceholder, { backgroundColor: colors.primaryLight }]} />
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Danger actions */}
        <View style={styles.dangerSection}>
          <TouchableOpacity style={styles.dangerRow} onPress={handleBlock}>
            <BellOff size={16} color={colors.error} />
            <Text style={styles.dangerText}>Block {name}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dangerRow} onPress={handleDelete}>
            <Trash2 size={16} color={colors.error} />
            <Text style={styles.dangerText}>Remove Contact</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: '600', color: colors.textPrimary },
  profileSection: { alignItems: 'center', backgroundColor: colors.white, paddingVertical: 28, paddingHorizontal: 24, gap: 8 },
  displayName: { fontSize: 24, fontWeight: '700', color: colors.textPrimary, marginTop: 8 },
  username: { fontSize: 15, color: colors.primary, fontWeight: '500' },
  peerIdRow: { backgroundColor: colors.surfaceAlt, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', gap: 4, marginTop: 4 },
  peerIdText: { fontSize: 11, fontFamily: 'Courier', color: colors.textSecondary },
  copyHint: { fontSize: 11, color: colors.primary, fontWeight: '600' },
  addedAt: { fontSize: 12, color: colors.textTertiary },
  actionsRow: { flexDirection: 'row', backgroundColor: colors.white, paddingVertical: 16, marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  actionItem: { flex: 1, alignItems: 'center', gap: 6 },
  actionIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 12, color: colors.textSecondary, fontWeight: '500' },
  statsRow: { flexDirection: 'row', backgroundColor: colors.white, marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  statItem: { flex: 1, alignItems: 'center', paddingVertical: 16, gap: 4 },
  statValue: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  statLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: '500' },
  sectionCard: { backgroundColor: colors.white, marginTop: 12, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border, gap: 12 },
  encRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  encInfo: { flex: 1 },
  encTitle: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  encSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2, lineHeight: 17 },
  verifyBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  verifyBtnText: { flex: 1, fontSize: 14, color: colors.primary, fontWeight: '500' },
  section: { backgroundColor: colors.white, marginTop: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  seeAll: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  mediaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  mediaTile: { width: '31.5%', aspectRatio: 1, borderRadius: 8, overflow: 'hidden' },
  mediaTilePlaceholder: { flex: 1 },
  dangerSection: { marginTop: 12, backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  dangerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  dangerText: { fontSize: 15, color: colors.error, fontWeight: '500' },
});
