import * as THREE from 'three';
import { sound } from './audio.js';
import { createLightShaftTexture, createWallSignTexture } from './textures.js?v=12';

export const FACILITY_OFFSET_X = -140;
export const FACILITY_OFFSET_Z = 0;

export const FACILITY_ZONES = [
  { id: 'command', name: 'COMMAND ROOM', shortName: 'CMD ROOM', lx: 0, lz: 1, minX: -8, maxX: 8, minZ: -6, maxZ: 8 },
  { id: 'armory', name: 'ARMORY BAY', shortName: 'ARMORY', lx: 14, lz: 4, minX: 8, maxX: 20, minZ: 0, maxZ: 8 },
  { id: 'east_lab', name: 'EAST WING LAB', shortName: 'EAST LAB', lx: 16, lz: -7, minX: 8, maxX: 24, minZ: -14, maxZ: 0 },
  { id: 'containment', name: 'CONTAINMENT WING', shortName: 'CONTAINMENT', lx: -15, lz: -2, minX: -24, maxX: -8, minZ: -14, maxZ: 8 },
  { id: 'corridor', name: 'NORTH CORRIDOR', shortName: 'N CORRIDOR', lx: 0, lz: -10, minX: -8, maxX: 8, minZ: -14, maxZ: -6 },
  { id: 'warehouse_a', name: 'WAREHOUSE A (WEST)', shortName: 'WAREHOUSE A', lx: -17.5, lz: -25.0, minX: -46, maxX: 0, minZ: -42, maxZ: -14 },
  { id: 'warehouse_b', name: 'WAREHOUSE B (EAST)', shortName: 'WAREHOUSE B', lx: 17.5, lz: -25.0, minX: 0, maxX: 46, minZ: -42, maxZ: -14 },
  { id: 'parking', name: 'PARKING LOT & VAN', shortName: 'PARKING LOT', lx: 0, lz: 19, minX: -24, maxX: 24, minZ: 8, maxZ: 34 },
];

export const FACILITY_SIDE_ROOMS = [
  { id: 'wha_office', name: 'WH-A Storage Office', lx: -41, lz: -18, minX: -46, maxX: -36, minZ: -22, maxZ: -14, doorLx: -36, doorLz: -18 },
  { id: 'wha_vault', name: 'WH-A Cold Vault', lx: -41, lz: -38, minX: -46, maxX: -36, minZ: -42, maxZ: -34, doorLx: -36, doorLz: -38 },
  { id: 'whb_tools', name: 'WH-B Tool Room', lx: 41, lz: -18, minX: 36, maxX: 46, minZ: -22, maxZ: -14, doorLx: 36, doorLz: -18 },
  { id: 'whb_locker', name: 'WH-B Bio-Locker', lx: 41, lz: -38, minX: 36, maxX: 46, minZ: -42, maxZ: -34, doorLx: 36, doorLz: -38 },
];

export function getFacilityZoneAt(wx, wz) {
  const lx = wx - FACILITY_OFFSET_X;
  const lz = wz - FACILITY_OFFSET_Z;
  for (const z of FACILITY_ZONES) {
    if (lx >= z.minX && lx <= z.maxX && lz >= z.minZ && lz <= z.maxZ) return z;
  }
  return FACILITY_ZONES[7]; // default parking
}

export const FACILITY_NAV_NODES = {
  // Command Room
  cmd_center: { lx: 0, lz: 0.5, zone: 'command', links: ['cmd_south', 'cmd_west', 'cmd_east', 'cmd_north'] },
  cmd_south: { lx: 0, lz: 6.2, zone: 'command', links: ['cmd_center', 'cmd_east', 'door_blast'] },
  cmd_west: { lx: -5.5, lz: 0.5, zone: 'command', links: ['cmd_center', 'door_cmd_contain'] },
  cmd_east: { lx: 5.5, lz: 4.0, zone: 'command', links: ['cmd_center', 'cmd_south', 'door_cmd_armory'] },
  cmd_north: { lx: 0, lz: -4.0, zone: 'command', links: ['cmd_center', 'door_cmd_corr'] },
  // Parking Lot
  door_blast: { lx: 0, lz: 8.0, zone: 'parking', links: ['cmd_south', 'parking_north'] },
  parking_north: { lx: 0, lz: 11.5, zone: 'parking', links: ['door_blast', 'parking_center'] },
  parking_center: { lx: 0, lz: 19.0, zone: 'parking', links: ['parking_north'] },
  // North Corridor
  door_cmd_corr: { lx: 0, lz: -6.0, zone: 'corridor', links: ['cmd_north', 'corr_center'] },
  corr_center: { lx: 0, lz: -9.5, zone: 'corridor', links: ['door_cmd_corr', 'corr_west', 'corr_east'] },
  corr_west: { lx: -5.0, lz: -9.5, zone: 'corridor', links: ['corr_center', 'door_corr_contain', 'wh_door_a2'] },
  corr_east: { lx: 5.0, lz: -9.5, zone: 'corridor', links: ['corr_center', 'door_corr_lab', 'wh_door_b1'] },
  // Containment Wing
  door_cmd_contain: { lx: -8.0, lz: 0.0, zone: 'containment', links: ['cmd_west', 'contain_south'] },
  contain_south: { lx: -13.0, lz: 0.0, zone: 'containment', links: ['door_cmd_contain', 'contain_mid'] },
  contain_mid: { lx: -14.5, lz: -4.5, zone: 'containment', links: ['contain_south', 'contain_north'] },
  contain_north: { lx: -14.5, lz: -9.0, zone: 'containment', links: ['contain_mid', 'door_corr_contain', 'contain_wh'] },
  door_corr_contain: { lx: -8.0, lz: -9.0, zone: 'containment', links: ['corr_west', 'contain_north'] },
  contain_wh: { lx: -17.5, lz: -11.5, zone: 'containment', links: ['contain_north', 'wh_door_a1'] },
  // Armory Bay
  door_cmd_armory: { lx: 8.0, lz: 4.0, zone: 'armory', links: ['cmd_east', 'armory_center'] },
  armory_center: { lx: 13.5, lz: 4.0, zone: 'armory', links: ['door_cmd_armory', 'door_armory_lab'] },
  // East Wing Lab
  door_armory_lab: { lx: 14.0, lz: 0.0, zone: 'east_lab', links: ['armory_center', 'lab_south'] },
  lab_south: { lx: 14.0, lz: -3.5, zone: 'east_lab', links: ['door_armory_lab', 'lab_center'] },
  lab_center: { lx: 14.5, lz: -9.0, zone: 'east_lab', links: ['lab_south', 'door_corr_lab', 'lab_wh'] },
  door_corr_lab: { lx: 8.0, lz: -9.0, zone: 'east_lab', links: ['corr_east', 'lab_center'] },
  lab_wh: { lx: 17.5, lz: -11.5, zone: 'east_lab', links: ['lab_center', 'wh_door_b2'] },
  // Warehouse A (isolated from Warehouse B by lx = 0 solid wall)
  wh_door_a2: { lx: -5.0, lz: -14.0, zone: 'warehouse_a', links: ['corr_west', 'wha_east_entry'] },
  wh_door_a1: { lx: -17.5, lz: -14.0, zone: 'warehouse_a', links: ['contain_wh', 'wha_west_entry'] },
  wha_east_entry: { lx: -5.0, lz: -16.5, zone: 'warehouse_a', links: ['wh_door_a2', 'wha_west_entry', 'wha_east_lane'] },
  wha_west_entry: { lx: -17.5, lz: -16.5, zone: 'warehouse_a', links: ['wh_door_a1', 'wha_east_entry', 'wha_center'] },
  wha_east_lane: { lx: -5.0, lz: -23.0, zone: 'warehouse_a', links: ['wha_east_entry', 'wha_center'] },
  wha_center: { lx: -17.5, lz: -25.0, zone: 'warehouse_a', links: ['wha_west_entry', 'wha_east_lane', 'wha_mid_s'] },
  wha_mid_s: { lx: -15.5, lz: -31.5, zone: 'warehouse_a', links: ['wha_center', 'wha_deep'] },
  wha_deep: { lx: -22.5, lz: -38.5, zone: 'warehouse_a', links: ['wha_mid_s'] },
  // Warehouse B (isolated from Warehouse A by lx = 0 solid wall)
  wh_door_b1: { lx: 5.0, lz: -14.0, zone: 'warehouse_b', links: ['corr_east', 'whb_west_entry'] },
  wh_door_b2: { lx: 17.5, lz: -14.0, zone: 'warehouse_b', links: ['lab_wh', 'whb_east_entry'] },
  whb_west_entry: { lx: 5.0, lz: -16.5, zone: 'warehouse_b', links: ['wh_door_b1', 'whb_east_entry', 'whb_west_lane'] },
  whb_east_entry: { lx: 17.5, lz: -16.5, zone: 'warehouse_b', links: ['wh_door_b2', 'whb_west_entry', 'whb_center'] },
  whb_west_lane: { lx: 5.0, lz: -23.0, zone: 'warehouse_b', links: ['whb_west_entry', 'whb_center'] },
  whb_center: { lx: 17.5, lz: -25.0, zone: 'warehouse_b', links: ['whb_east_entry', 'whb_west_lane', 'whb_mid_s'] },
  whb_mid_s: { lx: 15.5, lz: -31.5, zone: 'warehouse_b', links: ['whb_center', 'whb_deep'] },
  whb_deep: { lx: 22.5, lz: -38.5, zone: 'warehouse_b', links: ['whb_mid_s'] },
};

export function findFacilityPath(startWx, startWz, endWx, endWz) {
  const startZone = getFacilityZoneAt(startWx, startWz);
  const endZone = getFacilityZoneAt(endWx, endWz);
  if (startZone.id === endZone.id && Math.hypot(endWx - startWx, endWz - startWz) < 6.0) {
    return [new THREE.Vector3(endWx, 0, endWz)];
  }
  const sLx = startWx - FACILITY_OFFSET_X;
  const sLz = startWz - FACILITY_OFFSET_Z;
  const eLx = endWx - FACILITY_OFFSET_X;
  const eLz = endWz - FACILITY_OFFSET_Z;
  const entries = Object.entries(FACILITY_NAV_NODES);

  const pickClosestNode = (lx, lz, zoneId) => {
    const zoneMatches = entries.filter(([, n]) => n.zone === zoneId);
    const pool = zoneMatches.length > 0 ? zoneMatches : entries;
    let bestId = pool[0][0];
    let bestD = Infinity;
    for (const [id, n] of pool) {
      const d = Math.hypot(n.lx - lx, n.lz - lz);
      if (d < bestD) {
        bestD = d;
        bestId = id;
      }
    }
    return bestId;
  };

  const startId = pickClosestNode(sLx, sLz, startZone.id);
  const endId = pickClosestNode(eLx, eLz, endZone.id);

  // Dijkstra shortest path by Euclidean distance
  const dist = {};
  const prev = {};
  const unvisited = new Set(Object.keys(FACILITY_NAV_NODES));
  for (const id of unvisited) dist[id] = Infinity;
  dist[startId] = 0;

  while (unvisited.size > 0) {
    let u = null;
    let minD = Infinity;
    for (const id of unvisited) {
      if (dist[id] < minD) {
        minD = dist[id];
        u = id;
      }
    }
    if (!u || u === endId || minD === Infinity) break;
    unvisited.delete(u);
    const uNode = FACILITY_NAV_NODES[u];
    for (const v of uNode.links) {
      if (!unvisited.has(v)) continue;
      const vNode = FACILITY_NAV_NODES[v];
      const alt = dist[u] + Math.hypot(vNode.lx - uNode.lx, vNode.lz - uNode.lz);
      if (alt < dist[v]) {
        dist[v] = alt;
        prev[v] = u;
      }
    }
  }

  const nodeIds = [];
  let cur = endId;
  while (cur) {
    nodeIds.unshift(cur);
    if (cur === startId) break;
    cur = prev[cur];
  }
  const waypoints = nodeIds.map((id) => {
    const n = FACILITY_NAV_NODES[id];
    return new THREE.Vector3(FACILITY_OFFSET_X + n.lx, 0, FACILITY_OFFSET_Z + n.lz);
  });
  waypoints.push(new THREE.Vector3(endWx, 0, endWz));
  return waypoints;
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

  // Warehouse A & B Floors & High Ceilings (lz: -42..-14 => 28m deep, lx: -46..46 => 92m wide — 3x larger)
  const whFloor = new THREE.Mesh(new THREE.PlaneGeometry(92, 28), floorMat);
  whFloor.rotation.x = -Math.PI / 2;
  whFloor.position.set(FACILITY_OFFSET_X, 0, FACILITY_OFFSET_Z - 28);
  whFloor.receiveShadow = true;
  group.add(whFloor);

  const whCeil = new THREE.Mesh(new THREE.PlaneGeometry(92, 28), ceilMat);
  whCeil.rotation.x = Math.PI / 2;
  whCeil.position.set(FACILITY_OFFSET_X, 5.4, FACILITY_OFFSET_Z - 28);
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
    new THREE.PlaneGeometry(130, 120),
    new THREE.MeshStandardMaterial({ map: tex.sand, color: 0x5c4e3b, roughness: 1 })
  );
  outerSand.rotation.x = -Math.PI / 2;
  outerSand.position.set(FACILITY_OFFSET_X, -0.03, FACILITY_OFFSET_Z - 2);
  group.add(outerSand);

  // --- OUTER & WING WALLS ---
  // South exterior wall (lz = 8) with wide Blast Doorway (lx: -2.5..2.5)
  addPart(21.5, 4.0, 0.4, -13.25, 2.0, 8, wallMat); // -24 .. -2.5
  addPart(17.5, 4.0, 0.4, 11.25, 2.0, 8, wallMat);  // 2.5 .. 20
  addPart(5.0, 1.0, 0.4, 0, 3.5, 8, steelMat, false);
  addPart(5.2, 0.16, 0.46, 0, 2.95, 8, hazardMat, false);

  // Solid opaque manual-open sliding doors (never see-through, never auto-open)
  const doorPanelMat = new THREE.MeshStandardMaterial({ color: 0x384248, metalness: 0.65, roughness: 0.45 });
  const doorTrimMat = new THREE.MeshStandardMaterial({ color: 0x1b2124, metalness: 0.5, roughness: 0.5 });
  const slidingDoors = [];
  let onDoorOpenedCb = null;

  function addManualSlidingDoor({ id, lx, lz, width = 4.0, height = 2.9, rotY = 0, labelName = 'Doors', roomId = null, autoCloseSec = 3.0 }) {
    const dg = new THREE.Group();
    dg.position.set(FACILITY_OFFSET_X + lx, 0, FACILITY_OFFSET_Z + lz);
    dg.rotation.y = rotY;
    group.add(dg);

    const halfW = width / 2 + 0.02;
    const dLeft = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, 0.24), doorPanelMat);
    dLeft.position.set(-halfW / 2, height / 2, 0);
    const lStripe = new THREE.Mesh(new THREE.BoxGeometry(halfW - 0.16, 0.14, 0.27), hazardMat);
    lStripe.position.set(0, -0.35, 0);
    const lFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, height - 0.04, 0.27), doorTrimMat);
    lFrame.position.set(halfW / 2 - 0.06, 0, 0);
    dLeft.add(lStripe, lFrame);
    dLeft.castShadow = true;
    dLeft.receiveShadow = true;

    const dRight = new THREE.Mesh(new THREE.BoxGeometry(halfW, height, 0.24), doorPanelMat);
    dRight.position.set(halfW / 2, height / 2, 0);
    const rStripe = new THREE.Mesh(new THREE.BoxGeometry(halfW - 0.16, 0.14, 0.27), hazardMat);
    rStripe.position.set(0, -0.35, 0);
    const rFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, height - 0.04, 0.27), doorTrimMat);
    rFrame.position.set(-halfW / 2 + 0.06, 0, 0);
    dRight.add(rStripe, rFrame);
    dRight.castShadow = true;
    dRight.receiveShadow = true;

    dg.add(dLeft, dRight);

    const isRotated = Math.abs(Math.sin(rotY)) > 0.5;
    const colW = isRotated ? 0.45 : width;
    const colD = isRotated ? width : 0.45;
    const collider = {
      minX: FACILITY_OFFSET_X + lx - colW / 2,
      maxX: FACILITY_OFFSET_X + lx + colW / 2,
      minZ: FACILITY_OFFSET_Z + lz - colD / 2,
      maxZ: FACILITY_OFFSET_Z + lz + colD / 2,
      tag: 'facility_wall',
      disabled: false,
    };
    colliders.push(collider);

    const doorObj = {
      id,
      roomId,
      labelName,
      wx: FACILITY_OFFSET_X + lx,
      wz: FACILITY_OFFSET_Z + lz,
      dLeft,
      dRight,
      halfW,
      slideDist: halfW * 0.92,
      openAmt: 0,
      targetOpen: false,
      autoCloseSec,
      openTimer: 0,
      collider,
      interactable: null,
    };

    const intr = {
      id,
      mesh: dg,
      label: `[E] / [RMB] Open ${labelName}`,
      range: 4.0,
      enabled: true,
      onInteract: () => {
        const opening = !doorObj.targetOpen;
        setDoorOpen(doorObj, opening);
        sound.doorSlide();
        if (opening && roomId && onDoorOpenedCb) {
          onDoorOpenedCb(roomId);
        }
      },
    };
    doorObj.interactable = intr;
    interactables.push(intr);
    slidingDoors.push(doorObj);
    return doorObj;
  }

  function setDoorOpen(doorObj, open, instant = false) {
    doorObj.targetOpen = Boolean(open);
    doorObj.openTimer = doorObj.targetOpen ? doorObj.autoCloseSec : 0;
    doorObj.interactable.label = doorObj.targetOpen
      ? `[E] / [RMB] Close ${doorObj.labelName}`
      : `[E] / [RMB] Open ${doorObj.labelName}`;
    if (instant) {
      doorObj.openAmt = doorObj.targetOpen ? 1 : 0;
      doorObj.dLeft.position.x = -doorObj.halfW / 2 - doorObj.openAmt * doorObj.slideDist;
      doorObj.dRight.position.x = doorObj.halfW / 2 + doorObj.openAmt * doorObj.slideDist;
      doorObj.collider.disabled = doorObj.openAmt > 0.65;
    }
  }

  const blastDoorObj = addManualSlidingDoor({
    id: 'fac_blast_door',
    lx: 0,
    lz: 8,
    width: 5.0,
    height: 2.9,
    rotY: 0,
    labelName: 'Facility Blast Doors',
  });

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
  addManualSlidingDoor({ id: 'door_cmd_corridor', lx: 0, lz: -6, width: 4.4, height: 2.9, rotY: 0, labelName: 'North Corridor Door' });

  // Command Room <-> Containment Wing Wall (lx = -8, lz: -14..8)
  // Doorway 1 at lz: -2..2 (into Command Room), Doorway 2 at lz: -11..-7 (into North Corridor)
  addPart(0.35, 4.0, 6.0, -8, 2.0, 5.0, wallMat);   // 2..8
  addPart(0.35, 4.0, 5.0, -8, 2.0, -4.5, wallMat);  // -7..-2
  addPart(0.35, 4.0, 3.0, -8, 2.0, -12.5, wallMat); // -14..-11
  addPart(0.35, 1.1, 4.0, -8, 3.45, 0, steelMat, false);
  addPart(0.35, 1.1, 4.0, -8, 3.45, -9, steelMat, false);
  addManualSlidingDoor({ id: 'door_cmd_contain', lx: -8, lz: 0, width: 4.0, height: 2.9, rotY: Math.PI / 2, labelName: 'Containment Wing Door' });
  addManualSlidingDoor({ id: 'door_corr_contain', lx: -8, lz: -9, width: 4.0, height: 2.9, rotY: Math.PI / 2, labelName: 'West Containment Door' });

  // Command Room / North Corridor <-> Armory / East Lab Wall (lx = 8, lz: -14..8)
  // Doorway 1 at lz: 2..6 (Command <-> Armory), Doorway 2 at lz: -11..-7 (Corridor <-> East Lab)
  addPart(0.35, 4.0, 2.0, 8, 2.0, 7.0, wallMat);   // 6..8
  addPart(0.35, 4.0, 9.0, 8, 2.0, -2.5, wallMat);  // -7..2
  addPart(0.35, 4.0, 3.0, 8, 2.0, -12.5, wallMat); // -14..-11
  addPart(0.35, 1.1, 4.0, 8, 3.45, 4, steelMat, false);
  addPart(0.35, 1.1, 4.0, 8, 3.45, -9, steelMat, false);
  addManualSlidingDoor({ id: 'door_cmd_armory', lx: 8, lz: 4, width: 4.0, height: 2.9, rotY: Math.PI / 2, labelName: 'Armory Bay Door' });
  addManualSlidingDoor({ id: 'door_corr_lab', lx: 8, lz: -9, width: 4.0, height: 2.9, rotY: Math.PI / 2, labelName: 'East Wing Lab Door' });

  // Armory <-> East Lab divider (lz = 0, lx: 8..20) with doorway (lx: 12..16)
  addPart(4.0, 4.0, 0.35, 10, 2.0, 0, wallMat);
  addPart(4.0, 4.0, 0.35, 18, 2.0, 0, wallMat);
  addPart(4.0, 1.1, 0.35, 14, 3.45, 0, steelMat, false);
  addManualSlidingDoor({ id: 'door_armory_lab', lx: 14, lz: 0, width: 4.0, height: 2.9, rotY: 0, labelName: 'East Lab Door' });

  // Divider between North Complex and Warehouses (lz = -14, lx: -46..46)
  // Doorway A (Containment -> Warehouse A) at lx: -20..-15
  // Doorway B (North Corridor -> Warehouse A) at lx: -7..-3
  // Doorway C (North Corridor -> Warehouse B) at lx: 3..7
  // Doorway D (East Lab -> Warehouse B) at lx: 15..20
  addPart(26.0, 5.4, 0.4, -33.0, 2.7, -14, wallMat); // -46..-20
  addPart(8.0, 5.4, 0.4, -11.0, 2.7, -14, wallMat);  // -15..-7
  addPart(6.0, 5.4, 0.4, 0.0, 2.7, -14, wallMat);    // -3..3
  addPart(8.0, 5.4, 0.4, 11.0, 2.7, -14, wallMat);   // 7..15
  addPart(26.0, 5.4, 0.4, 33.0, 2.7, -14, wallMat);  // 20..46
  // Headers above warehouse entrance doors
  addPart(5.0, 2.4, 0.4, -17.5, 4.2, -14, steelMat, false);
  addPart(4.0, 2.4, 0.4, -5.0, 4.2, -14, steelMat, false);
  addPart(4.0, 2.4, 0.4, 5.0, 4.2, -14, steelMat, false);
  addPart(5.0, 2.4, 0.4, 17.5, 4.2, -14, steelMat, false);

  // Manual non-auto sliding doors for all 4 Warehouse entrances (auto-close after 3s)
  addManualSlidingDoor({ id: 'wh_door_a1', lx: -17.5, lz: -14, width: 5.0, height: 3.0, labelName: 'Warehouse A West Door', autoCloseSec: 3.0 });
  addManualSlidingDoor({ id: 'wh_door_a2', lx: -5.0, lz: -14, width: 4.0, height: 3.0, labelName: 'Warehouse A Door', autoCloseSec: 3.0 });
  addManualSlidingDoor({ id: 'wh_door_b1', lx: 5.0, lz: -14, width: 4.0, height: 3.0, labelName: 'Warehouse B Door', autoCloseSec: 3.0 });
  addManualSlidingDoor({ id: 'wh_door_b2', lx: 17.5, lz: -14, width: 5.0, height: 3.0, labelName: 'Warehouse B East Door', autoCloseSec: 3.0 });

  // Warehouse Outer Walls (lz = -42, lx = -46, lx = 46) & HARD solid divider wall at lx = 0 (no pass-through!)
  addPart(92.4, 5.4, 0.4, 0, 2.7, -42, wallMat);
  addPart(0.4, 5.4, 28.4, -46, 2.7, -28, wallMat);
  addPart(0.4, 5.4, 28.4, 46, 2.7, -28, wallMat);
  addPart(0.5, 5.4, 28.4, 0, 2.7, -28, wallMat); // Hard wall separating Warehouse A and B

  // 4 Small Enclosed Side Rooms off the Warehouses (with manual sliding doors to investigate)
  // WH-A South Side Room (wha_office: lx -46..-36, lz -22..-14, door at lx=-36, lz=-18)
  addPart(10.0, 4.0, 0.35, -41, 2.0, -22, wallMat);
  addPart(0.35, 4.0, 2.4, -36, 2.0, -15.2, wallMat);
  addPart(0.35, 4.0, 2.4, -36, 2.0, -20.8, wallMat);
  addPart(0.35, 1.1, 3.2, -36, 3.45, -18, steelMat, false);
  addManualSlidingDoor({ id: 'door_wha_office', lx: -36, lz: -18, width: 3.2, height: 2.9, rotY: Math.PI / 2, labelName: 'Storage Office Door', roomId: 'wha_office', autoCloseSec: 3.0 });

  // WH-A North Side Room (wha_vault: lx -46..-36, lz -42..-34, door at lx=-36, lz=-38)
  addPart(10.0, 4.0, 0.35, -41, 2.0, -34, wallMat);
  addPart(0.35, 4.0, 2.4, -36, 2.0, -35.2, wallMat);
  addPart(0.35, 4.0, 2.4, -36, 2.0, -40.8, wallMat);
  addPart(0.35, 1.1, 3.2, -36, 3.45, -38, steelMat, false);
  addManualSlidingDoor({ id: 'door_wha_vault', lx: -36, lz: -38, width: 3.2, height: 2.9, rotY: Math.PI / 2, labelName: 'Cold Vault Door', roomId: 'wha_vault', autoCloseSec: 3.0 });

  // WH-B South Side Room (whb_tools: lx 36..46, lz -22..-14, door at lx=36, lz=-18)
  addPart(10.0, 4.0, 0.35, 41, 2.0, -22, wallMat);
  addPart(0.35, 4.0, 2.4, 36, 2.0, -15.2, wallMat);
  addPart(0.35, 4.0, 2.4, 36, 2.0, -20.8, wallMat);
  addPart(0.35, 1.1, 3.2, 36, 3.45, -18, steelMat, false);
  addManualSlidingDoor({ id: 'door_whb_tools', lx: 36, lz: -18, width: 3.2, height: 2.9, rotY: Math.PI / 2, labelName: 'Tool Room Door', roomId: 'whb_tools', autoCloseSec: 3.0 });

  // WH-B North Side Room (whb_locker: lx 36..46, lz -42..-34, door at lx=36, lz=-38)
  addPart(10.0, 4.0, 0.35, 41, 2.0, -34, wallMat);
  addPart(0.35, 4.0, 2.4, 36, 2.0, -35.2, wallMat);
  addPart(0.35, 4.0, 2.4, 36, 2.0, -40.8, wallMat);
  addPart(0.35, 1.1, 3.2, 36, 3.45, -38, steelMat, false);
  addManualSlidingDoor({ id: 'door_whb_locker', lx: 36, lz: -38, width: 3.2, height: 2.9, rotY: Math.PI / 2, labelName: 'Bio-Locker Door', roomId: 'whb_locker', autoCloseSec: 3.0 });

  // Baseboard trim around Command Room & Corridor
  addPart(5.6, 0.14, 0.08, -5.1, 0.07, -5.8, baseMat, false);
  addPart(5.6, 0.14, 0.08, 5.1, 0.07, -5.8, baseMat, false);

  // Structural steel wall pilasters to break up long concrete wall runs
  for (const [px, pz, h] of [
    [-7.8, -4.5, 4.0], [-7.8, 5.0, 4.0], [7.8, -2.5, 4.0],
    [-23.75, -10, 4.0], [-23.75, 2, 4.0], [23.75, -11, 4.0], [23.75, -2, 4.0],
    [-28, -29.75, 5.2], [-18, -29.75, 5.2], [18, -29.75, 5.2], [28, -29.75, 5.2],
  ]) {
    addPart(0.32, h, 0.32, px, h / 2, pz, steelMat, false);
  }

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
    [-12, -22, 0xc8eef5, 4.2, 36],
    [-28, -28, 0xc8eef5, 4.2, 36],
    [-12, -35, 0xc8eef5, 4.0, 34],
    [12, -22, 0xc8eef5, 4.2, 36],
    [28, -28, 0xc8eef5, 4.2, 36],
    [12, -35, 0xc8eef5, 4.0, 34],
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

  // --- WAREHOUSE HEAVY EQUIPMENT, CONTAINERS & BOX CLUSTERS ---
  const containerMatA = new THREE.MeshStandardMaterial({ color: 0x2f434a, roughness: 0.72, metalness: 0.3 });
  const containerMatB = new THREE.MeshStandardMaterial({ color: 0x4f3b2c, roughness: 0.78 });
  for (const [cx, cz, w, h, d, mat] of [
    // Warehouse A large containers & machinery
    [-12, -24, 3.8, 2.9, 2.4, containerMatA],
    [-24, -22, 4.2, 3.1, 2.6, steelMat],
    [-26, -33, 4.6, 2.8, 2.6, containerMatB],
    [-12, -35, 3.6, 2.7, 2.4, steelMat],
    [-31, -26, 2.6, 3.2, 4.4, containerMatA],
    // Warehouse B large containers & machinery
    [12, -24, 3.8, 2.9, 2.4, containerMatB],
    [24, -22, 4.2, 3.1, 2.6, steelMat],
    [26, -33, 4.6, 2.8, 2.6, containerMatA],
    [12, -35, 3.6, 2.7, 2.4, steelMat],
    [31, -26, 2.6, 3.2, 4.4, containerMatB],
  ]) {
    addPart(w, h, d, cx, h / 2, cz, mat, true);
    addPart(w * 0.55, 0.14, d * 0.55, cx, h + 0.07, cz, hazardMat, false);
  }
  // Scattered stacked crate clusters for monster hiding cover
  for (const [cx, cz] of [
    [-7, -28], [-19, -29], [-18, -38], [-29, -18], [-7, -38],
    [7, -28], [19, -29], [18, -38], [29, -18], [7, -38],
  ]) {
    addPart(2.1, 1.8, 2.1, cx, 0.9, cz, crateMat, true);
    addPart(1.1, 1.1, 1.1, cx + 0.2, 2.35, cz - 0.1, crateMat, false);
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

    // Map local coords lx: -48..48 (96m) -> 0..w, lz: -44..36 (80m) -> 0..h
    const toX = (wx) => ((wx - FACILITY_OFFSET_X + 48) / 96) * w;
    const toY = (wz) => ((wz - FACILITY_OFFSET_Z + 44) / 80) * h;

    for (const z of FACILITY_ZONES) {
      const rx = ((z.minX + 48) / 96) * w;
      const ry = ((z.minZ + 44) / 80) * h;
      const rw = ((z.maxX - z.minX) / 96) * w;
      const rh = ((z.maxZ - z.minZ) / 80) * h;
      ctx.fillStyle = 'rgba(20, 42, 46, 0.55)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#2d5860';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.fillStyle = '#6da6b0';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(z.shortName, rx + rw / 2, ry + rh / 2 + 3);
    }

    for (const sr of FACILITY_SIDE_ROOMS) {
      const rx = ((sr.minX + 48) / 96) * w;
      const ry = ((sr.minZ + 44) / 80) * h;
      const rw = ((sr.maxX - sr.minX) / 96) * w;
      const rh = ((sr.maxZ - sr.minZ) / 80) * h;
      ctx.fillStyle = 'rgba(32, 50, 56, 0.72)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#e6a23c';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx, ry, rw, rh);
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
  let teleportFlickerTimer = 0;

  function triggerTeleportFlicker(duration = 1.2) {
    teleportFlickerTimer = Math.max(teleportFlickerTimer, duration);
  }

  function updateLighting(monsterActive, dt = 0.016) {
    if (teleportFlickerTimer > 0) {
      teleportFlickerTimer -= dt;
      flickerClock += dt;
      const surge = Math.sin(flickerClock * 42) > 0.25;
      facAmb.intensity = surge ? 0.75 : 0.03;
      facHemi.intensity = surge ? 0.5 : 0.04;
      yardLight.intensity = surge ? 2.4 : 0.08;
      for (let i = 0; i < facLights.length; i++) {
        const fl = facLights[i];
        const on = surge && (Math.sin(flickerClock * 29 + i * 2.1) > -0.2);
        const red = Math.sin(flickerClock * 17) > 0.4;
        fl.light.intensity = on ? fl.baseIntensity * 1.15 : 0.02;
        const col = on ? (red ? 0xff3333 : fl.baseColor) : 0x0c1012;
        fl.light.color.setHex(col);
        fl.tubeMat.color.setHex(col);
      }
      return;
    }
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

  function setBlastDoorOpen(open, instant = false) {
    setDoorOpen(blastDoorObj, open, instant);
    if (instant && !open) {
      for (const d of slidingDoors) {
        if (d !== blastDoorObj) setDoorOpen(d, false, true);
      }
    }
  }

  function setOnDoorOpened(fn) {
    onDoorOpenedCb = fn;
  }

  function updateDoors(dt = 0.016, troopers = []) {
    for (const d of slidingDoors) {
      if (troopers && troopers.length > 0) {
        const trooperNear = troopers.some(
          (t) => t.state !== 'dead' && Math.hypot(t.mesh.position.x - d.wx, t.mesh.position.z - d.wz) < 2.8
        );
        if (trooperNear) {
          if (!d.targetOpen) {
            setDoorOpen(d, true);
            sound.doorSlide();
            if (d.roomId && onDoorOpenedCb) {
              onDoorOpenedCb(d.roomId);
            }
          } else {
            d.openTimer = Math.max(d.openTimer, d.autoCloseSec);
          }
        }
      }
      if (d.targetOpen && d.autoCloseSec > 0 && d.openAmt > 0.75) {
        d.openTimer -= dt;
        if (d.openTimer <= 0) {
          setDoorOpen(d, false);
          sound.doorSlide();
        }
      }
      const target = d.targetOpen ? 1 : 0;
      if (Math.abs(d.openAmt - target) > 0.001) {
        d.openAmt += (target - d.openAmt) * Math.min(1, dt * 6.5);
        d.dLeft.position.x = -d.halfW / 2 - d.openAmt * d.slideDist;
        d.dRight.position.x = d.halfW / 2 + d.openAmt * d.slideDist;
        d.collider.disabled = d.openAmt > 0.65;
      }
    }
  }

  return {
    group,
    colliders,
    interactables,
    zones: FACILITY_ZONES,
    sideRooms: FACILITY_SIDE_ROOMS,
    updateTacMap,
    updateLighting,
    triggerTeleportFlicker,
    setBlastDoorOpen,
    setOnDoorOpened,
    updateDoors,
    spawnPos: new THREE.Vector3(FACILITY_OFFSET_X, 1.65, FACILITY_OFFSET_Z + 1.2),
  };
}
