import { create } from 'zustand';
import { Contact, NearbyPeer } from '../types';
import Database from '../services/db/Database';
import { getAvatarColor } from '../theme/colors';

interface ContactsState {
  contacts: Contact[];
  nearbyPeers: NearbyPeer[];
  unreadCounts: Record<string, number>;
  loading: boolean;

  loadContacts: () => Promise<void>;
  addContact: (contact: Omit<Contact, 'addedAt' | 'avatarColor'>) => Promise<void>;
  removeContact: (id: string) => Promise<void>;
  updateLastSeen: (id: string) => void;
  setNearbyPeers: (peers: NearbyPeer[]) => void;
  addNearbyPeer: (peer: NearbyPeer) => void;
  removeNearbyPeer: (peerId: string) => void;
  setUnreadCount: (peerId: string, count: number) => void;
  incrementUnread: (peerId: string) => void;
  clearUnread: (peerId: string) => void;
}

export const useContactsStore = create<ContactsState>((set, get) => ({
  contacts: [],
  nearbyPeers: [],
  unreadCounts: {},
  loading: false,

  loadContacts: async () => {
    set({ loading: true });
    const rows = await Database.getContacts();
    const contacts: Contact[] = rows.map(r => ({
      id: r.id,
      displayName: r.display_name,
      publicKey: r.public_key,
      addedAt: r.added_at,
      lastSeen: r.last_seen ?? undefined,
      avatarColor: r.avatar_color ?? getAvatarColor(r.display_name),
    }));
    // Load unread counts
    const unreadCounts: Record<string, number> = {};
    for (const c of contacts) {
      unreadCounts[c.id] = await Database.getUnreadCount(c.id);
    }
    set({ contacts, unreadCounts, loading: false });
  },

  addContact: async (contactData) => {
    const contact: Contact = {
      ...contactData,
      addedAt: Date.now(),
      avatarColor: getAvatarColor(contactData.displayName),
    };
    await Database.saveContact({
      id: contact.id,
      display_name: contact.displayName,
      public_key: contact.publicKey,
      added_at: contact.addedAt,
      avatar_color: contact.avatarColor,
    });
    set(s => ({ contacts: [...s.contacts.filter(c => c.id !== contact.id), contact] }));
  },

  removeContact: async (id) => {
    await Database.deleteContact(id);
    set(s => ({ contacts: s.contacts.filter(c => c.id !== id) }));
  },

  updateLastSeen: (id) => {
    const now = Date.now();
    set(s => ({
      contacts: s.contacts.map(c => c.id === id ? { ...c, lastSeen: now } : c),
    }));
  },

  setNearbyPeers: (peers) => set({ nearbyPeers: peers }),

  addNearbyPeer: (peer) => {
    set(s => ({
      nearbyPeers: [...s.nearbyPeers.filter(p => p.peerId !== peer.peerId), peer],
    }));
  },

  removeNearbyPeer: (peerId) => {
    set(s => ({ nearbyPeers: s.nearbyPeers.filter(p => p.peerId !== peerId) }));
  },

  setUnreadCount: (peerId, count) => {
    set(s => ({ unreadCounts: { ...s.unreadCounts, [peerId]: count } }));
  },

  incrementUnread: (peerId) => {
    set(s => ({
      unreadCounts: { ...s.unreadCounts, [peerId]: (s.unreadCounts[peerId] ?? 0) + 1 },
    }));
  },

  clearUnread: (peerId) => {
    set(s => ({ unreadCounts: { ...s.unreadCounts, [peerId]: 0 } }));
    Database.markAsRead(peerId);
  },
}));
