/* FileDeck — front-end. Vanilla JS, no dependencies. */
(() => {
  'use strict';

  const JSON_BASE = '/_filedeck_json';
  const ASSET_BASE = '/_filedeck';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const html = document.documentElement;
  const el = {
    crumbs: $('#crumbs'), title: $('#title'), stats: $('#stats'), up: $('#upBtn'),
    list: $('#list'), state: $('#state'), stateIcon: $('#state .ic use'), stateTitle: $('#stateTitle'),
    stateText: $('#stateText'), stateBtn: $('#stateBtn'),
    q: $('#q'), clearQ: $('#clearQ'), sortBtn: $('#sortBtn'), sortMenu: $('#sortMenu'),
    sortLabel: $('#sortLabel'), filter: $('#filter'), viewSeg: $('#viewSeg'),
    cAll: $('#cAll'), cDir: $('#cDir'), cFile: $('#cFile'),
    footInfo: $('#footInfo'), api: $('#apiLink'),
    progress: $('#progress'), panel: $('#panel'), thead: $('#thead'),
    readme: $('#readme'), readmeName: $('#readmeName'), readmeBody: $('#readmeBody'), readmeRaw: $('#readmeRaw'),
    refresh: $('#refresh'), themeBtn: $('#themeBtn'), themeIcon: $('#themeIcon'),
    dock: $('#dock'), sheet: $('#sheet'), scrim: $('#scrim'), audio: $('#audio'), toast: $('#toast'),
    tabs: { queue: $('#tabQueue'), lyrics: $('#tabLyrics') },
    queue: $('#queue'), qCount: $('#qCount'), sheetSrc: $('#sheetSrc'),
    lyrics: $('#lyrics'), lrc: $('#lrc'), lrcLines: $('#lrcLines'), lrcEmpty: $('#lrcEmpty'),
    npTitle: $('#npTitle'), npArtist: $('#npArtist'), art: $('#art'), artIni: $('#artIni'),
    tCur: $('#tCur'), tDur: $('#tDur'), seek: $('#seek'), playBtn: $('#playBtn'),
    playIcon: $('#playIcon'), prevBtn: $('#prevBtn'), nextBtn: $('#nextBtn'),
    shuffleBtn: $('#shuffleBtn'), repeatBtn: $('#repeatBtn'), muteBtn: $('#muteBtn'),
    vol: $('#vol'), viz: $('#viz'), lyricsBtn: $('#lyricsBtn'), queueBtn: $('#queueBtn'),
    closePlayer: $('#closePlayer'), sheetClose: $('#sheetClose'), tabQueue: $('#tabQueue'),
    tabLyrics: $('#tabLyrics')
  };

  /* ---------------- helpers ---------------- */

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };

  /* ---------------- markdown (README) ---------------- */

  function safeHref(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^(https?:\/\/|mailto:)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';
    return u;
  }

  function safeSrc(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(u)) return '';
    return u;
  }

  function mdInline(raw) {
    const slots = [];
    const hold = (html) => {
      slots.push(html);
      return '\u0001' + (slots.length - 1) + '\u0001';
    };
    let s = String(raw);
    s = s.replace(/`([^`\n]+)`/g, (m, code) => hold('<code>' + esc(code) + '</code>'));
    s = s.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+["'][^"']*["'])?\s*\)/g, (m, alt, src) => {
      const safe = safeSrc(src);
      return safe
        ? hold('<img src="' + esc(safe) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async">')
        : hold(esc(alt));
    });
    s = s.replace(/\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+["'][^"']*["'])?\s*\)/g, (m, text, href) => {
      const safe = safeHref(href);
      return safe
        ? hold('<a href="' + esc(safe) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + '</a>')
        : hold(esc(text));
    });
    s = esc(s);
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>')
      .replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    return s.replace(/\u0001(\d+)\u0001/g, (m, i) => slots[Number(i)]);
  }

  function mdList(lines, start) {
    const first = lines[start].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
    const base = first[1].length;
    const ordered = /\d/.test(first[2]);
    let i = start;
    let html = ordered ? '<ol>' : '<ul>';
    let open = false;
    while (i < lines.length) {
      const m = lines[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
      if (!m) break;
      const indent = m[1].length;
      if (indent < base) break;
      if (indent > base) {
        const sub = mdList(lines, i);
        html += sub.html;
        i = sub.i;
        continue;
      }
      if (open) html += '</li>';
      html += '<li>' + mdInline(m[3]);
      open = true;
      i++;
      while (i < lines.length && !lines[i].trim()) {
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j < lines.length && /^(\s*)([-*+]|\d+[.)])\s+/.test(lines[j]) && lines[j].match(/^(\s*)/)[1].length >= base) i = j;
        else break;
      }
      if (i < lines.length && lines[i].trim() && !/^(\s*)([-*+]|\d+[.)])\s+/.test(lines[i])) break;
    }
    if (open) html += '</li>';
    return { html: html + (ordered ? '</ol>' : '</ul>'), i };
  }

  function mdCells(line) {
    let s = line.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|')) s = s.slice(0, -1);
    return s.split('|').map((c) => c.trim());
  }

  function mdTable(lines, start) {
    const head = mdCells(lines[start]);
    const aligns = mdCells(lines[start + 1]).map((c) => /^:-+:$/.test(c) ? 'center' : /^-+:$/.test(c) ? 'right' : '');
    let i = start + 2;
    const rows = [];
    while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
      rows.push(mdCells(lines[i]));
      i++;
    }
    let html = '<div class="md-table"><table><thead><tr>';
    head.forEach((c, k) => {
      html += '<th' + (aligns[k] ? ' style="text-align:' + aligns[k] + '"' : '') + '>' + mdInline(c) + '</th>';
    });
    html += '</tr></thead><tbody>';
    rows.forEach((r) => {
      html += '<tr>';
      for (let k = 0; k < head.length; k++) {
        html += '<td' + (aligns[k] ? ' style="text-align:' + aligns[k] + '"' : '') + '>' + mdInline(r[k] || '') + '</td>';
      }
      html += '</tr>';
    });
    return { html: html + '</tbody></table></div>', i };
  }

  function mdToHtml(src) {
    const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let para = [];
    const flush = () => {
      if (!para.length) return;
      out.push('<p>' + mdInline(para.join(' ')) + '</p>');
      para = [];
    };
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { flush(); i++; continue; }
      const fence = line.match(/^\s*(```|~~~)\s*([\w+-]*)\s*$/);
      if (fence) {
        flush();
        const buf = [];
        const close = new RegExp('^\\s*' + fence[1] + '\\s*$');
        i++;
        while (i < lines.length && !close.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        out.push('<pre><code' + (fence[2] ? ' class="lang-' + esc(fence[2]) + '"' : '') + '>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      const head = line.match(/^(#{1,6})\s+(.*)$/);
      if (head) {
        flush();
        const n = head[1].length;
        out.push('<h' + n + '>' + mdInline(head[2].replace(/\s+#+\s*$/, '')) + '</h' + n + '>');
        i++;
        continue;
      }
      if (/^\s*((\*|-|_)\s*){3,}$/.test(line)) { flush(); out.push('<hr>'); i++; continue; }
      if (/^\s*>/.test(line)) {
        flush();
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) { buf.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
        out.push('<blockquote><p>' + mdInline(buf.join(' ')) + '</p></blockquote>');
        continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
        flush();
        const list = mdList(lines, i);
        out.push(list.html);
        i = list.i;
        continue;
      }
      if (i + 1 < lines.length && line.includes('|') &&
          /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
        flush();
        const table = mdTable(lines, i);
        out.push(table.html);
        i = table.i;
        continue;
      }
      para.push(line.trim());
      i++;
    }
    flush();
    return out.join('\n');
  }

  const AUDIO = new Set(['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'wma', 'aiff', 'aif', 'alac', 'mka']);
  const IMAGE = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'svg', 'ico', 'heic', 'heif']);
  const VIDEO = new Set(['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v', 'mpg', 'mpeg', 'ts', 'flv']);
  const ARCHIVE = new Set(['zip', 'tar', 'gz', 'tgz', 'bz2', 'xz', '7z', 'rar', 'zst', 'lz4', 'iso']);
  const CODE = new Set(['js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'json', 'html', 'htm', 'css', 'scss', 'sass', 'less', 'py', 'go', 'rs', 'c', 'cpp', 'cc', 'h', 'hpp', 'java', 'kt', 'rb', 'php', 'sh', 'bash', 'zsh', 'fish', 'sql', 'lua', 'xml', 'yml', 'yaml', 'toml']);
  const SHEET = new Set(['csv', 'tsv', 'xls', 'xlsx', 'ods', 'numbers']);
  const DOC = new Set(['doc', 'docx', 'odt', 'rtf', 'pages']);
  const FONT = new Set(['woff', 'woff2', 'ttf', 'otf', 'eot']);
  const DISK = new Set(['img', 'dmg', 'vhd', 'qcow2']);
  const CONFIG = new Set(['env', 'conf', 'cfg', 'ini', 'service', 'timer', 'socket', 'properties', 'lock']);
  const TEXT = new Set(['txt', 'md', 'markdown', 'log', 'rst', 'lrc', 'srt', 'vtt', 'nfo', 'readme']);

  function kindOf(name) {
    const i = name.lastIndexOf('.');
    if (i < 0) return 'misc';
    const ext = name.slice(i + 1).toLowerCase();
    if (AUDIO.has(ext)) return 'audio';
    if (IMAGE.has(ext)) return 'image';
    if (VIDEO.has(ext)) return 'video';
    if (ARCHIVE.has(ext)) return 'archive';
    if (SHEET.has(ext)) return 'sheet';
    if (DOC.has(ext)) return 'pdf';
    if (CONFIG.has(ext)) return 'config';
    if (FONT.has(ext)) return 'font';
    if (DISK.has(ext)) return 'disk';
    if (CODE.has(ext)) return 'code';
    if (TEXT.has(ext)) return 'text';
    return 'misc';
  }

  const KIND_LABEL = {
    folder: '文件夹', audio: '音频', image: '图片', video: '视频', archive: '压缩包',
    code: '代码', text: '文本', sheet: '表格', pdf: '文档', config: '配置',
    font: '字体', disk: '磁盘', misc: '文件'
  };
  const KIND_ICON = {
    folder: 'i-folder', audio: 'i-audio', image: 'i-image', video: 'i-video',
    archive: 'i-archive', code: 'i-code', text: 'i-text', sheet: 'i-sheet',
    pdf: 'i-pdf', config: 'i-config', font: 'i-font', disk: 'i-disk', misc: 'i-file'
  };

  const EXT_LABEL = {
    md: 'Markdown 文档', markdown: 'Markdown 文档', txt: '纯文本', log: '日志', rst: '文档',
    json: 'JSON', jsonc: 'JSON', env: '环境变量', service: '服务单元', timer: '定时器',
    socket: '套接字', conf: '配置', cfg: '配置', ini: 'INI', lock: '锁文件',
    sh: 'Shell 脚本', bash: 'Shell 脚本', zsh: 'Zsh 脚本', fish: 'Fish 脚本',
    js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript',
    jsx: 'JavaScript', css: '样式表', scss: 'Sass', sass: 'Sass', less: 'Less', html: 'HTML',
    htm: 'HTML', xml: 'XML', yml: 'YAML', yaml: 'YAML', toml: 'TOML', py: 'Python', go: 'Go',
    rs: 'Rust', c: 'C', h: 'C 头文件', cpp: 'C++', hpp: 'C++ 头文件', java: 'Java', kt: 'Kotlin',
    rb: 'Ruby', php: 'PHP', sql: 'SQL', lua: 'Lua', csv: 'CSV 表格', tsv: 'TSV 表格',
    xls: 'Excel 表格', xlsx: 'Excel 表格', ods: '表格', pdf: 'PDF 文档',
    doc: 'Word 文档', docx: 'Word 文档', zip: 'ZIP 压缩包', tar: 'Tar 包', gz: 'Gzip',
    tgz: 'Tar 包', bz2: 'Bzip2', xz: 'XZ 压缩包', '7z': '7z 压缩包', rar: 'RAR 压缩包',
    zst: 'Zstandard', bin: '二进制', b64: 'Base64', img: '磁盘映像', iso: '磁盘映像',
    mp3: 'MP3 音频', flac: 'FLAC 音频', wav: 'WAV 音频', m4a: 'M4A 音频', aac: 'AAC 音频',
    ogg: 'Ogg 音频', opus: 'Opus 音频', wma: 'WMA 音频', mp4: 'MP4 视频', mkv: 'Matroska 视频',
    webm: 'WebM 视频', mov: 'QuickTime 视频', avi: 'AVI 视频', jpg: 'JPEG 图片', jpeg: 'JPEG 图片',
    png: 'PNG 图片', gif: 'GIF 图片', webp: 'WebP 图片', avif: 'AVIF 图片', svg: 'SVG 图片',
    ico: '图标', heic: 'HEIC 图片', woff: 'Web 字体', woff2: 'Web 字体', ttf: 'TrueType 字体',
    otf: 'OpenType 字体', lrc: '歌词', srt: '字幕', vtt: '字幕', nfo: '说明'
  };
  function typeLabel(e) {
    if (e.isDir) return '文件夹';
    return EXT_LABEL[e.ext] || KIND_LABEL[e.kind];
  }

  const SIZE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  function fmtSize(n) {
    if (!n) return '0 B';
    let i = 0, v = n;
    while (v >= 1024 && i < SIZE_UNITS.length - 1) { v /= 1024; i++; }
    const s = i === 0 || v >= 100 ? String(Math.round(v)) : (v >= 10 ? v.toFixed(1) : v.toFixed(2));
    return s.replace(/\.0+$/, '') + ' ' + SIZE_UNITS[i];
  }

  const fullDate = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
  const monthDate = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  function fmtDate(d) {
    if (!(d instanceof Date) || isNaN(d)) return '—';
    const diff = Date.now() - d.getTime();
    if (diff < 60e3 && diff > -60e3) return '刚刚';
    if (diff >= 0 && diff < 36e5) return Math.max(1, Math.floor(diff / 60e3)) + ' 分钟前';
    if (diff >= 0 && diff < 864e5) return Math.floor(diff / 36e5) + ' 小时前';
    return monthDate.format(d);
  }

  function rawPath() {
    return location.pathname.endsWith('/') ? location.pathname : location.pathname + '/';
  }
  function decodedSegments() {
    const raw = rawPath();
    let dec = raw;
    try { dec = decodeURIComponent(raw); } catch (e) { /* keep raw */ }
    return dec.split('/').filter(Boolean);
  }
  function dirUrl(name, base = rawPath()) { return base + encodeURIComponent(name) + '/'; }
  function fileUrl(name, base = rawPath()) { return base + encodeURIComponent(name); }

  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.toast.classList.remove('show'), 2400);
  }

  /* ---------------- state ---------------- */

  const S = {
    path: rawPath(),
    entries: [],
    query: '',
    filter: 'all',
    sort: store.get('ai.sort') || 'name-asc',
    view: store.get('ai.view') || 'list',
    loading: true,
    error: null
  };
  let readmeSeq = 0;

  /* ---------------- theme / view ---------------- */

  function applyTheme(theme) {
    html.dataset.theme = theme;
    store.set('ai.theme', theme);
    el.themeIcon.firstElementChild.setAttribute('href', theme === 'dark' ? '#i-sun' : '#i-moon');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0a0b10' : '#f2f4f9');
  }
  applyTheme(store.get('ai.theme') ||
    (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));

  function applyView(view, save = true) {
    S.view = view;
    if (save) store.set('ai.view', view);
    $$('#viewSeg button').forEach((b) => {
      const on = b.dataset.v === view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    el.panel.classList.toggle('grid-mode', view === 'grid');
    renderRows();
  }

  /* ---------------- data ---------------- */

  function normalize(data) {
    if (!Array.isArray(data)) return [];
    return data.map((raw) => {
      const isDir = raw.type === 'directory';
      const name = String(raw.name || '').replace(/\/+$/, '');
      const size = Number(raw.size) || 0;
      const mtime = new Date(raw.mtime);
      const ext = isDir ? '' : (name.includes('.') ? name.split('.').pop().toLowerCase() : '');
      return { name, isDir, size, mtime, ext, kind: isDir ? 'folder' : kindOf(name) };
    }).filter((e) => e.name && e.name !== '.' && e.name !== '..');
  }

  async function navigate(path, opts = {}) {
    if (!path) path = '/';
    if (!path.endsWith('/')) path += '/';
    const push = opts.push !== false;
    S.loading = true;
    setLoading(true);
    try {
      const res = await fetch(JSON_BASE + path, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!res.ok) {
        const err = new Error('HTTP ' + res.status);
        err.status = res.status;
        throw err;
      }
      const data = await res.json();
      const changing = path !== S.path;
      S.entries = normalize(data);
      S.path = path;
      S.error = null;
      S.loading = false;
      if (changing) {
        S.query = '';
        S.filter = 'all';
        el.q.value = '';
        el.clearQ.hidden = true;
      }
      if (push && location.pathname !== path) history.pushState({ path }, '', path);
      if (push) window.scrollTo(0, 0);
      render();
      player.sync(S.entries, path);
    } catch (err) {
      console.error('[FileDeck] navigation failed', err);
      S.error = err;
      S.entries = [];
      S.loading = false;
      render();
      renderError(err);
    } finally {
      S.loading = false;
      setLoading(false);
    }
  }

  function setLoading(on) {
    el.progress.hidden = !on;
    el.panel.classList.toggle('is-loading', on);
  }

  /* ---------------- render ---------------- */

  function renderCrumbs() {
    const rawSegs = rawPath().split('/').filter(Boolean);
    const decSegs = decodedSegments();
    let out = `<a class="crumb" href="/" data-nav title="根目录"><svg class="ic"><use href="#i-home"/></svg><span>根目录</span></a>`;
    rawSegs.forEach((seg, i) => {
      const href = '/' + rawSegs.slice(0, i + 1).join('/') + '/';
      const label = decSegs[i] !== undefined ? decSegs[i] : seg;
      out += `<svg class="ic crumb-sep"><use href="#i-chevron"/></svg>`;
      out += (i === rawSegs.length - 1)
        ? `<span class="crumb last" title="${esc(label)}"><span>${esc(label)}</span></span>`
        : `<a class="crumb" href="${esc(href)}" data-nav title="${esc(label)}"><span>${esc(label)}</span></a>`;
    });
    el.crumbs.innerHTML = out;
  }

  function renderHero() {
    const segs = decodedSegments();
    const name = segs.length ? segs[segs.length - 1] : '文件索引';
    el.title.textContent = name;
    el.title.title = name;
    document.title = segs.length ? name + ' · FileDeck' : 'FileDeck · 文件索引';
    const entries = S.entries;
    const files = entries.filter((e) => !e.isDir);
    const dirs = entries.filter((e) => e.isDir);
    const bytes = files.reduce((a, e) => a + e.size, 0);
    let latest = null;
    entries.forEach((e) => { if (!latest || e.mtime > latest) latest = e.mtime; });
    const bits = [];
    bits.push(`<span class="stat s-files"><b>${files.length}</b> 个文件</span>`);
    bits.push(`<span class="stat s-dirs"><b>${dirs.length}</b> 个文件夹</span>`);
    if (bytes) bits.push(`<span class="stat s-size"><span class="u-total">共 </span><b>${fmtSize(bytes)}</b></span>`);
    if (latest && !isNaN(latest)) bits.push(`<span class="stat s-time">更新于 <b>${esc(fmtDate(latest))}</b></span>`);
    el.stats.innerHTML = bits.join('');
    el.up.hidden = segs.length === 0;
    const parent = segs.length > 1
      ? '/' + rawPath().split('/').filter(Boolean).slice(0, -1).join('/') + '/'
      : '/';
    el.up.setAttribute('href', parent);
    el.up.dataset.nav = '';
    el.api.href = JSON_BASE + rawPath();
    el.api.title = '查看 ' + decodeSafe(rawPath()) + ' 的原始 JSON';
  }

  function decodeSafe(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

  function currentItems() {
    const q = S.query.trim().toLowerCase();
    let items = S.entries.filter((e) => {
      if (S.filter === 'dir' && !e.isDir) return false;
      if (S.filter === 'file' && e.isDir) return false;
      if (q && !e.name.toLowerCase().includes(q)) return false;
      return true;
    });
    const [key, dir] = S.sort.split('-');
    const mul = dir === 'desc' ? -1 : 1;
    items.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      let r = 0;
      if (key === 'size') r = (a.size || 0) - (b.size || 0);
      else if (key === 'time') r = a.mtime - b.mtime;
      else r = collator.compare(a.name, b.name);
      return r * mul;
    });
    return items;
  }

  function highlight(name) {
    const q = S.query.trim();
    if (!q) return esc(name);
    const i = name.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return esc(name);
    return esc(name.slice(0, i)) + '<mark>' + esc(name.slice(i, i + q.length)) + '</mark>' + esc(name.slice(i + q.length));
  }

  function metaFor(e) {
    if (e.isDir) return '文件夹';
    return typeLabel(e);
  }

  function rowHTML(e, i) {
    const audio = e.kind === 'audio' && !e.isDir;
    const kind = e.isDir ? 'dir' : (audio ? 'audio' : 'file');
    const href = e.isDir ? dirUrl(e.name) : fileUrl(e.name);
    const target = e.isDir ? '' : ' target="_blank" rel="noopener"';
    const goIcon = e.isDir ? 'i-chevron' : (audio ? 'i-play' : 'i-external');
    const t = e.mtime instanceof Date && !isNaN(e.mtime) ? esc(fullDate.format(e.mtime)) : '';
    return `<a class="row ${e.isDir ? 'is-dir' : ''}" href="${esc(href)}"${target} data-entry data-kind="${kind}" data-name="${esc(e.name)}" style="--i:${Math.min(i, 18)}">
      <span class="tile k-${e.kind}"><svg class="ic"><use href="#${KIND_ICON[e.kind]}"/></svg></span>
      <span class="nm"><span class="name">${highlight(e.name)}</span><span class="nm-sub">${esc(metaFor(e))}${e.isDir ? '' : ' · ' + fmtSize(e.size)}</span></span>
      <span class="type">${esc(typeLabel(e))}</span>
      <span class="size">${e.isDir ? '—' : fmtSize(e.size)}</span>
      <span class="time" title="${t}">${esc(fmtDate(e.mtime))}</span>
      <span class="go"><svg class="ic"><use href="#${goIcon}"/></svg></span>
    </a>`;
  }

  function cardHTML(e, i) {
    const audio = e.kind === 'audio' && !e.isDir;
    const kind = e.isDir ? 'dir' : (audio ? 'audio' : 'file');
    const href = e.isDir ? dirUrl(e.name) : fileUrl(e.name);
    const target = e.isDir ? '' : ' target="_blank" rel="noopener"';
    const isImg = e.kind === 'image' && !e.isDir;
    const ext = e.ext && e.ext.length <= 5 ? e.ext.toUpperCase() : '';
    return `<a class="card k-${e.kind}" href="${esc(href)}"${target} data-entry data-kind="${kind}" data-name="${esc(e.name)}" style="--i:${Math.min(i, 16)}">
      <div class="card-top">
        <span class="tile"><svg class="ic"><use href="#${KIND_ICON[e.kind]}"/></svg></span>
        ${isImg ? `<img class="thumb" src="${esc(href)}" alt="" loading="lazy" decoding="async">` : ''}
        ${ext ? `<span class="ext">${esc(ext)}</span>` : ''}
        ${audio ? `<span class="card-play"><svg class="ic"><use href="#i-play"/></svg></span>` : ''}
      </div>
      <div class="name">${highlight(e.name)}</div>
      <div class="card-meta"><span class="kind">${esc(KIND_LABEL[e.kind])}</span><span class="sz">${e.isDir ? '—' : fmtSize(e.size)}</span></div>
    </a>`;
  }

  function renderRows() {
    if (S.loading && !S.entries.length) { el.list.innerHTML = ''; return; }
    const items = currentItems();
    el.list.className = 'list' + (S.view === 'grid' ? ' grid' : '');
    el.panel.classList.toggle('is-empty', !items.length);
    if (!items.length) {
      el.list.innerHTML = '';
      showState(items.length);
    } else {
      el.state.hidden = true;
      el.list.innerHTML = S.view === 'grid'
        ? items.map((e, i) => cardHTML(e, i)).join('')
        : items.map((e, i) => rowHTML(e, i)).join('');
      if (S.view === 'grid') {
        $$('.thumb', el.list).forEach((img) => {
          const ready = () => img.classList.add('ready');
          if (img.complete && img.naturalWidth) ready();
          else img.addEventListener('load', ready, { once: true });
          img.addEventListener('error', () => img.remove(), { once: true });
        });
      }
    }
    el.footInfo.textContent = S.query || S.filter !== 'all'
      ? `显示 ${items.length} / ${S.entries.length} 项`
      : `${S.entries.length} 个项目`;
    el.up.hidden = decodedSegments().length === 0;
  }

  function showState() {
    const emptyDir = S.entries.length === 0;
    const q = S.query.trim();
    el.state.hidden = false;
    el.stateBtn.hidden = true;
    el.stateBtn.removeAttribute('data-nav');
    if (q) {
      el.stateTitle.textContent = '没有匹配项';
      el.stateText.textContent = `此文件夹中没有与“${q}”匹配的内容。`;
      el.stateIcon.setAttribute('href', '#i-search');
    } else if (S.filter !== 'all') {
      el.stateTitle.textContent = S.filter === 'dir' ? '这里没有文件夹' : '这里没有文件';
      el.stateText.textContent = '切换到“全部”可以查看此文件夹的所有内容。';
      el.stateIcon.setAttribute('href', '#i-inbox');
    } else {
      el.stateTitle.textContent = '此文件夹为空';
      el.stateText.textContent = emptyDir ? '还没有上传任何文件。' : '没有可显示的条目。';
      el.stateIcon.setAttribute('href', '#i-inbox');
    }
  }

  function renderError(err) {
    const status = err && err.status;
    el.title.textContent = status === 403 ? '访问被拒绝' : status === 404 ? '未找到' : '出错了';
    document.title = el.title.textContent + ' · FileDeck';
    el.stats.innerHTML = `<span class="stat"><b>${status || '—'}</b> ${status === 403 ? '禁止访问' : status === 404 ? '不存在' : '请求失败'}</span>`;
    el.list.innerHTML = '';
    el.state.hidden = false;
    el.stateIcon.setAttribute('href', status === 403 ? '#i-alert' : '#i-inbox');
    el.stateTitle.textContent = status === 403 ? '此文件夹受保护' : '无法读取此文件夹';
    el.stateText.textContent = status === 403
      ? '服务器拒绝了请求（403）。请检查该目录的 autoindex 权限。'
      : status === 404
        ? '文件夹不存在，或 nginx 无法解析该路径。'
        : '无法加载 JSON 列表，请刷新重试。';
    el.stateBtn.hidden = false;
    el.stateBtn.href = '/';
    el.stateBtn.dataset.nav = '';
    el.stateBtn.textContent = '返回根目录';
    el.footInfo.textContent = '请求失败';
    el.up.hidden = decodedSegments().length === 0;
  }

  function renderReadme() {
    const token = ++readmeSeq;
    const entry = S.entries.find((e) => !e.isDir && /^readme\.(md|markdown)$/i.test(e.name));
    el.readme.hidden = true;
    el.readmeBody.className = 'readme-body';
    el.readmeBody.innerHTML = '';
    if (!entry) return;
    el.readme.hidden = false;
    el.readmeName.textContent = entry.name;
    el.readmeRaw.href = fileUrl(entry.name);
    if (entry.size > 512 * 1024) {
      el.readmeBody.innerHTML = '<p class="readme-note">README 超过 512 KB，请打开原文查看。</p>';
      return;
    }
    el.readmeBody.className = 'readme-body is-loading';
    el.readmeBody.textContent = '正在加载 README…';
    fetch(fileUrl(entry.name), { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then((text) => {
        if (token !== readmeSeq) return;
        if (!text.trim()) { el.readme.hidden = true; return; }
        el.readmeBody.className = 'readme-body';
        el.readmeBody.innerHTML = mdToHtml(text);
      })
      .catch((err) => {
        if (token !== readmeSeq) return;
        console.warn('[FileDeck] README failed to load', err);
        el.readme.hidden = true;
      });
  }

  function render() {
    renderCrumbs();
    renderHero();
    renderCounts();
    renderSort();
    renderRows();
    renderReadme();
  }

  function renderCounts() {
    const files = S.entries.filter((e) => !e.isDir).length;
    el.cAll.textContent = S.entries.length;
    el.cDir.textContent = S.entries.length - files;
    el.cFile.textContent = files;
  }

  const SORT_LABELS = {
    'name-asc': '名称', 'name-desc': '名称 ↓', 'time-desc': '最新',
    'time-asc': '最早', 'size-desc': '最大', 'size-asc': '最小'
  };
  function renderSort() {
    el.sortLabel.textContent = SORT_LABELS[S.sort] || '名称';
    $$('#sortMenu button').forEach((b) => b.classList.toggle('on', b.dataset.sort === S.sort));
    $$('#filter button').forEach((b) => {
      const on = b.dataset.f === S.filter;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
  }

  /* ---------------- player ---------------- */

  const player = (() => {
    const audio = el.audio;
    const P = {
      queue: [], idx: -1, dirPath: null, active: false,
      shuffle: false, repeat: 'off',
      playing: false, lrc: [], lrcIdx: -1, lrcFor: null, lyricsOn: false,
      ctx: null, analyser: null, freq: null, vizRaf: 0, vizVals: null,
      sheet: null, cache: new Map()
    };

    const PALETTES = [
      ['#8b7bff', '#43e6c8'], ['#ff8ac2', '#8b7bff'], ['#f0b64b', '#ff6fae'],
      ['#43e6c8', '#7cc4f5'], ['#96a2ff', '#ff8ac2'], ['#c3a4ff', '#5fd6b4']
    ];

    const rawVol = store.get('ai.vol');
    const storedVol = rawVol === null ? NaN : Number(rawVol);
    audio.volume = isNaN(storedVol) ? 0.8 : Math.min(1, Math.max(0, storedVol));
    el.vol.value = String(Math.round(audio.volume * 100));
    el.vol.parentElement.style.setProperty('--p', el.vol.value + '%');
    if (audio.volume === 0) el.muteBtn.firstElementChild.firstElementChild.setAttribute('href', '#i-mute');

    function parseTitle(name) {
      const base = name.replace(/\.[^.]+$/, '');
      const m = base.match(/^(.+?)\s+-\s+(.+)$/);
      if (m) return { artist: m[1].trim(), title: m[2].trim() };
      return { artist: '', title: base };
    }

    function hash(s) {
      let h = 0;
      for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
      return Math.abs(h);
    }

    function findLrc(entries, audioName, base) {
      const stem = audioName.replace(/\.[^.]+$/, '').toLowerCase();
      const found = entries.find((e) => !e.isDir && e.ext === 'lrc' && e.name.replace(/\.[^.]+$/, '').toLowerCase() === stem);
      return found ? fileUrl(found.name, base) : null;
    }

    function sync(entries, path) {
      const tracks = entries
        .filter((e) => e.kind === 'audio' && !e.isDir)
        .map((e) => {
          const meta = parseTitle(e.name);
          return {
            name: e.name, url: fileUrl(e.name, path), size: e.size,
            title: meta.title, artist: meta.artist,
            lrc: findLrc(entries, e.name, path)
          };
        });
      if (!tracks.length) return;

      const pathOf = (u) => { try { return decodeURIComponent(new URL(u, location.href).pathname); } catch (e) { return u; } };
      const currentUrl = P.idx >= 0 && P.queue[P.idx] ? P.queue[P.idx].url : audio.currentSrc;
      const currentPath = currentUrl ? pathOf(currentUrl) : '';
      P.queue = tracks;
      P.dirPath = path;
      const at = currentPath ? tracks.findIndex((t) => pathOf(t.url) === currentPath) : -1;
      P.idx = at;

      if (!P.active) {
        P.idx = -1;
        renderQueue();
      } else {
        renderQueue();
        if (at >= 0 && P.lrcFor !== (tracks[at].lrc || '')) applyLyrics(tracks[at]);
      }
    }

    function load(i, play) {
      if (i < 0 || i >= P.queue.length) return;
      P.idx = i;
      const t = P.queue[i];
      audio.src = t.url;
      audio.load();
      setNow(t);
      P.vizVals = null;
      if (P.active) drawViz(performance.now() / 1000, false);
      renderQueue();
      applyLyrics(t);
      setMediaSession(t);
      if (play) doPlay();
      else setPlaying(false);
    }

    function playName(name) {
      const i = P.queue.findIndex((t) => t.name === name);
      if (i < 0) return false;
      if (i === P.idx && audio.currentSrc) { toggle(); return true; }
      load(i, true);
      return true;
    }

    function toggle() {
      if (!P.queue.length && !audio.currentSrc) return;
      if (audio.paused) doPlay();
      else audio.pause();
    }

    function doPlay() {
      ensureAudio();
      const p = audio.play();
      if (p && p.catch) {
        p.then(() => setPlaying(true)).catch(() => {
          setPlaying(false);
          toast('浏览器阻止了播放，请再次点击播放。');
        });
      }
    }

    function showDock() {
      P.active = true;
      el.dock.hidden = false;
      document.body.classList.add('has-player');
    }

    function setPlaying(on) {
      if (on) showDock();
      P.playing = on;
      el.dock.classList.toggle('playing', on);
      el.playBtn.setAttribute('aria-label', on ? '暂停' : '播放');
      el.playBtn.title = on ? '暂停' : '播放';
      el.playIcon.firstElementChild.setAttribute('href', on ? '#i-pause' : '#i-play');
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
      if (on) startViz(); else stopViz();
    }

    function setNow(t) {
      el.npTitle.textContent = t.title;
      el.npTitle.title = t.name;
      const dirName = P.dirPath ? decodeSafe(P.dirPath).split('/').filter(Boolean).pop() : '';
      el.npArtist.textContent = t.artist || dirName || '音频';
      el.npArtist.title = t.artist || '';
      const pal = PALETTES[hash(t.title) % PALETTES.length];
      el.art.style.setProperty('--a1', pal[0]);
      el.art.style.setProperty('--a2', pal[1]);
      const words = t.title.split(/[\s\-_]+/).filter(Boolean);
      const ini = words.length > 1 ? (words[0][0] + words[1][0]) : t.title.slice(0, 2);
      el.artIni.textContent = (ini || '♪').toUpperCase();
      el.tDur.textContent = '0:00';
      el.tCur.textContent = '0:00';
      el.seek.value = '0';
      el.seek.parentElement.style.setProperty('--p', '0%');
      document.title = t.title + ' · FileDeck';
    }

    function setMediaSession(t) {
      if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: t.title,
          artist: t.artist || '',
          album: P.dirPath ? decodeSafe(P.dirPath) : ''
        });
      } catch (e) { /* ignore */ }
    }

    function fmtTime(s) {
      if (!isFinite(s) || s < 0) s = 0;
      const m = Math.floor(s / 60);
      const r = Math.floor(s % 60);
      return m + ':' + String(r).padStart(2, '0');
    }

    function updateTime() {
      const d = audio.duration;
      const cur = audio.currentTime || 0;
      el.tCur.textContent = fmtTime(cur);
      if (isFinite(d) && d > 0) {
        el.tDur.textContent = fmtTime(d);
        el.seek.value = String(Math.round((cur / d) * 1000));
        el.seek.parentElement.style.setProperty('--p', (cur / d * 100).toFixed(2) + '%');
      }
      syncLyrics(cur);
    }

    function next(auto) {
      if (!P.queue.length) return;
      if (P.idx < 0) { load(0, true); return; }
      let i;
      if (P.shuffle && P.queue.length > 1) {
        do { i = Math.floor(Math.random() * P.queue.length); } while (i === P.idx);
      } else {
        i = P.idx + 1;
        if (i >= P.queue.length) {
          if (P.repeat === 'off' && auto) { setPlaying(false); audio.pause(); return; }
          i = 0;
        }
      }
      load(i, true);
    }

    function prev() {
      if (!P.queue.length) return;
      if (audio.currentTime > 3) { audio.currentTime = 0; return; }
      let i = P.idx - 1;
      if (i < 0) i = P.queue.length - 1;
      load(i, true);
    }

    function renderQueue() {
      el.qCount.textContent = P.queue.length;
      el.sheetSrc.textContent = P.dirPath ? '播放自 ' + decodeSafe(P.dirPath) : '';
      if (!P.queue.length) {
        el.queue.innerHTML = `<div class="lrc-empty show">此文件夹没有可播放的音频。</div>`;
        return;
      }
      el.queue.innerHTML = P.queue.map((t, i) => {
        const on = i === P.idx;
        return `<div class="qrow ${on ? 'on' : ''}" data-q="${i}" role="button" tabindex="0">
          <span class="qidx">${on ? `<span class="bars"><i></i><i></i><i></i><i></i></span>` : String(i + 1).padStart(2, '0')}</span>
          <span class="qmain"><span class="qtitle">${esc(t.title)}</span><span class="qartist">${esc(t.artist || '未知艺术家')}</span></span>
          <span class="qmeta">${fmtSize(t.size)}</span>
        </div>`;
      }).join('');
    }

    /* ---- lyrics ---- */
    function parseLrc(text) {
      const out = [];
      const rows = String(text).replace(/\r/g, '').split('\n');
      const tag = /\[(\d{1,2}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;
      rows.forEach((line) => {
        tag.lastIndex = 0;
        const times = [];
        let m;
        while ((m = tag.exec(line))) {
          const sec = parseFloat(String(m[2]).replace(':', '.'));
          times.push(parseInt(m[1], 10) * 60 + sec);
        }
        const body = line.replace(/\[[^\]]*\]/g, '').trim();
        if (body && times.length) times.forEach((t) => out.push({ t, text: body }));
      });
      out.sort((a, b) => a.t - b.t);
      return out;
    }

    async function applyLyrics(t) {
      P.lrcFor = t.lrc || '';
      P.lrcIdx = -1;
      P.lines = [];
      el.lrcLines.innerHTML = '';
      el.lrcEmpty.classList.remove('show');
      el.tabLyrics.classList.toggle('disabled', !t.lrc);
      if (!t.lrc) {
        el.lrc.hidden = true;
        el.lrcEmpty.textContent = '这首歌暂无歌词。';
        el.lrcEmpty.classList.add('show');
        return;
      }
      let text = P.cache.get(t.lrc);
      if (text === undefined) {
        try {
          const r = await fetch(t.lrc, { cache: 'force-cache' });
          text = r.ok ? await r.text() : '';
        } catch (e) { text = ''; }
        P.cache.set(t.lrc, text);
        if (P.lrcFor !== t.lrc) return;
      }
      const lines = parseLrc(text);
      P.lines = lines;
      if (!lines.length) {
        el.lrc.hidden = true;
        el.lrcEmpty.textContent = '歌词文件为空。';
        el.lrcEmpty.classList.add('show');
        return;
      }
      el.lrc.hidden = false;
      el.lrcEmpty.classList.remove('show');
      el.lrcLines.innerHTML = lines.map((l) => `<div class="lrc-line" data-t="${l.t}">${esc(l.text)}</div>`).join('');
      el.lrcLines.style.transform = 'translateY(0)';
      centerLyrics(0);
      syncLyrics(audio.currentTime || 0);
    }

    function syncLyrics(time) {
      if (!P.lines || !P.lines.length) return;
      const lines = P.lines;
      let lo = 0, hi = lines.length - 1, idx = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (lines[mid].t <= time + 0.12) { idx = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      if (idx === P.lrcIdx) return;
      P.lrcIdx = idx;
      const nodes = el.lrcLines.children;
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].classList.toggle('on', i === idx);
        nodes[i].classList.toggle('near', Math.abs(i - idx) === 1);
      }
      if (idx >= 0) centerLyrics(idx);
    }

    function centerLyrics(idx) {
      if (!P.lines || !P.lines.length) return;
      const first = el.lrcLines.children[0];
      const lh = first ? first.getBoundingClientRect().height : 34;
      const N = Math.max(3, Math.round(el.lrc.clientHeight / lh));
      const start = Math.min(Math.max(0, idx - Math.floor(N / 2)), Math.max(0, P.lines.length - N));
      el.lrcLines.style.transform = 'translateY(' + (-start * lh) + 'px)';
    }

    /* ---- visualizer ---- */
    function ensureAudio() {
      try {
        if (!P.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          P.ctx = new AC();
          const src = P.ctx.createMediaElementSource(audio);
          const an = P.ctx.createAnalyser();
          an.fftSize = 512;
          an.minDecibels = -90;
          an.maxDecibels = -6;
          an.smoothingTimeConstant = 0.75;
          src.connect(an);
          an.connect(P.ctx.destination);
          P.analyser = an;
          P.freq = new Uint8Array(an.frequencyBinCount);
        }
        if (P.ctx.state === 'suspended') P.ctx.resume();
      } catch (e) { /* visualizer is optional */ }
    }

    const viz = el.viz;
    const vctx = viz.getContext('2d');
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    const VIZ_N = 18;
    function sizeViz() {
      const w = 104, h = 30;
      viz.width = w * DPR;
      viz.height = h * DPR;
      viz.style.width = w + 'px';
      viz.style.height = h + 'px';
      vctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    sizeViz();

    function drawViz(t, animate) {
      const w = 104, h = 30, gap = 3;
      const bw = (w - gap * (VIZ_N - 1)) / VIZ_N;
      if (!P.vizVals) P.vizVals = new Float32Array(VIZ_N);
      vctx.clearRect(0, 0, w, h);

      let data = null;
      if (P.analyser && P.freq && P.playing) {
        P.analyser.getByteFrequencyData(P.freq);
        data = P.freq;
      }

      for (let i = 0; i < VIZ_N; i++) {
        vctx.fillStyle = i < VIZ_N * 0.38 ? '#4fe0c4' : i < VIZ_N * 0.76 ? '#9b8cff' : '#ff8ac2';
        let target;
        if (data) {
          const maxBin = Math.min(150, data.length - 1);
          const lo = Math.floor(Math.pow(i / VIZ_N, 1.5) * maxBin) + 1;
          const hi = Math.max(lo + 2, Math.floor(Math.pow((i + 1) / VIZ_N, 1.5) * maxBin) + 1);
          let sum = 0, n = 0;
          for (let k = lo; k < hi && k <= maxBin; k++) { sum += data[k]; n++; }
          const a = 0.5 + 0.5 * Math.sin(i * 0.62 + t * 2.6);
          const b = 0.5 + 0.5 * Math.sin(i * 0.21 - t * 1.3);
          const floor = 0.09 + Math.pow(a, 1.4) * 0.12 * (0.4 + 0.6 * b);
          const level = sum / Math.max(1, n) / 255;
          const comp = 0.85 + 0.35 * (i / (VIZ_N - 1));
          target = Math.min(0.92, Math.max(floor, Math.pow(level, 0.6) * comp * 0.9));
        } else if (P.playing) {
          const a = 0.5 + 0.5 * Math.sin(i * 0.62 + t * 2.6);
          const b = 0.5 + 0.5 * Math.sin(i * 0.21 - t * 1.3);
          target = 0.08 + Math.pow(a, 1.4) * 0.3 * (0.35 + 0.65 * b);
        } else {
          const wv = Math.sin(i * 0.5 + 0.9) * 0.5 + 0.5;
          const wv2 = Math.sin(i * 0.17 + 2.1) * 0.5 + 0.5;
          target = 0.2 + wv * 0.42 * (0.5 + 0.5 * wv2);
        }
        if (animate) P.vizVals[i] += (target - P.vizVals[i]) * (target > P.vizVals[i] ? 0.38 : 0.12);
        else P.vizVals[i] = target;

        const bh = Math.max(3.2, Math.min(h, P.vizVals[i] * h));
        const x = i * (bw + gap);
        const y = h - bh;
        const r = Math.min(bw / 2, 1.5);
        vctx.beginPath();
        vctx.moveTo(x + r, y);
        vctx.arcTo(x + bw, y, x + bw, y + bh, r);
        vctx.arcTo(x + bw, y + bh, x, y + bh, r);
        vctx.arcTo(x, y + bh, x, y, r);
        vctx.arcTo(x, y, x + bw, y, r);
        vctx.fill();
      }
    }

    function vizLoop(ts) {
      P.vizRaf = requestAnimationFrame(vizLoop);
      drawViz(ts / 1000, true);
    }
    function startViz() {
      if (P.vizRaf) return;
      P.vizRaf = requestAnimationFrame(vizLoop);
    }
    function stopViz() {
      if (P.vizRaf) cancelAnimationFrame(P.vizRaf);
      P.vizRaf = 0;
      if (P.active) drawViz(performance.now() / 1000, false);
    }
    function clearViz() {
      if (P.vizRaf) cancelAnimationFrame(P.vizRaf);
      P.vizRaf = 0;
      P.vizVals = null;
      vctx.clearRect(0, 0, viz.width, viz.height);
    }

    /* ---- sheet ---- */
    function setSheet(tab) {
      if (tab === 'lyrics' && P.lines && P.lines.length) {
        requestAnimationFrame(() => centerLyrics(P.lrcIdx >= 0 ? P.lrcIdx : 0));
      }
      P.sheet = tab;
      el.sheet.classList.add('open');
      el.scrim.classList.add('show');
      el.sheet.setAttribute('aria-hidden', 'false');
      el.tabQueue.classList.toggle('on', tab === 'queue');
      el.tabLyrics.classList.toggle('on', tab === 'lyrics');
      el.tabQueue.setAttribute('aria-selected', String(tab === 'queue'));
      el.tabLyrics.setAttribute('aria-selected', String(tab === 'lyrics'));
      el.queue.hidden = tab !== 'queue';
      el.lyrics.hidden = tab !== 'lyrics';
      el.lyricsBtn.classList.toggle('on', tab === 'lyrics');
      el.queueBtn.classList.toggle('on', tab === 'queue');
    }
    function closeSheet() {
      P.sheet = null;
      el.sheet.classList.remove('open');
      el.scrim.classList.remove('show');
      el.sheet.setAttribute('aria-hidden', 'true');
      el.lyricsBtn.classList.remove('on');
      el.queueBtn.classList.remove('on');
    }
    function openSheet(tab) {
      if (P.sheet === tab) { closeSheet(); return; }
      if (!P.active) return;
      setSheet(tab);
    }

    /* ---- events ---- */
    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('durationchange', updateTime);
    audio.addEventListener('play', () => setPlaying(true));
    audio.addEventListener('pause', () => setPlaying(false));
    audio.addEventListener('ended', () => {
      if (P.repeat === 'one') { audio.currentTime = 0; doPlay(); }
      else next(true);
    });
    audio.addEventListener('error', () => {
      if (P.idx >= 0) toast('无法播放“' + P.queue[P.idx].name + '”');
      setPlaying(false);
    });

    el.playBtn.addEventListener('click', toggle);
    el.nextBtn.addEventListener('click', () => next(false));
    el.prevBtn.addEventListener('click', prev);
    el.shuffleBtn.addEventListener('click', () => {
      P.shuffle = !P.shuffle;
      el.shuffleBtn.classList.toggle('on', P.shuffle);
      toast(P.shuffle ? '随机播放已开启' : '随机播放已关闭');
    });
    el.repeatBtn.addEventListener('click', () => {
      P.repeat = P.repeat === 'off' ? 'all' : P.repeat === 'all' ? 'one' : 'off';
      el.repeatBtn.classList.toggle('on', P.repeat !== 'off');
      el.repeatBtn.title = P.repeat === 'off' ? '循环关闭' : P.repeat === 'all' ? '列表循环' : '单曲循环';
      toast(P.repeat === 'off' ? '循环关闭' : P.repeat === 'all' ? '列表循环' : '单曲循环');
    });

    el.seek.addEventListener('input', () => {
      const d = audio.duration;
      if (!isFinite(d) || d <= 0) return;
      audio.currentTime = (Number(el.seek.value) / 1000) * d;
      el.seek.parentElement.style.setProperty('--p', (Number(el.seek.value) / 10) + '%');
      el.tCur.textContent = fmtTime(audio.currentTime);
    });

    el.vol.addEventListener('input', () => {
      const v = Number(el.vol.value) / 100;
      audio.volume = v;
      audio.muted = false;
      el.vol.parentElement.style.setProperty('--p', el.vol.value + '%');
      el.muteBtn.firstElementChild.firstElementChild.setAttribute('href', v === 0 ? '#i-mute' : '#i-volume');
      store.set('ai.vol', String(v));
    });
    el.muteBtn.addEventListener('click', () => {
      audio.muted = !audio.muted;
      const muted = audio.muted || audio.volume === 0;
      el.muteBtn.firstElementChild.firstElementChild.setAttribute('href', muted ? '#i-mute' : '#i-volume');
      toast(muted ? '已静音' : '已取消静音');
    });

    el.queueBtn.addEventListener('click', () => openSheet('queue'));
    el.lyricsBtn.addEventListener('click', () => openSheet('lyrics'));
    el.sheetClose.addEventListener('click', closeSheet);
    el.tabQueue.addEventListener('click', () => setSheet('queue'));
    el.tabLyrics.addEventListener('click', () => setSheet('lyrics'));
    el.closePlayer.addEventListener('click', () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      P.active = false;
      P.idx = -1;
      P.queue = [];
      P.lines = [];
      P.lrcFor = '';
      el.dock.hidden = true;
      document.body.classList.remove('has-player');
      closeSheet();
      clearViz();
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = null;
          navigator.mediaSession.playbackState = 'none';
        } catch (e) { /* ignore */ }
      }
      const seg = decodedSegments().slice(-1)[0];
      document.title = seg ? seg + ' · FileDeck' : 'FileDeck · 文件索引';
    });

    el.queue.addEventListener('click', (e) => {
      const row = e.target.closest('[data-q]');
      if (!row) return;
      load(Number(row.dataset.q), true);
    });
    el.queue.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const row = e.target.closest('[data-q]');
      if (!row) return;
      e.preventDefault();
      load(Number(row.dataset.q), true);
    });

    document.addEventListener('click', (e) => {
      if (!P.sheet) return;
      if (el.sheet.contains(e.target)) return;
      if (el.queueBtn.contains(e.target) || el.lyricsBtn.contains(e.target)) return;
      closeSheet();
    });

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', doPlay);
        navigator.mediaSession.setActionHandler('pause', () => audio.pause());
        navigator.mediaSession.setActionHandler('nexttrack', () => next(false));
        navigator.mediaSession.setActionHandler('previoustrack', prev);
      } catch (e) { /* ignore */ }
    }

    return { sync, playName, toggle, isActive: () => P.active, togglePlay: toggle, closeSheet };
  })();

  /* ---------------- events ---------------- */

  function closeMenu() {
    el.sortMenu.hidden = true;
    el.sortBtn.setAttribute('aria-expanded', 'false');
  }

  el.sortBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = el.sortMenu.hidden;
    el.sortMenu.hidden = !open;
    el.sortBtn.setAttribute('aria-expanded', String(open));
  });
  el.sortMenu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sort]');
    if (!b) return;
    S.sort = b.dataset.sort;
    store.set('ai.sort', S.sort);
    renderSort();
    renderRows();
    closeMenu();
  });
  document.addEventListener('click', (e) => {
    if (!el.sortMenu.hidden && !e.target.closest('#sortWrap')) closeMenu();
  });

  el.filter.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-f]');
    if (!b) return;
    S.filter = b.dataset.f;
    renderSort();
    renderRows();
  });

  el.viewSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    applyView(b.dataset.v);
  });

  el.q.addEventListener('input', () => {
    S.query = el.q.value;
    el.clearQ.hidden = !S.query;
    renderRows();
  });
  el.clearQ.addEventListener('click', () => {
    el.q.value = '';
    S.query = '';
    el.clearQ.hidden = true;
    el.q.focus();
    renderRows();
  });

  el.themeBtn.addEventListener('click', () => {
    applyTheme(html.dataset.theme === 'dark' ? 'light' : 'dark');
  });

  el.refresh.addEventListener('click', () => {
    el.refresh.classList.add('spin');
    setTimeout(() => el.refresh.classList.remove('spin'), 720);
    navigate(rawPath(), { push: false });
  });

  el.list.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-entry]');
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    const kind = a.dataset.kind;
    if (kind === 'dir') {
      e.preventDefault();
      navigate(new URL(a.href).pathname);
    } else if (kind === 'audio') {
      /* audio rows are intercepted unless the user opens them in a new tab */
      e.preventDefault();
      if (!player.playName(a.dataset.name)) {
        player.sync(S.entries, S.path);
        if (!player.playName(a.dataset.name)) window.open(a.href, '_blank', 'noopener');
      }
    }
  });

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-nav]');
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (a.host && a.host !== location.host) return;
    e.preventDefault();
    navigate(a.pathname || '/');
  });

  window.addEventListener('popstate', () => {
    navigate(location.pathname, { push: false });
  });

  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
    if (e.key === '/' && !typing) {
      e.preventDefault();
      el.q.focus();
      el.q.select();
      return;
    }
    if (e.key === 'Escape') {
      if (!el.sortMenu.hidden) { closeMenu(); return; }
      if (!el.sheet.classList.contains('open') && document.activeElement === el.q && el.q.value) {
        el.q.value = ''; S.query = ''; el.clearQ.hidden = true; renderRows();
        return;
      }
      if (el.sheet.classList.contains('open')) {
        player.closeSheet();
        return;
      }
    }
    if (e.code === 'Space' && !typing && !e.target.closest('button,a')) {
      if (player.isActive()) {
        e.preventDefault();
        player.togglePlay();
      }
    }
  });

  /* ---------------- boot ---------------- */

  applyView(S.view, false);
  navigate(rawPath(), { push: false });

  /* expose a tiny debug hook for screenshot tooling */
  window.__filedeck = { state: S, navigate, player, mdToHtml };
})();
