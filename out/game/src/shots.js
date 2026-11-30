// Screenshot staging: ?shot=title|play|gravity|end sets up the scene and a
// fixed camera so the stills always frame the architecture and the twist.
export function stageShot(name, game) {
  const spawn = game.world.spawn();
  game.player.pos = spawn;
  game.player.vel = { x: 0, y: 0, z: 0 };
  game.player.yaw = 0.6;
  game.player.pitch = -0.12;

  const beacon = game.world.beaconPos;
  const centre = [beacon.x + 0.5, beacon.y + 0.5, beacon.z + 0.5];

  if (name === 'title') {
    game.state = 'title';
    game.titleEl.classList.remove('hidden');
    game.hud.classList.remove('on');
    game.freezeCamera = { pos: [20.5, 13.5, 20.5], target: [centre[0], centre[1] - 1.5, centre[2]] };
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
    game.freezeCamera = { pos: [7.5, 10.5, 7.5], target: centre };
  }

  if (name === 'gravity') {
    // The twist: gravity points east, so the east wall is now the floor.
    game.gravityPhase = 1;
    game.gravityTimer = 24000;
    game.player.setGravity([1, 0, 0]);
    game.renderer.setGravityRotation([1, 0, 0]);
    game.renderer.currentUp = [-1, 0, 0];
    game.player.pos = { x: 24.5, y: 9.5, z: 17 };
    game.collected = 3;
    // Look along the wall so the quarter-turn reads: the east wall is the floor,
    // the old floor becomes the wall on the left.
    game.freezeCamera = { pos: [24.6, 9.5, 18.5], target: [24.6, 9.5, 2.5] };
  }

  if (name === 'end') {
    game.collected = game.totalStones;
    game.timeLeft = 101000;
    game.state = 'win';
    game.freezeCamera = { pos: [9.5, 12, 9.5], target: centre };
    applyCamera(game);
    game.showEnd(true);
    return;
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
