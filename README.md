# LiveWave

A TikTok-style live streaming web app, built as a working demo: a host goes live from a camera (or from a bundled demo clip), viewers join with a 6-character room code, and they get peer-to-peer video, real-time chat, animated gifts, a live gift leaderboard, follows, a host profile and an end-of-live summary.

Mobile-first UI (390 x 844 reference frame), no build step, no paid services, no external assets.

![Live room](docs/live-room.png)

## Run it

```bash
npm install
npm start
```

Open http://localhost:3000.

Two windows (or two devices on the same network):

1. **Host** — open http://localhost:3000/?role=host and press *Start streaming*. The studio shows a room code, e.g. `K7M2QP`.
2. **Viewer** — open http://localhost:3000, tap the **#** button top-right, and type the room code. Or open `http://localhost:3000/?code=K7M2QP` directly.

`GET /api/health`, `/api/feed`, `/api/rooms/:code`, `/api/rooms/:code/summary` are available for debugging.

### Video source

The studio has two sources:

- **Camera** — `getUserMedia` (camera + microphone).
- **Demo clip** — a bundled 8-second original clip (`public/demo-assets/studio-clip.mp4`) played in a hidden `<video>` and turned into a `MediaStream` with `captureStream()`. If no camera is available (or permission is denied) the studio falls back to the clip automatically.

That means the demo runs anywhere, including a headless browser with no camera.

## What is real, what is mocked

| Part | Status |
| --- | --- |
| Live video | **Real.** WebRTC peer connection per viewer, signalled over Socket.IO (`offer` / `answer` / ICE relay). |
| Room codes, joining | **Real.** Server-side rooms, generated codes, presence. |
| Viewer count / peak | **Real.** Counted from connected sockets. |
| Chat | **Real.** Broadcast through Socket.IO, last 200 messages kept in memory per room. |
| Gifts + animation | **Real.** 6 gifts, broadcast to everyone in the room, animated on screen. |
| Gift leaderboard | **Real.** Aggregated server-side from the gift stream. |
| Follow | **Real** in memory (a follower set per handle); counts reset on restart. |
| End-of-live summary | **Real.** Duration, peak viewers, gifts, messages, new followers, top gifters. |
| Gift "cost" | **Mocked on purpose.** Gifts are free: no payments, no coins, no purchase flow anywhere. |
| Other streams in the feed | **Mocked.** Four seeded cards with poster frames from the demo clip; they are not live rooms. |
| Profiles and follower base | **Mocked.** Seeded creators with fixed numbers. |

Everything is in memory. Restarting the server clears rooms, chats and follows.

## Architecture

```
Browser (host)                     Node server                     Browser (viewer)
──────────────                     ───────────                     ────────────────
getUserMedia / demo clip
   │ MediaStream
   ▼
RTCPeerConnection ──── offer ─────► Socket.IO ───── offer ────────► RTCPeerConnection
   │ ◄─── answer ──────────────────────┴───────── answer ───────────────┘
   │ ◄──────────── ICE candidates relayed both ways ──────────────────► │
   │ ◄═══════════════════ media flows peer to peer ═══════════════════► │
```

- `server.js` — Express static hosting + JSON API + all Socket.IO events. Rooms, chats, gifts and follows live in `Map`s.
- `public/js/app.js` — screens, state, socket wiring, WebRTC orchestration, UI rendering.
- `public/js/rtc.js` — `RTCPeerConnection` helpers (create, offer, answer, ICE).
- `public/js/scene.js` — the demo scene, drawn on a canvas (also used for the feed poster frames).
- `public/js/icons.js` — inline SVG icon set and the six gift illustrations.
- `tools/capture.js` — drives a real session in headless Chrome and saves the screenshots.
- `tools/video.js` — records the demo flow.

### Socket.IO events

| Direction | Event | Payload |
| --- | --- | --- |
| client → server | `host:start` | `{title, category, name, handle, hue}` → ack `{code, room}` |
| client → server | `viewer:join` | `{code, name, handle, hue}` → ack `{room, history, leaderboard}` |
| client → server | `signal` | `{to, data}` — relayed to one socket (SDP or ICE) |
| client → server | `chat:send` | `{code, text}` |
| client → server | `gift:send` | `{code, giftId}` |
| client → server | `follow` | `{handle, who}` |
| client → server | `host:end` | `{code}` → ack `{summary}` |
| server → client | `viewer:joined` | `{viewerId, name}` — the host creates a peer for it |
| server → client | `viewers:update` | `{viewers, peak}` |
| server → client | `chat:message` | one message (`chat`, `gift` or `system`) |
| server → client | `gift:event` | `{gift, from, total}` |
| server → client | `leaderboard:update` | `{leaderboard}` |
| server → client | `live:ended` | `{summary}` |

## Screens

Feed · Go live (studio) · Live room · Gift panel · Gift animation · Top gifters · Host profile · End-of-live summary · Share sheet · Join-with-code sheet.

## Design notes

- Brand: LiveWave, wave mark, cyan → indigo → violet gradient, near-black surfaces.
- Type: Inter (SIL Open Font License 1.1, self-hosted in `public/fonts`).
- Icons and gift art: hand-written SVG, no icon library, no copyrighted artwork.
- The demo scene, poster frames and clip are generated for this project (`public/js/scene.js` + `public/demo-assets/studio-clip.mp4`).
- Halal by design: no gambling, no wagering, no paid gifts, no music or third-party media.

## Known limits (MVP)

- One host per room; no recording, no moderation tools, no scheduled lives.
- Video is peer-to-peer, so every viewer is an uplink from the host. Beyond a handful of viewers this needs an SFU.
- `RTC_CONFIG` has no STUN/TURN, which is fine on one machine but not across networks.
- No persistence: rooms, chats, gifts and follows are in memory.
- No auth: display names are self-declared.
- Playback starts muted in the browser because of autoplay policy; production needs an unmute control.

## Production checklist

- TURN server (coturn) for NAT traversal, and an SFU (LiveKit, mediasoup, Janus) past ~10 viewers per host.
- Accounts and auth (OAuth or phone), rate limits on chat and gifts.
- Moderation: word filters, mute/ban, report queue, live review.
- Real payments only if gifts become paid, with the app-store billing rules that follow.
- App store accounts (Apple Developer Program, Google Play Console) if it ships as a native app, plus a privacy policy and data-deletion route.
- Postgres + Redis for persistence and presence; object storage + CDN for recordings.
