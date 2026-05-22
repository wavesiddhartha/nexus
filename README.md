# NEXUS — P2P Encrypted Communication App

> Connect directly. No middleman.

NEXUS is a fully peer-to-peer encrypted mobile app for iOS and Android.  
All messages, calls, and file transfers travel **directly between devices** — no cloud storage, no middleman, no surveillance.

---

## What makes NEXUS different

| Feature | NEXUS | WhatsApp / Telegram |
|---|---|---|
| Message storage | Device only | Server (even if encrypted) |
| Account required | No — keypair is your identity | Yes — phone number |
| File sharing | Direct P2P transfer | Uploaded to servers |
| Calls | WebRTC direct, DTLS-SRTP | Routed via servers |
| Nearby discovery | mDNS auto-detect | Not supported |
| Open source | Fully open (MIT) | Partial |

---

## Architecture

```
Device A                    Signaling Server              Device B
   |                        (tiny, no storage)               |
   |------- SDP offer ----->|                                 |
   |                        |------- SDP offer ------------->|
   |                        |<------ SDP answer -------------|
   |<------ SDP answer -----|                                 |
   |<====== Direct P2P WebRTC connection (encrypted) =======>|
   |        Server is now completely bypassed                 |
```

The signaling server only exchanges WebRTC handshake data (~2 seconds per connection). It never sees messages, files, or call audio/video.

---

## Tech Stack

### Mobile App
- **React Native 0.74** + **Expo SDK 51** + **TypeScript 5** (strict)
- **react-native-webrtc** — P2P engine (DataChannel + MediaStream)
- **@signalapp/libsignal-client** — Signal Protocol (X3DH + Double Ratchet)
- **react-native-zeroconf** — mDNS nearby discovery
- **react-native-ble-plx** — Bluetooth LE nearby fallback
- **react-native-vision-camera** — QR code scanning
- **react-native-mmkv** — Fast encrypted key storage
- **op-sqlite + SQLCipher** — Encrypted local database
- **react-native-reanimated 3** — Smooth animations
- **Zustand 4** — State management
- **NativeWind 4** — Tailwind styling

### Signaling Server (minimal)
- **Node.js 20 LTS** + **TypeScript**
- **socket.io 4** — WebSocket peer rooms
- **Fly.io** — Deploy in seconds, free tier sufficient

### TURN Server (self-hosted)
- **coturn** on any Ubuntu VPS

---

## Project Structure

```
nexus/
├── App.tsx                        # Entry point
├── app.json                       # Expo config + permissions
├── src/
│   ├── screens/
│   │   ├── ContactsScreen.tsx     # Nearby + saved contacts
│   │   ├── ChatScreen.tsx         # P2P encrypted chat
│   │   ├── CallScreen.tsx         # Voice/video call
│   │   ├── IncomingCallScreen.tsx # Incoming call UI
│   │   ├── CallsScreen.tsx        # Call history
│   │   ├── ProfileScreen.tsx      # QR code + identity
│   │   ├── QRScannerScreen.tsx    # Camera QR scanner
│   │   └── SettingsScreen.tsx     # All settings
│   ├── components/
│   │   ├── Avatar.tsx
│   │   ├── MessageBubble.tsx
│   │   ├── FileTransferCard.tsx
│   │   ├── ContactCard.tsx
│   │   └── CallControls.tsx
│   ├── services/
│   │   ├── webrtc/
│   │   │   ├── WebRTCService.ts   # PeerConnection + DataChannel
│   │   │   └── SignalingService.ts # socket.io client
│   │   ├── crypto/
│   │   │   ├── IdentityService.ts # Ed25519 keypair
│   │   │   ├── SignalProtocol.ts  # Double Ratchet E2E
│   │   │   └── QRService.ts       # QR encode/decode
│   │   ├── discovery/
│   │   │   └── MDNSDiscovery.ts   # mDNS nearby
│   │   └── db/
│   │       └── Database.ts        # SQLCipher local DB
│   ├── store/
│   │   ├── contactsStore.ts
│   │   ├── chatsStore.ts
│   │   └── callStore.ts
│   ├── navigation/
│   │   └── RootNavigator.tsx
│   ├── theme/
│   │   ├── colors.ts
│   │   └── index.ts
│   ├── utils/
│   │   ├── formatters.ts
│   │   └── chunk.ts
│   └── types.ts
└── server/                        # Signaling server
    ├── src/index.ts
    ├── Dockerfile
    ├── fly.toml
    └── package.json
```

---

## Getting Started

### 1. Install dependencies

```bash
cd nexus
npm install

# iOS
cd ios && pod install && cd ..
```

### 2. Start development

```bash
# Start Expo dev server
npx expo start

# Run on iOS simulator
npx expo run:ios

# Run on Android
npx expo run:android
```

### 3. Deploy signaling server

```bash
cd server
npm install
npm run build

# Install Fly.io CLI
curl -L https://fly.io/install.sh | sh

# Deploy
fly launch --name nexus-signal
fly deploy
```

### 4. Set up TURN server (for cross-network calls)

```bash
# On Ubuntu VPS (DigitalOcean $6/mo works)
apt install coturn

# Edit /etc/turnserver.conf:
# listening-port=3478
# tls-listening-port=5349
# use-auth-secret
# static-auth-secret=YOUR_SECRET_HERE
# realm=nexusapp.io
# fingerprint

sudo systemctl enable coturn
sudo systemctl start coturn
```

Then update `ICE_SERVERS` in `src/services/webrtc/WebRTCService.ts`.

### 5. Update signaling server URL

In `src/services/webrtc/SignalingService.ts`:
```ts
const SIGNALING_URL = 'https://your-nexus-signal.fly.dev';
```

---

## How it works

### Identity
On first launch, NEXUS generates an **Ed25519 keypair** on your device.  
Your `peerId = SHA-256(publicKey)`. Your QR code encodes your public key.  
No username, no phone number, no registration — your keypair IS your identity.

### Encryption
Every message is encrypted with the **Signal Protocol** before leaving your device:
- **X3DH** establishes a shared secret even when the recipient is offline
- **Double Ratchet** generates a new key per message (perfect forward secrecy)
- Keys never leave your device

### P2P Connection
1. You open a chat with a contact
2. Both devices connect to the signaling server via socket.io
3. WebRTC SDP offer/answer + ICE candidates are exchanged (~2 seconds)
4. A direct P2P connection is established
5. The signaling server is completely bypassed
6. All data flows encrypted device-to-device

### File Transfer
Files are split into 64KB chunks and sent over a dedicated `nexus-files` DataChannel.  
Progress is tracked chunk by chunk. If the connection drops, the transfer can resume.

### Nearby Discovery
On the same WiFi network, NEXUS uses **mDNS** (like Snapdrop) to automatically discover other NEXUS users — no server needed.  
Bluetooth LE is used as a fallback when WiFi isn't available.

---

## Security Model

- **Signaling server** — knows your peerId (a hash of your public key). Never sees content.
- **TURN server** — used as relay fallback. Sees encrypted DTLS-SRTP traffic only — cannot decrypt.
- **No telemetry, analytics, or crash reporting** by default.
- **SQLCipher AES-256** encrypts all local data at rest.
- **Perfect forward secrecy** — compromise of one message key exposes only that message.

---

## Contributing

Pull requests welcome. Please run `npm run lint` before submitting.

## License

MIT — use freely, fork freely, audit freely.

---

*NEXUS — Build something the world can trust.*
