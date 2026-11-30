// TURNSTONE — configuration
export const WORLD = { W: 28, H: 20, D: 28 };
export const BLOCK_SIZE = 1;

// Block ids
export const AIR = 0;
export const STONE = 1;
export const DIRT = 2;
export const GRASS = 3;
export const WOOD = 4;
export const LEAVES = 5;
export const SAND = 6;
export const TURNSTONE = 7;  // collectible
export const BEACON = 8;     // goal
export const WATER = 9;
export const BRICK = 10;     // worked stone for the cube's architecture
export const BEDROCK = 11;   // the sealed outer shell, unbreakable
export const CRYSTAL = 12;   // decorative growths that light the walls

export const BLOCKS = {
  [STONE]:     { name: 'Stone',     color: [0.48, 0.46, 0.44], opaque: true },
  [DIRT]:      { name: 'Dirt',      color: [0.50, 0.36, 0.22], opaque: true },
  [GRASS]:     { name: 'Grass',     color: [0.32, 0.58, 0.24], opaque: true },
  [WOOD]:      { name: 'Wood',      color: [0.58, 0.40, 0.22], opaque: true },
  [LEAVES]:    { name: 'Leaves',    color: [0.24, 0.52, 0.18], opaque: false },
  [SAND]:      { name: 'Sand',      color: [0.82, 0.74, 0.52], opaque: true },
  [TURNSTONE]: { name: 'Turnstone', color: [0.92, 0.72, 0.20], opaque: true, glow: true },
  [BEACON]:    { name: 'Beacon',    color: [0.30, 0.70, 0.90], opaque: true, glow: true },
  [WATER]:     { name: 'Water',     color: [0.20, 0.45, 0.75], opaque: false },
  [BRICK]:     { name: 'Brick',     color: [0.62, 0.58, 0.50], opaque: true },
  [BEDROCK]:   { name: 'Bedrock',   color: [0.34, 0.34, 0.36], opaque: true },
  [CRYSTAL]:   { name: 'Crystal',   color: [0.62, 0.86, 1.00], opaque: true, glow: true },
};

export const isOpaque = (id) => !!BLOCKS[id]?.opaque;

// Gravity phases: 0=down, 1=right, 2=up, 3=left (rotating around Z)
export const GRAVITY_DIRS = [
  [0, -1, 0],
  [1, 0, 0],
  [0, 1, 0],
  [-1, 0, 0],
];
export const GRAVITY_CYCLE_MS = 40000;
export const GRAVITY_TRANSITION_MS = 1200;
// Three minutes to gather six stones and carry them back to the beacon.
export const RUN_MS = 180000;

// Player
export const PLAYER = {
  height: 1.7,
  radius: 0.35,
  speed: 5.0,
  jump: 7.0,
  gravity: 24.0,
  reach: 6.0,
};

// World generation
export const SEED_COUNT = 6;  // turnstones to collect
export const WATER_LEVEL = 3;

// Palette for UI
export const PALETTE = {
  sky: 0x1a2a3a,
  fog: 0x1a2a3a,
  sun: 0xffeedd,
  ground: 0x3a4a3a,
};