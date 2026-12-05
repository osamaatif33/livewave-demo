'use strict';

/**
 * LiveWave - a live streaming demo.
 *
 * Real: WebRTC video between a host and viewers (peer-to-peer signalling over
 * Socket.IO), real-time chat, viewer counts, gifts, gift leaderboard, follow
 * state, and the end-of-live summary. All state lives in memory, so restarting
 * the server clears every room.
 *
 * Mocked: the other streams in the feed (seeded), the gift "currency" (gifts are
 * free and cost nothing), and the profile history.
 */

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;

/* ------------------------------------------------------------------ *
 * Static content
 * ------------------------------------------------------------------ */

const GIFTS = [
  { id: 'rose', name: 'Rose', accent: '#fb7185' },
  { id: 'spark', name: 'Sparkle', accent: '#fbbf24' },
  { id: 'rocket', name: 'Rocket', accent: '#38bdf8' },
  { id: 'crown', name: 'Crown', accent: '#f59e0b' },
  { id: 'gem', name: 'Gem', accent: '#a78bfa' },
  { id: 'fireworks', name: 'Fireworks', accent: '#34d399' },
];
const GIFT_BY_ID = new Map(GIFTS.map((g) => [g.id, g]));

const CREATORS = {
  'nour.adel': {
    name: 'Nour Adel',
    handle: 'nour.adel',
    bio: 'Late-night talks, city walks and quiet playlists. Live most evenings from Cairo.',
    category: 'Talk',
    followers: 128400,
    following: 312,
    hue: 268,
    verified: true,
    lives: [
      { title: 'Roof talks: asking strangers big questions', viewers: 4820, when: '2 days ago', hue: 268 },
      { title: 'Slow morning, strong coffee', viewers: 2140, when: '4 days ago', hue: 200 },
      { title: 'Reading your messages out loud', viewers: 3390, when: '1 week ago', hue: 320 },
    ],
  },
  'youssef.kamal': {
    name: 'Youssef Kamal',
    handle: 'youssef.kamal',
    bio: 'Building small games live. Debugging out loud is half the fun.',
    category: 'Gaming',
    followers: 74200,
    following: 190,
    hue: 214,
    verified: false,
    lives: [
      { title: 'Ship a tiny platformer in one stream', viewers: 6120, when: 'yesterday', hue: 214 },
      { title: 'Refactoring a 3 year old project', viewers: 1870, when: '5 days ago', hue: 250 },
    ],
  },
  'mariam.fathy': {
    name: 'Mariam Fathy',
    handle: 'mariam.fathy',
    bio: 'Home cooking, no recipes, just technique. Ask me anything about dough.',
    category: 'Cooking',
    followers: 210900,
    following: 88,
    hue: 22,
    verified: true,
    lives: [
      { title: 'Fifteen minute flatbread', viewers: 8940, when: '3 days ago', hue: 22 },
      { title: 'One pot, three dinners', viewers: 5310, when: '6 days ago', hue: 12 },
    ],
  },
  'omar.sherif': {
    name: 'Omar Sherif',
    handle: 'omar.sherif',
    bio: 'Guitar, mostly acoustic, occasionally loud. Requests are open.',
    category: 'Music',
    followers: 46800,
    following: 402,
    hue: 158,
    verified: false,
    lives: [
      { title: 'Requests night: 40 songs', viewers: 2960, when: 'yesterday', hue: 158 },
      { title: 'Learning a song in real time', viewers: 1440, when: '1 week ago', hue: 180 },
    ],
  },
  'salma.nabil': {
    name: 'Salma Nabil',
    handle: 'salma.nabil',
    bio: 'Sketching faces from your photos. One line at a time.',
    category: 'Art',
    followers: 33700,
    following: 260,
    hue: 316,
    verified: false,
    lives: [
      { title: 'Portrait sketches from your selfies', viewers: 1820, when: '2 days ago', hue: 316 },
    ],
  },
};

// Streams that exist in the feed without a live peer connection behind them.
const SEED_STREAMS = [
  { code: 'K7M2QP', creator: 'mariam.fathy', title: 'Fifteen minute flatbread, second try', viewers: 8940, thumb: 'cook' },
  { code: 'B4XT9R', creator: 'youssef.kamal', title: 'Building a tiny platformer in one stream', viewers: 6120, thumb: 'code' },
  { code: 'R8YN3D', creator: 'omar.sherif', title: 'Requests night, bring a song', viewers: 2960, thumb: 'music' },
  { code: 'S6HV4J', creator: 'salma.nabil', title: 'Portrait sketches from your selfies', viewers: 1820, thumb: 'art' },
];

/* ------------------------------------------------------------------ *
 * App state (in memory)
 * ------------------------------------------------------------------ */

const rooms = new Map(); // code -> room
const followerSets = new Map(); // handle -> Set(name)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newCode() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  throw new Error('could not allocate a room code');
}

function creatorFor(handle) {
  return (
    CREATORS[handle] || {
      name: handle,
      handle,
      bio: '',
      category: 'Talk',
      followers: 0,
      following: 0,
      hue: 250,
      verified: false,
      lives: [],
    }
  );
}

function followerCount(handle) {
  const base = creatorFor(handle).followers;
  const extra = followerSets.get(handle)?.size || 0;
  return base + extra;
}

function publicRoom(room) {
  return {
    code: room.code,
    title: room.title,
    category: room.category,
    host: room.host,
    startedAt: room.startedAt,
    viewers: room.viewers.size,
    peak: room.peak,
    gifts: room.gifts.length,
    real: true,
  };
}

function summaryFor(room) {
  const topGifters = new Map();
  for (const gift of room.gifts) {
    const key = gift.from.handle || gift.from.name;
    const entry = topGifters.get(key) || { name: gift.from.name, handle: key, count: 0 };
    entry.count += 1;
    topGifters.set(key, entry);
  }
  const endedAt = room.endedAt || Date.now();
  return {
    code: room.code,
    title: room.title,
    category: room.category,
    host: room.host,
    startedAt: room.startedAt,
    endedAt,
    durationSec: Math.max(1, Math.round((endedAt - room.startedAt) / 1000)),
    peakViewers: room.peak,
    totalGifts: room.gifts.length,
    uniqueGifters: topGifters.size,
    messages: room.chats.filter((m) => m.kind === 'chat').length,
    newFollowers: room.newFollowers,
    topGifters: [...topGifters.values()].sort((a, b) => b.count - a.count).slice(0, 5),
    topGifts: topGiftsOf(room),
  };
}

function topGiftsOf(room) {
  const counts = new Map();
  for (const gift of room.gifts) counts.set(gift.giftId, (counts.get(gift.giftId) || 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, count]) => ({ id, name: GIFT_BY_ID.get(id)?.name || id, count }));
}

/* ------------------------------------------------------------------ *
 * HTTP API
 * ------------------------------------------------------------------ */

const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingTimeout: 20000, maxHttpBufferSize: 2e6 });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { maxAge: 0 }));

app.get('/api/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));

app.get('/api/gifts', (_req, res) => res.json({ gifts: GIFTS }));

app.get('/api/feed', (_req, res) => {
  const live = [...rooms.values()].filter((r) => !r.endedAt).map(publicRoom);
  const seeded = SEED_STREAMS.map((s) => {
    const c = creatorFor(s.creator);
    return {
      code: s.code,
      title: s.title,
      category: c.category,
      host: { name: c.name, handle: c.handle, hue: c.hue, verified: c.verified },
      viewers: s.viewers,
      thumb: s.thumb,
      real: false,
    };
  });
  // Streams with a real host connection come first, then the busiest.
  const streams = [...live, ...seeded].sort(
    (a, b) => Number(b.real) - Number(a.real) || b.viewers - a.viewers,
  );
  res.json({ streams, categories: ['All', 'Talk', 'Music', 'Cooking', 'Gaming', 'Art'] });
});

app.get('/api/creators/:handle', (req, res) => {
  const c = creatorFor(req.params.handle);
  res.json({ ...c, followers: followerCount(c.handle) });
});

app.get('/api/rooms/:code', (req, res) => {
  const room = rooms.get(String(req.params.code || '').toUpperCase());
  if (!room) return res.status(404).json({ error: 'room_not_found' });
  res.json(publicRoom(room));
});

app.get('/api/rooms/:code/summary', (req, res) => {
  const room = rooms.get(String(req.params.code || '').toUpperCase());
  if (!room) return res.status(404).json({ error: 'room_not_found' });
  res.json(summaryFor(room));
});

/* ------------------------------------------------------------------ *
 * Socket.IO: signalling, chat, gifts, presence
 * ------------------------------------------------------------------ */

const sockets = new Map(); // socket.id -> { name, handle, roomCode, role }

function broadcastViewers(room) {
  io.to(room.code).emit('viewers:update', {
    viewers: room.viewers.size,
    peak: room.peak,
    hostPresent: room.hostSocket !== null,
  });
}

function chatPayload(room, message) {
  room.chats.push(message);
  if (room.chats.length > 200) room.chats.shift();
  return message;
}

function makeMessage(kind, from, extra = {}) {
  return {
    id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    kind,
    from: { name: from.name, handle: from.handle, hue: from.hue ?? 250 },
    at: Date.now(),
    ...extra,
  };
}

io.on('connection', (socket) => {
  sockets.set(socket.id, { name: 'Guest', handle: 'guest', roomCode: null, role: 'idle' });

  socket.on('host:start', (payload = {}, ack = () => {}) => {
    const host = {
      name: String(payload.name || 'Host').slice(0, 40),
      handle: String(payload.handle || 'host').slice(0, 40),
      hue: Number.isFinite(payload.hue) ? payload.hue : 262,
      verified: Boolean(payload.verified),
    };
    const code = newCode();
    const room = {
      code,
      title: String(payload.title || 'Live now').slice(0, 80),
      category: String(payload.category || 'Talk').slice(0, 20),
      host,
      hostSocket: socket.id,
      startedAt: Date.now(),
      endedAt: null,
      viewers: new Map(),
      peak: 1,
      gifts: [],
      chats: [],
      newFollowers: 0,
      viewersSeen: new Set(),
    };
    room.viewers.set(socket.id, { name: host.name, role: 'host' });
    rooms.set(code, room);
    socket.join(code);
    const info = sockets.get(socket.id);
    info.roomCode = code;
    info.role = 'host';
    info.name = host.name;
    info.handle = host.handle;
    io.emit('feed:changed', { code, action: 'started' });
    ack({ ok: true, code, room: publicRoom(room) });
  });

  socket.on('viewer:join', (payload = {}, ack = () => {}) => {
    const code = String(payload.code || '').toUpperCase();
    const room = rooms.get(code);
    if (!room) return ack({ ok: false, error: 'room_not_found' });
    if (room.endedAt) return ack({ ok: false, error: 'live_ended' });

    const viewer = {
      name: String(payload.name || 'Viewer').slice(0, 40),
      handle: String(payload.handle || 'viewer').slice(0, 40),
      hue: Number.isFinite(payload.hue) ? payload.hue : 210,
    };
    const info = sockets.get(socket.id);
    info.roomCode = code;
    info.role = 'viewer';
    info.name = viewer.name;
    info.handle = viewer.handle;

    room.viewers.set(socket.id, { name: viewer.name, role: 'viewer' });
    room.viewersSeen.add(viewer.handle);
    room.peak = Math.max(room.peak, room.viewers.size);
    socket.join(code);

    ack({
      ok: true,
      room: publicRoom(room),
      viewerId: socket.id,
      history: room.chats.slice(-40),
      leaderboard: leaderboardOf(room),
    });

    if (room.hostSocket) {
      io.to(room.hostSocket).emit('viewer:joined', {
        viewerId: socket.id,
        name: viewer.name,
        handle: viewer.handle,
      });
    }
    chatPayload(room, makeMessage('system', { name: viewer.name, handle: viewer.handle, hue: viewer.hue }, {
      text: `${viewer.name} joined`,
    }));
    io.to(code).emit('chat:message', room.chats[room.chats.length - 1]);
    broadcastViewers(room);
    return null;
  });

  // WebRTC signalling: relay offers, answers and ICE candidates peer to peer.
  socket.on('signal', (payload = {}) => {
    const target = payload.to;
    if (!target) return;
    io.to(target).emit('signal', { from: socket.id, data: payload.data });
  });

  socket.on('chat:send', (payload = {}) => {
    const room = rooms.get(String(payload.code || '').toUpperCase());
    if (!room) return;
    const info = sockets.get(socket.id);
    const text = String(payload.text || '').trim().slice(0, 240);
    if (!text) return;
    const message = chatPayload(
      room,
      makeMessage('chat', { name: info.name, handle: info.handle, hue: payload.hue ?? 250 }, { text }),
    );
    io.to(room.code).emit('chat:message', message);
  });

  socket.on('gift:send', (payload = {}, ack = () => {}) => {
    const room = rooms.get(String(payload.code || '').toUpperCase());
    if (!room) return ack({ ok: false });
    const gift = GIFT_BY_ID.get(String(payload.giftId || ''));
    if (!gift) return ack({ ok: false });
    const info = sockets.get(socket.id);
    const from = { name: info.name, handle: info.handle, hue: payload.hue ?? 250 };
    room.gifts.push({ giftId: gift.id, giftName: gift.name, from, at: Date.now() });
    const message = chatPayload(
      room,
      makeMessage('gift', from, { text: `sent ${gift.name}`, gift: { id: gift.id, name: gift.name, accent: gift.accent } }),
    );
    io.to(room.code).emit('gift:event', {
      gift: { id: gift.id, name: gift.name, accent: gift.accent },
      from,
      total: room.gifts.length,
    });
    io.to(room.code).emit('chat:message', message);
    io.to(room.code).emit('leaderboard:update', { leaderboard: leaderboardOf(room) });
    return ack({ ok: true, total: room.gifts.length });
  });

  socket.on('follow', (payload = {}, ack = () => {}) => {
    const handle = String(payload.handle || '');
    if (!handle) return ack({ ok: false });
    if (!followerSets.has(handle)) followerSets.set(handle, new Set());
    const set = followerSets.get(handle);
    const who = String(payload.who || socket.id);
    let following = true;
    if (set.has(who)) {
      set.delete(who);
      following = false;
    } else {
      set.add(who);
      const room = rooms.get(sockets.get(socket.id)?.roomCode || '');
      if (room && room.host.handle === handle) {
        room.newFollowers += 1;
        io.to(room.code).emit('chat:message', chatPayload(room, makeMessage('system', { name: sockets.get(socket.id).name, handle: who }, { text: 'followed the host' })));
      }
    }
    io.emit('follow:update', { handle, followers: followerCount(handle), following, who });
    return ack({ ok: true, following, followers: followerCount(handle) });
  });

  socket.on('host:end', (payload = {}, ack = () => {}) => {
    const room = rooms.get(String(payload.code || '').toUpperCase());
    if (!room) return ack({ ok: false });
    if (room.hostSocket !== socket.id) return ack({ ok: false, error: 'not_host' });
    room.endedAt = Date.now();
    const summary = summaryFor(room);
    room.summary = summary;
    io.to(room.code).emit('live:ended', { summary });
    if (room.hostSocket) io.to(room.hostSocket).emit('host:summary', { summary });
    io.emit('feed:changed', { code: room.code, action: 'ended' });
    return ack({ ok: true, summary });
  });

  socket.on('room:sync', (payload = {}, ack = () => {}) => {
    const room = rooms.get(String(payload.code || '').toUpperCase());
    if (!room) return ack({ ok: false });
    return ack({
      ok: true,
      viewers: room.viewers.size,
      peak: room.peak,
      gifts: room.gifts.length,
      leaderboard: leaderboardOf(room),
      ended: Boolean(room.endedAt),
      summary: room.summary || null,
    });
  });

  socket.on('disconnect', () => {
    const info = sockets.get(socket.id);
    sockets.delete(socket.id);
    const room = info && rooms.get(info.roomCode || '');
    if (!room) return;
    room.viewers.delete(socket.id);
    if (room.hostSocket === socket.id) {
      room.hostSocket = null;
      if (!room.endedAt) {
        room.endedAt = Date.now();
        const summary = summaryFor(room);
        room.summary = summary;
        io.to(room.code).emit('live:ended', { summary });
      }
    } else if (info.role === 'viewer' && !room.endedAt) {
      chatPayload(room, makeMessage('system', { name: info.name, handle: info.handle }, { text: `${info.name} left` }));
      io.to(room.code).emit('chat:message', room.chats[room.chats.length - 1]);
    }
    broadcastViewers(room);
  });
});

function leaderboardOf(room) {
  const byUser = new Map();
  for (const gift of room.gifts) {
    const key = gift.from.handle || gift.from.name;
    const entry = byUser.get(key) || {
      name: gift.from.name,
      handle: key,
      hue: gift.from.hue ?? 250,
      count: 0,
      gifts: {},
    };
    entry.count += 1;
    entry.gifts[gift.giftId] = (entry.gifts[gift.giftId] || 0) + 1;
    byUser.set(key, entry);
  }
  const rows = [...byUser.values()].sort((a, b) => b.count - a.count).slice(0, 10);
  const max = rows[0]?.count || 1;
  return rows.map((row, i) => ({ ...row, rank: i + 1, share: row.count / max }));
}

server.listen(PORT, () => {
  console.log(`LiveWave running at http://localhost:${PORT}`);
});
