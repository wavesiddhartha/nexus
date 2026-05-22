import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import { ArrowLeft, Image as ImageIcon, FileText, Download } from 'lucide-react-native';
import { format } from 'date-fns';
import { useChatsStore } from '../store/chatsStore';
import { useTheme } from '../theme/ThemeContext';
import { formatFileSize } from '../utils/formatters';

const { width } = Dimensions.get('window');
const TILE = (width - 4) / 3;

type Tab = 'media' | 'files';

export default function MediaGalleryScreen() {
  const { colors } = useTheme();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { peerId, peerName } = route.params;
  const { messages } = useChatsStore();
  const [tab, setTab] = useState<Tab>('media');
  const styles = getStyles(colors);

  const allMessages = messages[peerId] ?? [];
  const mediaItems = allMessages.filter(m => m.type === 'image');
  const fileItems = allMessages.filter(m => m.type === 'file');

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>{peerName}</Text>
        <View style={{ width: 30 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['media', 'files'] as Tab[]).map(t => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            {t === 'media'
              ? <ImageIcon size={14} color={tab === t ? colors.primary : colors.textSecondary} />
              : <FileText size={14} color={tab === t ? colors.primary : colors.textSecondary} />}
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'media' ? `Photos (${mediaItems.length})` : `Files (${fileItems.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'media' ? (
        mediaItems.length === 0 ? (
          <View style={styles.empty}>
            <ImageIcon size={40} color={colors.primaryMid} />
            <Text style={styles.emptyText}>No shared photos yet</Text>
          </View>
        ) : (
          <FlatList
            data={mediaItems}
            keyExtractor={m => m.id}
            numColumns={3}
            contentContainerStyle={styles.grid}
            columnWrapperStyle={{ gap: 2 }}
            ItemSeparatorComponent={() => <View style={{ height: 2 }} />}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.tile}
                onPress={() => navigation.navigate('ImageViewer', { uri: item.fileInfo?.localUri, name: item.fileInfo?.name })}
              >
                <View style={[styles.tilePlaceholder, { backgroundColor: colors.primaryLight }]}>
                  <ImageIcon size={24} color={colors.primary} />
                </View>
                <Text style={styles.tileDate}>
                  {format(new Date(item.timestamp), 'MMM d')}
                </Text>
              </TouchableOpacity>
            )}
          />
        )
      ) : (
        fileItems.length === 0 ? (
          <View style={styles.empty}>
            <FileText size={40} color={colors.primaryMid} />
            <Text style={styles.emptyText}>No shared files yet</Text>
          </View>
        ) : (
          <FlatList
            data={fileItems}
            keyExtractor={m => m.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: 8 }}
            renderItem={({ item }) => (
              <View style={styles.fileRow}>
                <View style={styles.fileIcon}>
                  <FileText size={22} color={colors.primary} />
                </View>
                <View style={styles.fileInfo}>
                  <Text style={styles.fileName} numberOfLines={1}>{item.fileInfo?.name ?? 'File'}</Text>
                  <Text style={styles.fileMeta}>
                    {formatFileSize(item.fileInfo?.size ?? 0)} · {format(new Date(item.timestamp), 'MMM d, yyyy')}
                  </Text>
                </View>
                <TouchableOpacity style={styles.downloadBtn}>
                  <Download size={18} color={colors.primary} />
                </TouchableOpacity>
              </View>
            )}
            ItemSeparatorComponent={() => (
              <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 64 }} />
            )}
          />
        )
      )}
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  backBtn: { padding: 4 },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: colors.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  tabTextActive: { color: colors.primary },
  grid: { padding: 2 },
  tile: { width: TILE, height: TILE, overflow: 'hidden' },
  tilePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tileDate: { position: 'absolute', bottom: 4, left: 4, fontSize: 10, color: colors.white, fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: { fontSize: 15, color: colors.textSecondary },
  fileRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, gap: 12 },
  fileIcon: { width: 44, height: 44, borderRadius: 10, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  fileInfo: { flex: 1 },
  fileName: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  fileMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  downloadBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
});
