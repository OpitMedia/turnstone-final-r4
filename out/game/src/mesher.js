import { WORLD, BLOCKS } from './config.js';

const FACES = [
  { n: [1,0,0],  corners: [[1,0,0],[1,1,0],[1,1,1],[1,0,1]] },
  { n: [-1,0,0], corners: [[0,0,1],[0,1,1],[0,1,0],[0,0,0]] },
  { n: [0,1,0],  corners: [[0,1,0],[0,1,1],[1,1,1],[1,1,0]] },
  { n: [0,-1,0], corners: [[0,0,1],[0,0,0],[1,0,0],[1,0,1]] },
  { n: [0,0,1],  corners: [[1,0,1],[1,1,1],[0,1,1],[0,0,1]] },
  { n: [0,0,-1], corners: [[0,0,0],[0,1,0],[1,1,0],[1,0,0]] },
];

// Build a mesh for the world. Returns { positions, normals, colors, indices } (flat arrays)
export function buildMesh(world) {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  let vi = 0;

  const W = world.W, H = world.H, D = world.D;

  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const id = world.get(x, y, z);
        if (id === 0) continue;
        const block = BLOCKS[id]?.color || [0.5, 0.5, 0.5];
        const isTrans = (id === 5 || id === 9 || id === 7); // leaves, water, turnstone slightly transparent

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = x + face.n[0];
          const ny = y + face.n[1];
          const nz = z + face.n[2];
          const nid = world.get(nx, ny, nz);
          if (nid !== 0 && (BLOCKS[nid]?.opaque)) continue;

          // Face corners
          const c0 = face.corners[0], c1 = face.corners[1], c2 = face.corners[2], c3 = face.corners[3];
          const verts = [
            [x + c0[0], y + c0[1], z + c0[2]],
            [x + c1[0], y + c1[1], z + c1[2]],
            [x + c2[0], y + c2[1], z + c2[2]],
            [x + c3[0], y + c3[1], z + c3[2]],
          ];
          for (const v of verts) {
            positions.push(v[0], v[1], v[2]);
            normals.push(face.n[0], face.n[1], face.n[2]);
            // Slight color variation
            const j = 0.92 + ((x * 7 + y * 13 + z * 31) % 100) / 1000;
            colors.push(block[0]*j, block[1]*j, block[2]*j);
          }
          indices.push(vi, vi+1, vi+2, vi, vi+2, vi+3);
          vi += 4;
        }
      }
    }
  }

  return { positions, normals, colors, indices };
}

