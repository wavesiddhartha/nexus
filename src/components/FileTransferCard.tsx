import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { FileText, Image as ImageIcon, Download, CheckCircle } from 'lucide-react-native';
import { Message } from '../types';
import { useTheme } from '../theme/ThemeContext';

interface Props { message: Message; }

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FileTransferCard({ message }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  
  const file = message.fileInfo;
  if (!file) return null;
  const isSent = message.direction === 'sent';
  const Icon = file.mimeType?.startsWith('image') ? ImageIcon : FileText;
  const progress = file.transferProgress ?? (message.status === 'sent' ? 100 : 0);
  const done = progress >= 100;

  return (
    <View style={[styles.card, isSent ? styles.cardSent : styles.cardRecv]}>
      <View style={[styles.iconBox, { backgroundColor: isSent ? 'rgba(255,255,255,0.2)' : colors.primaryLight }]}>
        <Icon size={20} color={isSent ? colors.white : colors.primary} />
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, isSent && { color: colors.white }]} numberOfLines={1}>
          {file.name}
        </Text>
        <Text style={[styles.size, isSent && { color: 'rgba(255,255,255,0.7)' }]}>
          {formatSize(file.size)} · Direct P2P
        </Text>
        {!done && (
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        )}
      </View>
      {done && !isSent && (
        <TouchableOpacity style={styles.dlBtn}>
          <Download size={18} color={colors.primary} />
        </TouchableOpacity>
      )}
      {done && isSent && <CheckCircle size={18} color="rgba(255,255,255,0.8)" />}
    </View>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    minWidth: 200,
    maxWidth: 260,
  },
  cardSent: { backgroundColor: colors.primary },
  cardRecv: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  iconBox: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  name: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  size: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  progressBar: { height: 3, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 2, marginTop: 5, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.white, borderRadius: 2 },
  dlBtn: { padding: 4 },
});
