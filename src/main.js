import {
  STORAGE_KEY,
  CHECKPOINT_KEY,
  STATE,
  MAX_LIVES,
  START_WAVE,
  CAMPAIGN_WAVES,
  getSectorForWave
} from "./config.js";
import { SynthAudio } from "./audio.js";
import { SpaceBackground } from "./background.js";
import { EffectsManager } from "./effects.js";
import { Player, PLAYER_PHASE } from "./player.js";
import { createEnemy, updateEnemy, drawEnemy } from "./enemies.js";
import { HomeworldBoss } from "./boss.js";
import { buildWaveQueue, isBossWaveNumber } from "./waves.js";

/* =========================================================
   DOM REFERENCES
========================================================= */
const shell = document.getElementById("gameShell");
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const hud = document.getElementById("hud");
const scoreVal = document.getElementById("scoreVal");
const comboBadge = document.getElementById("comboBadge");
const comboFill = document.getElementById("comboFill");
const sectorLabel = document.getElementById("sectorLabel");
const waveVal = document.getElementById("waveVal");
const livesBox = document.getElementById("livesBox");

const bossHud = document.getElementById("bossHud");
const bossNameEl = document.getElementById("bossName");
const bossPhaseEl = document.getElementById("bossPhase");
const bossBarFill = document.getElementById("bossBarFill");

const boostChip = document.getElementById("boostChip");
const tripleChip = document.getElementById("tripleChip");
const tripleFill = document.getElementById("tripleFill");
const pierceChip = document.getElementById("pierceChip");
const pierceFill = document.getElementById("pierceFill");
const shieldChip = document.getElementById("shieldChip");
const touchBoostBtn = document.getElementById("touchBoostBtn");

const startOverlay = document.getElementById("startOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const victoryOverlay = document.getElementById("victoryOverlay");

const startHighScoreEl = document.getElementById("startHighScore");
const finalScoreEl = document.getElementById("finalScore");
const finalSectorEl = document.getElementById("finalSector");
const finalComboEl = document.getElementById("finalCombo");
const overHighScoreEl = document.getElementById("overHighScore");
const newRecordBadge = document.getElementById("newRecordBadge");

const victoryScoreEl = document.getElementById("victoryScore");
const victoryComboEl = document.getElementById("victoryCombo");
const victoryTimeEl = document.getElementById("victoryTime");
const victoryHighScoreEl = document.getElementById("victoryHighScore");
const victoryRecordBadge = document.getElementById("victoryRecordBadge");

const continueStartBtn = document.getElementById("continueStartBtn");
const playBtn = document.getElementById("playBtn");
const continueOverBtn = document.getElementById("continueOverBtn");
const playAgainBtn = document.getElementById("playAgainBtn");
const endlessBtn = document.getElementById("endlessBtn");
const victoryReplayBtn = document.getElementById("victoryReplayBtn");
const hitboxBtn = document.getElementById("hitboxBtn");
const muteBtn = document.getElementById("muteBtn");
const musicBtn = document.getElementById("musicBtn");
const soundOnIcon = document.getElementById("soundOnIcon");
const soundOffIcon = document.getElementById("soundOffIcon");

/* =========================================================
   SYSTEM INSTANCES & STATE
========================================================= */
const audio = new SynthAudio();
const background = new SpaceBackground();
const effects = new EffectsManager();
const player = new Player();

let width = 800;
let height = 640;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

let gameState = STATE.MENU;
let score = 0;
let highScore = loadHighScore();
let savedWave = loadCheckpointWave();
let wave = START_WAVE;
let currentSector = getSectorForWave(1);
let lives = MAX_LIVES;
let endlessMode = false;
let showHitboxes = true;
let runElapsed = 0;
let overlayLockedUntil = 0;

// Combo system
let comboCount = 0;
let comboMult = 1.0;
let maxComboMult = 1.0;
let comboTimer = 0;
let shardsCollectedRun = 0;
const COMBO_WINDOW = 4.2;

// Screen juice & banners
let shakeTime = 0;
let shakeStrength = 0;
let damageFlash = 0;
let deathSlowmoTimer = 0;
let reflectTextCooldown = 0;

let bannerTitle = "";
let bannerSub = "";
let bannerColor = "#00f3ff";
let bannerTimer = 0;
let bannerMax = 2.1;

// Wave & Boss state
let waveQueue = [];
let spawnTimer = 0;
let waveBreakTimer = 0;
let boss = null;
let bossPending = false;

// Entities
const playerBullets = [];
const enemyBullets = [];
const enemies = [];
const powerups = [];

// Pre-built life SVG elements (zero DOM thrashing!)
const lifeIcons = [];
let lastRenderedScore = -1;
let lastRenderedLives = -1;
let lastRenderedWave = -1;

/* =========================================================
   STORAGE & HUD HELPERS
========================================================= */
function loadHighScore() {
  try {
    const val = parseInt(localStorage.getItem(STORAGE_KEY), 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(val) {
  try {
    localStorage.setItem(STORAGE_KEY, String(val));
  } catch {
    // Ignore storage failures
  }
}

function loadCheckpointWave() {
  try {
    const val = parseInt(localStorage.getItem(CHECKPOINT_KEY), 10);
    return Number.isFinite(val) && val >= 1 ? val : 1;
  } catch {
    return 1;
  }
}

function saveCheckpointWave(val) {
  savedWave = Math.max(1, val);
  try {
    localStorage.setItem(CHECKPOINT_KEY, String(savedWave));
  } catch {
    // Ignore storage failures
  }
  syncContinueButtons();
}

function syncContinueButtons() {
  const sec = getSectorForWave(savedWave);
  const canContinue = savedWave > 1;
  continueStartBtn.classList.toggle("hidden", !canContinue);
  if (canContinue) {
    continueStartBtn.textContent = `DOORGAAN (${sec.code} • WAVE ${savedWave})`;
    playBtn.textContent = "NIEUWE EXPEDITIE (WAVE 1)";
    playBtn.classList.remove("play-btn");
    playBtn.classList.add("secondary-btn");
  } else {
    playBtn.textContent = "START EXPEDITIE";
    playBtn.classList.add("play-btn");
    playBtn.classList.remove("secondary-btn");
  }

  continueOverBtn.classList.toggle("hidden", !canContinue);
  if (canContinue) {
    continueOverBtn.textContent = `DOORGAAN VANAF WAVE ${savedWave}`;
    playAgainBtn.textContent = "OPNIEUW VANAF WAVE 1";
    playAgainBtn.classList.remove("play-btn", "play-again-btn");
    playAgainBtn.classList.add("secondary-btn");
  } else {
    playAgainBtn.textContent = "OPNIEUW PROBEREN";
    playAgainBtn.classList.add("play-btn", "play-again-btn");
    playAgainBtn.classList.remove("secondary-btn");
  }
}

function initLivesDOM() {
  livesBox.innerHTML = "";
  lifeIcons.length = 0;
  for (let i = 0; i < MAX_LIVES; i++) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.classList.add("life-icon");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill", "#00f3ff");
    path.setAttribute("d", "M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z");
    svg.appendChild(path);
    livesBox.appendChild(svg);
    lifeIcons.push({ svg, path });
  }
}

function syncHUD(force = false) {
  if (force || score !== lastRenderedScore) {
    lastRenderedScore = score;
    scoreVal.textContent = score.toLocaleString("nl-NL");
  }

  if (force || lives !== lastRenderedLives) {
    lastRenderedLives = lives;
    for (let i = 0; i < MAX_LIVES; i++) {
      const alive = i < lives;
      lifeIcons[i].svg.classList.toggle("lost", !alive);
      lifeIcons[i].path.setAttribute("fill", alive ? "#00f3ff" : "#566482");
    }
  }

  if (force || wave !== lastRenderedWave) {
    lastRenderedWave = wave;
    sectorLabel.textContent = currentSector.code;
    waveVal.textContent = endlessMode ? `WAVE ${wave}` : `WAVE ${wave}/${CAMPAIGN_WAVES}`;
  }

  // Combo display
  if (comboMult > 1.0) {
    comboBadge.classList.remove("hidden");
    comboBadge.textContent = `x${comboMult.toFixed(1)}`;
  } else {
    comboBadge.classList.add("hidden");
  }
  const comboPct = comboTimer > 0 ? Math.max(0, Math.min(1, comboTimer / COMBO_WINDOW)) : 0;
  comboFill.style.transform = `scaleX(${comboPct})`;

  // Status chips
  boostChip.classList.toggle("active", gameState === STATE.PLAYING && player.firing && player.canBeControlled());
  shieldChip.classList.toggle("active", player.shield && gameState === STATE.PLAYING);

  if (player.tripleTimer > 0 && gameState === STATE.PLAYING) {
    tripleChip.classList.add("active");
    tripleFill.style.transform = `scaleX(${Math.max(0, player.tripleTimer / player.tripleDuration)})`;
  } else {
    tripleChip.classList.remove("active");
  }

  if (player.pierceTimer > 0 && gameState === STATE.PLAYING) {
    pierceChip.classList.add("active");
    pierceFill.style.transform = `scaleX(${Math.max(0, player.pierceTimer / player.pierceDuration)})`;
  } else {
    pierceChip.classList.remove("active");
  }

  // Boss HUD
  if (boss && boss.state !== "dead") {
    bossHud.classList.remove("hidden");
    bossNameEl.textContent = boss.name;
    bossPhaseEl.textContent = boss.getPhaseLabel();
    bossBarFill.style.transform = `scaleX(${boss.getHpRatio()})`;
  } else {
    bossHud.classList.add("hidden");
  }
}

function showBanner(title, subtitle, color = "#00f3ff", duration = 2.1) {
  bannerTitle = title;
  bannerSub = subtitle;
  bannerColor = color;
  bannerTimer = duration;
  bannerMax = duration;
}

function addShake(strength, duration) {
  shakeStrength = Math.max(shakeStrength, strength);
  shakeTime = Math.max(shakeTime, duration);
}

function addCombo(amount = 1) {
  comboCount += amount;
  comboTimer = COMBO_WINDOW;
  comboMult = Math.min(5.0, 1.0 + Math.floor(comboCount / 4) * 0.5);
  if (comboMult > maxComboMult) maxComboMult = comboMult;
}

function resetCombo() {
  comboCount = 0;
  comboMult = 1.0;
  comboTimer = 0;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* =========================================================
   INPUT (KEYBOARD + TOUCH)
========================================================= */
const keys = Object.create(null);
const touch = { active: false, id: null, lastX: 0, lastY: 0, fireHeld: false, seenTouch: false };

window.addEventListener("pointerdown", () => {
  audio.ensureContext();
});

window.addEventListener("keydown", (e) => {
  const code = e.code;
  audio.ensureContext();
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
    e.preventDefault();
  }

  if (code === "KeyM" && !e.repeat) {
    toggleMute();
    return;
  }

  if (code === "KeyN" && !e.repeat) {
    toggleMusic();
    return;
  }

  if (code === "KeyH" && !e.repeat) {
    toggleHitboxes();
    return;
  }

  // Dev shortcut: press 1-7 during gameplay to jump straight to any campaign wave
  if (gameState === STATE.PLAYING && !e.repeat && code.startsWith("Digit")) {
    const num = parseInt(code.slice(5), 10);
    if (num >= 1 && num <= 7) {
      enemies.length = 0;
      enemyBullets.length = 0;
      effects.hazardBeams.length = 0;
      boss = null;
      startWave(num, true);
      return;
    }
  }

  if ((code === "KeyP" || code === "Escape") && !e.repeat) {
    if (gameState === STATE.PLAYING) {
      gameState = STATE.PAUSED;
      audio.setBoostActive(false);
      audio.setPaused(true);
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.PLAYING;
      audio.setPaused(false);
    }
    return;
  }

  if ((code === "Enter" || code === "Space") && !e.repeat) {
    if (gameState === STATE.MENU) {
      if (savedWave > 1) continueFromCheckpoint();
      else startNewCampaign();
      return;
    }
    if (gameState === STATE.GAMEOVER && performance.now() > overlayLockedUntil) {
      if (savedWave > 1) continueFromCheckpoint();
      else startNewCampaign();
      return;
    }
  }

  keys[code] = true;
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

window.addEventListener("blur", () => {
  for (const k in keys) keys[k] = false;
  touch.active = false;
  touch.id = null;
  touch.fireHeld = false;
  audio.setBoostActive(false);
});

canvas.addEventListener("touchstart", (e) => {
  touch.seenTouch = true;
  if (gameState !== STATE.PLAYING) return;
  e.preventDefault();
  audio.ensureContext();
  touchBoostBtn.classList.remove("hidden");
  const t = e.changedTouches[0];
  if (!touch.active) {
    touch.active = true;
    touch.id = t.identifier;
    touch.lastX = t.clientX;
    touch.lastY = t.clientY;
  }
}, { passive: false });

canvas.addEventListener("touchmove", (e) => {
  if (!touch.active || gameState !== STATE.PLAYING || !player.canBeControlled()) return;
  e.preventDefault();
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (t.identifier === touch.id) {
      const mult = touch.fireHeld ? 0.85 : 1.35;
      const dx = t.clientX - touch.lastX;
      const dy = t.clientY - touch.lastY;
      player.x += dx * mult;
      player.y += dy * mult;
      player.vx = dx * 22;
      player.vy = dy * 22;
      player.clamp(width, height);
      touch.lastX = t.clientX;
      touch.lastY = t.clientY;
      break;
    }
  }
}, { passive: false });

function endTouch(e) {
  for (let i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === touch.id) {
      touch.active = false;
      touch.id = null;
      break;
    }
  }
}

canvas.addEventListener("touchend", endTouch, { passive: true });
canvas.addEventListener("touchcancel", endTouch, { passive: true });

touchBoostBtn.addEventListener("touchstart", (e) => {
  e.preventDefault();
  touch.fireHeld = true;
  touchBoostBtn.classList.add("pressed");
}, { passive: false });

touchBoostBtn.addEventListener("touchend", () => {
  touch.fireHeld = false;
  touchBoostBtn.classList.remove("pressed");
});

touchBoostBtn.addEventListener("touchcancel", () => {
  touch.fireHeld = false;
  touchBoostBtn.classList.remove("pressed");
});

function toggleMute() {
  audio.setMuted(!audio.muted);
  soundOnIcon.style.display = audio.muted ? "none" : "block";
  soundOffIcon.style.display = audio.muted ? "block" : "none";
  muteBtn.classList.toggle("off", audio.muted);
  if (audio.muted) audio.setBoostActive(false);
}

function toggleMusic() {
  audio.setMusicEnabled(!audio.musicEnabled);
  musicBtn.classList.toggle("off", !audio.musicEnabled);
}

function toggleHitboxes() {
  showHitboxes = !showHitboxes;
  hitboxBtn.classList.toggle("off", !showHitboxes);
}

continueStartBtn.addEventListener("click", () => continueFromCheckpoint());
playBtn.addEventListener("click", () => startNewCampaign());
continueOverBtn.addEventListener("click", () => continueFromCheckpoint());
playAgainBtn.addEventListener("click", () => startNewCampaign());
victoryReplayBtn.addEventListener("click", () => startNewCampaign());
endlessBtn.addEventListener("click", () => startEndlessOverdrive());
hitboxBtn.addEventListener("click", () => toggleHitboxes());
muteBtn.addEventListener("click", () => toggleMute());
musicBtn.addEventListener("click", () => toggleMusic());

/* =========================================================
   RESIZE
========================================================= */
function resizeCanvas() {
  const rect = shell.getBoundingClientRect();
  width = Math.max(320, Math.floor(rect.width));
  height = Math.max(460, Math.floor(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  player.clamp(width, height);
  background.init(width, height);
}

window.addEventListener("resize", resizeCanvas);

/* =========================================================
   GAME FLOW
========================================================= */
function startWave(waveNum, isNewSector = false) {
  wave = waveNum;
  saveCheckpointWave(waveNum);
  const prevSectorId = currentSector ? currentSector.id : 0;
  currentSector = getSectorForWave(waveNum);
  const sectorChanged = isNewSector || currentSector.id !== prevSectorId;

  // Map wave progress smoothly to background planet approach (0 -> 3)
  const bgTarget = Math.min(3, (waveNum - 1) * 0.5);
  background.setSectorTarget(bgTarget);

  waveQueue = buildWaveQueue(waveNum, width, height);
  spawnTimer = 0.7;
  boss = null;
  bossPending = isBossWaveNumber(waveNum);

  if (sectorChanged) {
    showBanner(`${currentSector.code} // ${currentSector.name}`, currentSector.subtitle, currentSector.accent, 2.5);
    audio.playSectorFanfare();
  } else {
    showBanner(`WAVE ${waveNum}`, `${currentSector.name} — INCOMING`, currentSector.accent, 1.85);
    audio.playSectorFanfare();
  }

  audio.updateMusicMood(currentSector.id, currentSector.bpm, 1);
  syncHUD(true);
}

function startRun(initialWave = START_WAVE) {
  audio.ensureContext();
  score = 0;
  wave = initialWave;
  lives = MAX_LIVES;
  endlessMode = initialWave > CAMPAIGN_WAVES;
  runElapsed = 0;
  shardsCollectedRun = 0;
  resetCombo();
  maxComboMult = 1.0;

  shakeTime = 0;
  shakeStrength = 0;
  damageFlash = 0;
  deathSlowmoTimer = 0;
  waveBreakTimer = 0;
  boss = null;
  bossPending = false;

  playerBullets.length = 0;
  enemyBullets.length = 0;
  enemies.length = 0;
  powerups.length = 0;
  effects.clear();

  player.reset(width, height);
  currentSector = getSectorForWave(initialWave);
  const startBg = Math.min(3, (initialWave - 1) * 0.5);
  background.progress = startBg;
  background.setSectorTarget(startBg);

  gameState = STATE.PLAYING;
  startOverlay.classList.add("hidden");
  gameOverOverlay.classList.add("hidden");
  victoryOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  if (touch.seenTouch) touchBoostBtn.classList.remove("hidden");

  audio.startMusic(currentSector.id, currentSector.bpm, 1);
  startWave(initialWave, true);
}

function startNewCampaign() {
  startRun(START_WAVE);
}

function continueFromCheckpoint() {
  startRun(savedWave);
}

function startEndlessOverdrive() {
  audio.ensureContext();
  endlessMode = true;
  if (lives < MAX_LIVES) lives += 1;

  enemyBullets.length = 0;
  enemies.length = 0;
  boss = null;
  bossPending = false;
  waveBreakTimer = 0;
  player.invuln = 2.0;
  player.invulnMax = 2.0;

  gameState = STATE.PLAYING;
  victoryOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  if (touch.seenTouch) touchBoostBtn.classList.remove("hidden");

  startWave(wave + 1, true);
}

function triggerVictory() {
  gameState = STATE.VICTORY;
  overlayLockedUntil = performance.now() + 650;
  audio.setBoostActive(false);

  const isNewRecord = score > highScore;
  if (isNewRecord) {
    highScore = score;
    saveHighScore(highScore);
  }

  victoryScoreEl.textContent = score.toLocaleString("nl-NL");
  victoryComboEl.textContent = `x${maxComboMult.toFixed(1)}`;
  victoryTimeEl.textContent = formatTime(runElapsed);
  victoryHighScoreEl.textContent = highScore.toLocaleString("nl-NL");
  startHighScoreEl.textContent = highScore.toLocaleString("nl-NL");
  victoryRecordBadge.classList.toggle("show", isNewRecord);

  hud.classList.add("hidden");
  bossHud.classList.add("hidden");
  touchBoostBtn.classList.add("hidden");
  victoryOverlay.classList.remove("hidden");
  syncHUD(true);
}

function triggerGameOver() {
  gameState = STATE.GAMEOVER;
  overlayLockedUntil = performance.now() + 550;
  audio.setBoostActive(false);
  audio.updateMusicMood(1, 98, 0);

  const isNewRecord = score > highScore;
  if (isNewRecord) {
    highScore = score;
    saveHighScore(highScore);
  }

  finalScoreEl.textContent = score.toLocaleString("nl-NL");
  finalSectorEl.textContent = `S${Math.min(4, currentSector.id)} • W${wave}`;
  finalComboEl.textContent = `x${maxComboMult.toFixed(1)}`;
  overHighScoreEl.textContent = highScore.toLocaleString("nl-NL");
  startHighScoreEl.textContent = highScore.toLocaleString("nl-NL");
  newRecordBadge.classList.toggle("show", isNewRecord);

  hud.classList.add("hidden");
  bossHud.classList.add("hidden");
  touchBoostBtn.classList.add("hidden");
  gameOverOverlay.classList.remove("hidden");
  syncHUD(true);
}

/* =========================================================
   COMBAT & 5-STEP IMPACT CHOREOGRAPHY
========================================================= */
function handlePlayerImpact() {
  if (!player.isVulnerableToHit()) return;

  // Power-up Shield absorbs the hit cleanly
  if (player.shield) {
    player.shield = false;
    player.invuln = 1.4;
    player.invulnMax = 1.4;
    addShake(8, 0.24);
    effects.spawnShockwave(player.x, player.y, "#00f3ff", 95);
    effects.spawnParticles(player.x, player.y, "#00f3ff", 24, 90, 290, 2, 4.5);
    effects.spawnFloatingText(player.x, player.y - 26, "SHIELD BROKEN", "#00f3ff", 1.1);
    clearNearbyBullets(player.x, player.y, 130);
    audio.playShieldBreak();
    syncHUD(true);
    return;
  }

  // Real Hull Hit -> Step 1 & Step 2:
  // Cracks flash across ship + crisp ~135ms freeze with ZERO screen shake!
  lives -= 1;
  resetCombo();
  audio.setBoostActive(false);
  audio.playHullCrack();
  const isFatal = lives <= 0;
  player.beginCrackFreeze(isFatal);
  syncHUD(true);
}

function executePostFreezeShatter(isFatal) {
  // Step 3: Freeze ends -> NOW screen shake hits, ship shatters into flying hull pieces,
  // shockwave clears nearby bullets while enemies/world keep moving!
  damageFlash = isFatal ? 0.85 : 0.6;
  addShake(isFatal ? 18 : 14, isFatal ? 0.48 : 0.36);

  effects.spawnHullShatter(player.x, player.y, player.tilt, isFatal);
  effects.spawnShockwave(player.x, player.y, "#ff2a55", isFatal ? 165 : 120);
  effects.spawnParticles(player.x, player.y, "#00f3ff", isFatal ? 38 : 26, 90, 340, 2, 5);
  effects.spawnParticles(player.x, player.y, "#ff2a55", isFatal ? 32 : 20, 70, 280, 2, 4.5);
  if (isFatal) {
    effects.spawnParticles(player.x, player.y, "#ffe600", 30, 80, 380, 2.5, 5.5);
  }

  clearNearbyBullets(player.x, player.y, 180);
  effects.spawnFloatingText(
    player.x,
    player.y - 24,
    isFatal ? "HULL DESTROYED" : "-1 HULL",
    "#ff2a55",
    isFatal ? 1.35 : 1.2
  );
  audio.playShipShatter(isFatal);

  if (isFatal) {
    // Skip Step 4 (no reform!) — enter dramatic slow-mo death tail before Game Over
    gameState = STATE.DYING;
    deathSlowmoTimer = 1.05;
  }
}

function clearNearbyBullets(cx, cy, radius) {
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    if (Math.hypot(b.x - cx, b.y - cy) < radius) {
      effects.spawnParticles(b.x, b.y, "#ff2a55", 3, 30, 90, 1.5, 2.5, 0.3);
      enemyBullets.splice(i, 1);
    }
  }
}

function spawnPowerup(x, y, preferHighTier = false) {
  const r = Math.random();
  let kind;
  if (lives < MAX_LIVES && r < (preferHighTier ? 0.22 : 0.14)) {
    kind = "repair";
  } else if (preferHighTier) {
    // High-skill / boss drops heavily favor strong offensive power-ups!
    kind = r < 0.56 ? "pierce" : r < 0.84 ? "triple" : "shield";
  } else if (r < 0.48) {
    kind = "triple";
  } else if (r < 0.76) {
    kind = "shield";
  } else {
    kind = "pierce";
  }
  powerups.push({ x, y, kind, vy: 92, radius: 15, age: 0 });
}

function maybeDropPowerup(x, y, chance = 0.14, preferHighTier = false) {
  if (Math.random() > chance) return;
  spawnPowerup(x, y, preferHighTier);
}

function destroyEnemy(e, index) {
  enemies.splice(index, 1);
  addCombo(1);

  const pts = Math.round(e.points * comboMult);
  score += pts;

  const isHeavy = e.type === "cruiser" || e.type === "reflector" || e.type === "sweeper";
  effects.spawnParticles(e.x, e.y, e.color, isHeavy ? 32 : 16, 65, isHeavy ? 300 : 210, 2, isHeavy ? 5 : 3.8);
  effects.spawnParticles(e.x, e.y, "#ffffff", isHeavy ? 10 : 5, 40, 170, 1.5, 3);
  effects.spawnShockwave(e.x, e.y, e.color, isHeavy ? 88 : 44);
  effects.spawnDataShards(e.x, e.y, e.shards || 2, 35);

  effects.spawnFloatingText(e.x, e.y, `+${pts}`, isHeavy ? "#ffe600" : "#ffffff", isHeavy ? 1.2 : 0.98);

  if (e.type === "cruiser") addShake(9, 0.28);
  audio.playExplosion(isHeavy);

  // Reward hitting fast/tricky enemies with much higher chance of strong power-ups!
  const dropConfig = {
    probe: [0.11, false],
    relay: [0.16, false],
    weaver: [0.15, false],
    flanker: [0.38, true],
    interceptor: [0.38, true],
    sweeper: [0.42, true],
    reflector: [0.45, true],
    cruiser: [0.42, true]
  };
  const [dropChance, highTier] = dropConfig[e.type] || [0.14, false];
  maybeDropPowerup(e.x, e.y, dropChance, highTier);
}

/* =========================================================
   MAIN UPDATE LOOP
========================================================= */
function update(realDt) {
  // Strictly freeze EVERYTHING when paused!
  if (gameState === STATE.PAUSED) {
    return;
  }

  // Step 2 of impact choreography: 100% crisp hit-stop freeze (no movement, no shake!)
  if (gameState === STATE.PLAYING && player.isInHitStop()) {
    const shatterResult = player.tickHitStop(realDt);
    if (shatterResult === "shatter_survive") {
      executePostFreezeShatter(false);
    } else if (shatterResult === "shatter_fatal") {
      executePostFreezeShatter(true);
    }
    return;
  }

  // Dramatic slow-mo tail after final death so player sees their ship shatter before Game Over
  let dt = realDt;
  if (gameState === STATE.DYING) {
    deathSlowmoTimer -= realDt;
    dt = realDt * 0.34;
    if (deathSlowmoTimer <= 0) {
      triggerGameOver();
      return;
    }
  }

  const isActiveRun = gameState === STATE.PLAYING || gameState === STATE.DYING;
  const bgSpeed = isActiveRun ? 1 + (wave - 1) * 0.06 : 0.42;
  background.update(dt, width, height, bgSpeed, gameState === STATE.PLAYING && player.boosting);

  // Screen juice decay (never runs during CRACK_FREEZE because we returned above!)
  if (shakeTime > 0) {
    shakeTime = Math.max(0, shakeTime - realDt);
    if (shakeTime === 0) shakeStrength = 0;
  }
  if (damageFlash > 0) {
    damageFlash = Math.max(0, damageFlash - realDt * 1.5);
  }
  if (bannerTimer > 0) {
    bannerTimer = Math.max(0, bannerTimer - realDt);
  }
  if (reflectTextCooldown > 0) {
    reflectTextCooldown = Math.max(0, reflectTextCooldown - realDt);
  }

  if (!isActiveRun) {
    effects.update(dt, width, height, null, null, null, null);
    return;
  }

  if (gameState === STATE.PLAYING) {
    runElapsed += dt;
  }

  // Combo decay
  if (comboTimer > 0) {
    comboTimer = Math.max(0, comboTimer - dt);
    if (comboTimer === 0) resetCombo();
  }

  // Player update (runs during ALIVE, SHATTERED, REFORMING, DEAD)
  let ix = 0;
  let iy = 0;
  if (keys["ArrowLeft"] || keys["KeyA"]) ix -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) ix += 1;
  if (keys["ArrowUp"] || keys["KeyW"]) iy -= 1;
  if (keys["ArrowDown"] || keys["KeyS"]) iy += 1;

  const firePressed = Boolean(keys["Space"] || touch.fireHeld);
  const playerEvents = player.update(
    dt,
    width,
    height,
    { ix, iy, fire: firePressed, touchActive: touch.active },
    effects
  );

  audio.setBoostActive(false);

  if (playerEvents.startedReform) {
    audio.playShipReform();
  }
  if (playerEvents.reformed) {
    effects.spawnShockwave(player.x, player.y, "#00f3ff", 64, 0.26);
  }
  if (playerEvents.firedBullets) {
    for (const b of playerEvents.firedBullets) playerBullets.push(b);
    audio.playLaser(playerEvents.fireMode);
  }

  // Wave & Boss spawning
  if (gameState === STATE.PLAYING) {
    if (waveQueue.length > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const entry = waveQueue.shift();
        enemies.push(createEnemy(entry.type, width, height, wave, entry.opts));
        spawnTimer = waveQueue.length > 0 ? waveQueue[0].delay : 0.4;
      }
    } else if (enemies.length === 0) {
      if (bossPending && !boss) {
        // Spawn AETHERION CORE Boss!
        bossPending = false;
        boss = new HomeworldBoss(width, wave);
        showBanner("WARNING // BOSS", boss.name, "#ff007f", 2.4);
        audio.playBossWarning();
        audio.updateMusicMood(4, 134, 2);
      } else if (!boss) {
        waveBreakTimer += dt;
        if (waveBreakTimer >= 1.35) {
          waveBreakTimer = 0;
          startWave(wave + 1);
        }
      }
    }
  }

  // Update Boss
  if (boss) {
    boss.update(dt, width, height, player, enemyBullets, effects, audio, {
      addShake,
      onPhaseShift: (bx, by) => {
        // Guaranteed strong power-up drop on every boss phase transition!
        spawnPowerup(bx, by, true);
      },
      onSpawnMinions: (bx, by, newPhase) => {
        // Launch two agile 1-HP escort drones straight from the boss's sides on phase break!
        const leftX = Math.max(40, bx - 54);
        const rightX = Math.min(width - 40, bx + 54);
        enemies.push(
          createEnemy("interceptor", width, height, wave, { x: leftX, y: by + 16, vx: -135 }),
          createEnemy("interceptor", width, height, wave, { x: rightX, y: by + 16, vx: 135 })
        );
        if (newPhase === 3) {
          // Extra flanker pair for the exposed Phase 3 climax!
          enemies.push(
            createEnemy("flanker", width, height, wave, { fromLeft: true, y: height * 0.38 }),
            createEnemy("flanker", width, height, wave, { fromLeft: false, y: height * 0.48 })
          );
        }
      },
      onDefeated: () => {
        const bonus = Math.round(3000 * comboMult);
        score += bonus;
        effects.spawnFloatingText(boss.x, boss.y, `CONQUEST +${bonus}`, "#00f59b", 1.45);
        boss = null;
        if (!endlessMode && wave === CAMPAIGN_WAVES) {
          setTimeout(() => {
            if (gameState === STATE.PLAYING) triggerVictory();
          }, 850);
        } else {
          // Endless Overdrive boss defeated -> bonus life + continue!
          if (lives < MAX_LIVES) lives += 1;
          waveBreakTimer = 0;
          audio.updateMusicMood(currentSector.id, currentSector.bpm, 1);
        }
      }
    });
  }

  // Update player bullets
  for (let i = playerBullets.length - 1; i >= 0; i--) {
    const b = playerBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -36 || b.x < -36 || b.x > width + 36) {
      playerBullets.splice(i, 1);
      continue;
    }

    // Check bullet vs Boss
    if (boss && boss.state === "fighting") {
      const res = boss.handleBulletHit(b, effects, audio);
      if (res.hit) {
        if (res.reflected) {
          // Bounce player's own laser straight back down as a blazing crimson reflected beam!
          const angle = Math.atan2(player.y - res.by, player.x - res.bx) * 0.35 + (Math.PI / 2) * 0.65;
          const spd = 390;
          enemyBullets.push({
            x: res.bx,
            y: res.by + 10,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            radius: 6.5,
            color: "#ff1e56",
            reflected: true
          });
          if (reflectTextCooldown <= 0) {
            effects.spawnFloatingText(res.bx, res.by + 26, "REFLECTED!", "#ff4d6d", 1.12);
            reflectTextCooldown = 0.45;
          }
        }
        if (res.turretDestroyed) {
          score += Math.round(1000 * comboMult);
          addCombo(3);
          addShake(10, 0.28);
          // Guaranteed strong power-up drop when destroying either boss wing turret!
          spawnPowerup(boss.x + res.turretDestroyed.ox, boss.y + res.turretDestroyed.oy, true);
        }
        playerBullets.splice(i, 1);
        continue;
      }
    }
  }

  // Update enemy bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y > height + 30 || b.y < -30 || b.x < -30 || b.x > width + 30) {
      enemyBullets.splice(i, 1);
      continue;
    }

    // Leave blazing spark trail behind reflected lasers so player clearly sees the bounce!
    if (b.reflected && Math.random() < dt * 36) {
      effects.spawnDirectedParticle(
        b.x + (Math.random() - 0.5) * 4,
        b.y + (Math.random() - 0.5) * 4,
        -b.vx * 0.15 + (Math.random() - 0.5) * 45,
        -b.vy * 0.15 + (Math.random() - 0.5) * 45,
        Math.random() < 0.5 ? "#ff1e56" : "#80f9ff",
        2.4,
        0.2
      );
    }

    // Only collide when player is genuinely vulnerable (fixes invuln eating bullets invisibly)
    if (player.isVulnerableToHit()) {
      const dist = Math.hypot(b.x - player.x, b.y - player.y);
      if (dist < b.radius + player.getHitboxRadius()) {
        enemyBullets.splice(i, 1);
        handlePlayerImpact();
        if (player.isInHitStop()) return;
      }
    }
  }

  // Update enemies & collisions
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const alive = updateEnemy(e, dt, width, height, wave, player, enemyBullets, effects, audio);
    if (!alive) {
      enemies.splice(i, 1);
      continue;
    }

    // Player bullets vs Enemy
    let destroyed = false;
    for (let j = playerBullets.length - 1; j >= 0; j--) {
      const b = playerBullets[j];
      if (b.hitIds && b.hitIds.has(e.id)) continue;

      const hitR = e.type === "reflector" && e.shieldActive ? e.radius + 10 : e.radius + 6;
      if (Math.hypot(b.x - e.x, b.y - e.y) < hitR) {
        // Reflector active shield bounces player shots back!
        if (e.type === "reflector" && e.shieldActive && b.y > e.y - 6) {
          playerBullets.splice(j, 1);
          e.reflectFlash = 0.16;
          const angle = Math.atan2(player.y - e.y, player.x - e.x) + (Math.random() - 0.5) * 0.14;
          const spd = 380;
          enemyBullets.push({
            x: b.x,
            y: b.y + 8,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            radius: 6.2,
            color: "#ff1e56",
            reflected: true
          });
          effects.spawnShockwave(b.x, b.y, "#ffffff", 32, 0.18);
          effects.spawnShockwave(b.x, b.y, "#ff1e56", 46, 0.24);
          effects.spawnParticles(b.x, b.y, "#ffffff", 8, 80, 220, 2, 3.8, 0.26);
          effects.spawnParticles(b.x, b.y, "#80f9ff", 8, 60, 190, 1.8, 3.4, 0.28);
          audio.playReflect();
          if (reflectTextCooldown <= 0) {
            effects.spawnFloatingText(e.x, e.y - 24, "REFLECTED!", "#ff4d6d", 1.05);
            reflectTextCooldown = 0.45;
          }
          continue;
        }

        // Normal hit
        e.hp -= b.dmg;
        e.hitFlash = 0.085;
        effects.spawnParticles(b.x, b.y, b.color, 5, 45, 140, 1.5, 2.8, 0.35);

        if (b.pierce > 0) {
          b.pierce -= 1;
          b.hitIds.add(e.id);
        } else {
          playerBullets.splice(j, 1);
        }

        if (e.hp <= 0) {
          destroyEnemy(e, i);
          destroyed = true;
          break;
        } else {
          audio.playHit();
        }
      }
    }
    if (destroyed) continue;

    // Enemy body vs Player (ONLY when player is genuinely vulnerable — fixes invuln ramming bug!)
    if (player.isVulnerableToHit()) {
      const distPlayer = Math.hypot(e.x - player.x, e.y - player.y);
      if (distPlayer < e.radius + player.getHitboxRadius()) {
        destroyEnemy(e, i);
        handlePlayerImpact();
        if (player.isInHitStop()) return;
      }
    }
  }

  // Boss body collision (only if player flies directly into the boss hull while vulnerable)
  if (boss && boss.state === "fighting" && player.isVulnerableToHit()) {
    if (Math.hypot(boss.x - player.x, boss.y - player.y) < boss.radius + player.getHitboxRadius()) {
      handlePlayerImpact();
      if (player.isInHitStop()) return;
    }
  }

  // Update Power-ups
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.age += dt;
    p.y += p.vy * dt;
    p.x += Math.sin(p.age * 4) * 22 * dt;
    if (p.y > height + 32) {
      powerups.splice(i, 1);
      continue;
    }
    if (player.canBeControlled() && Math.hypot(p.x - player.x, p.y - player.y) < p.radius + player.radius + 7) {
      powerups.splice(i, 1);
      audio.playPowerup();
      const col = p.kind === "repair" ? "#00f59b" : p.kind === "pierce" ? "#e066ff" : p.kind === "shield" ? "#00f3ff" : "#ffe600";
      effects.spawnParticles(p.x, p.y, col, 18, 60, 220, 2, 4);
      effects.spawnShockwave(p.x, p.y, col, 58);

      if (p.kind === "triple") {
        player.tripleTimer = player.tripleDuration;
        effects.spawnFloatingText(p.x, p.y - 12, "3X LASER!", col, 1.15);
      } else if (p.kind === "pierce") {
        player.pierceTimer = player.pierceDuration;
        effects.spawnFloatingText(p.x, p.y - 12, "OVERCHARGE!", col, 1.15);
      } else if (p.kind === "repair") {
        if (lives < MAX_LIVES) {
          lives += 1;
          effects.spawnFloatingText(p.x, p.y - 12, "+1 HULL REPAIR", col, 1.2);
        } else {
          score += 500;
          effects.spawnFloatingText(p.x, p.y - 12, "+500 FULL HULL", col, 1.1);
        }
      } else {
        if (player.shield) {
          score += 300;
          effects.spawnFloatingText(p.x, p.y - 12, "+300 SHIELD BONUS", col, 1.1);
        } else {
          player.shield = true;
          effects.spawnFloatingText(p.x, p.y - 12, "SHIELD ACTIEF!", col, 1.15);
        }
      }
    }
  }

  // Update Effects, Shards & Horizontal Sweep Lasers
  effects.update(
    dt,
    width,
    height,
    player,
    (shard) => {
      shardsCollectedRun += 1;
      addCombo(1);
      const pts = Math.round(shard.value * comboMult);
      score += pts;
      effects.spawnParticles(shard.x, shard.y, "#00ff9d", 6, 40, 125, 1.5, 2.8, 0.28);
      if (shardsCollectedRun === 1) {
        effects.spawnFloatingText(shard.x, shard.y - 14, "ENERGY SHARD • COMBO+", "#00ff9d", 1.0);
      }
      audio.playShard(comboMult);
    },
    () => {
      audio.playLaserBeam();
      addShake(5, 0.16);
    },
    () => {
      handlePlayerImpact();
    }
  );

  syncHUD(false);
}

/* =========================================================
   RENDERING
========================================================= */
function drawBullets() {
  // Player lasers
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < playerBullets.length; i++) {
    const b = playerBullets[i];
    const angle = Math.atan2(b.vy, b.vx);
    const tx = b.x - Math.cos(angle) * b.len;
    const ty = b.y - Math.sin(angle) * b.len;

    ctx.strokeStyle = b.color;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = b.pierce > 0 ? 6 : 4.2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = b.pierce > 0 ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }
  ctx.restore();

  // Enemy danger bolts (directional crimson plasma darts — unmistakably hostile vs green shards!)
  ctx.save();
  for (let i = 0; i < enemyBullets.length; i++) {
    const b = enemyBullets[i];
    const col = b.color || "#ff1e56";
    const angle = Math.atan2(b.vy, b.vx);
    const r = b.radius;

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(angle);

    if (b.reflected) {
      // Unmistakable reflected player laser bolt shooting back downward!
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "#ff1e56";
      ctx.globalAlpha = 0.58;
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-20, 0);
      ctx.stroke();

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#ff1e56";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-19, 0);
      ctx.stroke();

      // Blazing cyan-white reflected core showing it was YOUR laser bounced back!
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-15, 0);
      ctx.stroke();

      // Sharp chevron arrowhead pointing in travel direction
      ctx.fillStyle = "#ff4d6d";
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.lineTo(9, -6);
      ctx.lineTo(11, 0);
      ctx.lineTo(9, 6);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
      continue;
    }

    if (b.shape === "needle") {
      // Sleek fiery-orange turret laser needle (clearly distinct from core darts!)
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-14, 0);
      ctx.stroke();

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-13, 0);
      ctx.stroke();

      ctx.strokeStyle = "#fff1e6";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-8, 0);
      ctx.stroke();

      ctx.restore();
      continue;
    }

    // Outer crimson danger halo
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.34;
    ctx.beginPath();
    ctx.ellipse(-r * 0.4, 0, r * 2.2, r * 1.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sharp directional plasma dart body
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = col;
    ctx.strokeStyle = "#590018";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(r * 1.65, 0);
    ctx.lineTo(-r * 0.4, -r * 0.92);
    ctx.lineTo(-r * 1.45, 0);
    ctx.lineTo(-r * 0.4, r * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hot white-pink core streak
    ctx.fillStyle = "#ffe5ec";
    ctx.beginPath();
    ctx.moveTo(r * 0.95, 0);
    ctx.lineTo(-r * 0.35, -r * 0.38);
    ctx.lineTo(-r * 0.75, 0);
    ctx.lineTo(-r * 0.35, r * 0.38);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
  ctx.restore();
}

function drawPowerups() {
  for (let i = 0; i < powerups.length; i++) {
    const p = powerups[i];
    const pulse = 1 + Math.sin(p.age * 7) * 0.09;
    const col = p.kind === "repair" ? "#00f59b" : p.kind === "pierce" ? "#e066ff" : p.kind === "shield" ? "#00f3ff" : "#ffe600";
    const label = p.kind === "repair" ? "+1" : p.kind === "pierce" ? "OV" : p.kind === "shield" ? "S" : "3X";

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = col;
    ctx.fillStyle = "rgba(8, 12, 28, 0.78)";
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(16, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(-16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 11px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }
}

function drawBanner() {
  if (bannerTimer <= 0 || gameState !== STATE.PLAYING) return;
  const t = bannerTimer / bannerMax;
  const alpha = t > 0.82 ? (1 - t) / 0.18 : t < 0.25 ? t / 0.25 : 1;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 32px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = bannerColor;
  ctx.shadowBlur = 24;
  ctx.fillText(bannerTitle, width * 0.5, height * 0.31);

  ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = bannerColor;
  ctx.shadowColor = bannerColor;
  ctx.shadowBlur = 12;
  ctx.fillText(bannerSub, width * 0.5, height * 0.31 + 30);
  ctx.restore();
}

function drawPauseOverlay() {
  if (gameState !== STATE.PAUSED) return;
  ctx.save();
  ctx.fillStyle = "rgba(4, 6, 18, 0.7)";
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 38px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "#00f3ff";
  ctx.shadowColor = "#00f3ff";
  ctx.shadowBlur = 22;
  ctx.fillText("GEPAUZEERD", width * 0.5, height * 0.46);
  ctx.shadowBlur = 0;
  ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "#c4d4f2";
  ctx.fillText("Druk op P of Escape om verder te spelen", width * 0.5, height * 0.46 + 38);
  ctx.restore();
}

function drawHitboxes() {
  if (!showHitboxes) return;
  if (gameState !== STATE.PLAYING && gameState !== STATE.PAUSED && gameState !== STATE.DYING) return;

  ctx.save();
  ctx.shadowBlur = 0;

  // Player exact collision circle + center crosshair
  if (player.phase === PLAYER_PHASE.ALIVE || player.phase === PLAYER_PHASE.CRACK_FREEZE || player.phase === PLAYER_PHASE.REFORMING) {
    const r = player.getHitboxRadius();
    const isSmall = !player.firing;
    ctx.strokeStyle = isSmall ? "#ffffff" : "#00ff9d";
    ctx.fillStyle = isSmall ? "rgba(255, 255, 255, 0.16)" : "rgba(0, 255, 157, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crosshair at exact center
    ctx.beginPath();
    ctx.moveTo(player.x - 4, player.y);
    ctx.lineTo(player.x + 4, player.y);
    ctx.moveTo(player.x, player.y - 4);
    ctx.lineTo(player.x, player.y + 4);
    ctx.stroke();

    ctx.fillStyle = isSmall ? "#ffffff" : "#00ff9d";
    ctx.font = "700 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`r=${r}`, player.x, player.y + r + 11);
  }

  // Enemy exact collision circles
  ctx.lineWidth = 1.3;
  ctx.setLineDash([4, 3]);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    ctx.strokeStyle = "#ffe600";
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.stroke();

    if (e.type === "reflector" && e.shieldActive) {
      ctx.strokeStyle = "#80f9ff";
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Boss core + active turret hitboxes
  if (boss && boss.state === "fighting") {
    ctx.strokeStyle = "#ffe600";
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.radius, 0, Math.PI * 2);
    ctx.stroke();
    for (const t of boss.turrets) {
      if (!t.alive) continue;
      ctx.beginPath();
      ctx.arc(boss.x + t.ox, boss.y + t.oy, t.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Enemy bullet hitboxes
  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
  ctx.lineWidth = 1;
  for (let i = 0; i < enemyBullets.length; i++) {
    const b = enemyBullets[i];
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Active sweep laser exact damage band
  ctx.strokeStyle = "#ffe600";
  ctx.setLineDash([6, 4]);
  for (let i = 0; i < effects.hazardBeams.length; i++) {
    const b = effects.hazardBeams[i];
    if (b.timer >= b.warningDuration) {
      ctx.beginPath();
      ctx.moveTo(0, b.y - b.halfHeight);
      ctx.lineTo(width, b.y - b.halfHeight);
      ctx.moveTo(0, b.y + b.halfHeight);
      ctx.lineTo(width, b.y + b.halfHeight);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function render(nowMs) {
  ctx.save();

  // IMPORTANT: Screen shake NEVER runs during CRACK_FREEZE hit-stop!
  if (!player.isInHitStop() && shakeTime > 0 && shakeStrength > 0) {
    const sx = (Math.random() - 0.5) * 2 * shakeStrength;
    const sy = (Math.random() - 0.5) * 2 * shakeStrength;
    ctx.translate(sx, sy);
  }

  background.draw(ctx, width, height, currentSector, player.boosting && gameState === STATE.PLAYING);

  effects.drawHazardBeams(ctx, width);
  effects.drawShards(ctx, player);
  drawPowerups();
  drawBullets();

  for (let i = 0; i < enemies.length; i++) {
    drawEnemy(ctx, enemies[i]);
  }
  if (boss) boss.draw(ctx);

  if (gameState === STATE.PLAYING || gameState === STATE.PAUSED || gameState === STATE.DYING) {
    player.draw(ctx, nowMs);
  }

  effects.drawEffects(ctx);
  drawHitboxes();
  drawBanner();

  ctx.restore();

  // Subtle crimson vignette flash after shatter (NOT during freeze!)
  if (!player.isInHitStop() && damageFlash > 0) {
    const grad = ctx.createRadialGradient(
      width * 0.5, height * 0.5, Math.min(width, height) * 0.24,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.72
    );
    grad.addColorStop(0, "rgba(255, 42, 85, 0)");
    grad.addColorStop(1, `rgba(255, 42, 85, ${(damageFlash * 0.65).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  drawPauseOverlay();
}

/* =========================================================
   BOOT & ANIMATION LOOP
========================================================= */
let lastTime = performance.now();

function loop(now) {
  const realDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  update(realDt);
  render(now);

  requestAnimationFrame(loop);
}

initLivesDOM();
startHighScoreEl.textContent = highScore.toLocaleString("nl-NL");
syncContinueButtons();
resizeCanvas();
player.reset(width, height);
syncHUD(true);
requestAnimationFrame(loop);
