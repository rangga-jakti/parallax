// PARALLAX: a spot-the-difference game about depth. Two panels render the
// same parametric scene; the ALTERED panel carries a set of mutations, one
// of which is a depth-diff: an element on the wrong depth layer that drifts
// against its twin as your cursor moves. The synchronized dual-reticle
// loupe magnifies both panels at the same scene coordinates, so you compare
// texture against texture instead of glancing back and forth.
//
// 12 levels across 4 biomes, 5 to 10 mutations each, timer, combo streaks,
// hint pulses, anti-brute-force miss penalties, keyboard reticle, and a
// procedural WebAudio score. No assets, no network, no libraries.

import { THEMES, MUTATIONS, mutationsFor, PANEL_W, PANEL_H } from './scenes.js';
import { unlockAudio, playFind, playMiss, playHint, playTick, playLevelClear, playGameOver, playClick } from './audio.js';

const W = 1280;
const H = 480;
const PANEL_Y = 56;
const LEFT_X = 16;
const RIGHT_X = 652;
const LOUPE_R = 74;
const LOUPE_ZOOM = 1.75;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const leftCanvas = document.createElement('canvas');
const rightCanvas = document.createElement('canvas');
leftCanvas.width = rightCanvas.width = PANEL_W;
leftCanvas.height = rightCanvas.height = PANEL_H;
const leftCtx = leftCanvas.getContext('2d');
const rightCtx = rightCanvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seedBase = Number(params.get('seed') || 7);
const shotMode = params.get('shot');

const LEVELS = [];
for (let i = 0; i < 12; i++) {
  LEVELS.push({
    theme: THEMES[i % 4],
    variant: (i / 4) | 0,
    count: Math.min(10, 5 + ((i / 2) | 0)),
    seconds: 105 - i * 4,
  });
}

const game = {
  screen: 'title', // title | play | clear | over | win
  levelIndex: 0,
  mutations: [],
  found: new Set(),
  score: 0,
  combo: 0,
  bestCombo: 0,
  mistakes: 0,
  hints: 3,
  timeLeft: 0,
  timeTotal: 0,
  elapsed: 0,
  mouse: { x: 940, y: 220, panel: 1, px: 288, py: 164, inside: false },
  reticle: { panel: 1, px: 306, py: 200 },
  usingKeyboard: false,
  loupeOn: true,
  particles: [],
  floaters: [],
  missMarks: [],
  hintPulse: null,
  shake: 0,
  cooldown: 0,
  lastTickSecond: -1,
  frozen: false,
  clearBonus: 0,
};

function currentLevel() {
  return LEVELS[game.levelIndex];
}

function startLevel(index, keepScore) {
  game.levelIndex = index;
  const level = currentLevel();
  game.mutations = mutationsFor(level.theme.key, level.count, seedBase + index * 17);
  game.found = new Set();
  game.combo = 0;
  game.mistakes = 0;
  game.hints = 3;
  game.timeLeft = level.seconds;
  game.timeTotal = level.seconds;
  game.elapsed = 0;
  game.particles = [];
  game.floaters = [];
  game.missMarks = [];
  game.hintPulse = null;
  game.cooldown = 0;
  game.lastTickSecond = -1;
  if (!keepScore) { game.score = 0; game.bestCombo = 0; }
  game.screen = 'play';
}

function remaining() {
  return game.mutations.length - game.found.size;
}

// The depth-diff drift: the original sits on its true layer, the altered
// copy rides a nearer layer and slides further with the cursor.
function depthShifts() {
  const focusX = game.usingKeyboard ? game.reticle.px : game.mouse.px;
  const parallax = Math.max(-1, Math.min(1, (focusX - PANEL_W / 2) / (PANEL_W / 2)));
  const depthActive = game.mutations.some((m) => m.kind === 'DEPTH_DIFF' && !game.found.has(m.id));
  return {
    original: parallax * 3,
    altered: parallax * (depthActive ? 15 : 3),
  };
}

function burst(x, y, colors, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 40,
      life: 0.7 + Math.random() * 0.5,
      age: 0,
      r: 2 + Math.random() * 3.4,
      color: colors[i % colors.length],
    });
  }
}

function addFloater(x, y, text, color, size) {
  game.floaters.push({ x, y, text, color, size, age: 0, life: 1.15 });
}

function markAt(panel, px, py) {
  if (game.screen !== 'play' || game.cooldown > 0) return;
  unlockAudio();
  const shifts = depthShifts();
  for (const m of game.mutations) {
    if (game.found.has(m.id)) continue;
    const cx = m.x + (m.kind === 'DEPTH_DIFF' ? (panel === 1 ? shifts.altered : shifts.original) : 0);
    const dist = Math.hypot(px - cx, py - m.y);
    if (dist <= m.r + 6) {
      game.found.add(m.id);
      game.combo += 1;
      game.bestCombo = Math.max(game.bestCombo, game.combo);
      const gained = 100 + game.combo * 25 + Math.round(game.timeLeft);
      game.score += gained;
      playFind(game.combo);
      const sx = (panel === 1 ? RIGHT_X : LEFT_X) + m.x;
      const sy = PANEL_Y + m.y;
      burst(sx, sy, ['#ffd98a', '#7df2ff', '#a8e063', '#ffb3d9'], 26, 150);
      addFloater(sx, sy - 34, `+${gained}`, '#ffd98a', 24);
      if (game.combo >= 3) addFloater(sx, sy - 60, `COMBO x${game.combo}`, '#7df2ff', 17);
      if (remaining() === 0) finishLevel();
      return;
    }
  }
  // Miss: anti-brute-force. Time penalty, combo reset, brief lockout.
  game.mistakes += 1;
  game.combo = 0;
  game.timeLeft = Math.max(0, game.timeLeft - 5);
  game.cooldown = 0.45;
  game.shake = 7;
  playMiss();
  const sx = (panel === 1 ? RIGHT_X : LEFT_X) + px;
  game.missMarks.push({ x: sx, y: PANEL_Y + py, age: 0 });
  addFloater(sx, PANEL_Y + py - 26, '-5s', '#ff7a7a', 20);
  if (game.timeLeft <= 0) gameOver();
}

function useHint() {
  if (game.screen !== 'play' || game.hints <= 0) return;
  const open = game.mutations.filter((m) => !game.found.has(m.id));
  if (!open.length) return;
  game.hints -= 1;
  game.score = Math.max(0, game.score - 150);
  const target = open[(Math.random() * open.length) | 0];
  game.hintPulse = { x: target.x, y: target.y, age: 0 };
  playHint();
}

function finishLevel() {
  game.clearBonus = Math.round(game.timeLeft) * 10 + game.hints * 100;
  game.score += game.clearBonus;
  playLevelClear();
  burst(W / 2, 200, ['#ffd98a', '#ff9d7a', '#7df2ff', '#a8e063'], 90, 260);
  game.screen = game.levelIndex >= LEVELS.length - 1 ? 'win' : 'clear';
}

function gameOver() {
  game.screen = 'over';
  playGameOver();
}

function nextLevel() {
  playClick();
  if (game.screen === 'clear') startLevel(game.levelIndex + 1, true);
  else startLevel(0, false);
}

// ---- input -------------------------------------------------------------------

function panelFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  const y = ((e.clientY - rect.top) / rect.height) * H;
  let panel = -1;
  let px = 0;
  if (x >= LEFT_X && x < LEFT_X + PANEL_W) { panel = 0; px = x - LEFT_X; }
  if (x >= RIGHT_X && x < RIGHT_X + PANEL_W) { panel = 1; px = x - RIGHT_X; }
  return { x, y, panel, px, py: y - PANEL_Y, inside: panel >= 0 && y >= PANEL_Y && y < PANEL_Y + PANEL_H };
}

canvas.addEventListener('mousemove', (e) => {
  const p = panelFromEvent(e);
  game.mouse = p;
  game.usingKeyboard = false;
  if (p.inside) game.reticle = { panel: p.panel, px: p.px, py: p.py };
});

canvas.addEventListener('click', (e) => {
  unlockAudio();
  const p = panelFromEvent(e);
  if (game.screen === 'title') { playClick(); startLevel(0, false); return; }
  if (game.screen === 'clear' || game.screen === 'over' || game.screen === 'win') { nextLevel(); return; }
  if (p.inside) markAt(p.panel, p.px, p.py);
});

window.addEventListener('keydown', (e) => {
  const step = e.shiftKey ? 26 : 11;
  const r = game.reticle;
  let handled = true;
  if (e.key === 'ArrowLeft') r.px = Math.max(8, r.px - step);
  else if (e.key === 'ArrowRight') r.px = Math.min(PANEL_W - 8, r.px + step);
  else if (e.key === 'ArrowUp') r.py = Math.max(8, r.py - step);
  else if (e.key === 'ArrowDown') r.py = Math.min(PANEL_H - 8, r.py + step);
  else if (e.key === 'Tab') r.panel = 1 - r.panel;
  else if (e.key === 'Enter' || e.key === ' ') {
    unlockAudio();
    if (game.screen === 'title') startLevel(0, false);
    else if (game.screen !== 'play') nextLevel();
    else markAt(r.panel, r.px, r.py);
  }
  else if (e.key === 'h' || e.key === 'H') useHint();
  else if (e.key === 'l' || e.key === 'L') game.loupeOn = !game.loupeOn;
  else if (e.key === 'r' || e.key === 'R') { if (game.screen !== 'title') startLevel(game.levelIndex, true); }
  else handled = false;
  if (handled) {
    e.preventDefault();
    game.usingKeyboard = true;
    game.mouse.inside = false;
  }
});

// ---- rendering -----------------------------------------------------------------

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

function drawPanelFrame(x, label, accent) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x - 3, PANEL_Y - 3, PANEL_W + 6, PANEL_H + 6, 12);
  ctx.stroke();
  ctx.restore();
  // label chip
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(label).width + 24;
  roundRectPath(ctx, x + 10, PANEL_Y + 10, w, 24, 12);
  ctx.fillStyle = 'rgba(10,12,26,0.82)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 10 + w / 2, PANEL_Y + 23);
}

function drawFoundMarkers(t) {
  for (const m of game.mutations) {
    if (!game.found.has(m.id)) continue;
    for (const baseX of [LEFT_X, RIGHT_X]) {
      const x = baseX + m.x;
      const y = PANEL_Y + m.y;
      const r = Math.max(24, m.r * 0.92) + Math.sin(t * 3 + m.x) * 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(8,10,20,0.75)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffcf4d';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r - 4.4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // check badge
      const bx = x + r * 0.72;
      const by = y - r * 0.72;
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#37a85e';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 4.4, by + 0.4);
      ctx.lineTo(bx - 1.2, by + 3.8);
      ctx.lineTo(bx + 4.8, by - 3.6);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
}

function drawHintPulse(t) {
  if (!game.hintPulse) return;
  const { x, y, age } = game.hintPulse;
  for (const baseX of [LEFT_X, RIGHT_X]) {
    for (let i = 0; i < 3; i++) {
      const f = ((age * 0.9 + i / 3) % 1);
      ctx.beginPath();
      ctx.arc(baseX + x, PANEL_Y + y, 14 + f * 58, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(125,242,255,${(0.85 * (1 - f)).toFixed(2)})`;
      ctx.lineWidth = 3.4;
      ctx.stroke();
    }
  }
}

function drawLoupe() {
  if (!game.loupeOn || game.screen !== 'play') return;
  const focus = game.usingKeyboard
    ? { panel: game.reticle.panel, px: game.reticle.px, py: game.reticle.py }
    : game.mouse;
  if (!game.usingKeyboard && !game.mouse.inside) return;
  const sources = [leftCanvas, rightCanvas];
  const bases = [LEFT_X, RIGHT_X];
  // ghost reticle first, then the active loupe on top
  for (const panel of [1 - focus.panel, focus.panel]) {
    const cx = bases[panel] + focus.px;
    const cy = PANEL_Y + focus.py;
    const active = panel === focus.panel;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, LOUPE_R, 0, Math.PI * 2);
    ctx.clip();
    const srcW = (LOUPE_R * 2) / LOUPE_ZOOM;
    ctx.drawImage(
      sources[panel],
      focus.px - srcW / 2, focus.py - srcW / 2, srcW, srcW,
      cx - LOUPE_R, cy - LOUPE_R, LOUPE_R * 2, LOUPE_R * 2,
    );
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, LOUPE_R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(8,10,20,0.8)';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, LOUPE_R, 0, Math.PI * 2);
    ctx.strokeStyle = active ? '#ffcf4d' : 'rgba(125,242,255,0.95)';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    // crosshair ticks
    ctx.strokeStyle = active ? 'rgba(255,207,77,0.95)' : 'rgba(125,242,255,0.9)';
    ctx.lineWidth = 2.4;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * (LOUPE_R - 14), cy + dy * (LOUPE_R - 14));
      ctx.lineTo(cx + dx * (LOUPE_R - 4), cy + dy * (LOUPE_R - 4));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#ffcf4d' : '#7df2ff';
    ctx.fill();
    // handle on the active loupe
    if (active) {
      ctx.strokeStyle = '#2a2138';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + LOUPE_R * 0.7, cy + LOUPE_R * 0.7);
      ctx.lineTo(cx + LOUPE_R * 1.06, cy + LOUPE_R * 1.06);
      ctx.stroke();
      ctx.strokeStyle = '#8c5a2e';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx + LOUPE_R * 0.72, cy + LOUPE_R * 0.72);
      ctx.lineTo(cx + LOUPE_R * 1.04, cy + LOUPE_R * 1.04);
      ctx.stroke();
    }
  }
}

function drawHud(t) {
  const level = currentLevel();
  ctx.textBaseline = 'middle';
  // wordmark
  ctx.textAlign = 'left';
  ctx.font = '900 27px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('PARALLAX', 16, 25);
  ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9db4d8';
  ctx.fillText(`LEVEL ${game.levelIndex + 1}/12 · ${level.theme.name.toUpperCase()}`, 196, 26);

  // the one number that matters, huge and central
  const cx = W / 2;
  roundRectPath(ctx, cx - 128, 4, 256, 44, 22);
  ctx.fillStyle = 'rgba(16,20,40,0.92)';
  ctx.fill();
  ctx.strokeStyle = '#ffcf4d';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 31px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffcf4d';
  ctx.fillText(String(remaining()), cx - 62, 27);
  ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('REMAINING', cx + 38, 27);
  // timer bar under the left panel label row, score and combo right
  const frac = Math.max(0, game.timeLeft / Math.max(1, game.timeTotal));
  roundRectPath(ctx, 796, 14, 190, 13, 6.5);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  roundRectPath(ctx, 796, 14, 190 * frac, 13, 6.5);
  ctx.fillStyle = frac < 0.22 ? (Math.sin(t * 9) > 0 ? '#ff5f5f' : '#ff9d7a') : '#37a85e';
  ctx.fill();
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.textAlign = 'left';
  const secs = Math.ceil(game.timeLeft);
  ctx.fillText(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 994, 21);

  ctx.textAlign = 'right';
  ctx.font = '900 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(game.score.toLocaleString('en-US'), 1264, 17);
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = game.combo >= 2 ? '#7df2ff' : '#9db4d8';
  const comboText = game.combo >= 2 ? `COMBO x${game.combo} · ` : '';
  ctx.fillText(`${comboText}HINTS ${'●'.repeat(game.hints)}${'○'.repeat(3 - game.hints)} · MISS ${game.mistakes}`, 1264, 38);

  // footer controls + level dots
  ctx.textAlign = 'left';
  ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#8fa5c8';
  ctx.fillText('Click a difference on either panel · the loupe mirrors both views', 16, 469);
  ctx.textAlign = 'right';
  ctx.fillText('Arrows + Enter · H hint · L loupe · R restart', 1264, 469);
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.arc(560 + i * 15, 469, 4, 0, Math.PI * 2);
    ctx.fillStyle = i < game.levelIndex ? '#37a85e' : i === game.levelIndex ? '#ffcf4d' : 'rgba(157,180,216,0.35)';
    ctx.fill();
  }
}

function drawOverlay(title, lines, accent) {
  ctx.fillStyle = 'rgba(8,10,22,0.62)';
  ctx.fillRect(0, PANEL_Y, W, PANEL_H);
  const bw = 560;
  const bh = 92 + lines.length * 30;
  const bx = (W - bw) / 2;
  const by = PANEL_Y + (PANEL_H - bh) / 2;
  roundRectPath(ctx, bx, by, bw, bh, 18);
  ctx.fillStyle = 'rgba(14,18,38,0.96)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(title, W / 2, by + 44);
  ctx.font = '600 16.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#c8d6f0';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, by + 88 + i * 30));
}

function render(t) {
  const level = currentLevel();
  const mutSet = new Set(game.mutations.map((m) => m.id));
  const shifts = depthShifts();
  level.theme.paint(leftCtx, new Set(), t, level.variant, shifts.original);
  level.theme.paint(rightCtx, mutSet, t, level.variant, shifts.altered);

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#141a33');
  bg.addColorStop(1, '#0b0e1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  ctx.drawImage(leftCanvas, LEFT_X, PANEL_Y);
  ctx.drawImage(rightCanvas, RIGHT_X, PANEL_Y);
  drawPanelFrame(LEFT_X, 'ORIGINAL', '#7df2ff');
  drawPanelFrame(RIGHT_X, 'ALTERED', '#ffcf4d');
  drawFoundMarkers(t);
  drawHintPulse(t);
  // miss marks
  for (const mark of game.missMarks) {
    const a = Math.max(0, 1 - mark.age / 0.8);
    ctx.strokeStyle = `rgba(255,95,95,${a.toFixed(2)})`;
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mark.x - 11, mark.y - 11);
    ctx.lineTo(mark.x + 11, mark.y + 11);
    ctx.moveTo(mark.x + 11, mark.y - 11);
    ctx.lineTo(mark.x - 11, mark.y + 11);
    ctx.stroke();
  }
  drawLoupe();
  // particles
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // floaters
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
    ctx.font = `900 ${f.size}px "Segoe UI", system-ui, sans-serif`;
    ctx.strokeStyle = 'rgba(8,10,20,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawHud(t);

  if (game.screen === 'title') {
    drawOverlay('PARALLAX', [
      'Two views. A handful of lies. One of them drifts.',
      'Click every difference on either panel before time runs out.',
      'The loupe mirrors both views at once. Watch the depth.',
      'Click or press Enter to play · 12 levels · 4 biomes',
    ], '#ffcf4d');
  } else if (game.screen === 'clear') {
    drawOverlay(`${level.theme.name} cleared`, [
      `Time and hint bonus +${game.clearBonus} · score ${game.score.toLocaleString('en-US')}`,
      `Best combo x${game.bestCombo} · mistakes ${game.mistakes}`,
      'Click or press Enter for the next level',
    ], '#37a85e');
  } else if (game.screen === 'over') {
    drawOverlay('Time up', [
      `${remaining()} difference${remaining() === 1 ? '' : 's'} stayed hidden in ${level.theme.name}.`,
      `Score ${game.score.toLocaleString('en-US')} · best combo x${game.bestCombo}`,
      'Click or press Enter to try the campaign again',
    ], '#ff5f5f');
  } else if (game.screen === 'win') {
    drawOverlay('Every lie found', [
      `Campaign complete · final score ${game.score.toLocaleString('en-US')}`,
      `Best combo x${game.bestCombo}`,
      'Click or press Enter to play again',
    ], '#ffcf4d');
  }
}

// ---- loop ----------------------------------------------------------------------

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (!game.frozen) {
    if (game.screen === 'play') {
      game.timeLeft -= dt;
      game.elapsed += dt;
      const secs = Math.ceil(game.timeLeft);
      if (secs <= 10 && secs >= 1 && secs !== game.lastTickSecond) {
        game.lastTickSecond = secs;
        playTick();
      }
      if (game.timeLeft <= 0) { game.timeLeft = 0; gameOver(); }
    }
    game.cooldown = Math.max(0, game.cooldown - dt);
    game.shake = Math.max(0, game.shake - dt * 26);
    if (game.hintPulse) {
      game.hintPulse.age += dt;
      if (game.hintPulse.age > 2.6) game.hintPulse = null;
    }
    for (const p of game.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
    }
    game.particles = game.particles.filter((p) => p.age < p.life);
    for (const f of game.floaters) { f.age += dt; f.y -= 34 * dt; }
    game.floaters = game.floaters.filter((f) => f.age < f.life);
    for (const m of game.missMarks) m.age += dt;
    game.missMarks = game.missMarks.filter((m) => m.age < 0.8);
  }
  render(game.frozen ? 2.4 : now / 1000);
  requestAnimationFrame(frame);
}

// ---- screenshot staging ----------------------------------------------------------
// ?shot=market|harbor|forest|oasis stages a deterministic mid-game frame
// through the same state a player reaches: some differences already ringed,
// several still hidden, the loupe resting on an unfound one.

function stageShot(name) {
  const stages = {
    market: { level: 0, found: 3, loupeOn: 'neon-sign', score: 2450, combo: 4, timeLeft: 47, hints: 2, mistakes: 1 },
    harbor: { level: 1, found: 2, loupeOn: 'dock-flag', score: 1180, combo: 2, timeLeft: 63, hints: 3, mistakes: 0 },
    forest: { level: 2, found: 4, loupeOn: 'owl', score: 3120, combo: 5, timeLeft: 38, hints: 1, mistakes: 2 },
    oasis: { level: 3, found: 3, loupeOn: 'camel', score: 1980, combo: 3, timeLeft: 54, hints: 2, mistakes: 1 },
  };
  const stage = stages[name] || stages.market;
  startLevel(stage.level, false);
  // widen the staged level so several differences stay unfound on camera,
  // and make sure the loupe rests on a real, still-hidden difference
  const level = currentLevel();
  const all = MUTATIONS[level.theme.key].map(([id, x, y, r, kind, label]) => ({ id, x, y, r, kind, label }));
  const loupeTarget = all.find((m) => m.id === stage.loupeOn) || all[0];
  const rest = mutationsFor(level.theme.key, 8, seedBase + stage.level * 17)
    .filter((m) => m.id !== loupeTarget.id);
  game.mutations = [loupeTarget, ...rest].slice(0, 8);
  const foundPool = game.mutations.filter((m) => m.id !== loupeTarget.id);
  game.found = new Set(foundPool.slice(0, stage.found).map((m) => m.id));
  game.score = stage.score;
  game.combo = stage.combo;
  game.bestCombo = stage.combo;
  game.timeLeft = stage.timeLeft;
  game.timeTotal = level.seconds;
  game.hints = stage.hints;
  game.mistakes = stage.mistakes;
  game.mouse = {
    x: RIGHT_X + loupeTarget.x,
    y: PANEL_Y + loupeTarget.y,
    panel: 1,
    px: loupeTarget.x,
    py: loupeTarget.y,
    inside: true,
  };
  game.reticle = { panel: 1, px: loupeTarget.x, py: loupeTarget.y };
  game.frozen = true;
  game.screen = 'play';
}

if (shotMode) stageShot(shotMode);
else { startLevel(0, false); game.screen = 'title'; }

// Paint one frame synchronously so the first paint is never blank.
render(2.4);
requestAnimationFrame(frame);
