// levels.js – Level grid + Crazy Pong game (with hurdles & custom theme)

const MAX_LEVEL = 50;
const REVIVES_PER_LEVEL = 3;

// Game instance id (use query `?g=game-id`), allows multiple games in the same frontend
const GAME_ID = new URLSearchParams(location.search).get('g') || 'crazy-pong';
function sKey(k){ return `cp_${GAME_ID}_${k}`; }

/* ---------- LEVEL PANEL / GRID (LEFT SIDE) ---------- */

let lpPlayerName = localStorage.getItem(sKey('playerName')) || localStorage.getItem('cp_playerName') || 'Player';
let lpBestScore = parseInt(localStorage.getItem(sKey('bestScore') ) || localStorage.getItem('cp_bestScore') || '0', 10);
let lpMaxLevel = parseInt(localStorage.getItem(sKey('maxLevel') ) || localStorage.getItem('cp_maxLevel') || '1', 10);
let lpCurrentLevel = parseInt(localStorage.getItem(sKey('currentLevel') ) || localStorage.getItem('cp_currentLevel') || '1', 10);

if (lpMaxLevel < 1) lpMaxLevel = 1;
if (lpCurrentLevel < 1) lpCurrentLevel = 1;

const lpPlayerNameEl = document.getElementById('lp-player-name');
const lpBestScoreEl = document.getElementById('lp-best-score');
const lpMaxLevelEl = document.getElementById('lp-max-level');
const lpCurrentLevelEl = document.getElementById('lp-current-level');
const levelGridEl = document.getElementById('level-grid');

lpPlayerNameEl.textContent = lpPlayerName;
lpBestScoreEl.textContent = lpBestScore;
lpMaxLevelEl.textContent = lpMaxLevel;
lpCurrentLevelEl.textContent = lpCurrentLevel;

function buildLevelGrid() {
  levelGridEl.innerHTML = '';
  for (let lvl = 1; lvl <= MAX_LEVEL; lvl++) {
    const card = document.createElement('div');
    card.className = 'level-card';

    const unlocked = lvl <= lpMaxLevel;
    if (lvl === lpCurrentLevel) card.classList.add('current');
    if (unlocked) card.classList.add('unlocked');
    else card.classList.add('locked');

    const num = document.createElement('span');
    num.className = 'lvl-number';
    num.textContent = 'Lv ' + lvl;

    const status = document.createElement('span');
    status.className = 'lvl-status';
    status.textContent = unlocked ? (lvl === lpCurrentLevel ? 'Current' : 'Unlocked') : 'Locked';

    card.appendChild(num);
    card.appendChild(status);

    if (lvl === lpCurrentLevel) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = 'PLAY';
      card.appendChild(tag);
    }

      if (unlocked) {
        card.addEventListener('click', () => {
          lpCurrentLevel = lvl;
          try { localStorage.setItem(sKey('currentLevel'), String(lvl)); } catch(e) { localStorage.setItem('cp_currentLevel', String(lvl)); }
          lpCurrentLevelEl.textContent = lpCurrentLevel;
          buildLevelGrid();
          startGameAtLevel(lvl);
        });
      }

    levelGridEl.appendChild(card);
  }
}
buildLevelGrid();

/* ---------- GAME ENGINE (RIGHT SIDE) ---------- */

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: true });

  const CANVAS_W = 500;
  const CANVAS_H = 650;

  function setupCanvas() {
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = CANVAS_W * ratio;
    canvas.height = CANVAS_H * ratio;
    canvas.style.width = CANVAS_W + 'px';
    canvas.style.height = CANVAS_H + 'px';
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  setupCanvas();
  window.addEventListener('resize', setupCanvas);

  const overlay = document.getElementById('overlay');
  const endTitleEl = document.getElementById('end-title');
  const finalScoreEl = document.getElementById('final-score');
  const restartBtn = document.getElementById('restart');
  const backToLevelsBtn = document.getElementById('back-to-levels');
  const scoreEl = document.getElementById('score');
  const bandInner = document.getElementById('band-inner');
  const welcomeEl = document.getElementById('welcome');
  const bottomMsgEl = document.getElementById('bottom-msg');

  const coinsEl = document.getElementById('coins');
  const levelEl = document.getElementById('level');
  const multiplierEl = document.getElementById('multiplier');
  const revivesEl = document.getElementById('revives');

  // customizer DOM
  const ballColorInput = document.getElementById('ball-color-input');
  const paddleColorInput = document.getElementById('paddle-color-input');
  const bgTopColorInput = document.getElementById('bg-top-color-input');
  const bgBottomColorInput = document.getElementById('bg-bottom-color-input');
  const borderColorInput = document.getElementById('border-color-input');
  const effectModeSelect = document.getElementById('effect-mode');
  const applyThemeBtn = document.getElementById('apply-theme');
  const resetThemeBtn = document.getElementById('reset-theme');

  // Themes (presets + custom)
  const themes = [
    {
      name: 'Blood Neon',
      ballColor: '#ffb4c9',
      trailRGB: '255,80,120',
      paddleColor: '#ff3b7a',
      particleColor: 'rgba(255,80,120,0.95)',
      bgTop: '#050008',
      bgBottom: '#0a0208',
      borderBright: 'rgba(255,200,80,0.35)',
      borderDim: 'rgba(255,40,90,0.1)'
    },
    {
      name: 'Cyber Aqua',
      ballColor: '#7efcff',
      trailRGB: '0,242,255',
      paddleColor: '#00f2ff',
      particleColor: 'rgba(0,220,255,0.95)',
      bgTop: '#02101e',
      bgBottom: '#020a12',
      borderBright: 'rgba(0,242,255,0.35)',
      borderDim: 'rgba(0,140,255,0.12)'
    },
    {
      name: 'Toxic Lime',
      ballColor: '#c9ffb4',
      trailRGB: '180,255,80',
      paddleColor: '#9bff4a',
      particleColor: 'rgba(180,255,80,0.95)',
      bgTop: '#041303',
      bgBottom: '#020a02',
      borderBright: 'rgba(200,255,80,0.35)',
      borderDim: 'rgba(120,255,80,0.12)'
    }
  ];

  let currentThemeIndex = 0;
  let useCustomTheme = false;
  let customTheme = null;

  /* ---------- Audio Engine (no external assets, generated SFX) ---------- */
  const Audio = {
    ctx: null,
    master: null,
    enabled: (localStorage.getItem(sKey('audioOn')) || localStorage.getItem('cp_audioOn')) !== '0',
    init() {
      if (this.ctx) return;
      try {
        const C = window.AudioContext || window.webkitAudioContext;
        this.ctx = new C();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? 0.9 : 0;
        this.master.connect(this.ctx.destination);
      } catch (e) {
        this.ctx = null;
      }
    },
    toggle() {
      this.enabled = !this.enabled;
      try { localStorage.setItem(sKey('audioOn'), this.enabled ? '1' : '0'); } catch(e) { localStorage.setItem('cp_audioOn', this.enabled ? '1' : '0'); }
      if (!this.master) this.init();
      if (this.master) this.master.gain.setTargetAtTime(this.enabled ? 0.9 : 0, this.ctx.currentTime, 0.01);
    },
    // simple hit SFXs
    play(type) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      if (type === 'paddle') {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(420 + Math.random() * 40, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.14);
      } else if (type === 'brick') {
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o1.type = 'triangle'; o1.frequency.setValueAtTime(720 + Math.random() * 80, t);
        o2.type = 'sawtooth'; o2.frequency.setValueAtTime(260 + Math.random() * 40, t + 0.01);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        o1.connect(g); o2.connect(g); g.connect(this.master);
        o1.start(t); o2.start(t);
        o1.stop(t + 0.22); o2.stop(t + 0.22);
      } else if (type === 'pickup') {
        const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(880, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.14, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.18);
      } else if (type === 'lose') {
        const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(180, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.28);
      }
    }
  };

  // add small UI audio toggle button to the top of the UI area
  function ensureAudioToggleButton() {
    const ui = document.getElementById('ui');
    if (!ui) return;
    if (document.getElementById('audio-toggle')) return;
    const btn = document.createElement('button');
    btn.id = 'audio-toggle';
    btn.textContent = Audio.enabled ? '🔊' : '🔈';
    btn.title = 'Toggle audio (M)';
    btn.style.marginTop = '6px';
    btn.style.padding = '6px 8px';
    btn.style.borderRadius = '10px';
    btn.style.border = 'none';
    btn.style.cursor = 'pointer';
    btn.addEventListener('click', () => {
      Audio.toggle();
      btn.textContent = Audio.enabled ? '🔊' : '🔈';
    });
    ui.appendChild(btn);
  }
  ensureAudioToggleButton();

  // load saved custom theme
  const savedCustom = localStorage.getItem(sKey('customTheme')) || localStorage.getItem('cp_customTheme');
  const savedUseCustom = (localStorage.getItem(sKey('useCustom')) || localStorage.getItem('cp_useCustom')) === '1';
  if (savedCustom) {
    try {
      customTheme = JSON.parse(savedCustom);
      useCustomTheme = savedUseCustom;
    } catch {}
  }

  const theme = () => (useCustomTheme && customTheme) ? customTheme : themes[currentThemeIndex];

  // default values for inputs
  function syncInputsFromTheme(th) {
    if (!th) th = theme();
    if (ballColorInput) ballColorInput.value = th.ballColor;
    if (paddleColorInput) paddleColorInput.value = th.paddleColor;
    if (bgTopColorInput) bgTopColorInput.value = th.bgTop;
    if (bgBottomColorInput) bgBottomColorInput.value = th.bgBottom;
    if (borderColorInput) {
      // borderBright is rgba -> just pick a close hex
      borderColorInput.value = '#ffb347';
    }
  }
  syncInputsFromTheme(customTheme || themes[0]);

  // effect intensity
  let effectBoost = 1;
  const savedEffect = localStorage.getItem(sKey('effectMode')) || localStorage.getItem('cp_effectMode');
  if (savedEffect && effectModeSelect) {
    effectModeSelect.value = savedEffect;
    updateEffectBoost(savedEffect);
  }

  function updateEffectBoost(mode) {
    if (mode === 'soft') effectBoost = 0.6;
    else if (mode === 'crazy') effectBoost = 1.6;
    else effectBoost = 1;
  }

  if (effectModeSelect) {
    effectModeSelect.addEventListener('change', () => {
      const v = effectModeSelect.value;
      try { localStorage.setItem(sKey('effectMode'), v); } catch(e) { localStorage.setItem('cp_effectMode', v); }
      updateEffectBoost(v);
    });
  }

  function applyCustomThemeFromInputs() {
    if (!ballColorInput || !paddleColorInput || !bgTopColorInput || !bgBottomColorInput || !borderColorInput) return;

    const ball = ballColorInput.value || '#ffb4c9';
    const paddle = paddleColorInput.value || '#ff3b7a';
    const bgTop = bgTopColorInput.value || '#050008';
    const bgBottom = bgBottomColorInput.value || '#0a0208';
    const borderHex = borderColorInput.value || '#ffb347';

    // convert border hex to rgba-ish strings
    customTheme = {
      name: 'Custom',
      ballColor: ball,
      trailRGB: '255,255,255',
      paddleColor: paddle,
      particleColor: 'rgba(255,255,255,0.9)',
      bgTop,
      bgBottom,
      borderBright: hexToRgba(borderHex, 0.35),
      borderDim: hexToRgba(borderHex, 0.12)
    };
    useCustomTheme = true;
    try { localStorage.setItem(sKey('customTheme'), JSON.stringify(customTheme)); } catch(e) { localStorage.setItem('cp_customTheme', JSON.stringify(customTheme)); }
    try { localStorage.setItem(sKey('useCustom'), '1'); } catch(e) { localStorage.setItem('cp_useCustom', '1'); }

    if (bottomMsgEl) bottomMsgEl.textContent = 'Custom theme applied!';
  }

  function resetThemeToPreset() {
    useCustomTheme = false;
    try { localStorage.setItem(sKey('useCustom'), '0'); } catch(e) { localStorage.setItem('cp_useCustom', '0'); }
    customTheme = null;
    syncInputsFromTheme(themes[currentThemeIndex]);
    if (bottomMsgEl) bottomMsgEl.textContent = 'Preset theme active (use 1/2/3)';
  }

  if (applyThemeBtn) {
    applyThemeBtn.addEventListener('click', applyCustomThemeFromInputs);
  }
  if (resetThemeBtn) {
    resetThemeBtn.addEventListener('click', resetThemeToPreset);
  }

  function hexToRgba(hex, a) {
    let h = hex.replace('#', '');
    if (h.length === 3) {
      h = h.split('').map(ch => ch + ch).join('');
    }
    const r = parseInt(h.slice(0,2),16);
    const g = parseInt(h.slice(2,4),16);
    const b = parseInt(h.slice(4,6),16);
    return `rgba(${r},${g},${b},${a})`;
  }

  const config = {
    basePaddleWidth: 120,
    paddleHeight: 14,
    paddleYMargin: 10,
    ballRadius: 8,
    initialBallSpeed: 5,
    speedIncreaseOnHit: 0.18,
    wallThickness: 10,
    trailLength: 12,
    maxSpeed: 18,
    maxBalls: 4,
    minVerticalSpeed: 1.4
  };

  let paddle = {
    x: (CANVAS_W - config.basePaddleWidth) / 2,
    y: CANVAS_H - config.paddleYMargin - config.paddleHeight,
    w: config.basePaddleWidth,
    h: config.paddleHeight,
    speed: 8
  };

  let balls = [];
  function createBall(attached = true) {
    return {
      x: paddle.x + paddle.w / 2,
      y: paddle.y - config.ballRadius - 2,
      vx: 0,
      vy: 0,
      r: config.ballRadius,
      speed: config.initialBallSpeed,
      attached,
      trail: []
    };
  }

  let score = 0;
  let coins = 0;
  let level = lpCurrentLevel;
  let revivesLeft = REVIVES_PER_LEVEL;

  let running = false;
  let gameStarted = false;

  let bricks = [];
  const particles = [];
  const drops = [];

  let multiplier = 1;
  let multiplierTimer = 0;

  const keys = { left: false, right: false };

  const bottomMessages = [
    "Break all bricks to unlock the next level.",
    "You get 3 heart revives per level.",
    "Catch +B for multi-ball chaos.",
    "Press 1/2/3 for preset themes, or customize on the right.",
    "Complete levels without revives for bragging rights."
  ];
  let bottomMsgIndex = 0;
  let bottomMsgTimer = 0;

  setTimeout(() => {
    if (welcomeEl) {
      welcomeEl.classList.remove('pulse');
      welcomeEl.style.transition = 'opacity 0.8s ease, transform 0.8s ease';
      welcomeEl.style.opacity = '0.12';
      welcomeEl.style.transform = 'translateY(-4px) scale(0.98)';
    }
  }, 3800);

  // Controls
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k.toLowerCase() === 'a') keys.left = true;
    if (k === 'ArrowRight' || k.toLowerCase() === 'd') keys.right = true;

    if (k === '1') setThemeIndex(0);
    if (k === '2') setThemeIndex(1);
    if (k === '3') setThemeIndex(2);

    if (k === ' ' || e.code === 'Space') {
      if (!gameStarted) return;
      if (balls.some(b => b.attached)) {
        launchBalls();
      }
    }
    // toggle audio with M
    if (k.toLowerCase() === 'm') {
      Audio.toggle();
      const btn = document.getElementById('audio-toggle');
      if (btn) btn.textContent = Audio.enabled ? '🔊' : '🔈';
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k.toLowerCase() === 'a') keys.left = false;
    if (k === 'ArrowRight' || k.toLowerCase() === 'd') keys.right = false;
  });

  function setThemeIndex(idx) {
    if (idx < 0 || idx >= themes.length) return;
    currentThemeIndex = idx;
    useCustomTheme = false;
    try { localStorage.setItem(sKey('useCustom'), '0'); } catch(e) { localStorage.setItem('cp_useCustom', '0'); }
    syncInputsFromTheme(themes[currentThemeIndex]);
    if (bottomMsgEl) bottomMsgEl.textContent = `Preset theme: ${theme().name}`;
  }

  // pointer events (mouse/touch unified) for smoother mobile/desktop support
  function onPointerMove(clientX) {
    const rect = canvas.getBoundingClientRect();
    const cx = clientX - rect.left;
    paddle.x = clamp(cx - paddle.w / 2, 0, CANVAS_W - paddle.w);
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.attached) {
        b.x = paddle.x + paddle.w / 2;
        b.y = paddle.y - b.r - 2;
      }
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || e.pointerType === 'touch' || e.pointerType === 'pen') {
      onPointerMove(e.clientX);
    }
  }, { passive: true });

  canvas.addEventListener('pointerdown', (e) => {
    if (!gameStarted) return;
    if (balls.some(b => b.attached)) {
      launchBalls();
      Audio.play('paddle');
    }
  });

  // fallback for legacy touch
  canvas.addEventListener('touchmove', (e) => { if (e.touches && e.touches[0]) onPointerMove(e.touches[0].clientX); }, { passive: true });
  canvas.addEventListener('touchstart', (e) => { if (!gameStarted) return; if (balls.some(b => b.attached)) { launchBalls(); Audio.play('paddle'); } }, { passive: true });

  restartBtn.addEventListener('click', () => {
    startGameAtLevel(level);
  });
  backToLevelsBtn.addEventListener('click', () => {
    overlay.classList.add('hidden');
    running = false;
  });

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function launchBalls() {
    balls.forEach((b, i) => {
      if (!b.attached) return;
      b.attached = false;
      const spread = 0.25 + i * 0.08;
      const ang = Math.PI * (0.25 + spread * Math.random());
      b.speed = config.initialBallSpeed + 0.05 * (level - 1);
      b.vx = Math.cos(ang) * b.speed * (Math.random() < 0.5 ? -1 : 1);
      b.vy = -Math.abs(Math.sin(ang) * b.speed);
      ensureMinVertical(b);
    });
  }

  function emitParticles(x, y, count, color) {
    const col = color || theme().particleColor;
    // cap particles to avoid memory/perf spikes
    const maxParticles = 600;
    for (let i = 0; i < count; i++) {
      if (particles.length > maxParticles) break;
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 1.2) * 6,
        life: 35 + Math.random() * 30,
        size: 1 + Math.random() * 3,
        color: col
      });
    }
  }

  function pulseBottomBand(intensity = 1) {
    const actual = intensity * effectBoost;
    if (!bandInner) return;
    bandInner.style.transition = 'transform 220ms cubic-bezier(.2,.9,.2,1), filter 300ms';
    bandInner.style.transform = `translateX(-18%) scaleX(${1 + 0.07 * actual})`;
    bandInner.style.filter = `blur(${10 + 6 * actual}px) saturate(${1 + 0.18 * actual})`;
    clearTimeout(bandInner._pulseTO);
    bandInner._pulseTO = setTimeout(() => {
      bandInner.style.transform = 'translateX(-10%) scaleX(1)';
      bandInner.style.filter = 'blur(10px) saturate(1.1)';
    }, 220);
  }

  function flashBandHue() {
    if (!bandInner) return;
    bandInner.style.transition = 'filter 260ms ease';
    bandInner.style.filter = 'hue-rotate(-25deg) blur(14px) saturate(1.3)';
    clearTimeout(bandInner._hueTO);
    bandInner._hueTO = setTimeout(() => {
      bandInner.style.filter = 'blur(10px) saturate(1.1)';
    }, 260);
  }

  /* ------- LEVEL / BRICKS (with hurdles) ------- */

  function initLevel() {
    bricks.length = 0;

    const rows = 3 + Math.floor((level - 1) / 2);
    const cols = 8;
    const padding = 6;
    const brickH = 18;
    const usableWidth = CANVAS_W - 2 * config.wallThickness - padding * 2;
    const brickW = (usableWidth - padding * (cols - 1)) / cols;
    const offsetTop = 70;
    const offsetLeft = config.wallThickness + padding;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = offsetLeft + c * (brickW + padding);
        const y = offsetTop + r * (brickH + padding);

        const baseHp = 1 + (level > 10 ? 1 : 0) + (level > 25 ? 1 : 0);
        const extraRowHp = r >= rows - 2 ? 0 : 1;
        let hp = Math.min(3, baseHp + extraRowHp);

        // HURDLES: unbreakable metal bricks (start from level 5)
        let unbreakable = false;
        if (level >= 5) {
          const hurdleChance = Math.min(0.08 + level * 0.004, 0.35); // up to 35%
          if (Math.random() < hurdleChance && r !== rows - 1) {
            unbreakable = true;
            hp = 999;
          }
        }

        bricks.push({
          x,
          y,
          w: brickW,
          h: brickH,
          alive: true,
          hp,
          unbreakable
        });
      }
    }

    if (levelEl) levelEl.textContent = level;
    if (lpCurrentLevelEl) lpCurrentLevelEl.textContent = level;
  }

  function spawnDrop(x, y, type) {
    // limit active drops to avoid cluttering
    if (drops.length > 22) return;
    drops.push({ x, y, r: 7, vy: 1.8, type });
  }

  function handleBallBrickCollision(ball) {
    let hitIndex = -1;
    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i];
      if (!b.alive) continue;
      if (
        ball.x + ball.r > b.x &&
        ball.x - ball.r < b.x + b.w &&
        ball.y + ball.r > b.y &&
        ball.y - ball.r < b.y + b.h
      ) {
        hitIndex = i;
        break;
      }
    }
    if (hitIndex === -1) return;

    const b = bricks[hitIndex];

    const prevX = ball.x - ball.vx;
    const prevY = ball.y - ball.vy;
    const wasLeft = prevX <= b.x;
    const wasRight = prevX >= b.x + b.w;
    const wasAbove = prevY <= b.y;
    const wasBelow = prevY >= b.y + b.h;

    if ((wasLeft && !wasRight) || (wasRight && !wasLeft)) {
      ball.vx = -ball.vx;
    } else {
      ball.vy = -ball.vy;
    }

    ensureMinVertical(ball);

    // UNBREAKABLE hurdle: bounce only
    if (b.unbreakable) {
      score += 2 * multiplier;
      updateScore();
      emitParticles(ball.x, ball.y, 6, 'rgba(180,200,255,0.95)');
      pulseBottomBand(0.3);
      Audio.play('paddle');
      return;
    }

    // normal brick
    b.hp -= 1;
    if (b.hp <= 0) {
      b.alive = false;

      score += 12 * multiplier;
      updateScore();
      emitParticles(ball.x, ball.y, 14);
      pulseBottomBand(0.6);
      flashBandHue();
      Audio.play('brick');

      const roll = Math.random();
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      if (roll < 0.18) {
        spawnDrop(cx, cy, 'coin');
      } else if (roll < 0.24) {
        spawnDrop(cx, cy, 'multiplier');
      } else if (roll < 0.30) {
        spawnDrop(cx, cy, 'multiball');
      }

      // level complete when all breakable bricks are gone
      const anyBreakableAlive = bricks.some(br => br.alive && !br.unbreakable);
      if (!anyBreakableAlive) {
        levelComplete();
      }
    } else {
      score += 4 * multiplier;
      updateScore();
      emitParticles(ball.x, ball.y, 8);
      pulseBottomBand(0.4);
      Audio.play('paddle');
    }
  }

  function levelComplete() {
    // unlock next level
    const storedMax = parseInt(localStorage.getItem(sKey('maxLevel')) || localStorage.getItem('cp_maxLevel') || '1', 10);
    const newMax = Math.max(storedMax, Math.min(MAX_LEVEL, level + 1));
    try { localStorage.setItem(sKey('maxLevel'), String(newMax)); } catch(e) { localStorage.setItem('cp_maxLevel', String(newMax)); }
    lpMaxLevel = newMax;
    if (lpMaxLevelEl) lpMaxLevelEl.textContent = lpMaxLevel;
    buildLevelGrid();
    // if logged in, persist unlocked max level
    try { if (window.API) window.API.saveProfile({ maxLevel: newMax }).catch(()=>{}); } catch(e){}

    if (level >= MAX_LEVEL) {
      running = false;
      overlay.classList.remove('hidden');
      endTitleEl.textContent = 'ALL LEVELS CLEARED!';
      finalScoreEl.textContent = 'Total Score: ' + score;
      return;
    }

    level += 1;
    lpCurrentLevel = level;
    try { localStorage.setItem(sKey('currentLevel'), String(level)); } catch(e) { localStorage.setItem('cp_currentLevel', String(level)); }

    revivesLeft = REVIVES_PER_LEVEL;
    updateRevives();

    paddle.w = Math.max(70, config.basePaddleWidth - (level - 1) * 1.2);
    paddle.x = clamp(paddle.x, 0, CANVAS_W - paddle.w);
    config.initialBallSpeed = 5 + (level - 1) * 0.12;

    balls = [createBall(true)];
    initLevel();
    emitParticles(CANVAS_W / 2, CANVAS_H / 2, 32);
    pulseBottomBand(1.4);
    buildLevelGrid();
  }

  /* ------- UPDATE LOOP ------- */

  function update(delta) {
    if (!running) return;

    bottomMsgTimer += delta;
    if (bottomMsgTimer > 2600) {
      bottomMsgTimer = 0;
      bottomMsgIndex = (bottomMsgIndex + 1) % bottomMessages.length;
      if (bottomMsgEl) bottomMsgEl.textContent = bottomMessages[bottomMsgIndex];
    }

    if (keys.left) paddle.x -= paddle.speed;
    if (keys.right) paddle.x += paddle.speed;
    paddle.x = clamp(paddle.x, 0, CANVAS_W - paddle.w);

    if (multiplierTimer > 0) {
      multiplierTimer -= delta;
      if (multiplierTimer <= 0) {
        multiplierTimer = 0;
        multiplier = 1;
        if (multiplierEl) {
          multiplierEl.textContent = 'x1';
          multiplierEl.classList.remove('active');
        }
      }
    }

    // drops
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.y += d.vy;

      if (d.y - d.r > CANVAS_H) {
        drops.splice(i, 1);
        continue;
      }

      const hitPaddle =
        d.y + d.r >= paddle.y &&
        d.y - d.r <= paddle.y + paddle.h &&
        d.x + d.r >= paddle.x &&
        d.x - d.r <= paddle.x + paddle.w;

      if (hitPaddle) {
        if (d.type === 'coin') {
          coins += 1;
          updateCoins();
          pulseBottomBand(0.4);
          Audio.play('pickup');
        } else if (d.type === 'multiplier') {
          multiplier = 2;
          multiplierTimer = 10000;
          if (multiplierEl) {
            multiplierEl.textContent = 'x2';
            multiplierEl.classList.add('active');
          }
          flashBandHue();
          pulseBottomBand(1.0);
          Audio.play('pickup');
        } else if (d.type === 'multiball') {
          if (balls.length < config.maxBalls) {
            const base = balls[0] || createBall(false);
            const newBall = createBall(false);
            newBall.x = base.x;
            newBall.y = base.y;
            const angle = (Math.random() * 0.6 + 0.2) * Math.PI;
            const sp = Math.hypot(base.vx, base.vy) || config.initialBallSpeed;
            newBall.vx = Math.cos(angle) * sp * (Math.random() < 0.5 ? -1 : 1);
            newBall.vy = -Math.abs(Math.sin(angle) * sp);
            ensureMinVertical(newBall);
            balls.push(newBall);
          }
          emitParticles(d.x, d.y, 20, 'rgba(255,180,60,0.95)');
          pulseBottomBand(1.1);
          Audio.play('pickup');
        }
        drops.splice(i, 1);
      }
    }

    // balls
    for (let bi = balls.length - 1; bi >= 0; bi--) {
      const ball = balls[bi];

      if (ball.attached) {
        ball.x = paddle.x + paddle.w / 2;
        ball.y = paddle.y - ball.r - 2;
        continue;
      }

      ball.x += ball.vx;
      ball.y += ball.vy;

      ball.trail.unshift({ x: ball.x, y: ball.y, a: 1 });
      if (ball.trail.length > config.trailLength) ball.trail.pop();
      ball.trail.forEach((t, i) => t.a = 1 - i / config.trailLength);

      // walls
      if (ball.x - ball.r <= config.wallThickness) {
        ball.x = config.wallThickness + ball.r;
        ball.vx = -ball.vx;
        jitter(ball, 0.02);
        ensureMinVertical(ball);
        pulseBottomBand(0.06);
      }
      if (ball.x + ball.r >= CANVAS_W - config.wallThickness) {
        ball.x = CANVAS_W - config.wallThickness - ball.r;
        ball.vx = -ball.vx;
        jitter(ball, 0.02);
        ensureMinVertical(ball);
        pulseBottomBand(0.06);
      }
      if (ball.y - ball.r <= config.wallThickness) {
        ball.y = config.wallThickness + ball.r;
        ball.vy = -ball.vy;
        jitter(ball, 0.02);
        ensureMinVertical(ball);
        pulseBottomBand(0.06);
      }

      // paddle
      if (ball.y + ball.r >= paddle.y) {
        const withinX = ball.x >= paddle.x - ball.r && ball.x <= paddle.x + paddle.w + ball.r;
        const hittingFromTop = ball.vy > 0;
        if (withinX && hittingFromTop && (ball.y - ball.r) <= (paddle.y + paddle.h / 2)) {
          const hitPos = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
          const maxBounce = Math.PI * 0.45;
          const angle = hitPos * maxBounce;
          const baseSpeed = Math.hypot(ball.vx, ball.vy) + config.speedIncreaseOnHit;
          const speed = Math.min(config.maxSpeed, baseSpeed);
          ball.vx = Math.sin(angle) * speed;
          ball.vy = -Math.cos(angle) * speed;
          ball.speed = speed;
          ensureMinVertical(ball);

          score += 1 * multiplier;
          updateScore();
          emitParticles(ball.x, ball.y, 10);
          pulseBottomBand(1.0);
          flashBandHue();
        } else {
          if (ball.y - ball.r > CANVAS_H + 8) {
            balls.splice(bi, 1);
          }
        }
      }

      // bricks
      handleBallBrickCollision(ball);

      const curSp = Math.hypot(ball.vx, ball.vy);
      if (curSp > config.maxSpeed) {
        ball.vx = (ball.vx / curSp) * config.maxSpeed;
        ball.vy = (ball.vy / curSp) * config.maxSpeed;
      }
      ensureMinVertical(ball);
    }

    // no balls -> revive or game over
    if (balls.length === 0) {
      if (revivesLeft > 0) {
        revivesLeft--;
        updateRevives();
        balls = [createBall(true)];
        emitParticles(paddle.x + paddle.w / 2, paddle.y, 20, 'rgba(160,160,255,0.95)');
        pulseBottomBand(1.2);
      } else {
        gameOver();
      }
    }

    // particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.life -= 1;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function ensureMinVertical(ball) {
    const minV = config.minVerticalSpeed;
    if (Math.abs(ball.vy) < minV) {
      const sign = ball.vy >= 0 ? 1 : -1;
      ball.vy = (sign === 0 ? -1 : sign) * minV;
    }
  }

  function jitter(ball, a) {
    ball.vx += (Math.random() - 0.5) * a;
    ball.vy += (Math.random() - 0.5) * a;
  }

  /* ------- DRAW ------- */

  function draw() {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    const t = performance.now() * 0.002;
    const th = theme();

    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, th.bgTop);
    bg.addColorStop(1, th.bgBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const rg = ctx.createRadialGradient(
      90 + Math.sin(t * 0.9) * 40, 70 + Math.cos(t * 1.3) * 30, 20,
      CANVAS_W * 0.7 + Math.cos(t * 0.7) * 60, CANVAS_H * 0.7 + Math.sin(t * 0.5) * 40, 420
    );
    rg.addColorStop(0, 'rgba(255,60,60,0.06)');
    rg.addColorStop(1, 'rgba(0,0,0,0.15)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    drawNeonBorders(t, th);

    // bricks
    for (const b of bricks) {
      if (!b.alive) continue;
      ctx.save();
      ctx.shadowBlur = 14;

      if (b.unbreakable) {
        ctx.shadowColor = 'rgba(180,200,255,0.9)';
        ctx.fillStyle = 'rgba(140,160,210,0.98)';
      } else {
        if (b.hp === 1) ctx.shadowColor = 'rgba(255,180,120,0.8)';
        else if (b.hp === 2) ctx.shadowColor = 'rgba(255,80,120,0.8)';
        else ctx.shadowColor = 'rgba(180,80,255,0.8)';

        if (b.hp === 1) ctx.fillStyle = 'rgba(255,200,120,0.96)';
        else if (b.hp === 2) ctx.fillStyle = 'rgba(255,80,120,0.96)';
        else ctx.fillStyle = 'rgba(200,90,255,0.96)';
      }

      roundRect(ctx, b.x, b.y, b.w, b.h, 6, true, false);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, b.x + 3, b.y + 2, b.w - 6, b.h / 2.4, 4, true, false);
      ctx.restore();
    }

    // drops
    for (const d of drops) {
      ctx.save();
      ctx.beginPath();
      ctx.shadowBlur = 14;
      if (d.type === 'coin') {
        ctx.shadowColor = 'rgba(255,200,40,0.8)';
        ctx.fillStyle = '#ffcc44';
      } else if (d.type === 'multiplier') {
        ctx.shadowColor = 'rgba(255,90,200,0.8)';
        ctx.fillStyle = '#ff6ec7';
      } else {
        ctx.shadowColor = 'rgba(255,120,40,0.8)';
        ctx.fillStyle = '#ff8844';
      }
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.font = '10px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (d.type === 'coin') {
        ctx.fillText('C', d.x, d.y + 0.5);
      } else if (d.type === 'multiplier') {
        ctx.fillText('x2', d.x, d.y + 0.5);
      } else {
        ctx.fillText('+B', d.x, d.y + 0.5);
      }
      ctx.restore();
    }

    // paddle
    ctx.save();
    ctx.shadowBlur = 20;
    ctx.shadowColor = 'rgba(255,60,120,0.7)';
    ctx.fillStyle = th.paddleColor;
    roundRect(ctx, paddle.x, paddle.y, paddle.w, paddle.h, 8, true, false);
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, paddle.x + 6, paddle.y + 2, paddle.w - 12, paddle.h / 2, 6, true, false);

    // balls + trails
    for (const ball of balls) {
      for (let i = ball.trail.length - 1; i >= 0; i--) {
        const p = ball.trail[i];
        ctx.beginPath();
        ctx.globalAlpha = p.a * 0.6;
        ctx.arc(p.x, p.y, ball.r * (0.35 + i / ball.trail.length * 0.8), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${th.trailRGB},${0.2 + 0.5 * p.a})`;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.beginPath();
      ctx.shadowBlur = 24;
      ctx.shadowColor = `rgba(${th.trailRGB},0.85)`;
      ctx.fillStyle = th.ballColor;
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.arc(ball.x - ball.r * 0.28, ball.y - ball.r * 0.4, ball.r * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 70);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawNeonBorders(t, th) {
    const w = CANVAS_W, h = CANVAS_H, thk = config.wallThickness;

    ctx.fillStyle = '#120006';
    ctx.fillRect(0, 0, w, thk);
    ctx.fillRect(0, 0, thk, h);
    ctx.fillRect(w - thk, 0, thk, h);
    ctx.fillRect(0, h - thk, w, thk);

    const g = ctx.createLinearGradient(0, 0, w, 0);
    const s = (Math.sin(t * 0.9) + 1) / 2;
    const mid = s;
    g.addColorStop(Math.max(0, mid - 0.25), th.borderDim);
    g.addColorStop(Math.max(0, mid - 0.08), th.borderBright);
    g.addColorStop(mid, th.borderBright);
    g.addColorStop(Math.min(1, mid + 0.08), th.borderBright);
    g.addColorStop(Math.min(1, mid + 0.25), th.borderDim);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, 3);
    ctx.fillRect(0, h - 3, w, 3);

    const sg = ctx.createLinearGradient(0, 0, 0, h);
    sg.addColorStop(0, th.borderDim);
    sg.addColorStop(0.5, th.borderBright);
    sg.addColorStop(1, th.borderDim);
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, 2, h);
    ctx.fillRect(w - 2, 0, 2, h);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2;
    ctx.strokeStyle = th.borderBright;
    ctx.beginPath();
    const scanX = (Math.sin(t * 1.8) * 0.5 + 0.5) * w;
    ctx.moveTo(scanX - 18, 2); ctx.lineTo(scanX + 18, 2);
    ctx.stroke();
    const scanY = (Math.cos(t * 1.4) * 0.5 + 0.5) * h;
    ctx.beginPath(); ctx.moveTo(2, scanY - 12); ctx.lineTo(2, scanY + 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w - 2, (scanY * 0.6 + 60) % h); ctx.lineTo(w - 2, ((scanY * 0.6 + 60) % h) + 12); ctx.stroke();
    ctx.restore();
  }

  function clamp01(x) { return Math.max(0, Math.min(1, x)); }

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    if (typeof r === 'undefined') r = 5;
    const minr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + minr, y);
    ctx.arcTo(x + w, y, x + w, y + h, minr);
    ctx.arcTo(x + w, y + h, x, y + h, minr);
    ctx.arcTo(x, y + h, x, y, minr);
    ctx.arcTo(x, y, x + w, y, minr);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  /* ------- LOOP / SCORE / HEARTS ------- */

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(now - last, 40); // clamp dt to avoid huge jumps on tab switch
    last = now;
    update(dt);
    draw();
    if (running) requestAnimationFrame(loop);
  }

  function updateScore() {
    scoreEl.textContent = score;
    scoreEl.style.transform = 'scale(1.08)';
    scoreEl.style.transition = 'transform 160ms ease';
    clearTimeout(scoreEl._to);
    scoreEl._to = setTimeout(() => scoreEl.style.transform = 'scale(1)', 160);

    const storedBest = parseInt(localStorage.getItem(sKey('bestScore')) || localStorage.getItem('cp_bestScore') || '0', 10);
    if (score > storedBest) {
      try { localStorage.setItem(sKey('bestScore'), String(score)); } catch(e) { localStorage.setItem('cp_bestScore', String(score)); }
      lpBestScore = score;
      if (lpBestScoreEl) lpBestScoreEl.textContent = lpBestScore;
      // if logged in, save best score to server
      try { if (window.API) window.API.saveProfile({ bestScore: score }).catch(()=>{}); } catch(e){}
    }
  }

  function updateCoins() {
    if (coinsEl) coinsEl.textContent = coins;
  }

  function updateRevives() {
    if (!revivesEl) return;
    const full = '❤'.repeat(revivesLeft);
    const empty = '♡'.repeat(REVIVES_PER_LEVEL - revivesLeft);
    revivesEl.textContent = full + empty;
  }

  function gameOver() {
    running = false;
    overlay.classList.remove('hidden');
    endTitleEl.textContent = 'Game Over';
    finalScoreEl.textContent = `Level ${level} • Score: ${score}`;
    pulseBottomBand(1.6);
  }

  function startGame() {
    gameStarted = true;
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }

  function resetStateForLevel(targetLevel) {
    level = targetLevel;
    score = 0;
    coins = 0;
    multiplier = 1;
    multiplierTimer = 0;
    drops.length = 0;
    particles.length = 0;
    bricks.length = 0;

    revivesLeft = REVIVES_PER_LEVEL;
    updateRevives();

    paddle.w = Math.max(70, config.basePaddleWidth - (level - 1) * 1.2);
    paddle.x = (CANVAS_W - paddle.w) / 2;
    paddle.y = CANVAS_H - config.paddleYMargin - paddle.h;

    config.initialBallSpeed = 5 + (level - 1) * 0.12;

    balls = [createBall(true)];

    updateScore();
    updateCoins();
    if (multiplierEl) {
      multiplierEl.textContent = 'x1';
      multiplierEl.classList.remove('active');
    }

    initLevel();
    overlay.classList.add('hidden');
  }

  // expose to level grid
  window.startGameAtLevel = function(lvl) {
    resetStateForLevel(lvl);
    if (!running) startGame();
  };

  // band hue loop
  let bandHue = 0;
  setInterval(() => {
    bandHue = (bandHue + 2) % 360;
    if (bandInner) {
      bandInner.style.filter = `blur(10px) saturate(1.1) hue-rotate(${bandHue}deg)`;
    }
  }, 1200);

  // initial setup
  updateRevives();
  if (!customTheme) syncInputsFromTheme(themes[currentThemeIndex]);
  resetStateForLevel(lpCurrentLevel);
  startGame();

})();
