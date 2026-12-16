import * as THREE from 'three';

export const FACILITY_OFFSET_X = -140;
export const FACILITY_OFFSET_Z = 0;

export function buildFacility(scene, tex) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const colliders = [];
  const interactables = [];

  const wallMat = new THREE.MeshStandardMaterial({ map: tex.wall, color: 0x5c666a, roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ map: tex.asphalt, color: 0x454b4f, roughness: 0.85 });
  const ceilMat = new THREE.MeshStandardMaterial({ map: tex.ceiling, color: 0x555c60, roughness: 0.95 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x363e45, metalness: 0.65, roughness: 0.4 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x2a3036, roughness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x6ba6b8, transparent: true, opacity: 0.32, roughness: 0.1 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xd9a426, roughness: 0.6 });

  function addPart(w, h, d, lx, y, lz, mat, collide = true, tag = 'facility_wall') {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    const wx = FACILITY_OFFSET_X + lx;
    const wz = FACILITY_OFFSET_Z + lz;
    mesh.position.set(wx, y, wz);
    mesh.castShadow = !mat.transparent;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (collide) {
      colliders.push({
        minX: wx - w / 2,
        maxX: wx + w / 2,
        minZ: wz - d / 2,
        maxZ: wz + d / 2,
        tag,
      });
    }
    return mesh;
  }

  // Bunker Floor (22x16) & Exterior Desert Yard (44x34)
  const bunkerFloor = new THREE.Mesh(new THREE.PlaneGeometry(22, 16), floorMat);
  bunkerFloor.rotation.x = -Math.PI / 2;
  bunkerFloor.position.set(FACILITY_OFFSET_X, 0, FACILITY_OFFSET_Z);
  bunkerFloor.receiveShadow = true;
  group.add(bunkerFloor);

  const bunkerCeil = new THREE.Mesh(new THREE.PlaneGeometry(22, 16), ceilMat);
  bunkerCeil.rotation.x = Math.PI / 2;
  bunkerCeil.position.set(FACILITY_OFFSET_X, 3.8, FACILITY_OFFSET_Z);
  group.add(bunkerCeil);

  const yardFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 36),
    new THREE.MeshStandardMaterial({ map: tex.sand, color: 0x6b5a44, roughness: 1 })
  );
  yardFloor.rotation.x = -Math.PI / 2;
  yardFloor.position.set(FACILITY_OFFSET_X, -0.01, FACILITY_OFFSET_Z + 25);
  yardFloor.receiveShadow = true;
  group.add(yardFloor);

  // Outer Concrete Bunker Walls (x: -11..11, z: -8..8) with wide South Blast Doorway (x: -2.5..2.5)
  addPart(0.4, 3.8, 16, -11, 1.9, 0, wallMat);
  addPart(0.4, 3.8, 16, 11, 1.9, 0, wallMat);
  addPart(22.4, 3.8, 0.4, 0, 1.9, -8, wallMat);
  addPart(8.5, 3.8, 0.4, -6.75, 1.9, 8, wallMat);
  addPart(8.5, 3.8, 0.4, 6.75, 1.9, 8, wallMat);
  addPart(5.0, 0.9, 0.4, 0, 3.35, 8, steelMat, false);
  // Hazard stripe over blast doorway
  addPart(5.2, 0.16, 0.46, 0, 2.88, 8, hazardMat, false);

  // Cold cyan-white Facility overhead lighting
  const facAmb = new THREE.AmbientLight(0x28363c, 0.6);
  group.add(facAmb);
  for (const [lx, lz] of [[0, -2], [0, 4], [-6, 0], [6, 0]]) {
    const l = new THREE.PointLight(0xc8f0ff, 1.6, 18);
    l.position.set(FACILITY_OFFSET_X + lx, 3.5, FACILITY_OFFSET_Z + lz);
    group.add(l);
    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.06, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xdff8ff })
    );
    tube.position.set(FACILITY_OFFSET_X + lx, 3.74, FACILITY_OFFSET_Z + lz);
    group.add(tube);
  }

  // West Wing: 3 Glass-Fronted Containment Cells (x = -8.5)
  for (const cz of [-5, 0, 5]) {
    addPart(4.5, 3.8, 0.22, -8.5, 1.9, cz - 2.2, steelMat);
    addPart(0.22, 3.8, 4.4, -6.3, 1.9, cz, glassMat, true);
    const cellLight = new THREE.PointLight(0xff3b3b, 0.85, 6);
    cellLight.position.set(FACILITY_OFFSET_X - 8.5, 3.2, FACILITY_OFFSET_Z + cz);
    group.add(cellLight);
  }

  // Command Desk & Tactical Phone/Terminal (center-south)
  addPart(2.8, 0.95, 1.0, 0, 0.48, 3.6, deskMat, true);
  const facPhoneMesh = addPart(0.42, 0.34, 0.26, 0, 1.12, 3.6, steelMat, false);
  const screenGlow = addPart(0.34, 0.22, 0.04, 0, 1.14, 3.46, new THREE.MeshBasicMaterial({ color: 0x48ff7a }), false);
  screenGlow.name = 'fac_phone_screen';

  // Facility Armory Locker (east-south)
  const facArmoryMesh = addPart(1.8, 2.2, 0.8, 8.8, 1.1, 4.5, steelMat, true);

  // Restricted Project Minotaur Terminal & Containment Override Panel (east-north, Day 20)
  const facMinotaurTerm = addPart(1.6, 1.2, 0.8, 8.8, 0.6, -4.5, deskMat, true);
  addPart(0.6, 0.45, 0.3, 8.8, 1.42, -4.5, new THREE.MeshBasicMaterial({ color: 0xe6a23c }), false);

  const facOverridePanel = addPart(0.6, 1.4, 0.6, 9.6, 0.7, 0.0, steelMat, true);
  addPart(0.25, 0.25, 0.25, 9.28, 1.2, 0.0, new THREE.MeshBasicMaterial({ color: 0xff3b3b }), false);

  // Electric Perimeter Fence Posts & Containment Van in South Yard
  for (const fx of [-16, -8, 8, 16]) {
    for (const fz of [16, 26, 36]) {
      addPart(0.22, 3.4, 0.22, fx, 1.7, fz, steelMat, true);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
      bulb.position.set(FACILITY_OFFSET_X + fx, 3.45, FACILITY_OFFSET_Z + fz);
      group.add(bulb);
    }
  }
  const yardLight = new THREE.PointLight(0xffd28a, 2.0, 28);
  yardLight.position.set(FACILITY_OFFSET_X, 4.2, FACILITY_OFFSET_Z + 18);
  group.add(yardLight);

  // Armored Facility Containment Van
  addPart(2.4, 1.8, 5.2, 6.5, 0.9, 14.5, new THREE.MeshStandardMaterial({ color: 0x20262b, roughness: 0.6 }), true);

  interactables.push(
    { id: 'fac_phone', mesh: facPhoneMesh, label: '[E] Command Terminal (Clock In/Out / Cleaner)', range: 3.2, enabled: true, onInteract: null },
    { id: 'fac_armory', mesh: facArmoryMesh, label: '[E] Facility Armory Locker', range: 3.2, enabled: true, onInteract: null },
    { id: 'fac_minotaur_term', mesh: facMinotaurTerm, label: '[E] Access Project Minotaur Files', range: 3.2, enabled: true, onInteract: null },
    { id: 'fac_override', mesh: facOverridePanel, label: '[E] Trigger Containment Override', range: 3.2, enabled: true, onInteract: null }
  );

  return {
    group,
    colliders,
    interactables,
    spawnPos: new THREE.Vector3(FACILITY_OFFSET_X, 1.65, FACILITY_OFFSET_Z + 1.2),
  };
}
