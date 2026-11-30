// Screenshot staging: ?shot=title|play|gravity|end sets up the scene.
export function stageShot(name, game) {
  const spawn = game.world.spawn();
  game.player.pos = spawn;
  game.player.vel = { x: 0, y: 0, z: 0 };
  game.player.yaw = 0.6;
  game.player.pitch = -0.15;

  if (name === 'title') {
    game.state = 'title';
    game.titleEl.classList.remove('hidden');
    game.hud.classList.remove('on');
    return;
  }

  game.state = 'play';
  game.titleEl.classList.add('hidden');
  game.hud.classList.add('on');
  game.renderer.updateMesh(game.world);

  if (name === 'play') {
    game.collected = 2;
  }

  if (name === 'gravity') {
    // The twist: gravity points east, so the east wall is now the floor.
    game.gravityPhase = 1;
    game.gravityTimer = 21000;
    game.player.setGravity([1, 0, 0]);
    game.renderer.setGravityRotation([1, 0, 0]);
    game.player.pos = { x: 8.5, y: 10, z: 14.5 };
    game.player.yaw = 0.0;
    game.player.pitch = -0.1;
    game.collected = 3;
  }

  if (name === 'end') {
    game.collected = game.totalStones;
    game.state = 'win';
    game.showEnd(true);
  }

  game.updateHUD();
}
