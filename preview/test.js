const { chromium } = require('playwright-core');
const CHROME = '/root/.cache/ms-playwright/chromium-1243/chrome-linux-arm64/chrome';
const BASE = 'http://127.0.0.1:8080';

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb']
  });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => { try { localStorage.setItem('ai.theme', 'dark'); } catch (e) {} });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push('console: ' + m.text()); });
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', (r) => logs.push('REQFAIL: ' + r.url() + ' ' + ((r.failure() || {}).errorText || '')));
  const ok = (name, cond, extra = '') => console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : ''));

  // README in root folder
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.row');
  await page.waitForSelector('#readme:not([hidden])');
  const readme = await page.evaluate(() => ({
    name: document.getElementById('readmeName').textContent,
    h1: document.querySelector('#readmeBody h1')?.textContent || '',
    raw: document.getElementById('readmeRaw').getAttribute('href')
  }));
  ok('readme renders', readme.name === 'README.md' && readme.h1 === 'FileDeck' && readme.raw === '/README.md', JSON.stringify(readme));

  const md = await page.evaluate(() => window.__filedeck.mdToHtml([
    '<script>alert(1)</script>',
    '',
    '[x](javascript:alert(1))',
    '',
    '![p](https://evil.example/x.png)',
    '',
    '# 标题',
    '',
    '- 一',
    '- 二',
    '',
    '**加粗** 与 `代码`'
  ].join('\n')));
  ok('markdown escapes unsafe html', !/<script/i.test(md) && !/javascript:/i.test(md) && !/evil\.example/.test(md) &&
    md.includes('<h1>标题</h1>') && md.includes('<li>一</li>') && md.includes('<strong>加粗</strong>') && md.includes('<code>代码</code>'), md);

  // photos + image thumbs
  await page.goto(BASE + '/photos/', { waitUntil: 'networkidle' });
  await page.click('#viewSeg button[data-v="grid"]');
  await page.waitForTimeout(1500);
  const thumbs = await page.$$eval('.thumb', (n) => n.map((x) => ({ ready: x.classList.contains('ready'), w: x.naturalWidth, h: x.naturalHeight })));
  ok('image thumbnails loaded', thumbs.length === 3 && thumbs.every((t) => t.ready && t.w === 900), JSON.stringify(thumbs));
  await page.click('#viewSeg button[data-v="list"]');

  // unicode + quotes
  await page.goto(BASE + '/' + encodeURIComponent('My Folder') + '/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.row, .card');
  const names = await page.$$eval('.row .name, .card .name', (n) => n.map((x) => x.textContent));
  ok('unicode folder names', names.includes('中文 文件.txt') && names.some((n) => n.includes("it's a 'test'")), JSON.stringify(names));
  await page.click('[data-name="中文 文件.txt"]').catch(() => {});
  await page.waitForTimeout(500);

  // empty state
  await page.goto(BASE + '/' + encodeURIComponent('empty folder') + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const emptyText = await page.textContent('#stateTitle');
  ok('empty state', emptyText === '此文件夹为空', emptyText);

  // sort + filter
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.click('#sortBtn');
  await page.click('#sortMenu button[data-sort="size-desc"]');
  await page.waitForTimeout(300);
  const sizes = await page.$$eval('.row .size', (n) => n.map((x) => x.textContent));
  const units = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 };
  const bytes = sizes.filter((s) => s !== '—').map((s) => {
    const m = s.match(/^([\d.]+)\s*(B|KB|MB|GB)$/);
    return m ? parseFloat(m[1]) * units[m[2]] : NaN;
  });
  const desc = bytes.length > 3 && bytes.every((v, i) => i === 0 || bytes[i - 1] >= v);
  ok('sort by size', desc, JSON.stringify(sizes));
  const dirCount = Number(await page.textContent('#cDir'));
  await page.click('#filter button[data-f="dir"]');
  const dirRows = await page.$$eval('.row', (n) => n.length);
  ok('filter folders', dirRows === dirCount && dirCount > 0, dirRows + '/' + dirCount);
  await page.click('#filter button[data-f="all"]');

  // player: persists, queue switches, next track
  await page.goto(BASE + '/music/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.row');
  await page.waitForTimeout(400);
  ok('readme hidden when absent', await page.$eval('#readme', (e) => e.hidden));
  const idleDock = await page.$eval('#dock', (e) => e.hidden);
  ok('player hidden until playback', idleDock, String(idleDock));
  await page.click('.row[data-kind="audio"]');
  await page.waitForSelector('.dock:not([hidden])');
  await page.waitForTimeout(1800);
  ok('playing keeps page title', (await page.title()) === 'music · FileDeck', await page.title());
  const art = await page.evaluate(() => ({
    icon: document.querySelector('#art use').getAttribute('href'),
    text: document.getElementById('art').textContent.trim()
  }));
  ok('player artwork uses vinyl mark', art.icon === '#i-vinyl' && art.text === '', JSON.stringify(art));
  const t0 = await page.evaluate(() => document.getElementById('audio').currentTime);
  await page.click('[data-name="Albums"]');
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({
    path: location.pathname,
    t: document.getElementById('audio').currentTime,
    paused: document.getElementById('audio').paused,
    dock: !document.getElementById('dock').hidden,
    q: document.querySelectorAll('.qrow').length
  }));
  ok('audio continues into subfolder', !after.paused && after.t > t0 && after.dock && after.path === '/music/Albums/', JSON.stringify(after));
  ok('queue follows folder', after.q === 1, String(after.q));

  await page.click('#queueBtn');
  await page.waitForTimeout(500);
  await page.click('.qrow');
  await page.waitForTimeout(900);
  const newTrack = await page.evaluate(() => ({
    src: decodeURIComponent(document.getElementById('audio').currentSrc),
    lyr: document.querySelectorAll('.lrc-line').length
  }));
  ok('plays a track from new queue + lyrics', newTrack.src.includes('Still Water.mp3') && newTrack.lyr > 3, JSON.stringify(newTrack));
  await page.keyboard.press('Escape');

  // back navigation keeps player
  await page.goBack();
  await page.waitForTimeout(1200);
  const back = await page.evaluate(() => ({ path: location.pathname, dock: !document.getElementById('dock').hidden, paused: document.getElementById('audio').paused }));
  ok('back nav keeps player', back.path === '/music/' && back.dock && !back.paused, JSON.stringify(back));

  // search while playing
  await page.fill('#q', 'glass');
  await page.waitForTimeout(300);
  const filtered = await page.$$eval('.row .name', (n) => n.map((x) => x.textContent));
  ok('search filters', filtered.length === 1 && filtered[0].includes('Glasshouse'), JSON.stringify(filtered));
  await page.fill('#q', '');

  // theme toggle
  await page.click('#themeBtn');
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  ok('theme toggle', theme === 'light', theme);
  await page.click('#themeBtn');

  // close player, then a track row starts it again
  await page.click('#closePlayer');
  await page.waitForTimeout(400);
  const closed = await page.evaluate(() => ({ dock: document.getElementById('dock').hidden, paused: document.getElementById('audio').paused }));
  ok('close hides player', closed.dock && closed.paused, JSON.stringify(closed));
  await page.click('.row[data-kind="audio"]');
  await page.waitForTimeout(900);
  const reopened = await page.evaluate(() => ({ dock: !document.getElementById('dock').hidden, paused: document.getElementById('audio').paused, t: document.getElementById('audio').currentTime }));
  ok('track row restarts player', reopened.dock && !reopened.paused, JSON.stringify(reopened));

  // sticky topbar on long listings
  await page.goto(BASE + '/many/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.row');
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForTimeout(300);
  const sticky = await page.evaluate(() => ({
    top: document.querySelector('.topbar').getBoundingClientRect().top,
    thead: document.getElementById('thead').getBoundingClientRect().top
  }));
  ok('topbar stays sticky in long lists', Math.abs(sticky.top) < 1 && Math.abs(sticky.thead - 64) < 1, JSON.stringify(sticky));

  // direct deep link (no SPA history) still renders theme
  const p2 = await ctx.newPage();
  await p2.goto(BASE + '/docs/guides/', { waitUntil: 'networkidle' });
  const deep = await p2.evaluate(() => ({ title: document.getElementById('title').textContent, rows: document.querySelectorAll('.row, .card').length, path: location.pathname }));
  ok('deep link renders', deep.title === 'guides' && deep.rows === 1 && deep.path === '/docs/guides/', JSON.stringify(deep));

  console.log('LOGS', JSON.stringify(logs, null, 1));
  await browser.close();
})();
