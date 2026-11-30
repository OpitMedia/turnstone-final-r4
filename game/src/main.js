import { Game } from './game.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7) || 7;

const canvas = document.getElementById('game');
let game;
try {
  game = new Game(canvas, { shot, seed });
} catch (err) {
  const el = document.getElementById('err');
  if (el) { el.classList.remove('hidden'); el.textContent = `Turnstone could not start: ${err.message}`; }
  console.error(err);
  throw err;
}

window.__turnstone = game;

// Hide loading screen
const loading = document.getElementById('loading');
if (loading) loading.classList.add('hidden');

if (shot) {
  stageShot(shot, game);
}

function size() {
  game.renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', size);
size();

if (shot) {
  setTimeout(() => { window.__shotReady = true; }, 1000);
}