import { QRPayload } from '../../types';

class QRService {
  private readonly VERSION = 1;

  encode(peerId: string, publicKey: string, displayName: string): string {
    const payload: QRPayload = {
      peerId,
      publicKey,
      displayName,
      v: this.VERSION,
    };
    return btoa(JSON.stringify(payload));
  }

  decode(raw: string): QRPayload | null {
    try {
      // Try base64 first
      let jsonStr: string;
      try {
        jsonStr = atob(raw);
      } catch {
        jsonStr = raw;
      }
      const payload = JSON.parse(jsonStr) as QRPayload;
      if (!payload.peerId || !payload.publicKey || !payload.displayName) {
        return null;
      }
      if (payload.v !== this.VERSION) {
        console.warn('QR version mismatch:', payload.v);
      }
      return payload;
    } catch (e) {
      console.error('QR decode error:', e);
      return null;
    }
  }

  validate(payload: QRPayload): boolean {
    return (
      typeof payload.peerId === 'string' && payload.peerId.length > 8 &&
      typeof payload.publicKey === 'string' && payload.publicKey.length > 8 &&
      typeof payload.displayName === 'string' && payload.displayName.length > 0
    );
  }
}

export default new QRService();
