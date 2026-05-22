/**
 * ConnectionQuality
 * Monitors WebRTC RTCStatsReport to report signal quality for active calls.
 * Emits 'quality' events with 'good' | 'fair' | 'poor'.
 */
import { EventEmitter } from 'events';

export type Quality = 'good' | 'fair' | 'poor';

interface QualityStats {
  rtt: number;
  packetLoss: number;
  jitter: number;
  quality: Quality;
}

class ConnectionQualityMonitor extends EventEmitter {
  private intervals: Map<string, ReturnType<typeof setInterval>> = new Map();
  private stats: Map<string, QualityStats> = new Map();

  startMonitoring(peerId: string, pc: any): void {
    if (this.intervals.has(peerId)) return;
    const id = setInterval(async () => {
      try {
        if (!pc || pc.iceConnectionState === 'closed') {
          this.stopMonitoring(peerId);
          return;
        }
        const reports = await pc.getStats();
        let rtt = 0, packetLoss = 0, jitter = 0;

        reports.forEach((report: any) => {
          if (report.type === 'remote-inbound-rtp') {
            rtt = (report.roundTripTime ?? 0) * 1000;  // convert to ms
            packetLoss = report.fractionLost ? report.fractionLost * 100 : 0;
            jitter = (report.jitter ?? 0) * 1000;
          }
        });

        const quality = this.calculateQuality(rtt, packetLoss, jitter);
        const prev = this.stats.get(peerId);

        this.stats.set(peerId, { rtt, packetLoss, jitter, quality });

        if (!prev || prev.quality !== quality) {
          this.emit('quality', { peerId, quality, rtt, packetLoss });
        }
      } catch (e) {
        // Stats not available yet
      }
    }, 3000);

    this.intervals.set(peerId, id);
  }

  stopMonitoring(peerId: string): void {
    const id = this.intervals.get(peerId);
    if (id) {
      clearInterval(id);
      this.intervals.delete(peerId);
      this.stats.delete(peerId);
    }
  }

  getQuality(peerId: string): Quality {
    return this.stats.get(peerId)?.quality ?? 'good';
  }

  getStats(peerId: string): QualityStats | undefined {
    return this.stats.get(peerId);
  }

  private calculateQuality(rtt: number, packetLoss: number, jitter: number): Quality {
    if (rtt < 150 && packetLoss < 2 && jitter < 20) return 'good';
    if (rtt < 400 && packetLoss < 10 && jitter < 50) return 'fair';
    return 'poor';
  }
}

export default new ConnectionQualityMonitor();
