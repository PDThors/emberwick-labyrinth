// Run state: score, hearts, explored map, trail and the clock that counts the run.
import { generateMaze, cellKey } from "./maze-generator.js";
import { levelDef } from "./levels.js";

export function createRun(levelIndex, seed) {
  const def = levelDef(levelIndex);
  const maze = generateMaze(def, seed);
  const run = {
    levelIndex, def, maze, seed,
    player: { x: maze.start.x, y: maze.start.y, px: maze.start.x, py: maze.start.y, facing: "east" },
    moving: null, queuedPath: [], heldDirection: null,
    steps: 0, elapsed: 0, penaltySeconds: 0, hearts: 3, maxHearts: 3,
    starsCollected: 0, keysHeld: new Set(), score: 0,
    explored: new Set(), trail: [], particles: [], floaters: [],
    sentinels: maze.sentinelRoutes.map((route, i) => ({
      route, index: i % route.length, direction: 1, progress: 0,
      x: route[i % route.length].x, y: route[i % route.length].y, speed: 0.55 + levelIndex * 0.09
    })),
    status: "playing", message: "Find the amber gate key, then reach the glowing exit.",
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

export function computeScore(run) {
  const timeBonus = Math.max(0, run.def.parSeconds - displaySeconds(run)) * 12;
  const starBonus = run.starsCollected * 250;
  const heartBonus = run.hearts * 150;
  const exploreBonus = exploredPercent(run) * 4;
  const stepCost = run.steps * 2;
  return Math.max(0, Math.round(1000 + timeBonus + starBonus + heartBonus + exploreBonus - stepCost));
}

export function addFloater(run, x, y, text, color = "#ffe66d") {
  run.floaters.push({ x, y, text, color, age: 0 });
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
