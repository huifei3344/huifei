/* ==========================================================================
   陈墨的小窝 · 交互脚本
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

  /* ---------- 4. 八音盒引擎 ---------- */
  /* 想换成自己的歌：把 mp3 放进 assets/，再把下面引号里改成文件名，例如 'assets/song.mp3'。
     留空（''）时页面会用八音盒音色现场合成，不需要任何音频文件。 */
  const AUDIO_SRC = '';

  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  const MELODY = [
    [76, 1], [79, 1], [81, 1], [79, 1],
    [76, 1], [74, 1], [72, 2],
    [74, 1], [76, 1], [79, 2],
    [76, 1], [74, 1], [72, 2],
    [81, 1], [84, 1], [81, 1], [79, 1],
    [76, 1], [74, 1], [72, 2],
    [76, 1], [79, 1], [81, 1], [84, 1],
    [81, 2], [79, 1], [76, 1]
  ];
  const BASS = [48, 45, 41, 43, 48, 45, 41, 43];
  const BEAT = 0.62;
  const TOTAL_BEATS = MELODY.reduce((sum, item) => sum + item[1], 0);
  const LOOP_SECONDS = TOTAL_BEATS * BEAT;

  const music = {
    ctx: null,
    master: null,
    analyser: null,
    bus: null,
    playing: false,
    elapsed: 0,
    startTime: 0,
    stepIndex: 0,
    beatPos: 0,
    nextTime: 0,
    timer: null,
    raf: null
  };

  function noteFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function buildContext() {
    if (music.ctx || !AudioCtor) return;
    const ctx = new AudioCtor();

    const master = ctx.createGain();
    const initial = volumeInput ? Number(volumeInput.value) / 100 : 0.62;
    master.gain.value = Math.pow(initial, 1.4) * 0.9;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.75;

    const bus = ctx.createGain();
    bus.gain.value = 1;

    // 一点点回声，像房间里
    const delay = ctx.createDelay(0.8);
    delay.delayTime.value = 0.29;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.22;
    const wet = ctx.createGain();
    wet.gain.value = 0.24;

    bus.connect(master);
    bus.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);

    master.connect(analyser);
    analyser.connect(ctx.destination);

    music.ctx = ctx;
    music.master = master;
    music.analyser = analyser;
    music.bus = bus;
  }

  function bell(time, midi, beats) {
    const ctx = music.ctx;
    const freq = noteFreq(midi);
    const dur = Math.max(beats * BEAT * 1.5, 0.9);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const shimmer = ctx.createOscillator();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(freq * 2.01, time);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.2, time + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, time);
    g2.gain.exponentialRampToValueAtTime(0.05, time + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + 0.7);

    osc.connect(g).connect(music.bus);
    shimmer.connect(g2).connect(music.bus);

    osc.start(time);
    shimmer.start(time);
    osc.stop(time + dur + 0.1);
    shimmer.stop(time + dur + 0.1);
  }

  function bassNote(time, midi, beats) {
    const ctx = music.ctx;
    const dur = beats * BEAT;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(noteFreq(midi), time);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.085, time + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(g).connect(music.bus);
    osc.start(time);
    osc.stop(time + dur + 0.1);
  }

  function scheduler() {
    const ctx = music.ctx;
    if (!ctx) return;

    while (music.nextTime < ctx.currentTime + 0.45) {
      const [midi, beats] = MELODY[music.stepIndex];

      bell(music.nextTime, midi, beats);
      if (music.beatPos % 4 === 0) {
        bassNote(music.nextTime, BASS[(music.beatPos / 4) % BASS.length], 4);
      }

      music.nextTime += beats * BEAT;
      music.beatPos += beats;
      music.stepIndex += 1;

      if (music.stepIndex >= MELODY.length) {
        music.stepIndex = 0;
        music.beatPos = 0;
      }
    }

    music.timer = setTimeout(scheduler, 140);
  }

  /* ---------- 5. 播放器界面 ---------- */
  const playBtn = $('#playBtn');
  const miniPlay = $('#miniPlay');
  const playHero = $('#playHero');
  const vinyl = $('#vinyl');
  const barsBox = $('#bars');
  const progressBar = $('#progressBar');
  const timeLabel = $('#playerTime');
  const volumeInput = $('#volume');

  const BAR_COUNT = 24;
  let barEls = [];

  if (barsBox) {
    for (let i = 0; i < BAR_COUNT; i++) {
      const bar = document.createElement('i');
      bar.style.height = (10 + Math.abs(Math.sin(i * 0.82)) * 15).toFixed(1) + 'px';
      barsBox.appendChild(bar);
      barEls.push(bar);
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  if (timeLabel) {
    timeLabel.textContent = '00:00 / ' + (AUDIO_SRC ? '--:--' : formatTime(LOOP_SECONDS));
  }

  function paintBars() {
    if (!music.playing || !music.analyser) return;
    const data = new Uint8Array(music.analyser.frequencyBinCount);
    music.analyser.getByteFrequencyData(data);
    for (let i = 0; i < BAR_COUNT; i++) {
      const v = data[i + 1] || 0;
      const h = 8 + (v / 255) * 34;
      barEls[i].style.height = h.toFixed(1) + 'px';
    }
  }

  function restBars() {
    barEls.forEach((bar, i) => {
      bar.style.height = (10 + Math.abs(Math.sin(i * 0.82)) * 15).toFixed(1) + 'px';
    });
  }

  function tick() {
    if (!music.playing) return;
    paintBars();

    const now = music.ctx.currentTime;
    const pos = (now - music.startTime) % LOOP_SECONDS;

    if (progressBar) progressBar.style.width = (pos / LOOP_SECONDS * 100).toFixed(2) + '%';
    if (timeLabel) timeLabel.textContent = formatTime(pos) + ' / ' + formatTime(LOOP_SECONDS);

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
      restBars();
      if (music.raf) cancelAnimationFrame(music.raf);
      music.raf = null;
    }
  }

  function beginPlay() {
    if (music.playing) return;
    const ctx = music.ctx;
    music.stepIndex = 0;
    music.beatPos = 0;
    music.nextTime = ctx.currentTime + 0.09;
    music.startTime = ctx.currentTime - music.elapsed;
    music.elapsed = music.elapsed % LOOP_SECONDS;

    scheduler();
    setPlaying(true);
    tick();
  }

  /* 播放自己的 mp3（只在 AUDIO_SRC 填了文件名时启用） */
  const filePlayer = { audio: null };

  function ensureFileAudio() {
    if (filePlayer.audio) return filePlayer.audio;
    const audio = new Audio(AUDIO_SRC);
    audio.loop = true;
    audio.preload = 'metadata';
    audio.volume = volumeInput ? Number(volumeInput.value) / 100 : 0.62;

    audio.addEventListener('loadedmetadata', () => {
      if (timeLabel && audio.duration) {
        timeLabel.textContent = '00:00 / ' + formatTime(audio.duration);
      }
    });

    filePlayer.audio = audio;
    return audio;
  }

  function fileTick() {
    if (!music.playing) return;
    const audio = filePlayer.audio;
    if (!audio) return;

    const dur = audio.duration || 0;
    if (dur) {
      if (progressBar) progressBar.style.width = ((audio.currentTime / dur) * 100).toFixed(2) + '%';
      if (timeLabel) timeLabel.textContent = formatTime(audio.currentTime) + ' / ' + formatTime(dur);
    }

    const t = performance.now() / 1000;
    barEls.forEach((bar, i) => {
      const h = 10 + Math.abs(Math.sin(t * 2.1 + i * 0.72)) * 24;
      bar.style.height = h.toFixed(1) + 'px';
    });

    music.raf = requestAnimationFrame(fileTick);
  }

  function playFile() {
    const audio = ensureFileAudio();
    audio.play().then(() => {
      if (music.playing) return;
      setPlaying(true);
      fileTick();
    }).catch(() => {
      toast('放不出来：检查 ' + AUDIO_SRC + ' 是不是放错了位置');
    });
  }

  function pauseFile() {
    if (filePlayer.audio) filePlayer.audio.pause();
    setPlaying(false);
  }

  function play() {
    buildContext();
    if (!music.ctx) {
      toast('这个浏览器好像不支持播放声音');
      return;
    }
    const ctx = music.ctx;

    // 浏览器把声音挂起时，先保证界面有反馈；真正出声会在恢复后接上
    if (!music.watchState) {
      music.watchState = true;
      ctx.addEventListener('statechange', () => {
        if (ctx.state === 'running' && music.playing) {
          music.nextTime = Math.max(music.nextTime, ctx.currentTime + 0.06);
        }
      });
    }

    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      beginPlay();
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(go).catch(go);
      setTimeout(go, 320);
    } else {
      go();
    }
  }

  function pause() {
    if (!music.ctx) return;
    music.elapsed = (music.elapsed + (music.ctx.currentTime - music.startTime)) % LOOP_SECONDS;
    clearTimeout(music.timer);
    music.timer = null;
    music.ctx.suspend();
    setPlaying(false);
  }

  function togglePlay() {
    if (AUDIO_SRC) {
      if (music.playing) pauseFile();
      else playFile();
      return;
    }
    if (music.playing) pause();
    else play();
  }

  [playBtn, miniPlay, playHero].forEach((btn) => {
    if (btn) btn.addEventListener('click', () => {
      const wasPlaying = music.playing;
      togglePlay();
      if (!wasPlaying) toast('音乐开始了，慢慢听 ♪');
    });
  });

  if (volumeInput) {
    volumeInput.addEventListener('input', () => {
      const v = Number(volumeInput.value) / 100;
      if (music.master) music.master.gain.value = Math.pow(v, 1.4) * 0.9;
      if (filePlayer.audio) filePlayer.audio.volume = v;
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

  const SEEDS = [
    { name: '路过的小鱼', text: '这里好治愈，收藏了 🌿' },
    { name: '阿柚', text: '猫猫的围巾是亲手织的吗？太可爱了' },
    { name: '匿名', text: '今天也要好好生活呀 ☁' }
  ];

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
      const card = document.createElement('div');
      card.className = 'sticky';
      card.style.background = COLORS[(item.color !== undefined ? item.color : i) % COLORS.length];
      card.style.setProperty('--r', rand(-2.6, 2.6).toFixed(2) + 'deg');
      card.style.marginTop = rand(0, 14).toFixed(0) + 'px';
      card.style.animationDelay = Math.min(i * 0.05, 0.4) + 's';

      const name = document.createElement('span');
      name.className = 'sticky__name';
      name.textContent = item.name || '匿名';

      const txt = document.createElement('p');
      txt.className = 'sticky__txt';
      txt.textContent = item.text;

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

      card.append(name, txt, del);
      board.appendChild(card);
    });
  }

  renderNotes();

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
        color: Math.floor(Math.random() * COLORS.length)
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
})();
