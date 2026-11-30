import { PLAYER, WORLD } from './config.js';

const EPS = 1e-4;

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
// Rotate v by the rotation that takes unit vector `from` to unit vector `to` (shortest arc).
function rotateFromTo(v, from, to) {
  const axis = cross(from, to);
  const s = Math.hypot(axis[0], axis[1], axis[2]);
  const c = dot(from, to);
  if (s < 1e-6) {
    // Parallel (c=1) or antiparallel (c=-1)
    if (c > 0) return v.slice();
    // 180°: pick any axis perpendicular to from
    const helper = Math.abs(from[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const a = norm(cross(from, helper));
    // Rodrigues with angle pi: v' = 2(v·a)a - v
    const d = dot(v, a) * 2;
    return [d * a[0] - v[0], d * a[1] - v[1], d * a[2] - v[2]];
  }
  const k = axis.map((x) => x / s);
  // Rodrigues: v cosθ + (k×v) sinθ + k(k·v)(1−cosθ)
  const kv = cross(k, v);
  const kd = dot(k, v) * (1 - c);
  return [
    v[0] * c + kv[0] * s + k[0] * kd,
    v[1] * c + kv[1] * s + k[1] * kd,
    v[2] * c + kv[2] * s + k[2] * kd,
  ];
}

const BASE_UP = [0, 1, 0];
const BASE_FORWARD = [0, 0, -1];
const BASE_RIGHT = [1, 0, 0];

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = world && world.spawn ? world.spawn() : { x: 14, y: 8, z: 14 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.fell = false;
    this.gravityDir = [0, -1, 0];
    this.inventory = { 1: 20, 2: 10, 3: 5, 4: 8 };
    this.selectedSlot = 1;
  }

  setGravity(dir) { this.gravityDir = dir.slice(); }

  up() { return [-this.gravityDir[0], -this.gravityDir[1], -this.gravityDir[2]]; }
  getUp() { return this.up(); }

  // Camera look direction in world space.
  getLookDir() {
    const up = this.up();
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    // forward from yaw/pitch in the base frame, then rotate into the gravity frame
    const f = [sy * cp, sp, -cy * cp];
    const r = rotateFromTo(f, BASE_UP, up);
    return norm(r);
  }

  // Horizontal basis for walking: forward and right projected on the ground plane.
  basis() {
    const up = this.up();
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    let f = rotateFromTo([sy, 0, -cy], BASE_UP, up);
    let r = rotateFromTo([cy, 0, sy], BASE_UP, up);
    // remove any component along up (numerical safety)
    const fd = dot(f, up), rd = dot(r, up);
    f = norm([f[0] - up[0] * fd, f[1] - up[1] * fd, f[2] - up[2] * fd]);
    r = norm([r[0] - up[0] * rd, r[1] - up[1] * rd, r[2] - up[2] * rd]);
    return { forward: f, right: r, up };
  }

  halfExtents() {
    const up = this.up();
    const h = PLAYER.height * 0.5;
    const r = PLAYER.radius;
    return {
      hx: Math.abs(up[0]) * h + (1 - Math.abs(up[0])) * r,
      hy: Math.abs(up[1]) * h + (1 - Math.abs(up[1])) * r,
      hz: Math.abs(up[2]) * h + (1 - Math.abs(up[2])) * r,
    };
  }

  // AABB of the player in world space.
  bounds() {
    const up = this.up();
    const h = PLAYER.height * 0.5;
    const e = this.halfExtents();
    const cx = this.pos.x + up[0] * h;
    const cy = this.pos.y + up[1] * h;
    const cz = this.pos.z + up[2] * h;
    return { minX: cx - e.hx, maxX: cx + e.hx, minY: cy - e.hy, maxY: cy + e.hy, minZ: cz - e.hz, maxZ: cz + e.hz };
  }

  isSolid(world, x, y, z) {
    const id = world.get(x, y, z);
    // AIR, LEAVES and WATER are passable
    return id !== 0 && id !== 5 && id !== 9;
  }

  update(dt, input, world) {
    const g = this.gravityDir;
    const up = this.up();

    // Mouse look
    const m = input.consumeMouse ? input.consumeMouse() : { dx: 0, dy: 0 };
    this.yaw -= m.dx * 0.002;
    this.pitch -= m.dy * 0.002;
    this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));

    // Desired horizontal (gravity-relative) movement
    const { forward, right } = this.basis();
    let mf = 0, mr = 0;
    if (input.isDown('KeyW')) mf += 1;
    if (input.isDown('KeyS')) mf -= 1;
    if (input.isDown('KeyD')) mr += 1;
    if (input.isDown('KeyA')) mr -= 1;
    const len = Math.hypot(mf, mr) || 1;
    mf /= len; mr /= len;

    const speed = PLAYER.speed;
    this.vel.x = (forward[0] * mf + right[0] * mr) * speed;
    this.vel.y = (forward[1] * mf + right[1] * mr) * speed;
    this.vel.z = (forward[2] * mf + right[2] * mr) * speed;

    // Jump
    if (input.isDown('Space') && this.onGround) {
      this.vel.x += up[0] * PLAYER.jump;
      this.vel.y += up[1] * PLAYER.jump;
      this.vel.z += up[2] * PLAYER.jump;
      this.onGround = false;
    }

    // Gravity
    this.vel.x += g[0] * PLAYER.gravity * dt;
    this.vel.y += g[1] * PLAYER.gravity * dt;
    this.vel.z += g[2] * PLAYER.gravity * dt;

    // Integrate and resolve one axis at a time.
    this.onGround = false;
    this.moveAxis(world, 'x', this.vel.x * dt);
    this.moveAxis(world, 'y', this.vel.y * dt);
    this.moveAxis(world, 'z', this.vel.z * dt);

    // Fall out of the world
    const pad = 3;
    this.fell =
      this.pos.x < -pad || this.pos.x > WORLD.W + pad ||
      this.pos.y < -pad || this.pos.y > WORLD.H + pad ||
      this.pos.z < -pad || this.pos.z > WORLD.D + pad;
  }

  moveAxis(world, axis, amount) {
    if (amount === 0) return;
    this.pos[axis] += amount;
    const up = this.up();
    const h = PLAYER.height * 0.5;
    const e = this.halfExtents();
    const gAxis = this.gravityDir[axis === 'x' ? 0 : axis === 'y' ? 1 : 2];

    for (let pass = 0; pass < 3; pass++) {
      const b = this.bounds();
      const minX = Math.floor(b.minX), maxX = Math.floor(b.maxX - EPS);
      const minY = Math.floor(b.minY), maxY = Math.floor(b.maxY - EPS);
      const minZ = Math.floor(b.minZ), maxZ = Math.floor(b.maxZ - EPS);
      let hit = false;
      for (let y = minY; y <= maxY && !hit; y++) {
        for (let z = minZ; z <= maxZ && !hit; z++) {
          for (let x = minX; x <= maxX && !hit; x++) {
            if (!this.isSolid(world, x, y, z)) continue;
            if (axis === 'x') {
              if (amount > 0) this.pos.x = x - up[0] * h - e.hx - EPS;
              else this.pos.x = x + 1 - up[0] * h + e.hx + EPS;
              this.vel.x = 0;
            } else if (axis === 'y') {
              if (amount > 0) this.pos.y = y - up[1] * h - e.hy - EPS;
              else this.pos.y = y + 1 - up[1] * h + e.hy + EPS;
              this.vel.y = 0;
            } else {
              if (amount > 0) this.pos.z = z - up[2] * h - e.hz - EPS;
              else this.pos.z = z + 1 - up[2] * h + e.hz + EPS;
              this.vel.z = 0;
            }
            if (amount * gAxis > 0) this.onGround = true;
            hit = true;
          }
        }
      }
      if (!hit) break;
    }
  }

  // Voxel raycast for mining/placing.
  raycast(world) {
    const dir = this.getLookDir();
    const eye = this.getCameraPos();
    const step = 0.02;
    let prev = { x: Math.floor(eye.x), y: Math.floor(eye.y), z: Math.floor(eye.z) };
    for (let t = 0; t <= PLAYER.reach; t += step) {
      const x = Math.floor(eye.x + dir[0] * t);
      const y = Math.floor(eye.y + dir[1] * t);
      const z = Math.floor(eye.z + dir[2] * t);
      if (world.get(x, y, z) !== 0) {
        return { hit: true, block: { x, y, z }, prev: { x: prev.x, y: prev.y, z: prev.z } };
      }
      prev = { x, y, z };
    }
    return { hit: false };
  }

  getCameraPos() {
    const up = this.up();
    return {
      x: this.pos.x + up[0] * PLAYER.height * 0.85,
      y: this.pos.y + up[1] * PLAYER.height * 0.85,
      z: this.pos.z + up[2] * PLAYER.height * 0.85,
    };
  }
}
