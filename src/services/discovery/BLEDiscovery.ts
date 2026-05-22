/**
 * BLEDiscovery
 * Discovers nearby NEXUS peers via Bluetooth LE when WiFi mDNS is unavailable.
 * Uses react-native-ble-plx with a custom NEXUS service UUID.
 */
import { BleManager, State, ScanMode } from 'react-native-ble-plx';
import { EventEmitter } from 'events';
import IdentityService from '../crypto/IdentityService';
import { NearbyPeer } from '../../types';

// Custom NEXUS service UUID — unique to this app
const NEXUS_SERVICE_UUID = '6E400001-B5A3-F393-E0A9-E50E24DCCA9E';

class BLEDiscovery extends EventEmitter {
  private manager: BleManager | null = null;
  private scanning = false;
  private discoveredPeers: Map<string, NearbyPeer> = new Map();

  async start(): Promise<void> {
    try {
      this.manager = new BleManager();
      const state = await this.manager.state();
      if (state !== State.PoweredOn) {
        console.log('[BLE] Bluetooth not powered on:', state);
        return;
      }
      this.startScanning();
    } catch (e) {
      console.log('[BLE] Not available:', e);
    }
  }

  private startScanning(): void {
    if (!this.manager || this.scanning) return;
    this.scanning = true;

    this.manager.startDeviceScan(
      [NEXUS_SERVICE_UUID],
      { scanMode: ScanMode.Balanced, allowDuplicates: false },
      (error, device) => {
        if (error) {
          console.log('[BLE] Scan error:', error);
          this.scanning = false;
          return;
        }
        if (!device?.name?.startsWith('NEXUS-')) return;

        // Parse peerId and displayName from device name
        // Format: "NEXUS-{peerId8chars}-{displayName}"
        const parts = device.name.split('-');
        if (parts.length < 3) return;
        const peerIdFragment = parts[1];
        const displayName = parts.slice(2).join('-');

        // Skip self
        if (IdentityService.getPeerId().startsWith(peerIdFragment)) return;

        const peer: NearbyPeer = {
          peerId: peerIdFragment,
          displayName,
          publicKeyHash: '',
          discoveredVia: 'ble',
          rssi: device.rssi ?? undefined,
        };

        if (!this.discoveredPeers.has(peer.peerId)) {
          this.discoveredPeers.set(peer.peerId, peer);
          this.emit('peerFound', peer);
          console.log('[BLE] Found peer:', displayName, 'RSSI:', device.rssi);
        }
      }
    );

    // Restart scan every 30s to refresh
    setTimeout(() => {
      if (this.scanning) {
        this.manager?.stopDeviceScan();
        this.scanning = false;
        this.startScanning();
      }
    }, 30000);
  }

  stop(): void {
    this.manager?.stopDeviceScan();
    this.manager?.destroy();
    this.manager = null;
    this.scanning = false;
    this.discoveredPeers.clear();
    console.log('[BLE] Stopped');
  }

  getDiscoveredPeers(): NearbyPeer[] {
    return Array.from(this.discoveredPeers.values());
  }

  getSignalStrength(rssi: number): 'good' | 'fair' | 'poor' {
    if (rssi >= -60) return 'good';
    if (rssi >= -80) return 'fair';
    return 'poor';
  }
}

export default new BLEDiscovery();
