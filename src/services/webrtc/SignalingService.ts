/**
 * SignalingService
 * Connects to the tiny Node.js signaling server via socket.io.
 * ONLY exchanges WebRTC SDP offers/answers and ICE candidates.
 * The server never sees your messages, files, or calls.
 */
import { io, Socket } from 'socket.io-client';
import WebRTCService from './WebRTCService';
import IdentityService from '../crypto/IdentityService';

const SIGNALING_URL = 'https://nexus-signal.fly.dev';

class SignalingService {
  private socket: Socket | null = null;
  private myPeerId: string = '';
  private connected = false;
  private pendingCandidates: Map<string, any[]> = new Map();

  connect(): void {
    this.myPeerId = IdentityService.getPeerId();
    if (!this.myPeerId) {
      console.error('[Signaling] No peer ID — identity not initialized');
      return;
    }

    this.socket = io(SIGNALING_URL, {
      transports: ['websocket'],
      timeout: 10000,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    this.socket.on('connect', () => {
      this.connected = true;
      this.socket!.emit('join', this.myPeerId);
      console.log('[Signaling] Connected and joined as', this.myPeerId);
    });

    this.socket.on('disconnect', () => {
      this.connected = false;
      console.log('[Signaling] Disconnected');
    });

    this.socket.on('offer', async ({ from, sdp }: { from: string; sdp: string }) => {
      console.log('[Signaling] Received offer from', from);
      const answerSdp = await WebRTCService.handleOffer(from, sdp, null);
      this.socket!.emit('answer', { target: from, sdp: answerSdp });
      this.flushPendingCandidates(from);
    });

    this.socket.on('answer', async ({ from, sdp }: { from: string; sdp: string }) => {
      console.log('[Signaling] Received answer from', from);
      await WebRTCService.handleAnswer(from, sdp);
      this.flushPendingCandidates(from);
    });

    this.socket.on('ice-candidate', async ({ from, candidate }: { from: string; candidate: any }) => {
      await WebRTCService.handleIceCandidate(from, candidate);
    });

    // Forward WebRTC ICE candidates to signaling server
    WebRTCService.on('iceCandidate', ({ peerId, candidate }: any) => {
      if (this.connected) {
        this.socket!.emit('ice-candidate', { target: peerId, candidate });
      } else {
        const pending = this.pendingCandidates.get(peerId) ?? [];
        pending.push(candidate);
        this.pendingCandidates.set(peerId, pending);
      }
    });
  }

  async initiateConnection(peerId: string): Promise<void> {
    if (!this.socket || !this.connected) {
      console.error('[Signaling] Not connected to signaling server');
      return;
    }
    try {
      const sdp = await WebRTCService.createOffer(peerId);
      this.socket.emit('offer', { target: peerId, sdp });
      console.log('[Signaling] Sent offer to', peerId);
    } catch (e) {
      console.error('[Signaling] Offer error:', e);
    }
  }

  registerUsername(username: string): void {
    if (this.connected && this.socket) {
      this.socket.emit('user-register', { username, peerId: this.myPeerId });
    }
  }

  lookupUsername(username: string, callback: (peerId: string | null) => void): void {
    if (!this.socket) { callback(null); return; }
    this.socket.emit('user-lookup', { username });
    this.socket.once('user-lookup-result', ({ peerId }: { peerId: string | null }) => {
      callback(peerId);
    });
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.connected = false;
  }

  isConnected(): boolean { return this.connected; }

  private flushPendingCandidates(peerId: string): void {
    const candidates = this.pendingCandidates.get(peerId) ?? [];
    candidates.forEach(c => this.socket!.emit('ice-candidate', { target: peerId, candidate: c }));
    this.pendingCandidates.delete(peerId);
  }
}

export default new SignalingService();
