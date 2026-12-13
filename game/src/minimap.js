// Minimap: only explored cells are inked in, so the map visibly fills as you travel.
import { cellKey } from "./maze-generator.js";

export function drawMinimap(ctx, run, time) {
  const { maze, def } = run;
  const canvas = ctx.canvas;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(0,0,0,.38)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const cell = Math.min((canvas.width - 16) / maze.cols, (canvas.height - 16) / maze.rows);
  const originX = (canvas.width - cell * maze.cols) / 2;
  const originY = (canvas.height - cell * maze.rows) / 2;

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
  for (const key of maze.stars) {
    const [x, y] = key.split(",").map(Number);
    if (run.explored.has(key)) dot(x, y, "#ffd166", Math.max(2, cell * 0.22));
  }
  for (const [key, item] of maze.keys) {
    if (item.taken || !run.explored.has(key)) continue;
    const [x, y] = key.split(",").map(Number);
    dot(x, y, item.color, Math.max(2.6, cell * 0.3));
  }
  for (const [key, door] of maze.doors) {
    if (door.open || !run.explored.has(key)) continue;
    const [x, y] = key.split(",").map(Number);
    ctx.fillStyle = door.color;
    ctx.fillRect(originX + x * cell + 1, originY + y * cell + 1, cell - 2, cell - 2);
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
  ctx.strokeRect(originX - 4, originY - 4, cell * maze.cols + 8, cell * maze.rows + 8);
}
