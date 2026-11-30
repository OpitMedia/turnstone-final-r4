// Screenshot staging: ?shot=title|play|gravity|end sets up the scene and a
// fixed camera so the stills always frame the architecture and the twist.
export function stageShot(name, game) {
  const spawn = game.world.spawn();
  game.player.pos = spawn;
  game.player.vel = { x: 0, y: 0, z: 0 };
  game.player.yaw = 0.6;
  game.player.pitch = -0.12;

  const beacon = game.world.beaconPos;

  if (name === 'title') {
    game.state = 'title';
    game.titleEl.classList.remove('hidden');
    game.hud.classList.remove('on');
    game.freezeCamera = { pos: [6.5, 11.5, 6.5], target: [beacon.x + 0.5, beacon.y + 1, beacon.z + 0.5] };
    game.renderer.updateMesh(game.world);
    applyCamera(game);
    return;
  }

  game.state = 'play';
  game.titleEl.classList.add('hidden');
  game.hud.classList.add('on');
  game.renderer.updateMesh(game.world);

  if (name === 'play') {
    game.collected = 2;
    game.gravityPhase = 0;
    game.gravityTimer = 32000;
    game.freezeCamera = { pos: [8.5, 9.5, 6.5], target: [15, 7.5, 15] };
  }

  if (name === 'gravity') {
    // The twist: gravity points east, so the east wall is now the floor.
    game.gravityPhase = 1;
    game.gravityTimer = 24000;
    game.player.setGravity([1, 0, 0]);
    game.renderer.setGravityRotation([1, 0, 0]);
    game.renderer.currentUp = [-1, 0, 0];
    game.player.pos = { x: 23.5, y: 10, z: 14.5 };
    game.collected = 3;
    game.freezeCamera = { pos: [22.5, 10.5, 14.5], target: [3, 10.5, 14.5] };
  }

  if (name === 'end') {
    game.collected = game.totalStones;
    game.state = 'win';
    game.freezeCamera = { pos: [12.5, 9.5, 12.5], target: [beacon.x + 0.5, beacon.y + 0.5, beacon.z + 0.5] };
    game.showEnd(true);
  }

  applyCamera(game);
  game.updateHUD();
}

function applyCamera(game) {
  if (!game.freezeCamera) return;
  const cam = game.renderer.camera;
  cam.position.set(...game.freezeCamera.pos);
  cam.lookAt(...game.freezeCamera.target);
}
