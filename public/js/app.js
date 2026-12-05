import { giftArt, hydrateIcons } from './icons.js';
import { createPeer, makeOffer, acceptOffer, acceptAnswer, addCandidate } from './rtc.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

const GIFTS = [
  { id: 'rose', name: 'Rose' },
  { id: 'spark', name: 'Sparkle' },
  { id: 'rocket', name: 'Rocket' },
  { id: 'crown', name: 'Crown' },
  { id: 'gem', name: 'Gem' },
  { id: 'fireworks', name: 'Fireworks' },
];

const isHostMode = params.get('role') === 'host';

const ME = isHostMode
  ? {
      name: params.get('name') || 'Nour Adel',
      handle: params.get('handle') || 'nour.adel',
      hue: 268,
    }
  : {
      name: params.get('name') || 'Sara',
      handle: params.get('handle') || 'sara.m',
      hue: 320,
    };

const state = {
  socket: null,
  role: isHostMode ? 'host' : 'viewer',
  room: null,
  stream: null,
  peers: new Map(), // host side: viewerId -> pc
  pc: null, // viewer side
  leaderboard: [],
  viewers: 0,
  startedAt: null,
  following: false,
  hostFollowers: 0,
  timer: null,
  profileHandle: null,
  profileBack: 'screen-feed',
};

/* ------------------------------------------------------------------ utils */

const esc = (str) =>
  String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const initial = (name) => (name || '?').trim().charAt(0).toUpperCase();

function fmtCount(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

function fmtDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function show(screenId) {
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('is-active', el.id === screenId));
  document.body.dataset.screen = screenId;
}

let toastEl = null;
let toastTimer = null;
function toast(text) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    $('app').appendChild(toastEl);
  }
  toastEl.textContent = text;
  toastEl.classList.add('is-open');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-open'), 2200);
}

function emitAck(event, payload) {
  return new Promise((resolve) => {
    state.socket.emit(event, payload, (res) => resolve(res || {}));
  });
}

/* ------------------------------------------------------------------ feed */

async function loadFeed(category = 'All') {
  const res = await fetch('/api/feed');
  const data = await res.json();
  const streams = data.streams.filter((s) => category === 'All' || s.category === category);
  $('feed-count').textContent = `${streams.length} stream${streams.length === 1 ? '' : 's'}`;
  const grid = $('feed-grid');
  grid.innerHTML = '';
  streams.forEach((stream) => {
    const card = document.createElement('button');
    card.className = 'feed-card';
    card.dataset.code = stream.code;
    card.dataset.real = stream.real ? '1' : '0';
    card.innerHTML = `
      <div class="thumb-fallback"></div>
      <img alt="" src="/img/thumb-${stream.thumb || 'live'}.jpg" onerror="this.remove()" />
      <div class="card-scrim"></div>
      <div class="card-top">
        <span class="live-chip"><span class="dot-live"></span>LIVE</span>
        <span class="viewers-chip">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/></svg>
          ${fmtCount(stream.viewers)}
        </span>
      </div>
      <div class="card-bottom">
        <div class="card-title">${esc(stream.title)}</div>
        <div class="card-host">
          <span class="avatar" style="--hue:${stream.host.hue}">${initial(stream.host.name)}</span>
          <span>${esc(stream.host.name)}</span>
        </div>
      </div>`;
    card.addEventListener('click', () => {
      if (!stream.real) {
        toast('That stream is a placeholder in this demo');
        return;
      }
      joinRoom(stream.code);
    });
    grid.appendChild(card);
  });
}

function renderChips(categories, container, onPick) {
  container.innerHTML = '';
  categories.forEach((cat, i) => {
    const chip = document.createElement('button');
    chip.className = `chip${i === 0 ? ' is-active' : ''}`;
    chip.textContent = cat;
    chip.addEventListener('click', () => {
      container.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      onPick(cat);
    });
    container.appendChild(chip);
  });
}

/* ------------------------------------------------------------------ sheets */

function openSheet(id) {
  closeSheets();
  $('sheet-scrim').classList.add('is-open');
  $(id).classList.add('is-open');
}

function closeSheets() {
  $('sheet-scrim').classList.remove('is-open');
  document.querySelectorAll('.sheet').forEach((s) => s.classList.remove('is-open'));
}

/* ------------------------------------------------------------------ chat */

function chatElement(msg) {
  const el = document.createElement('div');
  const kindClass = msg.kind === 'gift' ? ' is-gift' : msg.kind === 'system' ? ' is-system' : '';
  const mine = msg.from && msg.from.name === ME.name ? ' is-me' : '';
  el.className = `chat-msg${kindClass}${mine}`;
  if (msg.kind === 'system') {
    el.innerHTML = `<div class="bubble">${esc(msg.text)}</div>`;
    return el;
  }
  const body =
    msg.kind === 'gift'
      ? `<span class="gift-inline">${giftArt[msg.gift.id] || ''}${esc(msg.text)}</span>`
      : esc(msg.text);
  el.innerHTML = `
    <span class="avatar" style="--hue:${msg.from.hue}">${initial(msg.from.name)}</span>
    <div class="bubble"><b>${esc(msg.from.name)}</b> ${body}</div>`;
  return el;
}

function pushChat(msg, container, max = 6) {
  const el = chatElement(msg);
  container.appendChild(el);
  while (container.children.length > max) container.removeChild(container.firstElementChild);
}

/* ------------------------------------------------------------------ gifts */

function renderGiftGrid() {
  const grid = $('gift-grid');
  grid.innerHTML = '';
  GIFTS.forEach((gift) => {
    const tile = document.createElement('button');
    tile.className = 'gift-tile';
    tile.dataset.gift = gift.id;
    tile.innerHTML = `${giftArt[gift.id]}<span>${gift.name}</span><small>Free</small>`;
    tile.addEventListener('click', () => {
      sendGift(gift.id);
      closeSheets();
    });
    grid.appendChild(tile);
  });
}

function sendGift(giftId) {
  if (!state.room) return;
  state.socket.emit('gift:send', { code: state.room.code, giftId, hue: ME.hue });
}

function playGiftFx(gift, from) {
  const container = state.role === 'host' ? $('studio-fx') : $('gift-fx');
  const fly = document.createElement('div');
  fly.className = 'gift-fly';
  fly.innerHTML = `
    <div class="gift-art">${giftArt[gift.id] || ''}</div>
    <div class="gift-name">${esc(gift.name)}</div>
    <div class="gift-from">from ${esc(from.name)}</div>`;
  container.appendChild(fly);

  for (let i = 0; i < 14; i += 1) {
    const spark = document.createElement('span');
    spark.className = 'spark';
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 120;
    spark.style.left = '50%';
    spark.style.bottom = `${300 + Math.random() * 80}px`;
    spark.style.background = gift.accent || '#fbbf24';
    spark.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * dist - 40}px`);
    spark.style.animationDelay = `${Math.random() * 0.25}s`;
    container.appendChild(spark);
    setTimeout(() => spark.remove(), 1900);
  }
  setTimeout(() => fly.remove(), 2500);
}

/* ------------------------------------------------------------------ leaderboard */

function rankRow(row, index) {
  const el = document.createElement('div');
  el.className = `rank-row${row.rank === 1 ? ' is-top' : ''}`;
  el.innerHTML = `
    <span class="rank-num">${row.rank ?? index + 1}</span>
    <span class="avatar avatar-xs" style="--hue:${row.hue ?? 250}">${initial(row.name)}</span>
    <div class="rank-main">
      <div class="rank-name"><strong>${esc(row.name)}</strong><span class="rank-count">${row.count} gift${row.count === 1 ? '' : 's'}</span></div>
      <div class="rank-bar"><i style="width:${Math.round((row.share ?? 1) * 100)}%"></i></div>
    </div>`;
  return el;
}

function renderLeaderboard(rows, containerId) {
  const container = $(containerId);
  container.innerHTML = '';
  if (!rows.length) {
    container.innerHTML = '<p class="empty-note">No gifts yet. Be the first.</p>';
    return;
  }
  rows.forEach((row, i) => container.appendChild(rankRow(row, i)));
}

/* ------------------------------------------------------------------ live room */

function renderLiveHeader(room) {
  $('live-host-avatar').style.setProperty('--hue', room.host.hue);
  $('live-host-avatar').textContent = initial(room.host.name);
  $('live-host-name').textContent = room.host.name;
  $('live-viewers').textContent = fmtCount(room.viewers || 1);
  state.hostFollowers = 0;
  $('live-host-subs').textContent = '…';
  fetch(`/api/creators/${encodeURIComponent(room.host.handle)}`)
    .then((r) => r.json())
    .then((c) => {
      state.hostFollowers = c.followers;
      $('live-host-subs').textContent = `${fmtCount(c.followers)} followers`;
    })
    .catch(() => {});
}

async function joinRoom(code) {
  const res = await emitAck('viewer:join', { code, name: ME.name, handle: ME.handle, hue: ME.hue });
  if (!res.ok) {
    toast(res.error === 'live_ended' ? 'That live already ended' : 'Room not found');
    return false;
  }
  state.role = 'viewer';
  state.room = res.room;
  state.viewers = res.room.viewers;
  state.leaderboard = res.leaderboard || [];
  $('chat-stream').innerHTML = '';
  (res.history || []).forEach((msg) => pushChat(msg, $('chat-stream'), 6));
  renderLiveHeader(res.room);
  $('live-fallback').classList.remove('is-hidden');
  $('live-fallback-text').textContent = 'Connecting to the stream…';
  show('screen-live');
  history.replaceState(null, '', `/?code=${code}&name=${encodeURIComponent(ME.name)}`);
  return true;
}

function setupViewerPeer() {
  state.pc = createPeer({
    onIce: (candidate) => state.socket.emit('signal', { to: state.hostSocketId, data: { candidate } }),
    onTrack: (event) => {
      const [stream] = event.streams;
      const video = $('remote-video');
      if (video.srcObject !== stream) video.srcObject = stream;
      video.play().catch(() => {});
      $('live-fallback').classList.add('is-hidden');
    },
  });
}

function setupHostPeer(viewerId) {
  const pc = createPeer({
    onIce: (candidate) => state.socket.emit('signal', { to: viewerId, data: { candidate } }),
    onState: (status) => {
      if (status === 'failed' || status === 'closed') {
        pc.close();
        state.peers.delete(viewerId);
      }
    },
  });
  state.peers.set(viewerId, pc);
  makeOffer(pc, state.stream).then((offer) => {
    state.socket.emit('signal', { to: viewerId, data: { type: 'offer', sdp: offer.sdp } });
  });
  return pc;
}

/* ------------------------------------------------------------------ studio */

let studioSource = params.get('source') === 'clip' ? 'clip' : 'camera';

function markSourceChips() {
  document.querySelectorAll('#studio-source .chip').forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.source === studioSource);
  });
}

function stopStudioStream() {
  if (state.stream) state.stream.getTracks().forEach((track) => track.stop());
  if (state.clipVideo) {
    state.clipVideo.pause();
    state.clipVideo.src = '';
    state.clipVideo = null;
  }
  state.stream = null;
}

/**
 * The demo clip is a real video file (public/demo-assets/studio-clip.mp4) that
 * the host can broadcast instead of a camera, so the demo runs on any machine.
 * Its frames are turned into a MediaStream with captureStream().
 */
async function useClipSource() {
  const video = document.createElement('video');
  video.src = '/demo-assets/studio-clip.mp4';
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  document.body.appendChild(video);
  video.style.cssText = 'position:fixed;left:-9999px;width:2px;height:2px;opacity:0';
  await new Promise((resolve, reject) => {
    video.onloadeddata = resolve;
    video.onerror = () => reject(new Error('clip failed to load'));
  });
  await video.play();
  state.clipVideo = video;
  state.stream = typeof video.captureStream === 'function' ? video.captureStream(30) : null;
  const preview = $('local-video');
  preview.srcObject = state.stream;
  preview.classList.add('no-mirror');
  preview.play().catch(() => {});
}

async function applyStudioSource(source) {
  stopStudioStream();
  studioSource = source;
  markSourceChips();
  const tag = $('preview-tag');
  if (tag) tag.textContent = source === 'clip' ? 'Demo clip' : 'Camera preview';
  const preview = $('local-video');
  if (source === 'clip') {
    await useClipSource().catch(() => toast('Demo clip failed to load'));
    return;
  }
  preview.classList.remove('no-mirror');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 720 }, height: { ideal: 1280 }, facingMode: 'user' },
      audio: true,
    });
    state.stream = stream;
    preview.srcObject = stream;
    preview.play().catch(() => {});
  } catch (err) {
    toast('No camera available, using the demo clip');
    await applyStudioSource('clip');
  }
}

async function openStudio(source) {
  show('screen-studio');
  document.body.dataset.screen = 'screen-studio';
  await applyStudioSource(source || studioSource);
}

async function startLive() {
  if (!state.stream) {
    await applyStudioSource(studioSource);
  }
  const title = $('studio-title').value.trim() || 'Live now';
  const activeCat = $('studio-categories').querySelector('.chip.is-active');
  const res = await emitAck('host:start', {
    title,
    category: activeCat ? activeCat.textContent : 'Talk',
    name: ME.name,
    handle: ME.handle,
    hue: ME.hue,
  });
  if (!res.ok) {
    toast('Could not start the stream');
    return;
  }
  state.role = 'host';
  state.room = res.room;
  state.startedAt = res.room.startedAt;
  $('studio-code').textContent = res.code;
  $('studio-setup').hidden = true;
  $('studio-live').hidden = false;
  document.querySelectorAll('.studio-only-live').forEach((el) => (el.hidden = false));
  $('studio-viewers').textContent = '1';
  $('studio-chat').innerHTML = '';
  clearInterval(state.timer);
  state.timer = setInterval(() => {
    const secs = Math.round((Date.now() - state.startedAt) / 1000);
    $('studio-timer').textContent = fmtDuration(secs);
  }, 1000);
  $('studio-timer').textContent = '00:00';
  toast('You are live');
  loadFeed();
}

async function endLive() {
  if (!state.room) return;
  const res = await emitAck('host:end', { code: state.room.code });
  if (res.ok) renderSummary(res.summary);
}

function renderSummary(summary) {
  clearInterval(state.timer);
  $('summary-title').textContent = summary.title;
  $('summary-sub').textContent = `${summary.category} · hosted by ${summary.host.name}`;
  $('sum-duration').textContent = fmtDuration(summary.durationSec);
  $('sum-peak').textContent = fmtCount(summary.peakViewers);
  $('sum-gifts').textContent = summary.totalGifts;
  $('sum-messages').textContent = summary.messages;
  $('sum-followers').textContent = summary.newFollowers;
  $('sum-gifters').textContent = summary.uniqueGifters;
  renderLeaderboard(summary.topGifters, 'summary-gifters');
  show('screen-summary');
  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop());
    state.stream = null;
  }
}

/* ------------------------------------------------------------------ profile */

async function openProfile(handle, backScreen) {
  state.profileHandle = handle;
  state.profileBack = backScreen || document.body.dataset.screen;
  const res = await fetch(`/api/creators/${encodeURIComponent(handle)}`);
  const c = await res.json();
  $('profile-avatar').style.setProperty('--hue', c.hue);
  $('profile-avatar').textContent = initial(c.name);
  $('profile-name').innerHTML = `${esc(c.name)} ${c.verified ? '<span class="verified" data-icon="check"></span>' : ''}`;
  $('profile-handle').textContent = `@${c.handle}`;
  $('stat-followers').textContent = fmtCount(c.followers);
  $('stat-following').textContent = fmtCount(c.following);
  $('stat-gifts').textContent = fmtCount(12500 + (c.followers % 900));
  $('profile-bio').textContent = c.bio;
  $('profile-cover').style.background = `radial-gradient(90% 140% at 20% 0%, hsl(${c.hue} 70% 34%) 0%, hsl(${c.hue} 60% 18%) 45%, #0b0b14 100%)`;
  const lives = $('profile-lives');
  lives.innerHTML = '';
  (c.lives || []).forEach((life) => {
    const card = document.createElement('div');
    card.className = 'life-card';
    card.style.setProperty('--hue', life.hue ?? c.hue);
    card.innerHTML = `
      <div class="life-glow"></div>
      <div class="life-inner">
        <div class="life-title">${esc(life.title)}</div>
        <div class="life-meta">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/></svg>
          ${fmtCount(life.viewers)} · ${esc(life.when)}
        </div>
      </div>`;
    lives.appendChild(card);
  });
  hydrateIcons($('screen-profile'));
  show('screen-profile');
}

function setFollowUi(following) {
  state.following = following;
  const btn = $('live-follow');
  if (btn) {
    btn.textContent = following ? 'Following' : 'Follow';
    btn.classList.toggle('is-following', following);
  }
  const pbtn = $('profile-follow');
  if (pbtn) {
    pbtn.textContent = following ? 'Following' : 'Follow';
    pbtn.classList.toggle('is-following', following);
  }
}

function toggleFollow() {
  const handle = state.profileHandle || (state.room && state.room.host.handle);
  if (!handle) return;
  state.socket.emit('follow', { handle, who: ME.name }, (res) => {
    if (!res.ok) return;
    setFollowUi(res.following);
    toast(res.following ? `Following ${handle}` : `Unfollowed ${handle}`);
  });
}

/* ------------------------------------------------------------------ sockets */

function wireSocket() {
  const socket = io({ transports: ['websocket', 'polling'] });
  state.socket = socket;

  socket.on('viewer:joined', async ({ viewerId }) => {
    if (state.role !== 'host' || !state.stream) return;
    setupHostPeer(viewerId);
  });

  socket.on('signal', async ({ from, data }) => {
    if (data.type === 'offer') {
      state.hostSocketId = from;
      if (!state.pc) setupViewerPeer();
      const answer = await acceptOffer(state.pc, data);
      socket.emit('signal', { to: from, data: { type: 'answer', sdp: answer.sdp } });
      return;
    }
    if (data.type === 'answer') {
      const pc = state.peers.get(from);
      if (pc) await acceptAnswer(pc, data);
      return;
    }
    if (data.candidate) {
      if (state.role === 'host') {
        const pc = state.peers.get(from);
        if (pc) await addCandidate(pc, data.candidate);
      } else if (state.pc) {
        await addCandidate(state.pc, data.candidate);
      }
    }
  });

  socket.on('chat:message', (msg) => {
    pushChat(msg, $('chat-stream'), 6);
    pushChat(msg, $('studio-chat'), 5);
  });

  socket.on('gift:event', ({ gift, from }) => playGiftFx(gift, from));

  socket.on('leaderboard:update', ({ leaderboard }) => {
    state.leaderboard = leaderboard;
    renderLeaderboard(leaderboard, 'leaderboard-list');
  });

  socket.on('viewers:update', ({ viewers, peak }) => {
    state.viewers = viewers;
    $('live-viewers').textContent = fmtCount(viewers);
    $('studio-viewers').textContent = fmtCount(viewers);
  });

  socket.on('follow:update', ({ handle, followers, who }) => {
    if (state.room && handle === state.room.host.handle) {
      state.hostFollowers = followers;
      $('live-host-subs').textContent = `${fmtCount(followers)} followers`;
      if (who === ME.name) setFollowUi(true);
    }
  });

  socket.on('live:ended', ({ summary }) => {
    if (state.role === 'host') return;
    $('live-fallback-text').textContent = 'The host ended this live.';
    $('live-fallback').classList.remove('is-hidden');
    toast('Live ended');
  });

  socket.on('feed:changed', () => loadFeed());
}

/* ------------------------------------------------------------------ wiring */

function wireUi() {
  $('btn-join').addEventListener('click', () => openSheet('sheet-join'));
  $('join-go').addEventListener('click', async () => {
    const code = $('join-code').value.trim().toUpperCase();
    if (code.length < 4) {
      $('join-error').textContent = 'Enter the 6 character code.';
      return;
    }
    $('join-error').textContent = '';
    const ok = await joinRoom(code);
    if (ok) closeSheets();
    else $('join-error').textContent = 'No live stream with that code.';
  });
  $('sheet-scrim').addEventListener('click', closeSheets);

  $('live-close').addEventListener('click', () => {
    if (state.pc) {
      state.pc.close();
      state.pc = null;
    }
    show('screen-feed');
    loadFeed();
  });
  $('live-host-pill').addEventListener('click', () => {
    if (state.room) openProfile(state.room.host.handle, 'screen-live');
  });
  $('live-follow').addEventListener('click', toggleFollow);
  $('profile-follow').addEventListener('click', toggleFollow);
  $('profile-back').addEventListener('click', () => show(state.profileBack || 'screen-feed'));

  $('btn-gift').addEventListener('click', () => {
    renderLeaderboard(state.leaderboard, 'leaderboard-list');
    openSheet('sheet-gifts');
  });
  $('btn-share').addEventListener('click', () => {
    $('share-code').textContent = state.room ? state.room.code : '------';
    openSheet('sheet-share');
  });
  $('btn-studio-share').addEventListener('click', () => {
    $('share-code').textContent = state.room ? state.room.code : '------';
    openSheet('sheet-share');
  });
  $('share-copy').addEventListener('click', () => copyLink());
  document.querySelectorAll('.share-item').forEach((btn) => btn.addEventListener('click', () => copyLink()));

  $('chat-input').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const text = e.target.value.trim();
    if (!text) return;
    state.socket.emit('chat:send', { code: state.room.code, text, hue: ME.hue });
    e.target.value = '';
  });

  $('btn-golive').addEventListener('click', startLive);
  $('btn-endlive').addEventListener('click', endLive);
  $('btn-copy-code').addEventListener('click', () => copyLink());
  $('studio-back').addEventListener('click', () => {
    show('screen-feed');
    loadFeed();
  });
  $('tab-golive').addEventListener('click', () => openStudio());
  document.querySelectorAll('#studio-source .chip').forEach((chip) =>
    chip.addEventListener('click', () => applyStudioSource(chip.dataset.source)),
  );
  document.querySelectorAll('.tab-live').forEach((tab) => tab.addEventListener('click', openStudio));
  document.querySelectorAll('.tab[data-icon="user"]').forEach((tab) =>
    tab.addEventListener('click', () => openProfile(isHostMode ? ME.handle : 'nour.adel', 'screen-feed')),
  );
  $('feed-me').addEventListener('click', () => openProfile(isHostMode ? ME.handle : 'nour.adel', 'screen-feed'));
  $('summary-done').addEventListener('click', () => {
    show('screen-feed');
    loadFeed();
  });
  $('summary-share').addEventListener('click', () => {
    $('share-code').textContent = state.room ? state.room.code : '------';
    openSheet('sheet-share');
  });
}

function copyLink() {
  const link = state.room ? `${location.origin}/?code=${state.room.code}` : location.origin;
  const done = () => toast('Link copied');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link).then(done).catch(done);
  } else {
    done();
  }
  closeSheets();
}

/* ------------------------------------------------------------------ boot */

async function boot() {
  hydrateIcons();
  const meAvatar = $('feed-me');
  meAvatar.textContent = initial(ME.name);
  meAvatar.style.setProperty('--hue', ME.hue);
  wireUi();
  wireSocket();
  renderGiftGrid();

  const feedRes = await fetch('/api/feed');
  const feed = await feedRes.json();
  renderChips(feed.categories, $('feed-chips'), (cat) => loadFeed(cat));
  renderChips(['Talk', 'Music', 'Cooking', 'Gaming', 'Art'], $('studio-categories'), () => {});
  $('studio-categories').querySelector('.chip')?.classList.add('is-active');
  await loadFeed();

  const code = params.get('code');
  if (isHostMode) {
    openStudio(studioSource);
  } else if (code) {
    await joinRoom(code.toUpperCase());
  }

  document.body.dataset.ready = '1';
}

// Small hook so the screenshot/demo scripts can drive the UI deterministically.
window.__lw = {
  state,
  ME,
  joinRoom,
  openStudio,
  startLive,
  endLive,
  openProfile,
  openSheet,
  closeSheets,
  sendGift,
  toast,
};

boot();
