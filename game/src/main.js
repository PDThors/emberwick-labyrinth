// Emberwick Labyrinth: carry the lantern through five guarded hedge gardens.
import { DIRS, cellAt, cellKey, findPath } from "./maze-generator.js";
import { createRun, revealAround, exploredPercent, formatClock, displaySeconds, computeScore, addFloater, burstParticles } from "./game-state.js";
import { drawGame, mazeGeometry } from "./renderer.js";
import { drawMinimap } from "./minimap.js";
import { attachInput, canvasCellFromClick } from "./input.js";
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
let unlockedLevel = 0;
let totalScore = 0;
let run = null;
let dashHeld = false;
let paused = false;
let lastTimestamp = performance.now();
let currentGeometry = null;

const ui = {};
for (const id of ["levelName", "levelBadge", "timerValue", "stepsValue", "starsValue", "heartsValue",
  "scoreValue", "mapValue", "keyValue", "messageText", "overlay", "overlayTitle", "overlayText",
  "overlayButton", "dashFill", "parValue"]) {
  ui[id] = document.getElementById(id);
}

function startLevel(index, seed = Math.floor(Math.random() * 1e9)) {
  levelIndex = index;
  run = createRun(index, seed);
  paused = false;
  ui.overlay.classList.add("hidden");
  document.documentElement.style.setProperty("--accent", run.def.theme.accent);
  document.documentElement.style.setProperty("--panel", run.def.theme.panel);
  updateHud();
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
    run.message = `Star lantern lit (${run.starsCollected}/${run.def.stars}). +250`;
    sound.pickupStar();
    burstParticles(run, player.x, player.y, "#ffd166", 22);
    addFloater(run, player.x, player.y, "+250 STAR");
  }
  const keyItem = run.maze.keys.get(key);
  if (keyItem && !keyItem.taken) {
    keyItem.taken = true;
    run.keysHeld.add(keyItem.id);
    run.message = `${keyItem.label} found! Carry it to the matching gate.`;
    sound.pickupKey();
    burstParticles(run, player.x, player.y, keyItem.color, 26);
    addFloater(run, player.x, player.y, keyItem.label.toUpperCase(), keyItem.color);
  }
  if (run.maze.traps.has(key) && run.invulnerableFor <= 0) {
    hurtPlayer("Gloom thorns! -1 heart, +5 seconds.");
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
  if (player.x === run.maze.exit.x && player.y === run.maze.exit.y) finishLevel();
  updateHud();
}

function hurtPlayer(message) {
  if (run.invulnerableFor > 0 || run.status !== "playing") return;
  run.hearts--;
  run.penaltySeconds += 5;
  run.invulnerableFor = 1.6;
  run.shake = 0.7;
  run.message = message;
  sound.hurt();
  burstParticles(run, run.player.x, run.player.y, "#ff5d8f", 24);
  addFloater(run, run.player.x, run.player.y, "-1 HEART  +5s", "#ff8fab");
  if (run.hearts <= 0) {
    run.status = "lost";
    sound.loseRun();
    showOverlay("The lantern went out",
      `${run.def.name} wins this time. ${run.steps} steps, ${formatClock(displaySeconds(run))}, map ${exploredPercent(run)}% explored.`,
      "Try this garden again");
  }
  updateHud();
}

function finishLevel() {
  run.status = "won";
  run.finishedAt = displaySeconds(run);
  run.score = computeScore(run);
  totalScore += run.score;
  unlockedLevel = Math.max(unlockedLevel, Math.min(levelIndex + 1, LEVEL_DEFS.length - 1));
  sound.winLevel();
  burstParticles(run, run.player.x, run.player.y, "#ffe66d", 70);
  burstParticles(run, run.player.x, run.player.y, run.def.theme.accent, 50);
  const last = levelIndex >= LEVEL_DEFS.length - 1;
  const starsLine = `${run.starsCollected}/${run.def.stars} stars`;
  showOverlay(last ? "Gloaming Heart conquered!" : `${run.def.name} cleared!`,
    `Time ${formatClock(run.finishedAt)} (par ${formatClock(run.def.parSeconds)}) · ${run.steps} steps · ${starsLine} · ` +
    `${run.hearts} hearts left · map ${exploredPercent(run)}% · score ${run.score.toLocaleString()} · total ${totalScore.toLocaleString()}`,
    last ? "Play again from the gate" : "Enter the next garden");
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
      hurtPlayer("A gloom sentinel caught you! -1 heart, +5 seconds.");
    }
  }
}

function update(delta) {
  if (!run || paused) return;
  if (run.status === "playing") {
    run.elapsed += delta;
    run.dashEnergy = Math.min(1, run.dashEnergy + delta * 0.22);
    run.invulnerableFor = Math.max(0, run.invulnerableFor - delta);
    run.portalCooldown = Math.max(0, run.portalCooldown - delta);
    updateSentinels(delta);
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
  ui.levelBadge.textContent = `Garden ${levelIndex + 1} / ${LEVEL_DEFS.length}`;
  ui.timerValue.textContent = formatClock(displaySeconds(run));
  ui.parValue.textContent = `par ${formatClock(run.def.parSeconds)}`;
  ui.stepsValue.textContent = String(run.steps);
  ui.starsValue.textContent = `${run.starsCollected} / ${run.def.stars}`;
  ui.heartsValue.textContent = "♥".repeat(run.hearts) + "♡".repeat(Math.max(0, run.maxHearts - run.hearts));
  ui.scoreValue.textContent = (run.status === "won" ? totalScore : totalScore + computeScore(run)).toLocaleString();
  ui.mapValue.textContent = `${exploredPercent(run)}%`;
  const held = [...run.keysHeld];
  ui.keyValue.textContent = held.length ? held.map((id) => `🗝 ${id}`).join("  ") : "—";
  ui.keyValue.style.color = held.length ? "#ffd166" : "";
  ui.messageText.textContent = run.message;
  ui.dashFill.style.width = `${Math.round(run.dashEnergy * 100)}%`;
  document.querySelectorAll(".level-button").forEach((button, i) => {
    button.classList.toggle("active", i === levelIndex);
    button.disabled = i > unlockedLevel && !shotMode;
  });
}

function frame(timestamp) {
  const delta = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  update(delta);
  const time = timestamp / 1000;
  currentGeometry = drawGame(ctx, run, time);
  drawMinimap(minimapCtx, run, time);
  if (run.status === "playing" && Math.floor(timestamp / 250) !== Math.floor((timestamp - delta * 1000) / 250)) updateHud();
  requestAnimationFrame(frame);
}

// Deterministic mid-run scenes for screenshots: real gameplay state, reached by walking the maze.
function setupShotScene(kind) {
  const scenes = {
    cover: { level: 2, seed: 20261213, walk: 0.46, stars: 3, message: "Gate key in hand — a sentinel patrols the bell court." },
    play: { level: 0, seed: 777, walk: 0.34, stars: 2, message: "Gate key found! Carry it to the matching coloured gate." },
    deep: { level: 4, seed: 424242, walk: 0.55, stars: 4, message: "The Gloaming Heart: portals, sentinels and one bright way out." },
    finish: { level: 1, seed: 31337, walk: 1, stars: 4, message: "Exit reached!" }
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
  let removed = 0;
  for (const key of [...run.maze.stars]) {
    if (removed++ < run.starsCollected) run.maze.stars.delete(key);
  }
  for (const item of run.maze.keys.values()) { item.taken = true; run.keysHeld.add(item.id); }
  run.message = scene.message;
  burstParticles(run, run.player.x, run.player.y, "#ffd166", 16);
  if (kind === "finish") {
    run.player.x = run.maze.exit.x; run.player.y = run.maze.exit.y;
    run.player.px = run.maze.exit.x; run.player.py = run.maze.exit.y;
    finishLevel();
  }
  updateHud();
}

attachInput({
  onDirection(direction) {
    sound.ensureStarted(); sound.startMusic();
    run.heldDirection = direction;
    if (direction) { run.queuedPath = []; tryStep(direction); }
  },
  onDash(held) { dashHeld = held; },
  onAction() { sound.ensureStarted(); },
  onRestart() { if (!shotMode) startLevel(levelIndex); },
  onPause() {
    if (run.status !== "playing") return;
    paused = !paused;
    if (paused) showOverlay("Paused", "The lantern waits. Press P or the button to keep walking.", "Resume");
    else ui.overlay.classList.add("hidden");
  },
  onMute() { sound.toggleMute(); },
  onConfirm() { if (!ui.overlay.classList.contains("hidden")) ui.overlayButton.click(); }
});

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
    if (levelIndex >= LEVEL_DEFS.length - 1) { totalScore = 0; startLevel(0); }
    else startLevel(levelIndex + 1);
  } else startLevel(levelIndex);
});

document.getElementById("restartButton").addEventListener("click", () => startLevel(levelIndex));
document.getElementById("muteButton").addEventListener("click", (event) => {
  event.target.textContent = sound.toggleMute() ? "🔇 Sound off" : "🔊 Sound on";
});
document.querySelectorAll(".level-button").forEach((button, i) => {
  button.addEventListener("click", () => { if (i <= unlockedLevel) startLevel(i); });
});

if (shotMode) setupShotScene(shotMode);
else startLevel(0, 20261213);
requestAnimationFrame(frame);
