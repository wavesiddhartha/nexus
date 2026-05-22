/**
 * File chunking utilities for P2P file transfer over WebRTC DataChannel.
 * Max chunk size is 64KB to stay within DataChannel limits.
 */

const CHUNK_SIZE = 64 * 1024; // 64KB

export function chunkArrayBuffer(buffer: ArrayBuffer): ArrayBuffer[] {
  const chunks: ArrayBuffer[] = [];
  let offset = 0;
  while (offset < buffer.byteLength) {
    chunks.push(buffer.slice(offset, offset + CHUNK_SIZE));
    offset += CHUNK_SIZE;
  }
  return chunks;
}

export function chunkBase64(base64: string): string[] {
  const chunkSize = CHUNK_SIZE * 1.37; // base64 overhead ~37%
  const chunks: string[] = [];
  let offset = 0;
  while (offset < base64.length) {
    chunks.push(base64.slice(offset, offset + chunkSize));
    offset += chunkSize;
  }
  return chunks;
}

export function reassembleChunks(chunks: string[]): string {
  return chunks.join('');
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function estimateTransferTime(bytes: number, bandwidthKBps = 500): number {
  return Math.ceil(bytes / (bandwidthKBps * 1024));
}
