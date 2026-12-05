'use strict';

/**
 * Records the LiveWave demo flow with Chrome's screen capture (CDP screencast).
 * Each step of the journey becomes one WebM segment in /downloads/lw/video.
 * tools/build-video.sh stitches the segments into the final MP4.
 */

const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const BASE = process.env.LW_BASE || 'http://localhost:3000';
const OUT = process.env.LW_OUT || '/downloads/lw/video';
const CAM = process.env.LW_CAM || '/tmp/cam.y4m';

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
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.log('[page error]', e.message));
  await page.goto(url, { waitUntil: 'networkidle2' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.body.dataset.ready === '1', { timeout: 20000 });
  return page;
}

async function record(page, name, fn) {
  await page.bringToFront();
  const file = path.join(OUT, `${name}.webm`);
  const recorder = await page.screencast({ path: file });
  try {
    await fn();
  } finally {
    await recorder.stop();
  }
  console.log('recorded', name);
}

const chat = (page, text, name, handle, hue) =>
  page.evaluate(
    (t, n, h, hu) =>
      window.__lw.state.socket.emit('chat:send', {
        code: window.__lw.state.room.code,
        text: t,
        name: n,
        handle: h,
        hue: hu,
      }),
    text,
    name,
    handle,
    hue,
  );

const gift = (page, id, name, handle, hue) =>
  page.evaluate(
    (g, n, h, hu) =>
      window.__lw.state.socket.emit('gift:send', {
        code: window.__lw.state.room.code,
        giftId: g,
        name: n,
        handle: h,
        hue: hu,
      }),
    id,
    name,
    handle,
    hue,
  );

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await launch();

  const host = await newPage(browser, `${BASE}/?role=host&source=clip&name=Nour%20Adel&handle=nour.adel`);
  await sleep(1500);

  await record(host, 'seg1-studio', async () => {
    await sleep(2200);
    await host.click('#btn-golive');
    await host.waitForFunction(() => !document.getElementById('studio-live').hidden, { timeout: 15000 });
    await sleep(3600);
  });
  const code = await host.$eval('#studio-code', (el) => el.textContent.trim());
  console.log('code', code);

  const v2 = await newPage(browser, `${BASE}/?code=${code}&name=Mariam%20F.&handle=mariam.f&hue=22`);
  const v3 = await newPage(browser, `${BASE}/?code=${code}&name=Youssef%20K.&handle=youssef.k&hue=214`);
  await sleep(800);

  const viewer = await newPage(browser, `${BASE}/?name=Sara&handle=sara.m&hue=320`);
  await sleep(1200);

  await record(viewer, 'seg2-feed', async () => {
    await sleep(2400);
    await viewer.click('.feed-card[data-real="1"]');
    await viewer.waitForFunction(() => document.body.dataset.screen === 'screen-live', { timeout: 15000 });
    await viewer.waitForFunction(
      () => {
        const v = document.querySelector('#remote-video');
        return v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused;
      },
      { timeout: 20000 },
    );
    await sleep(2800);
  });

  await record(viewer, 'seg3-chat', async () => {
    await sleep(900);
    await chat(v2, 'the lighting is so nice tonight', 'Mariam F.', 'mariam.f', 22);
    await sleep(1300);
    await chat(v3, 'came straight from the feed, this is smooth', 'Youssef K.', 'youssef.k', 214);
    await sleep(1400);
    await chat(v2, 'sound is perfect on my side', 'Mariam F.', 'mariam.f', 22);
    await sleep(1400);
    await chat(v3, 'first time here, following now', 'Youssef K.', 'youssef.k', 214);
    await sleep(1200);
  });

  await record(viewer, 'seg4-gifts', async () => {
    await sleep(600);
    await viewer.click('#btn-gift');
    await sleep(2200);
    await viewer.click('.gift-tile[data-gift="rose"]');
    await sleep(2400);
    await gift(v3, 'spark', 'Youssef K.', 'youssef.k', 214);
    await sleep(1400);
    await gift(v2, 'crown', 'Mariam F.', 'mariam.f', 22);
    await sleep(1600);
    await gift(v3, 'fireworks', 'Youssef K.', 'youssef.k', 214);
    await sleep(2000);
  });

  await record(viewer, 'seg5-leaderboard', async () => {
    await sleep(600);
    await viewer.click('#btn-gift');
    await sleep(1200);
    await viewer.evaluate(() => window.__lw.closeSheets());
    await sleep(400);
    await viewer.evaluate(() => window.__lw.openSheet('sheet-leaderboard'));
    await sleep(3400);
  });

  await record(viewer, 'seg6-profile', async () => {
    await viewer.evaluate(() => window.__lw.closeSheets());
    await sleep(500);
    await viewer.evaluate(() => window.__lw.openProfile('nour.adel', 'screen-live'));
    await sleep(3600);
    await viewer.evaluate(() => document.getElementById('profile-back').click());
    await sleep(1200);
  });

  await record(host, 'seg7-summary', async () => {
    await sleep(700);
    await host.click('#btn-endlive');
    await host.waitForFunction(() => document.body.dataset.screen === 'screen-summary', { timeout: 15000 });
    await sleep(4200);
  });

  await browser.close();
  console.log('done video');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
