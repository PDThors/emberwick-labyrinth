// Canvas renderer: hedge walls, lantern glow, exit beacon, sentinels and particles.
import { cellKey } from "./maze-generator.js";

export function mazeGeometry(canvas, maze) {
  const pad = 26;
  const cell = Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows);
  const width = cell * maze.cols;
  const height = cell * maze.rows;
  return { cell, originX: (canvas.width - width) / 2, originY: (canvas.height - height) / 2, width, height };
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloor(ctx, run, geo, time) {
  const { maze, def } = run;
  const theme = def.theme;
  ctx.fillStyle = theme.sky;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  // Drifting fireflies behind the garden.
  for (let i = 0; i < 42; i++) {
    const fx = ((i * 173.3 + time * (6 + (i % 5))) % ctx.canvas.width);
    const fy = (i * 97.7 + Math.sin(time * 0.9 + i) * 14) % ctx.canvas.height;
    ctx.globalAlpha = 0.16 + 0.14 * Math.sin(time * 2 + i * 1.7);
    ctx.fillStyle = theme.accent;
    ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.55)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  roundedRect(ctx, geo.originX - 12, geo.originY - 12, geo.width + 24, geo.height + 24, 18);
  ctx.fillStyle = theme.panel;
  ctx.fill();
  ctx.restore();

  for (const cell of maze.cells) {
    const x = geo.originX + cell.x * geo.cell;
    const y = geo.originY + cell.y * geo.cell;
    const seen = run.explored.has(cellKey(cell.x, cell.y));
    ctx.fillStyle = (cell.x + cell.y) % 2 === 0 ? theme.floorA : theme.floorB;
    ctx.globalAlpha = seen ? 1 : 0.42;
    ctx.fillRect(x, y, geo.cell + 0.5, geo.cell + 0.5);
    if (seen && (cell.x * 7 + cell.y * 13) % 7 === 0) {
      // Deterministic garden dressing: flower dots, pebbles and rune flecks.
      const seed = (cell.x * 31 + cell.y * 17) % 5;
      ctx.fillStyle = ["rgba(255,157,226,.5)", "rgba(255,209,102,.5)", "rgba(155,231,255,.45)",
        "rgba(255,255,255,.35)", "rgba(128,237,153,.45)"][seed];
      ctx.beginPath();
      ctx.arc(x + geo.cell * (0.22 + seed * 0.13), y + geo.cell * (0.72 - seed * 0.09),
        Math.max(1.5, geo.cell * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    if (seen && (cell.x * 7 + cell.y * 13) % 11 === 0) {
      ctx.fillStyle = "rgba(255,255,255,.10)";
      ctx.beginPath();
      ctx.arc(x + geo.cell * 0.28, y + geo.cell * 0.72, Math.max(1.4, geo.cell * 0.045), 0, Math.PI * 2);
      ctx.arc(x + geo.cell * 0.68, y + geo.cell * 0.3, Math.max(1.1, geo.cell * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Breadcrumb trail: the route you actually took, fading behind you.
  run.trail.forEach((point, i) => {
    const alpha = 0.12 + 0.5 * (i / Math.max(1, run.trail.length));
    ctx.fillStyle = `rgba(255,230,109,${alpha})`;
    ctx.beginPath();
    ctx.arc(geo.originX + (point.x + 0.5) * geo.cell, geo.originY + (point.y + 0.5) * geo.cell,
      Math.max(2, geo.cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawWalls(ctx, run, geo) {
  const { maze, def } = run;
  const theme = def.theme;
  const thickness = Math.max(4, geo.cell * 0.20);
  ctx.lineCap = "round";
  for (const cell of maze.cells) {
    const x = geo.originX + cell.x * geo.cell;
    const y = geo.originY + cell.y * geo.cell;
    const seen = run.explored.has(cellKey(cell.x, cell.y));
    const segments = [
      cell.walls[0] && [x, y, x + geo.cell, y],
      cell.walls[1] && [x + geo.cell, y, x + geo.cell, y + geo.cell],
      cell.walls[2] && [x, y + geo.cell, x + geo.cell, y + geo.cell],
      cell.walls[3] && [x, y, x, y + geo.cell]
    ].filter(Boolean);
    for (const [x1, y1, x2, y2] of segments) {
      ctx.globalAlpha = seen ? 1 : 0.5;
      ctx.strokeStyle = theme.wall;
      ctx.lineWidth = thickness + 3;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = theme.wallTop;
      ctx.lineWidth = thickness;
      ctx.beginPath(); ctx.moveTo(x1, y1 - thickness * 0.16); ctx.lineTo(x2, y2 - thickness * 0.16); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, cx, cy, radius, rotation) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const angle = rotation + (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawFeatures(ctx, run, geo, time) {
  const { maze } = run;
  const centre = (x, y) => [geo.originX + (x + 0.5) * geo.cell, geo.originY + (y + 0.5) * geo.cell];

  for (const key of maze.traps) {
    const [x, y] = key.split(",").map(Number);
    if (!run.explored.has(key)) continue;
    const [cx, cy] = centre(x, y);
    ctx.fillStyle = "rgba(20,8,24,.72)";
    ctx.beginPath(); ctx.ellipse(cx, cy + geo.cell * 0.18, geo.cell * 0.34, geo.cell * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c77dff";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * geo.cell * 0.2 - geo.cell * 0.09, cy + geo.cell * 0.22);
      ctx.lineTo(cx + i * geo.cell * 0.2, cy - geo.cell * 0.24);
      ctx.lineTo(cx + i * geo.cell * 0.2 + geo.cell * 0.09, cy + geo.cell * 0.22);
      ctx.closePath(); ctx.fill();
    }
  }

  for (const [key, portal] of maze.portals) {
    const [x, y] = key.split(",").map(Number);
    const [cx, cy] = centre(x, y);
    const colors = ["#4cc9f0", "#f72585", "#80ed99"];
    ctx.save();
    ctx.shadowColor = colors[portal.hue % colors.length];
    ctx.shadowBlur = 16;
    ctx.strokeStyle = colors[portal.hue % colors.length];
    ctx.lineWidth = Math.max(2.5, geo.cell * 0.09);
    for (let ring = 0; ring < 2; ring++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, geo.cell * (0.34 - ring * 0.1), geo.cell * (0.42 - ring * 0.1),
        time * (ring ? -1.4 : 1.1), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const key of maze.stars) {
    const [x, y] = key.split(",").map(Number);
    const [cx, cy] = centre(x, y);
    const bob = Math.sin(time * 3 + x) * geo.cell * 0.05;
    ctx.save();
    ctx.shadowColor = "#ffd166"; ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffd166";
    drawStar(ctx, cx, cy + bob, geo.cell * 0.30, time * 0.7);
    ctx.fill();
    ctx.fillStyle = "#fff3b0";
    drawStar(ctx, cx, cy + bob, geo.cell * 0.16, time * 0.7);
    ctx.fill();
    ctx.restore();
  }

  for (const [key, item] of maze.keys) {
    if (item.taken) continue;
    const [x, y] = key.split(",").map(Number);
    const [cx, cy] = centre(x, y);
    const bob = Math.sin(time * 2.6) * geo.cell * 0.06;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.rotate(-0.5);
    ctx.shadowColor = item.color; ctx.shadowBlur = 16;
    ctx.strokeStyle = item.color;
    ctx.lineWidth = Math.max(3, geo.cell * 0.11);
    ctx.beginPath(); ctx.arc(-geo.cell * 0.16, 0, geo.cell * 0.17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(geo.cell * 0.34, 0);
    ctx.moveTo(geo.cell * 0.24, 0); ctx.lineTo(geo.cell * 0.24, geo.cell * 0.16);
    ctx.moveTo(geo.cell * 0.34, 0); ctx.lineTo(geo.cell * 0.34, geo.cell * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  for (const [key, door] of maze.doors) {
    const [x, y] = key.split(",").map(Number);
    const px = geo.originX + x * geo.cell;
    const py = geo.originY + y * geo.cell;
    ctx.save();
    ctx.globalAlpha = door.open ? 0.28 : 1;
    ctx.fillStyle = door.open ? "#5a4a2f" : "#6d4c2f";
    roundedRect(ctx, px + geo.cell * 0.08, py + geo.cell * 0.05, geo.cell * 0.84, geo.cell * 0.9, geo.cell * 0.14);
    ctx.fill();
    ctx.strokeStyle = door.color;
    ctx.lineWidth = Math.max(2.5, geo.cell * 0.08);
    ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,.35)";
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + geo.cell * (0.08 + i * 0.21), py + geo.cell * 0.08);
      ctx.lineTo(px + geo.cell * (0.08 + i * 0.21), py + geo.cell * 0.92);
      ctx.stroke();
    }
    if (!door.open) {
      const [cx, cy] = centre(x, y);
      ctx.fillStyle = door.color;
      ctx.beginPath(); ctx.arc(cx, cy, geo.cell * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b1d0e";
      ctx.beginPath(); ctx.arc(cx, cy - geo.cell * 0.03, geo.cell * 0.055, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - geo.cell * 0.03, cy, geo.cell * 0.06, geo.cell * 0.11);
    }
    ctx.restore();
  }

  // Moon relics: crescent shards worth 400, hidden in far dead ends.
  for (const key of maze.relics || []) {
    const [x, y] = key.split(",").map(Number);
    const [cx, cy] = centre(x, y);
    const bob = Math.sin(time * 2.8 + x * 1.3) * geo.cell * 0.06;
    ctx.save();
    ctx.shadowColor = "#c77dff"; ctx.shadowBlur = 18;
    ctx.fillStyle = "#e0aaff";
    ctx.beginPath(); ctx.arc(cx, cy + bob, geo.cell * 0.26, Math.PI * 0.35, Math.PI * 1.65); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = maze.def.theme.floorA;
    ctx.beginPath(); ctx.arc(cx + geo.cell * 0.14, cy + bob - geo.cell * 0.05, geo.cell * 0.21, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = "#fff3b0";
    drawStar(ctx, cx + geo.cell * 0.2, cy + bob - geo.cell * 0.22, geo.cell * 0.11, time * 1.4);
    ctx.fill();
    ctx.restore();
  }

  // Moonwells: a glowing pool that heals one heart.
  for (const key of maze.wells || []) {
    const [x, y] = key.split(",").map(Number);
    const [cx, cy] = centre(x, y);
    ctx.save();
    ctx.shadowColor = "#4cc9f0"; ctx.shadowBlur = 16;
    ctx.fillStyle = "rgba(76,201,240,.75)";
    ctx.beginPath(); ctx.ellipse(cx, cy, geo.cell * 0.36, geo.cell * 0.26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#caf0f8"; ctx.lineWidth = Math.max(2, geo.cell * 0.06);
    ctx.beginPath(); ctx.ellipse(cx, cy, geo.cell * (0.24 + Math.sin(time * 3) * 0.03),
      geo.cell * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${Math.max(10, geo.cell * 0.34)}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.fillText("✚", cx, cy + geo.cell * 0.12);
    ctx.restore();
  }

  // Lantern-oil flares: pick one up to refill the Space/F flare that stuns hunters.
  for (const key of maze.flares || []) {
    const [x, y] = key.split(",").map(Number);
    const [cx, cy] = centre(x, y);
    const bob = Math.sin(time * 3.4 + y) * geo.cell * 0.05;
    ctx.save();
    ctx.shadowColor = "#ff9f1c"; ctx.shadowBlur = 16;
    ctx.fillStyle = "#ff9f1c";
    ctx.beginPath();
    ctx.moveTo(cx, cy - geo.cell * 0.34 + bob);
    ctx.quadraticCurveTo(cx + geo.cell * 0.24, cy - geo.cell * 0.02 + bob, cx + geo.cell * 0.15, cy + geo.cell * 0.24 + bob);
    ctx.quadraticCurveTo(cx, cy + geo.cell * 0.36 + bob, cx - geo.cell * 0.15, cy + geo.cell * 0.24 + bob);
    ctx.quadraticCurveTo(cx - geo.cell * 0.24, cy - geo.cell * 0.02 + bob, cx, cy - geo.cell * 0.34 + bob);
    ctx.fill();
    ctx.fillStyle = "#ffe66d";
    ctx.beginPath(); ctx.arc(cx, cy + geo.cell * 0.1 + bob, geo.cell * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Rune levers open a secret hedge shortcut somewhere in the garden.
  for (const [key, lever] of maze.levers || []) {
    const [x, y] = key.split(",").map(Number);
    const [cx, cy] = centre(x, y);
    ctx.save();
    ctx.globalAlpha = lever.pulled ? 0.45 : 1;
    ctx.shadowColor = lever.pulled ? "transparent" : "#80ed99"; ctx.shadowBlur = 14;
    ctx.fillStyle = "#3a2e1a";
    roundedRect(ctx, cx - geo.cell * 0.26, cy + geo.cell * 0.12, geo.cell * 0.52, geo.cell * 0.2, 4);
    ctx.fill();
    ctx.strokeStyle = "#80ed99"; ctx.lineWidth = Math.max(3, geo.cell * 0.1); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx, cy + geo.cell * 0.16);
    ctx.lineTo(cx + geo.cell * (lever.pulled ? 0.26 : -0.26), cy - geo.cell * 0.3);
    ctx.stroke();
    ctx.fillStyle = "#80ed99";
    ctx.beginPath();
    ctx.arc(cx + geo.cell * (lever.pulled ? 0.26 : -0.26), cy - geo.cell * 0.32, geo.cell * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The exit: a golden beacon arch you can spot from anywhere in the garden.
  const [ex, ey] = centre(maze.exit.x, maze.exit.y);
  const pulse = 1 + Math.sin(time * 3.2) * 0.08;
  ctx.save();
  const beam = ctx.createLinearGradient(ex, ey - geo.cell * 1.6, ex, ey);
  beam.addColorStop(0, "rgba(255,230,109,0)");
  beam.addColorStop(1, "rgba(255,230,109,.5)");
  ctx.fillStyle = beam;
  ctx.fillRect(ex - geo.cell * 0.3, ey - geo.cell * 1.6, geo.cell * 0.6, geo.cell * 1.6);
  ctx.shadowColor = "#ffe66d"; ctx.shadowBlur = 26;
  ctx.strokeStyle = "#ffe66d";
  ctx.lineWidth = Math.max(3.5, geo.cell * 0.13);
  ctx.beginPath();
  ctx.arc(ex, ey + geo.cell * 0.34, geo.cell * 0.36 * pulse, Math.PI, 0);
  ctx.lineTo(ex + geo.cell * 0.36 * pulse, ey + geo.cell * 0.42);
  ctx.moveTo(ex - geo.cell * 0.36 * pulse, ey + geo.cell * 0.34);
  ctx.lineTo(ex - geo.cell * 0.36 * pulse, ey + geo.cell * 0.42);
  ctx.stroke();
  ctx.fillStyle = "#fff8cc";
  drawStar(ctx, ex, ey - geo.cell * 0.05, geo.cell * 0.2 * pulse, time);
  ctx.fill();
  ctx.restore();

  const [sx, sy] = centre(maze.start.x, maze.start.y);
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.font = `800 ${Math.max(9, geo.cell * 0.26)}px system-ui, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText("START ▸", geo.originX + 4, sy + geo.cell * 0.34);
  ctx.fillStyle = "#ffe66d";
  ctx.textAlign = "right";
  ctx.fillText("◂ EXIT", geo.originX + geo.width - 4, ey + geo.cell * 0.46);
}

function drawSentinel(ctx, sentinel, geo, time) {
  const cx = geo.originX + (sentinel.x + 0.5) * geo.cell;
  const cy = geo.originY + (sentinel.y + 0.5) * geo.cell + Math.sin(time * 4 + sentinel.index) * 2;
  ctx.save();
  ctx.shadowColor = "rgba(199,125,255,.8)"; ctx.shadowBlur = 16;
  ctx.fillStyle = "#2a1a3e";
  ctx.beginPath();
  ctx.arc(cx, cy - geo.cell * 0.08, geo.cell * 0.3, Math.PI, 0);
  ctx.lineTo(cx + geo.cell * 0.3, cy + geo.cell * 0.34);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(cx + geo.cell * (0.3 - (i + 0.5) * 0.15), cy + geo.cell * 0.2);
    ctx.lineTo(cx + geo.cell * (0.3 - (i + 1) * 0.15), cy + geo.cell * 0.34);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ff5d8f";
  ctx.beginPath();
  ctx.arc(cx - geo.cell * 0.11, cy - geo.cell * 0.1, geo.cell * 0.055, 0, Math.PI * 2);
  ctx.arc(cx + geo.cell * 0.11, cy - geo.cell * 0.1, geo.cell * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHunter(ctx, hunter, geo, time) {
  if (!hunter || hunter.banished) return;
  const keeper = hunter.kind === "keeper";
  const cx = geo.originX + (hunter.px + 0.5) * geo.cell;
  const cy = geo.originY + (hunter.py + 0.5) * geo.cell + Math.sin(time * 5 + hunter.px) * 2.5;
  const r = geo.cell * (keeper ? 0.46 : 0.3);
  ctx.save();
  if (hunter.stunnedFor > 0) ctx.globalAlpha = 0.55;
  ctx.shadowColor = keeper ? "#ffd166" : "#4cc9f0"; ctx.shadowBlur = keeper ? 26 : 18;
  const body = ctx.createRadialGradient(cx, cy - r * 0.3, 2, cx, cy, r * 1.25);
  body.addColorStop(0, keeper ? "#5a4a8a" : "#9be7ff");
  body.addColorStop(1, keeper ? "#17102e" : "rgba(76,201,240,.15)");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.15, r, Math.PI, 0);
  ctx.lineTo(cx + r, cy + r * 0.9);
  for (let i = 0; i < 5; i++) {
    ctx.lineTo(cx + r * (1 - (i + 0.5) * 0.4), cy + r * 0.55 + Math.sin(time * 7 + i) * 2);
    ctx.lineTo(cx + r * (1 - (i + 1) * 0.4), cy + r * 0.9);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  if (keeper) {
    // The Keeper wears the crown of the ninth depth.
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.7, cy - r * 1.05);
    ctx.lineTo(cx - r * 0.45, cy - r * 1.5); ctx.lineTo(cx - r * 0.12, cy - r * 1.12);
    ctx.lineTo(cx + r * 0.12, cy - r * 1.58); ctx.lineTo(cx + r * 0.45, cy - r * 1.12);
    ctx.lineTo(cx + r * 0.7, cy - r * 1.45); ctx.lineTo(cx + r * 0.7, cy - r * 0.95);
    ctx.lineTo(cx - r * 0.7, cy - r * 0.95);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = hunter.stunnedFor > 0 ? "#ffe66d" : (keeper ? "#ff5d8f" : "#123a5c");
  ctx.beginPath();
  ctx.arc(cx - r * 0.34, cy - r * 0.25, r * 0.13, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.34, cy - r * 0.25, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  if (hunter.stunnedFor > 0) {
    ctx.fillStyle = "#ffe66d";
    ctx.font = `800 ${Math.max(11, geo.cell * 0.4)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("✦ ✦", cx, cy - r * 1.35);
  }
  ctx.restore();
}

function drawPlayer(ctx, run, geo, time) {
  const player = run.player;
  const cx = geo.originX + (player.px + 0.5) * geo.cell;
  const cy = geo.originY + (player.py + 0.5) * geo.cell;
  const bob = run.moving ? Math.abs(Math.sin(time * 14)) * geo.cell * 0.07 : Math.sin(time * 2.4) * geo.cell * 0.03;
  const blink = run.invulnerableFor > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  const lantern = ctx.createRadialGradient(cx, cy, 2, cx, cy, geo.cell * 2.6);
  lantern.addColorStop(0, run.def.theme.glow);
  lantern.addColorStop(1, "rgba(255,209,102,0)");
  ctx.fillStyle = lantern;
  ctx.beginPath(); ctx.arc(cx, cy, geo.cell * 2.6, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(cx, cy + geo.cell * 0.34, geo.cell * 0.26, geo.cell * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  ctx.fillStyle = "#e4572e";
  ctx.beginPath();
  ctx.moveTo(cx, cy - geo.cell * 0.42 - bob);
  ctx.quadraticCurveTo(cx + geo.cell * 0.36, cy - geo.cell * 0.1 - bob, cx + geo.cell * 0.28, cy + geo.cell * 0.36);
  ctx.quadraticCurveTo(cx, cy + geo.cell * 0.24, cx - geo.cell * 0.28, cy + geo.cell * 0.36);
  ctx.quadraticCurveTo(cx - geo.cell * 0.36, cy - geo.cell * 0.1 - bob, cx, cy - geo.cell * 0.42 - bob);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = "#f4a259";
  ctx.beginPath(); ctx.arc(cx, cy - geo.cell * 0.24 - bob, geo.cell * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffe8d6";
  ctx.beginPath(); ctx.arc(cx, cy - geo.cell * 0.2 - bob, geo.cell * 0.165, 0, Math.PI * 2); ctx.fill();
  const look = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[player.facing] || [1, 0];
  ctx.fillStyle = "#263238";
  ctx.beginPath();
  ctx.arc(cx - geo.cell * 0.06 + look[0] * 2, cy - geo.cell * 0.21 - bob + look[1] * 2, geo.cell * 0.028, 0, Math.PI * 2);
  ctx.arc(cx + geo.cell * 0.06 + look[0] * 2, cy - geo.cell * 0.21 - bob + look[1] * 2, geo.cell * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // Held lantern
  const lx = cx + geo.cell * 0.34;
  const ly = cy + geo.cell * 0.08 - bob;
  ctx.strokeStyle = "#5a3d1e"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx + geo.cell * 0.16, cy); ctx.lineTo(lx, ly - geo.cell * 0.14); ctx.stroke();
  ctx.shadowColor = "#ffd166"; ctx.shadowBlur = 18;
  ctx.fillStyle = "#ffd166";
  roundedRect(ctx, lx - geo.cell * 0.11, ly - geo.cell * 0.14, geo.cell * 0.22, geo.cell * 0.3, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#7a4a12"; ctx.lineWidth = 2;
  roundedRect(ctx, lx - geo.cell * 0.11, ly - geo.cell * 0.14, geo.cell * 0.22, geo.cell * 0.3, 4);
  ctx.stroke();
  ctx.restore();
}

export function drawGame(ctx, run, time) {
  const geo = mazeGeometry(ctx.canvas, run.maze);
  ctx.save();
  if (run.shake > 0) {
    ctx.translate((Math.random() - 0.5) * run.shake * 14, (Math.random() - 0.5) * run.shake * 14);
  }
  drawFloor(ctx, run, geo, time);
  drawFeatures(ctx, run, geo, time);
  drawWalls(ctx, run, geo);
  for (const sentinel of run.sentinels) drawSentinel(ctx, sentinel, geo, time);
  for (const wisp of run.wisps || []) drawHunter(ctx, wisp, geo, time);
  drawHunter(ctx, run.keeper, geo, time);
  drawPlayer(ctx, run, geo, time);

  // Lantern fog: the garden darkens beyond your light (tighter on Gloom).
  const pcx = geo.originX + (run.player.px + 0.5) * geo.cell;
  const pcy = geo.originY + (run.player.py + 0.5) * geo.cell;
  const lanternR = geo.cell * (run.difficulty?.lantern || 3.4) * (run.flareFlash > 0 ? 2.1 : 1);
  const fog = ctx.createRadialGradient(pcx, pcy, lanternR * 0.45, pcx, pcy, lanternR * 1.9);
  fog.addColorStop(0, "rgba(2,4,10,0)");
  fog.addColorStop(1, "rgba(2,4,10,.34)");
  ctx.fillStyle = fog;
  ctx.fillRect(geo.originX - 12, geo.originY - 12, geo.width + 24, geo.height + 24);
  if (run.flareFlash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.5, run.flareFlash);
    ctx.fillStyle = "#fff3b0";
    ctx.beginPath(); ctx.arc(pcx, pcy, lanternR * 1.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Objective compass arrow hugging the lantern light.
  if (run.objective && run.status === "playing") {
    const angle = Math.atan2(run.objective.y - run.player.py, run.objective.x - run.player.px);
    const ax = pcx + Math.cos(angle) * geo.cell * 1.15;
    const ay = pcy + Math.sin(angle) * geo.cell * 1.15;
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(angle);
    ctx.shadowColor = "#ffe66d"; ctx.shadowBlur = 10;
    ctx.fillStyle = "rgba(255,230,109,.92)";
    ctx.beginPath();
    ctx.moveTo(geo.cell * 0.24, 0); ctx.lineTo(-geo.cell * 0.14, -geo.cell * 0.15);
    ctx.lineTo(-geo.cell * 0.05, 0); ctx.lineTo(-geo.cell * 0.14, geo.cell * 0.15);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  for (const particle of run.particles) {
    ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(geo.originX + (particle.x + 0.5) * geo.cell, geo.originY + (particle.y + 0.5) * geo.cell,
      particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  for (const floater of run.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - floater.age / 1.4);
    ctx.font = `800 ${Math.max(13, geo.cell * 0.42)}px system-ui, sans-serif`;
    ctx.fillStyle = floater.color;
    ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = 3;
    const fx = geo.originX + (floater.x + 0.5) * geo.cell;
    const fy = geo.originY + (floater.y + 0.2) * geo.cell - floater.age * 34;
    ctx.strokeText(floater.text, fx, fy);
    ctx.fillText(floater.text, fx, fy);
  }
  // Achievement toasts slide in at the top of the garden.
  (run.toasts || []).forEach((toast, i) => {
    const alpha = Math.max(0, Math.min(1, (3.2 - toast.age) / 0.6));
    ctx.globalAlpha = alpha;
    ctx.font = "800 16px system-ui, sans-serif";
    const w = ctx.measureText(toast.text).width + 30;
    const x = (ctx.canvas.width - w) / 2;
    const y = 14 + i * 42;
    ctx.fillStyle = "rgba(20,16,6,.88)";
    roundedRect(ctx, x, y, w, 34, 17); ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#ffe9a8"; ctx.textAlign = "center";
    ctx.fillText(toast.text, ctx.canvas.width / 2, y + 22);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  return geo;
}
