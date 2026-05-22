import { create } from 'zustand';
import { ActiveCall, CallRecord, CallType } from '../types';
import Database from '../services/db/Database';
import { v4 as uuidv4 } from 'uuid';

interface CallState {
  activeCall: ActiveCall | null;
  callRecords: CallRecord[];
  incomingCall: { peerId: string; peerName: string; peerAvatarColor: string; type: CallType } | null;

  loadCallRecords: () => Promise<void>;
  startOutgoingCall: (peerId: string, peerName: string, peerAvatarColor: string, type: CallType) => void;
  receiveIncomingCall: (peerId: string, peerName: string, peerAvatarColor: string, type: CallType) => void;
  acceptCall: () => void;
  declineCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleSpeaker: () => void;
  toggleCamera: () => void;
  updateCallStatus: (status: ActiveCall['status']) => void;
}

export const useCallStore = create<CallState>((set, get) => ({
  activeCall: null,
  callRecords: [],
  incomingCall: null,

  loadCallRecords: async () => {
    const rows = await Database.getCallRecords(50);
    const records: CallRecord[] = rows.map(r => ({
      id: r.id,
      peerId: r.peer_id,
      peerName: r.peer_name,
      type: r.type as CallRecord['type'],
      direction: r.direction as CallRecord['direction'],
      status: r.status as CallRecord['status'],
      startedAt: r.started_at,
      duration: r.duration,
    }));
    set({ callRecords: records });
  },

  startOutgoingCall: (peerId, peerName, peerAvatarColor, type) => {
    set({
      activeCall: {
        peerId, peerName, peerAvatarColor, type,
        status: 'calling',
        direction: 'outgoing',
        startedAt: Date.now(),
        isMuted: false,
        isSpeaker: false,
        isCameraOff: false,
      },
    });
  },

  receiveIncomingCall: (peerId, peerName, peerAvatarColor, type) => {
    set({ incomingCall: { peerId, peerName, peerAvatarColor, type } });
  },

  acceptCall: () => {
    const { incomingCall } = get();
    if (!incomingCall) return;
    set({
      activeCall: {
        ...incomingCall,
        status: 'active',
        direction: 'incoming',
        startedAt: Date.now(),
        isMuted: false,
        isSpeaker: false,
        isCameraOff: false,
      },
      incomingCall: null,
    });
  },

  declineCall: () => {
    const { incomingCall } = get();
    if (incomingCall) {
      Database.saveCallRecord({
        id: uuidv4(),
        peer_id: incomingCall.peerId,
        peer_name: incomingCall.peerName,
        type: incomingCall.type,
        direction: 'incoming',
        status: 'declined',
        started_at: Date.now(),
      });
    }
    set({ incomingCall: null });
  },

  endCall: () => {
    const { activeCall } = get();
    if (activeCall?.startedAt) {
      const duration = Math.floor((Date.now() - activeCall.startedAt) / 1000);
      Database.saveCallRecord({
        id: uuidv4(),
        peer_id: activeCall.peerId,
        peer_name: activeCall.peerName,
        type: activeCall.type,
        direction: activeCall.direction,
        status: 'answered',
        started_at: activeCall.startedAt,
        duration,
      });
      get().loadCallRecords();
    }
    set({ activeCall: null, incomingCall: null });
  },

  toggleMute: () => {
    set(s => ({
      activeCall: s.activeCall ? { ...s.activeCall, isMuted: !s.activeCall.isMuted } : null,
    }));
  },

  toggleSpeaker: () => {
    set(s => ({
      activeCall: s.activeCall ? { ...s.activeCall, isSpeaker: !s.activeCall.isSpeaker } : null,
    }));
  },

  toggleCamera: () => {
    set(s => ({
      activeCall: s.activeCall ? { ...s.activeCall, isCameraOff: !s.activeCall.isCameraOff } : null,
    }));
  },

  updateCallStatus: (status) => {
    set(s => ({
      activeCall: s.activeCall ? { ...s.activeCall, status } : null,
    }));
  },
}));
