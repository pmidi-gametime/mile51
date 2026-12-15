import * as THREE from 'three';

// 9x9 navigable underground stone labyrinth for Day 25, offset far from Mile 51
export const MAZE_OFFSET_X = 140;
export const MAZE_OFFSET_Z = 0;
const CELL = 4.0;
const WALL_H = 3.6;

// 0 = open corridor, 1 = solid cracked stone wall
// 9x9 grid guaranteed solvable from (1,1) to (7,7)
const GRID = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 0, 1, 0, 1, 0, 1, 0, 1],
  [1, 0, 1, 0, 0, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1],
];

function cellToWorld(gx, gz) {
  return new THREE.Vector3(MAZE_OFFSET_X + gx * CELL, 0, MAZE_OFFSET_Z + gz * CELL);
}

export function buildMaze(scene, tex) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const colliders = [];
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.wall,
    color: 0x626668,
    roughness: 0.96,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt,
    color: 0x3b3d3e,
    roughness: 0.98,
  });
  const ceilMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c1e,
    roughness: 0.98,
  });

  const span = 9 * CELL;
  const centerX = MAZE_OFFSET_X + 4 * CELL;
  const centerZ = MAZE_OFFSET_Z + 4 * CELL;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(span, span), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(centerX, 0, centerZ);
  floor.receiveShadow = true;
  group.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(span, span), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(centerX, WALL_H, centerZ);
  group.add(ceil);

  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  for (let gz = 0; gz < 9; gz++) {
    for (let gx = 0; gx < 9; gx++) {
      if (GRID[gz][gx] === 1) {
        const pos = cellToWorld(gx, gz);
        const m = new THREE.Mesh(wallGeo, wallMat);
        m.position.set(pos.x, WALL_H / 2, pos.z);
        m.castShadow = true;
        m.receiveShadow = true;
        group.add(m);
        colliders.push({
          minX: pos.x - CELL / 2,
          maxX: pos.x + CELL / 2,
          minZ: pos.z - CELL / 2,
          maxZ: pos.z + CELL / 2,
          tag: 'maze_wall',
        });
      }
    }
  }

  const spawnPos = cellToWorld(1, 1);
  const exitPos = cellToWorld(7, 7);

  // Glowing green Extraction Exit Gate at (7, 7)
  const exitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 3.0, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x2a7a3e, emissive: 0x24d154, emissiveIntensity: 0.9 })
  );
  exitMesh.position.set(exitPos.x, 1.5, exitPos.z + 1.4);
  group.add(exitMesh);

  const exitLight = new THREE.PointLight(0x38ff6a, 2.2, 12);
  exitLight.position.set(exitPos.x, 2.2, exitPos.z + 0.6);
  group.add(exitLight);

  const minotaurPatrol = [
    cellToWorld(3, 1),
    cellToWorld(3, 3),
    cellToWorld(5, 3),
    cellToWorld(5, 5),
    cellToWorld(7, 5),
    cellToWorld(7, 7),
    cellToWorld(3, 7),
    cellToWorld(1, 5),
  ];

  return {
    group,
    colliders,
    spawnPos,
    exitPos,
    exitMesh,
    exitLight,
    minotaurPatrol,
  };
}
