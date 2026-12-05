'use strict';

/**
 * Captures the demo flow as a numbered frame sequence (10 fps) for the demo
 * video. Screenshots are deterministic, so the result does not depend on
 * screen-recording timing.
 */

const puppeteer = require('puppeteer-core');

const OUT = process.env.LW_FRAMES || '/tmp/vf';
const BASE = process.env.LW_BASE || 'http://localhost:3000';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let idx = 0;

async function cap(page, n, hook) {
  for (let i = 0; i < n; i += 1) {
    if (hook) await hook(i);
    await page.screenshot({ path: `${OUT}/${String(idx).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 88 });
    idx += 1;
  }
}

async function newPage(browser, url) {
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(BASE, ['camera', 'microphone']);
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'networkidle2' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.body.dataset.ready === '1', { timeout: 20000 });
  return page;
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
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--font-render-hinting=none',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
    ],
  });

  const host = await newPage(browser, `${BASE}/?role=host&source=clip&name=Nour%20Adel&handle=nour.adel`);
  await sleep(1200);
  await host.bringToFront();
  await cap(host, 55, async (i) => {
    if (i !== 12) return;
    await host.click('#btn-golive');
    await host.waitForFunction(() => !document.getElementById('studio-live').hidden, { timeout: 15000 });
  });
  const code = await host.$eval('#studio-code', (el) => el.textContent.trim());
  console.log('code', code);

  const v2 = await newPage(browser, `${BASE}/?code=${code}&name=Mariam%20F.&handle=mariam.f&hue=22`);
  const v3 = await newPage(browser, `${BASE}/?code=${code}&name=Youssef%20K.&handle=youssef.k&hue=214`);
  await sleep(600);

  const viewer = await newPage(browser, `${BASE}/?name=Sara&handle=sara.m&hue=320`);
  await sleep(900);
  await viewer.bringToFront();

  await cap(viewer, 50, async (i) => {
    if (i !== 12) return;
    await viewer.click('.feed-card[data-real="1"]');
    await viewer.waitForFunction(() => document.body.dataset.screen === 'screen-live', { timeout: 15000 });
  });

  await cap(viewer, 55, async (i) => {
    if (i === 8) await chat(v2, 'the lighting is so nice tonight', 'Mariam F.', 'mariam.f', 22);
    if (i === 22) await chat(v3, 'came straight from the feed, this is smooth', 'Youssef K.', 'youssef.k', 214);
    if (i === 36) await chat(v2, 'sound is perfect on my side', 'Mariam F.', 'mariam.f', 22);
    if (i === 48) await chat(v3, 'first time here, following now', 'Youssef K.', 'youssef.k', 214);
  });

  await cap(viewer, 80, async (i) => {
    if (i === 6) await viewer.click('#btn-gift');
    if (i === 28) await viewer.click('.gift-tile[data-gift="rose"]');
    if (i === 46) await gift(v3, 'spark', 'Youssef K.', 'youssef.k', 214);
    if (i === 62) await gift(v2, 'crown', 'Mariam F.', 'mariam.f', 22);
  });

  await cap(viewer, 40, async (i) => {
    if (i === 5) await viewer.evaluate(() => window.__lw.openSheet('sheet-leaderboard'));
  });

  await cap(viewer, 40, async (i) => {
    if (i !== 5) return;
    await viewer.evaluate(() => window.__lw.closeSheets());
    await viewer.evaluate(() => window.__lw.openProfile('nour.adel', 'screen-live'));
  });

  await host.bringToFront();
  await cap(host, 55, async (i) => {
    if (i === 6) await host.click('#btn-endlive');
  });

  await browser.close();
  console.log('frames', idx);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
