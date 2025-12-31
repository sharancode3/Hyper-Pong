// Crazy Pong v2 — 50 levels, revives, themes, better wall bounces

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: true });

  // Bigger play area: same width, more height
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
  const overlayInner = document.getElementById('overlay-inner');
  const endTitleEl = document.getElementById('end-title');
  const finalScoreEl = document.getElementById('final-score');
  const restartBtn = document.getElementById('restart');
  const scoreEl = document.getElementById('score');
  const bandInner = document.getElementById('band-inner');
  const welcomeEl = document.getElementById('welcome');
  const bottomMsgEl = document.getElementById('bottom-msg');

  const coinsEl = document.getElementById('coins');
  const levelEl = document.getElementById('level');
  const multiplierEl = document.getElementById('multiplier');
  const revivesEl = document.getElementById('revives');

  // THEMES: press 1 / 2 / 3 to change
  const themes = [
    {
      name: 'Blood Neon',
      ballColor: '#ffb4c9',
      trailRGB: '255,80,120',
      paddleColor: '#ff3b7a',
      particleColor: 'rgba(255,80,120,0.95)'
    },
    {
      name: 'Cyber Aqua',
      ballColor: '#7efcff',
      trailRGB: '0,242,255',
      paddleColor: '#00f2ff',
      particleColor: 'rgba(0,220,255,0.95)'
    },
    {
      name: 'Toxic Lime',
      ballColor: '#c9ffb4',
      trailRGB: '180,255,80',
      paddleColor: '#9bff4a',
      particleColor: 'rgba(180,255,80,0.95)'
    }
  ];
  let currentThemeIndex = 0;
  const theme = () => themes[currentThemeIndex];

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

  const MAX_LEVEL = 50;
  const REVIVES_PER_LEVEL = 3;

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
  let level = 1;
  let maxUnlockedLevel = 1;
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
    "Break all bricks to unlock next level.",
    "You get 3 revives per level.",
    "Catch +B for multi-ball chaos.",
    "Press 1/2/3 to change ball & paddle colors.",
    "Complete levels without using revives for flex."
  ];
  let bottomMsgIndex = 0;
  let bottomMsgTimer = 0;

  // welcome fade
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

    // themes
    if (k === '1') setTheme(0);
    if (k === '2') setTheme(1);
    if (k === '3') setTheme(2);

    if (k === ' ' || e.code === 'Space') {
      if (!gameStarted) return;
      if (balls.some(b => b.attached)) {
        launchBalls();
      } else if (!running) {
        showLevelSelect();
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k.toLowerCase() === 'a') keys.left = false;
    if (k === 'ArrowRight' || k.toLowerCase() === 'd') keys.right = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    paddle.x = clamp(clientX - paddle.w / 2, 0, CANVAS_W - paddle.w);

    balls.forEach(b => {
      if (b.attached) {
        b.x = paddle.x + paddle.w / 2;
        b.y = paddle.y - b.r - 2;
      }
    });
  });

  canvas.addEventListener('click', () => {
    if (!gameStarted) return;
    if (balls.some(b => b.attached)) {
      launchBalls();
    } else if (!running) {
      showLevelSelect();
    }
  });

  restartBtn.addEventListener('click', () => {
    showLevelSelect();
  });

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function setTheme(idx) {
    if (idx < 0 || idx >= themes.length) return;
    currentThemeIndex = idx;
    if (bottomMsgEl) bottomMsgEl.textContent = `Theme: ${theme().name}`;
  }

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
    for (let i = 0; i < count; i++) {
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
    if (!bandInner) return;
    bandInner.style.transition = 'transform 220ms cubic-bezier(.2,.9,.2,1), filter 300ms';
    bandInner.style.transform = `translateX(-18%) scaleX(${1 + 0.07 * intensity})`;
    bandInner.style.filter = `blur(${10 + 6 * intensity}px) saturate(${1 + 0.18 * intensity})`;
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

  // LEVEL / BRICKS

  function initLevel() {
    bricks.length = 0;

    // more rows & "hard" bricks as level increases
    const rows = 3 + Math.floor((level - 1) / 2); // slowly grows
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

        // harder bricks on higher levels & top rows
        const baseHp = 1 + (level > 10 ? 1 : 0) + (level > 25 ? 1 : 0);
        const extraRowHp = r >= rows - 2 ? 0 : 1; // upper rows tougher
        const hp = Math.min(3, baseHp + extraRowHp);

        bricks.push({
          x,
          y,
          w: brickW,
          h: brickH,
          alive: true,
          hp
        });
      }
    }

    if (levelEl) levelEl.textContent = level;
  }

  function spawnDrop(x, y, type) {
    drops.push({
      x, y,
      r: 7,
      vy: 1.8,
      type
    });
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

    b.hp -= 1;
    if (b.hp <= 0) {
      b.alive = false;

      score += 12 * multiplier;
      updateScore();
      emitParticles(ball.x, ball.y, 14);
      pulseBottomBand(0.6);
      flashBandHue();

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

      const anyAlive = bricks.some(br => br.alive);
      if (!anyAlive) {
        levelComplete();
      }
    } else {
      // hit but brick still alive
      score += 4 * multiplier;
      updateScore();
      emitParticles(ball.x, ball.y, 8);
      pulseBottomBand(0.4);
    }
  }

  function levelComplete() {
    // unlock next level
    if (level < MAX_LEVEL && maxUnlockedLevel < level + 1) {
      maxUnlockedLevel = level + 1;
    }

    // move to next level or "win"
    if (level >= MAX_LEVEL) {
      running = false;
      overlay.classList.remove('hidden');
      endTitleEl.textContent = 'ALL LEVELS CLEARED!';
      finalScoreEl.textContent = 'Total Score: ' + score;
      restartBtn.textContent = 'Play Again From Any Level';
      return;
    }

    level += 1;
    revivesLeft = REVIVES_PER_LEVEL;
    updateRevives();

    // shrink paddle & speed up base ball
    paddle.w = Math.max(70, config.basePaddleWidth - (level - 1) * 1.2);
    paddle.x = clamp(paddle.x, 0, CANVAS_W - paddle.w);
    config.initialBallSpeed = 5 + (level - 1) * 0.12;

    balls = [createBall(true)];
    initLevel();
    emitParticles(CANVAS_W / 2, CANVAS_H / 2, 32);
    pulseBottomBand(1.4);
  }

  // UPDATE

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
        } else if (d.type === 'multiplier') {
          multiplier = 2;
          multiplierTimer = 10000;
          if (multiplierEl) {
            multiplierEl.textContent = 'x2';
            multiplierEl.classList.add('active');
          }
          flashBandHue();
          pulseBottomBand(1.0);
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

      // left/right walls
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
      // top wall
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

    // no balls left -> revive or game over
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

  // DRAW

  function draw() {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    const t = performance.now() * 0.002;

    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, '#050008');
    bg.addColorStop(1, '#0a0208');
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

    drawNeonBorders(t);

    // bricks (color by hp)
    for (const b of bricks) {
      if (!b.alive) continue;
      ctx.save();
      ctx.shadowBlur = 14;
      if (b.hp === 1) ctx.shadowColor = 'rgba(255,180,120,0.8)';
      else if (b.hp === 2) ctx.shadowColor = 'rgba(255,80,120,0.8)';
      else ctx.shadowColor = 'rgba(180,80,255,0.8)';

      if (b.hp === 1) ctx.fillStyle = 'rgba(255,200,120,0.96)';
      else if (b.hp === 2) ctx.fillStyle = 'rgba(255,80,120,0.96)';
      else ctx.fillStyle = 'rgba(200,90,255,0.96)';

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

    // paddle (uses theme color)
    ctx.save();
    ctx.shadowBlur = 20;
    ctx.shadowColor = 'rgba(255,60,120,0.7)';
    ctx.fillStyle = theme().paddleColor;
    roundRect(ctx, paddle.x, paddle.y, paddle.w, paddle.h, 8, true, false);
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, paddle.x + 6, paddle.y + 2, paddle.w - 12, paddle.h / 2, 6, true, false);

    // ball trails + balls
    for (const ball of balls) {
      for (let i = ball.trail.length - 1; i >= 0; i--) {
        const p = ball.trail[i];
        ctx.beginPath();
        ctx.globalAlpha = p.a * 0.6;
        ctx.arc(p.x, p.y, ball.r * (0.35 + i / ball.trail.length * 0.8), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${theme().trailRGB},${0.2 + 0.5 * p.a})`;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.beginPath();
      ctx.shadowBlur = 24;
      ctx.shadowColor = `rgba(${theme().trailRGB},0.85)`;
      ctx.fillStyle = theme().ballColor;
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

    // bottom glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createLinearGradient(0, CANVAS_H - 160, 0, CANVAS_H);
    glow.addColorStop(0, 'rgba(255,60,100,0.05)');
    glow.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, CANVAS_H - 160, CANVAS_W, 160);
    ctx.restore();
  }

  function drawNeonBorders(t) {
    const w = CANVAS_W, h = CANVAS_H, th = config.wallThickness;

    ctx.fillStyle = '#120006';
    ctx.fillRect(0, 0, w, th);
    ctx.fillRect(0, 0, th, h);
    ctx.fillRect(w - th, 0, th, h);
    ctx.fillRect(0, h - th, w, th);

    const g = ctx.createLinearGradient(0, 0, w, 0);
    const s = (Math.sin(t * 0.9) + 1) / 2;
    const mid = s;
    g.addColorStop(clamp01(mid - 0.25), 'rgba(255,40,90,0.1)');
    g.addColorStop(clamp01(mid - 0.08), 'rgba(255,80,120,0.22)');
    g.addColorStop(clamp01(mid), 'rgba(255,200,80,0.35)');
    g.addColorStop(clamp01(mid + 0.08), 'rgba(255,80,120,0.22)');
    g.addColorStop(clamp01(mid + 0.25), 'rgba(255,40,80,0.08)');

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, 3);
    ctx.fillRect(0, h - 3, w, 3);

    const sg = ctx.createLinearGradient(0, 0, 0, h);
    sg.addColorStop(0, 'rgba(255,60,120,0.1)');
    sg.addColorStop(0.5, 'rgba(255,200,80,0.16)');
    sg.addColorStop(1, 'rgba(255,60,120,0.1)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, 2, h);
    ctx.fillRect(w - 2, 0, 2, h);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,80,120,0.8)';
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

  // LOOP

  let last = performance.now();
  function loop(now) {
    const dt = now - last;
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
  }

  function updateCoins() {
    if (coinsEl) coinsEl.textContent = coins;
  }

  function updateRevives() {
    if (revivesEl) revivesEl.textContent = revivesLeft;
  }

  function gameOver() {
    running = false;
    overlay.classList.remove('hidden');
    endTitleEl.textContent = 'Game Over';
    finalScoreEl.textContent = `Level ${level} • Score: ${score}`;
    restartBtn.textContent = 'Choose Level & Retry';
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
  }

  // LEVEL SELECT OVERLAY

  function showLevelSelect() {
    running = false;
    overlay.classList.remove('hidden');
    endTitleEl.textContent = 'Crazy Pong';
    finalScoreEl.textContent = `Select Level (1 - ${MAX_LEVEL})`;
    restartBtn.style.display = 'none';

    const oldBtns = overlayInner.querySelectorAll('.level-btn');
    oldBtns.forEach(b => b.remove());

    for (let lvl = 1; lvl <= MAX_LEVEL; lvl++) {
      const btn = document.createElement('button');
      btn.className = 'level-btn';
      const locked = lvl > maxUnlockedLevel;
      btn.textContent = locked ? `Level ${lvl} — Locked` : `Level ${lvl}`;
      if (locked) {
        btn.disabled = true;
        btn.classList.add('locked');
      } else {
        btn.addEventListener('click', () => {
          restartBtn.style.display = '';
          overlay.classList.add('hidden');
          resetStateForLevel(lvl);
          if (!running) startGame();
          else {
            running = true;
            last = performance.now();
            requestAnimationFrame(loop);
          }
        });
      }
      overlayInner.appendChild(btn);
    }
  }

  // band hue
  let bandHue = 0;
  setInterval(() => {
    bandHue = (bandHue + 2) % 360;
    if (bandInner) {
      bandInner.style.filter = `blur(10px) saturate(1.1) hue-rotate(${bandHue}deg)`;
    }
  }, 1200);

  // start
  setTheme(0);
  showLevelSelect();

})();
