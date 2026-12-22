'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// Modified by Claude: COLORS is now the active skin palette (reassigned by applySkin)
let COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#7986cb', // J - indigo
  '#ffb74d', // L - orange
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

// Modified by Claude: visual skins (palette, background, grid and block renderer).
// Each skin's drawBlock(context, px, py, color, size) gets pixel coordinates;
// the global drawBlock() handles globalAlpha and save/restore around it.
function roundedRectPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

const SKINS = {
  retro: {
    label: 'Retro',
    colors: [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#7986cb', '#ffb74d'],
    background: '#1a1a25',
    grid: '#22222e',
    drawBlock(context, px, py, color, size) {
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      // highlight
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(px + 1, py + 1, size - 2, 4);
    },
  },
  neon: {
    label: 'Neón',
    colors: [null, '#00f0ff', '#fff200', '#ff00ff', '#39ff14', '#ff073a', '#4d4dff', '#ff9f00'],
    background: '#000000',
    grid: '#111122',
    drawBlock(context, px, py, color, size) {
      // glowing outline
      context.shadowColor = color;
      context.shadowBlur = size * 0.5;
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(px + 3, py + 3, size - 6, size - 6);
      context.shadowBlur = 0;
      context.shadowColor = 'transparent';
      // translucent core
      context.fillStyle = color;
      context.globalAlpha *= 0.25;
      context.fillRect(px + 4, py + 4, size - 8, size - 8);
    },
  },
  pastel: {
    label: 'Pastel',
    colors: [null, '#a8e6ef', '#fdf1a7', '#d7b8f3', '#b9e8c1', '#f7b5b5', '#b8c4f2', '#fcd3a5'],
    background: '#2b2a35',
    grid: '#35343f',
    drawBlock(context, px, py, color, size) {
      roundedRectPath(context, px + 2, py + 2, size - 4, size - 4, size * 0.25);
      context.fillStyle = color;
      context.fill();
      context.strokeStyle = 'rgba(255,255,255,0.45)';
      context.lineWidth = 1;
      context.stroke();
    },
  },
  pixel: {
    label: 'Pixel art',
    colors: [null, '#3cbcfc', '#f8b800', '#b53cfc', '#58d854', '#f83800', '#0058f8', '#fc7460'],
    background: '#101018',
    grid: '#1c1c28',
    drawBlock(context, px, py, color, size) {
      // 5x5 sub-pixel texture: light top/left edge, dark bottom/right edge
      const n = 5;
      const sub = size / n;
      context.fillStyle = color;
      context.fillRect(px, py, size, size);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          let shade = null;
          if (i === n - 1 || j === n - 1) shade = 'rgba(0,0,0,0.35)';
          else if (i === 0 || j === 0) shade = 'rgba(255,255,255,0.35)';
          else if (i === 1 && j === 1) shade = 'rgba(255,255,255,0.55)';
          else if ((i + j) % 2 === 0) shade = 'rgba(0,0,0,0.08)';
          if (shade) {
            context.fillStyle = shade;
            context.fillRect(px + Math.floor(j * sub), py + Math.floor(i * sub),
              Math.ceil(sub), Math.ceil(sub));
          }
        }
      }
    },
  },
};

const SKIN_STORAGE_KEY = 'tetris.skin';
let activeSkin = SKINS.retro; // a setting, not per-game state: NOT reset by init()

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const skinSelect = document.getElementById('skin-select'); // Modified by Claude: skin selector
// Modified by Claude: pause menu DOM references
const pauseMenu = document.getElementById('pause-menu');
const resumeBtn = document.getElementById('resume-btn');
const menuRestartBtn = document.getElementById('menu-restart-btn');
const toggleControlsBtn = document.getElementById('toggle-controls-btn');
const menuControls = document.getElementById('menu-controls');
const startLevelSelect = document.getElementById('start-level-select');

// Modified by Claude: DOM references for the start screen and high score table
const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const playBtn = document.getElementById('play-btn');
const recordsPanel = document.getElementById('records-panel');
const recordsBody = document.getElementById('records-body');
const recordsStats = document.getElementById('records-stats');
const clearRecordsBtn = document.getElementById('clear-records-btn');
const newRecordBox = document.getElementById('new-record');
const playerNameInput = document.getElementById('player-name');
const saveScoreBtn = document.getElementById('save-score-btn');
const saveMsg = document.getElementById('save-msg');

// Modified by Claude: high score storage settings
const HS_KEY = 'tetris.highscores';
const STATS_KEY = 'tetris.stats';
const HS_MAX = 5;
const HS_NAME_MAX = 12;
const HS_DEFAULT_NAME = 'Jugador';

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
// Modified by Claude: per-game base level (copied from startLevel in init so a mid-game change only applies to the next game)
let baseLevel;

// Modified by Claude: settings and input tracking, intentionally NOT reset by init()
let startLevel = 1;                 // starting level chosen in the pause menu
const heldKeys = new Set();         // keys currently held down
let suppressedKeys = new Set();     // keys held when the game resumed; ignored until their keyup

// Modified by Claude: single source for the fall speed formula
function speedForLevel(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}
// Modified by Claude: combo tracking and high score state (per game, reset in init)
let combo, maxCombo, scoreSaved;
// Modified by Claude: false until the first game starts, so input handlers don't touch undefined state
let started = false;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  // Modified by Claude: combo = consecutive locked pieces that clear at least one line
  if (cleared) {
    combo++;
    if (combo > maxCombo) maxCombo = combo;
  } else {
    combo = 0;
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    // Modified by Claude: never drop below the chosen starting level; speed via speedForLevel()
    level = Math.max(baseLevel, Math.floor(lines / 10) + 1);
    dropInterval = speedForLevel(level);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  dropAccum = 0; // Modified by Claude: give each new piece a full drop interval
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

// Modified by Claude: delegate block rendering to the active skin; save/restore
// guarantees globalAlpha, shadow and fill state never leak between blocks.
function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  context.save();
  context.globalAlpha = alpha ?? 1;
  activeSkin.drawBlock(context, x * size, y * size, COLORS[colorIndex], size);
  context.restore();
}

// Modified by Claude: paint the active skin's background on a canvas
function drawBackground(context, cvs) {
  context.fillStyle = activeSkin.background;
  context.fillRect(0, 0, cvs.width, cvs.height);
}

function drawGrid() {
  ctx.strokeStyle = activeSkin.grid; // Modified by Claude: grid color from skin
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground(ctx, canvas); // Modified by Claude: skin background
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  drawBackground(nextCtx, nextCanvas); // Modified by Claude: skin background
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

// Modified by Claude: high score storage helpers (localStorage may be missing, full or hold invalid JSON)
function readJSON(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    return false;
  }
}

function toCount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function sortRecords(list) {
  return list.sort((a, b) => b.score - a.score);
}

function loadHighscores() {
  const data = readJSON(HS_KEY);
  if (!Array.isArray(data)) return [];
  const list = data
    .filter(e => e && typeof e === 'object')
    .map(e => ({
      name: String(e.name ?? HS_DEFAULT_NAME).slice(0, HS_NAME_MAX) || HS_DEFAULT_NAME,
      score: toCount(e.score),
      lines: toCount(e.lines),
      maxCombo: toCount(e.maxCombo),
      date: typeof e.date === 'string' ? e.date : '',
    }));
  return sortRecords(list).slice(0, HS_MAX);
}

// Historic bests are tracked separately (every finished game updates them, even if it
// doesn't make the top 5) and combined with the max over the stored records.
function loadStats() {
  const data = readJSON(STATS_KEY);
  const stats = {
    bestCombo: toCount(data && data.bestCombo),
    maxLines: toCount(data && data.maxLines),
  };
  for (const r of loadHighscores()) {
    stats.bestCombo = Math.max(stats.bestCombo, r.maxCombo);
    stats.maxLines = Math.max(stats.maxLines, r.lines);
  }
  return stats;
}

function updateStats() {
  const stats = loadStats();
  writeJSON(STATS_KEY, {
    bestCombo: Math.max(stats.bestCombo, maxCombo),
    maxLines: Math.max(stats.maxLines, lines),
  });
}

function qualifiesForHighscore(value) {
  if (value <= 0) return false;
  const list = loadHighscores();
  return list.length < HS_MAX || value > list[list.length - 1].score;
}

function renderHighscores(highlightIndex = -1) {
  const list = loadHighscores();
  recordsBody.replaceChildren();
  if (!list.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'empty';
    td.textContent = 'Sin récords todavía';
    tr.appendChild(td);
    recordsBody.appendChild(tr);
  }
  list.forEach((r, i) => {
    const tr = document.createElement('tr');
    if (i === highlightIndex) tr.className = 'highlight';
    if (r.date) {
      const d = new Date(r.date);
      if (!isNaN(d)) tr.title = d.toLocaleString();
    }
    const cells = [i + 1, r.name, r.score.toLocaleString(), r.lines, r.maxCombo];
    cells.forEach((value, c) => {
      const td = document.createElement('td');
      if (c === 1) td.className = 'name';
      // textContent keeps player names from being interpreted as HTML
      td.textContent = value;
      tr.appendChild(td);
    });
    recordsBody.appendChild(tr);
  });
  const stats = loadStats();
  recordsStats.textContent = `Mejor combo: ${stats.bestCombo} · Máx. líneas: ${stats.maxLines}`;
}

function refreshNewRecordForm() {
  newRecordBox.hidden = !(gameOver && !scoreSaved && qualifiesForHighscore(score));
}

function saveHighscore() {
  if (!gameOver || scoreSaved || !qualifiesForHighscore(score)) return;
  scoreSaved = true;
  const name = playerNameInput.value.trim().slice(0, HS_NAME_MAX) || HS_DEFAULT_NAME;
  const entry = { name, score, lines, maxCombo, date: new Date().toISOString() };
  const list = sortRecords([...loadHighscores(), entry]).slice(0, HS_MAX);
  const index = list.indexOf(entry);
  const ok = writeJSON(HS_KEY, list);
  newRecordBox.hidden = true;
  playerNameInput.blur();
  saveMsg.textContent = ok ? 'Récord guardado.' : 'No se pudo guardar (almacenamiento no disponible).';
  saveMsg.hidden = false;
  renderHighscores(ok ? index : -1);
}

function clearHighscores() {
  if (!window.confirm('¿Borrar todos los récords?')) return;
  try {
    window.localStorage.removeItem(HS_KEY);
    window.localStorage.removeItem(STATS_KEY);
  } catch (err) {
    // storage unavailable: nothing to clear
  }
  renderHighscores();
  saveMsg.hidden = true;
  refreshNewRecordForm();
}

// Modified by Claude: shows the start screen (on page load)
function showStartScreen() {
  startScreen.hidden = false;
  gameScreen.hidden = true;
  recordsPanel.hidden = false;
  renderHighscores();
  overlay.classList.remove('hidden');
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  showOverlayMode('gameover'); // Modified by Claude: hide pause menu, show Game Over block
  // Modified by Claude: show the records table and, if the score qualifies, the name entry
  updateStats();
  startScreen.hidden = true;
  gameScreen.hidden = false;
  recordsPanel.hidden = false;
  saveMsg.hidden = true;
  renderHighscores();
  refreshNewRecordForm();
  overlay.classList.remove('hidden');
  if (!newRecordBox.hidden) {
    playerNameInput.focus();
    playerNameInput.select();
  }
}

// Modified by Claude: switch the shared #overlay between the Game Over block and the pause menu
function showOverlayMode(mode) {
  const isPause = mode === 'pause';
  pauseMenu.classList.toggle('hidden', !isPause);
  overlayScore.classList.toggle('hidden', isPause);
  restartBtn.classList.toggle('hidden', isPause);
  // Modified by Claude: pause shows only the title and the pause menu, not the
  // start screen, records table or name entry (Game Over sets those in endGame)
  if (isPause) {
    startScreen.hidden = true;
    gameScreen.hidden = false;
    recordsPanel.hidden = true;
    newRecordBox.hidden = true;
    saveMsg.hidden = true;
  }
}

// Modified by Claude: drop focus from overlay controls so Space/arrows don't re-trigger them
function blurOverlayFocus() {
  const el = document.activeElement;
  if (el && overlay.contains(el)) el.blur();
}

// Modified by Claude: collapse/expand the controls list inside the pause menu
function setMenuControlsExpanded(expanded) {
  menuControls.classList.toggle('hidden', !expanded);
  toggleControlsBtn.setAttribute('aria-expanded', String(expanded));
  toggleControlsBtn.textContent = expanded ? 'Ocultar controles' : 'Ver controles';
}

// Modified by Claude: pause now opens the full pause menu
function pauseGame() {
  paused = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'PAUSA';
  overlayScore.textContent = '';
  setMenuControlsExpanded(false);
  startLevelSelect.value = String(startLevel);
  showOverlayMode('pause');
  overlay.classList.remove('hidden');
}

// Modified by Claude: resume ignores keys already held until they are released
function resumeGame() {
  paused = false;
  overlay.classList.add('hidden');
  blurOverlayFocus();
  suppressedKeys = new Set(heldKeys);
  cancelAnimationFrame(animId);
  lastTime = performance.now();
  animId = requestAnimationFrame(loop);
}

function togglePause() {
  if (!started || gameOver) return; // Modified by Claude: ignore before the first game
  // Modified by Claude: delegate to pauseGame()/resumeGame()
  if (paused) resumeGame();
  else pauseGame();
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  // Modified by Claude: stop the loop once the game is over
  if (!gameOver) animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  // Modified by Claude: start at the chosen level, speed via speedForLevel()
  baseLevel = startLevel;
  level = baseLevel;
  paused = false;
  gameOver = false;
  dropInterval = speedForLevel(level);
  dropAccum = 0;
  // Modified by Claude: reset combo and high score state for the new game
  combo = 0;
  maxCombo = 0;
  scoreSaved = false;
  started = true;
  newRecordBox.hidden = true;
  saveMsg.hidden = true;
  playerNameInput.value = HS_DEFAULT_NAME;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  // Modified by Claude: reset overlay focus/input so held keys don't act on the new game
  blurOverlayFocus();
  suppressedKeys = new Set(heldKeys);
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

// Modified by Claude: skin selection, persisted in localStorage
function loadSkinName() {
  try {
    const saved = localStorage.getItem(SKIN_STORAGE_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(SKINS, saved)) return saved;
  } catch (err) { /* storage unavailable: use default */ }
  return 'retro';
}

function applySkin(name) {
  if (!Object.prototype.hasOwnProperty.call(SKINS, name)) name = 'retro';
  activeSkin = SKINS[name];
  COLORS = activeSkin.colors;
  skinSelect.value = name;
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, name);
  } catch (err) { /* storage unavailable: keep the choice in memory only */ }
  // Redraw now: the loop is stopped while paused or after game over
  if (board && current && next) {
    draw();
    drawNext();
  }
}

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value);
  skinSelect.blur(); // give arrow keys back to the game
});

applySkin(loadSkinName());

document.addEventListener('keydown', e => {
  // Modified by Claude: track held keys so keys held at resume time can be ignored
  heldKeys.add(e.code);
  const isPauseKey = e.code === 'KeyP' || e.code === 'Escape';
  // Modified by Claude: ignore keys typed into form controls; a focused select
  // (skin or start level) releases focus on P/Escape so the pause keys still work
  const tag = e.target && e.target.tagName;
  if (tag === 'SELECT' && isPauseKey) {
    e.target.blur();
  } else if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') {
    return;
  }
  if (!started) return; // Modified by Claude: ignore game keys before the first game
  // Modified by Claude: P/Escape toggle the pause menu, ignoring auto-repeat
  if (isPauseKey) {
    if (!e.repeat) togglePause();
    return;
  }
  // Modified by Claude: let the menu's own buttons handle their keys natively
  if (pauseMenu.contains(e.target) && e.target.matches('button')) return;
  if (suppressedKeys.has(e.code)) return;
  if (paused || gameOver) return;
  // Modified by Claude: keep arrow keys from scrolling the page
  if (e.code.startsWith('Arrow')) e.preventDefault();
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      if (!e.repeat) hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

// Modified by Claude: release tracking for held keys (and reset if the window loses focus)
document.addEventListener('keyup', e => {
  heldKeys.delete(e.code);
  suppressedKeys.delete(e.code);
});
window.addEventListener('blur', () => {
  heldKeys.clear();
  suppressedKeys.clear();
});

// Modified by Claude: pause menu controls
resumeBtn.addEventListener('click', () => {
  if (paused) resumeGame();
});
menuRestartBtn.addEventListener('click', init);
toggleControlsBtn.addEventListener('click', () => {
  setMenuControlsExpanded(menuControls.classList.contains('hidden'));
  toggleControlsBtn.blur();
});
startLevelSelect.addEventListener('change', () => {
  const lvl = parseInt(startLevelSelect.value, 10);
  if (lvl >= 1 && lvl <= 10) startLevel = lvl;
  startLevelSelect.blur();
});


// Modified by Claude: start screen and high score handlers; the game waits for "Jugar"
playBtn.addEventListener('click', init);
saveScoreBtn.addEventListener('click', saveHighscore);
playerNameInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    saveHighscore();
  }
});
clearRecordsBtn.addEventListener('click', clearHighscores);

showStartScreen();
