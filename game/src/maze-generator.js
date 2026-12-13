// Seeded maze generation with guaranteed-solvable key, door, portal and hazard placement.
import { KEY_COLORS } from "./levels.js";

export const DIRS = [
  { name: "north", dx: 0, dy: -1, wall: 0, opposite: 2 },
  { name: "east", dx: 1, dy: 0, wall: 1, opposite: 3 },
  { name: "south", dx: 0, dy: 1, wall: 2, opposite: 0 },
  { name: "west", dx: -1, dy: 0, wall: 3, opposite: 1 }
];

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function cellKey(x, y) { return `${x},${y}`; }
export function parseKey(key) { const [x, y] = key.split(",").map(Number); return { x, y }; }

function shuffled(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateMaze(def, seed) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < def.rows; y++) {
    for (let x = 0; x < def.cols; x++) {
      cells.push({ x, y, walls: [true, true, true, true], visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= def.cols || y >= def.rows) ? null : cells[y * def.cols + x];
  const stack = [at(0, 0)];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: at(current.x + dir.dx, current.y + dir.dy) }))
      .filter((option) => option.next && !option.next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { dir, next } = options[Math.floor(rng() * options.length)];
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  // Braiding knocks down a few extra walls so routes can loop and wrong turns can recover.
  for (const cell of cells) {
    if (rng() > def.braid) continue;
    const closed = DIRS.filter((dir) => cell.walls[dir.wall] && at(cell.x + dir.dx, cell.y + dir.dy));
    if (!closed.length) continue;
    const dir = closed[Math.floor(rng() * closed.length)];
    cell.walls[dir.wall] = false;
    at(cell.x + dir.dx, cell.y + dir.dy).walls[dir.opposite] = false;
  }
  const maze = {
    def, seed, cells, cols: def.cols, rows: def.rows,
    start: { x: 0, y: def.rows - 1 },
    exit: { x: def.cols - 1, y: 0 },
    doors: new Map(), keys: new Map(), stars: new Set(),
    traps: new Set(), portals: new Map(), sentinelRoutes: [],
    relics: new Set(), wells: new Set(), flares: new Set(),
    levers: new Map(), wispSpawns: [], keeperSpawn: null
  };
  placeFeatures(maze, rng);
  return maze;
}

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

export function openNeighbours(maze, cell, blocked = new Set()) {
  const result = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const next = cellAt(maze, cell.x + dir.dx, cell.y + dir.dy);
    if (next && !blocked.has(cellKey(next.x, next.y))) result.push({ dir, cell: next });
  }
  return result;
}

export function findPath(maze, from, to, blocked = new Set()) {
  from = cellAt(maze, from.x, from.y);
  to = cellAt(maze, to.x, to.y);
  if (!from || !to) return [];
  const queue = [from];
  const cameFrom = new Map([[cellKey(from.x, from.y), null]]);
  while (queue.length) {
    const current = queue.shift();
    if (current.x === to.x && current.y === to.y) break;
    for (const { cell } of openNeighbours(maze, current, blocked)) {
      const key = cellKey(cell.x, cell.y);
      if (!cameFrom.has(key)) { cameFrom.set(key, current); queue.push(cell); }
    }
  }
  if (!cameFrom.has(cellKey(to.x, to.y))) return [];
  const path = [];
  let current = to;
  while (current) { path.push({ x: current.x, y: current.y }); current = cameFrom.get(cellKey(current.x, current.y)); }
  return path.reverse();
}

function distancesFrom(maze, from, blocked = new Set()) {
  from = cellAt(maze, from.x, from.y);
  const dist = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length) {
    const current = queue.shift();
    for (const { cell } of openNeighbours(maze, current, blocked)) {
      const key = cellKey(cell.x, cell.y);
      if (!dist.has(key)) { dist.set(key, dist.get(cellKey(current.x, current.y)) + 1); queue.push(cell); }
    }
  }
  return dist;
}

function at2(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

function deadEnds(maze) {
  return maze.cells.filter((cell) => cell.walls.filter(Boolean).length === 3);
}

function placeFeatures(maze, rng) {
  const solution = findPath(maze, maze.start, maze.exit);
  const solutionKeys = new Set(solution.map((p) => cellKey(p.x, p.y)));
  const reserved = new Set([cellKey(maze.start.x, maze.start.y), cellKey(maze.exit.x, maze.exit.y)]);

  // One locked gate on the solution route; its key waits in a far branch you can reach first.
  const doorSpot = solution[Math.floor(solution.length * 0.62)];
  const keyColor = KEY_COLORS[Math.floor(rng() * KEY_COLORS.length)];
  maze.doors.set(cellKey(doorSpot.x, doorSpot.y), { ...keyColor, open: false });
  reserved.add(cellKey(doorSpot.x, doorSpot.y));
  const reachable = distancesFrom(maze, maze.start, new Set([cellKey(doorSpot.x, doorSpot.y)]));
  const keyCandidates = deadEnds(maze)
    .filter((cell) => reachable.has(cellKey(cell.x, cell.y)) && !reserved.has(cellKey(cell.x, cell.y)))
    .sort((a, b) => (reachable.get(cellKey(b.x, b.y)) - reachable.get(cellKey(a.x, a.y))));
  const keySpot = keyCandidates[Math.min(2, keyCandidates.length - 1)] || solution[3];
  maze.keys.set(cellKey(keySpot.x, keySpot.y), { ...keyColor, taken: false });
  reserved.add(cellKey(keySpot.x, keySpot.y));

  // Stars reward exploring dead ends instead of beelining for the gate.
  const starSpots = shuffled(deadEnds(maze).filter((c) => !reserved.has(cellKey(c.x, c.y))), rng);
  for (const spot of starSpots.slice(0, maze.def.stars)) {
    maze.stars.add(cellKey(spot.x, spot.y));
    reserved.add(cellKey(spot.x, spot.y));
  }

  // Portal pairs: a risky shortcut across the garden, never beside the start or exit.
  const portalCandidates = shuffled(maze.cells.filter((c) => {
    const far = Math.abs(c.x - maze.start.x) + Math.abs(c.y - maze.start.y) > 5;
    return far && !reserved.has(cellKey(c.x, c.y));
  }), rng);
  for (let i = 0; i < maze.def.portals && portalCandidates.length >= 2; i++) {
    const a = portalCandidates.pop();
    let b = portalCandidates.pop();
    while (b && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < maze.cols / 2 && portalCandidates.length) b = portalCandidates.pop();
    if (!b) break;
    maze.portals.set(cellKey(a.x, a.y), { x: b.x, y: b.y, hue: i });
    maze.portals.set(cellKey(b.x, b.y), { x: a.x, y: a.y, hue: i });
    reserved.add(cellKey(a.x, a.y)); reserved.add(cellKey(b.x, b.y));
  }

  // Gloom traps sit near tempting shortcuts; stepping on one costs time and a heart.
  const trapCandidates = shuffled(solution.filter((p) => !reserved.has(cellKey(p.x, p.y))), rng);
  for (const spot of trapCandidates.slice(0, maze.def.traps)) {
    maze.traps.add(cellKey(spot.x, spot.y));
    reserved.add(cellKey(spot.x, spot.y));
  }

  // Moon relics hide in the farthest dead ends: optional, worth 400 and a grade boost.
  const relicSpots = shuffled(deadEnds(maze).filter((c) => !reserved.has(cellKey(c.x, c.y))), rng);
  for (const spot of relicSpots.slice(0, maze.def.relics || 0)) {
    maze.relics.add(cellKey(spot.x, spot.y));
    reserved.add(cellKey(spot.x, spot.y));
  }

  // Moonwells heal one heart; lantern-oil flares refill your flare charges.
  const scatter = (count, set) => {
    const spots = shuffled(maze.cells.filter((c) => !reserved.has(cellKey(c.x, c.y))), rng);
    for (const spot of spots.slice(0, count || 0)) {
      set.add(cellKey(spot.x, spot.y));
      reserved.add(cellKey(spot.x, spot.y));
    }
  };
  scatter(maze.def.wells, maze.wells);
  scatter(maze.def.flares, maze.flares);

  // Rune levers: pulling one knocks down a secret hedge wall elsewhere, opening a shortcut.
  for (let i = 0; i < (maze.def.levers || 0); i++) {
    const walls = [];
    for (const cell of maze.cells) {
      for (const dir of DIRS.slice(0, 2)) {
        if (!cell.walls[dir.wall]) continue;
        const next = at2(maze, cell.x + dir.dx, cell.y + dir.dy);
        if (next) walls.push({ a: cell, b: next, dir });
      }
    }
    const leverSpots = shuffled(deadEnds(maze).filter((c) => !reserved.has(cellKey(c.x, c.y))), rng);
    if (!walls.length || !leverSpots.length) break;
    const secret = walls[Math.floor(rng() * walls.length)];
    const leverSpot = leverSpots[0];
    maze.levers.set(cellKey(leverSpot.x, leverSpot.y), {
      pulled: false,
      wallA: { x: secret.a.x, y: secret.a.y }, wallB: { x: secret.b.x, y: secret.b.y },
      wallIndex: secret.dir.wall, opposite: secret.dir.opposite
    });
    reserved.add(cellKey(leverSpot.x, leverSpot.y));
  }

  // Wisps hunt by pathfinding; the Keeper guards the final depth the same way, only bigger.
  const hunterSpots = shuffled(maze.cells.filter((c) => {
    const far = Math.abs(c.x - maze.start.x) + Math.abs(c.y - maze.start.y) > maze.cols * 0.55;
    return far && !reserved.has(cellKey(c.x, c.y));
  }), rng);
  for (let i = 0; i < (maze.def.wisps || 0) && hunterSpots.length; i++) {
    const spot = hunterSpots.pop();
    maze.wispSpawns.push({ x: spot.x, y: spot.y });
    reserved.add(cellKey(spot.x, spot.y));
  }
  if (maze.def.keeper && hunterSpots.length) {
    const spot = hunterSpots.pop();
    maze.keeperSpawn = { x: spot.x, y: spot.y };
    reserved.add(cellKey(spot.x, spot.y));
  }

  // Sentinels patrol short corridor routes and punish careless backtracking.
  const patrolStarts = shuffled(maze.cells.filter((c) => !reserved.has(cellKey(c.x, c.y))), rng);
  for (let i = 0; i < maze.def.sentinels && patrolStarts.length; i++) {
    const home = patrolStarts.pop();
    const dist = distancesFrom(maze, home);
    const farCells = [...dist.entries()]
      .filter(([, d]) => d >= 4 && d <= 7)
      .sort((a, b) => b[1] - a[1]);
    if (!farCells.length) continue;
    const target = parseKey(farCells[Math.floor(rng() * Math.min(6, farCells.length))][0]);
    const route = findPath(maze, home, target);
    if (route.length >= 4) maze.sentinelRoutes.push(route);
  }
}
