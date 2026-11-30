// Headless smoke test (no browser): world generation, meshing and player physics.
import { World } from '../game/src/world.js';
import { buildMesh } from '../game/src/mesher.js';
import { Player } from '../game/src/player.js';
import { GRAVITY_DIRS, SEED_COUNT, PLAYER } from '../game/src/config.js';

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failed++;
};

const w = new World(7);
check('world generates turnstones', w.turnstones.length === SEED_COUNT, `${w.turnstones.length}/${SEED_COUNT}`);
check('world has a beacon', !!w.beaconPos, JSON.stringify(w.beaconPos));
const mesh = buildMesh(w);
check('mesh has geometry', mesh.indices.length > 1000, `${mesh.positions.length / 3} verts`);

const p = new Player(w);
p.pos = { x: 14.5, y: 13.5, z: 14.5 };
const input = {
  consumeMouse: () => ({ dx: 0, dy: 0 }),
  isDown: (k) => k === 'KeyW',
};
let fell = false;
for (let i = 0; i < 120; i++) {
  p.update(1 / 60, input, w);
  if (p.fell) fell = true;
}
check('player moves under vertical gravity', Math.hypot(p.pos.x - 14.5, p.pos.z - 14.5) > 0.3, `pos ${p.pos.x.toFixed(2)},${p.pos.y.toFixed(2)},${p.pos.z.toFixed(2)}`);
check('player did not fall out of the world', !fell, `fell=${fell}`);

// gravity rotation for every phase: no exceptions, player stays finite
for (const dir of GRAVITY_DIRS) {
  p.setGravity(dir);
  p.fell = false;
  for (let i = 0; i < 30; i++) p.update(1 / 60, input, w);
  const finite = [p.pos.x, p.pos.y, p.pos.z].every(Number.isFinite);
  check(`gravity ${dir.join(',')} keeps physics finite`, finite, `pos ${p.pos.x.toFixed(1)},${p.pos.y.toFixed(1)},${p.pos.z.toFixed(1)}`);
}

check('raycast returns a result object', typeof p.raycast(w) === 'object');

console.log(failed === 0 ? '\nsmoke OK' : `\n${failed} smoke check(s) failed`);
process.exit(failed === 0 ? 0 : 1);
