/**
 * DisappearingMessages
 * Schedules automatic deletion of messages after a configured duration.
 * Runs a background interval to clean up expired messages.
 */
import { useChatsStore } from '../store/chatsStore';
import { useSettingsStore } from '../store/settingsStore';

const DURATIONS: Record<string, number> = {
  'off': 0,
  '1h':  60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d':  7 * 24 * 60 * 60 * 1000,
};

class DisappearingMessages {
  private intervalId: ReturnType<typeof setInterval> | null = null;

  start(): void {
    if (this.intervalId) return;
    this.intervalId = setInterval(() => this.sweep(), 60 * 1000); // every minute
    this.sweep(); // immediate first sweep
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  getExpiryTime(peerId: string): number | undefined {
    const settings = useSettingsStore.getState();
    const duration = DURATIONS[settings.disappearingMessages];
    if (!duration) return undefined;
    return Date.now() + duration;
  }

  private sweep(): void {
    const now = Date.now();
    const { messages, deleteMessage } = useChatsStore.getState();
    for (const [peerId, msgs] of Object.entries(messages)) {
      for (const msg of msgs) {
        if (msg.expiresAt && msg.expiresAt <= now) {
          deleteMessage(peerId, msg.id);
        }
      }
    }
  }

  formatDuration(setting: string): string {
    const map: Record<string, string> = {
      'off': 'Off',
      '1h': '1 Hour',
      '24h': '24 Hours',
      '7d': '7 Days',
    };
    return map[setting] ?? 'Off';
  }
}

export default new DisappearingMessages();
