import * as THREE from 'three';
import { sound } from './audio.js';
import { addCash, applyDamageToPlayer, createBaggedSpecimenItem, gameState } from './state.js';
import { COUNTER_ITEM_TYPES } from './props.js';
import { loadSpriteTexture, createCommandoSpriteTexture } from './textures.js?v=12';
import { FACILITY_OFFSET_X, FACILITY_OFFSET_Z, FACILITY_SIDE_ROOMS, FACILITY_ZONES, findFacilityPath, getFacilityZoneAt } from './facility.js?v=3';

export const USE_CUSTOMER_SPRITES = true;

const SPRITE_TEXTURES = {
  standard: loadSpriteTexture('assets/sprites/standard_mutant.png'),
  armored: loadSpriteTexture('assets/sprites/armored_mutant.png'),
  mimic: loadSpriteTexture('assets/sprites/mimic_customer.png'),
  mimicDisguise: loadSpriteTexture('assets/sprites/customer_balding.png', { mimicEyes: true }),
  flame: loadSpriteTexture('assets/sprites/standard_mutant.png', { tint: [1.4, 0.72, 0.35] }),
  minotaur: loadSpriteTexture('assets/sprites/armored_mutant.png', { tint: [0.88, 0.65, 0.65] }),
  silhouette: loadSpriteTexture('assets/sprites/standard_mutant.png', { silhouetteBlack: true }),
  cleaner: loadSpriteTexture('assets/sprites/cleaner.png'),
  downed: loadSpriteTexture('assets/sprites/downed_pile.png'),
  customerTrucker: loadSpriteTexture('assets/sprites/customer_trucker.png'),
  customerBalding: loadSpriteTexture('assets/sprites/customer_balding.png'),
  customerJacket: loadSpriteTexture('assets/sprites/customer_jacket.png'),
  customerTruckerBack: loadSpriteTexture('assets/sprites/customer_trucker.png'),
  customerBaldingBack: loadSpriteTexture('assets/sprites/customer_balding.png'),
  customerJacketBack: loadSpriteTexture('assets/sprites/customer_jacket.png'),
  cleanerBack: loadSpriteTexture('assets/sprites/cleaner.png'),
  commando: createCommandoSpriteTexture(false),
  commandoBack: createCommandoSpriteTexture(true),
};

const AMBUSH_SPOTS = [
  new THREE.Vector3(1.3, 0, 1.3),
  new THREE.Vector3(1.3, 0, -1.3),
  new THREE.Vector3(1.3, 0, -4.0),
  new THREE.Vector3(5.5, 0, 1.3),
  new THREE.Vector3(5.5, 0, -4.0),
  new THREE.Vector3(2.5, 0, 4.5),
  new THREE.Vector3(-2.4, 0, -0.4),
];

function makeBillboardGroup(tex, width, height) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.92,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  plane.position.y = height / 2;
  plane.frustumCulled = false;
  group.add(plane);
  return { group, plane };
}

function makeCharTex(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFaceTexture(skinHex, balding = false) {
  const base = `#${new THREE.Color(skinHex).getHexString()}`;
  return makeCharTex(64, 64, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 64, 64);
    // Hair/scalp shadow at top & back
    if (!balding) {
      ctx.fillStyle = '#241c16';
      ctx.fillRect(0, 0, 64, 14);
    }
    // Face centered at u=0.5 (x=32)
    // Shadowed eye sockets & pupils
    ctx.fillStyle = 'rgba(45, 28, 22, 0.45)';
    ctx.fillRect(21, 22, 9, 6);
    ctx.fillRect(34, 22, 9, 6);
    ctx.fillStyle = '#181412';
    ctx.fillRect(24, 24, 4, 3);
    ctx.fillRect(37, 24, 4, 3);
    // Eyebrows
    ctx.fillStyle = '#2d221b';
    ctx.fillRect(21, 20, 9, 2);
    ctx.fillRect(34, 20, 9, 2);
    // Nose shadow & mouth
    ctx.fillStyle = 'rgba(60, 35, 25, 0.35)';
    ctx.fillRect(30, 27, 4, 9);
    ctx.fillStyle = '#5c332c';
    ctx.fillRect(26, 40, 12, 3);
    // Subtle stubble / jaw grit
    ctx.fillStyle = 'rgba(30, 22, 18, 0.16)';
    ctx.fillRect(20, 42, 24, 14);
  });
}

function makeFlannelTexture(shirtColor) {
  const col = new THREE.Color(shirtColor);
  const base = `#${col.getHexString()}`;
  const dark = `#${col.clone().multiplyScalar(0.55).getHexString()}`;
  return makeCharTex(64, 64, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = dark;
    for (let i = 0; i < 64; i += 8) {
      ctx.fillRect(i, 0, 3, 64);
      ctx.fillRect(0, i, 64, 2);
    }
    // Shirt collar & button placket
    ctx.fillStyle = 'rgba(20, 20, 22, 0.45)';
    ctx.fillRect(30, 0, 4, 64);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    for (let i = 0; i < 60; i++) {
      ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 2);
    }
  });
}

function makeJeansTexture() {
  return makeCharTex(64, 64, (ctx) => {
    ctx.fillStyle = '#263140';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < 64; x += 3) {
      ctx.fillRect(x, 0, 1, 64);
    }
    ctx.fillStyle = 'rgba(20,16,12,0.22)';
    ctx.fillRect(0, 34, 64, 12);
  });
}

function makeHumanoid({ height = 1.75, shirtColor = 0x3b5998, skinColor = 0xd4aa87, balding = false }) {
  const group = new THREE.Group();
  const scale = height / 1.75;

  const torsoMat = new THREE.MeshStandardMaterial({ map: makeFlannelTexture(shirtColor), roughness: 0.85 });
  const jeansMat = new THREE.MeshStandardMaterial({ map: makeJeansTexture(), roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.8 });
  const faceMat = new THREE.MeshStandardMaterial({ map: makeFaceTexture(skinColor, balding), roughness: 0.82 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.85 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x261d17, roughness: 0.9 });

  const addMesh = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Articulated Leg Pivots at hip height (y = 0.82 * scale)
  const hipY = 0.82 * scale;
  function makeLeg(sideX) {
    const pivot = new THREE.Group();
    pivot.position.set(sideX, hipY, 0);
    // Thigh + shin tapered cylinder
    addMesh(pivot, new THREE.CylinderGeometry(0.095, 0.07, 0.72 * scale, 7), jeansMat, 0, -0.36 * scale, 0);
    // Work boot
    addMesh(pivot, new THREE.BoxGeometry(0.13, 0.11 * scale, 0.22), bootMat, 0, -0.76 * scale, 0.03);
    group.add(pivot);
    return pivot;
  }
  const legL = makeLeg(-0.11);
  const legR = makeLeg(0.11);

  // Pelvis / Hips + Belt
  addMesh(group, new THREE.CylinderGeometry(0.165, 0.17, 0.16 * scale, 7), jeansMat, 0, hipY + 0.04 * scale, 0);
  addMesh(group, new THREE.CylinderGeometry(0.172, 0.172, 0.045 * scale, 7), beltMat, 0, hipY + 0.11 * scale, 0);

  // Sculpted Torso (wider shoulders, narrower waist)
  const torso = addMesh(group, new THREE.CylinderGeometry(0.20, 0.165, 0.54 * scale, 7), torsoMat, 0, hipY + 0.39 * scale, 0);
  torso.scale.set(1.12, 1, 0.74);

  // Articulated Arm Pivots at shoulder height
  const shoulderY = hipY + 0.60 * scale;
  function makeArm(sideX) {
    const pivot = new THREE.Group();
    pivot.position.set(sideX, shoulderY, 0);
    // Sleeve
    addMesh(pivot, new THREE.CylinderGeometry(0.068, 0.052, 0.46 * scale, 6), torsoMat, 0, -0.23 * scale, 0);
    // Skin hand
    addMesh(pivot, new THREE.BoxGeometry(0.075, 0.10 * scale, 0.085), skinMat, 0, -0.50 * scale, 0.01);
    group.add(pivot);
    return pivot;
  }
  const armL = makeArm(-0.26);
  const armR = makeArm(0.26);

  // Head Pivot (neck + sculpted head + hair or trucker cap)
  const head = new THREE.Group();
  head.position.set(0, hipY + 0.67 * scale, 0);
  addMesh(head, new THREE.CylinderGeometry(0.065, 0.075, 0.10 * scale, 6), skinMat, 0, 0.04 * scale, 0);
  const skull = addMesh(head, new THREE.SphereGeometry(0.142, 8, 7), faceMat, 0, 0.18 * scale, 0, 0, -Math.PI / 2, 0);
  skull.scale.set(0.95, 1.08, 0.90);

  if (balding) {
    // Horseshoe hair rim around sides/back
    const rim = addMesh(head, new THREE.TorusGeometry(0.125, 0.025, 5, 8, Math.PI * 1.2), hairMat, 0, 0.17 * scale, -0.02, Math.PI / 2, 0, Math.PI * 0.9);
    rim.scale.set(0.95, 1.0, 1.0);
  } else if (Math.random() < 0.45) {
    // 1990s Trucker baseball cap
    const capMat = new THREE.MeshStandardMaterial({ color: Math.random() < 0.5 ? 0x6e2a24 : 0x263b54, roughness: 0.85 });
    const crown = addMesh(head, new THREE.SphereGeometry(0.145, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat, 0, 0.21 * scale, 0);
    crown.scale.set(0.96, 0.9, 1.02);
    addMesh(head, new THREE.BoxGeometry(0.21, 0.022, 0.14), capMat, 0, 0.22 * scale, 0.14, 0.12, 0, 0);
  } else {
    // Hair cap
    const hair = addMesh(head, new THREE.SphereGeometry(0.145, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 0.20 * scale, -0.01);
    hair.scale.set(0.96, 1.02, 0.98);
  }
  group.add(head);

  return { group, rig: { legL, legR, armL, armR, head, torso } };
}

export class EntityManager {
  constructor(
    scene,
    colliders,
    onSubtitle,
    onPlayerDeath,
    onDamageFlash,
    onCustomerKilled = null,
    onWitnessPanic = null,
    onMonsterKilledCustomer = null,
    onSpecimenBagged = null,
    onCustomerUsedBathroom = null,
    onCustomerUsedTrash = null
  ) {
    this.scene = scene;
    this.colliders = colliders || [];
    this.onSubtitle = onSubtitle;
    this.onPlayerDeath = onPlayerDeath;
    this.onDamageFlash = onDamageFlash;
    this.onCustomerKilled = onCustomerKilled;
    this.onWitnessPanic = onWitnessPanic;
    this.onMonsterKilledCustomer = onMonsterKilledCustomer;
    this.onSpecimenBagged = onSpecimenBagged;
    this.onCustomerUsedBathroom = onCustomerUsedBathroom;
    this.onCustomerUsedTrash = onCustomerUsedTrash;
    this.entities = [];
  }

  clear() {
    for (const e of this.entities) {
      this.scene.remove(e.mesh);
    }
    this.entities = [];
  }

  isEntityPosClear(x, z, radius = 0.35) {
    for (const c of this.colliders) {
      if (c.disabled) continue;
      if (c.tag === 'car' || c.tag === 'pole' || c.tag === 'generator' || c.tag === 'warehouse_drop') continue;
      const closestX = Math.max(c.minX, Math.min(x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < radius * radius) return false;
    }
    return true;
  }

  moveEntityWithCollision(ent, dx, dz, radius = 0.35) {
    const pos = ent.mesh.position;
    let moved = false;
    if (this.isEntityPosClear(pos.x + dx, pos.z, radius)) {
      pos.x += dx;
      moved = true;
    }
    if (this.isEntityPosClear(pos.x, pos.z + dz, radius)) {
      pos.z += dz;
      moved = true;
    }
    return moved;
  }

  snapToOpenFloor(pos, radius = 0.65) {
    if (this.isEntityPosClear(pos.x, pos.z, radius)) return;
    const indoors = pos.x >= -10 && pos.x <= 8 && pos.z >= -6 && pos.z <= 6;
    for (let r = 0.5; r <= 3.5; r += 0.5) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const nx = pos.x + Math.cos(ang) * r;
        const nz = pos.z + Math.sin(ang) * r;
        if (indoors && (nx < -9.2 || nx > 7.2 || nz < -5.2 || nz > 5.2)) continue;
        if (this.isEntityPosClear(nx, nz, radius)) {
          pos.x = nx;
          pos.z = nz;
          return;
        }
      }
    }
  }

  stepAlongWaypoints(ent, speed, dt, onDone) {
    if (!ent.waypoints || ent.waypoints.length === 0) {
      if (onDone) onDone();
      return;
    }
    const wp = ent.waypoints[0];
    if (wp.pause && wp.pause > 0) {
      wp.pause -= dt;
      return;
    }
    const target = wp.pos || wp;
    const dir = target.clone().sub(ent.mesh.position);
    dir.y = 0;
    if (dir.length() > 0.3) {
      dir.normalize();
      ent.facingX = dir.x;
      ent.facingZ = dir.z;
      const bypassCollision = ent.kind === 'mutant' && ent.state === 'active';
      if (bypassCollision) {
        ent.mesh.position.x += dir.x * speed * dt;
        ent.mesh.position.z += dir.z * speed * dt;
      } else {
        const moved = this.moveEntityWithCollision(ent, dir.x * speed * dt, dir.z * speed * dt, 0.28);
        if (!moved) {
          ent.wpStuckTimer = (ent.wpStuckTimer || 0) + dt;
          // Slide toward open central spine (x = 1.1) or advance past snagged waypoint
          const spineDir = ent.mesh.position.x > 1.1 ? -1 : 1;
          this.moveEntityWithCollision(ent, spineDir * speed * 0.7 * dt, 0, 0.26);
          if (ent.wpStuckTimer > 0.9) {
            ent.wpStuckTimer = 0;
            if (wp.onReach) wp.onReach();
            ent.waypoints.shift();
            if (ent.waypoints.length === 0 && onDone) onDone();
            return;
          }
        } else {
          ent.wpStuckTimer = 0;
        }
      }
      if (!ent.isBillboard) {
        ent.mesh.lookAt(target.x, ent.mesh.position.y, target.z);
      }
    } else {
      if (wp.onReach) wp.onReach();
      ent.waypoints.shift();
      if (ent.waypoints.length === 0 && onDone) onDone();
    }
  }

  spawnCleaner(waypoints, onArrived) {
    const { group, plane } = makeBillboardGroup(SPRITE_TEXTURES.cleaner, 2.25, 2.25);
    const carriedBag = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.5, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x263f4d, roughness: 0.8 })
    );
    carriedBag.position.set(0.5, 0.9, 0.15);
    carriedBag.visible = false;
    group.add(carriedBag);

    group.position.set(2.5, 0, 12.5);
    this.scene.add(group);
    const ent = {
      id: `cleaner_${Date.now()}`,
      kind: 'cleaner',
      isBillboard: true,
      standPlane: plane,
      frontTex: SPRITE_TEXTURES.cleaner,
      backTex: SPRITE_TEXTURES.cleanerBack,
      facingX: 0,
      facingZ: -1,
      mesh: group,
      carriedBag,
      waypoints: waypoints || [
        new THREE.Vector3(2.5, 0, 5.2),
        new THREE.Vector3(0.6, 0, 4.4),
      ],
      state: 'walking',
      onArrived,
      interactable: null,
    };
    this.entities.push(ent);
    return ent;
  }

  sendCleanerOut(cleaner, onCounterDrop = null, viaFreezerFirst = false) {
    cleaner.state = 'leaving';
    cleaner.pendingCashDrop = onCounterDrop;
    if (viaFreezerFirst) {
      cleaner.waypoints = [
        new THREE.Vector3(-3.2, 0, -3.5),
        { pos: new THREE.Vector3(0.8, 0, -3.5), pause: 0.4 },
        new THREE.Vector3(2.5, 0, 4.8),
        new THREE.Vector3(2.5, 0, 13.5),
      ];
    } else if (onCounterDrop) {
      cleaner.onCounterDrop = onCounterDrop;
      cleaner.waypoints = [
        new THREE.Vector3(-3.2, 0, -3.5),
        new THREE.Vector3(0.8, 0, -3.5),
        {
          pos: new THREE.Vector3(0.65, 0, 1.65),
          pause: 0.35,
          onReach: () => {
            if (cleaner.pendingCashDrop) {
              const fn = cleaner.pendingCashDrop;
              cleaner.pendingCashDrop = null;
              fn();
            }
          },
        },
        new THREE.Vector3(2.5, 0, 4.8),
        new THREE.Vector3(2.5, 0, 13.5),
      ];
    } else {
      cleaner.waypoints = [
        new THREE.Vector3(-3.2, 0, -3.5),
        new THREE.Vector3(0.8, 0, -3.5),
        new THREE.Vector3(2.5, 0, 4.8),
        new THREE.Vector3(2.5, 0, 13.5),
      ];
    }
  }

  getCorridorBrowseWaypoints(allowSpecialStops = true) {
    const corridors = [3.8, 1.3, -1.3, -4.0];
    for (let i = corridors.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [corridors[i], corridors[j]] = [corridors[j], corridors[i]];
    }
    const stopCount = 1 + Math.floor(Math.random() * 2);
    const picked = corridors.slice(0, stopCount);
    const wps = [
      { pos: new THREE.Vector3(2.5, 0, 5.0), pause: 0 },
      { pos: new THREE.Vector3(1.1, 0, 4.6), pause: 0 },
    ];
    for (const z of picked) {
      const aisleX = 3.0 + Math.random() * 3.3;
      const pause = 1.0 + Math.random() * 1.4;
      wps.push({ pos: new THREE.Vector3(1.1, 0, z), pause: 0 });
      wps.push({ pos: new THREE.Vector3(aisleX, 0, z), pause });
      wps.push({ pos: new THREE.Vector3(1.1, 0, z), pause: 0 });
    }
    if (allowSpecialStops && Math.random() < 0.45) {
      wps.push({ pos: new THREE.Vector3(1.1, 0, -4.6), pause: 0 });
      wps.push({ pos: new THREE.Vector3(2.8, 0, -4.8), pause: 0 });
      wps.push({
        pos: new THREE.Vector3(2.8, 0, -7.0),
        pause: 1.8,
        onReach: () => { if (this.onCustomerUsedBathroom) this.onCustomerUsedBathroom(); },
      });
      wps.push({ pos: new THREE.Vector3(2.8, 0, -4.8), pause: 0 });
      wps.push({ pos: new THREE.Vector3(1.1, 0, -4.6), pause: 0 });
    }
    if (allowSpecialStops && Math.random() < 0.5) {
      wps.push({ pos: new THREE.Vector3(1.1, 0, -4.4), pause: 0 });
      wps.push({
        pos: new THREE.Vector3(-0.8, 0, -4.3),
        pause: 0.9,
        onReach: () => { if (this.onCustomerUsedTrash) this.onCustomerUsedTrash(); },
      });
    }
    wps.push({ pos: new THREE.Vector3(1.1, 0, 4.4), pause: 0 });
    wps.push({ pos: new THREE.Vector3(0.55, 0, 4.6), pause: 0 });
    return wps;
  }

  spawnCustomer({ name = 'Customer', shirtColor = 0x3b6e8c, balding = false, onAtCounter = null }) {
    let mesh;
    let rig = null;
    let isBillboard = false;
    let standPlane = null;
    let frontTex = null;
    let backTex = null;

    if (USE_CUSTOMER_SPRITES) {
      const pairs = [
        [SPRITE_TEXTURES.customerTrucker, SPRITE_TEXTURES.customerTruckerBack],
        [SPRITE_TEXTURES.customerJacket, SPRITE_TEXTURES.customerJacketBack],
        [SPRITE_TEXTURES.customerBalding, SPRITE_TEXTURES.customerBaldingBack],
      ];
      const chosen = balding
        ? pairs[2]
        : pairs[Math.floor(Math.random() * pairs.length)];
      frontTex = chosen[0];
      backTex = chosen[1];
      const bb = makeBillboardGroup(frontTex, 1.98, 1.98);
      mesh = bb.group;
      standPlane = bb.plane;
      isBillboard = true;
    } else {
      const model = makeHumanoid({ height: 1.75, shirtColor, balding });
      mesh = model.group;
      rig = model.rig;
    }

    const itemCount = 1 + Math.floor(Math.random() * 4);
    const basketItems = Array.from({ length: itemCount }, () =>
      COUNTER_ITEM_TYPES[Math.floor(Math.random() * COUNTER_ITEM_TYPES.length)]
    );

    mesh.position.set(2.5, 0, 12.0);
    this.scene.add(mesh);

    const ent = {
      id: `cust_${Date.now()}_${Math.random()}`,
      kind: 'customer',
      name,
      balding,
      isWitness: true,
      hasFirearm: !(balding && name === 'Balding Man') && Math.random() < (1 / 3),
      fireCooldown: 0.6,
      basketItems,
      isBillboard,
      standPlane,
      frontTex,
      backTex,
      facingX: 0,
      facingZ: -1,
      mesh,
      rig,
      walkCycle: 0,
      waypoints: this.getCorridorBrowseWaypoints(),
      state: 'browsing',
      alive: true,
      onAtCounter,
      interactable: {
        id: `bag_cust_${Date.now()}_${Math.random()}`,
        mesh,
        label: '[E] Bag Witness (Needs Specimen Bag)',
        range: 2.8,
        enabled: false,
        onInteract: () => this.tryBagEntity(ent),
      },
    };
    this.entities.push(ent);
    return ent;
  }

  sendCustomerOut(cust) {
    cust.state = 'leaving';
    sound.playVoice('cust_leave', 1 / 3);
    cust.waypoints = [
      new THREE.Vector3(2.5, 0, 5.0),
      new THREE.Vector3(2.5, 0, 13.0),
    ];
  }

  spawnPeekMonster(x = 4.6, z = -3.45, onFinished = null) {
    const { group, plane } = makeBillboardGroup(SPRITE_TEXTURES.standard, 2.55, 2.55);
    group.position.set(x, -0.9, z);
    this.scene.add(group);
    const ent = {
      id: `peek_${Date.now()}`,
      kind: 'peek_monster',
      isBillboard: true,
      standPlane: plane,
      mesh: group,
      state: 'rise',
      timer: 0,
      onFinished,
    };
    this.entities.push(ent);
    return ent;
  }

  spawnSilhouette(mode = 'flee', x = 2.5, z = 54) {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      map: SPRITE_TEXTURES.silhouette,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 2.85), mat);
    plane.position.y = 1.425;
    plane.frustumCulled = false;
    group.add(plane);
    group.position.set(x, 0, z);
    this.scene.add(group);
    const ent = {
      id: `sil_${Date.now()}`,
      kind: 'silhouette',
      mode,
      isBillboard: true,
      mesh: group,
      state: 'idle',
      attackCooldown: 0.8,
    };
    this.entities.push(ent);
    return ent;
  }

  spawnMimicCustomer(onAtCounter) {
    const { group, plane } = makeBillboardGroup(SPRITE_TEXTURES.mimicDisguise, 2.02, 2.02);
    group.position.set(2.5, 0, 12.0);
    this.scene.add(group);
    const ent = {
      id: `mimic_${Date.now()}`,
      kind: 'mutant',
      variant: 'Mimic',
      isArmored: false,
      isMimic: true,
      mimicRevealed: false,
      isBillboard: true,
      standPlane: plane,
      animTime: 0,
      aiPhase: 'stalk',
      aiTimer: 2.0,
      mesh: group,
      waypoints: this.getCorridorBrowseWaypoints(),
      state: 'browsing',
      alive: true,
      tranqHits: 0,
      shotgunHits: 0,
      staggerTimer: 0,
      attackCooldown: 1.0,
      damage: 18,
      speed: 3.4,
      onAtCounter,
      onDowned: null,
      interactable: {
        id: `bag_mimic_${Date.now()}`,
        mesh: group,
        label: '[E] Bag Dead Mimic (Needs Specimen Bag)',
        range: 2.8,
        enabled: false,
        onInteract: () => this.tryBagEntity(ent),
      },
    };
    this.entities.push(ent);
    return ent;
  }

  spawnMutant({ variant = 'Standard', entryType = 'front_door', x = 0.8, z = 4.2, onDowned = null }) {
    const isArmored = variant === 'Armored';
    const isFireWeak = variant === 'FireWeak';
    const isVentLurker = variant === 'VentLurker';
    const isBoss = variant === 'Boss' || variant === 'Minotaur';
    const isMinotaur = variant === 'Minotaur';

    let tex = SPRITE_TEXTURES.standard;
    let w = 2.55;
    let h = 2.55;
    if (isArmored) {
      tex = SPRITE_TEXTURES.armored;
      w = 2.70;
      h = 2.70;
    } else if (isFireWeak) {
      tex = SPRITE_TEXTURES.flame;
    } else if (isBoss) {
      tex = SPRITE_TEXTURES.minotaur;
      w = 3.15;
      h = 3.15;
    }

    const { group, plane } = makeBillboardGroup(tex, w, h);

    // Thermal signature aura (visible through walls when Heat Visor [V] is ON)
    const thermalAura = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.48, h * 0.82, 0.25),
      new THREE.MeshBasicMaterial({
        color: isFireWeak ? 0xffaa00 : 0xff3300,
        transparent: true,
        opacity: 0.72,
        depthTest: false,
      })
    );
    thermalAura.position.y = h * 0.45;
    thermalAura.renderOrder = 999;
    thermalAura.visible = Boolean(gameState.heatVisorOn);
    group.add(thermalAura);

    let waypoints = [];
    if (isVentLurker) {
      group.position.set(x, 2.35, z);
    } else if (entryType === 'vent') {
      group.position.set(x, 3.05, z);
    } else if (entryType === 'front_door') {
      group.position.set(2.5, 0, 14.5);
      waypoints = [new THREE.Vector3(2.5, 0, 5.0)];
    } else if (entryType === 'back_door') {
      group.position.set(4.6, 0, -11.0);
      waypoints = [
        new THREE.Vector3(4.8, 0, -7.2),
        new THREE.Vector3(6.3, 0, -6.8),
        new THREE.Vector3(6.3, 0, -4.8),
      ];
    } else if (entryType === 'aisle_corner') {
      group.position.set(7.2, 0, -4.4);
      waypoints = [new THREE.Vector3(1.5, 0, -4.4)];
    } else if (entryType === 'direct') {
      group.position.set(x, 0, z);
    }

    this.scene.add(group);
    if (!isMinotaur) sound.monsterArrival();

    const ent = {
      id: `mutant_${Date.now()}_${Math.random()}`,
      kind: 'mutant',
      variant,
      isArmored,
      isFireWeak,
      isVentLurker,
      isBoss,
      isMinotaur,
      isBillboard: true,
      standPlane: plane,
      thermalAura,
      hitFlashTimer: 0,
      animTime: 0,
      aiPhase: isMinotaur ? 'patrol' : 'stalk',
      aiTimer: 1.6 + Math.random() * 1.2,
      teleportCooldown: 0,
      stalkPortals: opts.stalkPortals || 0,
      targetType: 'player',
      lastPos: group.position.clone(),
      stuckTimer: 0,
      mesh: group,
      waypoints,
      state: 'active',
      alive: true,
      tranqHits: 0,
      shotgunHits: 0,
      staggerTimer: 0,
      attackCooldown: 1.0,
      damage: isMinotaur ? 100 : isBoss ? 25 : isArmored ? 20 : 12,
      speed: isMinotaur ? 5.9 : isBoss ? 3.8 : isArmored ? 2.8 : 3.4,
      onDowned,
      interactable: {
        id: `bag_mut_${Date.now()}_${Math.random()}`,
        mesh: group,
        label: '[E] Bag Specimen (Needs Specimen Bag)',
        range: 2.8,
        enabled: false,
        onInteract: () => this.tryBagEntity(ent),
      },
    };
    this.entities.push(ent);
    return ent;
  }

  setThermalVision(on) {
    for (const e of this.entities) {
      if (e.thermalAura) {
        e.thermalAura.visible = Boolean(on) && e.state !== 'downed' && e.state !== 'bagged' && e.mesh.visible;
      }
    }
  }

  spawnSquad(count = 4, baseX = -140, baseZ = 1.0) {
    const offsets = [[-2.2, 0.2], [2.2, 0.2], [-2.2, 1.8], [2.2, 1.8]];
    for (let i = 0; i < count; i++) {
      const spriteObj = makeBillboardGroup(SPRITE_TEXTURES.commando, 1.15, 1.85);
      const [ox, oz] = offsets[i % offsets.length];
      spriteObj.group.position.set(baseX + ox, 0, baseZ + oz);
      this.scene.add(spriteObj.group);
      this.entities.push({
        id: `trooper_${i}_${Date.now()}`,
        callsign: `Alpha-${i + 1}`,
        kind: 'trooper',
        mesh: spriteObj.group,
        standPlane: spriteObj.plane,
        frontTex: SPRITE_TEXTURES.commando,
        backTex: SPRITE_TEXTURES.commandoBack,
        isSprite: true,
        hp: 100,
        maxHp: 100,
        hitFlashTimer: 0,
        assignedZoneId: null,
        assignedPos: null,
        navPath: [],
        navRepathTimer: 0,
        stuckTimer: 0,
        walkCycle: 0,
        offsetX: ox,
        offsetZ: oz,
        fireCooldown: 0.6 + Math.random() * 0.8,
        fireFlashTimer: 0,
        state: 'active',
      });
    }
  }

  commandTrooper(trooperId, zone) {
    const t = this.entities.find((e) => e.id === trooperId && e.kind === 'trooper' && e.state !== 'dead');
    if (!t || !zone) return false;
    t.assignedZoneId = zone.id;
    const dest = new THREE.Vector3(
      FACILITY_OFFSET_X + zone.lx + (Math.random() - 0.5) * 3.0,
      0,
      FACILITY_OFFSET_Z + zone.lz + (Math.random() - 0.5) * 3.0
    );
    this.findClearSpot(dest, 0.45);
    t.assignedPos = dest;
    t.navPath = findFacilityPath(t.mesh.position.x, t.mesh.position.z, dest.x, dest.z);
    t.stuckTimer = 0;
    return true;
  }

  commandAllTroopers(zone) {
    if (!zone) return;
    for (const e of this.entities) {
      if (e.kind === 'trooper' && e.state !== 'dead') {
        this.commandTrooper(e.id, zone);
      }
    }
  }

  clearTrooperAssignments() {
    for (const e of this.entities) {
      if (e.kind === 'trooper') {
        e.assignedZoneId = null;
        e.assignedPos = null;
        e.navPath = [];
        e.stuckTimer = 0;
      }
    }
  }

  spawnCutsceneBoss(x, z) {
    const boss = makeBillboardGroup(SPRITE_TEXTURES.minotaur, 2.2, 2.9);
    boss.group.position.set(x, 0, z);
    this.scene.add(boss.group);
    return boss;
  }

  teleportMonsterAway(e, vanishDuration = null) {
    if (!e || e.state === 'downed' || e.state === 'bagged') return;
    if (this.onMonsterTeleport) this.onMonsterTeleport();
    sound.glitchBurst();
    if (vanishDuration !== null || Math.random() < 0.55) {
      e.aiPhase = 'vanished';
      e.mesh.visible = false;
      e.hidingRoomId = null;
      e.aiTimer = vanishDuration !== null ? vanishDuration : (1.5 + Math.random() * 1.4);
      return;
    }
    if (gameState.day >= 16 && gameState.day <= 21) {
      if (Math.random() < 0.45 && FACILITY_SIDE_ROOMS.length > 0) {
        const sr = FACILITY_SIDE_ROOMS[Math.floor(Math.random() * FACILITY_SIDE_ROOMS.length)];
        e.mesh.position.set(FACILITY_OFFSET_X + sr.lx, 0, FACILITY_OFFSET_Z + sr.lz);
        e.hideTarget = e.mesh.position.clone();
        e.hidingRoomId = sr.id;
        e.aiPhase = 'hide';
        e.aiTimer = 8.0;
        return;
      }
      const zPick = FACILITY_ZONES[Math.floor(Math.random() * FACILITY_ZONES.length)];
      e.mesh.position.set(FACILITY_OFFSET_X + zPick.lx + (Math.random() - 0.5) * 4, 0, FACILITY_OFFSET_Z + zPick.lz + (Math.random() - 0.5) * 4);
      e.hideTarget = e.mesh.position.clone();
    } else {
      const pick = AMBUSH_SPOTS[Math.floor(Math.random() * AMBUSH_SPOTS.length)];
      e.mesh.position.set(pick.x, 0, pick.z);
      e.hideTarget = pick.clone();
    }
    e.hidingRoomId = null;
    e.aiPhase = 'hide';
    e.aiTimer = 2.0 + Math.random() * 1.2;
  }

  triggerRoomJumpScare(roomId) {
    const sr = FACILITY_SIDE_ROOMS.find((r) => r.id === roomId);
    if (!sr) return false;
    let triggered = false;
    for (const e of this.entities) {
      if (e.kind !== 'mutant' || (e.state !== 'active' && e.state !== 'staggered')) continue;
      const lx = e.mesh.position.x - FACILITY_OFFSET_X;
      const lz = e.mesh.position.z - FACILITY_OFFSET_Z;
      const inBounds = lx >= sr.minX && lx <= sr.maxX && lz >= sr.minZ && lz <= sr.maxZ;
      if (e.hidingRoomId === roomId || inBounds) {
        e.hidingRoomId = null;
        e.mesh.visible = true;
        e.mesh.position.set(FACILITY_OFFSET_X + sr.doorLx, 0, FACILITY_OFFSET_Z + sr.doorLz);
        e.mesh.scale.set(1.25, 1.25, 1);
        e.aiPhase = 'stutter_charge';
        e.aiTimer = 1.2;
        e.targetType = 'player';
        e.attackCooldown = 0.25;
        triggered = true;
      }
    }
    if (triggered) {
      sound.monsterArrival();
      sound.monsterScreech();
      this.onDamageFlash();
    }
    return triggered;
  }

  setCleanerMorphFrame(cleanerEnt, useBoss, tintHex = 0xffffff) {
    if (!cleanerEnt || !cleanerEnt.standPlane) return;
    const targetTex = useBoss ? SPRITE_TEXTURES.minotaur : SPRITE_TEXTURES.cleaner;
    if (cleanerEnt.standPlane.material.map !== targetTex) {
      cleanerEnt.standPlane.material.map = targetTex;
      cleanerEnt.standPlane.material.needsUpdate = true;
    }
    cleanerEnt.standPlane.material.color.setHex(tintHex);
  }

  tryBagEntity(ent) {
    const isWitness = ent.kind === 'customer';
    const labelVariant = isWitness ? 'Witness' : ent.variant;

    if (gameState.day >= 16) {
      const freeIdx = gameState.slots.findIndex((s) => !s);
      if (freeIdx !== -1) {
        gameState.slots[freeIdx] = createBaggedSpecimenItem(labelVariant, ent.alive, isWitness);
        gameState.selectedSlot = freeIdx;
      }
      ent.state = 'bagged';
      ent.interactable.enabled = false;
      ent.mesh.visible = false;
      sound.pickup();
      if (isWitness) {
        this.onSubtitle('Bagged witness (infinite Facility bags) — secured by Strike Team.');
      } else {
        this.onSubtitle(
          freeIdx !== -1
            ? `Bagged ${ent.alive ? 'live' : 'dead'} ${ent.variant} specimen (infinite Facility bags).`
            : `Bagged ${ent.alive ? 'live' : 'dead'} ${ent.variant} specimen — secured by Strike Team!`
        );
        if (this.onSpecimenBagged) this.onSpecimenBagged(ent);
      }
      return true;
    }

    const slot = gameState.slots[gameState.selectedSlot];
    const bagSlotIdx = slot && slot.id === 'specimen_bag'
      ? gameState.selectedSlot
      : gameState.slots.findIndex((s) => s && s.id === 'specimen_bag');

    if (bagSlotIdx === -1) {
      this.onSubtitle('Need a Specimen Bag from under the counter first!');
      return false;
    }

    gameState.slots[bagSlotIdx] = createBaggedSpecimenItem(labelVariant, ent.alive, isWitness);
    gameState.selectedSlot = bagSlotIdx;
    ent.state = 'bagged';
    ent.interactable.enabled = false;
    ent.mesh.visible = false;
    sound.pickup();
    if (isWitness) {
      this.onSubtitle(ent.alive
        ? 'Bagged live witness. Store in Walk-In Freezer so the Cleaner takes them ($0).'
        : 'Bagged dead customer. Move body to the Walk-In Freezer.');
    } else {
      this.onSubtitle(`Bagged ${ent.alive ? 'live' : 'dead'} ${ent.variant} specimen. Store in Walk-In Freezer or call Cleaner.`);
      if (this.onSpecimenBagged) this.onSpecimenBagged(ent);
    }
    return true;
  }

  revealMimic(ent) {
    if (!ent || !ent.isMimic || ent.mimicRevealed) return;
    ent.mimicRevealed = true;
    if (ent.standPlane) {
      ent.standPlane.material.map = SPRITE_TEXTURES.standard;
      ent.standPlane.material.needsUpdate = true;
      ent.standPlane.scale.set(1.35, 1.25, 1);
    }
  }

  handlePlayerShot(weaponItem, camera) {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    const targetMeshes = [];
    for (const e of this.entities) {
      if (!e.mesh.visible) continue;
      if ((e.kind === 'mutant' && (e.state === 'active' || e.state === 'staggered' || e.state === 'browsing' || e.state === 'waiting')) || (e.kind === 'customer' && e.alive)) {
        targetMeshes.push(e.mesh);
      }
    }

    const hits = raycaster.intersectObjects(targetMeshes, true);
    if (hits.length === 0) return;

    const hitObj = hits[0].object;
    const hitEnt = this.entities.find((e) => e.mesh === hitObj || hitObj.parent === e.mesh || e.mesh.children.includes(hitObj));
    if (!hitEnt) return;

    if (hitEnt.kind === 'customer') {
      if (weaponItem.id === 'tranq') {
        hitEnt.alive = true;
        hitEnt.state = 'downed';
        this.snapToOpenFloor(hitEnt.mesh.position);
        hitEnt.mesh.rotation.x = -Math.PI / 2;
        hitEnt.mesh.position.y = 0.25;
        hitEnt.interactable.enabled = true;
        hitEnt.interactable.label = '[E] Bag Live Witness (Prevent Leak)';
        sound.pickup();
        this.onSubtitle('Witness tranquilized! Bag them and store in the Walk-In Freezer for the Cleaner ($0).');
        return;
      }
      hitEnt.alive = false;
      hitEnt.state = 'downed';
      this.snapToOpenFloor(hitEnt.mesh.position);
      hitEnt.mesh.rotation.x = -Math.PI / 2;
      hitEnt.mesh.position.y = 0.25;
      hitEnt.interactable.enabled = true;
      hitEnt.interactable.label = '[E] Bag Dead Customer';
      addCash(-1000, 'Cleaner Body-Disposal Fee (Civilian)');
      this.onSubtitle('Cleaner: "That was a civilian. -$1,000 disposal fee."');
      if (this.onCustomerKilled) this.onCustomerKilled(hitEnt);
      return;
    }

    if (hitEnt.kind === 'mutant') {
      if (hitEnt.state === 'browsing' || hitEnt.state === 'waiting') {
        hitEnt.state = 'active';
        hitEnt.waypoints = [];
        this.revealMimic(hitEnt);
        sound.monsterArrival();
      }
      if (hitEnt.isMinotaur) {
        hitEnt.hitFlashTimer = 0.14;
        hitEnt.state = 'staggered';
        hitEnt.staggerTimer = 0.6;
        this.onSubtitle('The Minotaur shrugs off the shot—RUN!');
        return;
      }
      hitEnt.hitFlashTimer = 0.14;

      const facScale = (gameState.day >= 16 && gameState.day <= 21) ? 0.45 : 1.0;
      const maybeHitTeleport = () => {
        if (hitEnt.state === 'active' && (hitEnt.teleportCooldown || 0) <= 0 && Math.random() < 0.65) {
          hitEnt.teleportCooldown = 2.2;
          this.teleportMonsterAway(hitEnt);
        }
      };
      if (gameState.day >= 16 && gameState.day <= 21 && hitEnt.aiPhase !== 'retreat' && Math.random() < 0.35) {
        hitEnt.aiPhase = 'retreat';
        hitEnt.aiTimer = 3.5 + Math.random() * 1.5;
        const zPick = FACILITY_ZONES[Math.floor(Math.random() * FACILITY_ZONES.length)];
        hitEnt.retreatTarget = new THREE.Vector3(FACILITY_OFFSET_X + zPick.lx, 0, FACILITY_OFFSET_Z + zPick.lz);
      }

      if (hitEnt.isFireWeak) {
        if (weaponItem.id === 'flamethrower') {
          hitEnt.shotgunHits += 1 * facScale;
          if (hitEnt.shotgunHits >= 4) this.downMutant(hitEnt, false);
          else maybeHitTeleport();
        } else {
          hitEnt.state = 'staggered';
          hitEnt.staggerTimer = 0.9;
          this.onSubtitle('Bullets bounce off! Burn it with the Flamethrower!');
        }
        return;
      }

      if (hitEnt.isBoss) {
        if (weaponItem.id === 'tranq') {
          hitEnt.state = 'staggered';
          hitEnt.staggerTimer = 0.8;
          this.onSubtitle('Tranq barely slows the Boss! Use heavy weapons!');
        } else {
          const baseDmg = weaponItem.id === 'ar' ? 0.65 : weaponItem.id === 'flamethrower' ? 0.85 : 1.0;
          hitEnt.shotgunHits += baseDmg * facScale;
          if (hitEnt.shotgunHits >= 12) {
            this.downMutant(hitEnt, false);
          } else {
            this.onSubtitle(`Boss wounded (${Math.floor(hitEnt.shotgunHits)}/12)! Keep firing!`);
            maybeHitTeleport();
          }
        }
        return;
      }

      if (hitEnt.isVentLurker) {
        hitEnt.shotgunHits += 1;
        if (hitEnt.shotgunHits >= 4) {
          this.downMutant(hitEnt, weaponItem.id === 'tranq');
        } else {
          this.onSubtitle(`Hit the Vent Lurker (${Math.floor(hitEnt.shotgunHits)}/4)! Keep firing!`);
        }
        return;
      }

      if (weaponItem.id === 'tranq') {
        if (hitEnt.isArmored || hitEnt.isMimic) {
          hitEnt.state = 'staggered';
          hitEnt.staggerTimer = 1.5;
          this.onSubtitle('Darts bounce off! Use the Shotgun!');
        } else {
          hitEnt.tranqHits += 1 * facScale;
          if (hitEnt.tranqHits >= 4) {
            this.downMutant(hitEnt, true);
          } else {
            this.onSubtitle(`Tranq dart landed (${Math.floor(hitEnt.tranqHits)}/4)!`);
            maybeHitTeleport();
          }
        }
      } else if (weaponItem.id === 'shotgun' || weaponItem.id === 'aa12') {
        hitEnt.shotgunHits += 1 * facScale;
        const needed = (hitEnt.isArmored || hitEnt.isMimic) ? 4 : 2;
        if (hitEnt.shotgunHits >= needed) {
          this.downMutant(hitEnt, false);
        } else {
          maybeHitTeleport();
        }
      } else if (weaponItem.id === 'ar') {
        hitEnt.shotgunHits += 0.5 * facScale;
        const needed = (hitEnt.isArmored || hitEnt.isMimic) ? 4 : 2;
        if (hitEnt.shotgunHits >= needed) {
          this.downMutant(hitEnt, false);
        } else {
          maybeHitTeleport();
        }
      } else if (weaponItem.id === 'flamethrower') {
        hitEnt.shotgunHits += 0.7 * facScale;
        const needed = (hitEnt.isArmored || hitEnt.isMimic) ? 4 : 2;
        if (hitEnt.shotgunHits >= needed) {
          this.downMutant(hitEnt, false);
        } else {
          maybeHitTeleport();
        }
      }
    }
  }

  downMutant(ent, alive) {
    ent.alive = alive;
    ent.state = 'downed';
    ent.mesh.visible = true;
    ent.mesh.rotation.set(0, 0, 0);
    ent.mesh.position.y = 0;
    this.snapToOpenFloor(ent.mesh.position);
    ent.mesh.scale.set(1, 1, 1);

    // Swap standing sprite to generic crumpled pile on the floor
    if (ent.thermalAura) ent.thermalAura.visible = false;
    if (ent.standPlane) {
      ent.standPlane.rotation.z = 0;
      ent.standPlane.visible = false;
    }
    const pileMat = new THREE.MeshStandardMaterial({
      map: SPRITE_TEXTURES.downed,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.95,
    });
    const pile = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 1.85), pileMat);
    pile.rotation.x = -Math.PI / 2;
    pile.position.y = 0.05;
    pile.frustumCulled = false;
    ent.mesh.add(pile);

    ent.interactable.enabled = true;
    ent.interactable.label = `[E] Bag ${alive ? 'Live' : 'Dead'} ${ent.variant} Specimen`;
    sound.monsterDeath();
    if (ent.onDowned) ent.onDowned(ent);
  }

  getInteractables() {
    return this.entities.map((e) => e.interactable).filter(Boolean);
  }

  update(dt, playerPos) {
    const activeMonsterInside = this.entities.some(
      (m) => m.kind === 'mutant' && m.state === 'active' && m.mesh.position.z < 6.5 && m.mesh.position.x > -10 && m.mesh.position.x < 8
    );

    const hasBodyOnFloorInside = this.entities.some(
      (b) => (b.kind === 'mutant' || b.kind === 'customer') && b.state === 'downed' && b.mesh.visible && b.mesh.position.z < 6.5 && b.mesh.position.x > -4.0
    );

    // Armed customers fight back; unarmed customers flee on seeing a monster OR a body on the floor
    if (activeMonsterInside || hasBodyOnFloorInside) {
      for (const c of this.entities) {
        if (c.kind === 'customer' && c.alive && (c.state === 'browsing' || c.state === 'waiting')) {
          if (activeMonsterInside && c.hasFirearm) {
            c.state = 'fighting';
            c.fireCooldown = 0.45;
            c.mesh.position.y = 0;
            sound.playVoice('cust_fight', 1 / 3);
            this.onSubtitle('Armed customer draws a firearm and opens fire on the monster!');
          } else if (activeMonsterInside || c.mesh.position.z < 5.8) {
            c.state = 'panicking';
            c.panicFreeze = 0.65;
            sound.playVoice('cust_panic', 1 / 3);
            c.waypoints = [
              new THREE.Vector3(1.3, 0, 4.4),
              new THREE.Vector3(2.5, 0, 5.2),
              new THREE.Vector3(2.5, 0, 14.5),
            ];
            sound.monsterScreech();
            this.onSubtitle(
              activeMonsterInside
                ? 'Customer: "WHAT THE HELL IS THAT?!" (Customer fled the store!)'
                : 'Customer spotted a body on the floor and ran out of the store!'
            );
            if (this.onWitnessPanic) this.onWitnessPanic();
          }
        }
      }
    }

    for (const e of this.entities) {
      const prevZ = e.prevZ ?? e.mesh.position.z;
      if (e.kind === 'cleaner') {
        e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
        if (e.standPlane && e.frontTex && e.backTex) {
          const toPX = playerPos.x - e.mesh.position.x;
          const toPZ = playerPos.z - e.mesh.position.z;
          const len = Math.hypot(toPX, toPZ) || 1;
          const dot = (e.facingX || 0) * (toPX / len) + (e.facingZ || 0) * (toPZ / len);
          const wantTex = (e.state === 'idle' || dot >= -0.35) ? e.frontTex : e.backTex;
          if (e.standPlane.material.map !== wantTex) {
            e.standPlane.material.map = wantTex;
            e.standPlane.material.needsUpdate = true;
          }
        }
        if (e.state === 'walking') {
          this.stepAlongWaypoints(e, 2.6, dt, () => {
            e.state = 'idle';
            if (e.onArrived) e.onArrived(e);
          });
        } else if (e.state === 'leaving') {
          this.stepAlongWaypoints(e, 2.7, dt, () => {
            if (e.pendingCashDrop) {
              const fn = e.pendingCashDrop;
              e.pendingCashDrop = null;
              fn();
            }
            e.mesh.visible = false;
            e.state = 'gone';
          });
        }
      } else if (e.kind === 'customer') {
        if (e.isBillboard && e.state !== 'downed' && e.state !== 'bagged') {
          e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
          if (e.standPlane && e.frontTex && e.backTex) {
            const toPX = playerPos.x - e.mesh.position.x;
            const toPZ = playerPos.z - e.mesh.position.z;
            const len = Math.hypot(toPX, toPZ) || 1;
            const dot = (e.facingX || 0) * (toPX / len) + (e.facingZ || 0) * (toPZ / len);
            const wantTex = (e.state === 'waiting' || e.state === 'fighting' || dot >= -0.35) ? e.frontTex : e.backTex;
            if (e.standPlane.material.map !== wantTex) {
              e.standPlane.material.map = wantTex;
              e.standPlane.material.needsUpdate = true;
            }
          }
        }
        if (e.state === 'browsing') {
          const isPaused = e.waypoints && e.waypoints[0] && e.waypoints[0].pause > 0;
          if (!isPaused) {
            if (e.rig) {
              e.walkCycle = (e.walkCycle || 0) + dt * 7.5;
              const s = Math.sin(e.walkCycle);
              e.rig.legL.rotation.x = s * 0.55;
              e.rig.legR.rotation.x = -s * 0.55;
              e.rig.armL.rotation.x = -s * 0.42;
              e.rig.armR.rotation.x = s * 0.42;
              e.mesh.position.y = Math.abs(s) * 0.035;
            } else if (e.isBillboard) {
              e.walkCycle = (e.walkCycle || 0) + dt;
              const stepped = Math.floor(e.walkCycle * 12) / 12;
              e.mesh.position.y = Math.abs(Math.sin(stepped * 10)) * 0.045;
            }
          } else {
            e.mesh.position.y = 0;
            if (e.rig) {
              e.rig.legL.rotation.x *= 0.82;
              e.rig.legR.rotation.x *= 0.82;
              e.rig.armL.rotation.x *= 0.82;
              e.rig.armR.rotation.x *= 0.82;
            }
          }
          this.stepAlongWaypoints(e, 1.9, dt, () => {
            e.state = 'waiting';
            e.mesh.position.y = 0;
            if (!e.isBillboard) e.mesh.lookAt(-0.8, 0, 4.6);
            sound.serviceBell();
            sound.playVoice('cust_counter', 1 / 3);
            if (e.onAtCounter) e.onAtCounter(e);
          });
        } else if (e.state === 'waiting') {
          e.mesh.position.y = 0;
          if (e.rig) {
            e.rig.legL.rotation.x *= 0.82;
            e.rig.legR.rotation.x *= 0.82;
            e.rig.armL.rotation.x *= 0.82;
            e.rig.armR.rotation.x *= 0.82;
            e.rig.head.rotation.y = Math.sin(performance.now() * 0.0015) * 0.14;
          }
        } else if (e.state === 'fighting') {
          e.mesh.position.y = 0;
          const targetMutant = this.entities.find(
            (m) => m.kind === 'mutant' && (m.state === 'active' || m.state === 'staggered') && m.mesh.visible && m.mesh.position.z < 7.5
          );
          if (!targetMutant) {
            this.sendCustomerOut(e);
            continue;
          }
          e.mesh.lookAt(targetMutant.mesh.position.x, 0, targetMutant.mesh.position.z);
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0) {
            e.fireCooldown = 0.95;
            sound.noise(0.08, 0.2, 1700);
            targetMutant.hitFlashTimer = 0.14;
            if (targetMutant.isFireWeak || targetMutant.isBoss) {
              targetMutant.state = 'staggered';
              targetMutant.staggerTimer = 0.45;
            } else if (targetMutant.isArmored || targetMutant.isMimic) {
              // Armed customers can wound/distract monsters, but can never kill them
              targetMutant.shotgunHits = Math.min(3.2, targetMutant.shotgunHits + 0.35);
            } else {
              targetMutant.tranqHits = Math.min(3.2, targetMutant.tranqHits + 0.45);
            }
          }
        } else if (e.state === 'panicking') {
          if (e.panicFreeze && e.panicFreeze > 0) {
            e.panicFreeze -= dt;
            if (e.rig) {
              e.rig.armL.rotation.x = -1.6;
              e.rig.armR.rotation.x = -1.6;
            }
          } else {
            if (e.rig) {
              e.walkCycle = (e.walkCycle || 0) + dt * 13;
              const s = Math.sin(e.walkCycle);
              e.rig.legL.rotation.x = s * 0.85;
              e.rig.legR.rotation.x = -s * 0.85;
              e.rig.armL.rotation.x = -0.9 + s * 0.6;
              e.rig.armR.rotation.x = -0.9 - s * 0.6;
              e.mesh.position.y = Math.abs(s) * 0.05;
            } else if (e.isBillboard) {
              e.walkCycle = (e.walkCycle || 0) + dt;
              const stepped = Math.floor(e.walkCycle * 12) / 12;
              e.mesh.position.y = Math.abs(Math.sin(stepped * 16)) * 0.07;
            }
            this.stepAlongWaypoints(e, 2.75, dt, () => {
              e.mesh.visible = false;
              e.state = 'gone';
            });
            if (e.mesh.position.z >= 14.0) {
              e.mesh.visible = false;
              e.state = 'gone';
            }
          }
        } else if (e.state === 'leaving') {
          if (e.rig) {
            e.walkCycle = (e.walkCycle || 0) + dt * 7.8;
            const s = Math.sin(e.walkCycle);
            e.rig.legL.rotation.x = s * 0.55;
            e.rig.legR.rotation.x = -s * 0.55;
            e.rig.armL.rotation.x = -s * 0.42;
            e.rig.armR.rotation.x = s * 0.42;
            e.mesh.position.y = Math.abs(s) * 0.035;
          } else if (e.isBillboard) {
            e.walkCycle = (e.walkCycle || 0) + dt;
            const stepped = Math.floor(e.walkCycle * 12) / 12;
            e.mesh.position.y = Math.abs(Math.sin(stepped * 10)) * 0.045;
          }
          this.stepAlongWaypoints(e, 2.1, dt, () => {
            e.mesh.visible = false;
            e.state = 'gone';
          });
        }
      } else if (e.kind === 'peek_monster') {
        e.mesh.lookAt(playerPos.x, 0, playerPos.z);
        e.timer += dt;
        if (e.state === 'rise') {
          const p = Math.min(1, e.timer / 1.1);
          e.mesh.position.y = -0.9 + p * 0.92;
          if (p >= 1) {
            e.state = 'hold';
            e.timer = 0;
          }
        } else if (e.state === 'hold') {
          e.mesh.position.y = 0.02;
          if (e.standPlane) e.standPlane.rotation.z = Math.sin(e.timer * 14) * 0.025;
          if (e.timer >= 2.0) {
            e.state = 'sink';
            e.timer = 0;
          }
        } else if (e.state === 'sink') {
          const p = Math.min(1, e.timer / 0.65);
          e.mesh.position.y = 0.02 - p * 0.95;
          if (p >= 1) {
            e.mesh.visible = false;
            e.state = 'gone';
            if (e.onFinished) e.onFinished();
          }
        }
      } else if (e.kind === 'silhouette') {
        e.mesh.lookAt(playerPos.x, 0, playerPos.z);
        const flatPlayer = new THREE.Vector3(playerPos.x, 0, playerPos.z);
        const dist = flatPlayer.distanceTo(e.mesh.position);
        if (e.mode === 'flee') {
          if (e.state === 'idle' && dist < 14) {
            e.state = 'fleeing';
            sound.monsterArrival();
            this.onSubtitle('Something tall and pitch-black darts away into the desert!');
          } else if (e.state === 'fleeing') {
            e.mesh.position.x += 9.5 * dt;
            e.mesh.position.z += 4.5 * dt;
            if (e.mesh.position.x > 45) e.mesh.visible = false;
          }
        } else if (e.mode === 'charge') {
          if (playerPos.z < 5.5) {
            e.mesh.visible = false;
            e.state = 'gone';
            continue;
          }
          if (e.state !== 'gone') {
            const dir = flatPlayer.clone().sub(e.mesh.position);
            e.mesh.lookAt(flatPlayer.x, 0, flatPlayer.z);
            if (dir.length() > 1.35) {
              dir.normalize();
              e.mesh.position.addScaledVector(dir, 5.4 * dt);
            } else {
              e.attackCooldown -= dt;
              if (e.attackCooldown <= 0) {
                e.attackCooldown = 0.9;
                sound.playerHit();
                this.onDamageFlash();
                const dead = applyDamageToPlayer(35);
                if (dead) this.onPlayerDeath('Caught by the Black Silhouette in the desert.');
              }
            }
          }
        }
      } else if (e.kind === 'trooper') {
        if (e.state === 'dead') continue;
        const cmd = gameState.squadCommand || 'follow';
        const activeMutant = this.entities.find(
          (m) => m.kind === 'mutant' && (m.state === 'active' || m.state === 'staggered' || m.state === 'browsing' || m.state === 'waiting') && m.mesh.visible
        );
        e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
        if (e.fireFlashTimer > 0) e.fireFlashTimer = Math.max(0, e.fireFlashTimer - dt);
        if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
        if (e.standPlane) {
          if (e.hitFlashTimer > 0) e.standPlane.material.color.setHex(0xff3b3b);
          else if (e.fireFlashTimer > 0) e.standPlane.material.color.setHex(0xffe48a);
          else e.standPlane.material.color.setHex(0xffffff);
        }

        if (cmd === 'hold' && !e.assignedPos) {
          e.mesh.position.y = 0;
          if (e.standPlane && e.frontTex && e.standPlane.material.map !== e.frontTex) {
            e.standPlane.material.map = e.frontTex;
            e.standPlane.material.needsUpdate = true;
          }
        } else {
          const goalX = e.assignedPos ? e.assignedPos.x : playerPos.x + (e.offsetX || 0) * 0.65;
          const goalZ = e.assignedPos ? e.assignedPos.z : playerPos.z + (e.offsetZ || 0) * 0.65;
          const inFacility = e.mesh.position.x < -60;

          if (inFacility) {
            if (!e.assignedPos) {
              e.navRepathTimer = (e.navRepathTimer || 0) - dt;
              if (e.navRepathTimer <= 0) {
                const tZone = getFacilityZoneAt(e.mesh.position.x, e.mesh.position.z);
                const pZone = getFacilityZoneAt(playerPos.x, playerPos.z);
                const goalDist = Math.hypot(goalX - e.mesh.position.x, goalZ - e.mesh.position.z);
                if (tZone.id !== pZone.id || goalDist > 4.5) {
                  e.navPath = findFacilityPath(e.mesh.position.x, e.mesh.position.z, goalX, goalZ);
                } else {
                  e.navPath = [];
                }
                e.navRepathTimer = 0.75;
              }
            } else if ((!e.navPath || e.navPath.length === 0) && Math.hypot(goalX - e.mesh.position.x, goalZ - e.mesh.position.z) > 1.2) {
              e.navPath = findFacilityPath(e.mesh.position.x, e.mesh.position.z, goalX, goalZ);
            }
          }

          while (e.navPath && e.navPath.length > 1 && Math.hypot(e.navPath[0].x - e.mesh.position.x, e.navPath[0].z - e.mesh.position.z) < 0.85) {
            e.navPath.shift();
          }

          const wp = (e.navPath && e.navPath.length > 0) ? e.navPath[0] : { x: goalX, z: goalZ };
          const dx = wp.x - e.mesh.position.x;
          const dz = wp.z - e.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          const stopDist = (e.navPath && e.navPath.length > 1) ? 0.55 : 0.85;
          if (dist > stopDist) {
            const spd = e.assignedPos ? 4.3 : (dist > 5 ? 5.2 : 3.8);
            const prevX = e.mesh.position.x;
            const prevZ = e.mesh.position.z;
            this.moveEntityWithCollision(e, (dx / dist) * spd * dt, (dz / dist) * spd * dt, 0.28);
            const movedX = e.mesh.position.x - prevX;
            const movedZ = e.mesh.position.z - prevZ;
            const movedLen = Math.hypot(movedX, movedZ);
            if (movedLen < 0.002) {
              e.stuckTimer = (e.stuckTimer || 0) + dt;
              // Sidestep around crate/doorway corners
              const sideSign = ((Math.floor((e.stuckTimer || 0) * 2) % 2 === 0) ? 1 : -1);
              this.moveEntityWithCollision(e, (-dz / dist) * spd * 0.7 * dt * sideSign, (dx / dist) * spd * 0.7 * dt * sideSign, 0.26);
              if (e.stuckTimer > 1.2 && inFacility) {
                e.navPath = findFacilityPath(e.mesh.position.x, e.mesh.position.z, goalX, goalZ);
                e.stuckTimer = 0;
              }
            } else {
              e.stuckTimer = 0;
            }
            if (e.standPlane && e.frontTex && e.backTex && movedLen > 0.0005) {
              const toPx = playerPos.x - e.mesh.position.x;
              const toPz = playerPos.z - e.mesh.position.z;
              const dot = (movedX * toPx + movedZ * toPz) / (movedLen * (Math.hypot(toPx, toPz) || 1));
              const wantTex = dot < -0.25 ? e.backTex : e.frontTex;
              if (e.standPlane.material.map !== wantTex) {
                e.standPlane.material.map = wantTex;
                e.standPlane.material.needsUpdate = true;
              }
            }
            e.walkCycle = (e.walkCycle || 0) + dt * 9;
            e.mesh.position.y = Math.abs(Math.sin(e.walkCycle)) * 0.06;
          } else {
            if (e.navPath && e.navPath.length > 0) e.navPath.shift();
            e.mesh.position.y = 0;
            if (e.standPlane && e.frontTex && e.standPlane.material.map !== e.frontTex) {
              e.standPlane.material.map = e.frontTex;
              e.standPlane.material.needsUpdate = true;
            }
          }
        }
        // Squad gunfire suppression against active mutants (balanced so 1 monster > 1 commando)
        if (activeMutant && (cmd === 'suppress' || cmd === 'follow' || e.assignedPos)) {
          e.fireCooldown -= dt;
          const mDist = e.mesh.position.distanceTo(activeMutant.mesh.position);
          if (e.fireCooldown <= 0 && mDist < 18) {
            e.fireCooldown = cmd === 'suppress' ? 1.25 : 1.75;
            e.fireFlashTimer = 0.09;
            sound.arShot();
            if (!activeMutant.isMinotaur && !activeMutant.isFireWeak) {
              activeMutant.hitFlashTimer = 0.12;
              if (activeMutant.isBoss) {
                activeMutant.shotgunHits += 0.12;
                if (activeMutant.shotgunHits >= 12) this.downMutant(activeMutant, false);
              } else if (activeMutant.isArmored || activeMutant.isMimic) {
                activeMutant.shotgunHits += 0.14;
                if (activeMutant.shotgunHits >= 4) this.downMutant(activeMutant, false);
              } else {
                activeMutant.tranqHits += 0.22;
                if (activeMutant.tranqHits >= 4) this.downMutant(activeMutant, false);
              }
            } else if (activeMutant.isFireWeak) {
              activeMutant.state = 'staggered';
              activeMutant.staggerTimer = 0.35;
            }
          }
        }
      } else if (e.kind === 'mutant') {
        if (e.state === 'browsing') {
          e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
          this.stepAlongWaypoints(e, 1.9, dt, () => {
            e.state = 'waiting';
            if (e.onAtCounter) e.onAtCounter(e);
          });
          continue;
        }
        if (e.state === 'waiting') {
          e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
          continue;
        }

        if (e.isVentLurker && e.state !== 'downed' && e.state !== 'bagged') {
          e.animTime = (e.animTime || 0) + dt;
          e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
          const jitter = Math.sin(e.animTime * 18) * 0.06;
          e.mesh.position.y = 2.32 + jitter;
          if (e.standPlane) {
            e.standPlane.material.color.setHex(e.hitFlashTimer > 0 ? 0xff4444 : 0xffffff);
          }
          if (e.hitFlashTimer > 0) e.hitFlashTimer -= dt;
          continue;
        }

        if (e.mesh.position.y > 0.01 && e.state !== 'downed' && e.state !== 'bagged') {
          e.mesh.position.y = Math.max(0, e.mesh.position.y - 6.5 * dt);
          e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
          continue;
        }

        if (e.state === 'staggered') {
          e.staggerTimer -= dt;
          e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
          if (e.staggerTimer <= 0) e.state = 'active';
          continue;
        }

        if (e.state === 'active') {
          if (e.hitFlashTimer > 0) e.hitFlashTimer -= dt;
          if (e.attackAnimTimer > 0) e.attackAnimTimer -= dt;
          if (e.teleportCooldown > 0) e.teleportCooldown -= dt;
          if (e.standPlane) {
            if (e.hitFlashTimer > 0) {
              e.standPlane.material.color.setHex(0xff4444);
            } else if (e.attackAnimTimer > 0) {
              e.standPlane.material.color.setHex(0xffb8b8);
            } else {
              e.standPlane.material.color.setHex(0xffffff);
            }
          }
          if (e.isMimic && !e.mimicRevealed) {
            this.revealMimic(e);
          }
          if (e.isMinotaur && !e.minotaurAlerted) {
            e.animTime = (e.animTime || 0) + dt;
            if (e.waypoints && e.waypoints.length > 0) {
              this.stepAlongWaypoints(e, 2.2, dt, () => {
                if (e.patrolLoop) e.waypoints = e.patrolLoop.map((p) => p.clone());
              });
            }
            e.mesh.lookAt(playerPos.x, 0, playerPos.z);
            continue;
          }
          // Anti-stuck watchdog: if snagged on dumpster/counter/shelf for 1.4s, glitch-blink into open store
          if (e.aiPhase !== 'vanished') {
            if (!e.lastPos) e.lastPos = e.mesh.position.clone();
            const movedDist = e.mesh.position.distanceTo(e.lastPos);
            if (movedDist < 0.25) {
              e.stuckTimer = (e.stuckTimer || 0) + dt;
              if (e.stuckTimer >= 1.4) {
                e.stuckTimer = 0;
                e.waypoints = [];
                if (playerPos.x >= -60 && playerPos.x <= 60) {
                  const flatP = new THREE.Vector3(playerPos.x, 0, playerPos.z);
                  const candidates = AMBUSH_SPOTS.filter((sp) => sp.distanceTo(flatP) >= 3.2);
                  const pick = candidates.length > 0
                    ? candidates[Math.floor(Math.random() * candidates.length)]
                    : AMBUSH_SPOTS[AMBUSH_SPOTS.length - 1];
                  e.mesh.position.set(pick.x, 0, pick.z);
                  sound.glitchBurst();
                } else {
                  e.mesh.position.x += (playerPos.x - e.mesh.position.x) * 0.25;
                  e.mesh.position.z += (playerPos.z - e.mesh.position.z) * 0.25;
                }
                e.lastPos.copy(e.mesh.position);
              }
            } else {
              e.stuckTimer = 0;
              e.lastPos.copy(e.mesh.position);
            }
          }

          if (e.waypoints && e.waypoints.length > 0) {
            this.stepAlongWaypoints(e, e.speed, dt);
            e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
            continue;
          }

          e.animTime = (e.animTime || 0) + dt;
          e.aiTimer -= dt;

          // Pick target (always lock onto a fighting customer until killed, then player/other)
          const fightingCust = this.entities.find(
            (c) => c.kind === 'customer' && c.alive && c.state === 'fighting' && c.mesh.position.z < 7.5
          );
          const livingCust = fightingCust || this.entities.find(
            (c) => c.kind === 'customer' && c.alive && c.state !== 'downed' && c.state !== 'bagged' && c.state !== 'gone' && c.mesh.position.z < 7.0
          );
          const livingTrooper = (playerPos.x < -60)
            ? this.entities.find((t) => t.kind === 'trooper' && t.state !== 'dead' && t.mesh.position.distanceTo(e.mesh.position) < 16)
            : null;
          if (fightingCust) {
            e.targetType = 'customer';
            if (e.aiPhase === 'vanished') {
              e.mesh.visible = true;
              e.aiPhase = 'burst';
              e.aiTimer = 0.45;
            } else if (e.aiPhase === 'hide' || e.aiPhase === 'retreat') {
              e.aiPhase = 'stutter_charge';
              e.aiTimer = 0.45;
            }
          } else {
            if (e.targetType === 'customer' && !livingCust) {
              e.targetType = 'player';
            }
            if (e.targetType === 'trooper' && !livingTrooper) {
              e.targetType = 'player';
            }
          }

          const targetObj = (e.targetType === 'customer' && livingCust) ? livingCust : null;
          const targetTrooper = (e.targetType === 'trooper' && livingTrooper) ? livingTrooper : null;
          const targetPos = e.aiPhase === 'retreat' && e.retreatTarget
            ? e.retreatTarget
            : e.aiPhase === 'hide' && e.hideTarget
              ? e.hideTarget
              : targetObj
                ? new THREE.Vector3(targetObj.mesh.position.x, 0, targetObj.mesh.position.z)
                : targetTrooper
                  ? new THREE.Vector3(targetTrooper.mesh.position.x, 0, targetTrooper.mesh.position.z)
                  : new THREE.Vector3(playerPos.x, 0, playerPos.z);

          const dir = targetPos.clone().sub(e.mesh.position);
          const dist = dir.length();

          // Break cover immediately if player approaches a hiding monster
          if (e.aiPhase === 'hide') {
            const pDist = Math.hypot(playerPos.x - e.mesh.position.x, playerPos.z - e.mesh.position.z);
            if (pDist < 3.4) {
              e.aiPhase = 'stutter_charge';
              e.aiTimer = 0.65;
              e.targetType = 'player';
              sound.monsterScreech();
            }
          }

          // Transition erratic, unpredictable horror AI phases & dynamic target switching
          if (e.aiTimer <= 0) {
            if (livingCust && Math.random() < 0.45) {
              e.targetType = 'customer';
            } else if (livingTrooper && Math.random() < 0.55) {
              e.targetType = 'trooper';
            } else {
              e.targetType = 'player';
            }

            if (e.aiPhase === 'vanished') {
              if (playerPos.x < -60) {
                const zPick = FACILITY_ZONES[Math.floor(Math.random() * FACILITY_ZONES.length)];
                e.mesh.position.set(FACILITY_OFFSET_X + zPick.lx + (Math.random() - 0.5) * 4, 0, FACILITY_OFFSET_Z + zPick.lz + (Math.random() - 0.5) * 4);
              } else {
                const flatP = new THREE.Vector3(playerPos.x, 0, playerPos.z);
                const candidates = AMBUSH_SPOTS.filter((sp) => sp.distanceTo(flatP) >= 3.8);
                const pick = candidates.length > 0
                  ? candidates[Math.floor(Math.random() * candidates.length)]
                  : AMBUSH_SPOTS[0];
                e.mesh.position.set(pick.x, 0, pick.z);
              }
              e.mesh.visible = true;
              sound.monsterArrival();
              if (this.onMonsterTeleport) this.onMonsterTeleport();
              if (e.stalkPortals > 0) {
                e.stalkPortals -= 1;
                e.aiPhase = 'pause';
                e.aiTimer = 1.05;
                e.nextVanishAfterPause = true;
                sound.monsterScreech();
              } else {
                e.aiPhase = Math.random() < 0.55 ? 'stutter_charge' : 'burst';
                e.aiTimer = 0.35 + Math.random() * 0.28;
              }
            } else if (e.nextVanishAfterPause) {
              e.nextVanishAfterPause = false;
              e.aiPhase = 'vanished';
              e.aiTimer = 1.4 + Math.random() * 1.1;
              e.mesh.visible = false;
              sound.glitchBurst();
              if (this.onMonsterTeleport) this.onMonsterTeleport();
              continue;
            } else {
              const r = Math.random();
              const inMaze = playerPos.x > 60;
              if (!inMaze && dist > 2.4 && r < 0.28) {
                // Fast short-range glitch blink-step to flank the player
                const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
                const side = Math.random() < 0.5 ? 1 : -1;
                const blinkDist = 2.4 + Math.random() * 2.2;
                const minX = playerPos.x < -60 ? -156 : -3.2;
                const maxX = playerPos.x < -60 ? -124 : 7.0;
                const minZ = playerPos.x < -60 ? -8.0 : -5.2;
                const maxZ = playerPos.x < -60 ? 28.0 : 5.2;
                const nx = Math.max(minX, Math.min(maxX, e.mesh.position.x + perp.x * side * blinkDist + (Math.random() - 0.5) * 1.6));
                const nz = Math.max(minZ, Math.min(maxZ, e.mesh.position.z + perp.z * side * blinkDist + (Math.random() - 0.5) * 1.6));
                e.mesh.position.set(nx, 0, nz);
                sound.glitchBurst();
                if (this.onMonsterTeleport) this.onMonsterTeleport();
                e.aiPhase = Math.random() < 0.55 ? 'stutter_charge' : 'burst';
                e.aiTimer = 0.30 + Math.random() * 0.28;
              } else if (!inMaze && dist > 3.2 && r < 0.42) {
                e.aiPhase = 'vanished';
                e.aiTimer = 0.85 + Math.random() * 0.75;
                e.mesh.visible = false;
                sound.glitchBurst();
                if (this.onMonsterTeleport) this.onMonsterTeleport();
                continue;
              } else if (!inMaze && dist > 2.4 && r < 0.62) {
                // Hide in a distant room, warehouse side room, or store corner instead of always charging straight in
                e.aiPhase = 'hide';
                e.aiTimer = 2.8 + Math.random() * 2.0;
                e.hidingRoomId = null;
                if (playerPos.x < -60) {
                  if (Math.random() < 0.4 && FACILITY_SIDE_ROOMS.length > 0) {
                    const sr = FACILITY_SIDE_ROOMS[Math.floor(Math.random() * FACILITY_SIDE_ROOMS.length)];
                    e.mesh.position.set(FACILITY_OFFSET_X + sr.lx, 0, FACILITY_OFFSET_Z + sr.lz);
                    e.hideTarget = e.mesh.position.clone();
                    e.hidingRoomId = sr.id;
                    e.aiTimer = 7.5;
                  } else {
                    const farZones = FACILITY_ZONES.filter((z) => Math.hypot(FACILITY_OFFSET_X + z.lx - playerPos.x, FACILITY_OFFSET_Z + z.lz - playerPos.z) > 10);
                    const zPick = (farZones.length > 0 ? farZones : FACILITY_ZONES)[Math.floor(Math.random() * (farZones.length || FACILITY_ZONES.length))];
                    e.hideTarget = new THREE.Vector3(FACILITY_OFFSET_X + zPick.lx + (Math.random() - 0.5) * 4, 0, FACILITY_OFFSET_Z + zPick.lz + (Math.random() - 0.5) * 4);
                  }
                } else {
                  const flatP = new THREE.Vector3(playerPos.x, 0, playerPos.z);
                  const sorted = [...AMBUSH_SPOTS].sort((a, b) => b.distanceTo(flatP) - a.distanceTo(flatP));
                  const pick = sorted[Math.floor(Math.random() * Math.min(3, sorted.length))];
                  e.hideTarget = pick.clone();
                }
              } else if (r < 0.78) {
                e.aiPhase = 'stutter_charge';
                e.aiTimer = 0.35 + Math.random() * 0.30;
                sound.monsterScreech();
              } else if (r < 0.88) {
                e.aiPhase = 'dash_flank';
                e.flankDir = Math.random() < 0.5 ? 1 : -1;
                e.aiTimer = 0.28 + Math.random() * 0.24;
              } else if (r < 0.95) {
                e.aiPhase = 'burst';
                e.aiTimer = 0.30 + Math.random() * 0.28;
              } else if (r < 0.98) {
                e.aiPhase = 'pause';
                e.aiTimer = 0.15 + Math.random() * 0.13;
              } else {
                e.aiPhase = 'creep';
                e.aiTimer = 0.40 + Math.random() * 0.25;
              }
            }
          }

          if (e.aiPhase === 'vanished') continue;

          e.mesh.lookAt(targetPos.x, 0, targetPos.z);

          // 12-FPS jerky PS1 step bobbing, multi-pose flip & erratic sprite twitch
          const stepped = Math.floor(e.animTime * 12) / 12;
          const bob = Math.sin(stepped * 16) * 0.06;
          e.mesh.position.y = Math.max(0, bob);
          if (e.standPlane) {
            if (e.attackAnimTimer > 0) {
              const p = e.attackAnimTimer / 0.30;
              e.standPlane.rotation.z = (e.slashDir || 1) * Math.sin(p * Math.PI * 1.5) * 0.28;
              e.mesh.scale.set(1.28, 1.24, 1);
            } else if (e.aiPhase === 'pause' || e.aiPhase === 'stutter_charge' || e.aiPhase === 'burst') {
              e.standPlane.rotation.z = (Math.sin(stepped * 47) > 0.3 ? 1 : -1) * 0.09;
              const flip = (e.aiPhase === 'burst' || e.aiPhase === 'stutter_charge') && Math.sin(stepped * 24) > 0 ? -1 : 1;
              e.standPlane.scale.x = Math.abs(e.standPlane.scale.x) * flip;
            } else {
              e.standPlane.rotation.z = 0;
              e.standPlane.scale.x = Math.abs(e.standPlane.scale.x);
            }
          }

          if (e.aiPhase === 'pause') {
            e.mesh.scale.set(1 + Math.sin(stepped * 48) * 0.08, 1 - Math.sin(stepped * 48) * 0.05, 1);
            continue;
          }

          if (dist > 1.35 || e.aiPhase === 'retreat' || e.aiPhase === 'hide') {
            if (dist > 0.2) dir.normalize();
            if (e.aiPhase === 'hide') {
              if (dist > 1.0) {
                e.mesh.position.x += dir.x * 8.8 * dt;
                e.mesh.position.z += dir.z * 8.8 * dt;
                e.mesh.scale.set(1.0, 0.92, 1);
              } else {
                e.mesh.scale.set(0.95, 0.72, 1);
              }
            } else if (e.aiPhase === 'retreat') {
              e.mesh.position.x += dir.x * 9.8 * dt;
              e.mesh.position.z += dir.z * 9.8 * dt;
              e.mesh.scale.set(1.05, 1.0, 1);
            } else if (e.aiPhase === 'stutter_charge') {
              // Rapid stop-motion horror lunge: 0.08s burst, 0.08s freeze
              const cycle = e.animTime % 0.16;
              if (cycle < 0.08) {
                e.mesh.position.x += dir.x * 13.5 * dt;
                e.mesh.position.z += dir.z * 13.5 * dt;
                e.mesh.scale.set(1.14, 1.08, 1);
              } else {
                e.mesh.scale.set(0.94, 1.08, 1);
              }
            } else if (e.aiPhase === 'dash_flank') {
              const fDir = e.flankDir || 1;
              const perpX = -dir.z * fDir;
              const perpZ = dir.x * fDir;
              e.mesh.position.x += (dir.x * 3.0 + perpX * 9.8) * dt;
              e.mesh.position.z += (dir.z * 3.0 + perpZ * 9.8) * dt;
              e.mesh.scale.set(1.08, 0.98, 1);
            } else {
              const spd = e.aiPhase === 'burst' ? 9.6 : e.aiPhase === 'creep' ? 1.8 : e.speed;
              const juke = e.aiPhase === 'burst' ? Math.sign(Math.sin(e.animTime * 22)) * 3.6 : 0;
              const perpX = -dir.z * juke;
              const perpZ = dir.x * juke;
              e.mesh.position.x += (dir.x * spd + perpX) * dt;
              e.mesh.position.z += (dir.z * spd + perpZ) * dt;
              e.mesh.scale.set(e.aiPhase === 'burst' ? 1.1 : 1, e.aiPhase === 'burst' ? 1.1 : 1, 1);
            }
          } else if (targetObj) {
            // Monster kills customer -> no cash penalty, immediately targets player next
            targetObj.alive = false;
            targetObj.state = 'downed';
            this.snapToOpenFloor(targetObj.mesh.position);
            targetObj.mesh.rotation.x = -Math.PI / 2;
            targetObj.mesh.position.y = 0.25;
            targetObj.interactable.enabled = true;
            targetObj.interactable.label = '[E] Bag Dead Customer -> Freezer';
            e.targetType = 'player';
            e.aiPhase = 'burst';
            e.aiTimer = 1.0;
            e.attackAnimTimer = 0.30;
            e.slashDir = Math.random() < 0.5 ? 1 : -1;
            sound.playerHit();
            if (this.onMonsterKilledCustomer) this.onMonsterKilledCustomer(targetObj);
          } else if (targetTrooper) {
            e.attackCooldown -= dt;
            if (e.attackCooldown <= 0) {
              e.attackCooldown = 0.7;
              e.attackAnimTimer = 0.24;
              e.slashDir = Math.random() < 0.5 ? 1 : -1;
              targetTrooper.hp -= 38;
              targetTrooper.hitFlashTimer = 0.22;
              sound.playerHit();
              if (targetTrooper.hp <= 0) {
                targetTrooper.state = 'dead';
                targetTrooper.mesh.position.y = 0.05;
                if (targetTrooper.standPlane) {
                  targetTrooper.standPlane.material.map = SPRITE_TEXTURES.downed;
                  targetTrooper.standPlane.material.color.setHex(0xffffff);
                  targetTrooper.standPlane.material.needsUpdate = true;
                  targetTrooper.standPlane.rotation.x = -Math.PI / 2;
                  targetTrooper.standPlane.position.y = 0.04;
                }
                this.onSubtitle(`${targetTrooper.callsign} KIA! Anomaly overpowered them!`);
                e.targetType = 'player';
                e.aiPhase = 'retreat';
                e.aiTimer = 3.5 + Math.random() * 1.5;
                const zPick = FACILITY_ZONES[Math.floor(Math.random() * FACILITY_ZONES.length)];
                e.retreatTarget = new THREE.Vector3(FACILITY_OFFSET_X + zPick.lx, 0, FACILITY_OFFSET_Z + zPick.lz);
              }
            }
          } else {
            e.attackCooldown -= dt;
            if (e.attackCooldown <= 0) {
              e.attackCooldown = 0.55;
              e.attackAnimTimer = 0.22;
              e.slashDir = Math.random() < 0.5 ? 1 : -1;
              e.mesh.scale.set(1.28, 1.24, 1);
              sound.playerHit();
              this.onDamageFlash();
              const dead = applyDamageToPlayer(e.damage);
              if (dead) this.onPlayerDeath('Killed by an escaped Area 51 specimen.');
            }
          }
        }
      }

      const curZ = e.mesh.position.z;
      const curX = e.mesh.position.x;
      if (e.mesh.visible && curX >= 1.0 && curX <= 4.0) {
        if ((prevZ > 6.0 && curZ <= 6.0) || (prevZ <= 6.0 && curZ > 6.0)) {
          sound.doorChime();
          if (e.kind === 'customer' && prevZ > 6.0 && curZ <= 6.0) {
            sound.playVoice('cust_enter', 1 / 3);
          }
        }
      }
      e.prevZ = curZ;
    }
  }
}
