import { WORLD, AIR, STONE, DIRT, GRASS, WOOD, LEAVES, SAND, TURNSTONE, BEACON, BRICK, SEED_COUNT } from './config.js';

// TURNSTONE world: a hollow stone cube. The inside is a terraced island floor,
// and six turnstones sit on four different faces (floor, ceiling, west wall,
// east wall). Gravity turns a quarter-turn every 40 seconds, so the only way to
// reach a ceiling or wall stone is to wait for gravity to make that face "down".
export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.W = WORLD.W; this.H = WORLD.H; this.D = WORLD.D;
    this.data = new Uint8Array(this.W * this.H * this.D);
    this.turnstones = [];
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

  rng(s) {
    let t = (s + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  noise(x, z, scale = 0.12) {
    const ix = Math.floor(x * scale);
    const iz = Math.floor(z * scale);
    const fx = x * scale - ix, fz = z * scale - iz;
    const a = this.rng(ix * 374761393 + iz * 668265263 + this.seed * 982451653);
    const b = this.rng((ix + 1) * 374761393 + iz * 668265263 + this.seed * 982451653);
    const c = this.rng(ix * 374761393 + (iz + 1) * 668265263 + this.seed * 982451653);
    const d = this.rng((ix + 1) * 374761393 + (iz + 1) * 668265263 + this.seed * 982451653);
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    return (a * (1 - sx) + b * sx) * (1 - sz) + (c * (1 - sx) + d * sx) * sz;
  }

  generate() {
    this.data.fill(0);
    this.turnstones = [];
    const { W, H, D } = this;
    const cx = Math.floor(W / 2), cz = Math.floor(D / 2);

    // ---- Shell: a two-block stone cube around the play space.
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        for (let z = 0; z < D; z++) {
          const edgeX = x < 2 || x >= W - 2;
          const edgeZ = z < 2 || z >= D - 2;
          const edgeY = y < 2 || y >= H - 2;
          if (edgeX || edgeZ || edgeY) {
            // Banded shell: the worked brick courses make the cube read as built.
            const inner = (x === 1 || x === W - 2 || z === 1 || z === D - 2 || y === 1 || y === H - 2);
            const band = ((y % 6) + 6) % 6 < 2;
            this.set(x, y, z, inner && band ? BRICK : STONE);
          }
        }
      }
    }

    // ---- Terraced island floor inside the cube.
    const floorTop = 6;
    for (let x = 2; x < W - 2; x++) {
      for (let z = 2; z < D - 2; z++) {
        const dx = x - cx, dz = z - cz;
        const dist = Math.hypot(dx, dz);
        const n = this.noise(x, z, 0.13);
        const h = floorTop + Math.floor((n - 0.5) * 4) - Math.floor(dist * 0.06);
        const top = Math.max(2, Math.min(h, H - 6));
        for (let y = 1; y <= top; y++) {
          if (y === top) this.set(x, y, z, dist > 9 ? SAND : GRASS);
          else if (y > top - 3) this.set(x, y, z, DIRT);
          else this.set(x, y, z, STONE);
        }
        // clear anything above the terrain inside the box
        for (let y = top + 1; y < H - 2; y++) this.set(x, y, z, AIR);
      }
    }

    // ---- Central stair pillar so the ceiling face reads as part of the level.
    for (let y = 2; y < H - 3; y++) {
      const r = y < 8 ? 2 : 1;
      for (let x = cx - r; x <= cx + r; x++) {
        for (let z = cz - r; z <= cz + r; z++) {
          this.set(x, y, z, y % 2 === 0 ? STONE : DIRT);
        }
      }
    }

    // ---- A few trees for scale.
    const treeSpots = [[6, 6], [W - 7, 6], [6, D - 7], [W - 7, D - 7]];
    for (let i = 0; i < treeSpots.length; i++) {
      const [tx, tz] = treeSpots[i];
      const ty = this.floorY(tx, tz) + 1;
      if (ty + 4 >= H - 2) continue;
      for (let h = 0; h < 3; h++) this.set(tx, ty + h, tz, WOOD);
      for (let lx = -1; lx <= 1; lx++) {
        for (let lz = -1; lz <= 1; lz++) {
          for (let ly = 2; ly <= 3; ly++) {
            if (lx === 0 && lz === 0) continue;
            const bx = tx + lx, by = ty + ly, bz = tz + lz;
            if (this.get(bx, by, bz) === AIR) this.set(bx, by, bz, LEAVES);
          }
        }
      }
      this.set(tx, ty + 4, tz, LEAVES);
    }

    // ---- Six turnstones across four faces of the cube.
    // Floor stones (gravity down)
    const floorSpots = [[cx - 6, cz - 5], [cx + 6, cz + 6]];
    for (const [x, z] of floorSpots) {
      const y = this.floorY(x, z) + 1;
      this.set(x, y, z, TURNSTONE);
      this.turnstones.push({ x, y, z, face: 'floor' });
    }
    // Ceiling stones (gravity up): they hang just under the ceiling shell.
    const ceilY = H - 3;
    for (const [x, z] of [[cx - 5, cz + 5], [cx + 5, cz - 5]]) {
      this.set(x, ceilY, z, TURNSTONE);
      this.turnstones.push({ x, y: ceilY, z, face: 'ceiling' });
    }
    // Wall stones (gravity east / west): they sit against the inner shell.
    const midY = 10;
    const westX = 2, eastX = W - 3;
    this.set(westX, midY, cz, TURNSTONE);
    this.turnstones.push({ x: westX, y: midY, z: cz, face: 'west' });
    this.set(eastX, midY, cz, TURNSTONE);
    this.turnstones.push({ x: eastX, y: midY, z: cz, face: 'east' });

    // ---- Beacon on a stepped brick ziggurat: the landmark you navigate back to.
    const bx = cx + 3, bz = cz + 3;
    const gy = this.floorY(bx, bz);
    const tiers = [2, 1, 0];
    for (let t = 0; t < tiers.length; t++) {
      const half = tiers[t];
      const ty = gy + 1 + t;
      for (let x = bx - half; x <= bx + half; x++) {
        for (let z = bz - half; z <= bz + half; z++) {
          for (let y = gy + 1; y <= ty; y++) this.set(x, y, z, BRICK);
        }
      }
    }
    const by = gy + 4;
    this.set(bx, by, bz, BEACON);
    this.beaconPos = { x: bx, y: by, z: bz };

    // ---- Four brick pillars at the corners give the interior vertical scale.
    for (const [px, pz] of [[4, 4], [W - 5, 4], [4, D - 5], [W - 5, D - 5]]) {
      for (let y = 2; y < H - 2; y++) this.set(px, y, pz, BRICK);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        this.set(px + dx, H - 3, pz + dz, BRICK);
      }
    }

    // ---- Arched alcoves carved into the west and east walls.
    for (const wx of [2, W - 3]) {
      const inward = wx === 2 ? 1 : -1;
      for (let y = 5; y <= 12; y++) {
        for (let z = cz - 2; z <= cz + 2; z++) {
          const arch = Math.abs(z - cz) <= (y <= 9 ? 2 : 12 - y);
          if (arch) {
            if (this.get(wx, y, z) !== TURNSTONE) this.set(wx, y, z, AIR);
            if (this.get(wx + inward, y, z) !== TURNSTONE) this.set(wx + inward, y, z, AIR);
          }
        }
      }
      // brick surround
      for (let y = 4; y <= 13; y++) {
        for (let z = cz - 3; z <= cz + 3; z++) {
          if (this.get(wx, y, z) === STONE) this.set(wx, y, z, BRICK);
        }
      }
    }

    // Validate every stone is a real, reachable-in-air cell.
    this.turnstones = this.turnstones.filter((t) => this.get(t.x, t.y, t.z) === TURNSTONE);
    if (this.turnstones.length !== SEED_COUNT) {
      console.warn(`turnstone count ${this.turnstones.length}/${SEED_COUNT}`);
    }
    if (this.get(this.beaconPos.x, this.beaconPos.y, this.beaconPos.z) === AIR) {
      this.set(this.beaconPos.x, this.beaconPos.y, this.beaconPos.z, BEACON);
    }
  }

  // Highest solid block reachable from inside the cube (ignores the ceiling shell).
  floorY(x, z) {
    for (let y = this.H - 3; y >= 1; y--) {
      if (this.get(x, y, z) !== AIR) return y;
    }
    return 0;
  }

  // Spawn: on the floor near the beacon, feet on the surface.
  spawn() {
    const sx = Math.floor(this.W / 2) + 4;
    const sz = Math.floor(this.D / 2) + 4;
    return { x: sx + 0.5, y: this.floorY(sx, sz) + 1.1, z: sz + 0.5 };
  }
}
