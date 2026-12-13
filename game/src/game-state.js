// Run state: score, hearts, explored map, trail, combo, grade and the clock.
import { generateMaze, cellKey, findPath } from "./maze-generator.js";
import { levelDef, endlessDef, DIFFICULTIES } from "./levels.js";

export function createRun(levelIndex, seed, options = {}) {
  const mode = options.mode || "campaign";
  const difficulty = DIFFICULTIES[options.difficulty] || DIFFICULTIES.classic;
  const def = mode === "endless" ? endlessDef(levelIndex) : levelDef(levelIndex);
  const maze = generateMaze(def, seed);
  const hunter = (spawn, kind) => ({
    kind, x: spawn.x, y: spawn.y, px: spawn.x, py: spawn.y,
    moveTimer: 0.4 + Math.random() * 0.5, stunnedFor: 0,
    hp: kind === "keeper" ? 3 : 1, banished: false, path: []
  });
  const run = {
    levelIndex, def, maze, seed, mode,
    difficultyName: options.difficulty || "classic", difficulty,
    player: { x: maze.start.x, y: maze.start.y, px: maze.start.x, py: maze.start.y, facing: "east" },
    moving: null, queuedPath: [], heldDirection: null,
    steps: 0, elapsed: 0, penaltySeconds: 0,
    hearts: difficulty.hearts, maxHearts: difficulty.hearts,
    starsCollected: 0, relicsCollected: 0, keysHeld: new Set(), score: 0,
    flares: 2, flareFlash: 0, combo: 0, comboTimer: 0, bestCombo: 0,
    hitsTaken: 0, wellsUsed: 0, leversPulled: 0, wispsBanished: 0, keeperBanished: false,
    explored: new Set(), trail: [], particles: [], floaters: [], toasts: [],
    achievements: new Set(),
    sentinels: maze.sentinelRoutes.map((route, i) => ({
      route, index: i % route.length, direction: 1, progress: 0,
      x: route[i % route.length].x, y: route[i % route.length].y,
      speed: (0.55 + levelIndex * 0.09) * difficulty.enemySpeed, stunnedFor: 0
    })),
    wisps: maze.wispSpawns.map((spawn) => hunter(spawn, "wisp")),
    keeper: maze.keeperSpawn ? hunter(maze.keeperSpawn, "keeper") : null,
    status: "playing", message: "Find the gate key, then reach the glowing exit.",
    invulnerableFor: 0, dashEnergy: 1, portalCooldown: 0, shake: 0, finishedAt: null
  };
  revealAround(run, maze.start.x, maze.start.y, 3);
  return run;
}

export function revealAround(run, cx, cy, radius) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) <= radius + 1) run.explored.add(cellKey(x, y));
    }
  }
}

export function exploredPercent(run) {
  return Math.round((run.explored.size / (run.maze.cols * run.maze.rows)) * 100);
}

export function formatClock(totalSeconds) {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function displaySeconds(run) {
  return run.elapsed + run.penaltySeconds;
}

// The next thing worth walking to, with its true maze distance in steps.
export function currentObjective(run) {
  const maze = run.maze;
  const doorEntry = [...maze.doors.entries()].find(([, door]) => !door.open);
  if (doorEntry) {
    const [doorKey, door] = doorEntry;
    const [dx, dy] = doorKey.split(",").map(Number);
    if (run.keysHeld.has(door.id)) {
      const path = findPath(maze, run.player, { x: dx, y: dy });
      return { label: `Open the ${door.id} gate`, x: dx, y: dy, steps: Math.max(0, path.length - 1) };
    }
    const keyEntry = [...maze.keys.entries()].find(([, item]) => !item.taken);
    if (keyEntry) {
      const [kx, ky] = keyEntry[0].split(",").map(Number);
      const blocked = new Set([doorKey]);
      const path = findPath(maze, run.player, { x: kx, y: ky }, blocked);
      return { label: `Find the ${keyEntry[1].label}`, x: kx, y: ky, steps: Math.max(0, path.length - 1) };
    }
  }
  const path = findPath(maze, run.player, maze.exit);
  return { label: "Reach the golden exit", x: maze.exit.x, y: maze.exit.y, steps: Math.max(0, path.length - 1) };
}

export function computeScore(run) {
  const timeBonus = Math.max(0, run.def.parSeconds - displaySeconds(run)) * 12;
  const starBonus = run.starsCollected * 250;
  const relicBonus = run.relicsCollected * 400;
  const heartBonus = run.hearts * 150;
  const exploreBonus = exploredPercent(run) * 4;
  const comboBonus = run.bestCombo * 60;
  const banishBonus = run.wispsBanished * 300 + (run.keeperBanished ? 2000 : 0);
  const leverBonus = run.leversPulled * 150;
  const stepCost = run.steps * 2;
  const raw = 1000 + timeBonus + starBonus + relicBonus + heartBonus +
    exploreBonus + comboBonus + banishBonus + leverBonus - stepCost;
  return Math.max(0, Math.round(raw * run.difficulty.scoreMul));
}

// S/A/B/C grade from par time, stars, relics, hearts and clean play.
export function computeGrade(run) {
  let points = 0;
  if (displaySeconds(run) <= run.def.parSeconds) points += 2;
  else if (displaySeconds(run) <= run.def.parSeconds * 1.5) points += 1;
  if (run.starsCollected >= run.def.stars) points += 2;
  else if (run.starsCollected >= Math.ceil(run.def.stars / 2)) points += 1;
  if (run.relicsCollected >= (run.def.relics || 0) && run.def.relics) points += 2;
  else if (run.relicsCollected > 0) points += 1;
  if (run.hitsTaken === 0) points += 2;
  else if (run.hearts >= run.maxHearts - 1) points += 1;
  if (exploredPercent(run) >= 70) points += 1;
  if (points >= 8) return "S";
  if (points >= 6) return "A";
  if (points >= 4) return "B";
  return "C";
}

export function addFloater(run, x, y, text, color = "#ffe66d") {
  run.floaters.push({ x, y, text, color, age: 0 });
}

export function addToast(run, text) {
  run.toasts.push({ text, age: 0 });
  if (run.toasts.length > 3) run.toasts.shift();
}

export function unlockAchievement(run, id, label) {
  if (run.achievements.has(id)) return false;
  run.achievements.add(id);
  addToast(run, `🏅 ${label}`);
  return true;
}

export function burstParticles(run, x, y, color, count = 18) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 2.2;
    run.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.7,
      age: 0, life: 0.55 + Math.random() * 0.6, color, size: 2 + Math.random() * 3.5
    });
  }
}
