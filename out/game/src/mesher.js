import { BLOCKS, isOpaque, STONE, DIRT, GRASS, WOOD, LEAVES, SAND, TURNSTONE, BEACON, BRICK, BEDROCK, CRYSTAL } from './config.js';
import { TILES, tileUV } from './atlas.js';

// Face order: +X, -X, +Y, -Y, +Z, -Z
const FACES = [
  { n: [1, 0, 0],  corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0],  corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], corners: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]] },
  { n: [0, 0, 1],  corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

function tileFor(id, faceIndex) {
  const top = faceIndex === 2;
  const bottom = faceIndex === 3;
  switch (id) {
    case STONE: return TILES.stone;
    case DIRT: return TILES.dirt;
    case GRASS: return top ? TILES.grass_top : bottom ? TILES.dirt : TILES.grass_side;
    case WOOD: return top || bottom ? TILES.wood_top : TILES.wood_side;
    case LEAVES: return TILES.leaves;
    case SAND: return TILES.sand;
    case TURNSTONE: return TILES.turnstone;
    case BEACON: return TILES.beacon;
    case BRICK: return TILES.brick;
    case BEDROCK: return TILES.bedrock;
    case CRYSTAL: return TILES.crystal;
    default: return TILES.stone;
  }
}

// Ambient occlusion: three neighbours next to a vertex, same standard voxel rule.
function vertexAO(side1, side2, corner) {
  if (side1 && side2) return 0;
  return 3 - (side1 + side2 + corner);
}

export function buildMesh(world) {
  const positions = [];
  const normals = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  let vi = 0;

  const { W, H, D } = world;
  const solid = (x, y, z) => isOpaque(world.get(x, y, z));

  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const id = world.get(x, y, z);
        if (id === 0) continue;
        const base = BLOCKS[id]?.color || [0.5, 0.5, 0.5];
        const glow = id === TURNSTONE || id === BEACON || id === CRYSTAL;

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = x + face.n[0], ny = y + face.n[1], nz = z + face.n[2];
          const nid = world.get(nx, ny, nz);
          if (nid !== 0 && isOpaque(nid)) continue;

          const tile = tileFor(id, f);
          const { u0, u1, v0, v1 } = tileUV(tile);

          // tangent axes for AO sampling
          const axis = face.n[0] !== 0 ? 0 : face.n[1] !== 0 ? 1 : 2;
          const t1 = (axis + 1) % 3;
          const t2 = (axis + 2) % 3;

          for (let c = 0; c < 4; c++) {
            const corner = face.corners[c];
            positions.push(x + corner[0], y + corner[1], z + corner[2]);
            normals.push(face.n[0], face.n[1], face.n[2]);

            const d1 = [0, 0, 0]; d1[t1] = corner[t1] ? 1 : -1;
            const d2 = [0, 0, 0]; d2[t2] = corner[t2] ? 1 : -1;
            const s1 = solid(nx + d1[0], ny + d1[1], nz + d1[2]);
            const s2 = solid(nx + d2[0], ny + d2[1], nz + d2[2]);
            const cc = solid(nx + d1[0] + d2[0], ny + d1[1] + d2[1], nz + d1[2] + d2[2]);
            const ao = vertexAO(s1, s2, cc) / 3; // 0..1
            let shade = 0.72 + 0.28 * ao;
            // faces facing away from the sky read a little darker
            if (f === 3) shade *= 0.85;
            if (f === 1 || f === 5) shade *= 0.94;
            if (glow) shade = Math.min(1.12, shade + 0.3);

            colors.push(base[0] * shade, base[1] * shade, base[2] * shade);
          }

          uvs.push(u0, v1, u0, v0, u1, v0, u1, v1);
          indices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
          vi += 4;
        }
      }
    }
  }

  return { positions, normals, colors, uvs, indices };
}
