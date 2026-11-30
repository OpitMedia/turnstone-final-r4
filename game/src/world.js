import { WORLD, AIR, STONE, DIRT, GRASS, WOOD, LEAVES, SAND, TURNSTONE, BEACON, WATER, WATER_LEVEL, SEED_COUNT } from './config.js';

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.W = WORLD.W; this.H = WORLD.H; this.D = WORLD.D;
    this.data = new Uint8Array(this.W * this.H * this.D);
    this.turnstones = []; // positions of collectible turnstones
    this.beaconPos = null;
    this.generate();
  }

  idx(x, y, z) {
    if (x < 0 || x >= this.W || y < 0 || y >= this.H || z < 0 || z >= this.D) return -1;
    return (y * this.W * this.D) + (z * this.W) + x;
  }

  get(x, y, z) {
    const i = this.idx(x, y, z);
    return i < 0 ? 0 : this.data[i];
  }

  set(x, y, z, id) {
    const i = this.idx(x, y, z);
    if (i >= 0) this.data[i] = id;
  }

  // Simple seeded PRNG
  rng(s) {
    let t = (s + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  noise(x, z, scale = 0.08) {
    // Simple value noise
    const ix = Math.floor(x * scale);
    const iz = Math.floor(z * scale);
    return this.rng(ix * 374761393 + iz * 668265263 + this.seed * 982451653);
  }

  generate() {
    // Fill with air
    this.data.fill(0);

    // Terrain: floating island
    const cx = Math.floor(this.W / 2);
    const cz = Math.floor(this.D / 2);
    const radius = 9;

    for (let x = 0; x < this.W; x++) {
      for (let z = 0; z < this.D; z++) {
        const dx = x - cx;
        const dz = z - cz;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist > radius) continue;

        // Height from noise
        const h = this.noise(x, z, 0.12);
        const baseH = Math.floor(6 + h * 4 - dist * 0.3);
        const maxY = Math.max(2, Math.min(baseH, this.H - 2));

        for (let y = 0; y <= maxY; y++) {
          if (y === maxY) {
            this.set(x, y, z, GRASS);
          } else if (y > maxY - 3) {
            this.set(x, y, z, DIRT);
          } else {
            this.set(x, y, z, STONE);
          }
        }

        // Add some sand near edges
        if (dist > radius - 2 && this.rng(x * 100 + z * 1000 + this.seed) > 0.6) {
          this.set(x, maxY, z, SAND);
        }
      }
    }

    // Add trees
    for (let i = 0; i < 8; i++) {
      const tx = cx + Math.floor((this.rng(i * 7 + this.seed) - 0.5) * 12);
      const tz = cz + Math.floor((this.rng(i * 13 + this.seed) - 0.5) * 12);
      if (tx < 1 || tx >= this.W - 1 || tz < 1 || tz >= this.D - 1) continue;
      let ty = -1;
      for (let y = this.H - 1; y >= 0; y--) {
        if (this.get(tx, y, tz) !== AIR) { ty = y + 1; break; }
      }
      if (ty < 0 || ty + 4 >= this.H) continue;
      // Trunk
      for (let h = 0; h < 3; h++) this.set(tx, ty + h, tz, WOOD);
      // Leaves
      for (let lx = -1; lx <= 1; lx++) {
        for (let lz = -1; lz <= 1; lz++) {
          for (let ly = 2; ly <= 4; ly++) {
            if (lx === 0 && lz === 0 && ly === 2) continue;
            const bx = tx + lx, by = ty + ly, bz = tz + lz;
            if (bx >= 0 && bx < this.W && by >= 0 && by < this.H && bz >= 0 && bz < this.D) {
              if (this.get(bx, by, bz) === AIR) this.set(bx, by, bz, LEAVES);
            }
          }
        }
      }
    }

    // Place turnstones (collectibles) on the surface
    let placed = 0;
    for (let attempt = 0; attempt < 100 && placed < SEED_COUNT; attempt++) {
      const x = Math.floor(this.rng(attempt * 31 + this.seed) * (this.W - 4)) + 2;
      const z = Math.floor(this.rng(attempt * 37 + this.seed) * (this.D - 4)) + 2;
      let y = -1;
      for (let yy = this.H - 1; yy >= 0; yy--) {
        if (this.get(x, yy, z) !== AIR) { y = yy + 1; break; }
      }
      if (y < 1 || y >= this.H - 1) continue;
      if (this.get(x, y, z) !== AIR) continue;
      this.set(x, y, z, TURNSTONE);
      this.turnstones.push({ x, y, z });
      placed++;
    }

    // Beacon at center
    const by = this.surfaceY(cx, cz) + 1;
    this.set(cx, by, cz, BEACON);
    this.beaconPos = { x: cx, y: by, z: cz };

    // Add some water around the island (below)
    for (let x = 0; x < this.W; x++) {
      for (let z = 0; z < this.D; z++) {
        for (let y = 0; y < WATER_LEVEL; y++) {
          if (this.get(x, y, z) === AIR) this.set(x, y, z, WATER);
        }
      }
    }
  }

  surfaceY(x, z) {
    for (let y = this.H - 1; y >= 0; y--) {
      if (this.get(x, y, z) !== AIR) return y;
    }
    return -1;
  }

  // Check if a block position is solid
  isSolid(x, y, z) {
    const id = this.get(Math.floor(x), Math.floor(y), Math.floor(z));
    return id !== AIR && id !== WATER && id !== LEAVES;
  }
}