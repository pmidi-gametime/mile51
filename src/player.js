import * as THREE from 'three';
import { gameState, settings } from './state.js';
import { sound } from './audio.js';
import { createFlameSpriteTexture } from './textures.js?v=12';

export class PlayerController {
  constructor(camera, domElement, world) {
    this.camera = camera;
    this.domElement = domElement;
    this.world = world;

    this.position = new THREE.Vector3(-3.3, 1.65, 3.2);
    this.yaw = Math.PI; // facing into store
    this.pitch = 0;
    this.roll = 0;
    this.radius = 0.36;

    this.keys = new Set();
    this.isLocked = false;
    this.stamina = 100;
    this.flashlightOn = false;
    this.bobTime = 0;
    this.recoilOffset = 0;
    this.recoilPitch = 0;
    this.muzzleTimer = 0;
    this.reloadAnim = 0;
    this.hitPunchTimer = 0;
    this.hitPunchDir = 1;
    this.isMouseDown = false;
    this.fireCooldown = 0;
    this.flameParticles = [];
    this.flameTex = createFlameSpriteTexture();

    // Built-in flashlight
    this.flashlight = new THREE.SpotLight(0xfff5dc, 0, 38, Math.PI / 5.0, 0.45, 1.0);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(512, 512);
    this.flashlight.shadow.bias = -0.002;
    this.flashlight.shadow.camera.near = 0.3;
    this.flashlight.shadow.camera.far = 36;
    this.flashlight.position.set(0, 0, 0);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, 0, -1);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Viewmodel group attached to camera
    this.viewmodel = new THREE.Group();
    this.viewmodel.position.set(0.22, -0.17, -0.44);
    this.camera.add(this.viewmodel);

    // Muzzle flash mesh + transient light
    this.muzzleFlashMesh = new THREE.Group();
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd26a, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), flashMat);
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), flashMat);
    f2.rotation.z = Math.PI / 4;
    this.muzzleFlashMesh.add(f1, f2);
    this.muzzleFlashMesh.position.set(0, 0.03, -0.34);
    this.muzzleFlashMesh.visible = false;
    this.viewmodel.add(this.muzzleFlashMesh);

    this.muzzleLight = new THREE.PointLight(0xffbb55, 0, 12);
    this.muzzleLight.position.set(0, 0.05, -0.4);
    this.viewmodel.add(this.muzzleLight);

    // Subtle fill light so PS1 hands & weapon stay readable in dark corners
    const vmFill = new THREE.PointLight(0xd8dcd0, 0.65, 1.8);
    vmFill.position.set(0.15, 0.1, -0.15);
    this.camera.add(vmFill);

    this.vmMeshes = this.buildViewmodels();
    this.raycaster = new THREE.Raycaster();
    this.currentInteractTarget = null;

    this.onFireCallback = null;
    this.onTogglePause = null;
  }

  setFlashlight(on) {
    this.flashlightOn = Boolean(on);
    this.flashlight.intensity = this.flashlightOn ? 5.0 : 0;
  }

  buildViewmodels() {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc29372, roughness: 0.85 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x3b4436, roughness: 0.9 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x24282c, metalness: 0.65, roughness: 0.35 });
    const gunMetal = new THREE.MeshStandardMaterial({ color: 0x3f464c, metalness: 0.7, roughness: 0.3 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
    const glowGreen = new THREE.MeshBasicMaterial({ color: 0x4dff6a });

    function makePs1Hands(twoHanded = false) {
      const hands = new THREE.Group();
      const rPalm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.12), skinMat);
      rPalm.position.set(0.015, -0.09, 0.08);
      const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.28), cuffMat);
      rArm.position.set(0.05, -0.15, 0.25);
      rArm.rotation.x = 0.22;
      rArm.rotation.y = -0.15;
      hands.add(rPalm, rArm);

      if (twoHanded) {
        const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.11), skinMat);
        lPalm.position.set(-0.04, -0.05, -0.08);
        const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.28), cuffMat);
        lArm.position.set(-0.14, -0.14, 0.12);
        lArm.rotation.y = 0.45;
        lArm.rotation.x = 0.18;
        hands.add(lPalm, lArm);
      } else {
        const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.085, 0.11), skinMat);
        lPalm.position.set(-0.045, -0.10, 0.10);
        const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.26), cuffMat);
        lArm.position.set(-0.12, -0.17, 0.25);
        lArm.rotation.y = 0.35;
        lArm.rotation.x = 0.22;
        hands.add(lPalm, lArm);
      }
      return hands;
    }

    const tranq = new THREE.Group();
    const tSlide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.26), gunMetal);
    tSlide.position.set(0, 0.015, -0.02);
    const tFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.22), darkSteel);
    tFrame.position.set(0, -0.022, 0);
    const tGrip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.06), darkSteel);
    tGrip.position.set(0, -0.08, 0.07);
    tGrip.rotation.x = 0.2;
    const sightL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.01, 0.01), glowGreen);
    sightL.position.set(-0.012, 0.048, 0.09);
    const sightR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.01, 0.01), glowGreen);
    sightR.position.set(0.012, 0.048, 0.09);
    const sightF = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.01), glowGreen);
    sightF.position.set(0, 0.048, -0.13);
    tranq.add(tSlide, tFrame, tGrip, sightL, sightR, sightF, makePs1Hands(false));

    const shotgun = new THREE.Group();
    const sBarrelL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.56), darkSteel);
    sBarrelL.position.set(-0.018, 0.015, -0.12);
    const sBarrelR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.56), darkSteel);
    sBarrelR.position.set(0.018, 0.015, -0.12);
    const sForend = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.05, 0.22), woodMat);
    sForend.position.set(0, -0.02, -0.10);
    const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.28), woodMat);
    sStock.position.set(0, -0.03, 0.24);
    shotgun.add(sBarrelL, sBarrelR, sForend, sStock, makePs1Hands(true));

    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x2b4545, roughness: 0.85 })
    );

    const specimen = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.26, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x3b2a2a, roughness: 0.9 })
    );

    const trash = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a1d1f, roughness: 0.9 })
    );

    const flamethrower = new THREE.Group();
    const flBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.12, 0.54),
      new THREE.MeshStandardMaterial({ color: 0xb84a1c, metalness: 0.5, roughness: 0.4 })
    );
    const flNozzle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.22), darkSteel);
    flNozzle.position.set(0, 0.01, -0.34);
    flamethrower.add(flBody, flNozzle, makePs1Hands(true));

    const ar = new THREE.Group();
    const arBody = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.10, 0.48), darkSteel);
    const arBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.24), gunMetal);
    arBarrel.position.set(0, 0.02, -0.32);
    const arMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.07), gunMetal);
    arMag.position.set(0, -0.10, -0.05);
    arMag.rotation.x = -0.2;
    ar.add(arBody, arBarrel, arMag, makePs1Hands(true));

    const aa12 = new THREE.Group();
    const aaBody = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.12, 0.50), gunMetal);
    const aaDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10), darkSteel);
    aaDrum.rotation.z = Math.PI / 2;
    aaDrum.position.set(0, -0.10, -0.05);
    aa12.add(aaBody, aaDrum, makePs1Hands(true));

    for (const m of [tranq, shotgun, bag, specimen, trash, flamethrower, ar, aa12]) {
      m.visible = false;
    }
    this.viewmodel.add(tranq, shotgun, bag, specimen, trash, flamethrower, ar, aa12);
    return { tranq, shotgun, bag, specimen, trash, flamethrower, ar, aa12 };
  }

  triggerInteract() {
    if (gameState.inVehicle) {
      this.exitVehicle();
    } else if (this.currentInteractTarget && this.currentInteractTarget.onInteract) {
      this.currentInteractTarget.onInteract();
    }
  }

  bindEvents() {
    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('contextmenu', (e) => {
      if (this.isLocked) e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (!this.isLocked) return;
      const kb = settings.keybinds || {};

      if (e.code === (kb.flashlight || 'KeyF')) {
        this.setFlashlight(!this.flashlightOn);
        sound.tone(420, 0.05, 'square', 0.05);
      } else if (e.code === (kb.slot1 || 'Digit1')) {
        gameState.selectedSlot = 0;
      } else if (e.code === (kb.slot2 || 'Digit2')) {
        gameState.selectedSlot = 1;
      } else if (e.code === (kb.slot3 || 'Digit3')) {
        gameState.selectedSlot = 2;
      } else if (e.code === (kb.slot4 || 'Digit4')) {
        gameState.selectedSlot = 3;
      } else if (e.code === (kb.slot5 || 'Digit5')) {
        gameState.selectedSlot = 4;
      } else if (e.code === (kb.interact || 'KeyE')) {
        this.triggerInteract();
      } else if (e.code === (kb.reload || 'KeyR')) {
        this.reloadEquipped();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isLocked) return;
      const sens = 0.0021 * (settings.mouseSensitivity || 1.0);
      this.yaw -= e.movementX * sens;
      this.pitch += (settings.invertY ? 1 : -1) * e.movementY * sens;
      this.pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.pitch));
    });

    window.addEventListener('mousedown', (e) => {
      if (!this.isLocked) return;
      if (e.button === 2) {
        e.preventDefault();
        this.triggerInteract();
        return;
      }
      if (e.button !== 0) return;
      if (this.currentInteractTarget && this.currentInteractTarget.id && (this.currentInteractTarget.id.startsWith('scan_item_') || this.currentInteractTarget.id === 'cash_stack')) {
        this.currentInteractTarget.onInteract();
        return;
      }
      this.isMouseDown = true;
      if (this.fireCooldown <= 0) {
        const item = gameState.slots[gameState.selectedSlot];
        this.fireEquipped();
        if (item && item.id === 'ar') this.fireCooldown = 0.11;
        else if (item && item.id === 'flamethrower') this.fireCooldown = 0.095;
        else if (item && item.id === 'aa12') this.fireCooldown = 0.24;
        else this.fireCooldown = 0.18;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.isMouseDown = false;
    });

    window.addEventListener('blur', () => {
      this.isMouseDown = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.isLocked = document.pointerLockElement === this.domElement;
      if (!this.isLocked) {
        this.isMouseDown = false;
        if (this.onTogglePause) this.onTogglePause();
      }
    });
  }

  requestLock() {
    if (this.domElement.requestPointerLock) {
      try {
        Promise.resolve(this.domElement.requestPointerLock()).catch(() => {});
      } catch {
        // Ignore pointer lock rejections in restricted environments
      }
    }
  }

  exitLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  resetPose(x = -3.3, z = 3.2, yaw = Math.PI) {
    this.position.set(x, 1.65, z);
    this.yaw = yaw;
    this.pitch = 0;
    this.roll = 0;
    this.stamina = 100;
    if (this.hitPunchTimer > 0) {
      this.hitPunchTimer = Math.max(0, this.hitPunchTimer - dt);
    }
    this.syncCamera();
  }

  reloadEquipped() {
    const item = gameState.slots[gameState.selectedSlot];
    if (!item || item.type !== 'weapon') return;
    if (item.ammo >= item.magSize || item.reserve <= 0) return;
    const needed = item.magSize - item.ammo;
    const load = Math.min(needed, item.reserve);
    item.ammo += load;
    item.reserve -= load;
    this.reloadAnim = 0.45;
    sound.reload();
  }

  fireEquipped() {
    const item = gameState.slots[gameState.selectedSlot];
    if (!item || item.type !== 'weapon') return;
    if (item.ammo <= 0) {
      this.reloadEquipped();
      return;
    }
    item.ammo -= 1;
    this.recoilOffset = 0.09;
    this.recoilPitch = 0.16;
    this.muzzleTimer = 0.065;
    if (item.id === 'tranq') sound.tranqShot();
    else if (item.id === 'shotgun' || item.id === 'aa12') sound.shotgunBlast();
    else if (item.id === 'ar') sound.arShot();
    else if (item.id === 'flamethrower') {
      sound.flamethrowerBurst();
      this.spawnFlameBurst();
    }

    if (this.onFireCallback) {
      this.onFireCallback(item);
    }
  }

  triggerHitPunch() {
    this.hitPunchTimer = 0.24;
    this.hitPunchDir = Math.random() < 0.5 ? 1 : -1;
  }

  syncCamera() {
    this.camera.position.copy(this.position);
    this.camera.rotation.order = 'YXZ';
    const punch = this.hitPunchTimer > 0 ? Math.sin((this.hitPunchTimer / 0.24) * Math.PI) : 0;
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch - punch * 0.05;
    this.camera.rotation.z = this.roll + this.hitPunchDir * punch * 0.16;
  }

  isPositionClear(x, z) {
    const r = this.radius;
    if (x < -210 || x > 210 || z < -80 || z > 75) return false;
    for (const c of this.world.colliders) {
      if (c.disabled) continue;
      const closestX = Math.max(c.minX, Math.min(x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  }

  tryMicroTeleport() {
    for (let attempt = 0; attempt < 8; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 0.8 + Math.random() * 0.9;
      const nx = this.position.x + Math.cos(angle) * dist;
      const nz = this.position.z + Math.sin(angle) * dist;
      if (this.isPositionClear(nx, nz)) {
        this.position.x = nx;
        this.position.z = nz;
        if (this.hitPunchTimer > 0) {
      this.hitPunchTimer = Math.max(0, this.hitPunchTimer - dt);
    }
    this.syncCamera();
        return true;
      }
    }
    return false;
  }

  updateViewmodel(dt, moving) {
    const item = gameState.slots[gameState.selectedSlot];
    for (const key of Object.keys(this.vmMeshes)) {
      this.vmMeshes[key].visible = false;
    }
    if (item) {
      if (item.id === 'tranq') this.vmMeshes.tranq.visible = true;
      else if (item.id === 'shotgun') this.vmMeshes.shotgun.visible = true;
      else if (item.id === 'specimen_bag') this.vmMeshes.bag.visible = true;
      else if (item.id === 'bagged_specimen') this.vmMeshes.specimen.visible = true;
      else if (item.id === 'trash_bag') this.vmMeshes.trash.visible = true;
      else if (item.id === 'flamethrower') this.vmMeshes.flamethrower.visible = true;
      else if (item.id === 'ar') this.vmMeshes.ar.visible = true;
      else if (item.id === 'aa12') this.vmMeshes.aa12.visible = true;
    }

    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 0.45);
    this.recoilPitch = Math.max(0, this.recoilPitch - dt * 1.1);
    this.reloadAnim = Math.max(0, this.reloadAnim - dt);
    this.muzzleTimer = Math.max(0, this.muzzleTimer - dt);

    const flashActive = this.muzzleTimer > 0 && item && item.type === 'weapon';
    this.muzzleFlashMesh.visible = Boolean(flashActive);
    this.muzzleLight.intensity = flashActive ? 5.5 : 0;
    if (flashActive) this.muzzleFlashMesh.rotation.z += dt * 28;

    if (moving) this.bobTime += dt * 9;
    const bobY = moving ? Math.sin(this.bobTime) * 0.015 : Math.sin(performance.now() * 0.002) * 0.003;
    const bobX = moving ? Math.cos(this.bobTime * 0.5) * 0.012 : 0;
    const reloadDip = this.reloadAnim > 0 ? Math.sin((this.reloadAnim / 0.45) * Math.PI) * 0.14 : 0;
    this.viewmodel.position.set(0.22 + bobX, -0.17 + bobY - reloadDip, -0.44 + this.recoilOffset);
    this.viewmodel.rotation.x = this.recoilPitch - reloadDip * 1.4;
  }

  updateInteractTarget(extraTargets = []) {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const all = [...this.world.interactables, ...extraTargets].filter((i) => i.enabled && i.mesh && i.mesh.visible);
    const meshes = all.map((i) => i.mesh);
    const hits = this.raycaster.intersectObjects(meshes, true);
    this.currentInteractTarget = null;
    if (hits.length > 0) {
      const hit = hits[0];
      let match = null;
      let cur = hit.object;
      while (cur && !match) {
        match = all.find((i) => i.mesh === cur);
        cur = cur.parent;
      }
      if (match && hit.distance <= (match.range || 3.0)) {
        this.currentInteractTarget = match;
      }
    }
  }

  enterVehicle() {
    gameState.inVehicle = true;
    this.vehicleSpeed = 0;
    this.viewmodel.visible = false;
    const civic = this.world.meshes.civic;
    this.position.set(civic.position.x, 1.5, civic.position.z);
    this.yaw = civic.rotation.y;
    if (this.hitPunchTimer > 0) {
      this.hitPunchTimer = Math.max(0, this.hitPunchTimer - dt);
    }
    this.syncCamera();
  }

  exitVehicle() {
    gameState.inVehicle = false;
    this.viewmodel.visible = true;
    const civic = this.world.meshes.civic;
    this.position.set(civic.position.x - 1.6, 1.65, civic.position.z);
    if (this.hitPunchTimer > 0) {
      this.hitPunchTimer = Math.max(0, this.hitPunchTimer - dt);
    }
    this.syncCamera();
  }

  spawnFlameBurst() {
    const sc = (this.world && this.world.scene) || this.camera.parent;
    if (!sc) return;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    const origin = this.camera.position.clone()
      .addScaledVector(forward, 0.72)
      .addScaledVector(right, 0.2)
      .addScaledVector(up, -0.14);

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.flameTex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(origin).addScaledVector(forward, i * 0.12);
      const startScale = 0.24 + Math.random() * 0.12;
      sp.scale.set(startScale, startScale, 1);
      sc.add(sp);

      const vel = forward.clone().multiplyScalar(11.5 + Math.random() * 4.5)
        .addScaledVector(right, (Math.random() - 0.5) * 1.9)
        .addScaledVector(up, (Math.random() - 0.35) * 1.4 + 0.55);

      this.flameParticles.push({
        sprite: sp,
        vel,
        age: 0,
        life: 0.28 + Math.random() * 0.14,
        startScale,
      });
    }
  }

  updateFlameParticles(dt) {
    const sc = (this.world && this.world.scene) || this.camera.parent;
    for (let i = this.flameParticles.length - 1; i >= 0; i--) {
      const p = this.flameParticles[i];
      p.age += dt;
      if (p.age >= p.life) {
        if (sc) sc.remove(p.sprite);
        p.sprite.material.dispose();
        this.flameParticles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.vel.y += 1.8 * dt;
      const s = p.startScale + t * 0.72;
      p.sprite.scale.set(s, s, 1);
      p.sprite.material.opacity = Math.max(0, (1 - t) * 0.95);
      p.sprite.material.rotation += dt * 7;
    }
  }

  update(dt, extraInteractables = []) {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.updateFlameParticles(dt);

    if (!this.isLocked) {
      if (this.hitPunchTimer > 0) {
      this.hitPunchTimer = Math.max(0, this.hitPunchTimer - dt);
    }
    this.syncCamera();
      return;
    }

    if (this.isMouseDown && !gameState.inVehicle && this.fireCooldown <= 0) {
      const item = gameState.slots[gameState.selectedSlot];
      if (item && (item.id === 'ar' || item.id === 'flamethrower' || item.id === 'aa12')) {
        this.fireEquipped();
        if (item.id === 'ar') this.fireCooldown = 0.11;
        else if (item.id === 'flamethrower') this.fireCooldown = 0.095;
        else this.fireCooldown = 0.24;
      }
    }

    const kb = settings.keybinds || {};
    if (gameState.inVehicle) {
      const civic = this.world.meshes.civic;
      const hasFuel = gameState.hasReplacementCar || gameState.civicFuel > 0;
      if (this.keys.has(kb.forward || 'KeyW') && hasFuel) {
        this.vehicleSpeed = Math.min(18, (this.vehicleSpeed || 0) + 16 * dt);
      } else if (this.keys.has(kb.backward || 'KeyS') && hasFuel) {
        this.vehicleSpeed = Math.max(-7, (this.vehicleSpeed || 0) - 14 * dt);
      } else {
        this.vehicleSpeed = (this.vehicleSpeed || 0) * Math.max(0, 1 - 3.5 * dt);
      }

      if (Math.abs(this.vehicleSpeed) > 0.3) {
        const turnDir = this.vehicleSpeed >= 0 ? 1 : -1;
        if (this.keys.has(kb.left || 'KeyA')) civic.rotation.y += 1.8 * dt * turnDir;
        if (this.keys.has(kb.right || 'KeyD')) civic.rotation.y -= 1.8 * dt * turnDir;
        if (!gameState.hasReplacementCar) {
          gameState.civicFuel = Math.max(0, gameState.civicFuel - Math.abs(this.vehicleSpeed) * 0.22 * dt);
        }
      }

      const fwdX = -Math.sin(civic.rotation.y);
      const fwdZ = -Math.cos(civic.rotation.y);
      const nx = Math.max(-18, Math.min(18, civic.position.x + fwdX * this.vehicleSpeed * dt));
      const nz = Math.max(-62, Math.min(52, civic.position.z + fwdZ * this.vehicleSpeed * dt));
      // Keep car outside the convenience store footprint (x -11..9, z -7..7)
      if (!(nx > -11 && nx < 9 && nz > -7 && nz < 7)) {
        civic.position.x = nx;
        civic.position.z = nz;
      } else {
        this.vehicleSpeed = 0;
      }
      this.position.set(civic.position.x, 1.55, civic.position.z);
      if (this.hitPunchTimer > 0) {
      this.hitPunchTimer = Math.max(0, this.hitPunchTimer - dt);
    }
    this.syncCamera();
      this.currentInteractTarget = null;
      return;
    }

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const move = new THREE.Vector3();
    if (this.keys.has(kb.forward || 'KeyW')) move.add(forward);
    if (this.keys.has(kb.backward || 'KeyS')) move.sub(forward);
    if (this.keys.has(kb.right || 'KeyD')) move.add(right);
    if (this.keys.has(kb.left || 'KeyA')) move.sub(right);

    const moving = move.lengthSq() > 0;
    if (moving) move.normalize();

    const sprintKey = kb.sprint || 'ShiftLeft';
    const wantSprint = (this.keys.has(sprintKey) || (sprintKey === 'ShiftLeft' && this.keys.has('ShiftRight'))) && moving && this.stamina > 5;
    if (wantSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 28);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 18);
    }

    const speed = wantSprint ? 6.2 : 3.7;
    const stepX = move.x * speed * dt;
    const stepZ = move.z * speed * dt;

    if (this.isPositionClear(this.position.x + stepX, this.position.z)) {
      this.position.x += stepX;
    }
    if (this.isPositionClear(this.position.x, this.position.z + stepZ)) {
      this.position.z += stepZ;
    }

    if (this.hitPunchTimer > 0) {
      this.hitPunchTimer = Math.max(0, this.hitPunchTimer - dt);
    }
    this.syncCamera();
    this.updateViewmodel(dt, moving);
    this.updateInteractTarget(extraInteractables);
  }
}
