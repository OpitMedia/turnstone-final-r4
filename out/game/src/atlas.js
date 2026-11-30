// A tiny procedural texture atlas. Every tile is 16x16 pixels drawn once into a
// 64x64 canvas. No image files, so game/ stays offline and small.

export const TILE = 16;
export const GRID = 4;
export const SIZE = TILE * GRID;

export const TILES = {
  stone: 0,
  dirt: 1,
  grass_top: 2,
  grass_side: 3,
  wood_side: 4,
  wood_top: 5,
  leaves: 6,
  sand: 7,
  turnstone: 8,
  beacon: 9,
  brick: 10,
  moss: 11,
  bedrock: 12,
  crystal: 13,
};

// tile index -> uv rect (v grows downward, the texture is created with flipY = false)
export function tileUV(index) {
  const i = index % GRID;
  const j = Math.floor(index / GRID);
  const s = 1 / GRID;
  return { u0: i * s, u1: (i + 1) * s, v0: j * s, v1: (j + 1) * s };
}

// deterministic noise so the world looks the same every run
function hash(x, y) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function shade(hex, f) {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

function paintTile(ctx, index, base, opts = {}) {
  const { noise = 0.16, speck = 0.1, border = null, rows = null } = opts;
  const ox = (index % GRID) * TILE;
  const oy = Math.floor(index / GRID) * TILE;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const n = hash(ox + x, oy + y) - 0.5;
      let f = 1 + n * noise * 2;
      if (hash(ox + x * 3, oy + y * 7) > 1 - speck) f *= 0.82;
      // blocky rows for planks / bricks
      if (rows) {
        const row = Math.floor(y / rows.size);
        f *= 1 + ((hash(row * 91 + ox, 3) - 0.5) * rows.vary);
        if (y % rows.size === 0) f *= 0.78;
        if (rows.brick && (x + (row % 2) * rows.size) % (rows.size * 2) === 0) f *= 0.8;
      }
      ctx.fillStyle = shade(base, f);
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
  if (border) {
    ctx.fillStyle = border;
    ctx.fillRect(ox, oy, TILE, 1);
    ctx.fillRect(ox, oy + TILE - 1, TILE, 1);
    ctx.fillRect(ox, oy, 1, TILE);
    ctx.fillRect(ox + TILE - 1, oy, 1, TILE);
  }
}

export function createAtlasCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  paintTile(ctx, TILES.stone, 0x8a8a86, { noise: 0.14, speck: 0.14 });
  paintTile(ctx, TILES.dirt, 0x7a5533, { noise: 0.2, speck: 0.18 });
  paintTile(ctx, TILES.grass_top, 0x5f9a3c, { noise: 0.2, speck: 0.2 });
  paintTile(ctx, TILES.grass_side, 0x7a5533, { noise: 0.2, speck: 0.16 });

  // grass_side: a green lip along the top edge
  {
    const ox = (TILES.grass_side % GRID) * TILE;
    const oy = Math.floor(TILES.grass_side / GRID) * TILE;
    for (let x = 0; x < TILE; x++) {
      const depth = 3 + Math.floor(hash(ox + x, 7) * 3);
      for (let y = 0; y < depth; y++) {
        ctx.fillStyle = shade(0x5f9a3c, 1 + (hash(ox + x, oy + y) - 0.5) * 0.3);
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  paintTile(ctx, TILES.wood_side, 0x7d5a34, { noise: 0.1, speck: 0.04, rows: { size: 4, vary: 0.18 } });
  paintTile(ctx, TILES.wood_top, 0xa88450, { noise: 0.1, speck: 0.05, rows: { size: 2, vary: 0.1 } });
  paintTile(ctx, TILES.leaves, 0x3f7a2e, { noise: 0.3, speck: 0.3, border: 'rgba(20,50,16,.5)' });
  paintTile(ctx, TILES.sand, 0xd8c48f, { noise: 0.12, speck: 0.12 });
  paintTile(ctx, TILES.turnstone, 0xe8b231, { noise: 0.08, speck: 0.05, border: 'rgba(255,246,180,.75)' });
  paintTile(ctx, TILES.beacon, 0x4fc4d8, { noise: 0.08, speck: 0.05, border: 'rgba(220,250,255,.8)' });
  paintTile(ctx, TILES.brick, 0xa89c88, { noise: 0.1, speck: 0.08, rows: { size: 4, vary: 0.14, brick: true } });
  paintTile(ctx, TILES.moss, 0x6d8a56, { noise: 0.24, speck: 0.2 });
  paintTile(ctx, TILES.bedrock, 0x4a4a4a, { noise: 0.18, speck: 0.2 });
  paintTile(ctx, TILES.crystal, 0xb6e0ff, { noise: 0.1, speck: 0.05, border: 'rgba(255,255,255,.7)' });

  return canvas;
}
