import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Share, TextInput, Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import QRCode from 'react-native-qrcode-svg';
import {
  Pencil, Share2, Scan, Copy, Check,
  Star, Globe, Search,
} from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import IdentityService from '../services/crypto/IdentityService';
import QRService from '../services/crypto/QRService';
import SignalingService from '../services/webrtc/SignalingService';
import { useTheme } from '../theme/ThemeContext';
import Avatar from '../components/Avatar';

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { colors, isDark } = useTheme();
  const styles = getStyles(colors);
  
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [peerId, setPeerId] = useState('');
  const [qrData, setQrData] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const identity = IdentityService.getIdentity();
    if (identity) {
      setName(identity.displayName);
      setNameInput(identity.displayName);
      setUsername(identity.username ?? '');
      setPeerId(`nexus://${identity.peerId}`);
      setQrData(QRService.encode(identity.peerId, identity.publicKey, identity.displayName));
    }
  }, []);

  const saveName = () => {
    if (!nameInput.trim()) return;
    IdentityService.setDisplayName(nameInput.trim());
    setName(nameInput.trim());
    setEditingName(false);
    const identity = IdentityService.getIdentity()!;
    setQrData(QRService.encode(identity.peerId, identity.publicKey, nameInput.trim()));
  };

  const copyPeerId = async () => {
    await Clipboard.setStringAsync(peerId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareProfile = async () => {
    await Share.share({ message: `Add me on NEXUS!\nPeer ID: ${peerId}`, title: 'My NEXUS Profile' });
  };

  const registerUsername = () => {
    Alert.prompt(
      'Set Username',
      'Choose a username so people can find you worldwide.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: (u) => {
            if (!u) return;
            const clean = u.toLowerCase().replace(/[^a-z0-9_.]/g, '');
            setUsername(clean);
            SignalingService.registerUsername(clean);
          },
        },
      ],
      'plain-text',
      username
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>My Profile</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('Search')}>
            <Search size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={shareProfile}>
            <Share2 size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <Avatar name={name} size="xl" />
        </View>

        {/* Name */}
        <View style={styles.nameSection}>
          {editingName ? (
            <View style={styles.nameEdit}>
              <TextInput
                style={styles.nameInput}
                value={nameInput}
                onChangeText={setNameInput}
                autoFocus
                onBlur={saveName}
                onSubmitEditing={saveName}
                returnKeyType="done"
                maxLength={32}
              />
              <TouchableOpacity onPress={saveName} style={styles.editBtn}>
                <Check size={18} color={colors.primary} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.nameRow}>
              <Text style={styles.displayName}>{name}</Text>
              <TouchableOpacity onPress={() => setEditingName(true)} style={styles.editBtn}>
                <Pencil size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Username row */}
        <TouchableOpacity style={styles.usernameRow} onPress={registerUsername}>
          <Globe size={14} color={colors.primary} />
          <Text style={styles.usernameText}>
            {username ? `@${username}` : 'Set a worldwide username'}
          </Text>
          <Pencil size={13} color={colors.textTertiary} />
        </TouchableOpacity>

        {/* Peer ID */}
        <TouchableOpacity style={styles.peerIdRow} onPress={copyPeerId}>
          <Text style={styles.peerIdLabel}>Peer ID</Text>
          <Text style={styles.peerIdValue} numberOfLines={1}>{peerId}</Text>
          {copied
            ? <Check size={14} color={colors.success} />
            : <Copy size={14} color={colors.textTertiary} />}
        </TouchableOpacity>

        {/* QR Code */}
        <View style={styles.qrSection}>
          <View style={styles.qrCard}>
            {qrData ? (
              <QRCode
                value={qrData}
                size={190}
                color={colors.textPrimary}
                backgroundColor={colors.white}
              />
            ) : (
              <View style={{ width: 190, height: 190, backgroundColor: colors.surfaceAlt, borderRadius: 8 }} />
            )}
          </View>
          <Text style={styles.qrHint}>Others scan this to add you as a contact</Text>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.btnPrimary} onPress={shareProfile}>
            <Share2 size={18} color={colors.white} />
            <Text style={styles.btnPrimaryText}>Share QR Code</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnOutline} onPress={() => navigation.navigate('QRScanner')}>
            <Scan size={18} color={colors.primary} />
            <Text style={styles.btnOutlineText}>Scan to Add Contact</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnOutline} onPress={() => navigation.navigate('WorldwideSearch')}>
            <Globe size={18} color={colors.primary} />
            <Text style={styles.btnOutlineText}>Find by Username</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnGhost} onPress={() => navigation.navigate('StarredMessages')}>
            <Star size={18} color={colors.textSecondary} />
            <Text style={styles.btnGhostText}>Starred Messages</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  title: { fontSize: 24, fontWeight: '700', color: colors.textPrimary },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 24, paddingTop: 28, alignItems: 'center' },
  avatarSection: { marginBottom: 14 },
  nameSection: { marginBottom: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  displayName: { fontSize: 22, fontWeight: '700', color: colors.textPrimary },
  editBtn: { padding: 4 },
  nameEdit: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameInput: { fontSize: 22, fontWeight: '700', color: colors.textPrimary, borderBottomWidth: 2, borderBottomColor: colors.primary, minWidth: 120, paddingBottom: 2 },
  usernameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  usernameText: { fontSize: 14, color: colors.primary, fontWeight: '500' },
  peerIdRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 24, maxWidth: '100%' },
  peerIdLabel: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  peerIdValue: { flex: 1, fontSize: 11, color: colors.textSecondary, fontFamily: 'Courier' },
  qrSection: { alignItems: 'center', gap: 10, marginBottom: 24 },
  qrCard: { padding: 16, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1.5, borderColor: colors.border, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 },
  qrHint: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  actions: { width: '100%', gap: 10 },
  btnPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14 },
  btnPrimaryText: { color: colors.white, fontWeight: '700', fontSize: 15 },
  btnOutline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.background, borderRadius: 12, borderWidth: 1.5, borderColor: colors.primary, paddingVertical: 13 },
  btnOutlineText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  btnGhost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: 12, paddingVertical: 13 },
  btnGhostText: { color: colors.textSecondary, fontWeight: '600', fontSize: 15 },
});
