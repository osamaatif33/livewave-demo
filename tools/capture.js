'use strict';

/**
 * Drives a real LiveWave session in headless Chrome and captures the screens
 * (and, with `video`, a screen recording of the demo flow).
 *
 *   node tools/capture.js shots   -> PNGs in /downloads/lw/shots
 *   node tools/capture.js video   -> WebM segments in /downloads/lw/video
 *
 * Chrome is started with a fake camera device fed from a Y4M file so the host
 * publishes real video frames without a physical camera.
 */

const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const BASE = process.env.LW_BASE || 'http://localhost:3000';
const OUT = process.env.LW_OUT || '/downloads/lw';
const CAM = process.env.LW_CAM || '/tmp/cam.y4m';
const MODE = process.argv[2] || 'shots';
const W = 390;
const H = 844;
const DSF = 2;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  return puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-video-capture=${CAM}`,
      '--autoplay-policy=no-user-gesture-required',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--disable-features=CalculateNativeWinOcclusion',
      '--font-render-hinting=none',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
    ],
  });
}

async function newPage(browser, url) {
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(BASE, ['camera', 'microphone']);
  const page = await ctx.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: DSF });
  page.on('pageerror', (err) => console.log('[page error]', err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log('[console]', msg.text());
  });
  await page.goto(url, { waitUntil: 'networkidle2' });
  await page.evaluate(() => document.fonts.ready);
  if (process.env.LW_DEBUG) console.log('dpr', await page.evaluate(() => [devicePixelRatio, innerWidth, innerHeight]));
  return page;
}

async function waitReady(page) {
  await page.waitForFunction(() => document.body.dataset.ready === '1', { timeout: 20000 });
}

async function waitVideoPlaying(page, selector = '#remote-video') {
  await page.waitForFunction(
    (sel) => {
      const v = document.querySelector(sel);
      return v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused;
    },
    { timeout: 30000 },
    selector,
  );
}

async function shot(page, name) {
  await page.bringToFront();
  await sleep(250);
  const file = path.join(OUT, 'shots', `${name}.png`);
  await page.screenshot({ path: file, type: 'png' });
  console.log('shot', name);
}

const CHATS = [
  ['Mariam F.', 'mariam.f', 22, 'the lighting is so nice tonight'],
  ['Youssef K.', 'youssef.k', 214, 'came straight from the feed, this is smooth'],
  ['Dina S.', 'dina.s', 340, 'sound is perfect on my side'],
  ['Mariam F.', 'mariam.f', 22, 'can you say hi to Cairo'],
  ['Tarek M.', 'tarek.m', 150, 'first time here, following now'],
  ['Youssef K.', 'youssef.k', 214, 'chat is fast, no lag at all'],
  ['Dina S.', 'dina.s', 340, 'what camera is that?'],
];

async function openViewer(browser, code, name, handle, hue) {
  const page = await newPage(
    browser,
    `${BASE}/?code=${code}&name=${encodeURIComponent(name)}&handle=${encodeURIComponent(handle)}&hue=${hue}`,
  );
  await waitReady(page);
  return page;
}

async function chat(page, text, name, handle, hue) {
  await page.evaluate(
    (t, n, h, hu) => {
      window.__lw.state.socket.emit('chat:send', {
        code: window.__lw.state.room.code,
        text: t,
        name: n,
        handle: h,
        hue: hu,
      });
    },
    text,
    name,
    handle,
    hue,
  );
}

async function gift(page, giftId, name, handle, hue) {
  await page.evaluate(
    (g, n, h, hu) => {
      window.__lw.state.socket.emit('gift:send', {
        code: window.__lw.state.room.code,
        giftId: g,
        name: n,
        handle: h,
        hue: hu,
      });
    },
    giftId,
    name,
    handle,
    hue,
  );
}

async function main() {
  fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'video'), { recursive: true });

  const browser = await launch();
  const host = await newPage(browser, `${BASE}/?role=host&source=clip&name=Nour%20Adel&handle=nour.adel`);
  await waitReady(host);
  await sleep(1200);
  await waitVideoPlaying(host, '#local-video');

  if (MODE === 'shots') await shot(host, '01-go-live');

  await host.click('#btn-golive');
  await host.waitForFunction(() => !document.getElementById('studio-live').hidden, { timeout: 15000 });
  const code = await host.$eval('#studio-code', (el) => el.textContent.trim());
  console.log('room code', code);
  await sleep(400);

  // Two other viewers join so the room looks like a room.
  const v2 = await openViewer(browser, code, 'Mariam F.', 'mariam.f', 22);
  const v3 = await openViewer(browser, code, 'Youssef K.', 'youssef.k', 214);
  await sleep(500);

  const viewer = await openViewer(browser, code, 'Sara', 'sara.m', 320);
  await waitVideoPlaying(viewer);
  await sleep(700);

  // Chat history
  for (const [name, handle, hue, text] of CHATS.slice(0, 4)) {
    await chat(v2, text, name, handle, hue);
    await sleep(260);
  }
  await sleep(300);

  if (MODE === 'shots') {
    await shot(viewer, '02-live-room');
    const feedPage = await newPage(browser, `${BASE}/?name=Sara&handle=sara.m&hue=320`);
    await waitReady(feedPage);
    await sleep(900);
    await shot(feedPage, '00-feed');
    await feedPage.close();
    await viewer.bringToFront();
  }

  // Gifts from a couple of viewers, then the gift panel
  await gift(v3, 'spark', 'Youssef K.', 'youssef.k', 214);
  await sleep(250);
  await gift(v2, 'rose', 'Mariam F.', 'mariam.f', 22);
  await sleep(250);
  await gift(v2, 'rose', 'Mariam F.', 'mariam.f', 22);
  await sleep(250);
  await gift(v3, 'crown', 'Youssef K.', 'youssef.k', 214);
  await sleep(250);
  await gift(v2, 'gem', 'Mariam F.', 'mariam.f', 22);
  await sleep(500);

  if (MODE === 'shots') await shot(viewer, '03-gifts-in-chat');

  await viewer.click('#btn-gift');
  await sleep(600);
  if (MODE === 'shots') await shot(viewer, '04-gift-panel');
  await viewer.evaluate(() => window.__lw.closeSheets());
  await sleep(420);
  await viewer.evaluate(() => window.__lw.sendGift('fireworks'));
  await sleep(430);
  if (MODE === 'shots') await shot(viewer, '05-gift-animation');
  await sleep(400);

  // Leaderboard
  await viewer.evaluate(() => {
    window.__lw.state.leaderboard.sort((a, b) => b.count - a.count);
  });
  await viewer.evaluate(() => window.__lw.openSheet('sheet-leaderboard'));
  await sleep(700);
  if (MODE === 'shots') await shot(viewer, '06-leaderboard');
  await viewer.evaluate(() => window.__lw.closeSheets());
  await sleep(400);

  // Profile
  await viewer.evaluate(() => window.__lw.openProfile('nour.adel', 'screen-live'));
  await sleep(900);
  if (MODE === 'shots') await shot(viewer, '07-profile');

  await viewer.evaluate(() => document.getElementById('profile-back').click());
  await sleep(500);

  // More chat, then the host ends the stream
  for (const [name, handle, hue, text] of CHATS.slice(4)) {
    await chat(v3, text, name, handle, hue);
    await sleep(220);
  }
  await sleep(600);
  if (MODE === 'shots') await shot(viewer, '08-chat');

  await host.click('#btn-endlive');
  await host.waitForFunction(() => document.body.dataset.screen === 'screen-summary', { timeout: 15000 });
  await sleep(900);
  if (MODE === 'shots') await shot(host, '09-summary');

  await browser.close();
  console.log('done', MODE);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
