import * as THREE from 'three';
import { sound } from './audio.js';
import { createLightShaftTexture } from './textures.js?v=12';
import {
  createAutopsyTable,
  createBagDispenser,
  createCashRegister,
  createCashStack,
  createDumpster,
  createGenerator,
  createGunRack,
  createMiniFridge,
  createRestockProp,
  createToilet,
  createTrashCan,
  createWallPhone,
} from './props.js';

export function buildWorld(scene, tex, onWorldMsg = null) {
  const colliders = []; // { minX, maxX, minZ, maxZ, tag }
  const interactables = []; // { id, mesh, label, range, onInteract }

  function addBox(w, h, d, x, y, z, mat, collide = true, tag = 'wall') {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = !mat.transparent;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (collide) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        tag,
      });
    }
    return mesh;
  }

  const wallMat = new THREE.MeshStandardMaterial({ map: tex.wall, roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ map: tex.floor, roughness: 0.85 });
  const ceilMat = new THREE.MeshStandardMaterial({ map: tex.ceiling, roughness: 0.95 });
  const shelfMat = new THREE.MeshStandardMaterial({ map: tex.shelf, roughness: 0.8 });
  const bathMat = new THREE.MeshStandardMaterial({ map: tex.bathroom, roughness: 0.7 });
  const frzMat = new THREE.MeshStandardMaterial({ map: tex.freezer, roughness: 0.45, metalness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.85 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4246, roughness: 0.5, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x89a8b2, transparent: true, opacity: 0.28, roughness: 0.1 });

  // --- DESERT & PARKING LOT ---
  const desert = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ map: tex.sand, roughness: 1 })
  );
  desert.rotation.x = -Math.PI / 2;
  desert.position.y = -0.02;
  scene.add(desert);

  const lot = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 16),
    new THREE.MeshStandardMaterial({ map: tex.asphalt, roughness: 0.95 })
  );
  lot.rotation.x = -Math.PI / 2;
  lot.position.set(0, -0.005, 13);
  lot.receiveShadow = true;
  scene.add(lot);

  // --- STORE FLOOR & CEILING (x: -10..8 => w=18, z: -6..6 => d=12) ---
  const storeFloor = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), floorMat);
  storeFloor.rotation.x = -Math.PI / 2;
  storeFloor.position.set(-1, 0, 0);
  storeFloor.receiveShadow = true;
  scene.add(storeFloor);

  const storeCeil = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), ceilMat);
  storeCeil.rotation.x = Math.PI / 2;
  storeCeil.position.set(-1, 3.2, 0);
  scene.add(storeCeil);

  // Restroom alcove floor & ceiling (x: 1.6..4.0, z: -6..-8.4)
  const bathFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), bathMat);
  bathFloor.rotation.x = -Math.PI / 2;
  bathFloor.position.set(2.8, 0.002, -7.2);
  bathFloor.receiveShadow = true;
  scene.add(bathFloor);

  const bathCeil = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), ceilMat);
  bathCeil.rotation.x = Math.PI / 2;
  bathCeil.position.set(2.8, 3.2, -7.2);
  scene.add(bathCeil);

  // --- EXTERIOR ROOF, PARAPET & ROOFTOP HVAC ---
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.asphalt, color: 0x3a3733, roughness: 0.95 });
  const mainRoof = addBox(18.5, 0.16, 12.5, -1, 3.34, 0, roofMat, false, 'roof');
  mainRoof.castShadow = false;
  const bathRoof = addBox(2.7, 0.16, 2.6, 2.8, 3.34, -7.2, roofMat, false, 'roof');
  bathRoof.castShadow = false;
  // Perimeter parapet trim
  addBox(18.5, 0.32, 0.25, -1, 3.52, 6.08, wallMat, false, 'roof');
  addBox(18.5, 0.32, 0.25, -1, 3.52, -6.08, wallMat, false, 'roof');
  addBox(0.25, 0.32, 12.4, -10.1, 3.52, 0, wallMat, false, 'roof');
  addBox(0.25, 0.32, 12.4, 8.1, 3.52, 0, wallMat, false, 'roof');
  // Rooftop HVAC & condenser units + vent stacks
  addBox(1.9, 0.95, 1.5, -3.5, 3.91, -1.5, metalMat, false, 'roof');
  addBox(1.1, 0.08, 1.1, -3.5, 4.41, -1.5, new THREE.MeshStandardMaterial({ color: 0x16181a }), false, 'roof');
  addBox(1.3, 0.72, 1.1, -7.2, 3.78, -3.5, metalMat, false, 'roof');
  addBox(0.35, 0.65, 0.35, 3.2, 3.74, -2.5, metalMat, false, 'roof');
  addBox(0.35, 0.65, 0.35, 5.5, 3.74, 1.5, metalMat, false, 'roof');

  // --- OUTER WALLS ---
  // West & East outer walls
  addBox(0.25, 3.2, 12, -10, 1.6, 0, wallMat);
  addBox(0.25, 3.2, 12, 8, 1.6, 0, wallMat);

  // South / Front Wall (z = 6) with Front Door at x: 1.5..3.5
  addBox(11.5, 3.2, 0.25, -4.25, 1.6, 6, wallMat);
  addBox(4.5, 3.2, 0.25, 5.75, 1.6, 6, wallMat);
  addBox(2.0, 0.8, 0.25, 2.5, 2.8, 6, wallMat, false);
  addBox(2.6, 1.8, 0.06, -0.3, 1.5, 6, glassMat, false);
  addBox(2.6, 1.8, 0.06, 5.6, 1.5, 6, glassMat, false);

  // Storefront Sign above Front Door
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.2, 0.2),
    new THREE.MeshStandardMaterial({ map: tex.sign, emissive: 0x442a0a, emissiveIntensity: 0.7 })
  );
  signMesh.position.set(2.5, 3.85, 6.15);
  scene.add(signMesh);

  // North / Back Wall (z = -6): Restroom Door (x: 2.2..3.4) & Back Door to Dumpster (x: 5.5..7.1)
  addBox(12.2, 3.2, 0.25, -3.9, 1.6, -6, wallMat);
  addBox(2.1, 3.2, 0.25, 4.45, 1.6, -6, wallMat);
  addBox(0.9, 3.2, 0.25, 7.55, 1.6, -6, wallMat);
  addBox(1.2, 0.8, 0.25, 2.8, 2.8, -6, wallMat, false);
  addBox(1.6, 0.8, 0.25, 6.3, 2.8, -6, wallMat, false);

  // Restroom Alcove Walls
  addBox(0.2, 3.2, 2.4, 1.6, 1.6, -7.2, bathMat);
  addBox(0.2, 3.2, 2.4, 4.0, 1.6, -7.2, bathMat);
  addBox(2.6, 3.2, 0.2, 2.8, 1.6, -8.4, bathMat);
  const toiletMesh = createToilet();
  toiletMesh.position.set(2.1, 0, -7.8);
  scene.add(toiletMesh);
  colliders.push({ minX: 1.82, maxX: 2.38, minZ: -8.1, maxZ: -7.5, tag: 'toilet' });

  // --- LEFT WING: WALK-IN FREEZER (NW) & AUTOPSY LAB (SW) ---
  // Partition wall at x = -4, z: -6..6
  // Walk-In Freezer doorway: z -4.2..-2.8 | Autopsy Lab doorway: z -0.2..1.2
  addBox(0.22, 3.2, 1.8, -4, 1.6, -5.1, wallMat);
  addBox(0.22, 3.2, 2.6, -4, 1.6, -1.5, wallMat);
  addBox(0.22, 3.2, 4.8, -4, 1.6, 3.6, wallMat);
  addBox(0.22, 0.8, 1.4, -4, 2.8, -3.5, wallMat, false);
  addBox(0.22, 0.8, 1.4, -4, 2.8, 0.5, wallMat, false);

  // Divider between Walk-In Freezer (z: -6..-1) and Autopsy Lab (z: -1..6)
  addBox(6.0, 3.2, 0.22, -7, 1.6, -1, frzMat);

  // Walk-In Freezer Pad & Visual Specimen Slots
  const freezerInteriorPad = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.12, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x4b6a7a, roughness: 0.4 })
  );
  freezerInteriorPad.position.set(-7.2, 0.06, -3.5);
  scene.add(freezerInteriorPad);

  const freezerVisuals = [];
  for (let i = 0; i < 3; i++) {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.35, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x2c4b5e, roughness: 0.7 })
    );
    bag.position.set(-8.1 + i * 0.9, 0.25, -3.5);
    bag.visible = false;
    scene.add(bag);
    freezerVisuals.push(bag);
  }

  // Autopsy Lab Table (South-West room, ready for Day 7+)
  const autopsyTable = createAutopsyTable();
  autopsyTable.position.set(-7.2, 0, 2.5);
  scene.add(autopsyTable);
  colliders.push({ minX: -8.3, maxX: -6.1, minZ: 2.0, maxZ: 3.0, tag: 'autopsy_table' });

  // Armory Wardrobe (North-West corner of main store, unlocked Day 8+)
  const wardrobeMesh = addBox(1.3, 2.0, 0.7, -3.1, 1.0, -5.3, new THREE.MeshStandardMaterial({ color: 0x2c3438, metalness: 0.6, roughness: 0.4 }), true, 'wardrobe');
  wardrobeMesh.visible = false;

  // --- MAIN STORE COUNTER & CASHIER AREA ---
  // Vertical N-S Counter island: x -1.4..-0.2, z 0.5..5.6
  addBox(1.2, 1.0, 5.1, -0.8, 0.5, 3.05, woodMat, true, 'counter');

  // Register on south end of counter
  const registerMesh = createCashRegister();
  registerMesh.position.set(-0.8, 1.0, 4.6);
  registerMesh.rotation.y = -Math.PI / 2;
  scene.add(registerMesh);

  // Floating amber beacon above Register when customer is waiting
  const registerBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb454 })
  );
  registerBeacon.position.set(-0.8, 1.9, 4.6);
  registerBeacon.visible = false;
  scene.add(registerBeacon);

  // Cleaner Cash Drop Tray & Cash Stack on north half of counter (separate from south checkout belt)
  const cashTray = addBox(0.55, 0.02, 0.45, -0.8, 1.01, 1.65, new THREE.MeshStandardMaterial({ color: 0x1b3022, roughness: 0.7, metalness: 0.25 }), false, 'cash_tray');
  cashTray.userData.isTray = true;
  const cashStackMesh = createCashStack();
  cashStackMesh.position.set(-0.8, 1.01, 1.65);
  cashStackMesh.visible = false;
  scene.add(cashStackMesh);

  const cashBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: 0x55e07a })
  );
  cashBeacon.position.set(-0.8, 1.55, 1.65);
  cashBeacon.visible = false;
  scene.add(cashBeacon);

  // Specimen Bags (under counter, cashier side -X)
  const bagStackMesh = createBagDispenser();
  bagStackMesh.position.set(-1.42, 0.52, 3.3);
  bagStackMesh.rotation.y = -Math.PI / 2;
  scene.add(bagStackMesh);

  // Mini Fridge (under counter, cashier side -X)
  const miniFridgeMesh = createMiniFridge();
  miniFridgeMesh.position.set(-1.42, 0.0, 1.8);
  miniFridgeMesh.rotation.y = -Math.PI / 2;
  scene.add(miniFridgeMesh);

  // Store Phone mounted on front-left interior wall
  const phoneMesh = createWallPhone();
  phoneMesh.position.set(-2.8, 1.4, 5.82);
  phoneMesh.rotation.y = Math.PI;
  scene.add(phoneMesh);

  // Wall Gun Rack mounted on partition wall behind counter (facing +X)
  const gunRackMesh = createGunRack();
  gunRackMesh.position.set(-3.84, 1.48, 3.2);
  gunRackMesh.rotation.y = Math.PI / 2;
  scene.add(gunRackMesh);

  // --- 3 HORIZONTAL AISLES (East-West on right side) ---
  addBox(5.2, 1.7, 0.85, 4.8, 0.85, 2.6, shelfMat, true, 'shelf');
  addBox(5.2, 1.7, 0.85, 4.8, 0.85, 0.0, shelfMat, true, 'shelf');
  addBox(5.2, 1.7, 0.85, 4.8, 0.85, -2.6, shelfMat, true, 'shelf');

  // --- TRASH CAN (Top-Center) & BACK DUMPSTER (Top-Right exterior) ---
  const trashBinMesh = createTrashCan();
  trashBinMesh.position.set(-0.8, 0.0, -5.2);
  scene.add(trashBinMesh);
  colliders.push({ minX: -1.1, maxX: -0.5, minZ: -5.5, maxZ: -4.9, tag: 'trash' });

  const dumpsterMesh = createDumpster();
  dumpsterMesh.position.set(6.3, 0.0, -8.8);
  scene.add(dumpsterMesh);
  colliders.push({ minX: 5.2, maxX: 7.4, minZ: -9.45, maxZ: -8.15, tag: 'dumpster' });

  // MC's '90s Car outside
  const carGroup = new THREE.Group();
  const carBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.8, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x6b2d26, roughness: 0.6 })
  );
  carBody.position.y = 0.6;
  const carCab = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.65, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x592520, roughness: 0.6 })
  );
  carCab.position.set(0, 1.25, -0.2);
  carGroup.add(carBody, carCab);
  carGroup.position.set(-4.5, 0, 13.0);
  scene.add(carGroup);
  colliders.push({ minX: -5.6, maxX: -3.4, minZ: 10.8, maxZ: 15.2, tag: 'car' });

  // Drivable Honda Civic (Day 9+)
  const civicGroup = new THREE.Group();
  const civicBodyMat = new THREE.MeshStandardMaterial({ color: 0x4b5c6b, roughness: 0.7 });
  const civicBody = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 3.9), civicBodyMat);
  civicBody.position.y = 0.55;
  const civicCab = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.6, 1.85), civicBodyMat);
  civicCab.position.set(0, 1.2, -0.15);
  civicGroup.add(civicBody, civicCab);
  civicGroup.position.set(6.2, 0, 12.5);
  civicGroup.visible = false;
  scene.add(civicGroup);

  // Winding Desert Generator Trail (z = 16..56) & Obstacles
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 0.9 });
  const trailPoles = [
    [4.5, 16],
    [8.2, 23],
    [5.4, 31],
    [-1.8, 39],
    [-4.5, 47],
    [0.2, 53],
  ];
  for (const [px, pz] of trailPoles) {
    addBox(0.22, 3.4, 0.22, px, 1.7, pz, poleMat, true, 'pole');
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc066 })
    );
    bulb.position.set(px, 3.25, pz);
    scene.add(bulb);
    const poleLight = new THREE.PointLight(0xffb454, 2.2, 16);
    poleLight.position.set(px, 3.0, pz);
    scene.add(poleLight);
  }

  // Atmospheric desert boulders, rusted drums, and cacti along the winding trail
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b5842, roughness: 0.96 });
  for (const [rx, rz, r] of [[1.5, 22, 1.1], [9.5, 28, 1.4], [1.2, 34, 1.2], [-6.2, 42, 1.5], [3.8, 45, 1.3], [-3.2, 52, 1.0]]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    rock.position.set(rx, r * 0.45, rz);
    rock.scale.set(1.2, 0.75, 1.0);
    rock.rotation.y = rx;
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
    colliders.push({ minX: rx - r * 0.85, maxX: rx + r * 0.85, minZ: rz - r * 0.85, maxZ: rz + r * 0.85, tag: 'rock' });
  }
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x6e3422, roughness: 0.8 });
  for (const [dx, dz] of [[6.4, 19], [-0.4, 28], [-2.8, 43], [4.2, 50]]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.95, 8), drumMat);
    drum.position.set(dx, 0.48, dz);
    drum.castShadow = true;
    drum.receiveShadow = true;
    scene.add(drum);
    colliders.push({ minX: dx - 0.45, maxX: dx + 0.45, minZ: dz - 0.45, maxZ: dz + 0.45, tag: 'drum' });
  }
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x2f5232, roughness: 0.9 });
  for (const [cx, cz] of [[-5.0, 26], [11.0, 35], [-8.0, 49], [7.5, 53]]) {
    addBox(0.28, 2.1, 0.28, cx, 1.05, cz, cactusMat, true, 'cactus');
    addBox(0.65, 0.22, 0.22, cx + 0.25, 1.35, cz, cactusMat, false);
  }

  const generatorMesh = createGenerator();
  generatorMesh.position.set(2.5, 0, 56);
  scene.add(generatorMesh);
  colliders.push({ minX: 1.5, maxX: 3.5, minZ: 55.2, maxZ: 56.8, tag: 'generator' });
  const genIndicatorMat = generatorMesh.userData.indicatorMat;
  const genLight = new THREE.PointLight(0x58b970, 3.2, 24);
  genLight.position.set(2.5, 2.2, 56);
  scene.add(genLight);

  // Old Warehouse (Day 9 North-East Road, z = -58)
  addBox(9, 4.5, 7, 6.5, 2.25, -58, new THREE.MeshStandardMaterial({ color: 0x3b3d3a, roughness: 0.9 }), true, 'warehouse');
  const warehouseDropMesh = addBox(1.2, 1.0, 1.2, 6.5, 0.5, -53.2, new THREE.MeshStandardMaterial({ color: 0xe6a23c, emissive: 0x422b08 }), true, 'warehouse_drop');
  warehouseDropMesh.visible = false;

  // Ceiling Vents (3 vents)
  const vents = [];
  const ventPositions = [
    new THREE.Vector3(0.8, 3.16, 4.2),
    new THREE.Vector3(1.2, 3.16, 0.0),
    new THREE.Vector3(1.0, 3.16, -4.0),
  ];
  for (const vp of ventPositions) {
    const vMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshStandardMaterial({ map: tex.vent })
    );
    vMesh.rotation.x = Math.PI / 2;
    vMesh.position.copy(vp);
    scene.add(vMesh);
    vents.push(vMesh);
  }

  // Vent dust burst helper
  const dustParticles = [];
  function triggerVentDust(x, z) {
    for (let i = 0; i < 14; i++) {
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.06, 0.06),
        new THREE.MeshBasicMaterial({ color: 0xc2b8a3 })
      );
      p.position.set(x + (Math.random() - 0.5) * 0.7, 3.0 - Math.random() * 0.4, z + (Math.random() - 0.5) * 0.7);
      scene.add(p);
      dustParticles.push({ mesh: p, life: 1.5, vy: 1.2 + Math.random() * 0.8 });
    }
  }

  // Rain particles (for Day 6)
  let rainEnabled = false;
  const rainDrops = [];
  const rainGeo = new THREE.BoxGeometry(0.03, 0.45, 0.03);
  const rainMat = new THREE.MeshBasicMaterial({ color: 0x89a8b2, transparent: true, opacity: 0.45 });
  for (let i = 0; i < 65; i++) {
    const r = new THREE.Mesh(rainGeo, rainMat);
    r.position.set((Math.random() - 0.5) * 28, Math.random() * 8 + 1, 7 + Math.random() * 14);
    r.visible = false;
    scene.add(r);
    rainDrops.push(r);
  }

  function setRain(enabled) {
    rainEnabled = enabled;
    for (const r of rainDrops) r.visible = enabled;
  }

  let storePowerOn = true;
  let flickerCooldown = 12 + Math.random() * 14;
  let flickerRemaining = 0;
  let flickerStepTimer = 0;

  // --- LIGHTING & CEILING FIXTURES ---
  const ambient = new THREE.AmbientLight(0x1b272a, 0.42);
  scene.add(ambient);
  const moonLight = new THREE.HemisphereLight(0x29444c, 0x0c0e0e, 0.44);
  scene.add(moonLight);

  const storeLight1 = new THREE.PointLight(0xffd9a0, 1.95, 16);
  storeLight1.position.set(0.5, 2.9, 3.2);
  storeLight1.castShadow = true;
  storeLight1.shadow.mapSize.set(512, 512);
  storeLight1.shadow.bias = -0.003;

  const storeLight2 = new THREE.PointLight(0xb8e6d8, 1.65, 16);
  storeLight2.position.set(3.5, 2.9, -2.0);
  storeLight2.castShadow = true;
  storeLight2.shadow.mapSize.set(512, 512);
  storeLight2.shadow.bias = -0.003;

  const freezerLight = new THREE.PointLight(0x7cd4ff, 1.2, 10);
  freezerLight.position.set(-7.0, 2.8, -3.5);
  const autopsyLight = new THREE.PointLight(0xdbe8d8, 1.1, 10);
  autopsyLight.position.set(-7.0, 2.8, 2.5);
  const bathLight = new THREE.PointLight(0xbbe6d8, 0.85, 7);
  bathLight.position.set(2.8, 2.8, -7.2);
  const porchLight = new THREE.PointLight(0xffb454, 1.5, 16);
  porchLight.position.set(2.5, 3.1, 7.2);

  scene.add(storeLight1, storeLight2, freezerLight, autopsyLight, bathLight, porchLight);

  // 4 Ceiling Fluorescent Fixtures
  const tubeMats = [];
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x3b4042, metalness: 0.5, roughness: 0.5 });
  for (const [fx, fz] of [[0.5, 3.2], [3.5, -2.0], [4.8, 1.3], [-1.2, -2.2]]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.28), housingMat);
    housing.position.set(fx, 3.16, fz);
    scene.add(housing);
    const tMat = new THREE.MeshStandardMaterial({
      color: 0xeaf5dc,
      emissive: 0xdff2c8,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 0.14), tMat);
    tube.position.set(fx, 3.11, fz);
    scene.add(tube);
    tubeMats.push(tMat);
  }

  // Glowing Red Neon "OPEN" Sign in Front Right Window
  const neonMat = new THREE.MeshStandardMaterial({
    map: tex.neonOpen,
    emissive: 0xff2626,
    emissiveMap: tex.neonOpen,
    emissiveIntensity: 1.3,
    roughness: 0.3,
  });
  const neonSign = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.05), neonMat);
  neonSign.position.set(5.6, 2.0, 5.88);
  scene.add(neonSign);
  const neonLight = new THREE.PointLight(0xff2a2a, 0.7, 5);
  neonLight.position.set(5.6, 2.0, 5.4);
  scene.add(neonLight);

  // Dark Baseboard Trim along store perimeter walls for grounded contact shadows
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x141718, roughness: 0.9 });
  addBox(12.0, 0.14, 0.06, 2.0, 0.07, -5.85, trimMat, false, 'decor');
  addBox(0.06, 0.14, 11.7, 7.85, 0.07, 0.0, trimMat, false, 'decor');
  addBox(0.06, 0.14, 11.7, -3.86, 0.07, 0.0, trimMat, false, 'decor');

  // Volumetric Light Shafts through storefront windows & overhead fixtures
  const shaftTex = createLightShaftTexture();
  const winShaftMat = new THREE.MeshBasicMaterial({
    map: shaftTex,
    color: 0x8ad8e0,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const wx of [-0.3, 5.6]) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.6), winShaftMat);
    beam.position.set(wx, 1.45, 4.75);
    beam.rotation.x = -0.52;
    scene.add(beam);
  }
  const ceilShaftMat = new THREE.MeshBasicMaterial({
    map: shaftTex,
    color: 0xffe4b8,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const [cx, cz] of [[0.5, 3.2], [3.5, -2.0]]) {
    const cBeam = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.9), ceilShaftMat);
    cBeam.position.set(cx, 1.75, cz);
    scene.add(cBeam);
    const cBeamCross = cBeam.clone();
    cBeamCross.rotation.y = Math.PI / 2;
    scene.add(cBeamCross);
  }

  // Ambient Floating Dust Motes inside store
  const dustCount = 90;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = -3.5 + Math.random() * 11.0;
    dustPositions[i * 3 + 1] = 0.3 + Math.random() * 2.7;
    dustPositions[i * 3 + 2] = -5.5 + Math.random() * 11.0;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0xe6dcc8, size: 0.035, transparent: true, opacity: 0.38 })
  );
  scene.add(dustPoints);

  // --- TIER 2 ENVIRONMENTAL CLUTTER (non-blocking / flush) ---
  // Stacked plastic milk crates against back wall
  addBox(0.45, 0.38, 0.45, -2.0, 0.19, -5.5, new THREE.MeshStandardMaterial({ color: 0x264c73, roughness: 0.8 }), false);
  addBox(0.45, 0.38, 0.45, -2.0, 0.57, -5.5, new THREE.MeshStandardMaterial({ color: 0x732626, roughness: 0.8 }), false);
  // Yellow A-frame Wet Floor sign near restroom
  const wetSign = addBox(0.38, 0.62, 0.08, 1.8, 0.31, -5.3, new THREE.MeshStandardMaterial({ color: 0xd9b226, roughness: 0.6 }), false);
  wetSign.rotation.x = -0.18;
  // Floor grime/scuff decals
  const grimeMat = new THREE.MeshStandardMaterial({ map: tex.floorGrime, transparent: true, depthWrite: false, roughness: 1 });
  for (const [gx, gz] of [[1.2, 3.8], [3.6, 1.4], [2.4, -1.2], [0.2, -3.6], [4.5, -4.0], [-2.2, 2.2]]) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), grimeMat);
    g.rotation.x = -Math.PI / 2;
    g.position.set(gx, 0.006, gz);
    scene.add(g);
  }

  let teleportFlickerTimer = 0;
  let teleportFlickerStep = 0;

  function triggerTeleportFlicker(duration = 1.15) {
    teleportFlickerTimer = Math.max(teleportFlickerTimer, duration);
    teleportFlickerStep = 0;
  }

  function updateEffects(dt) {
    for (let i = dustParticles.length - 1; i >= 0; i--) {
      const dp = dustParticles[i];
      dp.life -= dt;
      dp.mesh.position.y -= dp.vy * dt;
      if (dp.life <= 0) {
        scene.remove(dp.mesh);
        dustParticles.splice(i, 1);
      }
    }
    // Drift ambient dust motes slowly
    const posAttr = dustGeo.getAttribute('position');
    for (let i = 0; i < dustCount; i++) {
      let y = posAttr.getY(i) + dt * 0.045;
      if (y > 3.05) y = 0.25;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;

    if (restockMarker.visible && restockMarker.userData.beacon) {
      restockMarker.userData.beacon.rotation.y += dt * 2.2;
      restockMarker.userData.beacon.position.y = 0.95 + Math.sin(performance.now() * 0.005) * 0.08;
    }

    if (rainEnabled) {
      for (const r of rainDrops) {
        r.position.y -= 14 * dt;
        if (r.position.y < 0.1) r.position.y = 8 + Math.random() * 2;
      }
    }
    if (teleportFlickerTimer > 0) {
      teleportFlickerTimer -= dt;
      teleportFlickerStep -= dt;
      if (teleportFlickerStep <= 0) {
        teleportFlickerStep = 0.04 + Math.random() * 0.07;
        const surge = Math.random() < 0.42;
        storeLight1.intensity = surge ? 1.8 + Math.random() * 0.7 : 0.02;
        storeLight2.intensity = surge ? 1.6 + Math.random() * 0.7 : 0.02;
        ambient.intensity = surge ? 0.52 : 0.08;
        autopsyLight.intensity = surge ? 1.4 : 0.02;
        bathLight.intensity = surge ? 1.0 : 0.02;
        for (const tm of tubeMats) tm.emissiveIntensity = surge ? 1.5 : 0.04;
      }
      if (teleportFlickerTimer <= 0) {
        setStorePower(storePowerOn);
      }
    } else if (storePowerOn) {
      if (flickerRemaining > 0) {
        flickerRemaining -= dt;
        flickerStepTimer -= dt;
        if (flickerStepTimer <= 0) {
          flickerStepTimer = 0.04 + Math.random() * 0.11;
          const i1 = Math.random() < 0.45 ? (0.1 + Math.random() * 0.35) : (1.3 + Math.random() * 0.55);
          const i2 = Math.random() < 0.45 ? (0.1 + Math.random() * 0.35) : (1.2 + Math.random() * 0.55);
          storeLight1.intensity = i1;
          storeLight2.intensity = i2;
          autopsyLight.intensity = Math.random() < 0.35 ? 0.25 : 1.1;
          bathLight.intensity = Math.random() < 0.35 ? 0.2 : 0.85;
          for (const tm of tubeMats) tm.emissiveIntensity = Math.random() < 0.45 ? 0.12 : 1.25;
        }
        if (flickerRemaining <= 0) {
          storeLight1.intensity = 1.85;
          storeLight2.intensity = 1.75;
          autopsyLight.intensity = 1.1;
          bathLight.intensity = 0.85;
          for (const tm of tubeMats) tm.emissiveIntensity = 1.2;
          flickerCooldown = 16 + Math.random() * 20;
        }
      } else {
        flickerCooldown -= dt;
        if (flickerCooldown <= 0) {
          flickerRemaining = 2.2 + Math.random() * 2.3;
          flickerStepTimer = 0;
        }
      }
    }
  }

  // Chore target markers
  const RESTOCK_SPOTS = [
    new THREE.Vector3(4.2, 0, 3.25),
    new THREE.Vector3(3.5, 0, 0.65),
    new THREE.Vector3(4.8, 0, -1.95),
  ];
  const restockMarker = createRestockProp();
  restockMarker.position.copy(RESTOCK_SPOTS[1]);
  restockMarker.visible = false;
  scene.add(restockMarker);

  function setRestockSpot(idx = 1) {
    const p = RESTOCK_SPOTS[idx % RESTOCK_SPOTS.length];
    restockMarker.position.copy(p);
  }

  const bathGrime = new THREE.Group();
  bathGrime.position.set(2.8, 0.02, -7.1);
  const bathSplat = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshStandardMaterial({ map: tex.bathMess, transparent: true, depthWrite: false, roughness: 0.35 })
  );
  bathSplat.rotation.x = -Math.PI / 2;
  bathGrime.add(bathSplat);
  const lumpMat = new THREE.MeshStandardMaterial({ color: 0x3b2c14, roughness: 0.7 });
  for (const [lx, lz, r] of [[-0.22, 0.15, 0.07], [0.18, -0.2, 0.06], [0.05, 0.28, 0.05]]) {
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), lumpMat);
    lump.position.set(lx, 0.03, lz);
    lump.scale.set(1.2, 0.55, 1.0);
    bathGrime.add(lump);
  }
  bathGrime.visible = false;
  scene.add(bathGrime);

  const bloodMess = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshStandardMaterial({ map: tex.mess, transparent: true })
  );
  bloodMess.rotation.x = -Math.PI / 2;
  bloodMess.position.set(0.8, 0.02, 4.2);
  bloodMess.visible = false;
  scene.add(bloodMess);

  function setStorePower(isOn) {
    storePowerOn = Boolean(isOn);
    flickerRemaining = 0;
    storeLight1.intensity = isOn ? 1.85 : 0;
    storeLight2.intensity = isOn ? 1.75 : 0;
    freezerLight.intensity = isOn ? 1.2 : 0.15;
    autopsyLight.intensity = isOn ? 1.1 : 0;
    bathLight.intensity = isOn ? 0.85 : 0;
    porchLight.intensity = isOn ? 1.5 : 0.2;
    neonLight.intensity = isOn ? 0.7 : 0;
    neonMat.emissiveIntensity = isOn ? 1.3 : 0.05;
    for (const tm of tubeMats) tm.emissiveIntensity = isOn ? 1.2 : 0;
    genIndicatorMat.color.setHex(isOn ? 0x58b970 : 0xff3b3b);
    genLight.color.setHex(isOn ? 0x58b970 : 0xff3b3b);
  }

  // --- 5 DOORS (FRONT AUTO-SLIDING + 4 HINGED DOORS) ---
  // 1. Front Auto-Open Sliding Glass Doors (x: 1.5..3.5, z = 6.0)
  const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x22272b, metalness: 0.5, roughness: 0.4 });
  const frontDoorL = new THREE.Group();
  const fGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.32, 0.06), glassMat);
  const fBarL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.09), doorFrameMat);
  fBarL.position.y = -1.1;
  const fTopL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.09), doorFrameMat);
  fTopL.position.y = 1.12;
  frontDoorL.add(fGlassL, fBarL, fTopL);
  frontDoorL.position.set(2.0, 1.2, 6.0);
  scene.add(frontDoorL);

  const frontDoorR = new THREE.Group();
  const fGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.32, 0.06), glassMat);
  const fBarR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.09), doorFrameMat);
  fBarR.position.y = -1.1;
  const fTopR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.09), doorFrameMat);
  fTopR.position.y = 1.12;
  frontDoorR.add(fGlassR, fBarR, fTopR);
  frontDoorR.position.set(3.0, 1.2, 6.0);
  scene.add(frontDoorR);

  const frontDoorCollider = { minX: 1.5, maxX: 3.5, minZ: 5.85, maxZ: 6.15, tag: 'front_door', disabled: false };
  colliders.push(frontDoorCollider);
  let frontSlideOpen = 0;
  let frontSlideSounded = false;

  // Helper for hinged doors
  const hingedDoors = [];
  function createHingedDoor({ id, pivotX, pivotZ, width, axis, openAngle, mat, label, minDay = 1, autoForCleaner = false, autoForCustomer = false, requiresFreezerUnlock = false }) {
    const pivot = new THREE.Group();
    pivot.position.set(pivotX, 1.2, pivotZ);
    const panel = new THREE.Mesh(
      axis === 'z' ? new THREE.BoxGeometry(0.1, 2.36, width) : new THREE.BoxGeometry(width, 2.36, 0.1),
      mat
    );
    if (axis === 'z') panel.position.z = width / 2;
    else panel.position.x = width / 2;

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.24, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xb8c0c4, metalness: 0.8, roughness: 0.25 })
    );
    if (axis === 'z') handle.position.set(0, -0.1, width - 0.18);
    else handle.position.set(width - 0.18, -0.1, 0);

    pivot.add(panel, handle);
    scene.add(pivot);

    const collider = axis === 'z'
      ? { minX: pivotX - 0.12, maxX: pivotX + 0.12, minZ: pivotZ, maxZ: pivotZ + width, tag: id, disabled: false }
      : { minX: pivotX, maxX: pivotX + width, minZ: pivotZ - 0.12, maxZ: pivotZ + 0.12, tag: id, disabled: false };
    colliders.push(collider);

    const doorObj = {
      id,
      pivot,
      panel,
      collider,
      openAngle,
      isOpen: false,
      openAmount: 0,
      minDay,
      autoForCleaner,
      autoForCustomer,
      requiresFreezerUnlock,
      freezerUnlocked: true,
      worldPos: new THREE.Vector3(
        axis === 'z' ? pivotX : pivotX + width / 2,
        1.2,
        axis === 'z' ? pivotZ + width / 2 : pivotZ
      ),
    };
    hingedDoors.push(doorObj);

    interactables.push({
      id: `door_${id}`,
      mesh: panel,
      label,
      range: 3.0,
      enabled: true,
      onInteract: () => {
        if (doorObj.requiresFreezerUnlock && !doorObj.freezerUnlocked) {
          sound.doorLocked();
          if (onWorldMsg) onWorldMsg('Locked.');
          return;
        }
        if (doorObj.currentDay && doorObj.currentDay < doorObj.minDay) {
          sound.doorLocked();
          if (onWorldMsg) onWorldMsg('Locked.');
          return;
        }
        doorObj.isOpen = !doorObj.isOpen;
        sound.doorCreak();
      },
    });
    return doorObj;
  }

  // 2. Walk-In Freezer Door (x = -4.0, z: -4.2..-2.8, locked until Cleaner opens it)
  const freezerDoorObj = createHingedDoor({
    id: 'freezer_door',
    pivotX: -4.0,
    pivotZ: -4.2,
    width: 1.4,
    axis: 'z',
    openAngle: Math.PI * 0.52,
    mat: frzMat,
    label: '[E] Open/Close Freezer Door',
    autoForCleaner: true,
    requiresFreezerUnlock: true,
  });

  function openFreezerDoor() {
    freezerDoorObj.freezerUnlocked = true;
    if (!freezerDoorObj.isOpen) {
      freezerDoorObj.isOpen = true;
      sound.doorCreak();
    }
  }

  // 3. Autopsy Lab Door (x = -4.0, z: -0.2..1.2, locked Days 1-6)
  createHingedDoor({
    id: 'autopsy_door',
    pivotX: -4.0,
    pivotZ: -0.2,
    width: 1.4,
    axis: 'z',
    openAngle: Math.PI * 0.52,
    mat: metalMat,
    label: '[E] Open/Close Autopsy Lab Door',
    minDay: 7,
  });

  // 4. Restroom Door (x: 2.2..3.4, z = -6.0)
  createHingedDoor({
    id: 'restroom_door',
    pivotX: 2.2,
    pivotZ: -6.0,
    width: 1.2,
    axis: 'x',
    openAngle: -Math.PI * 0.52,
    mat: woodMat,
    label: '[E] Open/Close Restroom Door',
    autoForCustomer: true,
  });

  // 5. Back Exit Door to Dumpster (x: 5.5..7.1, z = -6.0)
  createHingedDoor({
    id: 'back_door',
    pivotX: 5.5,
    pivotZ: -6.0,
    width: 1.6,
    axis: 'x',
    openAngle: -Math.PI * 0.52,
    mat: metalMat,
    label: '[E] Open/Close Back Door',
  });

  function updateDoors(dt, actors = [], currentDay = 1, freezerUnlocked = true) {
    // Front auto-open sliding doors
    let wantFrontOpen = false;
    for (const a of actors) {
      const p = a.pos || a;
      if (Math.hypot(p.x - 2.5, p.z - 6.0) < 3.0) {
        wantFrontOpen = true;
        break;
      }
    }
    if (wantFrontOpen && !frontSlideSounded) {
      frontSlideSounded = true;
      sound.doorSlide();
    } else if (!wantFrontOpen && frontSlideOpen < 0.05) {
      frontSlideSounded = false;
    }

    const targetSlide = wantFrontOpen ? 1 : 0;
    frontSlideOpen += (targetSlide - frontSlideOpen) * Math.min(1, dt * 7);
    frontDoorL.position.x = 2.0 - frontSlideOpen * 0.92;
    frontDoorR.position.x = 3.0 + frontSlideOpen * 0.92;
    frontDoorCollider.disabled = frontSlideOpen > 0.35;

    // Hinged doors
    for (const d of hingedDoors) {
      d.currentDay = currentDay;
      d.freezerUnlocked = freezerUnlocked;
      if (d.autoForCleaner && freezerUnlocked) {
        const cleanerNear = actors.some((a) => a.kind === 'cleaner' && Math.hypot(a.pos.x - d.worldPos.x, a.pos.z - d.worldPos.z) < 2.6);
        if (cleanerNear && !d.isOpen) {
          d.isOpen = true;
          sound.doorCreak();
        }
      }
      if (d.autoForCustomer) {
        const custNear = actors.some((a) => a.kind === 'customer' && Math.hypot(a.pos.x - d.worldPos.x, a.pos.z - d.worldPos.z) < 2.4);
        if (custNear && !d.isOpen) {
          d.isOpen = true;
          sound.doorCreak();
        } else if (!custNear && d.isOpen) {
          const playerNear = actors.some((a) => a.kind === 'player' && Math.hypot(a.pos.x - d.worldPos.x, a.pos.z - d.worldPos.z) < 2.4);
          if (!playerNear) {
            d.isOpen = false;
            sound.doorCreak();
          }
        }
      }
      const target = d.isOpen ? 1 : 0;
      d.openAmount += (target - d.openAmount) * Math.min(1, dt * 6);
      d.pivot.rotation.y = d.openAmount * d.openAngle;
      d.collider.disabled = d.openAmount > 0.45;
    }
  }

  function registerInteractable(id, mesh, label, onInteract, range = 3.0) {
    interactables.push({ id, mesh, label, onInteract, range, enabled: true });
  }

  return {
    colliders,
    interactables,
    registerInteractable,
    triggerVentDust,
    setStorePower,
    triggerTeleportFlicker,
    setRain,
    setRestockSpot,
    openFreezerDoor,
    updateDoors,
    updateEffects,
    lights: [storeLight1, storeLight2, freezerLight, autopsyLight, bathLight, porchLight],
    meshes: {
      register: registerMesh,
      registerBeacon,
      cashStack: cashStackMesh,
      cashBeacon,
      phone: phoneMesh,
      gunRack: gunRackMesh,
      bagStack: bagStackMesh,
      miniFridge: miniFridgeMesh,
      trashBin: trashBinMesh,
      dumpster: dumpsterMesh,
      freezerPad: freezerInteriorPad,
      autopsyTable,
      wardrobe: wardrobeMesh,
      civic: civicGroup,
      civicBodyMat,
      generator: generatorMesh,
      warehouseDrop: warehouseDropMesh,
      restockMarker,
      bathGrime,
      bloodMess,
      vents,
      freezerVisuals,
    },
  };
}
