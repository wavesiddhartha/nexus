// ─────────────────────────────────────────────
// NEXUS — Complete Type Definitions
// ─────────────────────────────────────────────

export interface Contact {
  id: string;
  displayName: string;
  publicKey: string;
  addedAt: number;
  isNearby?: boolean;
  lastSeen?: number;
  avatarColor?: string;
  username?: string;
  bio?: string;
  isMuted?: boolean;
  isBlocked?: boolean;
}

export type MessageType = 'text' | 'file' | 'image' | 'audio' | 'video' | 'call_log' | 'system';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
export type MessageDirection = 'sent' | 'received';

export interface Reaction {
  emoji: string;
  peerId: string;
  timestamp: number;
}

export interface Message {
  id: string;
  peerId: string;
  content: string;
  type: MessageType;
  direction: MessageDirection;
  timestamp: number;
  status: MessageStatus;
  fileInfo?: FileInfo;
  reactions?: Reaction[];
  replyTo?: { id: string; content: string; senderName: string };
  expiresAt?: number;
  isStarred?: boolean;
  editedAt?: number;
}

export interface FileInfo {
  name: string;
  size: number;
  mimeType: string;
  localUri?: string;
  remoteUri?: string;
  transferProgress?: number;
  duration?: number;
  width?: number;
  height?: number;
  thumbnail?: string;
}

export interface CallRecord {
  id: string;
  peerId: string;
  peerName: string;
  type: 'voice' | 'video';
  direction: 'incoming' | 'outgoing';
  status: 'answered' | 'missed' | 'declined';
  startedAt: number;
  duration?: number;
}

export interface GroupChat {
  id: string;
  name: string;
  memberIds: string[];
  createdBy: string;
  createdAt: number;
  avatarColor?: string;
  description?: string;
}

export interface PeerConnection {
  peerId: string;
  state: 'connecting' | 'connected' | 'disconnected' | 'failed';
  isNearby: boolean;
  signalStrength?: 'good' | 'fair' | 'poor';
  rtt?: number;
  packetLoss?: number;
}

export interface NearbyPeer {
  peerId: string;
  displayName: string;
  publicKeyHash: string;
  discoveredVia: 'mdns' | 'ble';
  rssi?: number;
}

export interface Identity {
  peerId: string;
  publicKey: string;
  privateKey: string;
  displayName: string;
  username?: string;
  bio?: string;
  createdAt: number;
  avatarColor?: string;
}

export interface QRPayload {
  peerId: string;
  publicKey: string;
  displayName: string;
  username?: string;
  v: number;
}

export type CallType = 'voice' | 'video';
export type CallStatus = 'idle' | 'calling' | 'ringing' | 'active' | 'ended';

export interface ActiveCall {
  peerId: string;
  peerName: string;
  peerAvatarColor: string;
  type: CallType;
  status: CallStatus;
  direction: 'incoming' | 'outgoing';
  startedAt?: number;
  isMuted: boolean;
  isSpeaker: boolean;
  isCameraOff: boolean;
  quality?: 'good' | 'fair' | 'poor';
}

export interface AppSettings {
  disappearingMessages: 'off' | '1h' | '24h' | '7d';
  showOnlineStatus: boolean;
  typingIndicators: boolean;
  readReceipts: boolean;
  nearbyMDNS: boolean;
  nearbyBLE: boolean;
  worldwideVisible: boolean;
  msgNotifications: boolean;
  callNotifications: boolean;
  darkMode: boolean;
  signalingServerUrl: string;
  turnServerUrl: string;
  turnSecret: string;
  biometricLock: boolean;
  notificationPreview: 'full' | 'name' | 'none';
}

export const DEFAULT_SETTINGS: AppSettings = {
  disappearingMessages: 'off',
  showOnlineStatus: true,
  typingIndicators: true,
  readReceipts: true,
  nearbyMDNS: true,
  nearbyBLE: false,
  worldwideVisible: true,
  msgNotifications: true,
  callNotifications: true,
  darkMode: false,
  signalingServerUrl: 'https://nexus-signal.fly.dev',
  turnServerUrl: 'turn:turn.nexusapp.io:3478',
  turnSecret: '',
  biometricLock: false,
  notificationPreview: 'full',
};
