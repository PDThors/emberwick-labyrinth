// Level definitions: each garden is larger, darker and more guarded than the last.
export const LEVEL_DEFS = [
  {
    name: "Emberwick Gate", cols: 15, rows: 11, stars: 3, sentinels: 1, traps: 2, portals: 1,
    braid: 0.10, parSeconds: 75, theme: {
      sky: "#17251f", floorA: "#244034", floorB: "#1d352c", wall: "#3f6b4f", wallTop: "#69a06b",
      accent: "#ffd166", exit: "#ffe66d", glow: "rgba(255,209,102,.55)", panel: "#102019"
    }
  },
  {
    name: "Violet Hollow", cols: 19, rows: 13, stars: 4, sentinels: 2, traps: 4, portals: 1,
    braid: 0.08, parSeconds: 105, theme: {
      sky: "#211733", floorA: "#33234d", floorB: "#2a1c42", wall: "#5b4382", wallTop: "#9270bd",
      accent: "#ff9de2", exit: "#ffe66d", glow: "rgba(255,157,226,.5)", panel: "#170f2b"
    }
  },
  {
    name: "Sunken Bell Court", cols: 23, rows: 15, stars: 5, sentinels: 3, traps: 6, portals: 2,
    braid: 0.07, parSeconds: 140, theme: {
      sky: "#0d2436", floorA: "#173d55", floorB: "#123146", wall: "#2c6684", wallTop: "#5da3bd",
      accent: "#7bf1d3", exit: "#ffe66d", glow: "rgba(123,241,211,.5)", panel: "#081a29"
    }
  },
  {
    name: "Cinder Rosarium", cols: 27, rows: 17, stars: 6, sentinels: 4, traps: 8, portals: 2,
    braid: 0.06, parSeconds: 180, theme: {
      sky: "#2b1418", floorA: "#472126", floorB: "#3a1a20", wall: "#7a3b42", wallTop: "#b96a68",
      accent: "#ffb36b", exit: "#ffe66d", glow: "rgba(255,179,107,.55)", panel: "#1d0c10"
    }
  },
  {
    name: "The Gloaming Heart", cols: 31, rows: 19, stars: 7, sentinels: 5, traps: 10, portals: 3,
    braid: 0.05, parSeconds: 230, theme: {
      sky: "#101426", floorA: "#1d2447", floorB: "#171d3a", wall: "#3d4a8a", wallTop: "#7286d8",
      accent: "#9be7ff", exit: "#ffe66d", glow: "rgba(155,231,255,.55)", panel: "#0a0e20"
    }
  }
];

export const KEY_COLORS = [
  { id: "amber", label: "Amber Key", color: "#ffb703" },
  { id: "rose", label: "Rose Key", color: "#ff5d8f" },
  { id: "teal", label: "Teal Key", color: "#2ec4b6" }
];

export function levelDef(index) {
  return LEVEL_DEFS[Math.min(index, LEVEL_DEFS.length - 1)];
}
