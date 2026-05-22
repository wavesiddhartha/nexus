import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, Search, Globe, UserPlus, CheckCircle } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import SignalingService from '../services/webrtc/SignalingService';
import { useContactsStore } from '../store/contactsStore';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';

interface FoundPeer {
  peerId: string;
  username: string;
  displayName: string;
}

export default function WorldwideSearchScreen() {
  const navigation = useNavigation<any>();
  const { addContact, contacts } = useContactsStore();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FoundPeer | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [added, setAdded] = useState(false);
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const isAlreadyContact = result ? contacts.some(c => c.id === result.peerId) : false;

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setResult(null);
    setNotFound(false);
    setAdded(false);

    SignalingService.lookupUsername(query.trim(), (peerId) => {
      setLoading(false);
      if (peerId) {
        setResult({ peerId, username: query.trim(), displayName: query.trim() });
      } else {
        setNotFound(true);
      }
    });

    // Timeout fallback
    setTimeout(() => {
      setLoading(false);
      if (!result) setNotFound(true);
    }, 8000);
  };

  const handleAdd = async () => {
    if (!result) return;
    await addContact({
      id: result.peerId,
      displayName: result.displayName,
      publicKey: '',
      username: result.username,
    });
    setAdded(true);
  };

  const handleChat = () => {
    if (!result) return;
    navigation.navigate('Chat', { peerId: result.peerId, name: result.displayName });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>Find by Username</Text>
        <View style={{ width: 30 }} />
      </View>

      <View style={styles.body}>
        <View style={styles.explainer}>
          <Globe size={32} color={colors.primary} />
          <Text style={styles.explainerTitle}>Worldwide Search</Text>
          <Text style={styles.explainerText}>
            Find NEXUS users anywhere in the world by their username. They must have "Worldwide ID Visible" enabled in their Settings.
          </Text>
        </View>

        {/* Input */}
        <View style={styles.inputRow}>
          <View style={styles.atSign}>
            <Text style={styles.atText}>@</Text>
          </View>
          <TextInput
            style={styles.input}
            placeholder="username"
            placeholderTextColor={colors.textTertiary}
            value={query}
            onChangeText={t => { setQuery(t.replace(/\s/g, '')); setNotFound(false); setResult(null); }}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={search}
          />
          <TouchableOpacity
            style={[styles.searchBtn, (!query.trim() || loading) && styles.searchBtnDisabled]}
            onPress={search}
            disabled={!query.trim() || loading}
          >
            {loading
              ? <ActivityIndicator size="small" color={colors.white} />
              : <Search size={18} color={colors.white} />}
          </TouchableOpacity>
        </View>

        {/* Results */}
        {result && (
          <Animated.View entering={FadeIn.duration(300)} style={styles.resultCard}>
            <Avatar name={result.displayName} size="lg" />
            <View style={styles.resultInfo}>
              <Text style={styles.resultName}>{result.displayName}</Text>
              <Text style={styles.resultUsername}>@{result.username}</Text>
              <Text style={styles.resultPeerId} numberOfLines={1}>
                nexus://{result.peerId.slice(0, 16)}...
              </Text>
            </View>
            <View style={styles.resultActions}>
              {isAlreadyContact || added ? (
                <View style={styles.addedBadge}>
                  <CheckCircle size={14} color={colors.success} />
                  <Text style={styles.addedText}>Added</Text>
                </View>
              ) : (
                <TouchableOpacity style={styles.addBtn} onPress={handleAdd}>
                  <UserPlus size={16} color={colors.white} />
                  <Text style={styles.addBtnText}>Add</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.msgBtn} onPress={handleChat}>
                <Text style={styles.msgBtnText}>Message</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {notFound && (
          <Animated.View entering={FadeIn} style={styles.notFound}>
            <Text style={styles.notFoundTitle}>User not found</Text>
            <Text style={styles.notFoundText}>
              No user with username "@{query}" was found. Make sure they have Worldwide ID enabled.
            </Text>
          </Animated.View>
        )}
      </View>
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, backgroundColor: colors.headerBg },
  backBtn: { padding: 4 },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  body: { flex: 1, paddingHorizontal: 24, paddingTop: 32, gap: 24 },
  explainer: { alignItems: 'center', gap: 10 },
  explainerTitle: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  explainerText: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  atSign: { width: 44, height: 48, backgroundColor: colors.surfaceAlt, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  atText: { fontSize: 18, fontWeight: '600', color: colors.textSecondary },
  input: { flex: 1, height: 48, backgroundColor: colors.surfaceAlt, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, fontSize: 16, color: colors.textPrimary },
  searchBtn: { width: 48, height: 48, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  searchBtnDisabled: { opacity: 0.5 },
  resultCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  resultInfo: { alignItems: 'center', gap: 4 },
  resultName: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  resultUsername: { fontSize: 14, color: colors.primary, fontWeight: '500' },
  resultPeerId: { fontSize: 11, color: colors.textTertiary, fontFamily: 'Courier' },
  resultActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  addBtnText: { color: colors.white, fontWeight: '700', fontSize: 14 },
  addedBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.successLight, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  addedText: { color: colors.successDark, fontWeight: '700', fontSize: 14 },
  msgBtn: { borderRadius: 10, borderWidth: 1.5, borderColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10 },
  msgBtnText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  notFound: { alignItems: 'center', gap: 8 },
  notFoundTitle: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  notFoundText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 19 },
});
