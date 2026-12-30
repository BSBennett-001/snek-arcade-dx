import './styles.css';
import { SFX, isSfxEnabled, setSfxEnabled, unlockAudio } from './audio';
import {
  ACHIEVEMENTS,
  GRID,
  RANKS,
  SKINS,
  STAGES,
  loadProfile,
  makeMission,
  saveProfile,
  type PlayerProfile,
  type SkinDef,
} from './gameData';
import {
  hapticEat,
  hapticError,
  hapticHeavy,
  hapticSuccess,
  hapticTap,
  initNativeShell,
  isHapticsEnabled,
  setHapticsEnabled,
} from './native';

type Vec = { x: number; y: number };
type GameState = 'ready' | 'playing' | 'paused' | 'stageclear' | 'gameover';
type PowerUpKind = 'magnet' | 'trim' | 'slow';
interface PowerUp extends Vec {
  kind: PowerUpKind;
  ttl: number;
  maxTtl: number;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}
interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const canvas = byId<HTMLCanvasElement>('gameCanvas');
const ctx = canvas.getContext('2d')!;
const overlay = byId<HTMLDivElement>('overlay');
const ovTag = byId<HTMLDivElement>('ovTag');
const ovTitle = byId<HTMLHeadingElement>('ovTitle');
const ovSub = byId<HTMLParagraphElement>('ovSub');
const ovLegend = byId<HTMLDivElement>('ovLegend');
const ovSummary = byId<HTMLDivElement>('ovSummary');
const sumScore = byId<HTMLDivElement>('sumScore');
const sumCoins = byId<HTMLDivElement>('sumCoins');
const sumXp = byId<HTMLDivElement>('sumXp');
const initialsBox = byId<HTMLDivElement>('initialsBox');
const initialsInput = byId<HTMLInputElement>('initialsInput');
const saveInitialsBtn = byId<HTMLButtonElement>('saveInitialsBtn');
const playBtn = byId<HTMLButtonElement>('playBtn');
const pauseBtn = byId<HTMLButtonElement>('pauseBtn');
const dashBtn = byId<HTMLButtonElement>('dashBtn');
const crtBtn = byId<HTMLButtonElement>('crtBtn');
const sfxBtn = byId<HTMLButtonElement>('sfxBtn');
const hapticBtn = byId<HTMLButtonElement>('hapticBtn');
const crtOverlay = byId<HTMLDivElement>('crtOverlay');

const scoreVal = byId<HTMLDivElement>('scoreVal');
const hiScoreVal = byId<HTMLDivElement>('hiScoreVal');
const stageVal = byId<HTMLDivElement>('stageVal');
const comboVal = byId<HTMLDivElement>('comboVal');
const feverLabel = byId<HTMLSpanElement>('feverLabel');
const feverPct = byId<HTMLSpanElement>('feverPct');
const feverBar = byId<HTMLDivElement>('feverBar');
const stageGoalText = byId<HTMLSpanElement>('stageGoalText');
const stageBar = byId<HTMLDivElement>('stageBar');
const stageNameLabel = byId<HTMLDivElement>('stageNameLabel');
const buffPills = byId<HTMLDivElement>('buffPills');

const rankChip = byId<HTMLSpanElement>('rankChip');
const rankTitle = byId<HTMLSpanElement>('rankTitle');
const xpBar = byId<HTMLDivElement>('xpBar');
const coinWallet = byId<HTMLSpanElement>('coinWallet');
const shopCoins = byId<HTMLSpanElement>('shopCoins');
const missionDot = byId<HTMLSpanElement>('missionDot');
const toast = byId<HTMLDivElement>('toast');
const toastText = byId<HTMLSpanElement>('toastText');

let profile: PlayerProfile = loadProfile();
let crtOn = true;
let toastTimer: number | undefined;

function showToast(msg: string): void {
  toastText.textContent = msg;
  toast.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 3200);
}

// ==================== GAMIFICATION ====================
function xpNeeded(lvl: number): number {
  return 120 + (lvl - 1) * 80;
}

function addXp(amount: number): void {
  profile.xp += amount;
  while (profile.xp >= xpNeeded(profile.level)) {
    profile.xp -= xpNeeded(profile.level);
    profile.level++;
    profile.coins += 10;
    showToast(`LEVEL UP! Reached LVL ${profile.level} (+10 Coins)`);
    SFX.stageClear();
    hapticSuccess();
  }
  saveProfile(profile);
  renderHeader();
}

function unlockAchievement(id: string): void {
  if (profile.achievements.includes(id)) return;
  profile.achievements.push(id);
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (a) {
    profile.coins += 15;
    showToast(`TROPHY: ${a.name} (+15 Coins)`);
    hapticSuccess();
  }
  saveProfile(profile);
  renderHeader();
  renderRanks();
}

function progressMission(kind: string, amount = 1, isAbsolute = false): void {
  let changed = false;
  for (const m of profile.missions) {
    if (m.kind !== kind || m.claimed) continue;
    const before = m.progress;
    m.progress = isAbsolute ? Math.max(m.progress, amount) : m.progress + amount;
    if (m.progress > m.target) m.progress = m.target;
    if (m.progress !== before) {
      changed = true;
      if (before < m.target && m.progress >= m.target) {
        showToast(`MISSION READY: ${m.label} — Claim in Missions!`);
        hapticSuccess();
      }
    }
  }
  if (changed) {
    saveProfile(profile);
    renderHeader();
    renderMissions();
  }
}

function renderHeader(): void {
  const needed = xpNeeded(profile.level);
  const pct = Math.min(100, Math.round((profile.xp / needed) * 100));
  rankChip.textContent = `LVL ${profile.level}`;
  rankTitle.textContent = RANKS[Math.min(profile.level - 1, RANKS.length - 1)];
  xpBar.style.width = `${pct}%`;
  coinWallet.textContent = String(profile.coins);
  shopCoins.textContent = String(profile.coins);

  const claimable = profile.missions.filter((m) => m.progress >= m.target && !m.claimed).length;
  if (claimable > 0) {
    missionDot.textContent = String(claimable);
    missionDot.classList.remove('hidden');
  } else {
    missionDot.classList.add('hidden');
  }

  const top = profile.leaderboard[0]?.score || 0;
  hiScoreVal.textContent = String(Math.max(top, score)).padStart(4, '0');
}

function renderMissions(): void {
  const el = byId<HTMLDivElement>('missionsList');
  el.innerHTML = '';
  profile.missions.forEach((m, idx) => {
    const done = m.progress >= m.target;
    const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
    const card = document.createElement('div');
    card.className = 'mission-card';
    card.innerHTML = `
      <div class="mission-top">
        <div>
          <div class="mission-title">${m.label}</div>
          <div class="mission-reward">Reward: <span class="gold">+${m.coins} Coins</span> • <span class="emerald">+${m.xp} XP</span></div>
        </div>
        ${done
          ? `<button data-claim="${idx}" class="claim-btn">CLAIM</button>`
          : `<span class="mono muted">${m.progress} / ${m.target}</span>`
        }
      </div>
      <div class="meter-track">
        <div class="meter-fill stage-fill" style="width:${pct}%"></div>
      </div>
    `;
    el.appendChild(card);
  });

  el.querySelectorAll<HTMLButtonElement>('[data-claim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.claim);
      const m = profile.missions[i];
      if (!m || m.progress < m.target) return;
      profile.coins += m.coins;
      SFX.coin();
      hapticSuccess();
      const usedKinds = profile.missions.map((x) => x.kind);
      profile.missions[i] = makeMission(usedKinds);
      addXp(m.xp);
      saveProfile(profile);
      renderMissions();
      renderShop();
      showToast(`Claimed +${m.coins} Coins & +${m.xp} XP!`);
    });
  });
}

function renderShop(): void {
  const grid = byId<HTMLDivElement>('skinsGrid');
  grid.innerHTML = '';
  SKINS.forEach((s) => {
    const owned = profile.ownedSkins.includes(s.id);
    const equipped = profile.skin === s.id;
    const canAfford = profile.coins >= s.cost;
    const swatch = s.a === 'rainbow'
      ? 'linear-gradient(90deg,#f43f5e,#f59e0b,#10b981,#06b6d4,#a855f7)'
      : `linear-gradient(90deg,${s.b},${s.a},${s.head})`;

    const card = document.createElement('div');
    card.className = `skin-card${equipped ? ' equipped' : ''}`;
    card.innerHTML = `
      <div>
        <div class="skin-swatch" style="background:${swatch}"></div>
        <div class="skin-name">${s.name}</div>
        <p class="skin-desc">${s.desc}</p>
      </div>
      <div>
        ${owned
          ? `<button data-equip="${s.id}" ${equipped ? 'disabled' : ''} class="skin-btn ${equipped ? 'active' : 'equip'}">${equipped ? 'EQUIPPED' : 'EQUIP'}</button>`
          : `<button data-buy="${s.id}" ${!canAfford ? 'disabled' : ''} class="skin-btn ${canAfford ? 'buy' : 'locked'}">UNLOCK • ● ${s.cost}</button>`
        }
      </div>
    `;
    grid.appendChild(card);
  });

  grid.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      profile.skin = btn.dataset.equip!;
      SFX.power();
      hapticTap();
      saveProfile(profile);
      renderShop();
    });
  });

  grid.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = SKINS.find((x) => x.id === btn.dataset.buy);
      if (!s || profile.coins < s.cost) return;
      profile.coins -= s.cost;
      profile.ownedSkins.push(s.id);
      profile.skin = s.id;
      SFX.stageClear();
      hapticSuccess();
      saveProfile(profile);
      renderHeader();
      renderShop();
      showToast(`Unlocked & equipped ${s.name}!`);
    });
  });
}

function renderRanks(): void {
  const list = byId<HTMLDivElement>('leaderboardList');
  list.innerHTML = '';
  profile.leaderboard.slice(0, 5).forEach((row, i) => {
    const item = document.createElement('div');
    item.className = 'lb-row';
    const rankColor = i === 0 ? 'gold' : i === 1 ? 'cyan' : i === 2 ? 'magenta' : 'muted';
    item.innerHTML = `
      <div class="lb-left">
        <span class="${rankColor}">#${i + 1}</span>
        <strong>${row.name}</strong>
        <span class="muted">STG ${row.stage || 1}</span>
      </div>
      <strong>${String(row.score).padStart(4, '0')}</strong>
    `;
    list.appendChild(item);
  });

  const tGrid = byId<HTMLDivElement>('trophiesGrid');
  byId<HTMLSpanElement>('trophyCount').textContent = `${profile.achievements.length} / ${ACHIEVEMENTS.length}`;
  tGrid.innerHTML = '';
  ACHIEVEMENTS.forEach((a) => {
    const unlocked = profile.achievements.includes(a.id);
    const card = document.createElement('div');
    card.className = `trophy-card${unlocked ? ' unlocked' : ''}`;
    card.innerHTML = `
      <div><strong>${unlocked ? a.icon : '🔒'} ${a.name}</strong></div>
      <div class="muted" style="margin-top:3px">${a.desc}</div>
    `;
    tGrid.appendChild(card);
  });
}

// ==================== GAME ENGINE ====================
let state: GameState = 'ready';
let snake: Vec[] = [];
let prevSnake: Vec[] = [];
let dir: Vec = { x: 1, y: 0 };
let dirQueue: Vec[] = [];
let stageNum = 1;
let walls: Vec[] = [];
let portals: Vec[] = [];
let food: Vec = { x: 12, y: 9 };
let coinsOnBoard: Vec[] = [];
let powerup: PowerUp | null = null;

let score = 0;
let runCoins = 0;
let stageFood = 0;
let stageGoal = 7;
let combo = 1;
let comboTimer = 0;
const COMBO_WINDOW = 3500;

let fever = 0;
let feverTimer = 0;
let magnetTimer = 0;
let slowTimer = 0;
let invulnTimer = 0;
let dashing = false;
let portalCooldown = 0;

let particles: Particle[] = [];
let popups: Popup[] = [];
let shake = 0;
let lastTime = 0;
let accum = 0;
let pendingScoreEntry: { score: number; stage: number } | null = null;

function currentSkin(): SkinDef {
  return SKINS.find((s) => s.id === profile.skin) || SKINS[0];
}

function stepDurationMs(): number {
  const stageSpeed = Math.min((stageNum - 1) * 9, 40);
  let ms = Math.max(84, 148 - stageSpeed - Math.min(stageFood * 2, 18));
  if (slowTimer > 0) ms *= 1.45;
  if (feverTimer > 0) ms *= 0.85;
  if (dashing) ms *= 0.62;
  return Math.max(54, ms);
}

function clone(arr: Vec[]): Vec[] {
  return arr.map((s) => ({ x: s.x, y: s.y }));
}

function isWall(x: number, y: number): boolean {
  return walls.some((w) => w.x === x && w.y === y);
}

function isOccupied(x: number, y: number): boolean {
  if (isWall(x, y)) return true;
  if (portals.some((p) => p.x === x && p.y === y)) return true;
  if (snake.some((s) => s.x === x && s.y === y)) return true;
  if (food && food.x === x && food.y === y) return true;
  if (coinsOnBoard.some((c) => c.x === x && c.y === y)) return true;
  if (powerup && powerup.x === x && powerup.y === y) return true;
  return false;
}

function randomFreeCell(): Vec {
  const free: Vec[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!isOccupied(x, y)) free.push({ x, y });
    }
  }
  return free.length ? free[Math.floor(Math.random() * free.length)] : { x: 9, y: 9 };
}

function loadStage(num: number, keepLength = false): void {
  stageNum = num;
  const tpl = STAGES[(num - 1) % STAGES.length];
  stageGoal = tpl.goal + Math.floor((num - 1) / STAGES.length) * 2;
  stageFood = 0;
  walls = tpl.walls.map(([x, y]) => ({ x, y }));
  portals = tpl.portals.map((p) => ({ x: p.x, y: p.y }));
  coinsOnBoard = [];
  powerup = null;

  const targetLen = keepLength ? Math.min(Math.max(4, snake.length), 8) : 4;
  snake = [];
  for (let i = 0; i < targetLen; i++) {
    snake.push({ x: 6 - i, y: 16 });
  }
  prevSnake = clone(snake);
  dir = { x: 1, y: 0 };
  dirQueue = [];
  invulnTimer = 1400;
  portalCooldown = 0;

  food = randomFreeCell();
  coinsOnBoard.push(randomFreeCell());
  stageNameLabel.textContent = `STAGE ${stageNum}: ${tpl.name}`;
  updateHud();
}

function hideOverlay(): void {
  overlay.classList.add('hidden-ov');
}

function showOverlay(opts: {
  tag: string;
  title: string;
  sub: string;
  btn: string;
  showLegend?: boolean;
  showSummary?: boolean;
}): void {
  ovTag.textContent = opts.tag;
  ovTitle.textContent = opts.title;
  ovSub.textContent = opts.sub;
  playBtn.textContent = opts.btn;
  ovLegend.classList.toggle('hidden', !opts.showLegend);
  ovSummary.classList.toggle('hidden', !opts.showSummary);
  overlay.classList.remove('hidden-ov');
}

function startNewRun(): void {
  unlockAudio();
  score = 0;
  runCoins = 0;
  combo = 1;
  comboTimer = 0;
  fever = 0;
  feverTimer = 0;
  magnetTimer = 0;
  slowTimer = 0;
  particles = [];
  popups = [];
  shake = 0;
  accum = 0;
  pendingScoreEntry = null;
  loadStage(1, false);
  state = 'playing';
  pauseBtn.textContent = 'PAUSE';
  hideOverlay();
  SFX.start();
  hapticTap();
  unlockAchievement('first_bite');
  updateHud();
}

function spawnBurst(gx: number, gy: number, color: string, count = 14): void {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const spd = 1.5 + Math.random() * 3.8;
    particles.push({
      x: gx + 0.5,
      y: gy + 0.5,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 1,
      color,
      size: 2.5 + Math.random() * 3.5,
    });
  }
}

function addPopup(gx: number, gy: number, text: string, color: string): void {
  popups.push({ x: gx + 0.5, y: gy + 0.2, text, color, life: 1 });
}

function queueDir(nx: number, ny: number): void {
  const last = dirQueue.length ? dirQueue[dirQueue.length - 1] : dir;
  if (last.x === nx && last.y === ny) return;
  if (last.x === -nx && last.y === -ny) return;
  if (dirQueue.length < 2) {
    dirQueue.push({ x: nx, y: ny });
    hapticTap();
  }
}

function updateHud(): void {
  scoreVal.textContent = String(score).padStart(4, '0');
  const top = profile.leaderboard[0]?.score || 0;
  hiScoreVal.textContent = String(Math.max(top, score)).padStart(4, '0');
  stageVal.textContent = String(stageNum);
  comboVal.textContent = `${combo}x`;

  const fVal = feverTimer > 0 ? Math.round((feverTimer / 7000) * 100) : Math.round(fever);
  feverPct.textContent = feverTimer > 0 ? 'ACTIVE!' : `${fVal}%`;
  feverLabel.textContent = feverTimer > 0 ? '⚡ HYPER FEVER 3x!' : 'FEVER GAUGE';
  feverBar.style.width = `${fVal}%`;

  stageGoalText.textContent = `${stageFood} / ${stageGoal}`;
  stageBar.style.width = `${Math.min(100, Math.round((stageFood / stageGoal) * 100))}%`;

  const pills: string[] = [];
  if (feverTimer > 0) pills.push(`<span class="buff-pill" style="background:rgba(217,70,239,0.85)">⚡ FEVER ${Math.ceil(feverTimer / 1000)}s</span>`);
  if (magnetTimer > 0) pills.push(`<span class="buff-pill" style="background:rgba(14,165,233,0.85)">◎ MAGNET ${Math.ceil(magnetTimer / 1000)}s</span>`);
  if (slowTimer > 0) pills.push(`<span class="buff-pill" style="background:rgba(99,102,241,0.85)">⏱ SLOW ${Math.ceil(slowTimer / 1000)}s</span>`);
  if (dashing && state === 'playing') pills.push(`<span class="buff-pill" style="background:rgba(244,63,94,0.88)">DASH +50%</span>`);
  buffPills.innerHTML = pills.join('');
}

function triggerFever(): void {
  fever = 100;
  feverTimer = 7000;
  shake = 10;
  SFX.fever();
  hapticHeavy();
  spawnBurst(snake[0].x, snake[0].y, '#e879f9', 26);
  addPopup(snake[0].x, snake[0].y, '⚡ HYPER FEVER 3x!', '#f0abfc');
  progressMission('fever', 1);
  unlockAchievement('fever_run');
}

function advanceStage(): void {
  state = 'stageclear';
  dashing = false;
  dashBtn.classList.remove('active');
  const bonus = 150 * stageNum;
  score += bonus;
  runCoins += 5;
  profile.coins += 5;
  saveProfile(profile);
  renderHeader();
  SFX.stageClear();
  hapticSuccess();
  progressMission('stage', 1);
  if (stageNum + 1 >= 2) unlockAchievement('stage_2');
  if (score >= 1000) unlockAchievement('score_1k');

  showOverlay({
    tag: `STAGE ${stageNum} CLEAR!`,
    title: `+${bonus} BONUS`,
    sub: `Bonus +5 Coins! Next up — Stage ${stageNum + 1}: ${STAGES[stageNum % STAGES.length].name}`,
    btn: `START STAGE ${stageNum + 1}`,
  });
}

function triggerGameOver(reason: string): void {
  state = 'gameover';
  dashing = false;
  dashBtn.classList.remove('active');
  shake = 14;
  SFX.over();
  hapticError();

  const earnedXp = Math.max(15, Math.floor(score / 12) + stageNum * 15);
  addXp(earnedXp);
  saveProfile(profile);
  renderHeader();
  renderShop();
  renderRanks();

  sumScore.textContent = String(score);
  sumCoins.textContent = `+${runCoins}`;
  sumXp.textContent = `+${earnedXp}`;

  const qualifies =
    score > 0 &&
    (profile.leaderboard.length < 5 || score > profile.leaderboard[profile.leaderboard.length - 1].score);
  if (qualifies) {
    pendingScoreEntry = { score, stage: stageNum };
    initialsBox.classList.remove('hidden');
  } else {
    pendingScoreEntry = null;
    initialsBox.classList.add('hidden');
  }

  showOverlay({
    tag: 'GAME OVER',
    title: reason,
    sub: `Reached Stage ${stageNum} • Max Length ${snake.length}`,
    btn: 'PLAY AGAIN',
    showSummary: true,
  });
}

function stepLogic(): void {
  prevSnake = clone(snake);
  if (dirQueue.length) dir = dirQueue.shift()!;

  const head = snake[0];
  let nx = (head.x + dir.x + GRID) % GRID;
  let ny = (head.y + dir.y + GRID) % GRID;

  if (portalCooldown > 0) portalCooldown--;
  if (portals.length === 2 && portalCooldown === 0) {
    const pIdx = portals.findIndex((p) => p.x === nx && p.y === ny);
    if (pIdx !== -1) {
      const exit = portals[1 - pIdx];
      nx = exit.x;
      ny = exit.y;
      portalCooldown = 2;
      SFX.portal();
      hapticEat();
      spawnBurst(exit.x, exit.y, '#38bdf8', 18);
      addPopup(exit.x, exit.y, 'WARP!', '#7dd3fc');
      unlockAchievement('portal_hop');
    }
  }

  const wallIdx = walls.findIndex((w) => w.x === nx && w.y === ny);
  if (wallIdx !== -1) {
    if (feverTimer > 0 || invulnTimer > 0) {
      walls.splice(wallIdx, 1);
      score += 75;
      shake = 7;
      SFX.smash();
      hapticHeavy();
      spawnBurst(nx, ny, '#f0abfc', 20);
      addPopup(nx, ny, 'SMASH +75!', '#f0abfc');
      progressMission('smash', 1);
    } else {
      triggerGameOver('BUMPER CRASH');
      return;
    }
  }

  const willEat = nx === food.x && ny === food.y;
  const checkLen = willEat ? snake.length : snake.length - 1;
  let hitSelf = false;
  for (let i = 0; i < checkLen; i++) {
    if (snake[i].x === nx && snake[i].y === ny) {
      hitSelf = true;
      break;
    }
  }
  if (hitSelf && feverTimer === 0 && invulnTimer === 0) {
    triggerGameOver('TAIL TANGLE');
    return;
  }

  snake.unshift({ x: nx, y: ny });

  if (magnetTimer > 0) {
    const pullTowards = (item: Vec) => {
      const dx = nx - item.x;
      const dy = ny - item.y;
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist > 0 && dist <= 4) {
        const tx = item.x + Math.sign(dx);
        const ty = item.y + Math.sign(dy);
        if (!isWall(tx, ty)) {
          item.x = tx;
          item.y = ty;
        }
      }
    };
    pullTowards(food);
    coinsOnBoard.forEach(pullTowards);
  }

  if (nx === food.x && ny === food.y) {
    stageFood++;
    combo = comboTimer > 0 ? Math.min(8, combo + 1) : 1;
    comboTimer = COMBO_WINDOW;

    const feverMult = feverTimer > 0 ? 3 : 1;
    const dashMult = dashing ? 1.5 : 1;
    const pts = Math.round(15 * combo * feverMult * dashMult);
    score += pts;

    SFX.eat(combo);
    hapticEat();
    spawnBurst(nx, ny, '#fb7185', 16);
    addPopup(nx, ny, `+${pts}${combo > 1 ? ` ${combo}x` : ''}`, feverTimer > 0 ? '#f0abfc' : '#fda4af');

    if (feverTimer === 0) {
      fever = Math.min(100, fever + 16 + combo * 4);
      if (fever >= 100) triggerFever();
    }

    progressMission('eat', 1);
    progressMission('combo', combo, true);
    if (dashing) progressMission('dash', 1);
    if (combo >= 4) unlockAchievement('combo_4');
    if (score >= 1000) unlockAchievement('score_1k');

    food = randomFreeCell();
    if (coinsOnBoard.length < 2 && Math.random() < 0.55) {
      coinsOnBoard.push(randomFreeCell());
    }
    if (!powerup && stageFood % 3 === 0) {
      const kinds: PowerUpKind[] = snake.length >= 7 ? ['magnet', 'trim', 'slow'] : ['magnet', 'slow'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const cell = randomFreeCell();
      powerup = { x: cell.x, y: cell.y, kind, ttl: 8500, maxTtl: 8500 };
    }

    if (stageFood >= stageGoal) {
      advanceStage();
      return;
    }
  } else {
    snake.pop();
  }

  for (let i = coinsOnBoard.length - 1; i >= 0; i--) {
    if (coinsOnBoard[i].x === nx && coinsOnBoard[i].y === ny) {
      coinsOnBoard.splice(i, 1);
      runCoins += 2;
      profile.coins += 2;
      score += 25 * (feverTimer > 0 ? 3 : 1);
      SFX.coin();
      hapticEat();
      spawnBurst(nx, ny, '#fbbf24', 14);
      addPopup(nx, ny, '+2 COINS', '#fde047');
      progressMission('coins', 2);
      saveProfile(profile);
      renderHeader();
    }
  }

  if (powerup && powerup.x === nx && powerup.y === ny) {
    const kind = powerup.kind;
    powerup = null;
    SFX.power();
    hapticSuccess();
    if (kind === 'magnet') {
      magnetTimer = 6500;
      spawnBurst(nx, ny, '#38bdf8', 20);
      addPopup(nx, ny, '◎ MAGNET!', '#7dd3fc');
    } else if (kind === 'slow') {
      slowTimer = 5500;
      spawnBurst(nx, ny, '#818cf8', 20);
      addPopup(nx, ny, '⏱ SLOW-MO!', '#c7d2fe');
    } else if (kind === 'trim') {
      const cut = Math.min(3, Math.max(0, snake.length - 4));
      if (cut > 0) {
        snake.splice(snake.length - cut, cut);
        prevSnake = clone(snake);
      }
      score += 100;
      spawnBurst(nx, ny, '#34d399', 22);
      addPopup(nx, ny, '✂ TRIM +100!', '#6ee7b7');
    }
  }

  updateHud();
}

// ==================== RENDERER ====================
function resizeCanvas(): void {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 10) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const s = Math.floor(rect.width);
  canvas.width = s * dpr;
  canvas.height = s * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function lerp(a: Vec, b: Vec, t: number): Vec {
  if (Math.abs(b.x - a.x) > 1.5 || Math.abs(b.y - a.y) > 1.5) return { x: b.x, y: b.y };
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function draw(now: number): void {
  const size = canvas.getBoundingClientRect().width;
  if (size < 10) return;
  const cell = size / GRID;
  const skin = currentSkin();
  const stepMs = stepDurationMs();
  const t = state === 'playing' ? Math.min(1, accum / stepMs) : 1;
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);

  ctx.save();
  if (shake > 0.25) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }

  const bgA = feverTimer > 0 ? '#180929' : '#070b14';
  const bgB = feverTimer > 0 ? '#220c38' : '#0b1120';
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? bgA : bgB;
      ctx.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5);
    }
  }

  if (feverTimer > 0) {
    ctx.strokeStyle = `hsl(${(now * 0.25) % 360}, 90%, 62%)`;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
  }

  for (const w of walls) {
    const wx = w.x * cell + 2;
    const wy = w.y * cell + 2;
    const ws = cell - 4;
    ctx.fillStyle = feverTimer > 0 ? 'rgba(232, 121, 249, 0.25)' : '#1e293b';
    ctx.strokeStyle = feverTimer > 0 ? '#e879f9' : '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(wx, wy, ws, ws, 4);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = feverTimer > 0 ? 'rgba(240,171,252,0.5)' : 'rgba(56,189,248,0.35)';
    ctx.beginPath();
    ctx.moveTo(wx + 3, wy + ws - 3);
    ctx.lineTo(wx + ws - 3, wy + 3);
    ctx.stroke();
  }

  portals.forEach((p, idx) => {
    const px = (p.x + 0.5) * cell;
    const py = (p.y + 0.5) * cell;
    const col = idx === 0 ? '#22d3ee' : '#e879f9';
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, cell * (0.36 + pulse * 0.06), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, cell * 0.18, now * 0.005, now * 0.005 + Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
  });

  for (const c of coinsOnBoard) {
    const cx = (c.x + 0.5) * cell;
    const cy = (c.y + 0.5) * cell;
    const rx = cell * (0.24 + Math.abs(Math.cos(now * 0.005)) * 0.1);
    ctx.save();
    ctx.shadowColor = 'rgba(251, 191, 36, 0.7)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, cell * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.45, cell * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Berry food
  {
    const fx = (food.x + 0.5) * cell;
    const fy = (food.y + 0.5) * cell;
    const r = cell * (0.36 + pulse * 0.06);
    ctx.save();
    ctx.shadowColor = 'rgba(251, 113, 133, 0.8)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(fx, fy + cell * 0.04, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(fx - r * 0.3, fy - r * 0.2, r * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(fx + r * 0.2, fy - r * 0.9, r * 0.34, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (powerup) {
    const px = (powerup.x + 0.5) * cell;
    const py = (powerup.y + 0.5) * cell;
    const col = powerup.kind === 'magnet' ? '#38bdf8' : powerup.kind === 'slow' ? '#818cf8' : '#34d399';
    const sym = powerup.kind === 'magnet' ? '◎' : powerup.kind === 'slow' ? '⏱' : '✂';
    const frac = Math.max(0, powerup.ttl / powerup.maxTtl);

    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, cell * 0.46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();

    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(px, py, cell * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#04101d';
    ctx.font = `bold ${Math.max(11, Math.floor(cell * 0.48))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sym, px, py + 0.5);
  }

  const pts = snake.map((seg, i) => lerp(prevSnake[Math.min(i, prevSnake.length - 1)] || seg, seg, t));
  const blink = invulnTimer > 0 && Math.floor(now / 90) % 2 === 0;

  ctx.save();
  if (blink) ctx.globalAlpha = 0.55;

  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    const cx = (p.x + 0.5) * cell;
    const cy = (p.y + 0.5) * cell;
    const ratio = i / Math.max(1, pts.length - 1);
    const r = i === 0 ? cell * 0.45 : cell * (0.42 - ratio * 0.16);

    ctx.save();
    if (feverTimer > 0) {
      const hue = (now * 0.45 - i * 24) % 360;
      ctx.fillStyle = `hsl(${hue}, 95%, 62%)`;
      if (i === 0) {
        ctx.shadowColor = `hsl(${hue}, 95%, 65%)`;
        ctx.shadowBlur = 18;
      }
    } else if (skin.a === 'rainbow') {
      const hue = (now * 0.18 + i * 22) % 360;
      ctx.fillStyle = i === 0 ? '#ffffff' : `hsl(${hue}, 90%, 60%)`;
      if (i === 0) {
        ctx.shadowColor = skin.glow;
        ctx.shadowBlur = 14;
      }
    } else {
      ctx.fillStyle = i === 0 ? skin.head : i % 2 === 0 ? skin.a : skin.b;
      if (i === 0) {
        ctx.shadowColor = skin.glow;
        ctx.shadowBlur = 14;
      }
    }

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (pts.length) {
    const h = pts[0];
    const hx = (h.x + 0.5) * cell;
    const hy = (h.y + 0.5) * cell;
    const ang = Math.atan2(dir.y, dir.x);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ang);

    if (Math.hypot(food.x - h.x, food.y - h.y) < 3.5 && Math.sin(now * 0.03) > -0.2) {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cell * 0.42, 0);
      ctx.lineTo(cell * 0.68, 0);
      ctx.lineTo(cell * 0.78, -cell * 0.1);
      ctx.moveTo(cell * 0.68, 0);
      ctx.lineTo(cell * 0.78, cell * 0.1);
      ctx.stroke();
    }

    const ex = cell * 0.16;
    const ey = cell * 0.18;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, -ey, cell * 0.13, 0, Math.PI * 2);
    ctx.arc(ex, ey, cell * 0.13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090d1a';
    ctx.beginPath();
    ctx.arc(ex + cell * 0.04, -ey, cell * 0.065, 0, Math.PI * 2);
    ctx.arc(ex + cell * 0.04, ey, cell * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x * cell, p.y * cell, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const pop of popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pop.life);
    ctx.fillStyle = '#000';
    ctx.fillText(pop.text, pop.x * cell + 1, pop.y * cell + 1);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x * cell, pop.y * cell);
    ctx.restore();
  }

  ctx.restore();
}

function loop(now: number): void {
  if (!lastTime) lastTime = now;
  const dt = Math.min(50, now - lastTime);
  lastTime = now;

  if (state === 'playing') {
    accum += dt;
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (comboTimer > 0) {
      comboTimer = Math.max(0, comboTimer - dt);
      if (comboTimer === 0 && combo !== 1) {
        combo = 1;
        updateHud();
      }
    }
    if (feverTimer > 0) {
      feverTimer = Math.max(0, feverTimer - dt);
      if (feverTimer === 0) fever = 0;
      updateHud();
    }
    if (magnetTimer > 0) {
      magnetTimer = Math.max(0, magnetTimer - dt);
      if (magnetTimer === 0) updateHud();
    }
    if (slowTimer > 0) {
      slowTimer = Math.max(0, slowTimer - dt);
      if (slowTimer === 0) updateHud();
    }
    if (powerup) {
      powerup.ttl -= dt;
      if (powerup.ttl <= 0) powerup = null;
    }

    if (dashing && Math.random() < 0.45 && snake.length) {
      const tail = snake[snake.length - 1];
      particles.push({
        x: tail.x + 0.5,
        y: tail.y + 0.5,
        vx: (Math.random() - 0.5) * 1.6,
        vy: (Math.random() - 0.5) * 1.6,
        life: 0.7,
        color: '#f43f5e',
        size: 2.5,
      });
    }

    const stepMs = stepDurationMs();
    while (accum >= stepMs && state === 'playing') {
      accum -= stepMs;
      stepLogic();
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * (dt / 1000) * 3;
    p.y += p.vy * (dt / 1000) * 3;
    p.vx *= 0.93;
    p.vy *= 0.93;
    p.life -= dt / 460;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.y -= dt * 0.0014;
    pop.life -= dt / 820;
    if (pop.life <= 0) popups.splice(i, 1);
  }
  if (shake > 0) shake *= 0.85;

  draw(now);
  requestAnimationFrame(loop);
}

// ==================== CONTROLS & TABS ====================
function togglePause(): void {
  if (state === 'playing') {
    state = 'paused';
    dashing = false;
    dashBtn.classList.remove('active');
    pauseBtn.textContent = 'RESUME';
    showOverlay({
      tag: 'PAUSED',
      title: 'GAME PAUSED',
      sub: `Stage ${stageNum} • Score ${score}`,
      btn: 'RESUME',
    });
  } else if (state === 'paused') {
    state = 'playing';
    pauseBtn.textContent = 'PAUSE';
    hideOverlay();
  }
}

function switchTab(tabName: string): void {
  hapticTap();
  if (tabName !== 'play' && state === 'playing') togglePause();
  ['play', 'missions', 'shop', 'ranks'].forEach((t) => {
    byId<HTMLElement>(`tab-${t}`).classList.toggle('hidden', t !== tabName);
  });
  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  if (tabName === 'play') requestAnimationFrame(resizeCanvas);
  if (tabName === 'missions') renderMissions();
  if (tabName === 'shop') renderShop();
  if (tabName === 'ranks') renderRanks();
}

document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) =>
  b.addEventListener('click', () => switchTab(b.dataset.tab!))
);

playBtn.addEventListener('click', () => {
  unlockAudio();
  if (state === 'paused') {
    togglePause();
  } else if (state === 'stageclear') {
    loadStage(stageNum + 1, true);
    state = 'playing';
    hideOverlay();
    SFX.start();
    hapticTap();
  } else {
    startNewRun();
  }
});

pauseBtn.addEventListener('click', () => {
  hapticTap();
  togglePause();
});

saveInitialsBtn.addEventListener('click', () => {
  if (!pendingScoreEntry) return;
  const name = (initialsInput.value || 'ACE').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'ACE';
  profile.leaderboard.push({ name, score: pendingScoreEntry.score, stage: pendingScoreEntry.stage });
  profile.leaderboard.sort((a, b) => b.score - a.score);
  profile.leaderboard = profile.leaderboard.slice(0, 5);
  pendingScoreEntry = null;
  initialsBox.classList.add('hidden');
  SFX.coin();
  hapticSuccess();
  saveProfile(profile);
  renderHeader();
  renderRanks();
  showToast(`Saved ${name} to the Cabinet Top 5!`);
});

// Keyboard support (desktop testing)
window.addEventListener('keydown', (e) => {
  if (document.activeElement === initialsInput) return;
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();

  if (k === 'p' || k === 'escape') {
    togglePause();
    return;
  }
  if (k === ' ' || k === 'shift') {
    if (state === 'playing') {
      dashing = true;
      dashBtn.classList.add('active');
      updateHud();
    } else if (k === ' ' && (state === 'ready' || state === 'stageclear' || state === 'paused')) {
      playBtn.click();
    }
    return;
  }
  if (state !== 'playing') return;
  if (k === 'arrowup' || k === 'w') queueDir(0, -1);
  else if (k === 'arrowdown' || k === 's') queueDir(0, 1);
  else if (k === 'arrowleft' || k === 'a') queueDir(-1, 0);
  else if (k === 'arrowright' || k === 'd') queueDir(1, 0);
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'shift') {
    dashing = false;
    dashBtn.classList.remove('active');
    updateHud();
  }
});

// Dash hold
const startDash = (e: Event) => {
  e.preventDefault();
  unlockAudio();
  if (state === 'playing') {
    dashing = true;
    dashBtn.classList.add('active');
    hapticTap();
    updateHud();
  }
};
const stopDash = () => {
  if (dashing) {
    dashing = false;
    dashBtn.classList.remove('active');
    updateHud();
  }
};
dashBtn.addEventListener('pointerdown', startDash);
window.addEventListener('pointerup', stopDash);
window.addEventListener('pointercancel', stopDash);

// Swipe on Canvas
let swipeStart: Vec | null = null;
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  swipeStart = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', (e) => {
  if (!swipeStart || state !== 'playing') return;
  const dx = e.clientX - swipeStart.x;
  const dy = e.clientY - swipeStart.y;
  if (Math.hypot(dx, dy) < 18) return;
  if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 1 : -1, 0);
  else queueDir(0, dy > 0 ? 1 : -1);
  swipeStart = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointerup', () => {
  swipeStart = null;
});

// D-Pad buttons
document.querySelectorAll<HTMLButtonElement>('.dpad-btn').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlockAudio();
    if (state !== 'playing') return;
    const d = btn.dataset.dir;
    if (d === 'up') queueDir(0, -1);
    else if (d === 'down') queueDir(0, 1);
    else if (d === 'left') queueDir(-1, 0);
    else if (d === 'right') queueDir(1, 0);
  });
});

// Header toggles
crtBtn.addEventListener('click', () => {
  crtOn = !crtOn;
  crtBtn.classList.toggle('off', !crtOn);
  crtOverlay.classList.toggle('hidden', !crtOn);
  hapticTap();
});

sfxBtn.addEventListener('click', () => {
  setSfxEnabled(!isSfxEnabled());
  sfxBtn.classList.toggle('off', !isSfxEnabled());
  if (isSfxEnabled()) SFX.coin();
  hapticTap();
});

hapticBtn.addEventListener('click', () => {
  setHapticsEnabled(!isHapticsEnabled());
  hapticBtn.classList.toggle('off', !isHapticsEnabled());
  hapticTap();
});

// Auto-pause if app goes to iOS background
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') togglePause();
});

new ResizeObserver(resizeCanvas).observe(canvas);

// Boot
loadStage(1, false);
renderHeader();
renderMissions();
renderShop();
renderRanks();
resizeCanvas();
requestAnimationFrame(loop);
void initNativeShell();
