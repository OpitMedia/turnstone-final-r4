// Screenshot staging: ?shot=start|play|end sets up the scene.
import { Game } from './game.js';

export function stageShot(name, game) {
  // Move player to a good vantage point
  game.player.pos = { x: 10, y: 14, z: 10 };
  game.player.yaw = 0.5;
  game.player.pitch = -0.3;
  if (name === 'start') {
    game.state = 'title';
    game.titleEl.classList.remove('hidden');
    game.hud.classList.remove('on');
  } else {
    game.state = 'play';
    game.titleEl.classList.add('hidden');
    game.hud.classList.add('on');
    // Collect a couple turnstones for play shot
    if (name === 'play') {
      game.collected = 2;
    }
    if (name === 'end') {
      game.collected = game.totalStones;
      game.state = 'win';
      game.showEnd(true);
    }
  }
}