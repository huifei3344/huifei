/* ==========================================================================
   惠儿的小窝 · 飘落特效（花瓣 / 落雪 / 关闭）
   纯 Canvas，不依赖任何图片或第三方库
   ========================================================================== */
(function () {
  'use strict';

  const canvas = document.getElementById('fx');
  const toggle = document.getElementById('fxToggle');
  const iconEl = document.getElementById('fxIcon');
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext('2d');
  const STORE_KEY = 'hr-fx-mode';
  const MODES = ['petal', 'snow', 'off'];
  const LABELS = { petal: '🌸', snow: '❄', off: '✦' };
  const PETAL_COLORS = ['#f8b8c6', '#f9cbb8', '#d9c9ef', '#bfe0d3', '#f8dfae'];

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let mode = 'petal';
  let w = 0;
  let h = 0;
  let parts = [];
  let raf = null;
  let last = 0;

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function saved() {
    try {
      const v = localStorage.getItem(STORE_KEY);
      return MODES.indexOf(v) >= 0 ? v : null;
    } catch (e) {
      return null;
    }
  }

  function remember(v) {
    try {
      localStorage.setItem(STORE_KEY, v);
    } catch (e) { /* 隐私模式忽略 */ }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function newPetal() {
    return {
      x: rand(-20, w + 20),
      y: rand(-h, -10),
      size: rand(7, 15),
      vy: rand(20, 46),
      vx: rand(-14, 14),
      rot: rand(0, Math.PI * 2),
      vr: rand(-1.3, 1.3),
      sway: rand(0, Math.PI * 2),
      swaySpeed: rand(0.5, 1.3),
      alpha: rand(0.5, 0.82),
      color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)]
    };
  }

  function newSnow() {
    const depth = rand(0.42, 1);
    return {
      x: rand(-30, w + 30),
      y: rand(-h, -10),
      depth: depth,
      size: (1.55 + depth * 4.3) * rand(0.84, 1.16),
      vy: (12 + depth * 52) * rand(0.85, 1.15),
      vx: rand(-18, 18),
      rot: 0,
      vr: 0,
      sway: rand(0, Math.PI * 2),
      swaySpeed: rand(0.4, 1.2),
      alpha: 0.4 + depth * 0.58
    };
  }

  /* 雪花画成一枚预渲染的小图：中间实心、外圈冷色光晕，
     在奶油色底上也有边界，比纯白圆点清楚得多 */
  let snowSprite = null;

  function makeSnowSprite() {
    const S = 72;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.34, 'rgba(255, 255, 255, .98)');
    grad.addColorStop(0.5, 'rgba(228, 240, 253, .82)');
    grad.addColorStop(0.72, 'rgba(190, 214, 242, .34)');
    grad.addColorStop(1, 'rgba(190, 214, 242, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
    snowSprite = c;
  }

  function build() {
    parts = [];
    const count = mode === 'snow'
      ? Math.round(Math.min(240, Math.max(80, w / 5.4)))
      : Math.round(Math.min(52, Math.max(14, w / 26)));

    for (let i = 0; i < count; i++) {
      const p = mode === 'snow' ? newSnow() : newPetal();
      p.y = rand(-h, h);
      parts.push(p);
    }
  }

  function petalPath(s) {
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.36);
    ctx.bezierCurveTo(s * 0.78, -s * 0.52, s * 0.52, s * 0.86, 0, s * 1.12);
    ctx.bezierCurveTo(-s * 0.52, s * 0.86, -s * 0.78, -s * 0.52, 0, -s * 1.36);
    ctx.closePath();
  }

  function frame(time) {
    const dt = Math.min((time - last) / 1000 || 0, 0.05);
    last = time;
    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];

      p.sway += p.swaySpeed * dt;
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(p.sway) * (mode === 'snow' ? 26 : 16)) * dt;

      if (p.y > h + 30 || p.x < -50 || p.x > w + 50) {
        const fresh = mode === 'snow' ? newSnow() : newPetal();
        for (const k in fresh) p[k] = fresh[k];
        p.y = -20;
        p.x = rand(-20, w + 20);
      }

      ctx.globalAlpha = p.alpha;

      if (mode === 'snow') {
        if (!snowSprite) makeSnowSprite();
        const r = p.size * 1.95;
        ctx.drawImage(snowSprite, p.x - r, p.y - r, r * 2, r * 2);
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.shadowColor = 'rgba(200, 150, 170, .28)';
        ctx.shadowBlur = 4;
        petalPath(p.size);
        ctx.fill();
        ctx.restore();
        p.rot += p.vr * dt;
      }
    }

    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (raf || mode === 'off') return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    ctx.clearRect(0, 0, w, h);
  }

  function apply() {
    if (iconEl) iconEl.textContent = LABELS[mode];
    if (toggle) {
      toggle.classList.toggle('is-off', mode === 'off');
      toggle.setAttribute('aria-label', mode === 'off' ? '特效已关闭，点击开启花瓣' : '切换飘落特效');
    }
    canvas.style.display = mode === 'off' ? 'none' : 'block';

    if (mode === 'off') {
      stop();
      return;
    }

    resize();
    build();
    stop();
    start();
  }

  function setMode(next) {
    if (next !== 'off') lastOn = next;
    mode = next;
    remember(mode);
    apply();
    document.dispatchEvent(new CustomEvent('hrfxchange'));
  }

  let lastOn = mode === 'off' ? 'petal' : mode;

  mode = saved() || (reduceMotion ? 'off' : 'petal');
  if (mode !== 'off') lastOn = mode;
  apply();

  /* 给状态条上的开关用 */
  window.HRfx = {
    get mode() { return mode; },
    get isOn() { return mode !== 'off'; },
    on() { setMode(lastOn); },
    off() { setMode('off'); },
    toggleOn() { setMode(mode === 'off' ? lastOn : 'off'); },
    switchMode() { setMode(mode === 'snow' ? 'petal' : 'snow'); }
  };
  document.dispatchEvent(new CustomEvent('hrfxchange'));

  if (toggle) {
    toggle.addEventListener('click', () => {
      const i = MODES.indexOf(mode);
      setMode(MODES[(i + 1) % MODES.length]);
    });
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (mode === 'off') return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      build();
    }, 180);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else start();
  });
})();
