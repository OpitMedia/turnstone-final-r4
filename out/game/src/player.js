import { PLAYER } from './config.js';

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = { x: 14, y: 12, z: 14 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.gravityDir = [0, -1, 0]; // current gravity direction
    this.health = 100;
    this.collected = 0;
    this.inventory = { 1: 20, 2: 10, 3: 5, 4: 8 }; // block type -> count
    this.selectedSlot = 1;
  }

  setGravity(dir) {
    this.gravityDir = dir.slice();
  }

  // Get the "up" vector (opposite of gravity)
  getUp() { return [-this.gravityDir[0], -this.gravityDir[1], -this.gravityDir[2]]; }

  // Get forward vector on the ground plane
  getForward() {
    const fwd = [Math.sin(this.yaw), 0, Math.cos(this.yaw)];
    // Project onto plane perpendicular to gravity... simplify: use yaw around up
    return fwd;
  }

  update(dt, input, world) {
    const g = this.gravityDir;
    const up = this.getUp();

    // Mouse look
    const m = input.consumeMouse();
    this.yaw -= m.dx * 0.002;
    this.pitch -= m.dy * 0.002;
    this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch));

    // Movement input
    const speed = PLAYER.speed;
    let mx = 0, mz = 0;
    if (input.isDown('KeyW')) mz -= 1;
    if (input.isDown('KeyS')) mz += 1;
    if (input.isDown('KeyA')) mx -= 1;
    if (input.isDown('KeyD')) mx += 1;

    // Transform movement by yaw (around up axis)
    const cosY = Math.cos(this.yaw), sinY = Math.sin(this.yaw);
    const wx = mx * cosY + mz * sinY;
    const wz = -mx * sinY + mz * cosY;

    // Apply movement in the plane perpendicular to gravity
    // Simplify: movement on XZ plane (gravity is Y in phase 0)
    // For other gravity phases, this gets complex; handle phase 0 and 2 primarily
    if (g[1] !== 0) {
      // Gravity vertical: move on XZ
      this.vel.x = wx * speed;
      this.vel.z = wz * speed;
    } else if (g[0] !== 0) {
      // Gravity horizontal (X): move on YZ
      this.vel.y = wx * speed * (g[0] > 0 ? -1 : 1);
      this.vel.z = wz * speed;
    } else {
      this.vel.x = wx * speed;
      this.vel.y = wz * speed;
    }

    // Jump
    if (input.isDown('Space') && this.onGround) {
      this.vel[0] += up[0] * PLAYER.jump;
      this.vel[1] += up[1] * PLAYER.jump;
      this.vel[2] += up[2] * PLAYER.jump;
      this.onGround = false;
    }

    // Gravity
    this.vel[0] += g[0] * PLAYER.gravity * dt;
    this.vel[1] += g[1] * PLAYER.gravity * dt;
    this.vel[2] += g[2] * PLAYER.gravity * dt;

    // Apply velocity
    this.pos.x += this.vel[0] * dt;
    this.pos.y += this.vel[1] * dt;
    this.pos.z += this.vel[2] * dt;

    // Collision: simple AABB against solid blocks
    this.resolveCollisions(world);

    // Check fall out of world
    if (this.pos.y < -5 || this.pos.y > WORLD.H + 5 || this.pos.x < -2 || this.pos.x > WORLD.W + 2 || this.pos.z < -2 || this.pos.z > WORLD.D + 2) {
      this.fell = true;
    }
  }

  resolveCollisions(world) {
    const r = PLAYER.radius;
    const h = PLAYER.height;
    // Check each axis
    for (let iter = 0; iter < 3; iter++) {
      const px = Math.floor(this.pos.x);
      const py = Math.floor(this.pos.y);
      const pz = Math.floor(this.pos.z);
      // Simple: push out of solid blocks
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 2; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            const bx = Math.floor(this.pos.x + dx * r);
            const by = Math.floor(this.pos.y + dy * r * 0.5);
            const bz = Math.floor(this.pos.z + dz * r);
            if (world.get(bx, by, bz) !== 0 && world.get(bx, by, bz) !== 5 && world.get(bx, by, bz) !== 9) {
              // Push out
              // Determine which axis to push
              const cx = this.pos.x - (bx + 0.5);
              const cy = this.pos.y + PLAYER.height * 0.5 - (by + 0.5);
              const cz = this.pos.z - (bz + 0.5);
              const adx = Math.abs(cx), ady = Math.abs(cy), adz = Math.abs(cz);
              if (adx > ady && adx > adz) {
                this.pos.x += cx > 0 ? 0.1 : -0.1;
                this.vel.x = 0;
              } else if (ady > adz) {
                this.pos.y += cy > 0 ? 0.1 : -0.1;
                if (cy < 0) this.onGround = true;
                this.vel.y = 0; // for vertical gravity
                // Actually for arbitrary gravity, need to check dot product
              } else {
                this.pos.z += cz > 0 ? 0.1 : -0.1;
                this.vel.z = 0;
              }
            }
          }
        }
      }
    }
    this.onGround = false;
    // Check ground: block below feet in gravity direction
    const g = this.gravityDir;
    const footX = Math.floor(this.pos.x + g[0] * 0.5);
    const footY = Math.floor(this.pos.y + g[1] * 0.5 - (g[1] < 0 ? 0.1 : -0.1));
    const footZ = Math.floor(this.pos.z + g[2] * 0.5);
    // Simplified ground check
    const belowX = Math.floor(this.pos.x - g[0] * 0.6);
    const belowY = Math.floor(this.pos.y - g[1] * 0.6);
    const belowZ = Math.floor(this.pos.z - g[2] * 0.6);
    const below = world.get(belowX, belowY, belowZ);
    if (below !== 0 && below !== 5 && below !== 9) {
      this.onGround = true;
    }
  }

  // Raycast from camera to find target block
  raycast(world) {
    const dir = this.getLookDir();
    const origin = { x: this.pos.x, y: this.pos.y + PLAYER.height * 0.85, z: this.pos.z };
    const step = 0.05;
    let prev = { ...origin };
    for (let t = 0; t < PLAYER.reach; t += step) {
      const p = {
        x: origin.x + dir[0] * t,
        y: origin.y + dir[1] * t,
        z: origin.z + dir[2] * t,
      };
      const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
      if (world.get(bx, by, bz) !== 0) {
        return { hit: true, block: { x: bx, y: by, z: bz }, prev: { x: Math.floor(prev.x), y: Math.floor(prev.y), z: Math.floor(prev.z) } };
      }
      prev = p;
    }
    return { hit: false };
  }

  getLookDir() {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    return [sy * cp, sp, cy * cp];
  }

  // Camera position
  getCameraPos() {
    return { x: this.pos.x, y: this.pos.y + PLAYER.height * 0.85, z: this.pos.z };
  }
}