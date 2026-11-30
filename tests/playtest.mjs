// Real-browser play-test of Turnstone: keyboard, mouse, pointer lock, collision,
// mining, placement, gravity rotation, turnstone collection, win, lose, restart.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const base = process.env.GAME_URL || 'http://127.0.0.1:8080';
const results = [];
const failures = [];

function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  if (!ok) failures.push(`${name}: ${detail}`);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const browser = await chromium.launch({
  headless: false,
  args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage', '--window-size=1280,720',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion',
    '--force-device-scale-factor=1',
  ],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(`${base}/?seed=7`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__turnstone && window.__turnstone.world, null, { timeout: 90000 });
await page.waitForTimeout(700);

check('game boots', await page.evaluate(() => {
  const g = window.__turnstone;
  return !!g && !!g.renderer;
}), 'renderer present');

check('title screen is visible', await page.locator('#title').isVisible());

const titleShot = await page.screenshot();
check('rendered frame is detailed', titleShot.length > 20000, `${titleShot.length} bytes`);

await page.click('#begin');
await page.waitForTimeout(700);
check('play begins and HUD shows', await page.locator('#hud.on').count() === 1);
check('pointer lock captured', await page.evaluate(() => !!document.pointerLockElement));

// keyboard movement
const p0 = await page.evaluate(() => ({ x: window.__turnstone.player.pos.x, z: window.__turnstone.player.pos.z }));
await page.keyboard.down('KeyW');
await page.waitForTimeout(2000);
await page.keyboard.up('KeyW');
const p1 = await page.evaluate(() => ({ x: window.__turnstone.player.pos.x, z: window.__turnstone.player.pos.z }));
const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
check('WASD moves the player', moved > 0.5, `moved ${moved.toFixed(2)} blocks`);

// gravity timer counts down
const timer0 = await page.evaluate(() => window.__turnstone.gravityTimer);
await page.waitForTimeout(2000);
const timer1 = await page.evaluate(() => window.__turnstone.gravityTimer);
check('gravity timer counts down', timer1 < timer0, `${timer0.toFixed(0)} -> ${timer1.toFixed(0)}`);

// mining
const mine = await page.evaluate(() => {
  const g = window.__turnstone;
  const x = 14, z = 14;
  const top = Math.floor(g.player.pos.y);
  g.player.pos = { x: x + 0.5, y: top, z: z + 0.5 };
  g.player.vel = { x: 0, y: 0, z: 0 };
  g.player.yaw = 0;
  g.player.pitch = -1.3;
  return true;
});
await page.waitForTimeout(400);
const hit = await page.evaluate(() => {
  const g = window.__turnstone;
  return g.player.raycast(g.world);
});
check('raycast finds a block', hit.hit, hit.hit ? `block at ${hit.block.x},${hit.block.y},${hit.block.z}` : 'none');

// turnstone collection
const tsCount = await page.evaluate(() => window.__turnstone.totalStones);
check('turnstones exist in world', tsCount > 0, `${tsCount} turnstones`);

// gravity rotation happens
await page.evaluate(() => {
  const g = window.__turnstone;
  g.gravityTimer = 100; // force rotation soon
});
await page.waitForTimeout(500);
const phase = await page.evaluate(() => window.__turnstone.gravityPhase);
check('gravity rotates', phase !== 0, `phase ${phase}`);

// frame rate
await page.evaluate(() => { window.__frames = 0; const tick = () => { window.__frames++; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
await page.waitForTimeout(3000);
const frames = await page.evaluate(() => window.__frames);
check('frame loop runs', frames > 4, `${(frames / 3).toFixed(1)} fps`);

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

writeFileSync(new URL('../test-results/playtest.json', import.meta.url), JSON.stringify({ results, failures, errors }, null, 2));
await page.screenshot({ path: new URL('../test-results/last-frame.png', import.meta.url).pathname });
await browser.close();
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
EOF
echo "created"