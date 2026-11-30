// Screenshot staging: ?shot=title|play|gravity|end sets up the scene.
export function stageShot(name, game) {
  // Move player to a good vantage point
  game.player.pos = { x: 14, y: 14, z: 14 };
  game.player.yaw = 0.5;
  game.player.pitch = -0.3;
  if (name === 'title') {
    game.state = 'title';
    game.titleEl.classList.remove('hidden');
    game.hud.classList.remove('on');
  } else {
    game.state = 'play';
    game.titleEl.classList.add('hidden');
    game.hud.classList.add('on');
    if (name === 'play') {
      game.collected = 2;
    }
    if (name === 'gravity') {
      // Show mid-gravity-rotation: advance phase and timer
      game.gravityPhase = 1;
      game.gravityTimer = 15000;
      game.player.setGravity([1, 0, 0]);
      game.renderer.setGravityRotation([1, 0, 0]);
      game.collected = 3;
    }
    if (name === 'end') {
      game.collected = game.totalStones;
      game.state = 'win';
      game.showEnd(true);
    }
  }
}