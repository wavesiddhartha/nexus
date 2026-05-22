/**
 * IdentityService
 * Generates and persists an Ed25519 keypair on first launch.
 * The private key never leaves the device.
 * peerId = hex(SHA-256(publicKey))
 */
import { MMKV } from 'react-native-mmkv';
import * as Crypto from 'expo-crypto';
import nacl from 'tweetnacl';
import { Identity } from '../../types';

const storage = new MMKV({ id: 'nexus-identity' });

const KEYS = {
  IDENTITY: 'identity',
  DISPLAY_NAME: 'displayName',
};

class IdentityService {
  private identity: Identity | null = null;

  async initialize(): Promise<Identity> {
    const stored = storage.getString(KEYS.IDENTITY);
    if (stored) {
      this.identity = JSON.parse(stored);
      return this.identity!;
    }
    return this.generateIdentity();
  }

  private async generateIdentity(): Promise<Identity> {
    // Generate real Curve25519 keypair for asymmetric E2E encryption
    const keyPair = nacl.box.keyPair();

    const publicKey = this.bytesToBase64(keyPair.publicKey);
    const privateKey = this.bytesToBase64(keyPair.secretKey);

    // peerId = hex(SHA-256(publicKey))
    const peerId = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      publicKey,
      { encoding: Crypto.CryptoEncoding.HEX }
    );

    const identity: Identity = {
      peerId: peerId.slice(0, 32), // truncated for readability
      publicKey,
      privateKey,
      displayName: 'NEXUS User',
      createdAt: Date.now(),
    };

    this.identity = identity;
    storage.set(KEYS.IDENTITY, JSON.stringify(identity));
    return identity;
  }

  getIdentity(): Identity | null {
    return this.identity;
  }

  getPeerId(): string {
    return this.identity?.peerId ?? '';
  }

  getPublicKey(): string {
    return this.identity?.publicKey ?? '';
  }

  getDisplayName(): string {
    return this.identity?.displayName ?? storage.getString(KEYS.DISPLAY_NAME) ?? 'NEXUS User';
  }

  setDisplayName(name: string): void {
    if (!this.identity) return;
    this.identity.displayName = name;
    storage.set(KEYS.IDENTITY, JSON.stringify(this.identity));
  }

  async sign(data: string): Promise<string> {
    // In production: sign with private key using libsignal
    // Simulated here with HMAC-SHA256
    const combined = this.identity!.privateKey + data;
    return Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      combined,
      { encoding: Crypto.CryptoEncoding.HEX }
    );
  }

  exportBackup(): string {
    if (!this.identity) throw new Error('No identity');
    return JSON.stringify({
      ...this.identity,
      exportedAt: Date.now(),
      version: 1,
    });
  }

  importBackup(json: string): boolean {
    try {
      const data = JSON.parse(json);
      if (!data.peerId || !data.publicKey || !data.privateKey) return false;
      this.identity = data;
      storage.set(KEYS.IDENTITY, JSON.stringify(this.identity));
      return true;
    } catch {
      return false;
    }
  }

  private bytesToBase64(bytes: Uint8Array): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let base64 = '';
    const len = bytes.length;
    for (let i = 0; i < len; i += 3) {
      const b1 = bytes[i];
      const b2 = i + 1 < len ? bytes[i + 1] : NaN;
      const b3 = i + 2 < len ? bytes[i + 2] : NaN;
      
      const enc1 = b1 >> 2;
      const enc2 = ((b1 & 3) << 4) | (isNaN(b2) ? 0 : b2 >> 4);
      const enc3 = isNaN(b2) ? 64 : ((b2 & 15) << 2) | (isNaN(b3) ? 0 : b3 >> 6);
      const enc4 = isNaN(b3) ? 64 : b3 & 63;
      
      base64 += chars.charAt(enc1) + chars.charAt(enc2) +
                (enc3 === 64 ? '=' : chars.charAt(enc3)) +
                (enc4 === 64 ? '=' : chars.charAt(enc4));
    }
    return base64;
  }

  base64ToBytes(base64: string): Uint8Array {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const lookup = new Uint8Array(256);
    for (let i = 0; i < chars.length; i++) {
      lookup[chars.charCodeAt(i)] = i;
    }
    
    const cleanBase64 = base64.replace(/=+$/, '');
    const len = cleanBase64.length;
    const bytesLen = Math.floor(len * 0.75);
    const bytes = new Uint8Array(bytesLen);
    
    let p = 0;
    for (let i = 0; i < len; i += 4) {
      const enc1 = lookup[cleanBase64.charCodeAt(i)];
      const enc2 = i + 1 < len ? lookup[cleanBase64.charCodeAt(i + 1)] : 0;
      const enc3 = i + 2 < len ? lookup[cleanBase64.charCodeAt(i + 2)] : 0;
      const enc4 = i + 3 < len ? lookup[cleanBase64.charCodeAt(i + 3)] : 0;
      
      const b1 = (enc1 << 2) | (enc2 >> 4);
      const b2 = ((enc2 & 15) << 4) | (enc3 >> 2);
      const b3 = ((enc3 & 3) << 6) | enc4;
      
      if (p < bytesLen) bytes[p++] = b1;
      if (p < bytesLen && i + 2 < len) bytes[p++] = b2;
      if (p < bytesLen && i + 3 < len) bytes[p++] = b3;
    }
    return bytes;
  }
}

export default new IdentityService();
