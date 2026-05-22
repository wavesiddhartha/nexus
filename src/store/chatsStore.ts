import { create } from 'zustand';
import { Message } from '../types';
import Database from '../services/db/Database';
import { v4 as uuidv4 } from 'uuid';

interface ChatsState {
  messages: Record<string, Message[]>;   // keyed by peerId
  typingPeers: Record<string, boolean>;
  loading: Record<string, boolean>;

  loadMessages: (peerId: string) => Promise<void>;
  addMessage: (msg: Message) => void;
  sendMessage: (peerId: string, content: string, type?: Message['type'], fileInfo?: Message['fileInfo']) => Message;
  receiveMessage: (peerId: string, content: string, type: Message['type'], id: string, fileInfo?: Message['fileInfo']) => void;
  updateStatus: (peerId: string, messageId: string, status: Message['status']) => void;
  setTyping: (peerId: string, isTyping: boolean) => void;
  deleteMessage: (peerId: string, messageId: string) => void;
  getLastMessage: (peerId: string) => Message | null;
}

export const useChatsStore = create<ChatsState>((set, get) => ({
  messages: {},
  typingPeers: {},
  loading: {},

  loadMessages: async (peerId) => {
    set(s => ({ loading: { ...s.loading, [peerId]: true } }));
    const rows = await Database.getMessages(peerId, 50);
    const messages: Message[] = rows.map(r => ({
      id: r.id,
      peerId: r.peer_id,
      content: r.content,
      type: r.type as Message['type'],
      direction: r.direction as Message['direction'],
      timestamp: r.timestamp,
      status: r.status as Message['status'],
      fileInfo: r.file_name ? {
        name: r.file_name,
        size: r.file_size ?? 0,
        mimeType: r.file_mime ?? '',
        localUri: r.file_uri,
      } : undefined,
    }));
    set(s => ({
      messages: { ...s.messages, [peerId]: messages },
      loading: { ...s.loading, [peerId]: false },
    }));
  },

  addMessage: (msg) => {
    Database.saveMessage({
      id: msg.id,
      peer_id: msg.peerId,
      content: msg.content,
      type: msg.type,
      direction: msg.direction,
      timestamp: msg.timestamp,
      status: msg.status,
      file_name: msg.fileInfo?.name,
      file_size: msg.fileInfo?.size,
      file_mime: msg.fileInfo?.mimeType,
      file_uri: msg.fileInfo?.localUri,
    });
    set(s => ({
      messages: {
        ...s.messages,
        [msg.peerId]: [...(s.messages[msg.peerId] ?? []), msg],
      },
    }));
  },

  sendMessage: (peerId, content, type = 'text', fileInfo?: Message['fileInfo']) => {
    const msg: Message = {
      id: uuidv4(),
      peerId,
      content,
      type,
      direction: 'sent',
      timestamp: Date.now(),
      status: 'sending',
      fileInfo,
    };
    get().addMessage(msg);
    return msg;
  },

  receiveMessage: (peerId, content, type, id, fileInfo?: Message['fileInfo']) => {
    const msg: Message = {
      id: id || uuidv4(),
      peerId,
      content,
      type,
      direction: 'received',
      timestamp: Date.now(),
      status: 'delivered',
      fileInfo,
    };
    get().addMessage(msg);
  },

  updateStatus: (peerId, messageId, status) => {
    Database.updateMessageStatus(messageId, status);
    set(s => ({
      messages: {
        ...s.messages,
        [peerId]: (s.messages[peerId] ?? []).map(m =>
          m.id === messageId ? { ...m, status } : m
        ),
      },
    }));
  },

  setTyping: (peerId, isTyping) => {
    set(s => ({ typingPeers: { ...s.typingPeers, [peerId]: isTyping } }));
    if (isTyping) {
      setTimeout(() => {
        set(s => ({ typingPeers: { ...s.typingPeers, [peerId]: false } }));
      }, 4000);
    }
  },

  deleteMessage: (peerId, messageId) => {
    Database.deleteMessage(messageId);
    set(s => ({
      messages: {
        ...s.messages,
        [peerId]: (s.messages[peerId] ?? []).filter(m => m.id !== messageId),
      },
    }));
  },

  getLastMessage: (peerId) => {
    const msgs = get().messages[peerId] ?? [];
    return msgs.length > 0 ? msgs[msgs.length - 1] : null;
  },
}));
