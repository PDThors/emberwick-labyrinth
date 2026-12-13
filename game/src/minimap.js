// Minimap: only explored cells are inked in, so the map visibly fills as you travel.
// Press Z (or the Map button) to toggle a follow-zoom that tracks the lantern.
import { cellKey } from "./maze-generator.js";

export function drawMinimap(ctx, run, time, zoomed = false) {
  const { maze, def } = run;
  const canvas = ctx.canvas;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(0,0,0,.38)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const viewCols = zoomed ? Math.min(maze.cols, 15) : maze.cols;
  const viewRows = zoomed ? Math.min(maze.rows, 11) : maze.rows;
  const cell = Math.min((canvas.width - 16) / viewCols, (canvas.height - 16) / viewRows);
  let originX = (canvas.width - cell * maze.cols) / 2;
  let originY = (canvas.height - cell * maze.rows) / 2;
  if (zoomed) {
    originX = canvas.width / 2 - (run.player.px + 0.5) * cell;
    originY = canvas.height / 2 - (run.player.py + 0.5) * cell;
    originX = Math.min(8, Math.max(canvas.width - cell * maze.cols - 8, originX));
    originY = Math.min(8, Math.max(canvas.height - cell * maze.rows - 8, originY));
  }

  for (const exploredKey of run.explored) {
    const [x, y] = exploredKey.split(",").map(Number);
    ctx.fillStyle = def.theme.floorA;
    ctx.fillRect(originX + x * cell, originY + y * cell, cell + 0.5, cell + 0.5);
  }
  ctx.strokeStyle = def.theme.wallTop;
  ctx.lineWidth = Math.max(1.4, cell * 0.22);
  ctx.lineCap = "round";
  for (const exploredKey of run.explored) {
    const [x, y] = exploredKey.split(",").map(Number);
    const mazeCell = maze.cells[y * maze.cols + x];
    const px = originX + x * cell;
    const py = originY + y * cell;
    ctx.beginPath();
    if (mazeCell.walls[0]) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (mazeCell.walls[1]) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (mazeCell.walls[2]) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (mazeCell.walls[3]) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    ctx.stroke();
  }

  const dot = (x, y, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(originX + (x + 0.5) * cell, originY + (y + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  const seenDot = (key, color, radius) => {
    if (!run.explored.has(key)) return;
    const [x, y] = key.split(",").map(Number);
    dot(x, y, color, radius);
  };
  for (const key of maze.stars) seenDot(key, "#ffd166", Math.max(2, cell * 0.22));
  for (const key of maze.relics || []) seenDot(key, "#e0aaff", Math.max(2.4, cell * 0.28));
  for (const key of maze.wells || []) seenDot(key, "#4cc9f0", Math.max(2.4, cell * 0.28));
  for (const key of maze.flares || []) seenDot(key, "#ff9f1c", Math.max(2, cell * 0.22));
  for (const [key, lever] of maze.levers || []) {
    if (!lever.pulled) seenDot(key, "#80ed99", Math.max(2.4, cell * 0.28));
  }
  for (const [key, item] of maze.keys) {
    if (item.taken) continue;
    seenDot(key, item.color, Math.max(2.6, cell * 0.3));
  }
  for (const [key, door] of maze.doors) {
    if (door.open || !run.explored.has(key)) continue;
    const [x, y] = key.split(",").map(Number);
    ctx.fillStyle = door.color;
    ctx.fillRect(originX + x * cell + 1, originY + y * cell + 1, cell - 2, cell - 2);
  }
  for (const sentinel of run.sentinels) {
    if (run.explored.has(cellKey(Math.round(sentinel.x), Math.round(sentinel.y)))) {
      dot(sentinel.x, sentinel.y, "#c77dff", Math.max(2.2, cell * 0.26));
    }
  }
  for (const wisp of run.wisps || []) {
    if (!wisp.banished) dot(wisp.px, wisp.py, "#9be7ff", Math.max(2.4, cell * 0.3));
  }
  if (run.keeper && !run.keeper.banished) {
    dot(run.keeper.px, run.keeper.py, "#ff5d8f", Math.max(3.4, cell * 0.42));
  }

  // Objective ping: expanding rings on the next goal, even through the fog.
  if (run.objective) {
    const ping = (time % 1.6) / 1.6;
    ctx.save();
    ctx.strokeStyle = `rgba(255,230,109,${1 - ping})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(originX + (run.objective.x + 0.5) * cell, originY + (run.objective.y + 0.5) * cell,
      Math.max(3, cell * (0.3 + ping * 0.9)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Exit beacon always glimmers on the map edge of your knowledge.
  const pulse = 0.65 + Math.sin(time * 3.2) * 0.35;
  ctx.save();
  ctx.shadowColor = "#ffe66d"; ctx.shadowBlur = 10;
  dot(maze.exit.x, maze.exit.y, `rgba(255,230,109,${pulse})`, Math.max(3.4, cell * 0.42));
  ctx.restore();
  dot(run.player.x, run.player.y, "#ffffff", Math.max(3, cell * 0.36));
  dot(run.player.x, run.player.y, "#e4572e", Math.max(2, cell * 0.24));

  ctx.strokeStyle = "rgba(255,255,255,.22)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  if (zoomed) {
    ctx.fillStyle = "rgba(255,233,168,.9)";
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("ZOOM", 10, 18);
  }
}
