// Level definitions: nine depths, each larger, darker and more guarded than the last.
// Every depth adds a mechanic: keys, portals, traps, sentinels, relics, moonwells,
// rune levers that open secret shortcuts, hunting wisps, and finally the Keeper.
export const LEVEL_DEFS = [
  {
    name: "Emberwick Gate", short: "Gate", cols: 15, rows: 11, stars: 3, sentinels: 1, wisps: 0,
    traps: 2, portals: 1, relics: 1, wells: 1, levers: 0, flares: 1, keeper: false,
    braid: 0.10, parSeconds: 75, theme: {
      sky: "#17251f", floorA: "#244034", floorB: "#1d352c", wall: "#3f6b4f", wallTop: "#69a06b",
      accent: "#ffd166", exit: "#ffe66d", glow: "rgba(255,209,102,.55)", panel: "#102019"
    }
  },
  {
    name: "Violet Hollow", short: "Hollow", cols: 19, rows: 13, stars: 4, sentinels: 2, wisps: 0,
    traps: 4, portals: 1, relics: 1, wells: 1, levers: 1, flares: 1, keeper: false,
    braid: 0.08, parSeconds: 105, theme: {
      sky: "#211733", floorA: "#33234d", floorB: "#2a1c42", wall: "#5b4382", wallTop: "#9270bd",
      accent: "#ff9de2", exit: "#ffe66d", glow: "rgba(255,157,226,.5)", panel: "#170f2b"
    }
  },
  {
    name: "Sunken Bell Court", short: "Bell Court", cols: 23, rows: 15, stars: 5, sentinels: 3, wisps: 1,
    traps: 6, portals: 2, relics: 2, wells: 1, levers: 1, flares: 2, keeper: false,
    braid: 0.07, parSeconds: 140, theme: {
      sky: "#0d2436", floorA: "#173d55", floorB: "#123146", wall: "#2c6684", wallTop: "#5da3bd",
      accent: "#7bf1d3", exit: "#ffe66d", glow: "rgba(123,241,211,.5)", panel: "#081a29"
    }
  },
  {
    name: "Cinder Rosarium", short: "Rosarium", cols: 27, rows: 17, stars: 6, sentinels: 4, wisps: 1,
    traps: 8, portals: 2, relics: 2, wells: 1, levers: 1, flares: 2, keeper: false,
    braid: 0.06, parSeconds: 180, theme: {
      sky: "#2b1418", floorA: "#472126", floorB: "#3a1a20", wall: "#7a3b42", wallTop: "#b96a68",
      accent: "#ffb36b", exit: "#ffe66d", glow: "rgba(255,179,107,.55)", panel: "#1d0c10"
    }
  },
  {
    name: "The Gloaming Heart", short: "Heart", cols: 31, rows: 19, stars: 7, sentinels: 5, wisps: 2,
    traps: 10, portals: 3, relics: 3, wells: 2, levers: 2, flares: 2, keeper: false,
    braid: 0.05, parSeconds: 230, theme: {
      sky: "#101426", floorA: "#1d2447", floorB: "#171d3a", wall: "#3d4a8a", wallTop: "#7286d8",
      accent: "#9be7ff", exit: "#ffe66d", glow: "rgba(155,231,255,.55)", panel: "#0a0e20"
    }
  },
  {
    name: "Frost Lantern Deep", short: "Frost Deep", cols: 33, rows: 21, stars: 8, sentinels: 5, wisps: 2,
    traps: 12, portals: 3, relics: 3, wells: 2, levers: 2, flares: 3, keeper: false,
    braid: 0.05, parSeconds: 260, theme: {
      sky: "#0a1e2e", floorA: "#16344a", floorB: "#102a3e", wall: "#2e6b8a", wallTop: "#8fd8f2",
      accent: "#b8f1ff", exit: "#ffe66d", glow: "rgba(184,241,255,.55)", panel: "#071826"
    }
  },
  {
    name: "Ember Vaults", short: "Vaults", cols: 35, rows: 21, stars: 8, sentinels: 6, wisps: 3,
    traps: 14, portals: 3, relics: 3, wells: 2, levers: 2, flares: 3, keeper: false,
    braid: 0.045, parSeconds: 290, theme: {
      sky: "#241106", floorA: "#45250f", floorB: "#381c0b", wall: "#8a4b1d", wallTop: "#e08a3c",
      accent: "#ffc46b", exit: "#ffe66d", glow: "rgba(255,196,107,.6)", panel: "#1c0d04"
    }
  },
  {
    name: "Thorn Cathedral", short: "Cathedral", cols: 37, rows: 23, stars: 9, sentinels: 7, wisps: 3,
    traps: 16, portals: 4, relics: 4, wells: 2, levers: 3, flares: 3, keeper: false,
    braid: 0.04, parSeconds: 330, theme: {
      sky: "#160b26", floorA: "#2b1747", floorB: "#221238", wall: "#5a2e8a", wallTop: "#a06be0",
      accent: "#d8b4fe", exit: "#ffe66d", glow: "rgba(216,180,254,.55)", panel: "#100722"
    }
  },
  {
    name: "The Keeper's Crown", short: "Keeper", cols: 39, rows: 23, stars: 10, sentinels: 7, wisps: 4,
    traps: 18, portals: 4, relics: 4, wells: 3, levers: 3, flares: 4, keeper: true,
    braid: 0.04, parSeconds: 380, theme: {
      sky: "#0d0d1f", floorA: "#23233f", floorB: "#1a1a30", wall: "#4a4a8a", wallTop: "#a79ae0",
      accent: "#ffd166", exit: "#ffe66d", glow: "rgba(255,209,102,.65)", panel: "#08081a"
    }
  }
];

export const KEY_COLORS = [
  { id: "amber", label: "Amber Key", color: "#ffb703" },
  { id: "rose", label: "Rose Key", color: "#ff5d8f" },
  { id: "teal", label: "Teal Key", color: "#2ec4b6" }
];

// Difficulty changes hearts, enemy speed, lantern radius and the score multiplier.
export const DIFFICULTIES = {
  story:  { label: "Story",   hearts: 5, enemySpeed: 0.72, lantern: 4.2, scoreMul: 0.8, penalty: 3 },
  classic:{ label: "Classic", hearts: 3, enemySpeed: 1.0,  lantern: 3.4, scoreMul: 1.0, penalty: 5 },
  gloom:  { label: "Gloom",   hearts: 2, enemySpeed: 1.35, lantern: 2.7, scoreMul: 1.6, penalty: 8 }
};

export function levelDef(index) {
  return LEVEL_DEFS[Math.min(index, LEVEL_DEFS.length - 1)];
}

// Endless mode: depths keep growing past the campaign, cycling the nine themes.
export function endlessDef(depth) {
  const base = LEVEL_DEFS[depth % LEVEL_DEFS.length];
  const tier = Math.floor(depth / LEVEL_DEFS.length);
  return {
    ...base,
    name: `Endless Depth ${depth + 1} — ${base.name}`,
    short: `Depth ${depth + 1}`,
    cols: Math.min(45, base.cols + tier * 4),
    rows: Math.min(27, base.rows + tier * 2),
    stars: base.stars + tier * 2,
    sentinels: Math.min(10, base.sentinels + tier),
    wisps: Math.min(6, base.wisps + tier),
    traps: base.traps + tier * 4,
    relics: base.relics + tier,
    keeper: depth % 9 === 8,
    parSeconds: base.parSeconds + tier * 60
  };
}
