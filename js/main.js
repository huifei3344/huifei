/* ==========================================================================
   惠儿的小窝 · 交互脚本
   1. 工具函数      2. 顶部与菜单    3. 滚动渐显
   4. 八音盒引擎    5. 播放器界面    6. 点击小星星
   7. 纸条墙        8. 页面杂项
   ========================================================================== */
(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (min, max) => min + Math.random() * (max - min);

  /* ---------- 1. 轻提示 ---------- */
  const toastEl = $('#toast');
  let toastTimer = null;

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2200);
  }

  /* ---------- 2. 顶部状态与移动端菜单 ---------- */
  const topbar = $('#topbar');
  const burger = $('#burger');
  const menu = $('#menu');

  function onScroll() {
    if (topbar) topbar.classList.toggle('is-stuck', window.scrollY > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function closeMenu() {
    if (!menu || !burger) return;
    menu.classList.remove('is-open');
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
  }

  if (burger && menu) {
    burger.addEventListener('click', () => {
      const open = menu.classList.toggle('is-open');
      burger.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
    });
    $$('a', menu).forEach((a) => a.addEventListener('click', closeMenu));
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target) && !burger.contains(e.target)) closeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });
  }

  /* ---------- 3. 滚动渐显 ---------- */
  const reveals = $$('[data-reveal]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -50px 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  /* ---------- 4. 播放器引擎（只放 assets 里的 mp3，单曲循环） ---------- */
  /* 换歌只要把 mp3 拖进 assets/，再把下面引号里的文件名改掉。 */
  const AUDIO_SRC = 'assets/music.mp3';

  const music = {
    audio: null,
    playing: false,
    raf: null,
    retried: false
  };

  const playBtn = $('#playBtn');
  const miniPlay = $('#miniPlay');
  const vinyl = $('#vinyl');
  const barsBox = $('#bars');
  const progressBar = $('#progressBar');
  const timeLabel = $('#playerTime');
  const volumeInput = $('#volume');

  const BAR_COUNT = 24;
  const barEls = [];

  if (barsBox) {
    for (let i = 0; i < BAR_COUNT; i++) {
      const bar = document.createElement('i');
      bar.style.height = (10 + Math.abs(Math.sin(i * 0.82)) * 15).toFixed(1) + 'px';
      barsBox.appendChild(bar);
      barEls.push(bar);
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  if (timeLabel) timeLabel.textContent = '00:00 / --:--';

  function ensureAudio() {
    if (music.audio) return music.audio;

    const audio = new Audio();
    audio.loop = true;                 // 单曲循环
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.setAttribute('playsinline', '');
    audio.src = AUDIO_SRC;
    audio.volume = volumeInput ? Number(volumeInput.value) / 100 : 0.62;

    audio.addEventListener('loadedmetadata', () => {
      if (timeLabel && audio.duration) {
        timeLabel.textContent = '00:00 / ' + formatTime(audio.duration);
      }
    });

    /* 缓冲状态：卡住时给个提示，恢复后回到正常计时 */
    const showBuffering = () => {
      if (music.playing && timeLabel) timeLabel.textContent = '缓冲中…';
    };
    audio.addEventListener('waiting', showBuffering);
    audio.addEventListener('stalled', showBuffering);
    audio.addEventListener('playing', () => {
      if (timeLabel && audio.duration) {
        timeLabel.textContent = formatTime(audio.currentTime) + ' / ' + formatTime(audio.duration);
      }
    });

    /* 网络抖一下就整首报废太亏：失败时自动重连一次 */
    audio.addEventListener('error', () => {
      if (!music.retried) {
        music.retried = true;
        audio.load();
        if (music.playing) audio.play().catch(() => {});
        return;
      }
      toast('这首歌没加载出来，看看 assets/ 里的文件名对不对');
    });

    music.audio = audio;
    return audio;
  }

  function idleBars() {
    barEls.forEach((bar, i) => {
      bar.style.height = (10 + Math.abs(Math.sin(i * 0.82)) * 15).toFixed(1) + 'px';
    });
  }

  function tick() {
    if (!music.playing) return;

    const audio = music.audio;
    const dur = audio && audio.duration ? audio.duration : 0;

    if (dur) {
      if (progressBar) progressBar.style.width = ((audio.currentTime / dur) * 100).toFixed(2) + '%';
      if (timeLabel) timeLabel.textContent = formatTime(audio.currentTime) + ' / ' + formatTime(dur);
    }

    // 没有真实频谱了，用一条随节拍起伏的波浪撑住画面
    const t = performance.now() / 1000;
    barEls.forEach((bar, i) => {
      bar.style.height = (8 + Math.abs(Math.sin(t * 2.1 + i * 0.72)) * 26).toFixed(1) + 'px';
    });

    music.raf = requestAnimationFrame(tick);
  }

  function setPlaying(state) {
    music.playing = state;

    if (playBtn) {
      playBtn.classList.toggle('is-playing', state);
      playBtn.setAttribute('aria-pressed', String(state));
      playBtn.setAttribute('aria-label', state ? '暂停音乐' : '播放音乐');
    }
    if (vinyl) vinyl.classList.toggle('is-playing', state);
    if (miniPlay) miniPlay.classList.toggle('is-playing', state);

    if (!state) {
      idleBars();
      if (music.raf) cancelAnimationFrame(music.raf);
      music.raf = null;
    }
  }

  function play() {
    const audio = ensureAudio();
    return audio.play().then(() => {
      if (!music.playing) {
        setPlaying(true);
        tick();
      }
    }).catch((err) => {
      toast('再点一下播放试试，浏览器要先收到点击才肯出声');
      throw err;
    });
  }

  function pause() {
    if (music.audio) music.audio.pause();
    setPlaying(false);
  }


  /* ---------- 5. 弹窗与按钮 ---------- */
  /* 音乐盒弹窗：点右下角圆钮呼出 */
  const musicPop = $('#musicPop');
  const musicClose = $('#musicClose');

  function openMusic() {
    if (!musicPop) return;
    musicPop.hidden = false;
    requestAnimationFrame(() => musicPop.classList.add('is-open'));
    document.body.style.overflow = 'hidden';
    if (miniPlay) miniPlay.classList.add('is-open');

    /* 弹窗一打开就先把音频预取起来，等点播放时数据已经在路上 */
    const audio = ensureAudio();
    if (audio.readyState === 0) {
      try { audio.load(); } catch (err) { /* 忽略 */ }
    }
  }

  function closeMusic() {
    if (!musicPop) return;
    musicPop.classList.remove('is-open');
    musicPop.hidden = true;
    document.body.style.overflow = '';
    if (miniPlay) miniPlay.classList.remove('is-open');
  }

  if (musicClose) musicClose.addEventListener('click', closeMusic);
  if (musicPop) {
    $$('[data-music-close]', musicPop).forEach((el) => el.addEventListener('click', closeMusic));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !musicPop.hidden) closeMusic();
    });
  }

  if (miniPlay) {
    miniPlay.addEventListener('click', () => {
      if (musicPop && !musicPop.hidden) closeMusic();
      else openMusic();
    });
  }

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (music.playing) {
        pause();
        toast('先歇一会儿 ⏸ 想听再点我');
        return;
      }
      play().then(() => toast('音乐开始了，慢慢听 ♪')).catch(() => {});
    });
  }

  if (volumeInput) {
    volumeInput.addEventListener('input', () => {
      const v = Number(volumeInput.value) / 100;
      if (music.audio) music.audio.volume = v;
    });
  }

  /* ---------- 5.6 首屏下滚箭头：滑走就淡出 ---------- */
  const scrollCue = $('.hero__scroll');
  if (scrollCue) {
    let cueBusy = false;
    const syncCue = () => {
      const limit = Math.max(window.innerHeight * .5, 320);
      scrollCue.classList.toggle('is-gone', window.scrollY > limit);
      cueBusy = false;
    };
    window.addEventListener('scroll', () => {
      if (cueBusy) return;
      cueBusy = true;
      requestAnimationFrame(syncCue);
    }, { passive: true });
    syncCue();

    /* 点击箭头 / 文字：平滑滚到「今天」，带兜底 */
    let cueClickLock = 0;
    const goToday = () => {
      const now = Date.now();
      if (now - cueClickLock < 600) return;
      cueClickLock = now;

      const target = document.getElementById('today');
      if (!target) return;
      const top = Math.max(target.getBoundingClientRect().top + window.scrollY - 6, 0);
      const startY = window.scrollY;
      try {
        window.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
      } catch (err) {
        window.scrollTo(0, top);
      }
      /* 平滑滚动被拦住或没生效时，直接跳过去 */
      setTimeout(() => {
        if (Math.abs(window.scrollY - startY) < 8) window.scrollTo(0, top);
      }, 420);
    };

    ['pointerdown', 'click'].forEach((type) => {
      scrollCue.addEventListener(type, (e) => {
        e.preventDefault();
        goToday();
      });
    });

    /* 兜底：首屏底部这一带点哪里都能往下走（避开真实按钮和卡片） */
    document.addEventListener('click', (e) => {
      if (window.scrollY > 40) return;
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (t.closest('.hero__scroll, a, button, input, textarea, select, label, .hero__paper, #miniPlay, .qqbtn')) return;
      const nearBottom = e.clientY > window.innerHeight - 200;
      const nearCenter = Math.abs(e.clientX - window.innerWidth / 2) < 280;
      if (nearBottom && nearCenter) goToday();
    });
  }

  /* ---------- 6. 点击冒出小星星 ---------- */
  const SPARKS = ['✨', '♡', '🌸', '⭐', '☁'];
  let lastSpark = 0;

  document.addEventListener('click', (e) => {
    if (reduceMotion) return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest('input, textarea, select, button, a')) return;

    const now = Date.now();
    if (now - lastSpark < 220) return;
    lastSpark = now;

    const spark = document.createElement('span');
    spark.className = 'spark';
    spark.textContent = SPARKS[Math.floor(Math.random() * SPARKS.length)];
    spark.style.left = e.clientX + rand(-6, 6) + 'px';
    spark.style.top = e.clientY + 'px';
    spark.style.fontSize = rand(12, 20).toFixed(0) + 'px';
    document.body.appendChild(spark);
    setTimeout(() => spark.remove(), 1500);
  });

  /* ---------- 7. 纸条墙 ---------- */
  const STORE_KEY = 'cm-wall-notes';
  const COLORS = ['#fde9ee', '#e4f2ec', '#fbf0d9', '#f0eafa', '#fbe8dd'];
  const board = $('#board');
  const boardHint = $('#boardHint');
  const noteForm = $('#noteForm');
  const noteName = $('#noteName');
  const noteText = $('#noteText');
  const noteMood = $('#noteMood');

  /* 心情决定纸条底色，也决定卡片底部那颗小圆点的颜色 */
  const MOODS = {
    happy: { label: '开心', color: 0 },
    calm: { label: '平静', color: 1 },
    tired: { label: '有点累', color: 3 },
    chatty: { label: '想说话', color: 4 }
  };
  let noteMoodKey = 'happy';

  const ago = (min) => Date.now() - min * 60000;

  const SEEDS = [
    { name: '路过的小鱼', text: '这里好治愈，收藏了 🌿', mood: 'calm', at: ago(35) },
    { name: '阿柚', text: '猫猫的围巾是亲手织的吗？太可爱了', mood: 'chatty', at: ago(190) },
    { name: '匿名', text: '今天也要好好生活呀 ☁', mood: 'happy', at: ago(1550) }
  ];

  /* 时间说法：刚刚 / 几分钟前 / 几小时前 / 几天前 / 具体日期 */
  function relTime(ts) {
    if (!ts) return '前些日子';
    const diff = Date.now() - ts;
    if (diff < 0) return '刚刚';
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
    if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前';
    if (diff < 7 * 86400000) return Math.floor(diff / 86400000) + ' 天前';
    const d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return SEEDS.slice();
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : SEEDS.slice();
    } catch (e) {
      return SEEDS.slice();
    }
  }

  function saveNotes(list) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(list));
    } catch (e) { /* 隐私模式忽略 */ }
  }

  let wallNotes = loadNotes();

  function renderNotes() {
    if (!board) return;
    $$('.sticky', board).forEach((el) => el.remove());

    if (boardHint) boardHint.hidden = wallNotes.length > 0;

    wallNotes.forEach((item, i) => {
      const mood = item.mood && MOODS[item.mood] ? item.mood : '';
      const colorIdx = mood ? MOODS[mood].color : (item.color !== undefined ? item.color : i);

      const card = document.createElement('div');
      card.className = 'sticky';
      card.style.background = COLORS[colorIdx % COLORS.length];
      card.style.setProperty('--r', rand(-2.6, 2.6).toFixed(2) + 'deg');
      card.style.marginTop = rand(0, 14).toFixed(0) + 'px';
      card.style.animationDelay = Math.min(i * 0.05, 0.4) + 's';

      const name = document.createElement('span');
      name.className = 'sticky__name';
      name.textContent = item.name || '匿名';

      const txt = document.createElement('p');
      txt.className = 'sticky__txt';
      txt.textContent = item.text;

      const meta = document.createElement('p');
      meta.className = 'sticky__meta';
      if (mood) {
        const dot = document.createElement('i');
        dot.className = 'sticky__mood sticky__mood--' + mood;
        const tag = document.createElement('span');
        tag.className = 'sticky__moodTxt';
        tag.textContent = MOODS[mood].label;
        meta.append(dot, tag);
      }
      const time = document.createElement('span');
      time.className = 'sticky__time';
      time.textContent = (mood ? '· ' : '') + relTime(item.at);
      meta.append(time);

      const del = document.createElement('button');
      del.className = 'sticky__del';
      del.type = 'button';
      del.setAttribute('aria-label', '撕掉这张纸条');
      del.textContent = '×';
      del.addEventListener('click', () => {
        wallNotes.splice(i, 1);
        saveNotes(wallNotes);
        renderNotes();
        toast('纸条被撕掉了');
      });

      card.append(name, txt, meta, del);
      board.appendChild(card);
    });
  }

  renderNotes();

  if (noteMood) {
    noteMood.addEventListener('click', (e) => {
      const btn = e.target.closest('.mood__btn');
      if (!btn) return;
      noteMoodKey = btn.getAttribute('data-mood') || 'happy';
      Array.prototype.forEach.call(noteMood.querySelectorAll('.mood__btn'), (b) => {
        const on = b === btn;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
    });
  }

  if (noteForm) {
    noteForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = (noteText.value || '').trim();

      if (text.length < 2) {
        noteText.focus();
        toast('至少写两个字呀');
        return;
      }

      wallNotes.unshift({
        name: (noteName.value || '').trim() || '匿名',
        text: text,
        mood: noteMoodKey,
        color: MOODS[noteMoodKey].color,
        at: Date.now()
      });
      saveNotes(wallNotes);
      renderNotes();

      noteForm.reset();
      toast('贴好啦，谢谢你 ✿');
    });
  }

  /* ---------- 8. 页面杂项 ---------- */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- 9. 外链自动抓图标 ----------
     任何 <a href="http://..."> 都会被自动挂上该站点的图标：
     外面套了 .site__ico 就放进去，没有就插在文字前面。
     按顺序试几个图标源，全都失败就退回一枚「品牌色徽章」小方块。 */
  const ICON_SOURCES = [
    /* 站点自己的 favicon 最稳（国内直接可达），后面两个是备选 */
    (d) => 'https://' + d + '/favicon.ico',
    (d) => 'https://api.iowen.cn/favicon/' + d + '.png',
    (d) => 'https://favicon.im/' + d
  ];

  /* 已知站点的品牌配色：兜底徽章用它们的品牌色，认得出是谁 */
  const BRAND_COLORS = [
    ['qq.com', ['#5fd6a0', '#1a9a63']],
    ['v.qq.com', ['#54c7f5', '#0b7fd0']],
    ['bilibili.com', ['#ff9ab5', '#f4527c']],
    ['douyin.com', ['#4a5164', '#14161f']],
    ['baidu.com', ['#7391ff', '#2a49d9']],
    ['music.163.com', ['#ff9a9a', '#cf3a3a']],
    ['163.com', ['#ff9a9a', '#cf3a3a']],
    ['weibo.com', ['#ffcb5c', '#f78900']],
    ['xiaohongshu.com', ['#ff8189', '#e00028']],
    ['doubao.com', ['#b294ff', '#3fbfb4']],
    ['taobao.com', ['#ffbb7a', '#ff5200']],
    ['jd.com', ['#ff9b9b', '#dd1c15']],
    ['github.com', ['#6b7486', '#20252c']]
  ];
  /* 认不出的域名就从这套马卡龙色里按域名哈希挑一组，刷新也不变 */
  const TILE_PALETTES = [
    ['#ffb7c5', '#ec8095'],
    ['#ade3d6', '#63bda8'],
    ['#cbbcf0', '#987ad2'],
    ['#ffdca4', '#e5a84c'],
    ['#f8bcae', '#df7c68'],
    ['#b8d8f6', '#6d9fd8']
  ];

  function domainOf(url) {
    try {
      return new URL(url, location.href).hostname.replace(/^www\./, '');
    } catch (e) {
      return '';
    }
  }

  function hashOf(str) {
    let seed = 0;
    for (let k = 0; k < str.length; k += 1) seed = (seed * 31 + str.charCodeAt(k)) % 9973;
    return seed;
  }

  function colorPairFor(host) {
    for (let i = 0; i < BRAND_COLORS.length; i += 1) {
      const key = BRAND_COLORS[i][0];
      if (host === key || host.slice(-key.length - 1) === '.' + key) return BRAND_COLORS[i][1];
    }
    return TILE_PALETTES[hashOf(host) % TILE_PALETTES.length];
  }

  function makeTile(host, label, text, color) {
    const tile = document.createElement('span');
    tile.className = 'site__letter';
    const word = (text || '').trim() || (label || '').trim() || host;
    tile.textContent = text ? word : word.charAt(0).toUpperCase();
    if (text) tile.classList.add('site__letter--brand');

    if (color) {
      tile.style.background = color;
    } else {
      const pair = colorPairFor(host);
      tile.style.background = 'linear-gradient(148deg,' + pair[0] + ' 0%,' + pair[1] + ' 100%)';
    }
    return tile;
  }

  function mountSiteIcon(a) {
    const raw = a.getAttribute('href') || '';
    if (!/^https?:\/\//i.test(raw)) return;
    if (a.querySelector('img.favicon, .site__letter')) return;

    const host = domainOf(a.href);
    if (!host) return;

    const box = a.querySelector('.site__ico');
    const holder = box || a;
    const forced = a.dataset.tile;

    // 先放一个带首字的彩色小方块，图标加载好了再换掉，永远不会开天窗
    const tile = makeTile(host, a.textContent, forced, a.dataset.tileColor);
    if (box) box.appendChild(tile);
    else holder.insertBefore(tile, holder.firstChild);

    if (forced) return;

    const img = new Image();
    img.className = 'favicon';
    img.alt = '';
    img.width = 26;
    img.height = 26;
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';

    let step = 0;
    img.addEventListener('load', () => {
      tile.replaceWith(img);
    });
    img.addEventListener('error', () => {
      step += 1;
      if (step < ICON_SOURCES.length) img.src = ICON_SOURCES[step](host);
    });

    img.src = ICON_SOURCES[0](host);
  }

  $$('a[href]').forEach(mountSiteIcon);

  /* ---------- 9.5 去逛逛：自己加一个入口 ---------- */
  const sitesBox = $('.sites');
  const siteAddBtn = $('#siteAdd');
  const siteAddPop = $('#siteAddPop');
  const siteAddForm = $('#siteAddForm');
  const siteAddErr = $('#siteAddErr');
  const siteNameInput = $('#siteName');
  const siteUrlInput = $('#siteUrl');
  const siteDescInput = $('#siteDesc');

  const SITES_KEY = 'hr-sites';
  const SITE_MAX = 12;

  let customSites = [];
  try {
    const rawSites = localStorage.getItem(SITES_KEY);
    const parsed = rawSites ? JSON.parse(rawSites) : [];
    if (Array.isArray(parsed)) {
      customSites = parsed.filter((s) => s && s.name && s.url).slice(0, SITE_MAX);
    }
  } catch (e) {
    customSites = [];
  }

  function saveSites() {
    try {
      localStorage.setItem(SITES_KEY, JSON.stringify(customSites));
    } catch (e) { /* 隐私模式忽略 */ }
  }

  /* 用户随手填的网址补齐协议头，顺便挡掉明显不是网址的东西 */
  function normalizeUrl(value) {
    let v = String(value || '').trim();
    if (!v) return '';
    if (!/^https?:\/\//i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
    try {
      const u = new URL(v);
      if (!u.hostname || u.hostname.indexOf('.') < 0) return '';
      return u.href;
    } catch (e) {
      return '';
    }
  }

  function buildSiteNode(item, index) {
    const a = document.createElement('a');
    a.className = 'site site--custom';
    a.href = item.url;
    a.target = '_blank';
    a.rel = 'noopener';

    const ico = document.createElement('span');
    ico.className = 'site__ico';

    const name = document.createElement('span');
    name.className = 'site__name';
    name.textContent = item.name;

    const desc = document.createElement('span');
    desc.className = 'site__desc';
    desc.textContent = item.desc || '点一下就到';

    const del = document.createElement('button');
    del.className = 'site__del';
    del.type = 'button';
    del.setAttribute('aria-label', '删掉这个入口');
    del.textContent = '×';
    del.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    del.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const gone = customSites[index];
      customSites.splice(index, 1);
      saveSites();
      renderSites();
      toast('「' + (gone ? gone.name : '') + '」已经拿掉了');
    });

    a.append(ico, name, desc, del);
    return a;
  }

  function renderSites() {
    if (!sitesBox || !siteAddBtn) return;
    $$('.site--custom', sitesBox).forEach((el) => el.remove());
    customSites.forEach((item, i) => {
      const node = buildSiteNode(item, i);
      sitesBox.insertBefore(node, siteAddBtn);
      mountSiteIcon(node);
    });
  }

  function otherModalOpen() {
    const pop = $('#musicPop');
    const qq = $('#qqm');
    return !!((pop && !pop.hidden) || (qq && !qq.hidden));
  }

  function openSiteAdd() {
    if (!siteAddPop) return;
    if (customSites.length >= SITE_MAX) {
      toast('已经加满 ' + SITE_MAX + ' 个啦，先删一个吧');
      return;
    }
    if (siteAddErr) siteAddErr.hidden = true;
    siteAddPop.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => { if (siteNameInput) siteNameInput.focus(); }, 60);
  }

  function closeSiteAdd() {
    if (!siteAddPop) return;
    siteAddPop.hidden = true;
    if (!otherModalOpen()) document.body.style.overflow = '';
    if (siteAddForm) siteAddForm.reset();
    if (siteAddErr) siteAddErr.hidden = true;
  }

  if (siteAddBtn) siteAddBtn.addEventListener('click', openSiteAdd);

  if (siteAddPop) {
    $$('[data-site-close]', siteAddPop).forEach((el) => el.addEventListener('click', closeSiteAdd));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !siteAddPop.hidden) closeSiteAdd();
    });
  }

  if (siteAddForm) {
    siteAddForm.addEventListener('submit', (ev) => {
      ev.preventDefault();

      const name = (siteNameInput.value || '').trim();
      const url = normalizeUrl(siteUrlInput.value);
      const desc = (siteDescInput.value || '').trim();

      const fail = (msg) => {
        if (siteAddErr) {
          siteAddErr.textContent = msg;
          siteAddErr.hidden = false;
        }
      };

      if (!name) return fail('给它起个名字吧');
      if (!url) return fail('网址不太对，写 zhihu.com 或 https://… 都行');

      const host = domainOf(url);
      if (host && customSites.some((s) => domainOf(s.url) === host)) {
        return fail('这个网站已经加过了');
      }

      customSites.push({ name: name.slice(0, 10), url: url, desc: desc.slice(0, 14) });
      saveSites();
      renderSites();
      closeSiteAdd();
      toast('加好啦，点一下就出门 ✿');
    });
  }

  renderSites();

  /* ---------- 10. 加好友（QQ） ---------- */
  const QQ = '1600015947';
  const qqBtn = $('#qqBtn');
  const qqm = $('#qqm');
  const qqOpen = $('#qqOpen');
  const qqCopy = $('#qqCopy');
  const isPhone = /Android|iPhone|iPad|iPod|Mobile|MicroMessenger/i.test(navigator.userAgent);

  function openQQ() {
    if (!qqm) return;
    if (qqOpen) {
      qqOpen.setAttribute('href', isPhone
        ? 'mqqapi://card/show_pslcard?src_type=internal&version=1&uin=' + QQ + '&card_type=person&source=qrcode'
        : 'tencent://AddContact/?fromId=45&fromSubId=1&subcmd=all&uin=' + QQ);
    }
    qqm.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeQQ() {
    if (!qqm) return;
    qqm.hidden = true;
    document.body.style.overflow = '';
  }

  if (qqBtn) qqBtn.addEventListener('click', openQQ);
  if (qqm) {
    $$('[data-qq-close]', qqm).forEach((el) => el.addEventListener('click', closeQQ));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !qqm.hidden) closeQQ();
    });
  }

  if (qqCopy) {
    qqCopy.addEventListener('click', () => {
      const done = () => toast('号码已复制，去 QQ 粘贴搜索就好');
      const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = QQ;
        ta.style.position = 'fixed';
        ta.style.top = '-999px';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
        ta.remove();
        if (ok) done(); else toast('复制失败了，用「打开 QQ 加好友」也行');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(QQ).then(done, fallback);
      } else {
        fallback();
      }
    });
  }

  /* 头像抓不到就藏起来，别开天窗 */
  $$('.qqbtn__ava, .qqm__ava').forEach((img) => {
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; });
  });

  /* ---------- 11. 五子棋 ---------- */
  const gomoCanvas = $('#gomokuBoard');
  const gomoWin = $('#gomokuWin');
  const gomoWinTxt = $('#gomokuWinTxt');
  const gomoTurn = $('#gomokuTurn');
  const gomoSteps = $('#gomokuSteps');
  const scoreBlackEl = $('#scoreBlack');
  const scoreWhiteEl = $('#scoreWhite');
  const gomoLevel = $('#gomoLevel');
  const modePvp = $('#modePvp');
  const modeAi = $('#modeAi');
  const gomoUndo = $('#gomokuUndo');
  const gomoReset = $('#gomokuReset');
  const gomoQuit = $('#gomokuQuit');
  const gomoAgain = $('#gomokuAgain');
  const gomoSide = $('#gomoSide');
  const gomoGate = $('#gomokuGate');
  const gomoStart = $('#gomokuStart');
  const gomoSoundBtn = $('#gomokuSound');
  const gomoSoundTxt = $('#gomokuSoundTxt');

  const GOMO_N = 15;
  const BLACK = 1;
  const WHITE = 2;
  const TURN_TXT = { 1: '黑棋落子', 2: '白棋落子' };
  const UNDO_MAX = 3;

  let gctx = null;
  let gsize = 0;
  let gpad = 0;
  let gcell = 0;
  let grid = [];
  let turn = BLACK;
  let history = [];
  let over = false;
  let mode = 'pvp';
  let level = 'normal';
  let playerColor = BLACK;
  let aiColor = WHITE;
  const score = { 1: 0, 2: 0 };
  let winCells = [];
  let hoverCell = null;
  let aiBusy = false;
  let gated = true;
  let undoLeft = UNDO_MAX;
  let winAnim = null;

  /* 落子音：用 Web Audio 现场合成，不额外引入音频文件 */
  let soundOn = true;
  try {
    soundOn = localStorage.getItem('hr-gomo-sound') !== 'off';
  } catch (e) { /* 隐私模式按默认开 */ }
  let gactx = null;

  function audioCtx() {
    if (!soundOn) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!gactx) {
      try { gactx = new AC(); } catch (e) { return null; }
    }
    if (gactx.state === 'suspended') gactx.resume();
    return gactx;
  }

  function tone(freq, dur, gain, type, delay) {
    const ac = audioCtx();
    if (!ac) return;
    const start = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, start + dur);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  function playTap(who, soft) {
    const k = soft ? 0.55 : 1;
    if (who === BLACK) {
      tone(392, 0.09, 0.085 * k, 'triangle');
      tone(196, 0.13, 0.05 * k, 'sine');
    } else {
      tone(523, 0.09, 0.08 * k, 'triangle');
      tone(262, 0.13, 0.045 * k, 'sine');
    }
  }

  function playWin() {
    tone(659, 0.16, 0.09, 'triangle', 0);
    tone(880, 0.16, 0.09, 'triangle', 0.13);
    tone(1046, 0.28, 0.1, 'triangle', 0.26);
  }

  function paintSound() {
    if (gomoSoundBtn) {
      gomoSoundBtn.classList.toggle('is-on', soundOn);
      gomoSoundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      gomoSoundBtn.setAttribute('aria-label', soundOn ? '关闭落子音' : '打开落子音');
    }
    if (gomoSoundTxt) gomoSoundTxt.textContent = soundOn ? '落子音开着' : '落子音关了';
  }
  paintSound();


  const emptyBoard = () => {
    grid = [];
    for (let r = 0; r < GOMO_N; r += 1) grid.push(new Array(GOMO_N).fill(0));
  };

  const pos = (r, c) => ({ x: gpad + c * gcell, y: gpad + r * gcell });

  function drawBoard() {
    if (!gctx) return;
    gctx.clearRect(0, 0, gsize, gsize);

    const bg = gctx.createLinearGradient(0, 0, gsize, gsize);
    bg.addColorStop(0, '#fdf4e4');
    bg.addColorStop(1, '#f4e2c8');
    gctx.fillStyle = bg;
    gctx.fillRect(0, 0, gsize, gsize);

    gctx.strokeStyle = 'rgba(150, 116, 82, .58)';
    gctx.lineWidth = 1;
    gctx.beginPath();
    for (let i = 0; i < GOMO_N; i += 1) {
      const p = gpad + i * gcell;
      gctx.moveTo(gpad, p);
      gctx.lineTo(gsize - gpad, p);
      gctx.moveTo(p, gpad);
      gctx.lineTo(p, gsize - gpad);
    }
    gctx.stroke();

    gctx.strokeStyle = 'rgba(132, 98, 66, .85)';
    gctx.lineWidth = 1.6;
    gctx.strokeRect(gpad - 2, gpad - 2, gsize - gpad * 2 + 4, gsize - gpad * 2 + 4);

    gctx.fillStyle = 'rgba(126, 92, 62, .8)';
    [3, 7, 11].forEach((r) => {
      [3, 7, 11].forEach((c) => {
        const p = pos(r, c);
        gctx.beginPath();
        gctx.arc(p.x, p.y, Math.max(2, gcell * 0.085), 0, Math.PI * 2);
        gctx.fill();
      });
    });

    if (hoverCell && !over && !gated) {
      const [r, c] = hoverCell;
      if (!grid[r][c]) {
        const p = pos(r, c);
        gctx.globalAlpha = 0.28;
        gctx.fillStyle = turn === BLACK ? '#4a362c' : '#fffdf8';
        gctx.beginPath();
        gctx.arc(p.x, p.y, gcell * 0.42, 0, Math.PI * 2);
        gctx.fill();
        gctx.globalAlpha = 1;
      }
    }

    if (winCells.length) drawWinRibbon();

    for (let r = 0; r < GOMO_N; r += 1) {
      for (let c = 0; c < GOMO_N; c += 1) {
        if (grid[r][c]) drawStone(r, c, grid[r][c]);
      }
    }

    if (history.length) {
      const [lr, lc] = history[history.length - 1];
      const p = pos(lr, lc);
      gctx.strokeStyle = grid[lr][lc] === BLACK ? 'rgba(255, 214, 150, .95)' : 'rgba(205, 120, 120, .9)';
      gctx.lineWidth = 2;
      gctx.beginPath();
      gctx.arc(p.x, p.y, gcell * 0.2, 0, Math.PI * 2);
      gctx.stroke();
    }

    if (winCells.length) drawWinRings();
  }

  /* 连珠：先铺一条淡淡的粉色缎带（在棋子下面），再把每颗子圈出来 */
  function winSpan() {
    const first = winCells[0];
    const last = winCells[winCells.length - 1];
    const a = pos(first[0], first[1]);
    const b = pos(last[0], last[1]);
    const t = winAnim ? winAnim.t : 1;
    return { a, b, t, ex: a.x + (b.x - a.x) * t, ey: a.y + (b.y - a.y) * t };
  }

  function drawWinRibbon() {
    const { a, ex, ey } = winSpan();
    gctx.save();
    gctx.lineCap = 'round';
    gctx.shadowColor = 'rgba(239, 154, 168, .6)';
    gctx.shadowBlur = gcell * 0.9;
    gctx.strokeStyle = 'rgba(247, 184, 195, .8)';
    gctx.lineWidth = gcell * 1.22;
    gctx.beginPath();
    gctx.moveTo(a.x, a.y);
    gctx.lineTo(ex, ey);
    gctx.stroke();
    gctx.restore();
  }

  function drawWinRings() {
    const { t } = winSpan();
    gctx.save();
    winCells.forEach(([r, c], i) => {
      const k = Math.max(0, Math.min(1, t * winCells.length - i));
      if (k <= 0) return;
      const p = pos(r, c);
      gctx.globalAlpha = k;
      gctx.strokeStyle = 'rgba(255, 255, 255, .95)';
      gctx.lineWidth = 2;
      gctx.beginPath();
      gctx.arc(p.x, p.y, gcell * 0.47, 0, Math.PI * 2);
      gctx.stroke();
      gctx.globalAlpha = 1;
    });
    gctx.restore();
  }

  function startWinAnim() {
    if (!winCells.length) return;
    if (winAnim && winAnim.raf) cancelAnimationFrame(winAnim.raf);
    if (reduceMotion) {
      winAnim = { t: 1, raf: 0 };
      drawBoard();
      return;
    }
    winAnim = { t: 0, raf: 0 };
    const started = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - started) / 480);
      winAnim.t = p;
      drawBoard();
      if (p < 1) winAnim.raf = requestAnimationFrame(step);
      else winAnim.raf = 0;
    };
    winAnim.raf = requestAnimationFrame(step);
  }

  function drawStone(r, c, who) {
    const p = pos(r, c);
    const rad = gcell * 0.44;
    const shade = gctx.createRadialGradient(
      p.x - rad * 0.36, p.y - rad * 0.4, rad * 0.12,
      p.x, p.y, rad
    );
    if (who === BLACK) {
      shade.addColorStop(0, '#82685a');
      shade.addColorStop(0.55, '#4a3730');
      shade.addColorStop(1, '#2b201a');
    } else {
      shade.addColorStop(0, '#ffffff');
      shade.addColorStop(0.6, '#fdf7ee');
      shade.addColorStop(1, '#dcc7ae');
    }
    gctx.beginPath();
    gctx.arc(p.x, p.y + rad * 0.1, rad, 0, Math.PI * 2);
    gctx.fillStyle = 'rgba(120, 90, 60, .16)';
    gctx.fill();
    gctx.beginPath();
    gctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
    gctx.fillStyle = shade;
    gctx.fill();
    gctx.strokeStyle = who === BLACK ? 'rgba(255, 255, 255, .12)' : 'rgba(150, 120, 92, .45)';
    gctx.lineWidth = 1;
    gctx.stroke();
  }

  function layoutBoard() {
    if (!gomoCanvas) return;
    const rect = gomoCanvas.getBoundingClientRect();
    const size = Math.max(240, Math.round(rect.width || 520));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    gomoCanvas.width = Math.round(size * dpr);
    gomoCanvas.height = Math.round(size * dpr);
    gctx = gomoCanvas.getContext('2d');
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gsize = size;
    gpad = size * 0.055;
    gcell = (size - gpad * 2) / (GOMO_N - 1);
    drawBoard();
  }

  function syncTurn() {
    if (!gomoTurn) return;
    const who = over ? (winCells.length ? grid[winCells[0][0]][winCells[0][1]] : 0) : turn;
    const dot = gomoTurn.querySelector('.dotturn');
    if (dot) {
      dot.classList.toggle('dotturn--black', who !== WHITE);
      dot.classList.toggle('dotturn--white', who === WHITE);
    }
    const label = gomoTurn.lastChild;
    if (label && label.nodeType === 3) {
      const thinking = mode === 'ai' && turn === aiColor ? '电脑在算…' : TURN_TXT[turn];
      label.nodeValue = over
        ? (who === WHITE ? ' 白棋赢了' : who === BLACK ? ' 黑棋赢了' : ' 平手')
        : ' ' + thinking;
    }
  }

  function syncSteps() {
    if (gomoSteps) gomoSteps.textContent = String(history.length);
  }

  function syncScore() {
    if (scoreBlackEl) scoreBlackEl.textContent = String(score[1]);
    if (scoreWhiteEl) scoreWhiteEl.textContent = String(score[2]);
  }

  function syncLevel() {
    if (!gomoLevel) return;
    gomoLevel.hidden = mode !== 'ai';
    Array.prototype.forEach.call(gomoLevel.querySelectorAll('.seg'), (btn) => {
      btn.classList.toggle('is-on', btn.getAttribute('data-level') === level);
    });
  }

  function syncMode() {
    if (modePvp) modePvp.classList.toggle('is-on', mode === 'pvp');
    if (modeAi) modeAi.classList.toggle('is-on', mode === 'ai');
    syncLevel();
    syncSide();
  }

  function syncSide() {
    if (!gomoSide) return;
    gomoSide.hidden = mode !== 'ai';
    Array.prototype.forEach.call(gomoSide.querySelectorAll('.seg'), (btn) => {
      btn.classList.toggle('is-on', btn.getAttribute('data-side') === (playerColor === BLACK ? 'black' : 'white'));
    });
  }

  function setSide(side) {
    const next = side === 'white' ? WHITE : BLACK;
    if (next === playerColor) return;
    playerColor = next;
    aiColor = other(playerColor);
    syncSide();
    resetGame();
  }

  function showWin(who) {
    if (!gomoWin || !gomoWinTxt) return;
    if (who === 0) gomoWinTxt.textContent = '棋盘满了，平手';
    else if (mode === 'ai') gomoWinTxt.textContent = who === playerColor ? '你赢了，真厉害 ✨' : '电脑赢了，再来一局？';
    else gomoWinTxt.textContent = who === BLACK ? '黑棋五子连珠' : '白棋五子连珠';
    gomoWin.hidden = false;
  }

  function hideWin() {
    if (gomoWin) gomoWin.hidden = true;
  }

  function findWin(r, c, who) {
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let d = 0; d < dirs.length; d += 1) {
      const dr = dirs[d][0];
      const dc = dirs[d][1];
      const line = [[r, c]];
      [1, -1].forEach((s) => {
        let rr = r + dr * s;
        let cc = c + dc * s;
        while (rr >= 0 && rr < GOMO_N && cc >= 0 && cc < GOMO_N && grid[rr][cc] === who) {
          line.push([rr, cc]);
          rr += dr * s;
          cc += dc * s;
        }
      });
      if (line.length >= 5) return line;
    }
    return null;
  }

  function place(r, c, who) {
    if (gated || over || r < 0 || r >= GOMO_N || c < 0 || c >= GOMO_N || grid[r][c] !== 0) return false;
    grid[r][c] = who;
    history.push([r, c]);
    playTap(who, mode === 'ai' && who === aiColor);
    const line = findWin(r, c, who);
    if (line) {
      over = true;
      winCells = line.slice().sort((a, b) => (a[0] * GOMO_N + a[1]) - (b[0] * GOMO_N + b[1]));
      score[who] += 1;
      syncScore();
      syncUndo();
      drawBoard();
      startWinAnim();
      playWin();
      syncTurn();
      syncSteps();
      showWin(who);
      return true;
    }
    if (history.length === GOMO_N * GOMO_N) {
      over = true;
      drawBoard();
      syncTurn();
      syncSteps();
      syncUndo();
      showWin(0);
      return true;
    }
    turn = who === BLACK ? WHITE : BLACK;
    drawBoard();
    syncTurn();
    syncSteps();
    if (mode === 'ai' && turn === aiColor) aiMove();
    return true;
  }

  function nearStone(r, c) {
    for (let dr = -2; dr <= 2; dr += 1) {
      for (let dc = -2; dc <= 2; dc += 1) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < GOMO_N && cc >= 0 && cc < GOMO_N && grid[rr][cc]) return true;
      }
    }
    return false;
  }

  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  function dirValue(r, c, who, dr, dc) {
    let count = 1;
    let open = 0;
    [1, -1].forEach((s) => {
      let rr = r + dr * s;
      let cc = c + dc * s;
      while (rr >= 0 && rr < GOMO_N && cc >= 0 && cc < GOMO_N && grid[rr][cc] === who) {
        count += 1;
        rr += dr * s;
        cc += dc * s;
      }
      if (rr >= 0 && rr < GOMO_N && cc >= 0 && cc < GOMO_N && grid[rr][cc] === 0) open += 1;
    });
    if (count >= 5) return 10000000;
    if (count === 4) return open === 2 ? 3000000 : open === 1 ? 400000 : 0;
    if (count === 3) return open === 2 ? 220000 : open === 1 ? 12000 : 0;
    if (count === 2) return open === 2 ? 4200 : open === 1 ? 700 : 0;
    return open === 2 ? 90 : 12;
  }

  function lineScore(r, c, who) {
    const vals = DIRS.map(([dr, dc]) => dirValue(r, c, who, dr, dc)).sort((a, b) => b - a);
    return vals[0] + vals[1] * 0.55;
  }

  const other = (who) => (who === BLACK ? WHITE : BLACK);

  function scoreMove(r, c) {
    return lineScore(r, c, aiColor) * 1.12 + lineScore(r, c, playerColor);
  }

  const AI_LEVELS = {
    easy: { pool: 9, wort: 2.6, guard: 0.55, think: false },
    normal: { pool: 4, wort: 1.15, guard: 1, think: false },
    hard: { pool: 1, wort: 1.05, guard: 1, think: true }
  };

  function collectCandidates() {
    const list = [];
    for (let r = 0; r < GOMO_N; r += 1) {
      for (let c = 0; c < GOMO_N; c += 1) {
        if (!grid[r][c] && nearStone(r, c)) list.push([r, c]);
      }
    }
    return list;
  }

  function bestThreat(who, limit) {
    let best = 0;
    collectCandidates().forEach(([r, c]) => {
      const v = lineScore(r, c, who);
      if (v > best) best = v;
    });
    return best;
  }

  function chooseAiMove() {
    const cfg = AI_LEVELS[level] || AI_LEVELS.normal;
    const candidates = collectCandidates();
    if (!candidates.length) {
      const mid = Math.floor(GOMO_N / 2);
      return [mid, mid];
    }

    const wins = candidates.filter(([r, c]) => lineScore(r, c, aiColor) >= 1e7);
    if (wins.length) return wins[0];

    const blocks = candidates.filter(([r, c]) => lineScore(r, c, playerColor) >= 1e7);
    if (blocks.length) {
      if (level === 'easy' && Math.random() > cfg.guard) {
        // 轻松档偶尔会漏，给玩家留条活路
      } else {
        blocks.sort((a, b) => scoreMove(b[0], b[1]) - scoreMove(a[0], a[1]));
        return blocks[0];
      }
    }

    const scored = candidates
      .map(([r, c]) => ({ r, c, v: lineScore(r, c, aiColor) * cfg.wort + lineScore(r, c, playerColor) }))
      .sort((a, b) => b.v - a.v);

    if (cfg.think && scored.length > 1) {
      // 凶狠档：在前八手里试着落，再回头看对手最狠的一手，挑「自己赚、被反击得最少」的
      const top = scored.slice(0, 8);
      let bestPick = top[0];
      let bestVal = -Infinity;
      top.forEach((item) => {
        grid[item.r][item.c] = aiColor;
        const counter = bestThreat(playerColor);
        grid[item.r][item.c] = 0;
        const val = item.v - counter * 0.82;
        if (val > bestVal) {
          bestVal = val;
          bestPick = item;
        }
      });
      return [bestPick.r, bestPick.c];
    }

    const pool = scored.slice(0, Math.min(cfg.pool, scored.length));
    const total = pool.reduce((sum, it) => sum + it.v, 0);
    let roll = Math.random() * total;
    for (let i = 0; i < pool.length; i += 1) {
      roll -= pool[i].v;
      if (roll <= 0) return [pool[i].r, pool[i].c];
    }
    return [pool[0].r, pool[0].c];
  }

  function aiMove() {
    if (aiBusy || over) return;
    aiBusy = true;
    const pick = chooseAiMove();
    const wait = level === 'hard' ? 360 : 280;
    window.setTimeout(() => {
      aiBusy = false;
      if (!over && mode === 'ai' && turn === aiColor) place(pick[0], pick[1], aiColor);
    }, wait);
  }

  function resetGame() {
    emptyBoard();
    turn = BLACK;
    history = [];
    over = false;
    winCells = [];
    hoverCell = null;
    aiBusy = false;
    undoLeft = UNDO_MAX;
    if (winAnim && winAnim.raf) cancelAnimationFrame(winAnim.raf);
    winAnim = null;
    hideWin();
    drawBoard();
    syncTurn();
    syncSteps();
    syncUndo();
    if (mode === 'ai' && aiColor === BLACK) aiMove();
  }

  function syncUndo() {
    if (!gomoUndo) return;
    gomoUndo.textContent = '悔棋 ' + undoLeft + '/' + UNDO_MAX;
    gomoUndo.disabled = undoLeft <= 0;
    gomoUndo.title = undoLeft > 0
      ? '这一局还能悔 ' + undoLeft + ' 次'
      : '这一局的悔棋次数用完了';
  }

  /* 开局遮罩：不点「开始这一局」就落不了子，滚过去也不会误下 */
  function syncQuit() {
    if (!gomoQuit) return;
    gomoQuit.disabled = gated;
    gomoQuit.title = gated ? '现在本来就没在局里' : '结束这一局，回到遮罩，路过也不会误下';
  }

  function showGate() {
    gated = true;
    hoverCell = null;
    if (gomoGate) gomoGate.classList.remove('is-off');
    syncQuit();
    drawBoard();
  }

  function startGame(silent) {
    gated = false;
    if (gomoGate) gomoGate.classList.add('is-off');
    resetGame();
    syncQuit();
    if (!silent) {
      playTap(BLACK, false);
      toast(mode === 'ai' && playerColor === WHITE ? '开局，电脑执黑先走' : '开局，黑棋先走');
    }
  }

  /* 退出对局：回到「开始这一局」的遮罩状态，棋盘清空 */
  function quitGame() {
    if (gated) {
      toast('现在本来就没在局里');
      return;
    }
    resetGame();
    showGate();
    toast('这一局收了，想下再点开始');
  }

  function undoMove() {
    if (gated) {
      toast('先点「开始这一局」吧');
      return;
    }
    if (over || aiBusy || !history.length) return;
    if (undoLeft <= 0) {
      toast('这一局的 ' + UNDO_MAX + ' 次悔棋都用完啦');
      return;
    }
    let steps = mode === 'ai' ? (history.length >= 2 ? 2 : 0) : 1;
    if (!steps) {
      toast('这局才刚开始，先落一子吧');
      return;
    }
    while (steps > 0) {
      const step = history.pop();
      if (!step) break;
      grid[step[0]][step[1]] = 0;
      steps -= 1;
    }
    undoLeft -= 1;
    winCells = [];
    winAnim = null;
    turn = history.length % 2 === 0 ? BLACK : WHITE;
    drawBoard();
    syncTurn();
    syncSteps();
    syncUndo();
    if (mode === 'ai' && turn === aiColor) aiMove();
  }

  function cellFromEvent(ev) {
    const rect = gomoCanvas.getBoundingClientRect();
    const scale = gsize / (rect.width || gsize);
    const x = (ev.clientX - rect.left) * scale;
    const y = (ev.clientY - rect.top) * scale;
    const c = Math.round((x - gpad) / gcell);
    const r = Math.round((y - gpad) / gcell);
    if (r < 0 || r >= GOMO_N || c < 0 || c >= GOMO_N) return null;
    const p = pos(r, c);
    if (Math.hypot(x - p.x, y - p.y) > gcell * 0.7) return null;
    return [r, c];
  }

  if (gomoCanvas) {
    emptyBoard();
    layoutBoard();
    syncTurn();
    syncSteps();
    syncScore();
    syncMode();
    syncUndo();
    showGate();

    gomoCanvas.addEventListener('click', (ev) => {
      if (gated || over || aiBusy) return;
      if (mode === 'ai' && turn !== playerColor) return;
      const cell = cellFromEvent(ev);
      if (!cell) return;
      place(cell[0], cell[1], turn);
    });

    gomoCanvas.addEventListener('mousemove', (ev) => {
      if (gated || over) return;
      const cell = cellFromEvent(ev);
      const same = cell && hoverCell && cell[0] === hoverCell[0] && cell[1] === hoverCell[1];
      if (same) return;
      hoverCell = cell;
      drawBoard();
    });

    gomoCanvas.addEventListener('mouseleave', () => {
      hoverCell = null;
      drawBoard();
    });

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(layoutBoard, 180);
    });

    if (gomoUndo) gomoUndo.addEventListener('click', undoMove);
    if (gomoReset) gomoReset.addEventListener('click', resetGame);
    if (gomoQuit) gomoQuit.addEventListener('click', quitGame);
    if (gomoAgain) gomoAgain.addEventListener('click', resetGame);
    if (gomoStart) gomoStart.addEventListener('click', () => startGame(false));
    if (gomoSoundBtn) {
      gomoSoundBtn.addEventListener('click', () => {
        soundOn = !soundOn;
        try { localStorage.setItem('hr-gomo-sound', soundOn ? 'on' : 'off'); } catch (e) { /* 忽略 */ }
        paintSound();
        if (soundOn) playTap(turn, false);
        toast(soundOn ? '落子音打开了' : '落子音关掉了');
      });
    }

    const switchMode = (next) => {
      if (mode === next) return;
      mode = next;
      syncMode();
      resetGame();
    };
    if (modePvp) modePvp.addEventListener('click', () => switchMode('pvp'));
    if (modeAi) modeAi.addEventListener('click', () => switchMode('ai'));
    if (gomoLevel) {
      Array.prototype.forEach.call(gomoLevel.querySelectorAll('.seg'), (btn) => {
        btn.addEventListener('click', () => {
          level = btn.getAttribute('data-level') || 'normal';
          syncLevel();
        });
      });
    }
    if (gomoSide) {
      Array.prototype.forEach.call(gomoSide.querySelectorAll('.seg'), (btn) => {
        btn.addEventListener('click', () => setSide(btn.getAttribute('data-side')));
      });
    }
  }

  window.HRgomoku = {
    place: (r, c) => place(r, c, turn),
    reset: resetGame,
    undo: undoMove,
    start: () => startGame(true),
    quit: quitGame,
    isGated: () => gated,
    undoLeft: () => undoLeft,
    setMode: (m) => {
      mode = m;
      syncMode();
      resetGame();
    },
    setSide: (side) => setSide(side),
    getSide: () => (playerColor === BLACK ? 'black' : 'white'),
    aiPick: chooseAiMove,
    setLevel: (next) => {
      level = next;
      syncLevel();
    },
    getLevel: () => level,
    state: () => ({
      mode,
      turn,
      over,
      gated,
      undoLeft,
      steps: history.length,
      score: { black: score[1], white: score[2] },
      grid: grid.map((row) => row.join('')),
      win: winCells.length
    })
  };

  /* ---------- 12. 书影音：每次抽六张 ---------- */
  const PICKS = {
    listen: [
      ['夏日漱石', '橘子海 · 一支属于夏天的乐队', '前奏一起来，就像把脚伸进海水里，凉凉的，又有点晃。', '傍晚把窗打开，什么都不做的时候'],
      ['海阔天空', 'Beyond', '难的时候听一遍，好像又敢往前走了半步。', '需要给自己一点力气的时候'],
      ['城墙', '房东的猫 · 民谣', '声音很干净，像有人在旁边慢慢讲一件旧事。', '夜里关灯以后，音量调小'],
      ['雨下一整晚', '周杰伦', '不是最出名的那首，但副歌一出来整条街都在下雨。', '真的在下雨的时候'],
      ['千千阙歌', '陈慧娴 · 粤语', '老歌的编曲很实，鼓一响就回到很久以前。', '想给房间添一点旧时光'],
      ['富士山下', '陈奕迅 · 粤语', '唱的是放手，可谁都听得出来没放干净。', '心里还有点没说完的话'],
      ['起风了', '买辣椒也用券', '翻唱比原版更野，副歌那句像真的站在风口。', '出门走路，风很大的那天'],
      ['玫瑰少年', '五月天', '不是情歌，是替某个不敢出声的人喊了一句。', '替朋友不平的时候'],
      ['City of Stars', 'La La Land 原声', '钢琴两个音就够，什么都不用说。', '深夜写东西，需要一点亮'],
      ['红豆', '王菲', '王菲唱等待，唱得像已经不指望了。', '想一个很久没见的人'],
      ['Merry Christmas Mr. Lawrence', '坂本龙一 · 纯音乐', '同一段旋律反复，越听越轻，也越听越远。', '需要把脑子放空的时候'],
      ['文化有限', '播客 · 三个人聊一本书', '不像读书节目，更像三个人在你旁边互相拆台。', '做家务，手在动脑子空着'],
      ['随机波动', '播客 · 女生聊天', '话题常常跑偏，但跑偏的地方最有意思。', '通勤路上，一小时刚好'],
      ['3 月 9 日', 'Remioromen · 日本毕业曲', '每年三月都有人翻出来唱一遍，包括我。', '想起教室和走廊的时候'],
      ['晴天', '周杰伦', '前奏是吉他和雨声，一响就知道是哪一年。', '翻旧手机相册之前']
    ],
    watch: [
      ['灌篮高手', '动画 · 经典', '不为了热血，为了樱木那个明明什么都不会还硬着头皮上的样子。', '需要一点笨拙的勇气时'],
      ['海蒂和爷爷', '电影 · 治愈', '阿尔卑斯山的草地一出现，呼吸都变慢了。', '心情塌下去的那一天'],
      ['四月物语', '电影 · 岩井俊二', '没什么大事发生，只是春天的雨和一把红伞。', '春天，或者想念春天的时候'],
      ['人世间', '剧集 · 家庭', '普通人的一辈子，被讲得很慢也很重。', '想给爸妈打个电话之前'],
      ['寻梦环游记', '动画 · 皮克斯', '关于被记住这件事，看完会想给老朋友发条消息。', '一个人吃饭的晚上'],
      ['长安三万里', '动画 · 国风', '诗不是背出来的，是那些人真的活过一遍才写下的。', '想重新翻翻语文课本'],
      ['我的解放日志', '韩剧 · 慢节奏', '没有反转，只有一堆说不出口的疲惫，然后慢慢好一点。', '觉得自己哪都没去成的时候'],
      ['小森林', '电影 · 四季', '种菜、做饭、修屋顶，看完会想收拾厨房。', '周末不想出门的两天'],
      ['饮食男女', '电影 · 李安', '一桌菜里全是话，说出口的没几句。', '和家人一起吃饭以后'],
      ['蓝色大门', '电影 · 青春', '十七岁的喜欢，笨拙得让人替他们着急。', '夏天，骑车经过学校的时候'],
      ['我在故宫修文物', '纪录片 · 手艺', '修一座钟修八年，把「慢」拍得很有说服力。', '焦虑自己进度太慢的时候'],
      ['但是还有书籍', '纪录片 · 书与人', '讲编辑、译者、开书店的人，看完想逛书店。', '不知道读什么的时候'],
      ['蜘蛛侠：平行宇宙', '动画 · 视觉', '每一帧都像漫画跳出来，配色尤其好看。', '想被画面砸一下的时候'],
      ['排球少年', '动画 · 运动', '一群人为了一个球反复摔倒，看着看着手心出汗。', '想找回「想赢」的念头'],
      ['请回答 1988', '韩剧 · 邻里', '一整个胡同的人一起过日子，吵吵闹闹又互相兜着。', '想家了，但不想打电话'],
      ['三傻大闹宝莱坞', '电影 · 印度', '又长又闹，但最后那段关于「追求卓越」的话记了很多年。', '被考试和排名压着的时候']
    ],
    read: [
      ['《小王子》', '圣埃克苏佩里 · 每次读都不一样', '小时候当童话读，长大后才发现里面写的全是告别。', '睡不着，只需要读两页的时候'],
      ['《呼兰河传》', '萧红', '写一个院子、一条街、一群人，写着写着就把人写疼了。', '想看看别人怎么把日常写得那么好'],
      ['《边城》', '沈从文', '水、渡船、等一个人。句子短，余味长。', '心很乱，需要被什么按下来'],
      ['《人间草木》', '汪曾祺', '写花写菜写吃，写得人想立刻出门去菜市场。', '周末早上，配一杯热的'],
      ['《云边有个小卖部》', '张嘉佳', '不算厚重，但有几段会突然戳到。', '回家的火车上'],
      ['《长安的荔枝》', '马伯庸', '一个人被一件不可能的事推着跑，跑得很有节奏感。', '想找本一读就停不下来的'],
      ['《我们仨》', '杨绛', '三个人过日子的记录，越平常越舍不得。', '想起家里那些琐碎的好'],
      ['《我与地坛》', '史铁生', '写一个园子和一个人的十几年，安静得能听见自己。', '觉得走不动了的时候'],
      ['《活着》', '余华', '读的时候不敢停，读完半天说不出话。', '想提醒自己别抱怨太多'],
      ['《撒哈拉的故事》', '三毛', '把荒凉的地方过成了热闹的家。', '想出去走走又走不了'],
      ['《夜晚的潜水艇》', '陈春成 · 短篇', '每一篇都像一个安静的梦，句子漂亮得想抄下来。', '想读点不着急的东西'],
      ['《一句顶一万句》', '刘震云', '讲的是找一个人说话，绕了很远的路。', '有话憋着说不出口的时候'],
      ['《万历十五年》', '黄仁宇 · 历史', '写几个人怎么被一套规矩困住，读着读着会想到现在。', '想认真看点历史又怕枯燥'],
      ['《你今天真好看》', '莉兹·克里莫 · 绘本', '一页一只小动物，两分钟翻完，心情会好一点。', '什么都不想读的那天'],
      ['《半小时漫画中国史》', '陈磊 · 漫画', '把朝代更替画成段子，笑着就记住了顺序。', '背书背到想放弃的时候']
    ]
  };

  const picksEl = $('#picks');
  const picksShuffle = $('#picksShuffle');
  const PICK_CATS = [
    { key: 'listen', tag: '在听', count: 2 },
    { key: 'watch', tag: '在看', count: 2 },
    { key: 'read', tag: '在翻', count: 2 }
  ];
  let lastTitles = [];

  function pickBatch(list, count, avoid) {
    const idxs = list.map((_, i) => i);
    for (let i = idxs.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = idxs[i];
      idxs[i] = idxs[j];
      idxs[j] = tmp;
    }
    const picked = [];
    idxs.forEach((i) => {
      if (picked.length < count && avoid.indexOf(list[i][0]) < 0) picked.push(list[i]);
    });
    if (picked.length < count) {
      idxs.forEach((i) => {
        if (picked.length < count && picked.indexOf(list[i]) < 0) picked.push(list[i]);
      });
    }
    return picked;
  }

  function renderPicks() {
    if (!picksEl) return;
    const avoid = lastTitles;
    const pools = PICK_CATS.map((cat) => ({
      cat: cat,
      items: pickBatch(PICKS[cat.key], cat.count, avoid)
    }));
    /* 交叉排：在听、在看、在翻轮流上，这样一屏三张刚好三类各一张 */
    const batch = [];
    let maxLen = 0;
    pools.forEach((p) => { if (p.items.length > maxLen) maxLen = p.items.length; });
    for (let i = 0; i < maxLen; i += 1) {
      pools.forEach((p) => {
        if (p.items[i]) batch.push({ cat: p.cat, item: p.items[i] });
      });
    }
    lastTitles = batch.map((b) => b.item[0]);

    picksEl.textContent = '';
    batch.forEach(({ cat, item }) => {
      const card = document.createElement('article');
      card.className = 'pick';
      card.setAttribute('data-cat', cat.key);
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', cat.tag + '：' + item[0] + '，点一下翻面');
      card.innerHTML =
        '<div class="pick__inner">' +
          '<div class="pick__face">' +
            '<span class="pick__tag">' + cat.tag + '</span>' +
            '<h3 class="pick__title">' + item[0] + '</h3>' +
            '<p class="pick__meta">' + item[1] + '</p>' +
            '<span class="pick__flip">点一下翻面 ↻</span>' +
          '</div>' +
          '<div class="pick__face pick__face--back">' +
            '<span class="pick__tag">' + cat.tag + '</span>' +
            '<p class="pick__txt">' + item[2] + '</p>' +
            '<p class="pick__when">留着它的理由：' + item[3] + '</p>' +
          '</div>' +
        '</div>';
      const flip = () => card.classList.toggle('is-flip');
      card.addEventListener('click', flip);
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          flip();
        }
      });
      picksEl.appendChild(card);
    });
  }

  /* --- 轮播：箭头 / 进度点 / 自动播放（悬停暂停） --- */
  const picksDots = $('#picksDots');
  const picksPrev = $('#picksPrev');
  const picksNext = $('#picksNext');
  const picksReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let carouselTimer = null;
  let carouselHover = false;
  let carouselRaf = 0;

  function pickGap() {
    if (!picksEl) return 0;
    const cs = getComputedStyle(picksEl);
    return parseFloat(cs.columnGap || cs.gap) || 0;
  }

  function pickStep() {
    if (!picksEl) return 0;
    const card = picksEl.querySelector('.pick');
    if (!card) return 0;
    return card.getBoundingClientRect().width + pickGap();
  }

  function pickSpan() {
    const step = pickStep();
    if (!step) return { step: 0, perView: 1, maxIndex: 0 };
    const perView = Math.max(1, Math.round((picksEl.clientWidth + pickGap()) / step));
    const total = picksEl.children.length;
    return { step: step, perView: perView, maxIndex: Math.max(0, total - perView) };
  }

  function syncCarousel() {
    const span = pickSpan();
    if (!span.step) return;
    const idx = Math.max(0, Math.min(span.maxIndex, Math.round(picksEl.scrollLeft / span.step)));

    if (picksDots) {
      if (picksDots.children.length !== span.maxIndex + 1) {
        picksDots.textContent = '';
        for (let i = 0; i <= span.maxIndex; i += 1) {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'picks__dot';
          dot.setAttribute('aria-label', '第 ' + (i + 1) + ' 屏');
          dot.addEventListener('click', function () {
            const s = pickSpan();
            picksEl.scrollTo({ left: i * s.step, behavior: 'smooth' });
            restartCarousel();
          });
          picksDots.appendChild(dot);
        }
      }
      Array.prototype.forEach.call(picksDots.children, function (d, i) {
        d.classList.toggle('is-on', i === idx);
      });
    }
    if (picksPrev) picksPrev.disabled = idx <= 0;
    if (picksNext) picksNext.disabled = idx >= span.maxIndex;
  }

  function slideCarousel(dir) {
    const span = pickSpan();
    if (!span.step) return;
    picksEl.scrollBy({ left: dir * span.step, behavior: 'smooth' });
  }

  function autoCarousel() {
    const span = pickSpan();
    if (!span.step) return;
    const idx = Math.round(picksEl.scrollLeft / span.step);
    if (idx >= span.maxIndex) picksEl.scrollTo({ left: 0, behavior: 'smooth' });
    else slideCarousel(1);
  }

  function stopCarousel() {
    if (carouselTimer) {
      clearInterval(carouselTimer);
      carouselTimer = null;
    }
  }

  function startCarousel() {
    stopCarousel();
    if (picksReduceMotion || !picksEl) return;
    carouselTimer = setInterval(function () {
      if (!carouselHover && !document.hidden) autoCarousel();
    }, 5200);
  }

  function restartCarousel() {
    startCarousel();
  }

  renderPicks();
  if (picksEl) {
    picksEl.addEventListener('scroll', function () {
      if (carouselRaf) return;
      carouselRaf = requestAnimationFrame(function () {
        carouselRaf = 0;
        syncCarousel();
      });
    }, { passive: true });
    picksEl.addEventListener('pointerenter', function () { carouselHover = true; });
    picksEl.addEventListener('pointerleave', function () { carouselHover = false; });
    picksEl.addEventListener('pointerdown', restartCarousel);
    window.addEventListener('resize', syncCarousel);
    syncCarousel();
    /* 只在书影音进入视口时自动播放，滚走就停，避免离开页面时后面偷偷换卡 */
    if ('IntersectionObserver' in window) {
      const pickSection = document.getElementById('pick');
      if (pickSection) {
        const io = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) startCarousel();
            else stopCarousel();
          });
        }, { threshold: 0.2 });
        io.observe(pickSection);
      }
    } else {
      startCarousel();
    }
  }
  if (picksPrev) picksPrev.addEventListener('click', function () { slideCarousel(-1); restartCarousel(); });
  if (picksNext) picksNext.addEventListener('click', function () { slideCarousel(1); restartCarousel(); });
  if (picksShuffle) {
    picksShuffle.addEventListener('click', function () {
      renderPicks();
      if (picksEl) picksEl.scrollTo({ left: 0, behavior: 'auto' });
      syncCarousel();
      restartCarousel();
    });
  }

/* ---------- 13. 每天换一页 ---------- */
  const DAY_MS = 86400000;
  const HERO_LEDE = [
    ['小满未满，猫在打盹，', '热可可还温着。'],
    ['窗帘洗过了，', '阳光在地上晾着。'],
    ['今天有风，', '正好吹散一点心事。'],
    ['被子晒了一下午，', '晚上钻进去有太阳味。'],
    ['煮了一锅白粥，', '没有别的菜也很好吃。'],
    ['窗台上的花开了第二朵，', '第一朵还在。'],
    ['手机调了静音，', '世界一下子安静了。'],
    ['把书翻到折角那页，', '上次读到的地方还记得。'],
    ['雨水打在空调外机上，', '声音居然好听。'],
    ['橘子剥得完整，', '一瓣都没断。'],
    ['走了很远的路，', '只为了看一眼河。'],
    ['慢慢吃一顿饭，', '不用赶下一件事。'],
    ['今天的云很软，', '像谁揉过的面团。'],
    ['洗完澡头发还湿着，', '屋里有一点水汽。'],
    ['把旧衣服叠好，', '衣柜忽然空了半格。'],
    ['烧了壶水，', '看它从安静到热闹。'],
    ['坐在窗边发呆，', '也没觉得浪费。'],
    ['猫先睡了，', '剩下的事明天再说。'],
    ['买了喜欢的水果，', '虽然有点贵。'],
    ['把手机放下十分钟，', '窗外的声音都回来了。'],
    ['灯换成了暖色的，', '房间立刻不一样。'],
    ['翻到一张旧照片，', '笑了笑又放回去。'],
    ['今天没做什么大事，', '但屋里很干净。'],
    ['水杯里的热气，', '把字都吹软了。'],
    ['楼下有人在练琴，', '错音也不讨厌。'],
    ['把要说的话咽了回去，', '其实也没什么。'],
    ['风把窗吹开一条缝，', '屋里有了夜的味道。'],
    ['煮面时加了鸡蛋，', '算是认真吃饭了。'],
    ['把抽屉整理了一遍，', '找到一支还能写的笔。'],
    ['今天的光很短，', '傍晚来得特别早。']
  ];

  const LETTER_PAGES = [
    ['今天把窗帘洗了，', '阳光进来的时候，', '房间像被谁轻轻抱了一下。'],
    ['楼下桂花开了，', '一整条路都是甜的，', '走回家的时候不觉得累。'],
    ['围巾找出来的时候，', '口袋里还留着去年的车票，', '于是又想起那天。'],
    ['一个人吃饭，', '还是认真摆了两个盘子，', '一个人也该被好好待。'],
    ['公交车上没什么人，', '我坐在最后一排，', '看着城市慢慢退后。'],
    ['日历撕掉一页，', '数字变小了，', '可日子并没有变轻。'],
    ['把汤煮得久了一点，', '厨房全是热气的味道，', '像小时候放学回家。'],
    ['雪没下成，', '只落了点雨，', '地上湿了又干。'],
    ['给很久没联系的人发了消息，', '只说了一句最近好吗，', '然后就放下了手机。'],
    ['旧毛衣起球了，', '拿剃毛器弄了半天，', '像给它重新梳了一次头。'],
    ['街角的灯换了新的，', '亮得有点陌生，', '我还是更喜欢原来那盏。'],
    ['今天走了很多步，', '裤脚沾了泥，', '但看见了一片很好看的云。'],
    ['把攒着的碗洗了，', '水池终于露出底来，', '心里也跟着空了一点。'],
    ['翻出一盒旧磁带，', '没有机器可以放，', '还是擦了擦收好。'],
    ['早上起晚了，', '面包烤焦了一角，', '就那样吃掉了。'],
    ['阳台上的衣服干了，', '一件件收下来，', '带着风的味道。'],
    ['把窗开了一会儿，', '屋里的闷气散了，', '人也跟着松了。'],
    ['今天没怎么说话，', '只在心里排练了几遍，', '最后还是没有开口。'],
    ['路灯下有一只猫跟着我走，', '走了半条街，', '在转角处自己拐了弯。'],
    ['把茶泡得淡了一些，', '忽然就喝得下去了，', '原来是浓的时候总在赶。'],
    ['和妈妈通了电话，', '她说的都是菜价和天气，', '我却一直没挂。'],
    ['抽屉里翻出一封信，', '字迹有点散了，', '那时写得很用力。'],
    ['今天什么都没做，', '看着窗外的光移过地板，', '也算过了一天。'],
    ['买了个新的杯子，', '喝水忽然变得有意思，', '小事也值得高兴。'],
    ['路过小学，', '操场上的声音很响，', '站了一会儿才走。'],
    ['把手机里的照片清了清，', '删掉很多风景，', '留下的全是人。'],
    ['下雨了才想起晾着衣服，', '跑出去收的时候，', '自己也淋湿了一点。'],
    ['深夜煮了碗面，', '热气糊住眼镜，', '那一刻觉得什么都不缺。'],
    ['把书架上落灰的几本擦干净，', '不一定会重读，', '但不想让它们脏着。'],
    ['今天的月亮很亮，', '不用抬头也知道，', '楼下的影子都比平时清楚。']
  ];

  const WEATHER_WORDS = ['晴', '晴', '薄阴', '有一点风', '阴', '晴转多云', '多云'];
  const SEASON_TABLE = { 3: '春', 4: '春', 5: '春', 6: '夏', 7: '夏', 8: '夏', 9: '秋', 10: '秋', 11: '秋', 12: '冬', 1: '冬', 2: '冬' };

  function dayOffset(date) {
    const d = date || new Date();
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const base = new Date(2026, 0, 1).getTime();
    return Math.round((day - base) / DAY_MS);
  }

  function dailyPack(date) {
    const d = date || new Date();
    const n = ((dayOffset(d) % 100000) + 100000) % 100000;
    const lede = HERO_LEDE[n % HERO_LEDE.length];
    const page = LETTER_PAGES[(n * 7 + 3) % LETTER_PAGES.length];
    const weather = WEATHER_WORDS[(n * 3 + 1) % WEATHER_WORDS.length];
    const season = SEASON_TABLE[d.getMonth() + 1] || '冬';
    return {
      day: n,
      lede: lede,
      page: page,
      date: d.getFullYear() + ' · ' + season + ' · ' + weather
    };
  }

  function paintDaily(date) {
    const pack = dailyPack(date);
    const ledeEl = $('#heroLede');
    const dateEl = $('#letterDate');
    const txtEl = $('#letterTxt');
    if (ledeEl) ledeEl.innerHTML = pack.lede[0] + '<br />' + pack.lede[1];
    if (dateEl) dateEl.textContent = pack.date;
    if (txtEl) {
      txtEl.innerHTML = pack.page.map((line) => '  ' + line).join('<br />');
    }
  }

  paintDaily();

  window.HRdaily = {
    pack: dailyPack,
    repaint: paintDaily
  };

  // 跨过零点自动翻页，不用刷新
  let dayStamp = new Date().getDate();
  window.setInterval(() => {
    if (new Date().getDate() !== dayStamp) {
      dayStamp = new Date().getDate();
      paintDaily();
    }
  }, 60000);

})();
