export const STORAGE_KEY = "neon_void_conquest_hs_v1";
export const CHECKPOINT_KEY = "neon_void_conquest_checkpoint_v1";

export const STATE = {
  MENU: "menu",
  PLAYING: "playing",
  PAUSED: "paused",
  DYING: "dying",
  VICTORY: "victory",
  GAMEOVER: "gameover"
};

export const MAX_LIVES = 5;
export const START_WAVE = 1;
export const CAMPAIGN_WAVES = 7;

export const FRONTLINE_RATIO = 0.52; // Top 52% of arena grants Frontline bonus

export const COLORS = {
  cyan: "#00f3ff",
  cyanLight: "#b8fcff",
  magenta: "#ff007f",
  red: "#ff2a55",
  amber: "#ffb703",
  gold: "#ffd166",
  yellow: "#ffe600",
  purple: "#c724ff",
  green: "#00f59b",
  white: "#ffffff"
};

export const SECTORS = [
  {
    id: 1,
    code: "SECTOR 1",
    name: "OUTER DRIFT",
    subtitle: "ANTIEKE RUIMTESONDES & RELAY-BEACONS",
    accent: "#ffb703",
    bgTop: "#020309",
    bgMid: "#050816",
    bgBot: "#0c0a20",
    gridColor: "rgba(255, 183, 3, 0.18)",
    vertGridColor: "rgba(0, 243, 255, 0.06)",
    bpm: 104,
    waves: [1, 2]
  },
  {
    id: 2,
    code: "SECTOR 2",
    name: "PERIMETER NET",
    subtitle: "AUTONOME DRONES • FLANKERS • SWEEPERS",
    accent: "#ff4d6d",
    bgTop: "#030410",
    bgMid: "#0a0720",
    bgBot: "#1c0926",
    gridColor: "rgba(255, 77, 109, 0.22)",
    vertGridColor: "rgba(0, 243, 255, 0.08)",
    bpm: 114,
    waves: [3, 4]
  },
  {
    id: 3,
    code: "SECTOR 3",
    name: "ORBITAL ARMADA",
    subtitle: "REFLECTOR-SCHILDEN & OORLOGSVLOOT",
    accent: "#c724ff",
    bgTop: "#040314",
    bgMid: "#11072b",
    bgBot: "#260836",
    gridColor: "rgba(199, 36, 255, 0.24)",
    vertGridColor: "rgba(0, 243, 255, 0.1)",
    bpm: 122,
    waves: [5, 6]
  },
  {
    id: 4,
    code: "SECTOR 4",
    name: "HOMEWORLD CORE",
    subtitle: "PLANETAIRE VERDEDIGING // EINDBAAS",
    accent: "#ff007f",
    bgTop: "#090212",
    bgMid: "#1a0624",
    bgBot: "#32072b",
    gridColor: "rgba(255, 0, 127, 0.28)",
    vertGridColor: "rgba(255, 230, 0, 0.09)",
    bpm: 130,
    waves: [7]
  }
];

export function getSectorForWave(waveNum) {
  if (waveNum <= 2) return SECTORS[0];
  if (waveNum <= 4) return SECTORS[1];
  if (waveNum <= 6) return SECTORS[2];
  if (waveNum === 7) return SECTORS[3];
  // Endless Overdrive cycles sectors with heightened intensity
  const idx = (waveNum - 8) % SECTORS.length;
  return {
    ...SECTORS[idx],
    id: 4 + Math.floor((waveNum - 7) / 2) + 1,
    code: `OVERDRIVE ${waveNum - 7}`,
    name: SECTORS[idx].name,
    subtitle: "ENDLESS OVERDRIVE",
    bpm: Math.min(144, 128 + (waveNum - 7) * 2)
  };
}
