/* ==========================================================================
   惠儿的小窝 · 小挂件
   1. 时钟  2. 天气  3. 特效开关  4. 今日一句  5. 小事清单
   ========================================================================== */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const pad = (n) => String(n).padStart(2, '0');
  const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  /* ---------- 1. 时钟 ---------- */
  const timeEl = $('#clockTime');
  const dateEl = $('#clockDate');

  function tickClock() {
    const d = new Date();
    if (timeEl) timeEl.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (dateEl) dateEl.textContent = (d.getMonth() + 1) + '月' + d.getDate() + '日 · ' + WEEK[d.getDay()];
  }
  tickClock();
  setInterval(tickClock, 1000);

  /* ---------- 2. 天气（Open-Meteo，免费、不用密钥） ---------- */
  let CITY = { name: '重庆', lat: 29.563, lon: 106.5516 };

  const CODES = {
    0: ['晴', '☀'], 1: ['大致晴', '🌤'], 2: ['多云', '⛅'], 3: ['阴', '☁'],
    45: ['有雾', '🌫'], 48: ['雾凇', '🌫'],
    51: ['细毛雨', '🌦'], 53: ['毛毛雨', '🌦'], 55: ['密密细雨', '🌧'],
    56: ['冻雨', '🌧'], 57: ['冻雨', '🌧'],
    61: ['小雨', '🌧'], 63: ['中雨', '🌧'], 65: ['大雨', '🌧'],
    66: ['冻雨', '🌧'], 67: ['冻雨', '🌧'],
    71: ['小雪', '🌨'], 73: ['中雪', '🌨'], 75: ['大雪', '❄'], 77: ['雪粒', '❄'],
    80: ['阵雨', '🌦'], 81: ['阵雨', '🌧'], 82: ['瓢泼阵雨', '⛈'],
    85: ['阵雪', '🌨'], 86: ['阵雪', '❄'],
    95: ['雷阵雨', '⛈'], 96: ['雷阵雨夹冰雹', '⛈'], 99: ['雷阵雨夹冰雹', '⛈']
  };

  const cityEl = $('#weatherCity');
  const tempEl = $('#weatherTemp');
  const textEl = $('#weatherText');
  const weatherCell = $('#weatherCell');

  function showWeather(data) {
    const cur = data && data.current;
    if (!cur || typeof cur.temperature_2m !== 'number') throw new Error('no data');
    const [text, icon] = CODES[cur.weather_code] || ['天色不明', '🌥'];
    const t = cur.temperature_2m;
    const feel = t < 8 ? '外面有点冷' : t < 15 ? '外面凉凉的' : t < 26 ? '外面刚刚好' : t < 31 ? '外面有点热' : '外面好热';
    if (tempEl) tempEl.textContent = Math.round(t) + '°';
    if (textEl) textEl.textContent = icon + ' ' + text + '，' + feel;
  }

  function loadWeather(lat, lon, name) {
    CITY = { name: name || CITY.name, lat, lon };
    if (cityEl) cityEl.textContent = CITY.name;
    if (textEl) textEl.textContent = '正在问天气…';

    const url = 'https://api.open-meteo.com/v1/forecast'
      + '?latitude=' + lat + '&longitude=' + lon
      + '&current=temperature_2m,weather_code&timezone=Asia%2FShanghai';

    fetch(url, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('bad response'))))
      .then(showWeather)
      .catch(() => {
        if (textEl) textEl.textContent = '天气没连上，先看窗外';
        if (tempEl) tempEl.textContent = '--°';
      });
  }

  loadWeather(CITY.lat, CITY.lon, CITY.name);

  /* 点一下天气，问问能不能用你的位置 */
  if (weatherCell) {
    weatherCell.addEventListener('click', () => {
      if (!navigator.geolocation) return;
      if (textEl) textEl.textContent = '正在找你…';
      navigator.geolocation.getCurrentPosition(
        (pos) => loadWeather(pos.coords.latitude, pos.coords.longitude, '我的位置'),
        () => {
          if (textEl) textEl.textContent = '定位没成功，还是看重庆吧';
          loadWeather(29.563, 106.5516, '重庆');
        },
        { timeout: 8000, maximumAge: 600000 }
      );
    });
  }

  /* ---------- 3. 特效开关（和左下角小圆钮共用一套状态） ---------- */
  const sw = $('#fxSwitch');
  const modeBtn = $('#fxMode');
  const modeIcon = $('#fxModeIcon');
  const fxLabel = $('#fxLabel');
  const fx = window.HRfx;

  function paintFx() {
    if (!fx) return;
    const on = fx.isOn;
    if (sw) sw.setAttribute('aria-checked', on ? 'true' : 'false');
    if (fxLabel) fxLabel.textContent = on ? (fx.mode === 'snow' ? '细雪在落' : '花瓣在飘') : '已经关掉';
    if (modeIcon) modeIcon.textContent = fx.mode === 'snow' ? '❄' : '🌸';
    if (modeBtn) modeBtn.disabled = !on;
  }

  if (sw && fx) {
    sw.addEventListener('click', () => {
      fx.toggleOn();
      paintFx();
    });
  }
  if (modeBtn && fx) {
    modeBtn.addEventListener('click', () => {
      fx.switchMode();
      paintFx();
    });
  }
  document.addEventListener('hrfxchange', paintFx);
  paintFx();

  /* ---------- 4. 今日一句（网上取一句，取不到就用下面这堆兜底） ---------- */
  const QUOTES = [
    ['先把窗户打开一条缝，让风先进来。', '某个清早'],
    ['不着急的事，慢慢做也会做完。', '写给拖延的自己'],
    ['好好吃饭，是今天最要紧的正经事。', '午饭前'],
    ['天冷了就把围巾围紧一点，没人笑你。', '出门前'],
    ['允许自己今天只做到六十分。', '有点累的时候'],
    ['喜欢的东西不必有用，喜欢就够了。', '逛小店时'],
    ['把手机放下十分钟，世界也不会塌。', '睡前'],
    ['难过的时候就洗个热水澡，水会带走一部分。', '冬天'],
    ['想见的人，早点说。', '翻旧照片时'],
    ['日子是过给自己看的，不是给别人打分的。', '照镜子时'],
    ['今天不必发光，好好待着也很好。', '阴天'],
    ['所有慢慢来的事，最后都算数。', '深夜']
  ];

  const greetEl = $('#quoteGreet');
  const quoteEl = $('#quoteText');
  const fromEl = $('#quoteFrom');

  const now = new Date();
  const hour = now.getHours();
  const greet = hour < 5 ? '还没睡呀，惠儿'
    : hour < 11 ? '早安，惠儿'
    : hour < 14 ? '午安，惠儿'
    : hour < 18 ? '下午好，惠儿'
    : hour < 23 ? '晚上好，惠儿'
    : '该睡了，惠儿';

  if (greetEl) greetEl.textContent = greet;

  let lastQuote = -1;

  function setQuote(text, from) {
    if (quoteEl) {
      quoteEl.textContent = '「' + text + '」';
      quoteEl.classList.toggle('is-long', text.length > 26);
    }
    if (fromEl) fromEl.textContent = from ? '—— ' + from : '—— 今日一句';
  }

  /* 网上的句子拿不到时，用本地这 12 条顶上 */
  function localQuote(noRepeat) {
    let i = Math.floor(Math.random() * QUOTES.length);
    if (noRepeat) {
      let guard = 0;
      while (i === lastQuote && guard < 20) { i = Math.floor(Math.random() * QUOTES.length); guard += 1; }
    }
    lastQuote = i;
    setQuote(QUOTES[i][0], QUOTES[i][1]);
  }

  let quoteBusy = false;

  /* 一言接口：诗词 / 文学 / 原创 三类，限制字数，读不到就兜底 */
  function fetchQuote() {
    if (quoteBusy) return Promise.resolve();
    quoteBusy = true;

    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 5000) : null;

    return fetch('https://v1.hitokoto.cn/?c=i&max_length=30&encode=json', ctrl ? { signal: ctrl.signal } : undefined)
      .then((res) => {
        if (!res.ok) throw new Error('http ' + res.status);
        return res.json();
      })
      .then((data) => {
        const text = String((data && data.hitokoto) || '').trim();
        if (!text) throw new Error('empty');
        const who = String((data && data.from_who) || '').trim();
        const src = String((data && data.from) || '').trim();
        const label = who && src ? who + '《' + src + '》' : (who || (src ? '《' + src + '》' : '一言'));
        setQuote(text, label);
      })
      .catch(() => { localQuote(true); })
      .then(() => {
        if (timer) clearTimeout(timer);
        quoteBusy = false;
      });
  }

  localQuote(false);
  fetchQuote();

  const quoteRe = $('#quoteRefresh');
  if (quoteRe) {
    quoteRe.addEventListener('click', () => {
      quoteRe.classList.add('is-spin');
      setTimeout(() => quoteRe.classList.remove('is-spin'), 320);
      fetchQuote();
    });
  }

  /* ---------- 5. 小事清单 ---------- */
  const KEY = 'hr-todo';
  const DEFAULTS = [
    { t: '背二十个单词', d: false },
    { t: '给猫添一次水', d: false },
    { t: '走够六千步', d: true },
    { t: '睡前读十页书', d: false }
  ];

  const listEl = $('#todoList');
  const doneListEl = $('#todoDoneList');
  const formEl = $('#todoForm');
  const inputEl = $('#todoInput');
  const subEl = $('#todoSub');
  const ringEl = $('#todoRing');
  const ringBar = $('#todoRingBar');
  const ringNum = $('#todoRingNum');
  const donedEl = $('#todoDoned');
  const doneToggle = $('#todoDoneToggle');
  const doneLabel = $('#todoDoneLabel');
  const chipsEl = $('#todoChips');
  const streakEl = $('#todoStreak');
  const streakNum = $('#todoStreakNum');
  const histToggle = $('#todoHistToggle');
  const histEl = $('#todoHist');

  const RING_LEN = 2 * Math.PI * 20;
  const LOG_KEY = 'hr-todo-log';
  const ARCHIVE_MAX = 400;

  let todos = loadTodos();
  let log = loadLog();
  let showDone = false;
  let lastDone = -1;

  /* 日期的钥匙：2027-01-02 */
  function dayKey(ts) {
    const d = ts ? new Date(ts) : new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function dayLabel(key) {
    if (key === dayKey()) return '今天';
    const yd = new Date();
    yd.setDate(yd.getDate() - 1);
    if (key === dayKey(yd.getTime())) return '昨天';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    if (!m) return key;
    return Number(m[2]) + '月' + Number(m[3]) + '日';
  }

  function loadLog() {
    try {
      const raw = localStorage.getItem(LOG_KEY);
      const data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== 'object') return { days: {}, archive: [] };
      return {
        days: data.days && typeof data.days === 'object' ? data.days : {},
        archive: Array.isArray(data.archive) ? data.archive : []
      };
    } catch (e) {
      return { days: {}, archive: [] };
    }
  }

  function saveLog() {
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(log));
    } catch (e) { /* 隐私模式忽略 */ }
  }

  function archiveAdd(text) {
    log.archive.push({ t: text, day: dayKey(), at: Date.now() });
    if (log.archive.length > ARCHIVE_MAX) log.archive = log.archive.slice(-ARCHIVE_MAX);
  }

  function archiveRemove(text) {
    const key = dayKey();
    for (let i = log.archive.length - 1; i >= 0; i -= 1) {
      const it = log.archive[i];
      if (it && it.t === text && it.day === key) {
        log.archive.splice(i, 1);
        return;
      }
    }
  }

  /* 老数据里已经勾掉的条目没有归档记录，这里补上，免得「全部清空」却只列了几件 */
  function ensureArchive(list) {
    const key = dayKey();
    let changed = false;
    list.forEach((item) => {
      const has = log.archive.some((it) => it && it.t === item.t && it.day === key);
      if (!has) {
        log.archive.push({ t: item.t, day: key, at: item.at || Date.now() });
        changed = true;
      }
    });
    if (changed) {
      if (log.archive.length > ARCHIVE_MAX) log.archive = log.archive.slice(-ARCHIVE_MAX);
      saveLog();
    }
  }

  /* 今天这一天清空了就算「完成」，连着数下去就是连续天数 */
  function syncToday(total, done) {
    const key = dayKey();
    if (!total) {
      if (log.days[key]) {
        delete log.days[key];
        saveLog();
      }
      return;
    }
    log.days[key] = { total, done, full: done >= total };
    saveLog();
  }

  function streakDays() {
    let count = 0;
    const today = log.days[dayKey()];
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    if (!(today && today.full)) cursor.setDate(cursor.getDate() - 1);
    for (let guard = 0; guard < ARCHIVE_MAX; guard += 1) {
      const rec = log.days[dayKey(cursor.getTime())];
      if (!rec || !rec.full) break;
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  function paintStreak() {
    if (!streakNum) return;
    const n = streakDays();
    streakNum.textContent = String(n);
    if (streakEl) streakEl.classList.toggle('is-hot', n >= 2);
  }

  function renderHistory() {
    if (!histEl) return;
    const groups = {};
    log.archive.forEach((it) => {
      if (!it || !it.t) return;
      const k = it.day || dayKey(it.at);
      if (!groups[k]) groups[k] = [];
      groups[k].push(it);
    });

    histEl.textContent = '';
    const keys = Object.keys(groups).sort().reverse();
    if (!keys.length) {
      const p = document.createElement('p');
      p.className = 'todo__hist-empty';
      p.textContent = '还没有以前的记录，勾掉一件小事就有了';
      histEl.appendChild(p);
      return;
    }

    keys.slice(0, 30).forEach((k) => {
      const rec = log.days[k];
      const wrap = document.createElement('div');
      wrap.className = 'hist__day' + (rec && rec.full ? ' is-full' : '');

      const head = document.createElement('p');
      head.className = 'hist__day-head';
      head.textContent = dayLabel(k) + ' · ' + groups[k].length + ' 件'
        + (rec && rec.full ? ' · 全部清空 ✿' : '');

      const items = document.createElement('div');
      items.className = 'hist__items';
      groups[k].forEach((it) => {
        const tag = document.createElement('span');
        tag.className = 'hist__item';
        tag.textContent = it.t;
        items.appendChild(tag);
      });

      wrap.append(head, items);
      histEl.appendChild(wrap);
    });
  }

  function loadTodos() {
    try {
      const raw = localStorage.getItem(KEY);
      const data = raw ? JSON.parse(raw) : null;
      return Array.isArray(data) && data.length ? data : DEFAULTS.slice();
    } catch (e) {
      return DEFAULTS.slice();
    }
  }

  function saveTodos(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch (e) { /* 隐私模式忽略 */ }
  }

  function addTodo(raw) {
    const text = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 18);
    if (!text) return;
    todos.push({ t: text, d: false, at: Date.now() });
    saveTodos(todos);
    renderTodos();
  }

  function toggleTodo(index) {
    const rec = todos[index];
    if (!rec) return;
    rec.d = !rec.d;
    if (rec.d) {
      rec.at = Date.now();
      showDone = true; /* 勾完自动展开折页，让人看见它去哪儿了 */
      archiveAdd(rec.t);
    } else {
      archiveRemove(rec.t);
    }
    saveTodos(todos);
    saveLog();
    renderTodos();
  }

  function startEdit(li, txt, index) {
    if (li.querySelector('.todo__edit')) return;
    const edit = document.createElement('input');
    edit.type = 'text';
    edit.className = 'todo__edit';
    edit.maxLength = 18;
    edit.value = txt.textContent;
    txt.replaceWith(edit);
    edit.focus();
    edit.select();

    let settled = false;
    const finish = (keep) => {
      if (settled) return;
      settled = true;
      const val = edit.value.replace(/\s+/g, ' ').trim().slice(0, 18);
      if (keep && val && todos[index]) {
        todos[index].t = val;
        saveTodos(todos);
      }
      renderTodos();
    };
    edit.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
    });
    edit.addEventListener('blur', () => finish(true));
  }

  function makeRow(item, index) {
    const li = document.createElement('li');
    li.className = 'todo__item' + (item.d ? ' is-done' : '');

    const box = document.createElement('button');
    box.type = 'button';
    box.className = 'todo__box';
    box.setAttribute('role', 'checkbox');
    box.setAttribute('aria-checked', item.d ? 'true' : 'false');
    box.setAttribute('aria-label', (item.d ? '标记为未完成：' : '标记为完成：') + item.t);
    box.innerHTML = '<svg viewBox="0 0 14 12" aria-hidden="true"><path class="todo__tick" d="M1.4 6.4 L5.2 10.2 L12.6 1.6"></path></svg>';
    box.addEventListener('click', () => toggleTodo(index));

    const txt = document.createElement('span');
    txt.className = 'todo__txt';
    txt.textContent = item.t;
    txt.title = '双击可以改一改';
    txt.addEventListener('dblclick', () => startEdit(li, txt, index));

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'todo__del';
    del.setAttribute('aria-label', '删掉这件小事：' + item.t);
    del.textContent = '×';
    del.addEventListener('click', () => {
      todos.splice(index, 1);
      saveTodos(todos);
      renderTodos();
    });

    li.append(box, txt, del);
    return li;
  }

  function renderTodos() {
    if (!listEl || !doneListEl) return;

    const open = [];
    const done = [];
    todos.forEach((item, i) => {
      (item.d ? done : open).push({ item, i });
    });

    listEl.textContent = '';
    open.forEach((rec) => listEl.appendChild(makeRow(rec.item, rec.i)));

    doneListEl.textContent = '';
    done.forEach((rec) => doneListEl.appendChild(makeRow(rec.item, rec.i)));

    const total = todos.length;
    const dn = done.length;
    const ratio = total ? dn / total : 0;

    if (ringBar) ringBar.style.strokeDashoffset = String(RING_LEN * (1 - ratio));
    if (ringNum) ringNum.textContent = dn + '/' + total;

    const full = total > 0 && dn === total;
    if (ringEl) {
      ringEl.classList.toggle('is-full', full);
      if (full && lastDone !== dn) {
        ringEl.classList.remove('is-pop');
        void ringEl.offsetWidth;
        ringEl.classList.add('is-pop');
      }
    }
    lastDone = dn;

    if (subEl) {
      if (!total) subEl.textContent = '今天还空着，添一件小事吧';
      else if (full) subEl.textContent = '今天全都做完了，去歇会儿吧';
      else if (!dn) subEl.textContent = '一共 ' + total + ' 件，慢慢来';
      else subEl.textContent = '还剩 ' + (total - dn) + ' 件，已经做完 ' + dn + ' 件';
    }

    if (donedEl) donedEl.hidden = dn === 0;
    if (doneLabel) doneLabel.textContent = '已经做完 ' + dn + ' 件';
    if (doneToggle) doneToggle.setAttribute('aria-expanded', showDone ? 'true' : 'false');
    doneListEl.classList.toggle('is-open', showDone && dn > 0);

    syncToday(total, dn);
    ensureArchive(done.map((rec) => rec.item));
    paintStreak();
    if (histEl && histEl.classList.contains('is-open')) renderHistory();
  }

  renderTodos();

  if (doneToggle) {
    doneToggle.addEventListener('click', () => {
      showDone = !showDone;
      renderTodos();
    });
  }

  if (histToggle && histEl) {
    histToggle.addEventListener('click', () => {
      const open = !histEl.classList.contains('is-open');
      if (open) renderHistory();
      histEl.classList.add('is-open');
      if (!open) histEl.classList.remove('is-open');
      histToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      histToggle.textContent = open ? '收起' : '回看以前';
    });
  }

  if (formEl) {
    formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      addTodo(inputEl.value);
      inputEl.value = '';
      inputEl.focus();
    });
  }

  if (chipsEl) {
    chipsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-t]');
      if (!btn) return;
      addTodo(btn.getAttribute('data-t'));
    });
  }
})();
