/**
 * NotificationService
 * Handles local push notifications for incoming messages and calls.
 * No remote server involved — all local to the device.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

class NotificationService {
  private initialized = false;

  async initialize(): Promise<boolean> {
    if (this.initialized) return true;
    try {
      const { status: existing } = await Notifications.getPermissionsAsync();
      let finalStatus = existing;
      if (existing !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') return false;

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('messages', {
          name: 'Messages',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#7C3AED',
          sound: 'default',
        });
        await Notifications.setNotificationChannelAsync('calls', {
          name: 'Calls',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 500, 500, 500],
          lightColor: '#7C3AED',
          sound: 'default',
          bypassDnd: true,
        });
      }

      this.initialized = true;
      return true;
    } catch (e) {
      console.log('[Notifications] Init error:', e);
      return false;
    }
  }

  async showMessageNotification(
    senderName: string,
    preview: string,
    peerId: string,
    notifPreview: 'full' | 'name' | 'none' = 'full'
  ): Promise<void> {
    const body =
      notifPreview === 'full' ? preview :
      notifPreview === 'name' ? 'New message' :
      'New message';

    await Notifications.scheduleNotificationAsync({
      content: {
        title: notifPreview === 'none' ? 'NEXUS' : senderName,
        body,
        data: { peerId, type: 'message' },
        sound: 'default',
        ...(Platform.OS === 'android' ? { channelId: 'messages' } : {}),
      },
      trigger: null,
    });
  }

  async showCallNotification(callerName: string, callType: 'voice' | 'video', peerId: string): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Incoming ${callType} call`,
        body: `${callerName} is calling you`,
        data: { peerId, type: 'call' },
        sound: 'default',
        ...(Platform.OS === 'android' ? { channelId: 'calls' } : {}),
      },
      trigger: null,
    });
  }

  async dismissAll(): Promise<void> {
    await Notifications.dismissAllNotificationsAsync();
  }

  async setBadge(count: number): Promise<void> {
    await Notifications.setBadgeCountAsync(count);
  }

  onNotificationTapped(callback: (data: any) => void): () => void {
    const sub = Notifications.addNotificationResponseReceivedListener(response => {
      callback(response.notification.request.content.data);
    });
    return () => sub.remove();
  }
}

export default new NotificationService();
