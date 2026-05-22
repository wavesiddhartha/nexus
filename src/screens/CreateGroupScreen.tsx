import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  TextInput, FlatList, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, Check, Users } from 'lucide-react-native';
import { useContactsStore } from '../store/contactsStore';
import { useGroupStore } from '../store/groupStore';
import IdentityService from '../services/crypto/IdentityService';
import Avatar from '../components/Avatar';
import { useTheme } from '../theme/ThemeContext';

export default function CreateGroupScreen() {
  const navigation = useNavigation<any>();
  const { contacts } = useContactsStore();
  const { createGroup } = useGroupStore();
  const [groupName, setGroupName] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleCreate = () => {
    if (!groupName.trim()) { Alert.alert('Name required', 'Please enter a group name.'); return; }
    if (selected.size === 0) { Alert.alert('Members required', 'Select at least one member.'); return; }
    const myId = IdentityService.getPeerId();
    const group = createGroup(groupName.trim(), [myId, ...Array.from(selected)], myId);
    navigation.replace('GroupChat', { groupId: group.id });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>New Group</Text>
        <TouchableOpacity style={styles.createBtn} onPress={handleCreate} disabled={!groupName.trim() || selected.size === 0}>
          <Text style={[styles.createText, (!groupName.trim() || selected.size === 0) && { opacity: 0.4 }]}>Create</Text>
        </TouchableOpacity>
      </View>

      {/* Group name input */}
      <View style={styles.nameSection}>
        <View style={styles.groupIconPreview}>
          <Users size={28} color={colors.white} />
        </View>
        <TextInput
          style={styles.nameInput}
          placeholder="Group name..."
          placeholderTextColor={colors.textTertiary}
          value={groupName}
          onChangeText={setGroupName}
          maxLength={32}
          autoFocus
        />
      </View>

      <Text style={styles.sectionLabel}>Add Members ({selected.size} selected)</Text>

      <FlatList
        data={contacts}
        keyExtractor={c => c.id}
        renderItem={({ item }) => {
          const isSelected = selected.has(item.id);
          return (
            <TouchableOpacity style={styles.row} onPress={() => toggle(item.id)} activeOpacity={0.7}>
              <Avatar name={item.displayName} size="sm" color={item.avatarColor} />
              <Text style={styles.contactName}>{item.displayName}</Text>
              <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
                {isSelected && <Check size={14} color={colors.white} />}
              </View>
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 68 }} />}
      />
    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, backgroundColor: colors.headerBg },
  backBtn: { padding: 4 },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.textPrimary, textAlign: 'center' },
  createBtn: { padding: 4 },
  createText: { fontSize: 16, fontWeight: '700', color: colors.primary },
  nameSection: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  groupIconPreview: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  nameInput: { flex: 1, fontSize: 17, color: colors.textPrimary, borderBottomWidth: 2, borderBottomColor: colors.primary, paddingBottom: 4 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: 16, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  contactName: { flex: 1, fontSize: 15, fontWeight: '500', color: colors.textPrimary },
  checkbox: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
});
