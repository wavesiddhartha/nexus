/**
 * NEXUS Signaling Server
 *
 * PURPOSE: Introduce two WebRTC peers so they can connect directly.
 * This server NEVER stores messages, files, call audio/video, or user data.
 * Its job per connection: forward SDP offer/answer + ICE candidates (~2-5 seconds).
 * After that it is completely bypassed — all data flows P2P.
 *
 * Deploy: fly launch --name nexus-signal && fly deploy
 */

import express from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cors from 'cors';

const app = express();
const httpServer = createServer(app);

// Security middleware
app.use(helmet());
app.use(cors({ origin: '*', methods: ['GET'] }));
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: 'Too many requests',
  standardHeaders: true,
  legacyHeaders: false,
}));

// Health endpoint (no user data)
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    peers: io.engine.clientsCount,
    uptime: process.uptime(),
  });
});

const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  transports: ['websocket', 'polling'],
  pingTimeout: 30000,
  pingInterval: 10000,
  maxHttpBufferSize: 1e4, // 10KB max — we only forward tiny SDP/ICE payloads
});

// Ephemeral username → peerId map (in-memory only, resets on restart)
const usernameMap = new Map<string, string>(); // username -> peerId
const peerSocketMap = new Map<string, string>(); // peerId -> socketId

io.on('connection', (socket: Socket) => {
  let myPeerId: string | null = null;

  // Peer joins with their peerId
  socket.on('join', (peerId: string) => {
    if (!isValidPeerId(peerId)) return;
    myPeerId = peerId;
    socket.join(peerId);
    peerSocketMap.set(peerId, socket.id);
    console.log(`[+] ${peerId.slice(0, 8)} joined`);
  });

  // Forward WebRTC offer to target peer
  socket.on('offer', ({ target, sdp }: { target: string; sdp: string }) => {
    if (!myPeerId || !isValidPeerId(target) || !isValidSDP(sdp)) return;
    io.to(target).emit('offer', { from: myPeerId, sdp });
  });

  // Forward WebRTC answer to target peer
  socket.on('answer', ({ target, sdp }: { target: string; sdp: string }) => {
    if (!myPeerId || !isValidPeerId(target) || !isValidSDP(sdp)) return;
    io.to(target).emit('answer', { from: myPeerId, sdp });
  });

  // Forward ICE candidate to target peer
  socket.on('ice-candidate', ({ target, candidate }: { target: string; candidate: object }) => {
    if (!myPeerId || !isValidPeerId(target)) return;
    io.to(target).emit('ice-candidate', { from: myPeerId, candidate });
  });

  // Call signaling (intent only — audio/video never touches server)
  socket.on('call-invite', ({ target, callType }: { target: string; callType: string }) => {
    if (!myPeerId || !isValidPeerId(target)) return;
    io.to(target).emit('call-invite', { from: myPeerId, callType });
  });

  socket.on('call-accept', ({ target }: { target: string }) => {
    if (!myPeerId || !isValidPeerId(target)) return;
    io.to(target).emit('call-accept', { from: myPeerId });
  });

  socket.on('call-reject', ({ target }: { target: string }) => {
    if (!myPeerId || !isValidPeerId(target)) return;
    io.to(target).emit('call-reject', { from: myPeerId });
  });

  socket.on('hangup', ({ target }: { target: string }) => {
    if (!myPeerId || !isValidPeerId(target)) return;
    io.to(target).emit('hangup', { from: myPeerId });
  });

  // Worldwide username registration (ephemeral — lost on server restart)
  socket.on('user-register', ({ username, peerId }: { username: string; peerId: string }) => {
    if (!isValidUsername(username) || !isValidPeerId(peerId)) return;
    usernameMap.set(username.toLowerCase(), peerId);
  });

  // Worldwide username lookup
  socket.on('user-lookup', ({ username }: { username: string }) => {
    if (!isValidUsername(username)) {
      socket.emit('user-lookup-result', { peerId: null });
      return;
    }
    const peerId = usernameMap.get(username.toLowerCase()) ?? null;
    socket.emit('user-lookup-result', { peerId });
  });

  socket.on('disconnect', () => {
    if (myPeerId) {
      peerSocketMap.delete(myPeerId);
      console.log(`[-] ${myPeerId.slice(0, 8)} left`);
    }
  });
});

// Validation helpers — prevent abuse, never log content
function isValidPeerId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 8 && id.length <= 128 && /^[a-f0-9]+$/i.test(id);
}

function isValidSDP(sdp: unknown): sdp is string {
  return typeof sdp === 'string' && sdp.length < 8192 && sdp.includes('v=0');
}

function isValidUsername(u: unknown): u is string {
  return typeof u === 'string' && u.length >= 2 && u.length <= 32 && /^[a-z0-9_.-]+$/i.test(u);
}

const PORT = parseInt(process.env.PORT ?? '3000', 10);
httpServer.listen(PORT, () => {
  console.log(`NEXUS signaling server running on :${PORT}`);
  console.log('Zero content storage — peers only. Deploy: fly deploy');
});
