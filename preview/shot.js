const { chromium } = require('playwright-core');
const fs = require('fs');

const CHROME = '/root/.cache/ms-playwright/chromium-1243/chrome-linux-arm64/chrome';
const BASE = 'http://127.0.0.1:8080';
const OUT = '/tmp/filedeck-shots';
const theme = process.argv[2] || 'dark';

fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb']
  });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript((t) => { try { localStorage.setItem('ai.theme', t); } catch (e) {} }, theme);
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push('console: ' + m.text()); });
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', (r) => logs.push('REQFAIL: ' + r.url() + ' ' + (r.failure() || {}).errorText));

  // ---------- root, list ----------
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.row');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${theme}-01-list.png` });

  // ---------- grid ----------
  await page.click('#viewSeg button[data-v="grid"]');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${theme}-02-grid.png` });
  await page.click('#viewSeg button[data-v="list"]');
  await page.waitForTimeout(300);

  // ---------- search ----------
  await page.fill('#q', 'ddns');
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}/${theme}-03-search.png` });
  await page.fill('#q', '');
  await page.waitForTimeout(200);

  // ---------- hover a row ----------
  await page.hover('.row[data-kind="dir"]');
  await page.waitForTimeout(300);

  // ---------- music ----------
  await page.goto(BASE + '/music/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.row');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${theme}-04-music.png` });

  await page.click('[data-name="FileDeck Studio - Paper Lanterns.mp3"]');
  await page.waitForSelector('.dock:not([hidden])');
  await page.waitForTimeout(2600);
  const playing = await page.evaluate(() => {
    const a = document.getElementById('audio');
    return { t: a.currentTime, paused: a.paused, dur: a.duration };
  });
  console.log('PLAYING', JSON.stringify(playing));
  await page.screenshot({ path: `${OUT}/${theme}-05-playing.png` });

  await page.evaluate(() => { const a = document.getElementById('audio'); if (isFinite(a.duration)) a.currentTime = 96; });
  await page.waitForTimeout(1200);
  // lyrics sheet
  await page.click('#lyricsBtn');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${theme}-06-lyrics.png` });

  // playlist sheet
  await page.click('#tabQueue');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${theme}-07-queue.png` });

  // navigate away: player must persist
  await page.click('#lyricsBtn'); // close sheet? toggles open again; use escape
  await page.keyboard.press('Escape');
  await page.click('#crumbs a[data-nav]');
  await page.waitForSelector('.row');
  await page.waitForTimeout(1800);
  const persisted = await page.evaluate(() => {
    const a = document.getElementById('audio');
    const dock = document.getElementById('dock');
    return { t: a.currentTime, paused: a.paused, dockVisible: !dock.hidden, path: location.pathname };
  });
  console.log('PERSIST', JSON.stringify(persisted));
  await page.screenshot({ path: `${OUT}/${theme}-08-persist.png` });

  // back button
  await page.goBack();
  await page.waitForTimeout(1200);
  const back = await page.evaluate(() => ({ path: location.pathname, dock: !document.getElementById('dock').hidden, t: document.getElementById('audio').currentTime }));
  console.log('BACK', JSON.stringify(back));

  // ---------- mobile ----------
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await mctx.addInitScript((t) => { try { localStorage.setItem('ai.theme', t); } catch (e) {} }, theme);
  const mp = await mctx.newPage();
  await mp.goto(BASE + '/music/', { waitUntil: 'networkidle' });
  await mp.waitForSelector('.row');
  await mp.click('[data-name="FileDeck Studio - Paper Lanterns.mp3"]');
  await mp.waitForSelector('.dock:not([hidden])');
  await mp.waitForTimeout(800);
  await mp.screenshot({ path: `${OUT}/${theme}-09-mobile.png` });

  console.log('LOGS', JSON.stringify(logs, null, 1));
  await browser.close();
})();
