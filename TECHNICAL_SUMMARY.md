# LiveWave — technical summary

**What it is.** A mobile-first live streaming web app. A host opens the studio, picks a video source (camera or a bundled demo clip), and goes live. Viewers join with a 6-character room code and immediately get the host's video, live chat, animated gifts, a gift leaderboard, a follow button and a host profile. When the host ends the stream, the app shows a summary of the session.

**Stack.**
- Node.js + Express 4 (static hosting, small JSON API).
- Socket.IO 4 for signalling, chat, presence, gifts and follows.
- WebRTC (`RTCPeerConnection`) for the actual video: one peer connection per viewer, media flows peer to peer, the server only relays SDP and ICE.
- Front end: plain ES modules, no framework and no build step. Hand-written CSS, inline SVG icons, self-hosted Inter font.
- State: in-memory maps on the server (rooms, viewers, chat history, gift log, follower sets).

**How the video works.** `viewer:join` registers the socket in a Socket.IO room and tells the host a viewer arrived. The host creates an `RTCPeerConnection` per viewer, adds the tracks of its `MediaStream`, and sends an offer through the `signal` event. The viewer answers, ICE candidates are relayed both ways, and the stream lands in the viewer's `<video>` element through `ontrack`. Two sources feed the host's `MediaStream`: `getUserMedia` (camera + mic) or a hidden looping `<video>` element playing `public/demo-assets/studio-clip.mp4`, converted with `captureStream(30)`. If the camera fails, the studio falls back to the clip, so the demo runs on any machine.

**What is real.** Video, room codes, presence and viewer counts, chat, gifts and their animations, the leaderboard, follow state and the end-of-live summary are all produced by the running app. Nothing on the live-room screen is a mock.

**What is mocked, on purpose.** Gifts are free (no payments, no coin balance, no purchase flow anywhere). Four of the five cards in the feed are seeded placeholders with poster frames from the demo clip; the first card is the real room. Creator profiles and follower base numbers are seeded.

**Assets.** The demo scene (character, desk, window, lamp, floating notes), the poster frames and the demo clip are generated for this project: the scene is drawn with canvas primitives in `public/js/scene.js`, the clip is rendered frame by frame from it and encoded with ffmpeg. Icons and gift art are hand-written SVG. The only third-party asset is the Inter font (SIL Open Font License 1.1), self-hosted. No music, no stock footage, no trademarked material; the name, mark and palette are original.

**What production would need.**
1. **Network.** A TURN server (coturn) for NAT traversal, and an SFU (LiveKit, mediasoup or Janus) once a room passes roughly ten viewers, because peer-to-peer means one uplink per viewer from the host.
2. **Accounts.** Auth (OAuth or phone OTP), profiles, and a real follower graph.
3. **Moderation.** Word filters, mute/ban, a report queue and live review, plus rate limits on chat and gifts.
4. **Payments.** Only if gifts become paid, and then platform billing rules apply: Apple in-app purchase and Google Play billing for digital goods, with refunds and tax handled.
5. **App stores.** Apple Developer Program and Google Play Console accounts, a privacy policy, data-deletion route, age rating and a review build. The web app itself can ship without them.
6. **Data.** Postgres for rooms, users and gifts; Redis for presence; object storage plus a CDN for recordings; a job queue for transcoding and thumbnails.
7. **Observability.** Structured logs, WebRTC quality metrics per viewer (packet loss, jitter, round-trip time), and alerting on connection failures.
8. **Client polish.** Unmute control (browsers start muted), reconnection with ICE restart, adaptive bitrate, and a native shell (React Native or Capacitor) if the store app matters.
