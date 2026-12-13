// Keyboard and mouse input: held keys keep walking, clicking a cell pathfinds there.
const KEY_DIRECTIONS = {
  ArrowUp: "north", KeyW: "north",
  ArrowRight: "east", KeyD: "east",
  ArrowDown: "south", KeyS: "south",
  ArrowLeft: "west", KeyA: "west"
};

export function attachInput(handlers) {
  const held = new Set();
  window.addEventListener("keydown", (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) {
      event.preventDefault();
      held.add(direction);
      handlers.onDirection(direction, true);
      return;
    }
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") handlers.onDash(true);
    if (event.code === "Space") { event.preventDefault(); handlers.onAction(); }
    if (event.code === "KeyR") handlers.onRestart();
    if (event.code === "KeyP" || event.code === "Escape") handlers.onPause();
    if (event.code === "KeyM") handlers.onMute();
    if (event.code === "Enter") handlers.onConfirm();
  });
  window.addEventListener("keyup", (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) {
      held.delete(direction);
      handlers.onDirection(direction, held.size > 0 ? [...held].pop() : null);
    }
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") handlers.onDash(false);
  });
  return held;
}

export function canvasCellFromClick(canvas, geo, maze, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const px = (event.clientX - rect.left) * scaleX;
  const py = (event.clientY - rect.top) * scaleY;
  const x = Math.floor((px - geo.originX) / geo.cell);
  const y = Math.floor((py - geo.originY) / geo.cell);
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return { x, y };
}
