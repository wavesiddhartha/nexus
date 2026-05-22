/**
 * MDNSDiscovery
 * Broadcasts and scans for NEXUS peers on the same WiFi network using mDNS.
 * Uses react-native-zeroconf (_nexus._tcp service type).
 * No server involved — pure LAN discovery.
 */
import Zeroconf from 'react-native-zeroconf';
import IdentityService from '../crypto/IdentityService';
import { NearbyPeer } from '../../types';
import { EventEmitter } from 'events';

const SERVICE_TYPE = 'nexus';
const SERVICE_PROTOCOL = 'tcp';
const SERVICE_DOMAIN = 'local.';

class MDNSDiscovery extends EventEmitter {
  private zeroconf: Zeroconf | null = null;
  private discoveredPeers: Map<string, NearbyPeer> = new Map();
  private isRunning = false;
  private myServiceName = '';

  start(): void {
    if (this.isRunning) return;
    try {
      this.zeroconf = new Zeroconf();
      this.setupListeners();
      this.myServiceName = `nexus-${IdentityService.getPeerId().slice(0, 8)}`;
      // Publish our presence
      this.zeroconf.publishService(
        SERVICE_TYPE,
        SERVICE_PROTOCOL,
        SERVICE_DOMAIN,
        this.myServiceName,
        7331,  // arbitrary port
        {
          peerId: IdentityService.getPeerId(),
          name: IdentityService.getDisplayName(),
          pubKeyHash: IdentityService.getPublicKey().slice(0, 16),
        }
      );
      // Scan for others
      this.zeroconf.scan(SERVICE_TYPE, SERVICE_PROTOCOL, SERVICE_DOMAIN);
      this.isRunning = true;
      console.log('[mDNS] Discovery started');
    } catch (e) {
      console.log('[mDNS] Not available (normal in simulator):', e);
    }
  }

  stop(): void {
    if (!this.isRunning || !this.zeroconf) return;
    this.zeroconf.unpublishService(this.myServiceName);
    this.zeroconf.stop();
    this.isRunning = false;
    console.log('[mDNS] Discovery stopped');
  }

  getDiscoveredPeers(): NearbyPeer[] {
    return Array.from(this.discoveredPeers.values());
  }

  private setupListeners(): void {
    if (!this.zeroconf) return;
    this.zeroconf.on('resolved', (service: any) => {
      const { txt, name } = service;
      if (!txt?.peerId || txt.peerId === IdentityService.getPeerId()) return;
      const peer: NearbyPeer = {
        peerId: txt.peerId,
        displayName: txt.name ?? 'Unknown',
        publicKeyHash: txt.pubKeyHash ?? '',
        discoveredVia: 'mdns',
      };
      this.discoveredPeers.set(peer.peerId, peer);
      this.emit('peerFound', peer);
      console.log('[mDNS] Found peer:', peer.displayName);
    });

    this.zeroconf.on('remove', (name: string) => {
      for (const [id, peer] of this.discoveredPeers.entries()) {
        if (peer.displayName === name || name.includes(id.slice(0, 8))) {
          this.discoveredPeers.delete(id);
          this.emit('peerLost', id);
          break;
        }
      }
    });

    this.zeroconf.on('error', (err: any) => {
      console.log('[mDNS] Error:', err);
    });
  }
}

export default new MDNSDiscovery();
