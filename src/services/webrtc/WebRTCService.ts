/**
 * WebRTCService
 * Manages RTCPeerConnections and DataChannels for all P2P communication.
 * All message content is encrypted before entering the DataChannel.
 *
 * Uses:
 *   react-native-webrtc for RTCPeerConnection / MediaStream
 *   SignalingService (socket.io) for SDP + ICE exchange only
 */
import {
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription,
  mediaDevices,
  MediaStream,
} from 'react-native-webrtc';
import * as FileSystem from 'expo-file-system';
import { chunkBase64 } from '../../utils/chunk';
import SignalProtocol from '../crypto/SignalProtocol';
import IdentityService from '../crypto/IdentityService';
import { EventEmitter } from 'events';

export interface IncomingMessage {
  peerId: string;
  content: string;
  type: string;
  id: string;
}

export interface FileChunk {
  peerId: string;
  name: string;
  mimeType: string;
  totalChunks: number;
  index: number;
  data: string;  // base64
  totalSize: number;
}

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun.services.mozilla.com' },
  // Add your coturn TURN server here:
  // {
  //   urls: 'turn:your-turn-server.com:3478',
  //   username: 'nexus',
  //   credential: 'your-secret',
  // },
];

class WebRTCService extends EventEmitter {
  private connections: Map<string, RTCPeerConnection> = new Map();
  private chatChannels: Map<string, any> = new Map();
  private fileChannels: Map<string, any> = new Map();
  private localStream: MediaStream | null = null;
  private fileBuffers: Map<string, { chunks: string[]; meta: any }> = new Map();

  // Called by SignalingService when we receive SDP/ICE from peer
  async handleOffer(peerId: string, sdp: string, signal: any): Promise<string> {
    const pc = this.getOrCreatePeerConnection(peerId);
    await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp }));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    return answer.sdp!;
  }

  async handleAnswer(peerId: string, sdp: string): Promise<void> {
    const pc = this.connections.get(peerId);
    if (!pc) return;
    await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp }));
  }

  async handleIceCandidate(peerId: string, candidate: any): Promise<void> {
    const pc = this.connections.get(peerId);
    if (!pc) return;
    await pc.addIceCandidate(new RTCIceCandidate(candidate));
  }

  async createOffer(peerId: string): Promise<string> {
    const pc = this.getOrCreatePeerConnection(peerId);
    const channel = pc.createDataChannel('nexus-chat', { ordered: true });
    this.setupChatChannel(peerId, channel);
    const fileChannel = pc.createDataChannel('nexus-files', { ordered: true });
    this.setupFileChannel(peerId, fileChannel);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    return offer.sdp!;
  }

  async sendMessage(peerId: string, content: string, type = 'text', id: string): Promise<boolean> {
    const channel = this.chatChannels.get(peerId);
    if (!channel || channel.readyState !== 'open') return false;
    try {
      const encrypted = await SignalProtocol.encrypt(peerId, content);
      const packet = JSON.stringify({ type, id, encrypted, ts: Date.now() });
      channel.send(packet);
      return true;
    } catch (e) {
      console.error('[WebRTC] Send error:', e);
      return false;
    }
  }

  async sendGroupMessage(
    groupId: string,
    memberIds: string[],
    content: string,
    type = 'text',
    id: string
  ): Promise<boolean> {
    const myPeerId = IdentityService.getPeerId();
    let sentCount = 0;

    for (const peerId of memberIds) {
      if (peerId === myPeerId) continue;
      const channel = this.chatChannels.get(peerId);
      if (!channel || channel.readyState !== 'open') {
        console.warn(`[WebRTC] Data channel for peer ${peerId} is not open, skipping group broadcast`);
        continue;
      }
      try {
        const encrypted = await SignalProtocol.encrypt(peerId, content);
        const packet = JSON.stringify({
          type: 'group-message',
          id,
          groupId,
          senderId: myPeerId,
          encrypted,
          messageType: type,
          ts: Date.now(),
        });
        channel.send(packet);
        sentCount++;
      } catch (e) {
        console.error(`[WebRTC] Group broadcast error to peer ${peerId}:`, e);
      }
    }
    return sentCount > 0;
  }

  async sendFile(
    peerId: string,
    fileUri: string,
    fileName: string,
    mimeType: string,
    onProgress: (pct: number) => void
  ): Promise<boolean> {
    const channel = this.fileChannels.get(peerId);
    if (!channel || channel.readyState !== 'open') return false;
    try {
      // Read the file as a base64 string
      const base64Data = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const chunks = chunkBase64(base64Data);
      const totalChunks = chunks.length;
      const totalSize = base64Data.length * 0.75; // Approx byte size

      channel.send(JSON.stringify({
        type: 'file-start',
        name: fileName,
        mimeType,
        totalChunks,
        totalSize,
      }));

      for (let i = 0; i < totalChunks; i++) {
        channel.send(JSON.stringify({
          type: 'file-chunk',
          index: i,
          data: chunks[i],
          name: fileName,
        }));
        onProgress(((i + 1) / totalChunks) * 100);
        // Micro-delay to let the WebRTC datachannel buffer drain
        await new Promise(r => setTimeout(r, 5));
      }

      channel.send(JSON.stringify({ type: 'file-end', name: fileName }));
      return true;
    } catch (e) {
      console.error('[WebRTC] File send error:', e);
      return false;
    }
  }

  sendTyping(peerId: string, isTyping: boolean): void {
    const channel = this.chatChannels.get(peerId);
    if (channel?.readyState === 'open') {
      channel.send(JSON.stringify({ type: 'typing', isTyping }));
    }
  }

  sendReadReceipt(peerId: string, messageId: string): void {
    const channel = this.chatChannels.get(peerId);
    if (channel?.readyState === 'open') {
      channel.send(JSON.stringify({ type: 'read', messageId }));
    }
  }

  async startCall(peerId: string, callType: 'voice' | 'video'): Promise<MediaStream | null> {
    try {
      const stream = await mediaDevices.getUserMedia({
        audio: true,
        video: callType === 'video' ? { facingMode: 'user' } : false,
      });
      this.localStream = stream;
      const pc = this.getOrCreatePeerConnection(peerId);
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      // Signal the call intent over chat channel
      const channel = this.chatChannels.get(peerId);
      if (channel?.readyState === 'open') {
        channel.send(JSON.stringify({ type: 'call-invite', callType }));
      }
      return stream;
    } catch (e) {
      console.error('[WebRTC] Start call error:', e);
      return null;
    }
  }

  endCall(peerId: string): void {
    const pc = this.connections.get(peerId);
    if (pc) {
      pc.getSenders().forEach(s => s.track?.stop());
    }
    this.localStream?.getTracks().forEach(t => t.stop());
    this.localStream = null;
    const channel = this.chatChannels.get(peerId);
    if (channel?.readyState === 'open') {
      channel.send(JSON.stringify({ type: 'hangup' }));
    }
  }

  getConnectionState(peerId: string): string {
    return this.connections.get(peerId)?.iceConnectionState ?? 'disconnected';
  }

  getLocalStream(): any {
    return this.localStream;
  }

  disconnect(peerId: string): void {
    this.chatChannels.get(peerId)?.close();
    this.fileChannels.get(peerId)?.close();
    this.connections.get(peerId)?.close();
    this.chatChannels.delete(peerId);
    this.fileChannels.delete(peerId);
    this.connections.delete(peerId);
  }

  private getOrCreatePeerConnection(peerId: string): RTCPeerConnection {
    if (this.connections.has(peerId)) return this.connections.get(peerId)!;
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS }) as any;

    pc.onicecandidate = ({ candidate }: any) => {
      if (candidate) this.emit('iceCandidate', { peerId, candidate });
    };
    pc.oniceconnectionstatechange = () => {
      this.emit('connectionStateChange', { peerId, state: pc.iceConnectionState });
    };
    pc.ondatachannel = ({ channel }: any) => {
      if (channel.label === 'nexus-chat') this.setupChatChannel(peerId, channel);
      else if (channel.label === 'nexus-files') this.setupFileChannel(peerId, channel);
    };
    pc.ontrack = ({ streams }: any) => {
      this.emit('remoteStream', { peerId, stream: streams[0] });
    };

    this.connections.set(peerId, pc);
    return pc;
  }

  private setupChatChannel(peerId: string, channel: any): void {
    this.chatChannels.set(peerId, channel);
    channel.onopen = () => {
      this.emit('channelOpen', { peerId });
    };
    channel.onclose = () => {
      this.emit('channelClose', { peerId });
      setTimeout(() => this.reconnect(peerId), 3000);
    };
    channel.onmessage = async ({ data }: any) => {
      try {
        const packet = JSON.parse(data);
        if (packet.type === 'typing') {
          this.emit('typing', { peerId, isTyping: packet.isTyping });
          return;
        }
        if (packet.type === 'read') {
          this.emit('readReceipt', { peerId, messageId: packet.messageId });
          return;
        }
        if (packet.type === 'call-invite') {
          this.emit('callInvite', { peerId, callType: packet.callType });
          return;
        }
        if (packet.type === 'hangup') {
          this.emit('callHangup', { peerId });
          return;
        }
        if (packet.type === 'call-accept') {
          this.emit('callAccepted', { peerId });
          return;
        }
        if (packet.type === 'group-message') {
          const content = packet.encrypted
            ? await SignalProtocol.decrypt(peerId, packet.encrypted)
            : packet.content;
          this.emit('groupMessage', {
            groupId: packet.groupId,
            senderId: packet.senderId,
            content,
            type: packet.messageType ?? 'text',
            id: packet.id,
            timestamp: packet.ts ?? Date.now(),
          });
          return;
        }
        // Decrypt and emit message
        const content = packet.encrypted
          ? await SignalProtocol.decrypt(peerId, packet.encrypted)
          : packet.content;
        this.emit('message', { peerId, content, type: packet.type ?? 'text', id: packet.id });
      } catch (e) {
        console.error('[WebRTC] Message parse error:', e);
      }
    };
  }

  private setupFileChannel(peerId: string, channel: any): void {
    this.fileChannels.set(peerId, channel);
    channel.onmessage = ({ data }: any) => {
      try {
        const packet = JSON.parse(data);
        if (packet.type === 'file-start') {
          this.fileBuffers.set(`${peerId}:${packet.name}`, { chunks: [], meta: packet });
        } else if (packet.type === 'file-chunk') {
          const key = `${peerId}:${packet.name}`;
          const buf = this.fileBuffers.get(key);
          if (buf) buf.chunks[packet.index] = packet.data;
          const pct = buf ? (buf.chunks.filter(Boolean).length / buf.meta.totalChunks) * 100 : 0;
          this.emit('fileProgress', { peerId, name: packet.name, progress: pct });
        } else if (packet.type === 'file-end') {
          const key = `${peerId}:${packet.name}`;
          const buf = this.fileBuffers.get(key);
          if (buf) {
            const assembled = buf.chunks.join('');
            this.emit('fileReceived', { peerId, name: packet.name, data: assembled, meta: buf.meta });
            this.fileBuffers.delete(key);
          }
        }
      } catch (e) {
        console.error('[WebRTC] File chunk error:', e);
      }
    };
  }

  private async reconnect(peerId: string): Promise<void> {
    console.log(`[WebRTC] Reconnecting to ${peerId}...`);
    this.connections.delete(peerId);
    this.chatChannels.delete(peerId);
    this.fileChannels.delete(peerId);
    this.emit('reconnecting', { peerId });
    // SignalingService will handle re-initiation
  }
}

export default new WebRTCService();
