// Steady Surgeon - original Operation-style game. MIT licensed.
(() => {
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  const $ = id => document.getElementById(id);
  const W = cv.width, H = cv.height;

  // Items: emoji, start position, waypoints to the tray slot.
  const TEMPLATES = [
    { e: '🦴', start: [150, 190], way: [[260, 150], [380, 230], [520, 160]] },
    { e: '🔩', start: [170, 400], way: [[280, 470], [420, 400], [540, 470]] },
    { e: '🍬', start: [330, 330], way: [[430, 300], [500, 340], [560, 300]] },
    { e: '🪙', start: [230, 290], way: [[300, 230], [340, 180], [470, 110]] },
    { e: '🔑', start: [450, 450], way: [[500, 410], [560, 440], [600, 510]] },
  ];
  const TRAY_X = 760;

  let st, items, held, lives, score, level, flash = 0, shake = 0, running = false;
  const mouse = { x: 0, y: 0 };

  function width() { return Math.max(30, 64 - (level - 1) * 7); }

  function buildItems() {
    items = TEMPLATES.map((t, i) => ({
      e: t.e, pos: [...t.start], start: [...t.start],
      path: [t.start, ...t.way, [TRAY_X, 120 + i * 90]],
      done: false,
    }));
  }

  function distSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy || 1;
    let t = ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a[0] + t * dx), p.y - (a[1] + t * dy));
  }
  function distPath(p, path) {
    let m = 1e9;
    for (let i = 0; i < path.length - 1; i++) m = Math.min(m, distSeg(p, path[i], path[i + 1]));
    return m;
  }

  // Sound (WebAudio, no assets)
  let ac;
  function beep(freq, dur, type = 'square', vol = .15) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq; g.gain.value = vol;
      o.connect(g); g.connect(ac.destination); o.start();
      g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + dur);
      o.stop(ac.currentTime + dur);
    } catch (e) {}
  }

  function hud() {
    $('lvl').textContent = level; $('score').textContent = score;
    $('lives').textContent = '❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(Math.max(0, 3 - lives));
  }

  function fail() {
    lives--; flash = 1; shake = 12; beep(120, .5, 'sawtooth', .25);
    if (held) { held.pos = [...held.start]; held = null; }
    hud();
    if (lives <= 0) end(false);
  }

  function end(win) {
    running = false;
    $('ot').textContent = win ? '🎉 Operation complete!' : '💀 Patient lost';
    $('om').textContent = win ? `Level ${level} cleared. Score ${score}. Next level has narrower channels.` : `Final score ${score}.`;
    $('go').textContent = win ? 'Next Level' : 'Try Again';
    $('overlay').classList.remove('hide');
    if (win) { level++; beep(660, .15, 'triangle'); setTimeout(() => beep(880, .25, 'triangle'), 150); }
    else { level = 1; score = 0; }
  }

  function start() {
    lives = 3; buildItems(); held = null; flash = 0; shake = 0;
    running = true; $('overlay').classList.add('hide'); hud();
  }
  $('go').onclick = start;
  score = 0; level = 1; lives = 3; buildItems(); hud();

  function pos(e) {
    const r = cv.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * W / r.width;
    mouse.y = (e.clientY - r.top) * H / r.height;
  }
  cv.addEventListener('pointerdown', e => {
    pos(e); if (!running) return;
    cv.setPointerCapture(e.pointerId);
    for (const it of items) if (!it.done && Math.hypot(mouse.x - it.pos[0], mouse.y - it.pos[1]) < 28) { held = it; beep(500, .06, 'triangle'); break; }
  });
  cv.addEventListener('pointermove', e => {
    pos(e); if (!running || !held) return;
    held.pos = [mouse.x, mouse.y];
    if (distPath(mouse, held.path) > width() / 2) return fail();
    const end_ = held.path[held.path.length - 1];
    if (Math.hypot(mouse.x - end_[0], mouse.y - end_[1]) < 26) {
      held.done = true; held.pos = [...end_]; held = null; score += 100 * level; beep(880, .12, 'triangle'); hud();
      if (items.every(i => i.done)) end(true);
    }
  });
  cv.addEventListener('pointerup', () => { if (held) { held.pos = [...held.start]; held = null; } });

  function draw() {
    ctx.save();
    if (shake > 0) { ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= .9; }
    ctx.fillStyle = '#cfe8f3'; ctx.fillRect(0, 0, W, H);
    // patient body
    ctx.fillStyle = '#f4c9a8'; ctx.strokeStyle = '#c99a78'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.roundRect(60, 60, 560, 490, 120); ctx.fill(); ctx.stroke();
    // channels
    const w = width();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const it of items) {
      ctx.beginPath(); it.path.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.strokeStyle = '#8a1c2b'; ctx.lineWidth = w + 8; ctx.stroke();
      ctx.strokeStyle = '#e0607a'; ctx.lineWidth = w; ctx.stroke();
    }
    // tray
    ctx.fillStyle = '#b8c4cf'; ctx.beginPath(); ctx.roundRect(TRAY_X - 40, 70, 150, 480, 16); ctx.fill();
    ctx.fillStyle = '#12213a'; ctx.font = '16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('TRAY', TRAY_X + 35, 100 - 10 + 0);
    // items
    ctx.font = '34px system-ui'; ctx.textBaseline = 'middle';
    for (const it of items) ctx.fillText(it.e, it.pos[0], it.pos[1]);
    // red nose alarm
    ctx.fillStyle = `rgba(230,40,60,${.25 + flash * .75})`;
    ctx.beginPath(); ctx.arc(80, 40, 18, 0, 7); ctx.fill();
    flash *= .93;
    if (flash > .3) { ctx.fillStyle = `rgba(255,0,0,${flash * .25})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    requestAnimationFrame(draw);
  }
  draw();
})();
