import './footer-game.css';
import pilotUrl from './assets/game/pilot.png';
import pipeUrl from './assets/game/pipe.png';

const footer = document.getElementById('footer-game');
const stage = footer.querySelector('.flight-stage');
const canvas = stage.querySelector('canvas');
const ctx = canvas.getContext('2d');
const startButton = footer.querySelector('.flight-start');
const countdownText = footer.querySelector('.flight-countdown');
const flyButton = stage.querySelector('.flight-input');
const resetButton = stage.querySelector('.flight-reset');
const scoreText = footer.querySelector('[data-flight-score]');
const result = footer.querySelector('.flight-result');
const replayButton = result.querySelector('.flight-replay');
const lastScore = result.querySelector('.flight-last');
const status = footer.querySelector('[data-flight-status]');
const pilot = new Image();
const pipe = new Image();
const bestKey = 'lit-energy.flight.best';
const portraitLayout = window.matchMedia('(max-width: 1023px) and (orientation: portrait)');
let playerX = 0.2266;
const gravity = 1.12;
const lift = -0.43;
const desktopScrollSpeed = 0.167;
const secondsBetweenPortraitPipes = 1.6;
const countdownSeconds = 3;
const startLabelSeconds = 0.5;

let phase = 'idle';
let round = 0;
let best = 0;
let score = 0;
let y = 0.5;
let velocity = 0;
let pipes = [];
let width = 0;
let height = 0;
let spriteUnit = 0;
let pipeUnit = 0;
let gapHeight = 0;
let spacing = 0;
let scrollSpeed = desktopScrollSpeed;
let flightTempo = 1;
let countdown = 0;
let visible = false;
let frame = 0;
let lastTime;
let artworkReady;
let decoded = false;

function loadArtwork() {
  if (!artworkReady) {
    pilot.src = pilotUrl;
    pipe.src = pipeUrl;
    artworkReady = Promise.all([pilot.decode(), pipe.decode()]).then(() => {
      decoded = true;
    }).catch(error => {
      artworkReady = undefined;
      throw error;
    });
  }
  return artworkReady;
}

function changePhase(next) {
  phase = next;
  footer.dataset.phase = next;
  startButton.hidden = next !== 'idle';
  countdownText.hidden = next !== 'countdown';
  countdownText.style.removeProperty('--progress');
  flyButton.hidden = next !== 'playing';
  resetButton.disabled = next !== 'playing' && !(next === 'idle' && visible);
  if (next !== 'result' && result.open) result.close();
}

function resize() {
  width = stage.clientWidth;
  height = stage.clientHeight;
  if (!width || !height) return;
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  const compact = portraitLayout.matches;
  if (compact) {
    const phone = width <= 600;
    const unit = width / (phone ? 360 : 768);
    playerX = .5;
    spriteUnit = Math.min((phone ? 144 : 300) * unit / 270, height / 900);
    pipeUnit = (phone ? 92 : 160) * unit / 192;
    gapHeight = Math.max(height * .39, 290 * spriteUnit);
    spacing = phone ? 252 / 360 : 500 / 768;
    scrollSpeed = spacing / secondsBetweenPortraitPipes;
    flightTempo = 1.2;
  } else {
    playerX = .2266;
    spriteUnit = Math.min(height / 1072, width / 1540);
    pipeUnit = spriteUnit;
    gapHeight = .26 * height + 154 * spriteUnit;
    spacing = Math.max(.267, Math.min(.53, .47 * height / width));
    scrollSpeed = desktopScrollSpeed;
    flightTempo = 1;
  }
  paint();
}

// Anchor the open end at the gap. Extend the straight shaft on tall phone screens.
function drawPipe(x, lip, upper) {
  const w = 192 * pipeUnit;
  const h = w * pipe.naturalHeight / pipe.naturalWidth;
  const length = upper ? lip : height - lip;
  ctx.save();
  ctx.translate(x, lip);
  if (upper) ctx.scale(1, -1);
  if (length > h) {
    ctx.drawImage(pipe, 0, pipe.naturalHeight - 2, pipe.naturalWidth, 2, 0, h - 1, w, length - h + 2);
  }
  ctx.drawImage(pipe, 0, 0, w, h);
  ctx.restore();
}

function paint() {
  ctx.clearRect(0, 0, width, height);
  if (phase !== 'playing' && phase !== 'result') return;
  for (const obstacle of pipes) {
    const center = obstacle.gap * height;
    drawPipe(obstacle.x * width, center - gapHeight / 2, true);
    drawPipe(obstacle.x * width, center + gapHeight / 2, false);
  }
  ctx.drawImage(pilot, playerX * width - 135 * spriteUnit, y * height - 140 * spriteUnit, 270 * spriteUnit, 280 * spriteUnit);
}

function stopClock() {
  cancelAnimationFrame(frame);
  frame = 0;
  lastTime = undefined;
}

function schedule() {
  if (decoded && visible && !document.hidden && !frame && (phase === 'countdown' || phase === 'playing')) {
    frame = requestAnimationFrame(tick);
  }
}

async function begin() {
  const attempt = ++round;
  stopClock();
  score = 0;
  y = 0.5;
  velocity = -0.20;
  countdown = 0;
  countdownText.textContent = String(countdownSeconds);
  pipes = [];
  scoreText.textContent = '0';
  footer.dataset.scene = !portraitLayout.matches && round % 2 ? 'interior' : 'sky';
  changePhase('countdown');
  paint();
  status.textContent = 'Полёт начнётся через три секунды.';
  try {
    await loadArtwork();
  } catch {
    if (attempt === round && phase === 'countdown') {
      idle();
      status.textContent = 'Графика не загрузилась. Попробуйте начать ещё раз.';
    }
    return;
  }
  if (attempt === round && phase === 'countdown') schedule();
}

function idle() {
  stopClock();
  changePhase('idle');
  scoreText.textContent = '0';
  paint();
  status.textContent = '';
}

function finish() {
  const focusGame = document.activeElement === flyButton || document.activeElement === footer;
  stopClock();
  changePhase('result');
  try {
    best = Math.max(best, Number(localStorage.getItem(bestKey)) || 0, score);
    localStorage.setItem(bestKey, String(best));
  } catch {
    best = Math.max(best, score);
  }
  result.querySelector('[data-flight-best]').textContent = String(best);
  lastScore.textContent = 'За этот полёт: ' + score;
  lastScore.hidden = score === best;
  status.textContent = 'Полёт окончен. Счёт ' + score + '. Ваш рекорд ' + best + '.';
  result.show();
  if (focusGame) replayButton.focus({ preventScroll: true });
}

function addPipe() {
  const last = pipes[pipes.length - 1];
  const gap = Math.max(0.30, Math.min(0.70, last.gap + (Math.random() - 0.5) * 0.30));
  pipes.push({ x: last.x + spacing, gap, passed: false });
}

function launch() {
  const compact = portraitLayout.matches;
  const firstX = compact ? (width <= 600 ? 48 / 360 : 85 / 768) : .45;
  pipes = [
    { x: firstX, gap: 0.50, passed: compact },
    { x: firstX + spacing, gap: 0.409, passed: false },
  ];
  while (pipes[pipes.length - 1].x < 1) addPipe();
  changePhase('playing');
  if (document.activeElement === document.body || document.activeElement === footer) {
    flyButton.focus({ preventScroll: true });
  }
  status.textContent = 'Начало!';
}

// Two small circles follow the head and body. The transparent sprite corners and jet flame are clear.
function hitsPipes(cx, cy, radius) {
  if (cy - radius <= 0 || cy + radius >= height) return true;
  return pipes.some(obstacle => {
    const left = obstacle.x * width + 19 * pipeUnit;
    const right = obstacle.x * width + 173 * pipeUnit;
    const dx = Math.max(left - cx, cx - right, 0);
    if (dx >= radius) return false;
    const dy = Math.max(gapHeight / 2 - Math.abs(cy - obstacle.gap * height), 0);
    return dx * dx + dy * dy <= radius * radius;
  });
}

function advance(dt) {
  // A quicker portrait flap follows the same arc in less time.
  const flightDt = dt * flightTempo;
  velocity += gravity * flightDt;
  y += velocity * flightDt;
  for (const obstacle of pipes) obstacle.x -= scrollSpeed * dt;

  const cx = playerX * width;
  const cy = y * height;
  if (hitsPipes(cx + 38 * spriteUnit, cy - 67 * spriteUnit, 48 * spriteUnit) ||
      hitsPipes(cx - 27 * spriteUnit, cy + 30 * spriteUnit, 54 * spriteUnit)) {
    finish();
    return;
  }
  for (const obstacle of pipes) {
    if (!obstacle.passed && obstacle.x * width + 173 * pipeUnit < cx - 81 * spriteUnit) {
      obstacle.passed = true;
      scoreText.textContent = String(++score);
    }
  }
  if (pipes[0].x * width < -192 * pipeUnit) pipes.shift();
  if (pipes[pipes.length - 1].x < 1) addPipe();
}

function tick(time) {
  frame = 0;
  const dt = Math.min((time - (lastTime ?? time)) / 1000, 0.25);
  lastTime = time;
  if (phase === 'countdown') {
    countdown += dt;
    if (countdown >= countdownSeconds + startLabelSeconds) {
      launch();
    } else {
      const label = countdown < countdownSeconds ? String(countdownSeconds - Math.floor(countdown)) : 'Начало';
      if (countdownText.textContent !== label) countdownText.textContent = label;
      countdownText.style.setProperty('--progress', Math.min(1, countdown / countdownSeconds) * 100 + '%');
    }
  } else if (phase === 'playing') {
    // Limit each simulation step so a slow frame cannot skip a collision.
    const steps = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < steps && phase === 'playing'; i++) advance(dt / steps);
  }
  paint();
  schedule();
}

function flap() {
  if (phase === 'playing') velocity = lift;
}

function restart() {
  footer.focus({ preventScroll: true });
  if (visible) {
    begin();
  } else {
    idle();
    footer.scrollIntoView({ block: 'start', behavior: 'instant' });
    syncPinnedState();
  }
}

function dismiss() {
  idle();
  if (visible) startButton.focus({ preventScroll: true });
}

footer.addEventListener('pointerdown', () => footer.classList.add('using-pointer'), { capture: true });
startButton.addEventListener('click', restart);
resetButton.addEventListener('click', restart);
replayButton.addEventListener('click', restart);
result.querySelector('.flight-close').addEventListener('click', dismiss);
flyButton.addEventListener('pointerdown', event => {
  if (event.isPrimary && event.button === 0) flap();
});
flyButton.addEventListener('click', event => {
  if (event.detail === 0) flap();
});
flyButton.addEventListener('keydown', event => {
  if ([' ', 'ArrowUp', 'Enter'].includes(event.key)) {
    event.preventDefault();
    if (!event.repeat) flap();
  }
});
footer.addEventListener('keydown', event => {
  footer.classList.remove('using-pointer');
  if (event.key === 'Escape' && phase !== 'idle') {
    event.preventDefault();
    dismiss();
  }
});
function syncPinnedState() {
  // The screen is 100dvh tall. Its top reaches zero when the sticky hold begins.
  const inFullView = Math.abs(footer.getBoundingClientRect().top) < 1;
  if (visible === inFullView) return;
  visible = inFullView;
  if (visible) {
    if (phase === 'idle') begin();
    else schedule();
  } else {
    stopClock();
    if (phase === 'countdown') idle();
  }
}

new ResizeObserver(() => {
  resize();
  syncPinnedState();
}).observe(stage);
new IntersectionObserver(entries => {
  if (entries[entries.length - 1].isIntersecting) {
    loadArtwork().catch(() => {});
    window.addEventListener('scroll', syncPinnedState, { passive: true });
  } else {
    window.removeEventListener('scroll', syncPinnedState);
  }
  syncPinnedState();
}).observe(stage);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopClock();
  else schedule();
});
