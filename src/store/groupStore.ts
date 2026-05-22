import { create } from 'zustand';
import { GroupChat, Message } from '../types';
import { MMKV } from 'react-native-mmkv';
import { v4 as uuidv4 } from 'uuid';
import { getAvatarColor } from '../theme/colors';
import WebRTCService from '../services/webrtc/WebRTCService';
import IdentityService from '../services/crypto/IdentityService';

const storage = new MMKV({ id: 'nexus-groups' });

interface GroupState {
  groups: GroupChat[];
  groupMessages: Record<string, Message[]>;

  loadGroups: () => void;
  createGroup: (name: string, memberIds: string[], createdBy: string) => GroupChat;
  addMember: (groupId: string, peerId: string) => void;
  removeMember: (groupId: string, peerId: string) => void;
  deleteGroup: (groupId: string) => void;
  sendGroupMessage: (groupId: string, content: string, type?: Message['type']) => Message;
  receiveGroupMessage: (groupId: string, msg: Message) => void;
  getLastGroupMessage: (groupId: string) => Message | null;
}

export const useGroupStore = create<GroupState>((set, get) => ({
  groups: [],
  groupMessages: {},

  loadGroups: () => {
    const raw = storage.getString('groups');
    if (raw) {
      try { set({ groups: JSON.parse(raw) }); } catch {}
    }
    const msgRaw = storage.getString('group_messages');
    if (msgRaw) {
      try { set({ groupMessages: JSON.parse(msgRaw) }); } catch {}
    }
  },

  createGroup: (name, memberIds, createdBy) => {
    const group: GroupChat = {
      id: uuidv4(),
      name,
      memberIds,
      createdBy,
      createdAt: Date.now(),
      avatarColor: getAvatarColor(name),
    };
    const groups = [...get().groups, group];
    set({ groups });
    storage.set('groups', JSON.stringify(groups));
    return group;
  },

  addMember: (groupId, peerId) => {
    const groups = get().groups.map(g =>
      g.id === groupId && !g.memberIds.includes(peerId)
        ? { ...g, memberIds: [...g.memberIds, peerId] }
        : g
    );
    set({ groups });
    storage.set('groups', JSON.stringify(groups));
  },

  removeMember: (groupId, peerId) => {
    const groups = get().groups.map(g =>
      g.id === groupId
        ? { ...g, memberIds: g.memberIds.filter(id => id !== peerId) }
        : g
    );
    set({ groups });
    storage.set('groups', JSON.stringify(groups));
  },

  deleteGroup: (groupId) => {
    const groups = get().groups.filter(g => g.id !== groupId);
    const { [groupId]: _, ...rest } = get().groupMessages;
    set({ groups, groupMessages: rest });
    storage.set('groups', JSON.stringify(groups));
  },

  sendGroupMessage: (groupId, content, type = 'text') => {
    const msg: Message = {
      id: uuidv4(),
      peerId: groupId,
      content,
      type,
      direction: 'sent',
      timestamp: Date.now(),
      status: 'sent',
    };
    const msgs = [...(get().groupMessages[groupId] ?? []), msg];
    const groupMessages = { ...get().groupMessages, [groupId]: msgs };
    set({ groupMessages });
    storage.set('group_messages', JSON.stringify(groupMessages));

    // P2P Mesh Broadcast
    const group = get().groups.find(g => g.id === groupId);
    if (group) {
      const myPeerId = IdentityService.getPeerId();
      const otherMembers = group.memberIds.filter(id => id !== myPeerId);
      // Asynchronously broadcast to members
      WebRTCService.sendGroupMessage(groupId, otherMembers, content, type, msg.id)
        .then(success => {
          console.log(`[groupStore] Broadcast group message status: ${success ? 'succeeded' : 'none sent'}`);
        })
        .catch(err => {
          console.error('[groupStore] Failed to broadcast group message:', err);
        });
    }

    return msg;
  },

  receiveGroupMessage: (groupId, msg) => {
    const msgs = [...(get().groupMessages[groupId] ?? []), msg];
    const groupMessages = { ...get().groupMessages, [groupId]: msgs };
    set({ groupMessages });
    storage.set('group_messages', JSON.stringify(groupMessages));
  },

  getLastGroupMessage: (groupId) => {
    const msgs = get().groupMessages[groupId] ?? [];
    return msgs.length > 0 ? msgs[msgs.length - 1] : null;
  },
}));
// alias used in ContactsScreen
