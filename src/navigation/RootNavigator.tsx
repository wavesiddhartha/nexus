import React, { useEffect, useState } from 'react';
import { StyleSheet, AppState, AppStateStatus, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Users, Phone, User, Settings, Lock, Fingerprint } from 'lucide-react-native';
import { MMKV } from 'react-native-mmkv';
import * as LocalAuthentication from 'expo-local-authentication';

// Screens
import ContactsScreen        from '../screens/ContactsScreen';
import ChatScreen            from '../screens/ChatScreen';
import CallScreen            from '../screens/CallScreen';
import IncomingCallScreen    from '../screens/IncomingCallScreen';
import CallsScreen           from '../screens/CallsScreen';
import ProfileScreen         from '../screens/ProfileScreen';
import QRScannerScreen       from '../screens/QRScannerScreen';
import SettingsScreen        from '../screens/SettingsScreen';
import OnboardingScreen      from '../screens/OnboardingScreen';
import CreateGroupScreen     from '../screens/CreateGroupScreen';
import GroupChatScreen       from '../screens/GroupChatScreen';
import ContactDetailScreen   from '../screens/ContactDetailScreen';
import ImageViewerScreen     from '../screens/ImageViewerScreen';
import SearchScreen          from '../screens/SearchScreen';
import StarredMessagesScreen from '../screens/StarredMessagesScreen';
import MediaGalleryScreen    from '../screens/MediaGalleryScreen';
import WorldwideSearchScreen from '../screens/WorldwideSearchScreen';

// Services
import { lightColors as colors } from '../theme/colors';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import Database              from '../services/db/Database';
import IdentityService       from '../services/crypto/IdentityService';
import SignalingService      from '../services/webrtc/SignalingService';
import MDNSDiscovery         from '../services/discovery/MDNSDiscovery';
import BLEDiscovery          from '../services/discovery/BLEDiscovery';
import SignalProtocol        from '../services/crypto/SignalProtocol';
import WebRTCService         from '../services/webrtc/WebRTCService';
import NotificationService   from '../services/NotificationService';
import DisappearingMessages  from '../services/DisappearingMessages';
import * as FileSystem       from 'expo-file-system';
import { Message }           from '../types';

// Stores
import { useContactsStore }  from '../store/contactsStore';
import { useCallStore }      from '../store/callStore';
import { useGroupStore }     from '../store/groupStore';
import { useSettingsStore }  from '../store/settingsStore';
import { useChatsStore }     from '../store/chatsStore';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();
const storage = new MMKV({ id: 'nexus-settings' });

function TabNavigator() {
  const { colors: c } = useTheme();
  const { unreadCounts } = useContactsStore();
  const total = Object.values(unreadCounts).reduce((a, b) => a + b, 0);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: c.navBg,
          borderTopColor: c.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingBottom: 20, paddingTop: 8,
          height: 84, elevation: 0, shadowOpacity: 0,
        },
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600', marginTop: 2 },
      }}
    >
      <Tab.Screen name="Contacts" component={ContactsScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} />,
          tabBarBadge: total > 0 ? total : undefined,
          tabBarBadgeStyle: { backgroundColor: c.primary, fontSize: 10 },
        }}
      />
      <Tab.Screen name="Calls" component={CallsScreen}
        options={{ tabBarIcon: ({ color, size }) => <Phone size={size} color={color} /> }}
      />
      <Tab.Screen name="Profile" component={ProfileScreen}
        options={{ tabBarIcon: ({ color, size }) => <User size={size} color={color} /> }}
      />
      <Tab.Screen name="Settings" component={SettingsScreen}
        options={{ tabBarIcon: ({ color, size }) => <Settings size={size} color={color} /> }}
      />
    </Tab.Navigator>
  );
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [authenticating, setAuthenticating] = useState(false);

  const triggerAuth = async () => {
    if (authenticating) return;
    setAuthenticating(true);
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !isEnrolled) {
        onUnlock();
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock NEXUS',
        disableDeviceFallback: false,
      });
      if (res.success) {
        onUnlock();
      }
    } catch (e) {
      console.log('[Biometric] Auth error:', e);
    } finally {
      setAuthenticating(false);
    }
  };

  useEffect(() => {
    triggerAuth();
  }, []);

  return (
    <View style={[styles.lockContainer, { backgroundColor: '#0B090F' }]}>
      <View style={styles.lockContent}>
        <View style={[styles.lockIconBg, { backgroundColor: `${colors.primary}22` }]}>
          <Fingerprint size={64} color={colors.primary} />
        </View>
        <Text style={styles.lockTitle}>NEXUS Locked</Text>
        <Text style={styles.lockSubtitle}>Protecting your E2E encrypted local database</Text>
        <TouchableOpacity style={styles.lockBtn} onPress={triggerAuth} activeOpacity={0.8}>
          {authenticating ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.lockBtnText}>Unlock App</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

function AppNavigator() {
  const { addNearbyPeer, removeNearbyPeer, loadContacts } = useContactsStore();
  const { receiveIncomingCall }                           = useCallStore();
  const { loadGroups }                                    = useGroupStore();
  const settings                                          = useSettingsStore();
  const [onboarded, setOnboarded]                         = useState<boolean | null>(null);

  const [isLocked, setIsLocked] = useState(() => {
    try {
      const raw = storage.getString('app_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        return !!parsed.biometricLock;
      }
    } catch {}
    return false;
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'background' && settings.biometricLock) {
        setIsLocked(true);
      }
    });
    return () => subscription.remove();
  }, [settings.biometricLock]);

  useEffect(() => {
    const done = storage.getString('onboarded') === 'true';
    setOnboarded(done);

    async function bootstrap() {
      await Database.initialize();
      await IdentityService.initialize();
      await loadContacts();
      loadGroups();
      SignalProtocol.loadSessions();
      await NotificationService.initialize();
      DisappearingMessages.start();

      if (settings.signalingServerUrl) SignalingService.connect();

      if (settings.nearbyMDNS) {
        MDNSDiscovery.start();
        MDNSDiscovery.on('peerFound', addNearbyPeer);
        MDNSDiscovery.on('peerLost', removeNearbyPeer);
      }
      if (settings.nearbyBLE) BLEDiscovery.start();

      WebRTCService.on('callInvite', ({ peerId, callType }: any) => {
        const { contacts } = useContactsStore.getState();
        const contact = contacts.find(c => c.id === peerId);
        receiveIncomingCall(
          peerId,
          contact?.displayName ?? 'Unknown',
          contact?.avatarColor ?? colors.primary,
          callType,
        );
        if (settings.callNotifications) {
          NotificationService.showCallNotification(
            contact?.displayName ?? 'Unknown', callType, peerId
          );
        }
      });

      WebRTCService.on('fileReceived', async ({ peerId, name, data, meta }: any) => {
        try {
          const fileUri = `${FileSystem.documentDirectory}${Date.now()}-${name}`;
          await FileSystem.writeAsStringAsync(fileUri, data, {
            encoding: FileSystem.EncodingType.Base64,
          });

          const type = meta.mimeType.startsWith('image/')
            ? 'image'
            : meta.mimeType.startsWith('video/')
            ? 'video'
            : 'file';

          const fileInfo = {
            name,
            size: meta.totalSize || (data.length * 0.75),
            mimeType: meta.mimeType,
            localUri: fileUri,
            transferProgress: 100,
          };

          const { receiveMessage } = useChatsStore.getState();
          receiveMessage(peerId, `📎 Received: ${name}`, type, '', fileInfo);

          const { contacts } = useContactsStore.getState();
          const contact = contacts.find(c => c.id === peerId);
          if (settings.msgNotifications) {
            NotificationService.showMessageNotification(
              contact?.displayName ?? 'Unknown',
              `Shared a file: ${name}`,
              peerId,
              settings.notificationPreview
            );
          }
        } catch (e) {
          console.error('[WebRTC] File save error:', e);
        }
      });

      WebRTCService.on('groupMessage', ({ groupId, senderId, content, type, id, timestamp }: any) => {
        const { receiveGroupMessage, groups } = useGroupStore.getState();
        const group = groups.find(g => g.id === groupId);
        if (!group) return;

        const msg: Message = {
          id: id || Date.now().toString(),
          peerId: senderId, // Storing the sender's peerId to display who sent it
          content,
          type,
          direction: 'received',
          timestamp: timestamp || Date.now(),
          status: 'delivered',
        };

        receiveGroupMessage(groupId, msg);

        if (settings.msgNotifications) {
          const { contacts } = useContactsStore.getState();
          const senderContact = contacts.find(c => c.id === senderId);
          const senderName = senderContact?.displayName ?? 'Someone';
          NotificationService.showMessageNotification(
            `${senderName} inside "${group.name}"`,
            content,
            groupId, // Using groupId so clicking notification opens group chat screen
            settings.notificationPreview
          );
        }
      });

      WebRTCService.on('fileProgress', ({ peerId, name, progress }: any) => {
        useChatsStore.setState((state: any) => {
          const chatList = state.messages[peerId] ?? [];
          const lastMsgIndex = chatList.map((m: any) => m.fileInfo?.name === name).lastIndexOf(true);
          if (lastMsgIndex !== -1) {
            const updated = [...chatList];
            const original = updated[lastMsgIndex];
            updated[lastMsgIndex] = {
              ...original,
              fileInfo: original.fileInfo ? { ...original.fileInfo, transferProgress: progress } : undefined,
            };
            return { messages: { ...state.messages, [peerId]: updated } };
          }
          return {};
        });
      });
    }

    bootstrap();

    return () => {
      MDNSDiscovery.stop();
      BLEDiscovery.stop();
      SignalingService.disconnect();
      DisappearingMessages.stop();
    };
  }, []);

  if (onboarded === null) return null;
  if (!onboarded) {
    return <OnboardingScreen onComplete={() => setOnboarded(true)} />;
  }

  if (isLocked) {
    return <LockScreen onUnlock={() => setIsLocked(false)} />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {/* Main tabs */}
      <Stack.Screen name="Tabs" component={TabNavigator} />

      {/* Chat flows */}
      <Stack.Screen name="Chat"        component={ChatScreen} />
      <Stack.Screen name="GroupChat"   component={GroupChatScreen} />
      <Stack.Screen name="CreateGroup" component={CreateGroupScreen} />

      {/* Contact flows */}
      <Stack.Screen name="ContactDetail" component={ContactDetailScreen} />
      <Stack.Screen name="MediaGallery"  component={MediaGalleryScreen} />

      {/* Discovery */}
      <Stack.Screen name="WorldwideSearch" component={WorldwideSearchScreen} />

      {/* Utility screens */}
      <Stack.Screen name="Search"          component={SearchScreen} />
      <Stack.Screen name="StarredMessages" component={StarredMessagesScreen} />

      {/* Modals */}
      <Stack.Screen
        name="Call"
        component={CallScreen}
        options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="IncomingCall"
        component={IncomingCallScreen}
        options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="QRScanner"
        component={QRScannerScreen}
        options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="ImageViewer"
        component={ImageViewerScreen}
        options={{ presentation: 'fullScreenModal', animation: 'fade' }}
      />
    </Stack.Navigator>
  );
}

import { DefaultTheme, DarkTheme } from '@react-navigation/native';
import { lightColors, darkColors } from '../theme/colors';

const MyDefaultTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: lightColors.primary,
    background: lightColors.background,
    card: lightColors.cardBg,
    text: lightColors.textPrimary,
    border: lightColors.border,
    notification: lightColors.primary,
  },
};

const MyDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: darkColors.primary,
    background: darkColors.background,
    card: darkColors.cardBg,
    text: darkColors.textPrimary,
    border: darkColors.border,
    notification: darkColors.primary,
  },
};

export default function RootNavigator() {
  return (
    <ThemeProvider>
      <NavigationContainerWrapper />
    </ThemeProvider>
  );
}

function NavigationContainerWrapper() {
  const { isDark } = useTheme();
  return (
    <NavigationContainer theme={isDark ? MyDarkTheme : MyDefaultTheme}>
      <AppNavigator />
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  lockContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  lockContent: { alignItems: 'center', paddingHorizontal: 32, gap: 16, width: '100%' },
  lockIconBg: { width: 120, height: 120, borderRadius: 60, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  lockTitle: { fontSize: 24, fontWeight: '700', color: colors.white },
  lockSubtitle: { fontSize: 14, color: 'rgba(255, 255, 255, 0.5)', textAlign: 'center', lineHeight: 20 },
  lockBtn: { backgroundColor: colors.primary, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 36, marginTop: 12, minWidth: 160, alignItems: 'center' },
  lockBtnText: { color: colors.white, fontSize: 15, fontWeight: '600' },
});
