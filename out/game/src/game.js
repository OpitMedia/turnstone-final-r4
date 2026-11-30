import { World } from './world.js';
import { Renderer } from './renderer.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Player } from './player.js';
import { GRAVITY_DIRS, GRAVITY_CYCLE_MS, GRAVITY_TRANSITION_MS, SEED_COUNT, AIR, TURNSTONE, BEACON, STONE, DIRT, GRASS, WOOD } from './config.js';

export class Game {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.seed = opts.seed || 7;
    this.shot = opts.shot || null;

    this.world = new World(this.seed);
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas);
    this.player = new Player(this.world);
    this.audio = new Audio();

    this.state = 'title'; // title, play, win, lose
    this.collected = 0;
    this.totalStones = this.world.turnstones.length;

    this.gravityPhase = 0;
    this.gravityTimer = GRAVITY_CYCLE_MS;
    this.gravityTransition = 0;
    this.gravityRotating = false;

    this.lastTime = performance.now();
    this.running = true;

    // HUD elements
    this.hud = document.getElementById('hud');
    this.titleEl = document.getElementById('title');
    this.endEl = document.getElementById('end');

    this.setupUI();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);

    if (this.shot) {
      this.buildForShot(this.shot);
    }
    // Init audio on first click
    document.addEventListener('click', () => this.audio.init(), { once: true });
  }

  setupUI() {
    const beginBtn = document.getElementById('begin');
    if (beginBtn) beginBtn.addEventListener('click', () => this.startGame());
    const againBtn = document.getElementById('again');
    if (againBtn) againBtn.addEventListener('click', () => this.restart());

    document.addEventListener('keydown', (e) => {
      if (e.code === 'KeyR' && (this.state === 'win' || this.state === 'lose')) {
        this.restart();
      }
      if (e.code === 'Digit1') this.player.selectedSlot = 1;
      if (e.code === 'Digit2') this.player.selectedSlot = 2;
      if (e.code === 'Digit3') this.player.selectedSlot = 3;
      if (e.code === 'Digit4') this.player.selectedSlot = 4;
    });
  }

  startGame() {
    this.state = 'play';
    this.titleEl.classList.add('hidden');
    this.hud.classList.add('on');
    // Reset
    this.world = new World(this.seed);
    this.player = new Player(this.world);
    this.player.pos = { x: 14, y: 14, z: 14 };
    this.collected = 0;
    this.gravityPhase = 0;
    this.gravityTimer = GRAVITY_CYCLE_MS;
    this.renderer.updateMesh(this.world);
    this.canvas.requestPointerLock();
  }

  restart() {
    this.endEl.classList.add('hidden');
    this.startGame();
  }

  buildForShot(shot) {
    // Stage screenshot scene
    this.state = 'play';
    this.titleEl.classList.add('hidden');
    this.hud.classList.add('on');
    if (shot === 'start') {
      this.state = 'title';
      this.titleEl.classList.remove('hidden');
      this.hud.classList.remove('on');
    }
    this.renderer.updateMesh(this.world);
  }

  loop(now) {
    if (!this.running) return;
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (this.state === 'play') {
      this.updatePlay(dt);
    }

    this.renderer.update(dt);
    this.renderer.render();
    requestAnimationFrame(this.loop);

    // Screenshot ready signal
    if (this.shot && window.__shotReady === undefined) {
      setTimeout(() => { window.__shotReady = true; }, 500);
    }
  }

  updatePlay(dt) {
    // Gravity timer
    this.gravityTimer -= dt * 1000;
    if (this.gravityTimer <= 0) {
      this.rotateGravity();
      this.gravityTimer = GRAVITY_CYCLE_MS;
    }

    // Gravity transition animation
    if (this.gravityRotating) {
      this.gravityTransition -= dt * 1000;
      if (this.gravityTransition <= 0) {
        this.gravityRotating = false;
      }
    }

    // Update player
    this.player.update(dt, this.input, this.world);

    // Check collection of turnstones
    const px = Math.floor(this.player.pos.x);
    const py = Math.floor(this.player.pos.y);
    const pz = Math.floor(this.player.pos.z);
    if (this.world.get(px, py, pz) === TURNSTONE) {
      this.world.set(px, py, pz, AIR);
      this.collected++;
      this.renderer.updateMesh(this.world);
      this.audio.collect();
    }

    // Check win
    if (this.collected >= this.totalStones && this.totalStones > 0) {
      const bp = this.world.beaconPos;
      if (bp && Math.abs(px - bp.x) < 2 && Math.abs(py - bp.y) < 2 && Math.abs(pz - bp.z) < 2) {
        this.state = 'win';
        this.showEnd(true);
        this.audio.win();
      }
    }

    // Check lose (fell)
    if (this.player.fell) {
      this.state = 'lose';
      this.showEnd(false);
      this.audio.lose();
    }

    // Mining
    if (this.input.isMouseButtonDown(0) && this.input.locked) {
      const hit = this.player.raycast(this.world);
      if (hit.hit) {
        const b = hit.block;
        const id = this.world.get(b.x, b.y, b.z);
        if (id !== 0 && id !== BEACON) {
          this.world.set(b.x, b.y, b.z, AIR);
          this.renderer.updateMesh(this.world);
          this.audio.mine();
          // Add to inventory
          if (this.player.inventory[id] === undefined) this.player.inventory[id] = 0;
          this.player.inventory[id]++;
        }
      }
    }

    // Placing
    if (this.input.isMouseButtonDown(2) && this.input.locked) {
      const hit = this.player.raycast(this.world);
      if (hit.hit && hit.prev) {
        const p = hit.prev;
        const slot = this.player.selectedSlot;
        const blockType = slot === 1 ? STONE : slot === 2 ? DIRT : slot === 3 ? WOOD : GRASS;
        if (this.player.inventory[blockType] > 0) {
          this.world.set(p.x, p.y, p.z, blockType);
          this.player.inventory[blockType]--;
          this.renderer.updateMesh(this.world);
          this.audio.place();
        }
      }
    }

    // Update camera
    this.updateCamera();

    // Update HUD
    this.updateHUD();
  }

  rotateGravity() {
    this.gravityPhase = (this.gravityPhase + 1) % 4;
    const dir = GRAVITY_DIRS[this.gravityPhase];
    this.player.setGravity(dir);
    this.renderer.setGravityRotation(dir);
    this.gravityRotating = true;
    this.gravityTransition = GRAVITY_TRANSITION_MS;
    this.audio.gravity();
    // Rebuild mesh? No, world doesn't change, just gravity
  }

  updateCamera() {
    const p = this.player.getCameraPos();
    const dir = this.player.getLookDir();
    this.renderer.camera.position.set(p.x, p.y, p.z);
    this.renderer.camera.lookAt(p.x + dir[0], p.y + dir[1], p.z + dir[2]);

    // Apply gravity rotation to camera up
    const up = this.player.getUp();
    this.renderer.camera.up.set(up[0], up[1], up[2]);
  }

  updateHUD() {
    const tideCount = document.getElementById('tidecount');
    if (tideCount) {
      const sec = Math.ceil(this.gravityTimer / 1000);
      tideCount.textContent = `00:${sec.toString().padStart(2, '0')}`;
    }
    const phase = document.getElementById('tidephase');
    if (phase) {
      const names = ['GRAVITY DOWN', 'GRAVITY RIGHT', 'GRAVITY UP', 'GRAVITY LEFT'];
      phase.textContent = names[this.gravityPhase];
    }
    const scorenum = document.getElementById('scorenum');
    if (scorenum) scorenum.textContent = this.collected;
    const saltline = document.getElementById('saltline');
    if (saltline) saltline.textContent = `TURNSTONES ${this.collected}/${this.totalStones}`;
  }

  showEnd(win) {
    this.hud.classList.remove('on');
    this.endEl.classList.remove('hidden');
    const title = document.getElementById('endtitle');
    const sub = document.getElementById('endsub');
    const score = document.getElementById('endscore');
    if (title) title.textContent = win ? 'TURNSTONE' : 'FALLEN';
    if (sub) sub.textContent = win ? 'All turnstones collected. The beacon is lit.' : 'You fell from the island.';
    if (score) score.textContent = this.collected;
    this.canvas.exitPointerLock();
  }
}