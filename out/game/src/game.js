import { World } from './world.js';
import { Renderer } from './renderer.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Player } from './player.js';
import {
  GRAVITY_DIRS, GRAVITY_CYCLE_MS, GRAVITY_TRANSITION_MS, RUN_MS,
  AIR, TURNSTONE, BEACON, STONE, DIRT, GRASS, WOOD, SAND, BEDROCK, BLOCKS,
} from './config.js';

const GRAB = { 1: 'Stone', 2: 'Dirt', 3: 'Wood', 4: 'Grass' };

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

    this.state = 'title';
    this.collected = 0;
    this.totalStones = this.world.turnstones.length || 6;

    this.gravityPhase = 0;
    this.gravityTimer = GRAVITY_CYCLE_MS;
    this.gravityTransition = 0;
    this.gravityRotating = false;
    this.timeLeft = RUN_MS;

    this.dirtyMesh = false;
    this.meshCooldown = 0;
    this.mineCooldown = 0;
    this.placeCooldown = 0;

    this.hud = document.getElementById('hud');
    this.titleEl = document.getElementById('title');
    this.endEl = document.getElementById('end');

    this.renderer.updateMesh(this.world);
    this.setupUI();
    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);

    if (this.shot) this.buildForShot(this.shot);
    document.addEventListener('click', () => this.audio.init(), { once: true });
  }

  setupUI() {
    const beginBtn = document.getElementById('begin');
    if (beginBtn) beginBtn.addEventListener('click', () => this.startGame());
    const againBtn = document.getElementById('again');
    if (againBtn) againBtn.addEventListener('click', () => this.restart());

    document.addEventListener('keydown', (e) => {
      if (e.code === 'KeyR' && (this.state === 'win' || this.state === 'lose')) this.restart();
      if (e.code === 'Digit1') this.player.selectedSlot = 1;
      if (e.code === 'Digit2') this.player.selectedSlot = 2;
      if (e.code === 'Digit3') this.player.selectedSlot = 3;
      if (e.code === 'Digit4') this.player.selectedSlot = 4;
    });
    this.renderHotbar();
  }

  startGame() {
    this.state = 'play';
    this.titleEl.classList.add('hidden');
    this.hud.classList.add('on');
    this.world = new World(this.seed);
    this.player = new Player(this.world);
    this.player.pos = this.world.spawn();
    this.player.setGravity(GRAVITY_DIRS[0]);
    this.collected = 0;
    this.timeLeft = RUN_MS;
    this.gravityPhase = 0;
    this.gravityTimer = GRAVITY_CYCLE_MS;
    this.renderer.setGravityRotation(GRAVITY_DIRS[0]);
    this.renderer.updateMesh(this.world);
    this.renderHotbar();
    this.toast('The cube is sealed. Find all six turnstones.');
    this.canvas.requestPointerLock();
  }

  restart() {
    this.endEl.classList.add('hidden');
    this.startGame();
  }

  buildForShot(shot) {
    this.state = 'play';
    this.titleEl.classList.add('hidden');
    this.hud.classList.add('on');
    if (shot === 'start' || shot === 'title') {
      this.state = 'title';
      this.titleEl.classList.remove('hidden');
      this.hud.classList.remove('on');
      this.renderer.setHighlight(null);
    }
    this.renderer.updateMesh(this.world);
    this.renderHotbar();
    this.updateHUD();
  }

  loop(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (this.state === 'play') this.updatePlay(dt);
    this.renderer.update(dt);
    this.renderer.render();
    requestAnimationFrame(this.loop);
  }

  updatePlay(dt) {
    // Gravity cycle
    this.gravityTimer -= dt * 1000;
    if (this.gravityTimer <= 0) {
      this.rotateGravity();
      this.gravityTimer = GRAVITY_CYCLE_MS;
    }
    if (this.gravityRotating) {
      this.gravityTransition -= dt * 1000;
      if (this.gravityTransition <= 0) this.gravityRotating = false;
    }

    // Run clock
    this.timeLeft -= dt * 1000;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.state = 'lose';
      this.showEnd(false);
      this.audio.lose();
      return;
    }

    this.player.update(dt, this.input, this.world);

    // Collect turnstones the body touches
    this.collectTouched();

    // Win when all stones are home
    if (this.collected >= this.totalStones) {
      const bp = this.world.beaconPos;
      const c = this.player.bounds();
      const mx = (c.minX + c.maxX) / 2, my = (c.minY + c.maxY) / 2, mz = (c.minZ + c.maxZ) / 2;
      if (bp && Math.abs(mx - (bp.x + 0.5)) < 1.9 && Math.abs(my - (bp.y + 0.5)) < 1.9 && Math.abs(mz - (bp.z + 0.5)) < 1.9) {
        this.state = 'win';
        this.showEnd(true);
        this.audio.win();
        return;
      }
    }

    // Lose if the body somehow leaves the cube
    if (this.player.fell) {
      this.state = 'lose';
      this.showEnd(false);
      this.audio.lose();
      return;
    }

    // Crosshair highlight
    const aim = this.input.locked ? this.player.raycast(this.world) : { hit: false };
    this.renderer.setHighlight(aim.hit ? aim.block : null);

    // Mining / placing with cooldowns
    this.mineCooldown = Math.max(0, this.mineCooldown - dt * 1000);
    this.placeCooldown = Math.max(0, this.placeCooldown - dt * 1000);
    if (this.input.locked) {
      if (this.input.isMouseButtonDown(0) && this.mineCooldown === 0) this.mine();
      if (this.input.isMouseButtonDown(2) && this.placeCooldown === 0) this.place();
    }

    // Debounced remesh
    this.meshCooldown -= dt * 1000;
    if (this.dirtyMesh && this.meshCooldown <= 0) {
      this.renderer.updateMesh(this.world);
      this.dirtyMesh = false;
      this.meshCooldown = 90;
    }

    this.updateCamera();
    this.updateHUD();
  }

  collectTouched() {
    const b = this.player.bounds();
    let got = false;
    for (let y = Math.floor(b.minY); y <= Math.floor(b.maxY); y++) {
      for (let z = Math.floor(b.minZ); z <= Math.floor(b.maxZ); z++) {
        for (let x = Math.floor(b.minX); x <= Math.floor(b.maxX); x++) {
          if (this.world.get(x, y, z) === TURNSTONE) {
            this.world.set(x, y, z, AIR);
            this.collected++;
            got = true;
            this.dirtyMesh = true;
          }
        }
      }
    }
    if (got) {
      this.audio.collect();
      this.toast(`Turnstone ${this.collected}/${this.totalStones} — carry it to the beacon`);
      this.renderHotbar();
    }
  }

  mine() {
    const hit = this.player.raycast(this.world);
    if (!hit.hit) return;
    const { x, y, z } = hit.block;
    const id = this.world.get(x, y, z);
    if (id === AIR || id === BEACON || id === TURNSTONE || id === BEDROCK) return;
    this.world.set(x, y, z, AIR);
    this.dirtyMesh = true;
    this.mineCooldown = 180;
    this.audio.mine();
    if (this.player.inventory[id] === undefined) this.player.inventory[id] = 0;
    this.player.inventory[id]++;
    this.renderHotbar();
  }

  place() {
    const hit = this.player.raycast(this.world);
    if (!hit.hit) return;
    const p = hit.prev;
    if (this.world.get(p.x, p.y, p.z) !== AIR) return;
    // never place inside the player
    const b = this.player.bounds();
    if (p.x + 1 > b.minX && p.x < b.maxX && p.y + 1 > b.minY && p.y < b.maxY && p.z + 1 > b.minZ && p.z < b.maxZ) return;
    const slot = this.player.selectedSlot;
    const blockType = slot === 1 ? STONE : slot === 2 ? DIRT : slot === 3 ? WOOD : GRASS;
    if ((this.player.inventory[blockType] || 0) <= 0) {
      this.toast('No blocks of that kind — mine some first');
      return;
    }
    this.world.set(p.x, p.y, p.z, blockType);
    this.player.inventory[blockType]--;
    this.dirtyMesh = true;
    this.placeCooldown = 220;
    this.audio.place();
    this.renderHotbar();
  }

  rotateGravity() {
    this.gravityPhase = (this.gravityPhase + 1) % GRAVITY_DIRS.length;
    const dir = GRAVITY_DIRS[this.gravityPhase];
    this.player.setGravity(dir);
    this.renderer.setGravityRotation(dir);
    this.gravityRotating = true;
    this.gravityTransition = GRAVITY_TRANSITION_MS;
    this.audio.gravity();
    this.settleLoose(dir);
    this.updateHUD();
    this.toast(`Gravity turns ${['down', 'east', 'up', 'west'][this.gravityPhase]}`);
  }

  // Loose sand falls in the new gravity direction.
  settleLoose(dir) {
    const order = [];
    for (let y = 1; y < this.world.H - 1; y++) {
      for (let z = 2; z < this.world.D - 2; z++) {
        for (let x = 2; x < this.world.W - 2; x++) {
          if (this.world.get(x, y, z) === SAND) order.push({ x, y, z });
        }
      }
    }
    // process from the far side so each grain moves all the way
    order.sort((a, b) => (b.x * dir[0] + b.y * dir[1] + b.z * dir[2]) - (a.x * dir[0] + a.y * dir[1] + a.z * dir[2]));
    let moved = 0;
    for (let pass = 0; pass < 24; pass++) {
      let any = false;
      for (const p of order) {
        const id = this.world.get(p.x, p.y, p.z);
        if (id !== SAND) continue;
        const nx = p.x + dir[0], ny = p.y + dir[1], nz = p.z + dir[2];
        if (this.world.get(nx, ny, nz) === AIR) {
          this.world.set(p.x, p.y, p.z, AIR);
          this.world.set(nx, ny, nz, SAND);
          p.x = nx; p.y = ny; p.z = nz;
          any = true;
          moved++;
        }
      }
      if (!any) break;
    }
    if (moved > 0) this.dirtyMesh = true;
  }

  updateCamera() {
    const cam = this.renderer.camera;
    if (this.freezeCamera) {
      cam.position.set(...this.freezeCamera.pos);
      cam.lookAt(...this.freezeCamera.target);
      return;
    }
    const p = this.player.getCameraPos();
    const dir = this.player.getLookDir();
    cam.position.set(p.x, p.y, p.z);
    cam.lookAt(p.x + dir[0], p.y + dir[1], p.z + dir[2]);
  }

  updateHUD() {
    const phaseEl = document.getElementById('gravphase');
    const countEl = document.getElementById('gravcount');
    const barEl = document.getElementById('gravbar');
    const dirEl = document.getElementById('gravdir');
    const numEl = document.getElementById('scorenum');
    const labelEl = document.getElementById('scorelabel');
    const clockEl = document.getElementById('runclock');

    if (phaseEl) phaseEl.textContent = ['DOWN', 'EAST', 'UP', 'WEST'][this.gravityPhase];
    if (countEl) countEl.textContent = `${Math.ceil(this.gravityTimer / 1000)}s`;
    if (barEl) barEl.style.width = `${Math.max(0, Math.min(100, (this.gravityTimer / GRAVITY_CYCLE_MS) * 100))}%`;
    if (dirEl) dirEl.textContent = `PULLS ${['DOWN', 'EAST', 'UP', 'WEST'][this.gravityPhase]}`;
    if (numEl) numEl.textContent = String(this.collected);
    if (labelEl) labelEl.textContent = `COLLECTED ${this.collected}/${this.totalStones}`;
    if (clockEl) {
      const s = Math.ceil(this.timeLeft / 1000);
      clockEl.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      clockEl.style.color = s <= 30 ? 'var(--coral)' : 'var(--sand)';
    }
  }

  renderHotbar() {
    const bar = document.getElementById('hotbar');
    if (!bar) return;
    bar.innerHTML = '';
    for (let slot = 1; slot <= 4; slot++) {
      const type = slot === 1 ? STONE : slot === 2 ? DIRT : slot === 3 ? WOOD : GRASS;
      const count = this.player.inventory[type] || 0;
      const el = document.createElement('div');
      el.className = 'slot' + (slot === this.player.selectedSlot ? ' sel' : '');
      el.innerHTML = `<span class="key">${slot}</span><span class="swatch" style="background:${rgb(BLOCKS[type].color)}"></span><span class="count">${count}</span>`;
      bar.appendChild(el);
    }
  }

  toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
  }

  showEnd(win) {
    this.renderer.setHighlight(null);
    this.hud.classList.remove('on');
    this.endEl.classList.remove('hidden');
    const title = document.getElementById('endtitle');
    const sub = document.getElementById('endsub');
    const score = document.getElementById('endscore');
    const stats = document.getElementById('endstats');
    if (title) title.textContent = win ? 'TURNSTONE' : 'STONE SET';
    if (sub) sub.textContent = win ? 'All six turnstones are home. The beacon is lit.' : 'The cube sealed before you reached the beacon.';
    if (score) score.textContent = `${this.collected}/${this.totalStones}`;
    if (stats) {
      const used = Math.round((RUN_MS - this.timeLeft) / 1000);
      stats.innerHTML = `<span>Turnstones</span><b>${this.collected}/${this.totalStones}</b><span>Time on the clock</span><b>${Math.floor(used / 60)}m ${used % 60}s</b><span>Gravity turns</span><b>${Math.floor((RUN_MS - this.timeLeft) / GRAVITY_CYCLE_MS)}</b>`;
    }
    if (document.exitPointerLock) document.exitPointerLock();
  }
}

function rgb(c) {
  return `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
}
