// Emberwick Labyrinth II: nine depths, hunting wisps, flare stuns and the Keeper.
import { DIRS, cellAt, cellKey, findPath } from "./maze-generator.js";
import {
  createRun, revealAround, exploredPercent, formatClock, displaySeconds,
  computeScore, computeGrade, currentObjective, addFloater, burstParticles,
  unlockAchievement
} from "./game-state.js";
import { drawGame, mazeGeometry } from "./renderer.js";
import { drawMinimap } from "./minimap.js";
import { attachInput, attachSwipe, canvasCellFromClick } from "./input.js";
import { SoundEngine } from "./audio.js";
import { LEVEL_DEFS } from "./levels.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const minimapCanvas = document.getElementById("minimapCanvas");
const minimapCtx = minimapCanvas.getContext("2d");
const sound = new SoundEngine();
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

let levelIndex = 0;
let unlockedLevel = Number(localStorage.getItem("emberwick-unlocked") || 0);
let totalScore = 0;
let run = null;
let dashHeld = false;
let paused = false;
let mapZoomed = false;
let mode = "campaign";
let difficulty = "classic";
let endlessDepth = 0;
let lastTimestamp = performance.now();
let currentGeometry = null;

const ui = {};
for (const id of ["levelName", "levelBadge", "timerValue", "stepsValue", "starsValue", "relicsValue",
  "heartsValue", "flaresValue", "scoreValue", "bestValue", "mapValue", "keyValue", "comboValue",
  "gradeValue", "messageText", "objectiveText", "overlay", "overlayTitle", "overlayText",
  "overlayButton", "dashFill", "parValue", "keeperRow", "keeperFill", "keeperHp"]) {
  ui[id] = document.getElementById(id);
}

// Level buttons are built from the nine depth definitions.
const levelNav = document.getElementById("levelNav");
LEVEL_DEFS.forEach((def, i) => {
  const button = document.createElement("button");
  button.className = "level-button";
  button.type = "button";
  button.textContent = `${i + 1} ${def.short}`;
  button.addEventListener("click", () => {
    if (mode !== "campaign") setMode("campaign");
    if (i <= unlockedLevel || shotMode) startLevel(i);
  });
  levelNav.appendChild(button);
});

function dailySeed() {
  const now = new Date();
  return now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
}

function bestKey() {
  return `emberwick-best-${mode}-${difficulty}-${mode === "endless" ? endlessDepth : levelIndex}`;
}

function startLevel(index, seed = Math.floor(Math.random() * 1e9)) {
  levelIndex = index;
  const runMode = mode === "daily" ? "campaign" : mode;
  run = createRun(mode === "endless" ? endlessDepth : index, seed, { mode: runMode, difficulty });
  run.objective = currentObjective(run);
  paused = false;
  ui.overlay.classList.add("hidden");
  document.documentElement.style.setProperty("--accent", run.def.theme.accent);
  document.documentElement.style.setProperty("--panel", run.def.theme.panel);
  if (mode === "daily") run.message = `Daily garden ${dailySeed()}: same maze for everyone today.`;
  if (run.keeper) run.message = "The Keeper hunts this depth. Three flares will banish it!";
  updateHud();
}

function setMode(nextMode) {
  mode = nextMode;
  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });
  totalScore = 0;
  if (mode === "daily") startLevel(4, dailySeed());
  else if (mode === "endless") { endlessDepth = 0; startLevel(0); }
  else startLevel(levelIndex);
}

function blockedCells() {
  const blocked = new Set();
  for (const [key, door] of run.maze.doors) {
    if (!door.open && !run.keysHeld.has(door.id)) blocked.add(key);
  }
  return blocked;
}

function tryStep(directionName) {
  if (!run || run.status !== "playing" || run.moving) return false;
  const dir = DIRS.find((d) => d.name === directionName);
  const player = run.player;
  player.facing = directionName;
  const current = cellAt(run.maze, player.x, player.y);
  if (current.walls[dir.wall]) {
    sound.bump();
    run.shake = Math.max(run.shake, 0.14);
    return false;
  }
  const target = { x: player.x + dir.dx, y: player.y + dir.dy };
  const door = run.maze.doors.get(cellKey(target.x, target.y));
  if (door && !door.open) {
    if (run.keysHeld.has(door.id)) {
      door.open = true;
      run.keysHeld.delete(door.id);
      run.message = `${door.label} turns. The gate swings open!`;
      sound.unlockDoor();
      burstParticles(run, target.x, target.y, door.color, 26);
      addFloater(run, target.x, target.y, "GATE OPEN", door.color);
    } else {
      run.message = `Locked. You need the ${door.label} first.`;
      sound.lockedDoor();
      run.shake = Math.max(run.shake, 0.22);
      updateHud();
      return false;
    }
  }
  run.moving = {
    fromX: player.x, fromY: player.y, toX: target.x, toY: target.y,
    progress: 0, speed: dashHeld && run.dashEnergy > 0.05 ? 7.2 : 4.4
  };
  if (dashHeld && run.dashEnergy > 0.05) {
    run.dashEnergy = Math.max(0, run.dashEnergy - 0.16);
    sound.dash();
  }
  return true;
}

// Chaining pickups inside the combo window multiplies the celebration (and score).
function chainCombo(x, y) {
  run.combo = run.comboTimer > 0 ? run.combo + 1 : 1;
  run.comboTimer = 9;
  run.bestCombo = Math.max(run.bestCombo, run.combo);
  if (run.combo >= 3) addFloater(run, x, y, `COMBO ×${run.combo}`, "#ff9de2");
  if (run.combo >= 5 && unlockAchievement(run, "combo5", "Combo ×5 — Lantern Streak")) sound.achievement();
}

function arriveAtCell() {
  const player = run.player;
  run.steps++;
  run.trail.push({ x: player.x, y: player.y });
  if (run.trail.length > 90) run.trail.shift();
  revealAround(run, player.x, player.y, 3);
  sound.step();
  const key = cellKey(player.x, player.y);

  if (run.maze.stars.has(key)) {
    run.maze.stars.delete(key);
    run.starsCollected++;
    chainCombo(player.x, player.y);
    run.message = `Star lantern lit (${run.starsCollected}/${run.def.stars}). +250`;
    sound.pickupStar();
    burstParticles(run, player.x, player.y, "#ffd166", 22);
    addFloater(run, player.x, player.y, "+250 STAR");
    if (run.starsCollected >= run.def.stars &&
        unlockAchievement(run, "all-stars", "Every star lit")) sound.achievement();
  }
  if (run.maze.relics.has(key)) {
    run.maze.relics.delete(key);
    run.relicsCollected++;
    chainCombo(player.x, player.y);
    run.message = `Moon relic claimed (${run.relicsCollected}/${run.def.relics}). +400`;
    sound.relic();
    burstParticles(run, player.x, player.y, "#e0aaff", 30);
    addFloater(run, player.x, player.y, "+400 RELIC", "#e0aaff");
    if (run.relicsCollected >= run.def.relics &&
        unlockAchievement(run, "relic-hunter", "Relic Hunter — all moon relics")) sound.achievement();
  }
  if (run.maze.flares.has(key)) {
    run.maze.flares.delete(key);
    run.flares = Math.min(6, run.flares + 1);
    run.message = `Lantern oil found. Flares: ${run.flares} (Space/F).`;
    sound.pickupStar();
    burstParticles(run, player.x, player.y, "#ff9f1c", 20);
    addFloater(run, player.x, player.y, "+1 FLARE", "#ff9f1c");
  }
  if (run.maze.wells.has(key)) {
    run.maze.wells.delete(key);
    run.wellsUsed++;
    if (run.hearts < run.maxHearts) {
      run.hearts++;
      run.message = "The moonwell mends you. +1 heart.";
      addFloater(run, player.x, player.y, "+1 HEART", "#4cc9f0");
    } else {
      run.flares = Math.min(6, run.flares + 1);
      run.message = "Already whole — the moonwell tops up your flares instead.";
      addFloater(run, player.x, player.y, "+1 FLARE", "#4cc9f0");
    }
    sound.heal();
    burstParticles(run, player.x, player.y, "#4cc9f0", 28);
  }
  const lever = run.maze.levers.get(key);
  if (lever && !lever.pulled) {
    lever.pulled = true;
    run.leversPulled++;
    const a = cellAt(run.maze, lever.wallA.x, lever.wallA.y);
    const b = cellAt(run.maze, lever.wallB.x, lever.wallB.y);
    if (a && b) { a.walls[lever.wallIndex] = false; b.walls[lever.opposite] = false; }
    revealAround(run, lever.wallA.x, lever.wallA.y, 2);
    run.message = "Rune lever pulled — a secret hedge shortcut grinds open somewhere!";
    sound.lever();
    burstParticles(run, player.x, player.y, "#80ed99", 26);
    addFloater(run, player.x, player.y, "SECRET OPEN +150", "#80ed99");
    if (unlockAchievement(run, "secret", "Secret Keeper — lever pulled")) sound.achievement();
  }
  const keyItem = run.maze.keys.get(key);
  if (keyItem && !keyItem.taken) {
    keyItem.taken = true;
    run.keysHeld.add(keyItem.id);
    chainCombo(player.x, player.y);
    run.message = `${keyItem.label} found! Carry it to the matching gate.`;
    sound.pickupKey();
    burstParticles(run, player.x, player.y, keyItem.color, 26);
    addFloater(run, player.x, player.y, keyItem.label.toUpperCase(), keyItem.color);
  }
  if (run.maze.traps.has(key) && run.invulnerableFor <= 0) {
    hurtPlayer(`Gloom thorns! -1 heart, +${run.difficulty.penalty} seconds.`);
  }
  const portal = run.maze.portals.get(key);
  if (portal && run.portalCooldown <= 0) {
    run.portalCooldown = 1.2;
    burstParticles(run, player.x, player.y, "#4cc9f0", 30);
    player.x = portal.x; player.y = portal.y;
    player.px = portal.x; player.py = portal.y;
    run.queuedPath = [];
    revealAround(run, player.x, player.y, 3);
    run.message = "The moon portal folds the garden around you.";
    sound.portal();
    burstParticles(run, player.x, player.y, "#f72585", 30);
    addFloater(run, player.x, player.y, "PORTAL", "#9be7ff");
  }
  if (exploredPercent(run) >= 80 &&
      unlockAchievement(run, "explorer", "Cartographer — 80% mapped")) sound.achievement();
  run.objective = currentObjective(run);
  if (player.x === run.maze.exit.x && player.y === run.maze.exit.y) finishLevel();
  updateHud();
}

// Space/F: burn a flare — stuns sentinels, banishes wisps, wounds the Keeper.
function useFlare() {
  if (!run || run.status !== "playing") return;
  if (run.flares <= 0) {
    run.message = "No flares left — find lantern oil (🔥) or a moonwell.";
    sound.lockedDoor();
    updateHud();
    return;
  }
  run.flares--;
  run.flareFlash = 0.9;
  run.shake = Math.max(run.shake, 0.25);
  revealAround(run, run.player.x, run.player.y, 6);
  sound.flare();
  burstParticles(run, run.player.x, run.player.y, "#fff3b0", 46);
  addFloater(run, run.player.x, run.player.y, "FLARE!", "#fff3b0");
  const near = (x, y, radius) =>
    Math.abs(x - run.player.x) + Math.abs(y - run.player.y) <= radius;
  for (const sentinel of run.sentinels) {
    if (near(Math.round(sentinel.x), Math.round(sentinel.y), 5)) sentinel.stunnedFor = 4;
  }
  for (const wisp of run.wisps) {
    if (!wisp.banished && near(wisp.x, wisp.y, 5)) {
      wisp.banished = true;
      run.wispsBanished++;
      chainCombo(wisp.x, wisp.y);
      sound.banish();
      burstParticles(run, wisp.x, wisp.y, "#9be7ff", 34);
      addFloater(run, wisp.x, wisp.y, "WISP BANISHED +300", "#9be7ff");
      if (unlockAchievement(run, "wisp", "Wisp Banisher")) sound.achievement();
    }
  }
  const keeper = run.keeper;
  if (keeper && !keeper.banished && near(keeper.x, keeper.y, 6)) {
    keeper.hp--;
    keeper.stunnedFor = 3.5;
    sound.keeperHit();
    burstParticles(run, keeper.x, keeper.y, "#ffd166", 44);
    if (keeper.hp <= 0) {
      keeper.banished = true;
      run.keeperBanished = true;
      run.message = "The Keeper shatters into lantern light! +2000";
      addFloater(run, keeper.x, keeper.y, "KEEPER BANISHED +2000", "#ffd166");
      if (unlockAchievement(run, "keeper", "Crownbreaker — Keeper banished")) sound.achievement();
    } else {
      run.message = `Flare sears the Keeper! ${keeper.hp} more hit${keeper.hp === 1 ? "" : "s"} to banish it.`;
      addFloater(run, keeper.x, keeper.y, `KEEPER HP ${keeper.hp}`, "#ff8fab");
    }
  }
  updateHud();
}

function hurtPlayer(message) {
  if (run.invulnerableFor > 0 || run.status !== "playing") return;
  run.hearts--;
  run.hitsTaken++;
  run.combo = 0;
  run.comboTimer = 0;
  run.penaltySeconds += run.difficulty.penalty;
  run.invulnerableFor = 1.6;
  run.shake = 0.7;
  run.message = message;
  sound.hurt();
  burstParticles(run, run.player.x, run.player.y, "#ff5d8f", 24);
  addFloater(run, run.player.x, run.player.y, `-1 HEART  +${run.difficulty.penalty}s`, "#ff8fab");
  if (run.hearts <= 0) {
    run.status = "lost";
    sound.loseRun();
    showOverlay("The lantern went out",
      `${run.def.name} wins this time. ${run.steps} steps, ${formatClock(displaySeconds(run))}, ` +
      `map ${exploredPercent(run)}% explored, ${run.relicsCollected} relics. Tip: flare (Space) stuns hunters.`,
      "Try this garden again");
  }
  updateHud();
}

function finishLevel() {
  run.status = "won";
  run.finishedAt = displaySeconds(run);
  run.score = computeScore(run);
  const grade = computeGrade(run);
  totalScore += run.score;
  if (mode === "campaign") {
    unlockedLevel = Math.max(unlockedLevel, Math.min(levelIndex + 1, LEVEL_DEFS.length - 1));
    localStorage.setItem("emberwick-unlocked", String(unlockedLevel));
  }
  const previousBest = Number(localStorage.getItem(bestKey()) || 0);
  const newBest = run.score > previousBest;
  if (newBest) localStorage.setItem(bestKey(), String(run.score));
  if (run.hitsTaken === 0 && unlockAchievement(run, "no-hit", "Untouched — no hearts lost")) sound.achievement();
  if (grade === "S" && unlockAchievement(run, "grade-s", "S Grade — Lantern Master")) sound.achievement();
  sound.winLevel();
  burstParticles(run, run.player.x, run.player.y, "#ffe66d", 70);
  burstParticles(run, run.player.x, run.player.y, run.def.theme.accent, 50);
  const last = mode === "campaign" && levelIndex >= LEVEL_DEFS.length - 1;
  const nextLabel = mode === "endless" ? "Descend deeper (endless)"
    : mode === "daily" ? "Replay today's daily"
    : last ? "Play again from the gate" : "Enter the next garden";
  showOverlay(
    last ? "👑 The Keeper's Crown is yours!" : `${run.def.name} cleared! Grade ${grade}`,
    `Grade ${grade} · time ${formatClock(run.finishedAt)} (par ${formatClock(run.def.parSeconds)}) · ` +
    `${run.steps} steps · ${run.starsCollected}/${run.def.stars} stars · ${run.relicsCollected}/${run.def.relics} relics · ` +
    `${run.hearts} hearts · combo ×${run.bestCombo} · map ${exploredPercent(run)}% · ` +
    `score ${run.score.toLocaleString()}${newBest ? " (new best!)" : ` (best ${previousBest.toLocaleString()})`} · ` +
    `total ${totalScore.toLocaleString()}`,
    nextLabel);
  updateHud();
}

function showOverlay(title, text, buttonLabel) {
  ui.overlayTitle.textContent = title;
  ui.overlayText.textContent = text;
  ui.overlayButton.textContent = buttonLabel;
  ui.overlay.classList.remove("hidden");
}

function updateSentinels(delta) {
  for (const sentinel of run.sentinels) {
    if (sentinel.stunnedFor > 0) { sentinel.stunnedFor -= delta; continue; }
    sentinel.progress += delta * sentinel.speed;
    while (sentinel.progress >= 1) {
      sentinel.progress -= 1;
      sentinel.index += sentinel.direction;
      if (sentinel.index >= sentinel.route.length - 1) { sentinel.index = sentinel.route.length - 1; sentinel.direction = -1; }
      if (sentinel.index <= 0) { sentinel.index = 0; sentinel.direction = 1; }
    }
    const from = sentinel.route[sentinel.index];
    const to = sentinel.route[Math.min(sentinel.route.length - 1, Math.max(0, sentinel.index + sentinel.direction))];
    sentinel.x = from.x + (to.x - from.x) * sentinel.progress;
    sentinel.y = from.y + (to.y - from.y) * sentinel.progress;
    const dx = sentinel.x - run.player.px;
    const dy = sentinel.y - run.player.py;
    if (run.status === "playing" && dx * dx + dy * dy < 0.24) {
      hurtPlayer(`A gloom sentinel caught you! -1 heart, +${run.difficulty.penalty}s.`);
    }
  }
}

// Wisps and the Keeper pathfind toward the lantern, one cell at a time.
function updateHunter(hunter, delta, interval, label) {
  if (!hunter || hunter.banished) return;
  hunter.px += (hunter.x - hunter.px) * Math.min(1, delta * 5);
  hunter.py += (hunter.y - hunter.py) * Math.min(1, delta * 5);
  if (hunter.stunnedFor > 0) { hunter.stunnedFor -= delta; return; }
  hunter.moveTimer -= delta;
  if (hunter.moveTimer <= 0 && run.status === "playing") {
    hunter.moveTimer = interval;
    const distance = Math.abs(hunter.x - run.player.x) + Math.abs(hunter.y - run.player.y);
    if (distance <= 16) {
      const path = findPath(run.maze, hunter, run.player, blockedCells());
      if (path.length > 1) { hunter.x = path[1].x; hunter.y = path[1].y; }
    }
  }
  const dx = hunter.px - run.player.px;
  const dy = hunter.py - run.player.py;
  if (run.status === "playing" && dx * dx + dy * dy < 0.3) {
    hurtPlayer(`${label} caught you! -1 heart, +${run.difficulty.penalty}s. Flare it with Space!`);
    hunter.stunnedFor = 2.5;
  }
}

function update(delta) {
  if (!run || paused) return;
  if (run.status === "playing") {
    run.elapsed += delta;
    run.dashEnergy = Math.min(1, run.dashEnergy + delta * 0.22);
    run.invulnerableFor = Math.max(0, run.invulnerableFor - delta);
    run.portalCooldown = Math.max(0, run.portalCooldown - delta);
    run.flareFlash = Math.max(0, run.flareFlash - delta * 1.6);
    if (run.comboTimer > 0 && !shotMode) {
      run.comboTimer -= delta;
      if (run.comboTimer <= 0) run.combo = 0;
    }
    if (!shotMode) updateSentinels(delta);
    const wispInterval = 0.95 / run.difficulty.enemySpeed;
    if (!shotMode) {
      for (const wisp of run.wisps) updateHunter(wisp, delta, wispInterval, "A hunting wisp");
      updateHunter(run.keeper, delta, 0.8 / run.difficulty.enemySpeed, "The Keeper");
    }
  }
  run.shake = Math.max(0, run.shake - delta * 2.4);
  for (const particle of run.particles) {
    particle.age += delta;
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += delta * 2.4;
  }
  run.particles = run.particles.filter((p) => p.age < p.life);
  for (const floater of run.floaters) floater.age += delta;
  run.floaters = run.floaters.filter((f) => f.age < 1.4);
  for (const toast of run.toasts) toast.age += delta;
  run.toasts = run.toasts.filter((t) => t.age < 3.2);

  if (run.moving) {
    run.moving.progress += delta * run.moving.speed;
    const t = Math.min(1, run.moving.progress);
    const eased = t * t * (3 - 2 * t);
    run.player.px = run.moving.fromX + (run.moving.toX - run.moving.fromX) * eased;
    run.player.py = run.moving.fromY + (run.moving.toY - run.moving.fromY) * eased;
    if (t >= 1) {
      run.player.x = run.moving.toX;
      run.player.y = run.moving.toY;
      run.player.px = run.player.x;
      run.player.py = run.player.y;
      run.moving = null;
      arriveAtCell();
    }
  } else if (run.status === "playing") {
    if (run.queuedPath.length) {
      const next = run.queuedPath[0];
      const dx = next.x - run.player.x;
      const dy = next.y - run.player.y;
      const dir = DIRS.find((d) => d.dx === dx && d.dy === dy);
      if (dir && tryStep(dir.name)) run.queuedPath.shift();
      else run.queuedPath = [];
    } else if (run.heldDirection) {
      tryStep(run.heldDirection);
    }
  }
}

function updateHud() {
  if (!run) return;
  ui.levelName.textContent = run.def.name;
  ui.levelBadge.textContent = mode === "endless" ? `♾ Depth ${endlessDepth + 1}`
    : mode === "daily" ? `📅 Daily ${dailySeed()}`
    : `Garden ${levelIndex + 1} / ${LEVEL_DEFS.length}`;
  ui.timerValue.textContent = formatClock(displaySeconds(run));
  ui.parValue.textContent = `par ${formatClock(run.def.parSeconds)}`;
  ui.stepsValue.textContent = String(run.steps);
  ui.starsValue.textContent = `${run.starsCollected} / ${run.def.stars}`;
  ui.relicsValue.textContent = `${run.relicsCollected} / ${run.def.relics || 0}`;
  ui.heartsValue.textContent = "♥".repeat(run.hearts) + "♡".repeat(Math.max(0, run.maxHearts - run.hearts));
  ui.flaresValue.textContent = String(run.flares);
  ui.scoreValue.textContent = (run.status === "won" ? totalScore : totalScore + computeScore(run)).toLocaleString();
  const best = Number(localStorage.getItem(bestKey()) || 0);
  ui.bestValue.textContent = best ? `best ${best.toLocaleString()}` : "best —";
  ui.comboValue.textContent = `×${run.combo}`;
  ui.gradeValue.textContent = computeGrade(run);
  ui.mapValue.textContent = `${exploredPercent(run)}%`;
  const held = [...run.keysHeld];
  ui.keyValue.textContent = held.length ? held.map((id) => `🗝 ${id}`).join("  ") : "—";
  ui.keyValue.style.color = held.length ? "#ffd166" : "";
  ui.messageText.textContent = run.message;
  if (run.objective) {
    ui.objectiveText.textContent =
      `🧭 ${run.objective.label} · ${run.objective.steps} steps · ${run.difficulty.label} ×${run.difficulty.scoreMul}`;
  }
  ui.dashFill.style.width = `${Math.round(run.dashEnergy * 100)}%`;
  if (run.keeper && !run.keeper.banished) {
    ui.keeperRow.classList.remove("hidden");
    ui.keeperFill.style.width = `${Math.round((run.keeper.hp / 3) * 100)}%`;
    ui.keeperHp.textContent = `${run.keeper.hp} flare${run.keeper.hp === 1 ? "" : "s"}`;
  } else {
    ui.keeperRow.classList.add("hidden");
  }
  document.querySelectorAll(".level-button").forEach((button, i) => {
    button.classList.toggle("active", mode === "campaign" && i === levelIndex);
    button.disabled = mode === "campaign" && i > unlockedLevel && !shotMode;
  });
}

function frame(timestamp) {
  const delta = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  update(delta);
  const time = timestamp / 1000;
  currentGeometry = drawGame(ctx, run, time);
  drawMinimap(minimapCtx, run, time, mapZoomed);
  if (run.status === "playing" && Math.floor(timestamp / 250) !== Math.floor((timestamp - delta * 1000) / 250)) updateHud();
  requestAnimationFrame(frame);
}

// Deterministic mid-run scenes for screenshots: real gameplay state, reached by walking the maze.
function setupShotScene(kind) {
  const scenes = {
    cover: { level: 8, seed: 20261213, walk: 0.42, stars: 6, relics: 2, message: "The Keeper hunts the Crown — flare it three times to banish it!" },
    play: { level: 2, seed: 777, walk: 0.34, stars: 3, relics: 1, message: "A wisp is hunting you — Space flares banish wisps and stun sentinels." },
    deep: { level: 6, seed: 424242, walk: 0.55, stars: 5, relics: 2, message: "Ember Vaults: relics, moonwells, secret levers and one bright way out." },
    finish: { level: 8, seed: 31337, walk: 1, stars: 10, relics: 4, message: "Exit reached!" }
  };
  const scene = scenes[kind] || scenes.cover;
  unlockedLevel = LEVEL_DEFS.length - 1;
  startLevel(scene.level, scene.seed);
  const path = findPath(run.maze, run.maze.start, run.maze.exit);
  const targetIndex = Math.floor((path.length - 1) * scene.walk);
  for (let i = 1; i <= targetIndex; i++) {
    run.player.x = path[i].x; run.player.y = path[i].y;
    run.player.px = path[i].x; run.player.py = path[i].y;
    run.steps++;
    run.trail.push({ x: path[i].x, y: path[i].y });
    revealAround(run, path[i].x, path[i].y, 3);
  }
  run.elapsed = 38 + scene.level * 17;
  run.starsCollected = Math.min(scene.stars, run.def.stars);
  run.relicsCollected = Math.min(scene.relics, run.def.relics || 0);
  run.combo = 4; run.comboTimer = 9; run.bestCombo = 5; run.flares = 3; run.invulnerableFor = 999;
  let removed = 0;
  for (const key of [...run.maze.stars]) {
    if (removed++ < run.starsCollected) run.maze.stars.delete(key);
  }
  removed = 0;
  for (const key of [...run.maze.relics]) {
    if (removed++ < run.relicsCollected) run.maze.relics.delete(key);
  }
  for (const item of run.maze.keys.values()) { item.taken = true; run.keysHeld.add(item.id); }
  // Stage the hunters near the lantern so the cover shows the chase.
  const stageNear = (hunter, dx, dy) => {
    if (!hunter) return;
    hunter.x = Math.max(0, Math.min(run.maze.cols - 1, run.player.x + dx));
    hunter.y = Math.max(0, Math.min(run.maze.rows - 1, run.player.y + dy));
    hunter.px = hunter.x; hunter.py = hunter.y;
  };
  stageNear(run.keeper, 4, -2);
  run.wisps.forEach((wisp, i) => stageNear(wisp, -3 - i, -2 + i));
  run.flareFlash = kind === "cover" ? 0.55 : 0;
  run.message = scene.message;
  run.objective = currentObjective(run);
  burstParticles(run, run.player.x, run.player.y, "#ffd166", 16);
  if (kind === "finish") {
    run.player.x = run.maze.exit.x; run.player.y = run.maze.exit.y;
    run.player.px = run.maze.exit.x; run.player.py = run.maze.exit.y;
    run.keeperBanished = true;
    if (run.keeper) run.keeper.banished = true;
    finishLevel();
  }
  updateHud();
}

const inputHandlers = {
  onDirection(direction) {
    sound.ensureStarted(); sound.startMusic();
    run.heldDirection = direction;
    if (direction) { run.queuedPath = []; tryStep(direction); }
  },
  onDash(held) { dashHeld = held; },
  onAction() { sound.ensureStarted(); sound.startMusic(); useFlare(); },
  onRestart() { if (!shotMode) startLevel(levelIndex, mode === "daily" ? dailySeed() : undefined); },
  onPause() {
    if (run.status !== "playing") return;
    paused = !paused;
    if (paused) showOverlay("Paused", "The lantern waits. Press P or the button to keep walking.", "Resume");
    else ui.overlay.classList.add("hidden");
  },
  onMute() { sound.toggleMute(); },
  onConfirm() { if (!ui.overlay.classList.contains("hidden")) ui.overlayButton.click(); },
  onMapZoom() { mapZoomed = !mapZoomed; },
  onHint() {
    run.objective = currentObjective(run);
    run.message = `🧭 ${run.objective.label} — ${run.objective.steps} steps by the shortest path. Follow the golden arrow.`;
    revealAround(run, run.objective.x, run.objective.y, 2);
    updateHud();
  }
};
attachInput(inputHandlers);
attachSwipe(canvas, inputHandlers);

canvas.addEventListener("click", (event) => {
  sound.ensureStarted(); sound.startMusic();
  if (!currentGeometry || run.status !== "playing") return;
  const target = canvasCellFromClick(canvas, currentGeometry, run.maze, event);
  if (!target) return;
  const path = findPath(run.maze, run.player, target, blockedCells());
  if (path.length > 1) {
    run.queuedPath = path.slice(1);
    run.message = `Lantern path set: ${path.length - 1} steps.`;
    updateHud();
  }
});

ui.overlayButton.addEventListener("click", () => {
  sound.ensureStarted(); sound.startMusic();
  if (paused) { paused = false; ui.overlay.classList.add("hidden"); return; }
  if (run.status === "won") {
    if (mode === "endless") { endlessDepth++; startLevel(0); }
    else if (mode === "daily") startLevel(4, dailySeed());
    else if (levelIndex >= LEVEL_DEFS.length - 1) { totalScore = 0; startLevel(0); }
    else startLevel(levelIndex + 1);
  } else startLevel(levelIndex, mode === "daily" ? dailySeed() : undefined);
});

document.getElementById("restartButton").addEventListener("click", () =>
  startLevel(levelIndex, mode === "daily" ? dailySeed() : undefined));
document.getElementById("mapZoomButton").addEventListener("click", () => { mapZoomed = !mapZoomed; });
document.getElementById("muteButton").addEventListener("click", (event) => {
  event.target.textContent = sound.toggleMute() ? "🔇 Sound off" : "🔊 Sound on";
});
document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});
document.querySelectorAll(".difficulty-button").forEach((button) => {
  button.addEventListener("click", () => {
    difficulty = button.dataset.difficulty;
    document.querySelectorAll(".difficulty-button").forEach((b) =>
      b.classList.toggle("active", b === button));
    startLevel(levelIndex, mode === "daily" ? dailySeed() : undefined);
  });
});
document.querySelectorAll("#touchPad [data-dir]").forEach((button) => {
  button.addEventListener("click", () => {
    inputHandlers.onDirection(button.dataset.dir);
    setTimeout(() => { run.heldDirection = null; }, 300);
  });
});
document.getElementById("touchFlare").addEventListener("click", () => inputHandlers.onAction());

if (shotMode) setupShotScene(shotMode);
else startLevel(0, 20261213);
requestAnimationFrame(frame);
