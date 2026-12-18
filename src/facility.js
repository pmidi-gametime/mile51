import * as THREE from 'three';
import { createLightShaftTexture, createWallSignTexture } from './textures.js?v=12';

export const FACILITY_OFFSET_X = -140;
export const FACILITY_OFFSET_Z = 0;

export const FACILITY_ZONES = [
  { id: 'command', name: 'COMMAND ROOM', shortName: 'CMD ROOM', lx: 0, lz: 1, minX: -8, maxX: 8, minZ: -6, maxZ: 8 },
  { id: 'armory', name: 'ARMORY BAY', shortName: 'ARMORY', lx: 14, lz: 4, minX: 8, maxX: 20, minZ: 0, maxZ: 8 },
  { id: 'east_lab', name: 'EAST WING LAB', shortName: 'EAST LAB', lx: 16, lz: -7, minX: 8, maxX: 24, minZ: -14, maxZ: 0 },
  { id: 'containment', name: 'CONTAINMENT WING', shortName: 'CONTAINMENT', lx: -15, lz: -2, minX: -24, maxX: -8, minZ: -14, maxZ: 8 },
  { id: 'corridor', name: 'NORTH CORRIDOR', shortName: 'N CORRIDOR', lx: 0, lz: -10, minX: -8, maxX: 8, minZ: -14, maxZ: -6 },
  { id: 'warehouse_a', name: 'WAREHOUSE A (WEST)', shortName: 'WAREHOUSE A', lx: -22, lz: -22, minX: -34, maxX: -10, minZ: -30, maxZ: -14 },
  { id: 'warehouse_b', name: 'WAREHOUSE B (EAST)', shortName: 'WAREHOUSE B', lx: 22, lz: -22, minX: 10, maxX: 34, minZ: -30, maxZ: -14 },
  { id: 'parking', name: 'PARKING LOT & VAN', shortName: 'PARKING LOT', lx: 0, lz: 19, minX: -24, maxX: 24, minZ: 8, maxZ: 34 },
];

export function getFacilityZoneAt(wx, wz) {
  const lx = wx - FACILITY_OFFSET_X;
  const lz = wz - FACILITY_OFFSET_Z;
  for (const z of FACILITY_ZONES) {
    if (lx >= z.minX && lx <= z.maxX && lz >= z.minZ && lz <= z.maxZ) return z;
  }
  return FACILITY_ZONES[7]; // default parking
}

export function buildFacility(scene, tex) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const colliders = [];
  const interactables = [];

  const wallMat = new THREE.MeshStandardMaterial({ map: tex.facilityWall || tex.wall, color: 0x76858a, roughness: 0.88 });
  const floorMat = new THREE.MeshStandardMaterial({ map: tex.facilityFloor || tex.asphalt, color: 0x626b70, roughness: 0.86 });
  const ceilMat = new THREE.MeshStandardMaterial({ map: tex.ceiling, color: 0x3b4448, roughness: 0.95 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2f383e, metalness: 0.6, roughness: 0.42 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x4c4333, roughness: 0.85 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x22292e, roughness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x6ba6b8, transparent: true, opacity: 0.3, roughness: 0.1 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xd9a426, roughness: 0.6 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x111618, roughness: 0.92 });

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

  function addWallSign(lx, y, lz, rotY, title, subtitle = '', accent = '#e6a23c') {
    const mat = new THREE.MeshBasicMaterial({ map: createWallSignTexture(title, subtitle, accent) });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.85), mat);
    mesh.position.set(FACILITY_OFFSET_X + lx, y, FACILITY_OFFSET_Z + lz);
    mesh.rotation.y = rotY;
    group.add(mesh);
    return mesh;
  }

  // --- FLOORS & CEILINGS ---
  // Main Complex Floor (lx: -24..24 => 48m, lz: -14..8 => 22m)
  const mainFloor = new THREE.Mesh(new THREE.PlaneGeometry(48, 22), floorMat);
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.set(FACILITY_OFFSET_X, 0, FACILITY_OFFSET_Z - 3);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  const mainCeil = new THREE.Mesh(new THREE.PlaneGeometry(48, 22), ceilMat);
  mainCeil.rotation.x = Math.PI / 2;
  mainCeil.position.set(FACILITY_OFFSET_X, 4.0, FACILITY_OFFSET_Z - 3);
  group.add(mainCeil);

  // Warehouse A & B Floors & High Ceilings (lz: -30..-14 => 16m deep, lx: -34..34 => 68m wide)
  const whFloor = new THREE.Mesh(new THREE.PlaneGeometry(68, 16), floorMat);
  whFloor.rotation.x = -Math.PI / 2;
  whFloor.position.set(FACILITY_OFFSET_X, 0, FACILITY_OFFSET_Z - 22);
  whFloor.receiveShadow = true;
  group.add(whFloor);

  const whCeil = new THREE.Mesh(new THREE.PlaneGeometry(68, 16), ceilMat);
  whCeil.rotation.x = Math.PI / 2;
  whCeil.position.set(FACILITY_OFFSET_X, 5.2, FACILITY_OFFSET_Z - 22);
  group.add(whCeil);

  // Exterior Asphalt Parking Lot (lx: -26..26, lz: 8..36)
  const parkingFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 30),
    new THREE.MeshStandardMaterial({ map: tex.asphalt, color: 0x3b4044, roughness: 0.94 })
  );
  parkingFloor.rotation.x = -Math.PI / 2;
  parkingFloor.position.set(FACILITY_OFFSET_X, -0.01, FACILITY_OFFSET_Z + 23);
  parkingFloor.receiveShadow = true;
  group.add(parkingFloor);

  // Surrounding desert ground around parking lot
  const outerSand = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 95),
    new THREE.MeshStandardMaterial({ map: tex.sand, color: 0x5c4e3b, roughness: 1 })
  );
  outerSand.rotation.x = -Math.PI / 2;
  outerSand.position.set(FACILITY_OFFSET_X, -0.03, FACILITY_OFFSET_Z + 5);
  group.add(outerSand);

  // --- OUTER & WING WALLS ---
  // South exterior wall (lz = 8) with wide Blast Doorway (lx: -2.5..2.5)
  addPart(21.5, 4.0, 0.4, -13.25, 2.0, 8, wallMat); // -24 .. -2.5
  addPart(17.5, 4.0, 0.4, 11.25, 2.0, 8, wallMat);  // 2.5 .. 20
  addPart(5.0, 1.0, 0.4, 0, 3.5, 8, steelMat, false);
  addPart(5.2, 0.16, 0.46, 0, 2.95, 8, hazardMat, false);

  // West exterior wall of Containment Wing (lx = -24, lz: -14..8)
  addPart(0.4, 4.0, 22, -24, 2.0, -3, wallMat);
  // East exterior wall of Armory (lx = 20, lz: 0..8) & East Lab (lx = 24, lz: -14..0)
  addPart(0.4, 4.0, 8, 20, 2.0, 4, wallMat);
  addPart(4.4, 4.0, 0.4, 22, 2.0, 0, wallMat);
  addPart(0.4, 4.0, 14, 24, 2.0, -7, wallMat);

  // Command Room North Wall (lz = -6, lx: -8..8) with North Corridor doorway (lx: -2.2..2.2)
  addPart(5.8, 4.0, 0.35, -5.1, 2.0, -6, wallMat);
  addPart(5.8, 4.0, 0.35, 5.1, 2.0, -6, wallMat);
  addPart(4.4, 1.0, 0.35, 0, 3.5, -6, steelMat, false);

  // Command Room <-> Containment Wing Wall (lx = -8, lz: -14..8)
  // Doorway 1 at lz: -2..2 (into Command Room), Doorway 2 at lz: -11..-7 (into North Corridor)
  addPart(0.35, 4.0, 6.0, -8, 2.0, 5.0, wallMat);   // 2..8
  addPart(0.35, 4.0, 5.0, -8, 2.0, -4.5, wallMat);  // -7..-2
  addPart(0.35, 4.0, 3.0, -8, 2.0, -12.5, wallMat); // -14..-11

  // Command Room / North Corridor <-> Armory / East Lab Wall (lx = 8, lz: -14..8)
  // Doorway 1 at lz: 2..6 (Command <-> Armory), Doorway 2 at lz: -11..-7 (Corridor <-> East Lab)
  addPart(0.35, 4.0, 2.0, 8, 2.0, 7.0, wallMat);   // 6..8
  addPart(0.35, 4.0, 9.0, 8, 2.0, -2.5, wallMat);  // -7..2
  addPart(0.35, 4.0, 3.0, 8, 2.0, -12.5, wallMat); // -14..-11

  // Armory <-> East Lab divider (lz = 0, lx: 8..20) with doorway (lx: 12..16)
  addPart(4.0, 4.0, 0.35, 10, 2.0, 0, wallMat);
  addPart(4.0, 4.0, 0.35, 18, 2.0, 0, wallMat);

  // Divider between North Complex and Warehouses (lz = -14, lx: -34..34)
  // Doorway A (Containment -> Warehouse A) at lx: -20..-15
  // Doorway B (North Corridor -> Warehouse A) at lx: -7..-3
  // Doorway C (North Corridor -> Warehouse B) at lx: 3..7
  // Doorway D (East Lab -> Warehouse B) at lx: 15..20
  addPart(14.0, 4.6, 0.4, -27.0, 2.3, -14, wallMat); // -34..-20
  addPart(8.0, 4.6, 0.4, -11.0, 2.3, -14, wallMat);  // -15..-7
  addPart(6.0, 4.6, 0.4, 0.0, 2.3, -14, wallMat);    // -3..3
  addPart(8.0, 4.6, 0.4, 11.0, 2.3, -14, wallMat);   // 7..15
  addPart(14.0, 4.6, 0.4, 27.0, 2.3, -14, wallMat);  // 20..34

  // Warehouse Outer Walls (lz = -30, lx = -34, lx = 34, and center divider lx = -2..2? Keep lx = 0 divider with wide pass-through lz: -24..-18)
  addPart(68.4, 5.2, 0.4, 0, 2.6, -30, wallMat);
  addPart(0.4, 5.2, 16.4, -34, 2.6, -22, wallMat);
  addPart(0.4, 5.2, 16.4, 34, 2.6, -22, wallMat);
  addPart(0.4, 5.2, 4.0, 0, 2.6, -16, wallMat);  // -18..-14
  addPart(0.4, 5.2, 6.0, 0, 2.6, -27, wallMat);  // -30..-24

  // Baseboard trim around Command Room & Corridor
  addPart(5.6, 0.14, 0.08, -5.1, 0.07, -5.8, baseMat, false);
  addPart(5.6, 0.14, 0.08, 5.1, 0.07, -5.8, baseMat, false);

  // --- LIGHTING & VOLUMETRIC LIGHT SHAFTS ---
  const facAmb = new THREE.AmbientLight(0x88b4be, 1.35);
  group.add(facAmb);
  const facHemi = new THREE.HemisphereLight(0xdff4ff, 0x4b585c, 0.9);
  group.add(facHemi);

  const shaftTex = createLightShaftTexture();
  const shaftMat = new THREE.MeshBasicMaterial({
    map: shaftTex,
    color: 0x8ad8e0,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const lightSpots = [
    [0, 1.5, 0xe2f8ff, 3.8, 32],
    [0, -10, 0xb8f0f6, 3.5, 30],
    [14, 4, 0xffe8bd, 3.4, 28],
    [16, -7, 0xd0f0ff, 3.6, 30],
    [-16, -3, 0xffc6c6, 3.0, 28],
    [-22, -22, 0xc8eef5, 4.2, 36],
    [22, -22, 0xc8eef5, 4.2, 36],
  ];
  const facLights = [];
  for (const [lx, lz, col, intensity, dist] of lightSpots) {
    const l = new THREE.PointLight(col, intensity, dist);
    l.position.set(FACILITY_OFFSET_X + lx, lz < -14 ? 4.8 : 3.7, FACILITY_OFFSET_Z + lz);
    group.add(l);
    const tubeMat = new THREE.MeshBasicMaterial({ color: col });
    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.06, 0.24),
      tubeMat
    );
    tube.position.set(FACILITY_OFFSET_X + lx, lz < -14 ? 5.1 : 3.92, FACILITY_OFFSET_Z + lz);
    group.add(tube);
    facLights.push({ light: l, baseIntensity: intensity, baseColor: col, tubeMat });
  }
  for (const [sx, sz] of [[0, -10], [-22, -22], [22, -22], [16, -7]]) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.8), shaftMat);
    beam.position.set(FACILITY_OFFSET_X + sx, 2.0, FACILITY_OFFSET_Z + sz);
    group.add(beam);
    const beam2 = beam.clone();
    beam2.rotation.y = Math.PI / 2;
    group.add(beam2);
  }

  // --- WEST WING: 3 GLASS CONTAINMENT CELLS ---
  for (const cz of [-9, -3, 3]) {
    addPart(5.0, 4.0, 0.24, -21.5, 2.0, cz - 2.4, steelMat);
    addPart(0.22, 4.0, 4.8, -19.0, 2.0, cz, glassMat, true);
    const cellLight = new THREE.PointLight(0xff3b3b, 0.75, 7);
    cellLight.position.set(FACILITY_OFFSET_X - 21.5, 3.3, FACILITY_OFFSET_Z + cz);
    group.add(cellLight);
  }

  // --- WAREHOUSE PROPS (Crates & Oil Drums) ---
  for (const [cx, cz] of [
    [-28, -24], [-25, -26], [-18, -25], [-29, -18],
    [28, -24], [25, -26], [18, -25], [29, -18],
  ]) {
    addPart(2.2, 1.8, 2.2, cx, 0.9, cz, crateMat, true);
    addPart(1.2, 1.2, 1.2, cx + 0.2, 2.4, cz - 0.1, steelMat, false);
  }

  // --- COMMAND ROOM INTERACTABLES ---
  // Command Desk & Terminal
  addPart(2.8, 0.95, 1.0, 0, 0.48, 3.6, deskMat, true);
  const facPhoneMesh = addPart(0.44, 0.34, 0.26, 0, 1.12, 3.6, steelMat, false);
  const screenGlow = addPart(0.34, 0.22, 0.04, 0, 1.14, 3.46, new THREE.MeshBasicMaterial({ color: 0x48ff7a }), false);
  screenGlow.name = 'fac_phone_screen';

  // Live Tactical Command Map Stand in Command Room
  addPart(2.4, 1.0, 0.7, -4.0, 0.5, -1.6, steelMat, true);
  const tacCanvas = document.createElement('canvas');
  tacCanvas.width = 320;
  tacCanvas.height = 240;
  const tacTex = new THREE.CanvasTexture(tacCanvas);
  tacTex.magFilter = THREE.NearestFilter;
  tacTex.minFilter = THREE.NearestFilter;
  const tacScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.4),
    new THREE.MeshBasicMaterial({ map: tacTex })
  );
  tacScreen.position.set(FACILITY_OFFSET_X - 4.0, 1.62, FACILITY_OFFSET_Z - 1.6);
  tacScreen.rotation.y = Math.PI / 6;
  group.add(tacScreen);

  // Facility Armory Locker (Armory Bay)
  const facArmoryMesh = addPart(2.2, 2.4, 0.9, 17.8, 1.2, 4.5, steelMat, true);

  // Restricted Project Minotaur Terminal & Containment Override Panel (East Wing Lab)
  const facMinotaurTerm = addPart(1.8, 1.1, 0.9, 21.5, 0.55, -9.5, deskMat, true);
  addPart(0.65, 0.48, 0.32, 21.5, 1.34, -9.5, new THREE.MeshBasicMaterial({ color: 0xe6a23c }), false);

  const facOverridePanel = addPart(0.7, 1.5, 0.7, 22.6, 0.75, -4.5, steelMat, true);
  addPart(0.28, 0.28, 0.28, 22.18, 1.22, -4.5, new THREE.MeshBasicMaterial({ color: 0xff3b3b }), false);

  // --- DIRECTIONAL WALL SIGNS ---
  // Command Room signs
  addWallSign(0, 3.35, -5.78, 0, 'NORTH CORRIDOR ↑', 'WAREHOUSES A & B', '#57b5c9');
  addWallSign(-7.78, 2.7, 0, Math.PI / 2, '← CONTAINMENT WING', 'CELLS 1 - 3', '#d94444');
  addWallSign(7.78, 2.7, 4.0, -Math.PI / 2, 'ARMORY BAY →', 'EAST LAB / OVERRIDE', '#e6a23c');
  addWallSign(0, 3.35, 7.75, Math.PI, 'PARKING LOT ↓', 'CONTAINMENT VAN', '#58b970');
  // Corridor & Warehouse signs
  addWallSign(-5.0, 2.9, -13.75, 0, 'WAREHOUSE A ↑', 'WEST CARGO', '#57b5c9');
  addWallSign(5.0, 2.9, -13.75, 0, 'WAREHOUSE B ↑', 'EAST CARGO', '#57b5c9');
  addWallSign(-17.5, 2.9, -13.75, 0, 'WAREHOUSE A ↑', 'WEST WING', '#57b5c9');
  addWallSign(17.5, 2.9, -13.75, 0, 'WAREHOUSE B ↑', 'EAST WING', '#57b5c9');
  addWallSign(7.78, 2.7, -9.0, -Math.PI / 2, 'EAST WING LAB →', 'PROJECT MINOTAUR', '#e6a23c');
  const mapSign = addWallSign(-4.0, 2.95, -1.6, Math.PI / 6, 'TACTICAL MAP [M]', 'COMMAND SQUAD', '#58b970');
  mapSign.scale.set(0.9, 0.68, 1);

  // --- ELECTRIC PERIMETER FENCE & CONTAINMENT VAN IN PARKING LOT ---
  for (const fx of [-22, -12, 12, 22]) {
    for (const fz of [14, 24, 34]) {
      addPart(0.24, 3.6, 0.24, fx, 1.8, fz, steelMat, true);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
      bulb.position.set(FACILITY_OFFSET_X + fx, 3.65, FACILITY_OFFSET_Z + fz);
      group.add(bulb);
    }
  }
  const yardLight = new THREE.PointLight(0xffe0a8, 3.6, 48);
  yardLight.position.set(FACILITY_OFFSET_X, 5.0, FACILITY_OFFSET_Z + 18);
  group.add(yardLight);

  // Armored Facility Containment Van (Parking Lot)
  addPart(2.5, 1.9, 5.4, 7.5, 1.05, 16.5, new THREE.MeshStandardMaterial({ color: 0x20272c, roughness: 0.55 }), true);
  addPart(2.3, 1.3, 1.5, 7.5, 0.75, 13.2, new THREE.MeshStandardMaterial({ color: 0x1a2024, roughness: 0.55 }), true);
  addPart(2.2, 0.22, 0.2, 7.5, 0.65, 12.42, new THREE.MeshBasicMaterial({ color: 0xffe49c }), false);

  // Command Room NE Cold Storage Cryo-Unit (between North Corridor doorway and East wall)
  const cryoMat = new THREE.MeshStandardMaterial({ color: 0x7c8e96, metalness: 0.55, roughness: 0.35 });
  const facFreezerMesh = addPart(2.4, 2.5, 1.4, 5.6, 1.25, -4.8, cryoMat, true);
  addPart(2.44, 0.14, 1.44, 5.6, 2.38, -4.8, new THREE.MeshBasicMaterial({ color: 0x7cd4ff }), false);
  addPart(0.12, 0.9, 0.1, 5.6, 1.35, -4.06, steelMat, false);
  const cryoLight = new THREE.PointLight(0x7cd4ff, 1.8, 10);
  cryoLight.position.set(FACILITY_OFFSET_X + 5.6, 2.8, FACILITY_OFFSET_Z - 3.6);
  group.add(cryoLight);
  const cryoSign = addWallSign(5.6, 2.98, -4.05, 0, 'COLD STORAGE', 'DEPOSIT SPECIMENS [E]', '#7cd4ff');
  cryoSign.scale.set(0.85, 0.65, 1);

  interactables.push(
    { id: 'fac_phone', mesh: facPhoneMesh, label: '[E] Command Terminal (Clock In/Out / Cleaner)', range: 3.2, enabled: true, onInteract: null },
    { id: 'fac_tacmap', mesh: tacScreen, label: '[E] Open Tactical Command Map [M]', range: 3.6, enabled: true, onInteract: null },
    { id: 'fac_freezer', mesh: facFreezerMesh, label: '[E] Deposit Bagged Specimen in Cold Storage', range: 3.4, enabled: true, onInteract: null },
    { id: 'fac_armory', mesh: facArmoryMesh, label: '[E] Facility Armory Locker', range: 3.2, enabled: true, onInteract: null },
    { id: 'fac_minotaur_term', mesh: facMinotaurTerm, label: '[E] Access Project Minotaur Files', range: 3.2, enabled: true, onInteract: null },
    { id: 'fac_override', mesh: facOverridePanel, label: '[E] Trigger Containment Override', range: 3.2, enabled: true, onInteract: null }
  );

  function updateTacMap(entityList, playerPos) {
    const ctx = tacCanvas.getContext('2d');
    const w = tacCanvas.width;
    const h = tacCanvas.height;
    ctx.fillStyle = '#071113';
    ctx.fillRect(0, 0, w, h);

    // Map local coords lx: -36..36 -> 0..w, lz: -32..36 -> 0..h
    const toX = (wx) => ((wx - FACILITY_OFFSET_X + 36) / 72) * w;
    const toY = (wz) => ((wz - FACILITY_OFFSET_Z + 32) / 68) * h;

    for (const z of FACILITY_ZONES) {
      const rx = ((z.minX + 36) / 72) * w;
      const ry = ((z.minZ + 32) / 68) * h;
      const rw = ((z.maxX - z.minX) / 72) * w;
      const rh = ((z.maxZ - z.minZ) / 68) * h;
      ctx.fillStyle = 'rgba(20, 42, 46, 0.55)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#2d5860';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.fillStyle = '#6da6b0';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(z.shortName, rx + rw / 2, ry + rh / 2 + 3);
    }

    // Player cyan dot
    if (playerPos) {
      ctx.fillStyle = '#57e3ff';
      ctx.beginPath();
      ctx.arc(toX(playerPos.x), toY(playerPos.z), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Commando green dots & Monster red dots
    for (const e of entityList) {
      if (!e.mesh || !e.mesh.visible) continue;
      if (e.kind === 'trooper' && e.state !== 'dead') {
        ctx.fillStyle = '#58ff7a';
        ctx.beginPath();
        ctx.arc(toX(e.mesh.position.x), toY(e.mesh.position.z), 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'mutant' && (e.state === 'active' || e.state === 'staggered')) {
        ctx.fillStyle = '#ff3838';
        ctx.beginPath();
        ctx.arc(toX(e.mesh.position.x), toY(e.mesh.position.z), 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    tacTex.needsUpdate = true;
  }

  let flickerClock = 0;
  function updateLighting(monsterActive, dt = 0.016) {
    if (!monsterActive) {
      facAmb.intensity = 1.35;
      facHemi.intensity = 0.9;
      yardLight.intensity = 3.6;
      shaftMat.opacity = 0.16;
      for (const fl of facLights) {
        fl.light.intensity = fl.baseIntensity;
        fl.light.color.setHex(fl.baseColor);
        fl.tubeMat.color.setHex(fl.baseColor);
      }
      return;
    }

    flickerClock += dt;
    facAmb.intensity = 0.12;
    facHemi.intensity = 0.15;
    yardLight.intensity = 0.95;
    shaftMat.opacity = 0.06;

    const blackoutPulse = Math.sin(flickerClock * 23) * Math.sin(flickerClock * 7.3);
    const isRedSurge = Math.sin(flickerClock * 4.5) > 0.72;
    for (let i = 0; i < facLights.length; i++) {
      const fl = facLights[i];
      const stutter = Math.sin(flickerClock * (17 + i * 5)) > 0.35 && blackoutPulse > -0.35;
      if (stutter) {
        fl.light.intensity = fl.baseIntensity * (isRedSurge ? 0.55 : 0.45);
        const col = isRedSurge ? 0xff2c2c : fl.baseColor;
        fl.light.color.setHex(col);
        fl.tubeMat.color.setHex(col);
      } else {
        fl.light.intensity = 0.03;
        fl.tubeMat.color.setHex(0x12181a);
      }
    }
  }

  return {
    group,
    colliders,
    interactables,
    zones: FACILITY_ZONES,
    updateTacMap,
    updateLighting,
    spawnPos: new THREE.Vector3(FACILITY_OFFSET_X, 1.65, FACILITY_OFFSET_Z + 1.2),
  };
}
