import * as THREE from 'three';
import { sound } from './audio.js';
import { ChoreManager } from './chores.js?v=2';
import { DayDirector } from './days.js?v=11';
import { EntityManager } from './entities.js?v=21';
import { PlayerController } from './player.js?v=12';
import {
  addCash,
  ARMORY_CATALOG,
  createSpecimenBagItem,
  createWeaponItem,
  FREEZER_DECAY_SECONDS,
  gameState,
  giveItemToFreeSlot,
  hasSavedGame,
  loadSavedGame,
  resetKeybinds,
  resetStateForNewGame,
  restoreFromDayStart,
  saveGame,
  setBrightness,
  setKeybind,
  setMouseSensitivity,
  settings,
  snapshotForDayStart,
  toggleInvertY,
  formatKeyCode,
  KEYBIND_LABELS,
} from './state.js';
import { HarvestMinigame } from './minigames.js';
import { createTextures } from './textures.js?v=12';
import { UIController } from './ui.js?v=4';
import { buildWorld } from './world.js?v=12';
import { buildMaze } from './maze.js';
import { buildFacility, FACILITY_OFFSET_X, FACILITY_OFFSET_Z, FACILITY_SIDE_ROOMS, FACILITY_ZONES, getFacilityZoneAt } from './facility.js?v=3';

const canvas = document.getElementById('webgl-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 0.7)); // gritty PS1-style low-res feel
renderer.toneMapping = THREE.LinearToneMapping;
renderer.toneMappingExposure = settings.brightness;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c0908);
scene.fog = new THREE.FogExp2(0x0e0a09, 0.021);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 140);
scene.add(camera);

const textures = createTextures();
const world = buildWorld(scene, textures, (msg) => ui.showSubtitle(msg));
const maze = buildMaze(scene, textures);
const facility = buildFacility(scene, textures);
const ui = new UIController();
const player = new PlayerController(camera, canvas, world);
player.bindEvents();

let mode = 'title'; // title | intro | day_walkin | day_walkout | cleaner_intro | playing | modal | dialogue | paused | dead | summary
let dayStartSnap = null;
let introTimer = 0;
let cutsceneChimePlayed = false;
let pendingWalkInDay = 1;
let ignorePauseUntil = 0;
let dialogueContinueCb = null;
const ENABLE_SANITY = false;
let sanityWarned = false;
let monsterBlackoutActive = false;
let shiftClockSec = 0;
let cleanerCutsceneTarget = null;
let cleanerCutsceneDone = null;
let cleanerHoldTimer = 0;
let day15MorphPhase = 0;
let day15ChimePlayed = false;
let day15GlitchPlayed = false;
let day15BossProp = null;
let day15BloodAdded = false;
const sanityFxEl = document.getElementById('sanity-fx');

function startCleanerIntroCutscene(cleanerEnt, onDone) {
  ignorePauseUntil = performance.now() + 500;
  mode = 'cleaner_intro';
  introTimer = 0;
  cleanerHoldTimer = 0;
  cleanerCutsceneTarget = cleanerEnt;
  cleanerCutsceneDone = onDone;
  if (cleanerEnt && cleanerEnt.mesh) {
    cleanerEnt.mesh.position.set(2.5, 0, 8.2);
    cleanerEnt.prevZ = 8.2;
  }
  player.exitLock();
  ui.el.hud.classList.add('hidden');
  ui.el.introCaption.textContent = 'A towering man in a dark suit and sunglasses steps through the front door...';
  ui.el.introOverlay.classList.remove('hidden');
}

function startDay15MorphCutscene(cleanerEnt, onDone) {
  ignorePauseUntil = performance.now() + 500;
  mode = 'day15_morph';
  introTimer = 0;
  day15MorphPhase = 0;
  day15ChimePlayed = false;
  day15GlitchPlayed = false;
  day15BloodAdded = false;
  if (day15BossProp && day15BossProp.group) {
    scene.remove(day15BossProp.group);
  }
  day15BossProp = null;
  cleanerCutsceneTarget = cleanerEnt;
  cleanerCutsceneDone = onDone;
  if (cleanerEnt && cleanerEnt.mesh) {
    cleanerEnt.mesh.position.set(2.5, 0, 8.2);
    cleanerEnt.prevZ = 8.2;
    cleanerEnt.mesh.scale.set(1, 1, 1);
  }
  player.exitLock();
  ui.el.hud.classList.add('hidden');
  ui.el.introCaption.textContent = 'The Cleaner stumbles through the front door, blood-soaked and looking back in terror...';
  ui.el.introOverlay.classList.remove('hidden');
}

function openDialogue(speaker, title, htmlBody, onContinue = null, altBtn = null) {
  if (mode !== 'playing' && mode !== 'modal') return;
  mode = 'dialogue';
  dialogueContinueCb = onContinue;
  player.exitLock();
  document.getElementById('dialogue-speaker').textContent = speaker;
  document.getElementById('dialogue-title').textContent = title;
  document.getElementById('dialogue-content').innerHTML = htmlBody;
  const altEl = document.getElementById('btn-dialogue-alt');
  const contEl = document.getElementById('btn-dialogue-continue');
  if (altEl) {
    if (altBtn) {
      altEl.textContent = altBtn.label;
      altEl.classList.remove('hidden');
      altEl.onclick = () => {
        dialogueContinueCb = null;
        closeDialogue();
        if (altBtn.onClick) altBtn.onClick();
      };
      if (contEl) contEl.textContent = 'CHOOSE HEAT VISOR [V]';
    } else {
      altEl.classList.add('hidden');
      altEl.onclick = null;
      if (contEl) contEl.textContent = 'CONTINUE [SPACE]';
    }
  }
  document.getElementById('dialogue-modal').classList.remove('hidden');
}

function closeDialogue() {
  if (mode !== 'dialogue') return;
  ignorePauseUntil = performance.now() + 400;
  document.getElementById('dialogue-modal').classList.add('hidden');
  mode = 'playing';
  const cb = dialogueContinueCb;
  dialogueContinueCb = null;
  if (cb) cb();
  try { player.requestLock(); } catch {}
}

function onPlayerDeath(reason, title = 'YOU DIED') {
  if (gameState.day === 25) {
    sound.playVoice('cleaner_day25_death', 1.0);
  }
  mode = 'dead';
  player.exitLock();
  ui.el.hud.classList.add('hidden');
  ui.el.phoneModal.classList.add('hidden');
  ui.el.fridgeModal.classList.add('hidden');
  ui.el.deathTitle.textContent = title;
  ui.el.deathReason.textContent = reason;
  ui.el.deathScreen.classList.remove('hidden');
}

const entities = new EntityManager(
  scene,
  world.colliders,
  (msg) => ui.showSubtitle(msg),
  onPlayerDeath,
  () => {
    ui.flashDamage();
    player.triggerHitPunch();
    if (ENABLE_SANITY) gameState.sanity = Math.max(0, gameState.sanity - 7);
  },
  (ent) => director.onCustomerKilled(ent),
  () => director.onWitnessPanic(),
  (ent) => {
    if (ENABLE_SANITY) gameState.sanity = Math.max(0, gameState.sanity - 12);
    director.onMonsterKilledCustomer(ent);
  },
  () => director.onSpecimenBagged(),
  () => director.onCustomerUsedBathroom(),
  () => director.onCustomerUsedTrash()
);

const chores = new ChoreManager(
  world,
  (msg) => ui.showSubtitle(msg),
  (label, pct) => ui.setProgress(label, pct),
  (choreId) => director.onChoreActivity(choreId)
);

const director = new DayDirector(
  world,
  entities,
  chores,
  (msg) => ui.showSubtitle(msg),
  (speaker, title, html, cb, altBtn) => openDialogue(speaker, title, html, cb, altBtn),
  (cleanerEnt, onDone) => startCleanerIntroCutscene(cleanerEnt, onDone)
);

director.onDay1Peek = () => {
  if (mode !== 'playing' || gameState.day !== 1) return;
  world.setStorePower(false);
  player.setFlashlight(true);
  sound.glitchBurst();
  sound.ventRattle();
  entities.spawnPeekMonster(4.6, -3.45, () => {
    if (gameState.day === 1 && !gameState.powerOut) {
      world.setStorePower(true);
      player.setFlashlight(false);
      sound.playVoice('mc_day1_peek', 1.0);
      ui.showSubtitle('...Was something just peeking over the back aisle?');
    }
  });
};

director.onDay15Morph = (cleanerEnt, onDone) => startDay15MorphCutscene(cleanerEnt, onDone);

entities.onMonsterTeleport = () => {
  sound.glitchBurst();
  if (gameState.day >= 16 && gameState.day <= 21) {
    facility.triggerTeleportFlicker(1.2);
  } else {
    world.triggerTeleportFlicker(1.15);
  }
};

facility.setOnDoorOpened((roomId) => {
  if (roomId && entities.triggerRoomJumpScare(roomId)) {
    player.triggerHitPunch();
    facility.triggerTeleportFlicker(1.3);
    ui.showSubtitle('AMBUSH! Something was hiding right behind that door!');
  }
});

const harvestMinigame = new HarvestMinigame(
  (msg) => {
    chores.completeChore('research_or_freeze');
    ui.showSubtitle(msg);
  },
  () => {
    mode = 'playing';
    player.requestLock();
  }
);

function renderArmoryModal() {
  ui.el.armoryCash.textContent = gameState.cash < 0
    ? `-$${Math.abs(gameState.cash).toLocaleString()}`
    : `$${gameState.cash.toLocaleString()}`;

  ui.el.armoryOwnedList.innerHTML = '';
  for (const wId of gameState.ownedWeapons) {
    const btn = document.createElement('button');
    btn.className = 'btn-day';
    btn.textContent = `EQUIP ${wId.toUpperCase()} -> SLOT ${gameState.selectedSlot + 1}`;
    btn.onclick = () => {
      gameState.slots[gameState.selectedSlot] = createWeaponItem(wId);
      sound.pickup();
      ui.showSubtitle(`Equipped ${wId} in Slot ${gameState.selectedSlot + 1}.`);
    };
    ui.el.armoryOwnedList.appendChild(btn);
  }

  ui.el.armoryCatalog.innerHTML = '';
  for (const item of ARMORY_CATALOG) {
    const card = document.createElement('div');
    card.className = 'armory-item';
    card.innerHTML = `<div><b>${item.name}</b></div><div class="muted-note">${item.desc}</div><div class="price">$${item.price.toLocaleString()}</div>`;
    const buyBtn = document.createElement('button');
    buyBtn.className = 'btn-primary';
    buyBtn.textContent = 'BUY';
    buyBtn.onclick = () => buyArmoryItem(item);
    card.appendChild(buyBtn);
    ui.el.armoryCatalog.appendChild(card);
  }
}

function buyArmoryItem(item) {
  if (gameState.cash < item.price) {
    ui.showSubtitle('Not enough cash!');
    return;
  }
  gameState.cash -= item.price;
  sound.registerBeep();

  if (item.id === 'ammo_tranq') {
    for (const s of gameState.slots) if (s && s.id === 'tranq') s.reserve += 12;
  } else if (item.id === 'ammo_shotgun') {
    for (const s of gameState.slots) if (s && (s.id === 'shotgun' || s.id === 'aa12')) s.reserve += 8;
  } else if (item.id === 'ammo_flame') {
    for (const s of gameState.slots) if (s && s.id === 'flamethrower') s.reserve += 30;
  } else if (item.id === 'ammo_ar') {
    for (const s of gameState.slots) if (s && s.id === 'ar') s.reserve += 45;
  } else if (item.id === 'gas_can') {
    gameState.civicFuel = Math.min(100, gameState.civicFuel + 50);
  } else if (item.id === 'water') {
    gameState.fridgeWater += 1;
  } else if (item.id === 'cigs') {
    gameState.fridgeCigs += 1;
  } else if (item.id === 'health_pills') {
    gameState.health = Math.min(gameState.maxHealth, gameState.health + 50);
  } else if (item.id === 'body_armor') {
    gameState.armor = 30;
  } else if (item.id === 'replacement_car') {
    gameState.hasReplacementCar = true;
    world.meshes.civicBodyMat.color.setHex(0x2b6e44);
  } else if (item.id === 'security_cameras') {
    gameState.hasCameras = true;
  } else if (item.id === 'heat_visor') {
    gameState.hasHeatVisor = true;
  } else if (['flamethrower', 'ar', 'aa12'].includes(item.id)) {
    if (!gameState.ownedWeapons.includes(item.id)) gameState.ownedWeapons.push(item.id);
    giveItemToFreeSlot(createWeaponItem(item.id));
  }
  ui.showSubtitle(`Purchased ${item.name}!`);
  renderArmoryModal();
}

player.onFireCallback = (weaponItem) => entities.handlePlayerShot(weaponItem, camera);
player.onTogglePause = () => {
  if (mode === 'playing' && performance.now() > ignorePauseUntil) {
    mode = 'paused';
    ui.el.pauseModal.classList.remove('hidden');
  }
};

// --- REGISTER WORLD INTERACTABLES ---
world.registerInteractable('phone', world.meshes.phone, '[E] Use Wall Phone (Clock In/Out / Cleaner)', () => {
  mode = 'modal';
  player.exitLock();
  ui.el.inputEmpId.value = '';
  ui.el.phoneModal.classList.remove('hidden');
  setTimeout(() => ui.el.inputEmpId.focus(), 50);
});

world.registerInteractable('register', world.meshes.register, '[E] Cash Register', () => {
  director.onRegisterInteract();
});

world.registerInteractable('cash_stack', world.meshes.cashStack, '[E] Collect Cash', () => {
  director.collectCounterCash();
});

world.registerInteractable('bag_stack', world.meshes.bagStack, '[E] Grab Specimen Bag (1 Slot)', () => {
  const idx = giveItemToFreeSlot(createSpecimenBagItem());
  if (idx === -1) {
    ui.showSubtitle('All 5 inventory slots are full!');
  } else {
    gameState.selectedSlot = idx;
    sound.pickup();
    ui.showSubtitle('Grabbed a Specimen Bag. Walk up to a downed specimen and press [E] to bag it.');
  }
});

function syncGunRackVisuals() {
  const rack = world.meshes.gunRack;
  if (!rack) return;
  if (rack.userData.updateRackWeapons) {
    rack.userData.updateRackWeapons(gameState.gunRack);
  }
}

function renderGunRackModal() {
  const eqEl = document.getElementById('gunrack-equipped-list');
  const stEl = document.getElementById('gunrack-stored-list');
  if (!eqEl || !stEl) return;

  eqEl.innerHTML = '';
  let hasEquippedWeapon = false;
  gameState.slots.forEach((item, slotIdx) => {
    if (item && item.type === 'weapon') {
      hasEquippedWeapon = true;
      const btn = document.createElement('button');
      btn.className = 'btn-day';
      btn.textContent = `STORE SLOT ${slotIdx + 1}: ${item.name.toUpperCase()} (${item.ammo}/${item.reserve})`;
      btn.onclick = () => {
        gameState.gunRack.push(item);
        gameState.slots[slotIdx] = null;
        sound.pickup();
        syncGunRackVisuals();
        renderGunRackModal();
        ui.showSubtitle(`Hung ${item.name} on the Gun Rack.`);
      };
      eqEl.appendChild(btn);
    }
  });
  if (!hasEquippedWeapon) {
    eqEl.innerHTML = '<span class="muted-note">No weapons currently in your 5 inventory slots.</span>';
  }

  stEl.innerHTML = '';
  if (gameState.gunRack.length === 0) {
    stEl.innerHTML = '<span class="muted-note">Gun Rack is empty.</span>';
  } else {
    gameState.gunRack.forEach((item, rackIdx) => {
      const btn = document.createElement('button');
      btn.className = 'btn-primary';
      btn.textContent = `TAKE ${item.name.toUpperCase()} (${item.ammo}/${item.reserve})`;
      btn.onclick = () => {
        const freeIdx = giveItemToFreeSlot(item);
        if (freeIdx === -1) {
          ui.showSubtitle('All 5 inventory slots are full!');
          return;
        }
        gameState.gunRack.splice(rackIdx, 1);
        gameState.selectedSlot = freeIdx;
        sound.pickup();
        syncGunRackVisuals();
        renderGunRackModal();
        ui.showSubtitle(`Equipped ${item.name} into Slot ${freeIdx + 1}.`);
      };
      stEl.appendChild(btn);
    });
  }
}

world.registerInteractable('gun_rack', world.meshes.gunRack, '[E] Use Gun Rack (Store / Take Weapons)', () => {
  mode = 'modal';
  player.exitLock();
  renderGunRackModal();
  document.getElementById('gunrack-modal').classList.remove('hidden');
}, 3.2);

world.registerInteractable('mini_fridge', world.meshes.miniFridge, '[E] Open Mini Fridge (Water & Cigarettes)', () => {
  mode = 'modal';
  player.exitLock();
  ui.el.fridgeModal.classList.remove('hidden');
});

world.registerInteractable('restock', world.meshes.restockMarker, '[E] Restock Shelf', () => {
  chores.interactRestock();
});

world.registerInteractable('bath_grime', world.meshes.bathGrime, '[E] Clean Bathroom Floor', () => {
  chores.interactBathroom();
});

world.registerInteractable('trash_bin', world.meshes.trashBin, '[E] Trash Can (Grab Trash / Discard Bag)', () => {
  chores.interactTrashBin();
});

world.registerInteractable('dumpster', world.meshes.dumpster, '[E] Toss Trash or Bagged Body in Dumpster', () => {
  chores.interactDumpster();
});

world.registerInteractable('blood_mess', world.meshes.bloodMess, '[E] Wipe Blood Mess', () => {
  chores.interactBloodMess();
});

world.registerInteractable('freezer_pad', world.meshes.freezerPad, '[E] Place Bagged Specimen in Walk-In Freezer', () => {
  const idx = gameState.slots.findIndex((s) => s && s.id === 'bagged_specimen');
  if (idx === -1) {
    ui.showSubtitle('Carry a Bagged Specimen here to store it in the Walk-In Freezer.');
    return;
  }
  if (gameState.freezerSpecimens.length >= 3) {
    ui.showSubtitle('Walk-In Freezer is full (3 max)! Call the Cleaner (555-0151) or dump a body in the Back Dumpster.');
    return;
  }
  const spec = gameState.slots[idx];
  gameState.slots[idx] = null;
  gameState.freezerSpecimens.push({
    variant: spec.variant,
    alive: spec.alive,
    isWitness: Boolean(spec.isWitness),
    decayLeft: FREEZER_DECAY_SECONDS,
    maxDecay: FREEZER_DECAY_SECONDS,
  });
  chores.completeChore('research_or_freeze');
  sound.pickup();
  ui.showSubtitle(`Stored ${spec.variant} in Walk-In Freezer. Call Cleaner before it expires!`);
}, 3.5);

world.registerInteractable('autopsy_table', world.meshes.autopsyTable, '[E] Harvest Dead Specimen (Autopsy Lab)', () => {
  if (gameState.day === 20 && chores.hasChore('d20_files')) {
    chores.completeChore('d20_files');
    sound.pickup();
    openDialogue(
      'PROJECT MINOTAUR DOSSIER',
      'CLASSIFIED SURGICAL LOGS',
      `<p>You copy the encrypted Project Minotaur logs: agents who glitch too severely or ask too many questions are "retired" into forced mutation vats.</p>
      <p>Now head outside to the <b>Desert Generator [E]</b> and trigger the containment override!</p>`
    );
    return;
  }
  if (gameState.day < 7) {
    ui.showSubtitle('Autopsy Lab unlocks on Day 7.');
    return;
  }
  const idx = gameState.slots.findIndex((s) => s && s.id === 'bagged_specimen' && !s.alive);
  if (idx === -1) {
    ui.showSubtitle('Bring a Bagged DEAD specimen here to harvest research data.');
    return;
  }
  gameState.slots[idx] = null;
  mode = 'modal';
  player.exitLock();
  harvestMinigame.open();
}, 3.2);

world.registerInteractable('wardrobe', world.meshes.wardrobe, '[E] Open Armory Wardrobe', () => {
  if (gameState.day === 22 && chores.hasChore('d22_rogue')) {
    chores.completeChore('d22_rogue');
    ui.showSubtitle('Scavenged Armory stash! Clock out on the Wall Phone to prepare for your Last Stand.');
  }
  mode = 'modal';
  player.exitLock();
  renderArmoryModal();
  ui.el.armoryModal.classList.remove('hidden');
}, 3.0);

world.registerInteractable('generator', world.meshes.generator, '[E] Restart Desert Generator', () => {
  director.onGeneratorInteract();
}, 3.5);

world.registerInteractable('civic', world.meshes.civic, '[E] Drive Honda Civic', () => {
  player.enterVehicle();
}, 3.8);

world.registerInteractable('warehouse_drop', world.meshes.warehouseDrop, '[E] Drop Off Warehouse Delivery', () => {
  director.onWarehouseDropInteract();
}, 3.5);

// Wire Government Containment Facility interactables (Days 16-21)
for (const fi of facility.interactables) {
  if (fi.id === 'fac_phone') {
    fi.onInteract = () => {
      mode = 'modal';
      player.exitLock();
      ui.el.inputEmpId.value = '';
      ui.el.phoneModal.classList.remove('hidden');
      setTimeout(() => ui.el.inputEmpId.focus(), 50);
    };
  } else if (fi.id === 'fac_tacmap') {
    fi.onInteract = () => {
      openTacMapModal();
    };
  } else if (fi.id === 'fac_freezer') {
    fi.onInteract = () => {
      const sel = gameState.slots[gameState.selectedSlot];
      const idx = (sel && sel.id === 'bagged_specimen')
        ? gameState.selectedSlot
        : gameState.slots.findIndex((s) => s && s.id === 'bagged_specimen');
      if (idx === -1) {
        ui.showSubtitle('No bagged specimen in inventory to deposit into Cold Storage.');
        return;
      }
      const item = gameState.slots[idx];
      gameState.slots[idx] = null;
      const bounty = item.isWitness ? 0 : (item.alive ? 1500 : 500);
      if (bounty > 0) addCash(bounty, `Facility Cold Storage (${item.variant})`);
      sound.pickup();
      ui.showSubtitle(`Deposited ${item.variant} into Facility Cold Storage (+$${bounty}).`);
    };
  } else if (fi.id === 'fac_armory') {
    fi.onInteract = () => {
      mode = 'modal';
      player.exitLock();
      renderArmoryModal();
      ui.el.armoryModal.classList.remove('hidden');
    };
  } else if (fi.id === 'fac_minotaur_term') {
    fi.onInteract = () => {
      if (gameState.day === 20 && chores.hasChore('d20_files')) {
        chores.completeChore('d20_files');
        sound.pickup();
        openDialogue(
          'PROJECT MINOTAUR DOSSIER',
          'CLASSIFIED SURGICAL LOGS',
          `<p>You copy the encrypted Project Minotaur logs: agents who glitch too severely or ask too many questions are "retired" into forced mutation vats.</p>
          <p>Now hit the <b>Containment Override Panel [E]</b> on the East Wing wall!</p>`
        );
      } else {
        ui.showSubtitle('Facility Terminal: Clearance verified. No active files to download.');
      }
    };
  } else if (fi.id === 'fac_override') {
    fi.onInteract = () => {
      if (gameState.day === 20 && chores.hasChore('generator')) {
        chores.completeChore('generator');
        sound.glitchBurst();
        ui.showSubtitle('Containment Override triggered! Return to the Command Terminal and clock out.');
      } else {
        ui.showSubtitle('Containment Override Panel: Armed.');
      }
    };
  }
}

// --- GAME FLOW ---
function beginDayPlay(dayNum) {
  gameState.day = dayNum;
  sanityWarned = false;
  monsterBlackoutActive = false;
  shiftClockSec = 0;
  gameState.heatVisorOn = false;
  gameState.squadCommand = 'follow';
  const thermEl = document.getElementById('thermal-overlay');
  if (thermEl) thermEl.classList.add('hidden');
  entities.setThermalVision(false);
  const squadHud = document.getElementById('squad-hud');
  if (squadHud) squadHud.classList.toggle('hidden', ![16, 17, 18, 21].includes(dayNum));
  const squadLbl = document.getElementById('squad-cmd-label');
  if (squadLbl) squadLbl.textContent = 'MODE: FOLLOW';

  // Strip old maze & facility colliders, enable only on their respective days
  const isFacilityDay = gameState.day >= 16 && gameState.day <= 21;
  for (let i = world.colliders.length - 1; i >= 0; i--) {
    if (world.colliders[i].tag === 'maze_wall' || world.colliders[i].tag === 'facility_wall') {
      world.colliders.splice(i, 1);
    }
  }
  maze.group.visible = dayNum === 25;
  facility.group.visible = isFacilityDay;
  if (isFacilityDay) {
    facility.updateLighting(false, 0);
    facility.setBlastDoorOpen(false, true);
  }
  if (dayNum === 25) {
    world.colliders.push(...maze.colliders);
  } else if (isFacilityDay) {
    world.colliders.push(...facility.colliders);
  }

  player.setFlashlight(dayNum === 25);
  player.viewmodel.visible = true;
  player.updateViewmodel(0, false);
  camera.fov = dayNum === 25 ? 86 : 72;
  camera.updateProjectionMatrix();
  sanityFxEl.style.opacity = '0';
  canvas.style.filter = '';
  canvas.style.transform = '';
  dayStartSnap = snapshotForDayStart();
  syncGunRackVisuals();
  if (dayNum === 25) {
    player.resetPose(maze.spawnPos.x, maze.spawnPos.z, -Math.PI * 0.5);
  } else if (isFacilityDay) {
    player.resetPose(facility.spawnPos.x, facility.spawnPos.z, 0);
  } else if (dayNum === 22) {
    player.resetPose(2.5, 42.0, 0);
  } else {
    player.resetPose(-2.5, 3.8, -Math.PI * 0.65);
  }
  mode = 'playing';
  ui.el.titleScreen.classList.add('hidden');
  ui.el.introOverlay.classList.add('hidden');
  ui.el.deathScreen.classList.add('hidden');
  ui.el.summaryScreen.classList.add('hidden');
  ui.el.hud.classList.remove('hidden');
  canvas.focus();
  if (dayNum === 1) {
    director.deferDay1Briefing = true;
    director.startDay(1);
    director.deferDay1Briefing = false;
    mode = 'modal';
    player.exitLock();
    const empInput = document.getElementById('input-new-emp-id');
    const empErr = document.getElementById('emp-setup-error');
    if (empErr) empErr.textContent = '';
    if (empInput) empInput.value = '';
    document.getElementById('emp-setup-modal').classList.remove('hidden');
    if (empInput) setTimeout(() => empInput.focus(), 50);
  } else {
    director.startDay(dayNum);
  }

  if (dayNum === 25) {
    const mino = entities.spawnMutant({
      variant: 'Minotaur',
      entryType: 'direct',
      x: maze.minotaurPatrol[0].x,
      z: maze.minotaurPatrol[0].z,
    });
    if (mino) {
      mino.patrolLoop = maze.minotaurPatrol;
      mino.waypoints = maze.minotaurPatrol.map((p) => p.clone());
      mino.minotaurAlerted = false;
    }
  }
}

function beginDay(dayNum) {
  if (dayNum >= 2 && dayNum !== 25) {
    startDayWalkIn(dayNum);
  } else {
    beginDayPlay(dayNum);
  }
}

function startDayWalkIn(dayNum) {
  pendingWalkInDay = dayNum;
  mode = 'day_walkin';
  introTimer = 0;
  cutsceneChimePlayed = false;
  const isFacility = dayNum >= 16 && dayNum <= 21;
  facility.group.visible = isFacility;
  if (isFacility) facility.updateLighting(false, 0);
  maze.group.visible = false;
  player.exitLock();
  ui.el.titleScreen.classList.add('hidden');
  ui.el.deathScreen.classList.add('hidden');
  ui.el.summaryScreen.classList.add('hidden');
  ui.el.hud.classList.add('hidden');
  ui.el.introCaption.textContent = isFacility
    ? `DAY ${dayNum} — Entering the Area 51 Containment Facility...`
    : `DAY ${dayNum} — Heading in for the night shift...`;
  ui.el.introOverlay.classList.remove('hidden');
}

function startDayWalkOut() {
  mode = 'day_walkout';
  introTimer = 0;
  cutsceneChimePlayed = false;
  const isFacility = gameState.day >= 16 && gameState.day <= 21;
  facility.group.visible = isFacility;
  player.exitLock();
  ui.el.hud.classList.add('hidden');
  ui.el.phoneModal.classList.add('hidden');
  ui.el.introCaption.textContent = isFacility
    ? `DAY ${gameState.day} COMPLETE — Exiting Facility to the Containment Van...`
    : `DAY ${gameState.day} COMPLETE — Heading out to the lot...`;
  ui.el.introOverlay.classList.remove('hidden');
}

function startIntro() {
  mode = 'intro';
  introTimer = 0;
  cutsceneChimePlayed = false;
  ui.el.titleScreen.classList.add('hidden');
  ui.el.hud.classList.add('hidden');
  ui.el.introOverlay.classList.remove('hidden');
  ui.el.introCaption.textContent = 'New Mexico, 1994. Low desert sun over Mile 51...';
  sound.startAmbience();
}

function finishCutscene() {
  if (mode === 'intro') {
    beginDayPlay(1);
  } else if (mode === 'day_walkin') {
    beginDayPlay(pendingWalkInDay);
  } else if (mode === 'day_walkout') {
    ui.el.introOverlay.classList.add('hidden');
    showDaySummary();
  } else if (mode === 'cleaner_intro') {
    camera.fov = 72;
    camera.updateProjectionMatrix();
    ui.el.introOverlay.classList.add('hidden');
    ui.el.hud.classList.remove('hidden');
    player.syncCamera();
    mode = 'playing';
    const cb = cleanerCutsceneDone;
    cleanerCutsceneDone = null;
    cleanerCutsceneTarget = null;
    if (cb) cb();
  } else if (mode === 'day15_morph') {
    if (day15BossProp && day15BossProp.group) {
      scene.remove(day15BossProp.group);
      day15BossProp = null;
    }
    camera.fov = 72;
    camera.updateProjectionMatrix();
    ui.el.introOverlay.classList.add('hidden');
    ui.el.hud.classList.remove('hidden');
    // Face player toward the anomaly at (1.2, 2.2)
    const dx = 1.2 - player.position.x;
    const dz = 2.2 - player.position.z;
    player.yaw = Math.atan2(-dx, -dz);
    player.pitch = 0;
    player.syncCamera();
    ignorePauseUntil = performance.now() + 600;
    mode = 'playing';
    const cb = cleanerCutsceneDone;
    cleanerCutsceneDone = null;
    cleanerCutsceneTarget = null;
    if (cb) cb();
    player.requestLock();
  }
}

function finishDay() {
  const isFacility = gameState.day >= 16 && gameState.day <= 21;
  addCash(isFacility ? 250 : 100, isFacility ? 'Facility Commanding Officer Pay' : 'Convenience Store Daily Wage');
  saveGame();
  if (gameState.day === 25) {
    showDaySummary();
  } else {
    startDayWalkOut();
  }
}

function showDaySummary() {
  mode = 'summary';
  player.exitLock();
  ui.el.hud.classList.add('hidden');
  ui.el.phoneModal.classList.add('hidden');
  ui.el.summaryTitle.textContent = `DAY ${gameState.day} COMPLETE`;
  ui.el.summaryLines.innerHTML = gameState.dayLedger
    .map((l) => `<div class="summary-line"><span>${l.reason}</span><span>${l.amount < 0 ? `-$${Math.abs(l.amount)}` : `+$${l.amount}`}</span></div>`)
    .join('');
  ui.el.summaryTotal.textContent = `CURRENT BALANCE: ${gameState.cash < 0 ? `-$${Math.abs(gameState.cash)}` : `$${gameState.cash}`}`;

  const isGameEnd = gameState.day >= 25;
  ui.el.btnNextDay.classList.toggle('hidden', isGameEnd);
  ui.el.btnSummaryTitle.classList.toggle('hidden', !isGameEnd);
  if (isGameEnd) {
    ui.el.summaryTitle.textContent = 'ESCAPED THE LABYRINTH — MILE 51 COMPLETE';
  }
  ui.el.summaryScreen.classList.remove('hidden');
}

// --- BUTTON WIRING ---
if (hasSavedGame()) {
  document.getElementById('btn-continue').classList.remove('hidden');
}

const invertTitleBtn = document.getElementById('btn-invert-y-title');
const invertPauseBtn = document.getElementById('btn-invert-y-pause');

function syncInvertButtons() {
  const label = `INVERT MOUSE Y: ${settings.invertY ? 'ON' : 'OFF'}`;
  invertTitleBtn.textContent = label;
  invertPauseBtn.textContent = label;
}

syncInvertButtons();
invertTitleBtn.addEventListener('click', () => {
  toggleInvertY();
  syncInvertButtons();
});
invertPauseBtn.addEventListener('click', () => {
  toggleInvertY();
  syncInvertButtons();
});

const brightTitleSlider = document.getElementById('slider-brightness-title');
const brightTitleVal = document.getElementById('val-brightness-title');
const brightPauseSlider = document.getElementById('slider-brightness-pause');
const brightPauseVal = document.getElementById('val-brightness-pause');

function syncBrightnessUI() {
  const pct = `${Math.round(settings.brightness * 100)}%`;
  brightTitleSlider.value = settings.brightness;
  brightPauseSlider.value = settings.brightness;
  brightTitleVal.textContent = pct;
  brightPauseVal.textContent = pct;
  renderer.toneMappingExposure = settings.brightness;
}

syncBrightnessUI();
brightTitleSlider.addEventListener('input', (e) => {
  setBrightness(e.target.value);
  syncBrightnessUI();
});
brightPauseSlider.addEventListener('input', (e) => {
  setBrightness(e.target.value);
  syncBrightnessUI();
});

const sensTitleSlider = document.getElementById('slider-sens-title');
const sensTitleVal = document.getElementById('val-sens-title');
const sensPauseSlider = document.getElementById('slider-sens-pause');
const sensPauseVal = document.getElementById('val-sens-pause');

function syncSensUI() {
  const pct = `${Math.round((settings.mouseSensitivity || 1.0) * 100)}%`;
  if (sensTitleSlider) sensTitleSlider.value = settings.mouseSensitivity || 1.0;
  if (sensPauseSlider) sensPauseSlider.value = settings.mouseSensitivity || 1.0;
  if (sensTitleVal) sensTitleVal.textContent = pct;
  if (sensPauseVal) sensPauseVal.textContent = pct;
}

syncSensUI();
if (sensTitleSlider) {
  sensTitleSlider.addEventListener('input', (e) => {
    setMouseSensitivity(e.target.value);
    syncSensUI();
  });
}
if (sensPauseSlider) {
  sensPauseSlider.addEventListener('input', (e) => {
    setMouseSensitivity(e.target.value);
    syncSensUI();
  });
}

document.getElementById('btn-new-game').addEventListener('click', () => {
  sound.ensure();
  resetStateForNewGame(1);
  startIntro();
});

document.getElementById('btn-continue').addEventListener('click', () => {
  sound.ensure();
  sound.startAmbience();
  if (loadSavedGame()) {
    beginDay(Math.min(25, gameState.day));
  }
});

document.querySelectorAll('.btn-day').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.ensure();
    sound.startAmbience();
    const d = Number(btn.dataset.day);
    resetStateForNewGame(d);
    beginDay(d);
  });
});

document.getElementById('btn-skip-intro').addEventListener('click', finishCutscene);
document.getElementById('btn-dialogue-continue').addEventListener('click', closeDialogue);
function renderCctvFeeds() {
  const grid = document.getElementById('cctv-grid');
  if (!grid) return;
  const active = entities.entities.filter((e) => e.kind === 'mutant' && e.state !== 'downed' && e.state !== 'bagged' && e.state !== 'gone');
  const rooms = [
    { name: 'CAM 01 — MAIN STORE', check: (e) => !e.isVentLurker && e.mesh.position.x > -4 && e.mesh.position.z < 6 && e.mesh.position.z > -6 },
    { name: 'CAM 02 — WALK-IN FREEZER / LAB', check: (e) => e.mesh.position.x <= -4 },
    { name: 'CAM 03 — CEILING VENTS', check: (e) => e.isVentLurker || e.mesh.position.y > 1.8 },
    { name: 'CAM 04 — PARKING LOT / BACK DOOR', check: (e) => e.mesh.position.z >= 6 || e.mesh.position.z <= -6 },
  ];
  grid.innerHTML = rooms.map((r) => {
    const hits = active.filter(r.check);
    const alert = hits.length > 0;
    return `<div class="cctv-feed ${alert ? 'alert' : ''}">
      <div class="cctv-feed-title">${r.name}</div>
      <div>${alert ? `⚠ ANOMALY DETECTED (${hits.map((h) => h.variant).join(', ')})` : 'STATUS: CLEAR'}</div>
    </div>`;
  }).join('');
}

const closeCctvBtn = document.getElementById('btn-close-cctv');
if (closeCctvBtn) {
  closeCctvBtn.addEventListener('click', () => {
    ignorePauseUntil = performance.now() + 300;
    document.getElementById('cctv-modal').classList.add('hidden');
    mode = 'playing';
    try { player.requestLock(); } catch {}
  });
}

const closeGunRackBtn = document.getElementById('btn-close-gunrack');
if (closeGunRackBtn) {
  closeGunRackBtn.addEventListener('click', () => {
    ignorePauseUntil = performance.now() + 300;
    document.getElementById('gunrack-modal').classList.add('hidden');
    mode = 'playing';
    try { player.requestLock(); } catch {}
  });
}

let tacSelectedUnit = 'ALL'; // 'ALL' or trooper.id

function openTacMapModal() {
  mode = 'modal';
  player.exitLock();
  document.getElementById('tacmap-modal').classList.remove('hidden');
  renderTacMapModal();
}

function renderTacMapModal() {
  const modal = document.getElementById('tacmap-modal');
  if (!modal || modal.classList.contains('hidden')) return;

  const rosterEl = document.getElementById('tacmap-roster');
  const selLbl = document.getElementById('tacmap-selection-label');
  const troopers = entities.entities.filter((e) => e.kind === 'trooper');

  if (tacSelectedUnit !== 'ALL') {
    const found = troopers.find((t) => t.id === tacSelectedUnit && t.state !== 'dead');
    if (!found) tacSelectedUnit = 'ALL';
  }
  const activeSel = troopers.find((t) => t.id === tacSelectedUnit);
  if (selLbl) selLbl.textContent = activeSel ? `${activeSel.callsign} (INDIVIDUAL)` : 'ALL SQUAD (GROUP)';

  if (rosterEl) {
    let html = `<button class="tacmap-unit-btn ${tacSelectedUnit === 'ALL' ? 'selected' : ''}" data-unit="ALL">ALL SQUAD (GROUP)</button>`;
    for (const t of troopers) {
      const dead = t.state === 'dead';
      const z = getFacilityZoneAt(t.mesh.position.x, t.mesh.position.z);
      const status = dead ? 'KIA' : `${Math.max(0, Math.round(t.hp))}HP | ${z.shortName}`;
      html += `<button class="tacmap-unit-btn ${tacSelectedUnit === t.id ? 'selected' : ''} ${dead ? 'kia' : ''}" data-unit="${t.id}" ${dead ? 'disabled' : ''}>${t.callsign}: ${status}</button>`;
    }
    rosterEl.innerHTML = html;
    rosterEl.querySelectorAll('.tacmap-unit-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        tacSelectedUnit = btn.dataset.unit;
        sound.tone(540, 0.04, 'sine', 0.04);
        renderTacMapModal();
      });
    });
  }

  const tc = document.getElementById('tacmap-canvas');
  if (!tc) return;
  const ctx = tc.getContext('2d');
  const w = tc.width;
  const h = tc.height;
  ctx.fillStyle = '#061012';
  ctx.fillRect(0, 0, w, h);

  const toX = (wx) => ((wx - FACILITY_OFFSET_X + 48) / 96) * w;
  const toY = (wz) => ((wz - FACILITY_OFFSET_Z + 44) / 80) * h;

  for (const z of FACILITY_ZONES) {
    const rx = ((z.minX + 48) / 96) * w;
    const ry = ((z.minZ + 44) / 80) * h;
    const rw = ((z.maxX - z.minX) / 96) * w;
    const rh = ((z.maxZ - z.minZ) / 80) * h;
    ctx.fillStyle = 'rgba(20, 44, 48, 0.58)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#33656e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.fillStyle = '#89c4ce';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(z.name, rx + rw / 2, ry + 16);
  }

  for (const sr of FACILITY_SIDE_ROOMS) {
    const rx = ((sr.minX + 48) / 96) * w;
    const ry = ((sr.minZ + 44) / 80) * h;
    const rw = ((sr.maxX - sr.minX) / 96) * w;
    const rh = ((sr.maxZ - sr.minZ) / 80) * h;
    ctx.fillStyle = 'rgba(34, 52, 58, 0.78)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#e6a23c';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(rx, ry, rw, rh);
  }

  // Player cyan dot
  ctx.fillStyle = '#57e3ff';
  ctx.beginPath();
  ctx.arc(toX(player.position.x), toY(player.position.z), 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cdeff5';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('YOU', toX(player.position.x), toY(player.position.z) - 9);

  // Commando green dots & order lines
  for (const t of troopers) {
    const tx = toX(t.mesh.position.x);
    const ty = toY(t.mesh.position.z);
    if (t.state === 'dead') {
      ctx.strokeStyle = '#8c3535';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx - 5, ty - 5); ctx.lineTo(tx + 5, ty + 5);
      ctx.moveTo(tx + 5, ty - 5); ctx.lineTo(tx - 5, ty + 5);
      ctx.stroke();
      continue;
    }
    if (t.assignedPos) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(88, 255, 122, 0.55)';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(toX(t.assignedPos.x), toY(t.assignedPos.z));
      ctx.stroke();
      ctx.restore();
    }
    const isSel = tacSelectedUnit === t.id || tacSelectedUnit === 'ALL';
    ctx.fillStyle = '#58ff7a';
    ctx.beginPath();
    ctx.arc(tx, ty, isSel ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    if (isSel) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = '#b9ffd0';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(t.callsign, tx, ty - 10);
  }

  // Monster pulsing red dots
  const pulse = 6 + Math.sin(performance.now() * 0.01) * 2;
  for (const e of entities.entities) {
    if (e.kind === 'mutant' && (e.state === 'active' || e.state === 'staggered') && e.mesh.visible) {
      const mx = toX(e.mesh.position.x);
      const my = toY(e.mesh.position.z);
      ctx.fillStyle = '#ff3636';
      ctx.beginPath();
      ctx.arc(mx, my, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb3b3';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(e.variant.toUpperCase(), mx, my - 11);
    }
  }
}

const tacCanvasEl = document.getElementById('tacmap-canvas');
if (tacCanvasEl) {
  tacCanvasEl.addEventListener('click', (ev) => {
    const rect = tacCanvasEl.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) / rect.width) * tacCanvasEl.width;
    const cy = ((ev.clientY - rect.top) / rect.height) * tacCanvasEl.height;

    const toX = (wx) => ((wx - FACILITY_OFFSET_X + 48) / 96) * tacCanvasEl.width;
    const toY = (wz) => ((wz - FACILITY_OFFSET_Z + 44) / 80) * tacCanvasEl.height;

    // 1. Check if user clicked a living commando dot
    const troopers = entities.entities.filter((e) => e.kind === 'trooper' && e.state !== 'dead');
    for (const t of troopers) {
      const d = Math.hypot(cx - toX(t.mesh.position.x), cy - toY(t.mesh.position.z));
      if (d <= 14) {
        tacSelectedUnit = t.id;
        sound.tone(620, 0.05, 'sine', 0.05);
        renderTacMapModal();
        return;
      }
    }

    // 2. Otherwise check which Facility zone was clicked & dispatch
    const lx = (cx / tacCanvasEl.width) * 96 - 48;
    const lz = (cy / tacCanvasEl.height) * 80 - 44;
    const zone = FACILITY_ZONES.find((z) => lx >= z.minX && lx <= z.maxX && lz >= z.minZ && lz <= z.maxZ);
    if (!zone) return;

    if (tacSelectedUnit === 'ALL') {
      entities.commandAllTroopers(zone);
      ui.showSubtitle(`ALL SQUAD dispatched to investigate ${zone.name}!`);
    } else {
      const t = troopers.find((tr) => tr.id === tacSelectedUnit);
      if (t) {
        entities.commandTrooper(t.id, zone);
        ui.showSubtitle(`${t.callsign} dispatched to investigate ${zone.name}!`);
      }
    }
    sound.pickup();
    renderTacMapModal();
  });
}

const closeTacBtn = document.getElementById('btn-close-tacmap');
if (closeTacBtn) {
  closeTacBtn.addEventListener('click', () => {
    ignorePauseUntil = performance.now() + 300;
    document.getElementById('tacmap-modal').classList.add('hidden');
    mode = 'playing';
    try { player.requestLock(); } catch {}
  });
}

for (const [btnId, cmdMode] of [['btn-tac-follow', 'follow'], ['btn-tac-suppress', 'suppress'], ['btn-tac-hold', 'hold']]) {
  const b = document.getElementById(btnId);
  if (b) {
    b.addEventListener('click', () => {
      gameState.squadCommand = cmdMode;
      entities.clearTrooperAssignments();
      const lbl = document.getElementById('squad-cmd-label');
      if (lbl) lbl.textContent = `MODE: ${cmdMode.toUpperCase()}`;
      sound.tone(440, 0.04, 'square', 0.04);
      ui.showSubtitle(`Strike Squad: ${cmdMode.toUpperCase()}`);
      renderTacMapModal();
    });
  }
}

let rebindingAction = null;
let keybindsReturnTo = 'title'; // 'title' | 'pause'

function renderKeybindsModal() {
  const grid = document.getElementById('keybinds-grid');
  if (!grid) return;
  const kb = settings.keybinds || {};
  grid.innerHTML = Object.keys(KEYBIND_LABELS).map((action) => {
    const isListening = rebindingAction === action;
    const label = isListening ? 'PRESS KEY...' : formatKeyCode(kb[action]);
    return `<div class="keybind-row">
      <span>${KEYBIND_LABELS[action]}</span>
      <button class="keybind-btn ${isListening ? 'listening' : ''}" data-action="${action}">${label}</button>
    </div>`;
  }).join('');
  grid.querySelectorAll('.keybind-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      rebindingAction = btn.dataset.action;
      renderKeybindsModal();
    });
  });
}

function openKeybindsModal(fromWhere) {
  keybindsReturnTo = fromWhere;
  rebindingAction = null;
  renderKeybindsModal();
  document.getElementById('keybinds-modal').classList.remove('hidden');
}

function closeKeybindsModal() {
  rebindingAction = null;
  document.getElementById('keybinds-modal').classList.add('hidden');
  if (keybindsReturnTo === 'pause') {
    mode = 'paused';
    document.getElementById('pause-modal').classList.remove('hidden');
  } else {
    mode = 'title';
  }
}

const btnKbTitle = document.getElementById('btn-keybinds-title');
if (btnKbTitle) btnKbTitle.addEventListener('click', () => openKeybindsModal('title'));
const btnKbPause = document.getElementById('btn-keybinds-pause');
if (btnKbPause) {
  btnKbPause.addEventListener('click', () => {
    document.getElementById('pause-modal').classList.add('hidden');
    openKeybindsModal('pause');
  });
}
const btnCloseKb = document.getElementById('btn-close-keybinds');
if (btnCloseKb) btnCloseKb.addEventListener('click', closeKeybindsModal);
const btnDoneKb = document.getElementById('btn-done-keybinds');
if (btnDoneKb) btnDoneKb.addEventListener('click', closeKeybindsModal);
const btnResetKb = document.getElementById('btn-reset-keybinds');
if (btnResetKb) {
  btnResetKb.addEventListener('click', () => {
    resetKeybinds();
    rebindingAction = null;
    sound.pickup();
    renderKeybindsModal();
  });
}

document.addEventListener('keydown', (e) => {
  const kbModal = document.getElementById('keybinds-modal');
  if (kbModal && !kbModal.classList.contains('hidden')) {
    if (rebindingAction) {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        rebindingAction = null;
      } else {
        setKeybind(rebindingAction, e.code);
        rebindingAction = null;
        sound.pickup();
      }
      renderKeybindsModal();
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      closeKeybindsModal();
      return;
    }
  }

  const kb = settings.keybinds || {};
  if (mode === 'dialogue' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    closeDialogue();
  } else if ((mode === 'intro' || mode === 'day_walkin' || mode === 'day_walkout' || mode === 'cleaner_intro') && e.code === 'Space') {
    finishCutscene();
  } else if (mode === 'playing' && e.code === (kb.visor || 'KeyV')) {
    if (!gameState.hasHeatVisor) {
      ui.showSubtitle('Buy the Heat-Sensory Visor in the Armory Wardrobe first.');
    } else {
      gameState.heatVisorOn = !gameState.heatVisorOn;
      document.getElementById('thermal-overlay').classList.toggle('hidden', !gameState.heatVisorOn);
      entities.setThermalVision(gameState.heatVisorOn);
      sound.tone(520, 0.05, 'sine', 0.05);
      ui.showSubtitle(`Heat-Sensory Visor: ${gameState.heatVisorOn ? 'ON' : 'OFF'}`);
    }
  } else if (mode === 'playing' && e.code === (kb.cameras || 'KeyC')) {
    if (!gameState.hasCameras) {
      ui.showSubtitle('Buy the Security Camera System in the Armory Wardrobe first.');
    } else {
      mode = 'modal';
      player.exitLock();
      renderCctvFeeds();
      document.getElementById('cctv-modal').classList.remove('hidden');
    }
  } else if (mode === 'playing' && (e.code === (kb.squadFollow || 'KeyZ') || e.code === (kb.squadSuppress || 'KeyX') || e.code === (kb.squadHold || 'KeyB'))) {
    if ([16, 17, 18, 21].includes(gameState.day)) {
      gameState.squadCommand = e.code === (kb.squadFollow || 'KeyZ') ? 'follow' : e.code === (kb.squadSuppress || 'KeyX') ? 'suppress' : 'hold';
      entities.clearTrooperAssignments();
      const lbl = document.getElementById('squad-cmd-label');
      if (lbl) lbl.textContent = `MODE: ${gameState.squadCommand.toUpperCase()}`;
      sound.tone(440, 0.04, 'square', 0.04);
      ui.showSubtitle(`Strike Squad: ${gameState.squadCommand.toUpperCase()}`);
    }
  } else if (mode === 'playing' && e.code === (kb.tacmap || 'KeyM')) {
    if (gameState.day >= 16 && gameState.day <= 21) {
      openTacMapModal();
    }
  } else if (e.code === 'Escape') {
    e.preventDefault();
    if (mode === 'modal') {
      ignorePauseUntil = performance.now() + 500;
      document.getElementById('phone-modal').classList.add('hidden');
      document.getElementById('fridge-modal').classList.add('hidden');
      document.getElementById('armory-modal').classList.add('hidden');
      document.getElementById('cctv-modal').classList.add('hidden');
      document.getElementById('gunrack-modal').classList.add('hidden');
      document.getElementById('tacmap-modal').classList.add('hidden');
      if (!document.getElementById('harvest-modal').classList.contains('hidden')) {
        harvestMinigame.close();
      } else {
        mode = 'playing';
        try { player.requestLock(); } catch {}
      }
    } else if (mode === 'paused') {
      ignorePauseUntil = performance.now() + 300;
      document.getElementById('pause-modal').classList.add('hidden');
      mode = 'playing';
      try { player.requestLock(); } catch {}
    }
  }
}, true);

canvas.addEventListener('click', () => {
  sound.ensure();
  sound.startAmbience();
  if (mode === 'playing' && !player.isLocked) {
    player.requestLock();
  }
});

const saveEmpBtn = document.getElementById('btn-save-emp-id');
const newEmpInput = document.getElementById('input-new-emp-id');
function submitNewEmployeeId() {
  const val = (newEmpInput ? newEmpInput.value : '').trim();
  const errEl = document.getElementById('emp-setup-error');
  if (!/^\d{4}$/.test(val)) {
    if (errEl) errEl.textContent = 'Please enter exactly 4 digits (0–9).';
    return;
  }
  gameState.employeeId = val;
  dayStartSnap = snapshotForDayStart();
  document.getElementById('emp-setup-modal').classList.add('hidden');
  sound.pickup();
  mode = 'playing';
  director.showDay1Briefing();
}
if (saveEmpBtn) saveEmpBtn.addEventListener('click', submitNewEmployeeId);
if (newEmpInput) {
  newEmpInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitNewEmployeeId();
    }
  });
}

// Phone modal
document.getElementById('btn-close-phone').addEventListener('click', () => {
  ignorePauseUntil = performance.now() + 300;
  ui.el.phoneModal.classList.add('hidden');
  mode = 'playing';
  try { player.requestLock(); } catch {}
});

document.getElementById('btn-clock-in').addEventListener('click', () => {
  if (!ui.validateEmployeeId()) {
    ui.showSubtitle(`Enter your 4-digit Employee ID (${gameState.employeeId}) to clock in!`);
    return;
  }
  if (gameState.clockedIn) {
    ui.showSubtitle('Already clocked in.');
    return;
  }
  gameState.clockedIn = true;
  ui.el.phoneModal.classList.add('hidden');
  mode = 'playing';
  player.requestLock();
  director.onClockIn();
});

document.getElementById('btn-clock-out').addEventListener('click', () => {
  if (!ui.validateEmployeeId()) {
    ui.showSubtitle(`Enter your 4-digit Employee ID (${gameState.employeeId}) to clock out!`);
    return;
  }
  if (!gameState.clockedIn) {
    ui.showSubtitle('You have not clocked in yet!');
    return;
  }
  if (director.hasActiveThreat()) {
    ui.showSubtitle('There is still an active anomaly in the store! Deal with it first.');
    return;
  }
  if (!director.isDayReadyToClockOut()) {
    ui.showSubtitle('Your shift is not complete yet! Finish all chores and events before clocking out.');
    return;
  }
  ui.el.phoneModal.classList.add('hidden');
  finishDay();
});

document.getElementById('btn-call-cleaner').addEventListener('click', () => {
  ui.el.phoneModal.classList.add('hidden');
  mode = 'playing';
  player.requestLock();
  director.onCallCleaner();
});

// Mini-fridge modal
document.getElementById('btn-close-fridge').addEventListener('click', () => {
  ignorePauseUntil = performance.now() + 300;
  ui.el.fridgeModal.classList.add('hidden');
  mode = 'playing';
  try { player.requestLock(); } catch {}
});

document.getElementById('btn-close-armory').addEventListener('click', () => {
  ignorePauseUntil = performance.now() + 300;
  ui.el.armoryModal.classList.add('hidden');
  mode = 'playing';
  try { player.requestLock(); } catch {}
});

document.getElementById('btn-drink-water').addEventListener('click', () => {
  if (gameState.fridgeWater <= 0) {
    ui.showSubtitle('Out of Bottled Water in the mini fridge!');
    return;
  }
  gameState.fridgeWater -= 1;
  gameState.sanity = Math.min(gameState.maxSanity, gameState.sanity + 25);
  sound.pickup();
  ui.showSubtitle('Drank Bottled Water (+25 Sanity).');
});

document.getElementById('btn-smoke-cig').addEventListener('click', () => {
  if (gameState.fridgeCigs <= 0) {
    ui.showSubtitle('Out of Cigarettes in the mini fridge!');
    return;
  }
  gameState.fridgeCigs -= 1;
  gameState.sanity = Math.min(gameState.maxSanity, gameState.sanity + 30);
  sound.pickup();
  ui.showSubtitle('Smoked a Cigarette (+30 Sanity).');
});

// Pause modal
document.getElementById('btn-resume').addEventListener('click', () => {
  ignorePauseUntil = performance.now() + 300;
  ui.el.pauseModal.classList.add('hidden');
  mode = 'playing';
  try { player.requestLock(); } catch {}
});

document.getElementById('btn-restart-day').addEventListener('click', () => {
  ui.el.pauseModal.classList.add('hidden');
  restoreFromDayStart(dayStartSnap);
  beginDay(gameState.day);
});

document.getElementById('btn-quit-title').addEventListener('click', () => {
  ui.el.pauseModal.classList.add('hidden');
  ui.el.hud.classList.add('hidden');
  mode = 'title';
  ui.el.titleScreen.classList.remove('hidden');
});

// Death & Summary
document.getElementById('btn-death-retry').addEventListener('click', () => {
  restoreFromDayStart(dayStartSnap);
  beginDay(gameState.day);
});

document.getElementById('btn-next-day').addEventListener('click', () => {
  beginDay(gameState.day + 1);
});

document.getElementById('btn-summary-title').addEventListener('click', () => {
  ui.el.summaryScreen.classList.add('hidden');
  mode = 'title';
  ui.el.titleScreen.classList.remove('hidden');
});

// --- MAIN LOOP ---
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  player.viewmodel.visible = (mode === 'playing' || mode === 'modal' || mode === 'dialogue' || mode === 'paused') && !gameState.inVehicle;

  if (mode === 'title') {
    camera.position.set(Math.sin(now * 0.0002) * 3, 2.5, 14);
    camera.lookAt(0, 2.2, 5);
  } else if (mode === 'intro') {
    introTimer += dt;
    const t = Math.min(1, introTimer / 5.5);
    let camX, camY, camZ, lookX, lookY, lookZ;
    if (t < 0.72) {
      const k = t / 0.72;
      const ks = k * k * (3 - 2 * k);
      camX = -8.5 + ks * 11.0;        // -8.5 -> 2.5 (aligned with front door)
      camY = 14.5 - ks * 12.85;       // 14.5 -> 1.65 (high drone down to eye level)
      camZ = 26.0 - ks * 16.5;        // 26.0 -> 9.5 (approaching sliding doors)
      lookX = 1.5 + ks * 1.0;
      lookY = 2.6 - ks * 0.95;
      lookZ = 4.5 - ks * 1.5;
    } else {
      const k = (t - 0.72) / 0.28;
      const ks = k * k * (3 - 2 * k);
      camX = 2.5;
      camY = 1.65;
      camZ = 9.5 - ks * 4.0;          // 9.5 -> 5.5 (glides right through front sliding door)
      lookX = 2.5;
      lookY = 1.65;
      lookZ = camZ - 5.0;
    }
    camera.position.set(camX, camY, camZ);
    camera.lookAt(lookX, lookY, lookZ);
    if (!cutsceneChimePlayed && camZ <= 6.0) {
      cutsceneChimePlayed = true;
      sound.doorChime();
    }
    if (introTimer > 2.4 && introTimer < 5.0) {
      ui.el.introCaption.textContent = '3.2 miles from Area 51. Night shift at Mile 51 begins...';
    } else if (introTimer >= 5.5) {
      finishCutscene();
    }
  } else if (mode === 'day_walkin') {
    introTimer += dt;
    const t = Math.min(1, introTimer / 2.2);
    const bob = Math.sin(introTimer * 9) * 0.04;
    if (pendingWalkInDay >= 16 && pendingWalkInDay <= 21) {
      const camX = FACILITY_OFFSET_X;
      const camZ = 17.5 - t * 12.0; // Parking lot -> South Blast Door (z=8) -> Command Room (z=5.5)
      camera.position.set(camX, 1.65 + bob, camZ);
      camera.lookAt(FACILITY_OFFSET_X, 1.65, -4.0);
      if (!cutsceneChimePlayed && camZ <= 12.0) {
        cutsceneChimePlayed = true;
        facility.setBlastDoorOpen(true);
        sound.doorSlide();
      }
    } else {
      const camX = 2.5;
      const camZ = 10.5 - t * 5.0; // ends at z = 5.5, just inside the sliding door at z = 6.0
      camera.position.set(camX, 1.65 + bob, camZ);
      camera.lookAt(2.5, 1.65, camZ - 4.0);
      if (!cutsceneChimePlayed && camZ <= 6.0) {
        cutsceneChimePlayed = true;
        sound.doorChime();
      }
    }
    if (introTimer >= 2.2) finishCutscene();
  } else if (mode === 'day_walkout') {
    introTimer += dt;
    const t = Math.min(1, introTimer / 2.6);
    const bob = Math.sin(introTimer * 9) * 0.04;
    if (gameState.day >= 16 && gameState.day <= 21) {
      const camX = FACILITY_OFFSET_X;
      const camZ = 2.0 + t * 14.5; // Command Room -> South Blast Door (z=8) -> Parking Lot Van
      camera.position.set(camX, 1.65 + bob, camZ);
      camera.lookAt(FACILITY_OFFSET_X + 4.5, 1.3, 18.0);
      if (!cutsceneChimePlayed && camZ >= 5.0) {
        cutsceneChimePlayed = true;
        facility.setBlastDoorOpen(true);
        sound.doorSlide();
      }
    } else {
      const camX = t < 0.35 ? 2.0 + (t / 0.35) * 0.5 : 2.5;
      const camZ = 4.0 + t * 7.5;
      camera.position.set(camX, 1.65 + bob, camZ);
      camera.lookAt(-1.5, 1.4, 15.0);
      if (!cutsceneChimePlayed && camZ >= 6.0) {
        cutsceneChimePlayed = true;
        sound.doorChime();
      }
    }
    if (introTimer >= 2.6) finishCutscene();
  } else if (mode === 'cleaner_intro') {
    introTimer += dt;
    // Slow-mo walk for the Cleaner entrance
    entities.update(dt * 0.5, camera.position);
    const t = Math.min(1, introTimer / 6.2);
    camera.fov = 72 - t * 26; // Smooth dramatic zoom 72 -> 46
    camera.updateProjectionMatrix();
    camera.position.set(-0.8 + t * 1.1, 1.4, 2.0 + t * 1.1);
    if (cleanerCutsceneTarget) {
      const cp = cleanerCutsceneTarget.mesh.position;
      camera.lookAt(cp.x, 1.65, cp.z);
      if (cleanerCutsceneTarget.state === 'idle') {
        cleanerHoldTimer += dt;
      }
    }
    if (introTimer >= 7.5 || cleanerHoldTimer >= 1.2) {
      finishCutscene();
    }
  } else if (mode === 'day15_morph') {
    introTimer += dt;
    if (introTimer < 2.8) {
      // Phase 1: Cleaner stumbles in through front door while camera pans & zooms in
      entities.update(dt * 0.85, camera.position);
      const t = Math.min(1, introTimer / 2.8);
      camera.fov = 72 - t * 22;
      camera.updateProjectionMatrix();
      camera.position.set(-1.0 + t * 1.1, 1.48, 2.2 - t * 0.4);
      if (cleanerCutsceneTarget) {
        const cp = cleanerCutsceneTarget.mesh.position;
        camera.lookAt(cp.x, 1.55, cp.z);
        if (!day15ChimePlayed && cp.z <= 6.0) {
          day15ChimePlayed = true;
          sound.doorChime();
        }
      }
    } else {
      // Phase 2: Massive 10-ft Boss monster bursts through the door and devours the Cleaner
      if (day15MorphPhase === 0) {
        day15MorphPhase = 1;
        sound.monsterArrival();
        sound.playerHit();
        day15BossProp = entities.spawnCutsceneBoss(2.4, 5.4);
        ui.el.introCaption.textContent = 'A massive 10-foot anomaly lunges through the doorway and devours the Cleaner before your eyes!';
      }
      const mt = Math.min(1, (introTimer - 2.8) / 3.4);
      if (!day15GlitchPlayed && mt >= 0.42) {
        day15GlitchPlayed = true;
        sound.monsterScreech();
        sound.playerHit();
      }
      if (!day15BloodAdded && mt >= 0.55) {
        day15BloodAdded = true;
        world.addBloodDecal(1.2, 2.2);
      }
      camera.fov = 50 - mt * 6;
      camera.updateProjectionMatrix();
      const shakeX = (Math.random() - 0.5) * 0.06 * mt;
      const shakeY = (Math.random() - 0.5) * 0.06 * mt;
      camera.position.set(0.1 + shakeX, 1.48 + shakeY, 1.6);

      if (cleanerCutsceneTarget) {
        const collapse = Math.max(0, 1 - mt * 1.65);
        cleanerCutsceneTarget.mesh.scale.set(1 + (1 - collapse) * 0.35, Math.max(0.05, collapse), 1);
        cleanerCutsceneTarget.mesh.position.set(1.2, 0, 2.2);
        if (cleanerCutsceneTarget.standPlane) {
          cleanerCutsceneTarget.standPlane.material.color.setHex(mt > 0.2 ? 0xaa1818 : 0xffffff);
        }
        if (collapse <= 0.05) cleanerCutsceneTarget.mesh.visible = false;
      }

      if (day15BossProp && day15BossProp.group) {
        const lungeT = Math.min(1, mt / 0.24);
        const bx = 2.4 + (1.2 - 2.4) * lungeT + (Math.random() - 0.5) * 0.14 * lungeT;
        const bz = 5.4 + (2.2 - 5.4) * lungeT + (Math.random() - 0.5) * 0.14 * lungeT;
        const maulBob = lungeT >= 1 ? Math.abs(Math.sin(introTimer * 18)) * 0.28 : 0;
        day15BossProp.group.position.set(bx, maulBob, bz);
        day15BossProp.group.lookAt(camera.position.x, 0, camera.position.z);
        if (day15BossProp.plane) {
          day15BossProp.plane.material.color.setHex(Math.sin(introTimer * 32) > 0 ? 0xff4433 : 0xffffff);
        }
      }
      camera.lookAt(1.2, 1.35, 2.2);
    }
    if (introTimer >= 6.2) {
      finishCutscene();
    }
  } else if (mode === 'playing') {
    const extraInts = [
      ...entities.getInteractables(),
      ...director.getCounterItemInteractables(),
      ...(gameState.day >= 16 && gameState.day <= 21 ? facility.interactables : []),
    ];
    player.update(dt, extraInts);
    entities.update(dt, player.position);
    director.update(dt, player.position);
    world.updateEffects(dt);
    if (gameState.day >= 16 && gameState.day <= 21) {
      facility.updateTacMap(entities.entities, player.position);
    }

    const hasActiveMonster = entities.entities.some(
      (e) => e.kind === 'mutant' && (e.state === 'active' || e.state === 'staggered')
    );
    if (gameState.day >= 16 && gameState.day <= 21) {
      facility.updateLighting(hasActiveMonster, dt);
    }
    if (hasActiveMonster && !monsterBlackoutActive) {
      monsterBlackoutActive = true;
      world.setStorePower(false);
      player.setFlashlight(true);
      sound.glitchBurst();
      if (ENABLE_SANITY) gameState.sanity = Math.max(0, gameState.sanity - 8);
    } else if (!hasActiveMonster && monsterBlackoutActive) {
      monsterBlackoutActive = false;
      if (!gameState.powerOut) {
        world.setStorePower(true);
        player.setFlashlight(false);
      }
    }

    // Horror-only sanity drain (disabled while ENABLE_SANITY is false, except Day 25 Labyrinth 5-min timer)
    if (gameState.day === 25) {
      gameState.sanity = Math.max(0, gameState.sanity - dt * (100 / 300));
      if (gameState.sanity <= 0) {
        onPlayerDeath('Your sanity collapsed in the Labyrinth. Restarting maze...', 'MIND SHATTERED');
        return;
      }
      const mino = entities.entities.find((e) => e.isMinotaur && e.state === 'active');
      if (mino && !mino.minotaurAlerted) {
        const mDist = Math.hypot(player.position.x - mino.mesh.position.x, player.position.z - mino.mesh.position.z);
        if (mDist < 11.0) {
          mino.minotaurAlerted = true;
          sound.monsterScreech();
          ui.showSubtitle('*GASP!* You recognize the torn suit on its shoulder—it pulls the stitches from its eyes! RUN!');
        }
      }
      const exitDist = Math.hypot(player.position.x - maze.exitPos.x, player.position.z - maze.exitPos.z);
      if (exitDist < 2.6) {
        chores.completeChore('d25_escape');
        finishDay();
        return;
      }
    } else if (gameState.day === 24 && gameState.clockedIn) {
      player.roll = Math.sin(now * 0.0022) * 0.22;
      canvas.style.filter = 'blur(2.2px) contrast(1.15)';
      if (player.position.z >= 5.0) {
        chores.completeChore('d24_sedated');
        finishDay();
        return;
      }
    } else if (ENABLE_SANITY && gameState.clockedIn) {
      const hasSilhouette = entities.entities.some(
        (e) => e.kind === 'silhouette' && e.mesh.visible && e.state !== 'gone'
      );
      let sanityDrainRate = 0;
      if (hasActiveMonster) sanityDrainRate += 3.2;
      if (gameState.powerOut) sanityDrainRate += 1.4;
      if (hasSilhouette) sanityDrainRate += 2.5;
      if (sanityDrainRate > 0) {
        gameState.sanity = Math.max(0, gameState.sanity - dt * sanityDrainRate);
      }
      if (gameState.sanity < 65) {
        const severity = Math.min(1, (65 - gameState.sanity) / 65);
        const intense = Math.pow(severity, 1.3);
        const pulse = 0.72 + Math.sin(now * 0.0065) * 0.28;
        sanityFxEl.style.opacity = String(Math.min(1, (0.25 + intense * 0.85) * pulse));
        player.roll = Math.sin(now * 0.0018) * (0.12 + intense * 0.30) + Math.sin(now * 0.0073) * intense * 0.09;
        const targetFov = 72 + Math.sin(now * 0.0034) * intense * 14 + intense * 6;
        if (Math.abs(camera.fov - targetFov) > 0.08) {
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
        }
        const shakeAmp = 6 + intense * 26;
        const shakeX = (Math.random() - 0.5) * shakeAmp;
        const shakeY = (Math.random() - 0.5) * shakeAmp;
        const scale = (1.015 + intense * 0.035).toFixed(3);
        canvas.style.transform = `translate(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px) scale(${scale})`;
        canvas.style.filter = `blur(${(intense * 2.6).toFixed(2)}px) contrast(${(1 + intense * 0.6).toFixed(2)}) saturate(${(1 - intense * 0.5).toFixed(2)}) drop-shadow(${(intense * 14).toFixed(1)}px ${(intense * 4).toFixed(1)}px 0 rgba(255,20,80,0.75)) drop-shadow(${(-intense * 12).toFixed(1)}px ${(-intense * 3).toFixed(1)}px 0 rgba(0,255,220,0.55))`;
      } else {
        player.roll = 0;
        sanityFxEl.style.opacity = '0';
        canvas.style.transform = '';
        canvas.style.filter = '';
        if (camera.fov !== 72) {
          camera.fov = 72;
          camera.updateProjectionMatrix();
        }
      }

      if (gameState.sanity < 40 && !sanityWarned) {
        sanityWarned = true;
        openDialogue(
          'WARNING',
          'SANITY LOW',
          `<p>Your vision is blurring, your hands are shaking, and the walls feel like they are closing in.</p>
          <p>Grab <b>Bottled Water</b> or <b>Cigarettes</b> from the <b>Mini Fridge</b> under the counter to restore your Sanity before reality glitches start teleporting you.</p>`
        );
      } else if (gameState.sanity < 45) {
        gameState.glitchTimer += dt;
        const ratio = Math.max(0, gameState.sanity / 45);
        const interval = 2.2 + ratio * 3.3; // 5.5s down to 2.2s
        const prob = 0.25 + (1 - ratio) * 0.25; // 0.25 up to 0.50
        if (gameState.glitchTimer > interval) {
          gameState.glitchTimer = 0;
          if (Math.random() < prob) {
            sound.glitchBurst();
            ui.triggerGlitchVisual();
            if (player.tryMicroTeleport()) {
              ui.showSubtitle('...Did the room just shift?');
            }
          }
        }
      }
    } else {
      if (!ENABLE_SANITY) gameState.sanity = gameState.maxSanity;
      player.roll = 0;
      sanityFxEl.style.opacity = '0';
      canvas.style.transform = '';
      canvas.style.filter = '';
      if (camera.fov !== 72) {
        camera.fov = 72;
        camera.updateProjectionMatrix();
      }
    }

    // Customer waiting indicator (beacon above register + HUD badge)
    const waitingCustomer = entities.entities.some((e) => e.kind === 'customer' && e.state === 'waiting');
    if (world.meshes.registerBeacon) {
      world.meshes.registerBeacon.visible = waitingCustomer;
      if (waitingCustomer) {
        world.meshes.registerBeacon.position.y = 1.9 + Math.sin(now * 0.006) * 0.12;
        world.meshes.registerBeacon.rotation.y += dt * 2.5;
      }
    }
    if (world.meshes.cashBeacon && world.meshes.cashBeacon.visible) {
      world.meshes.cashBeacon.position.y = 1.55 + Math.sin(now * 0.006) * 0.09;
      world.meshes.cashBeacon.rotation.y += dt * 2.5;
    }
    const waitBadge = document.getElementById('customer-waiting-badge');
    if (waitBadge) waitBadge.classList.toggle('hidden', !waitingCustomer);

    if (gameState.clockedIn) shiftClockSec += dt;
    const vhsStatus = document.getElementById('vhs-status');
    const vhsTime = document.getElementById('vhs-time');
    if (vhsStatus) {
      const lowVis = monsterBlackoutActive || gameState.powerOut;
      const locLabel = (gameState.day >= 16 && gameState.day <= 21) ? 'AREA 51 FACILITY' : gameState.day === 25 ? 'LABYRINTH' : 'MILE 51';
      vhsStatus.textContent = lowVis ? 'CAUTION: LOW VISIBILITY' : `● REC  ${locLabel}`;
      vhsStatus.classList.toggle('alert', lowVis);
    }
    if (vhsTime) {
      const totalMins = Math.floor(shiftClockSec * 0.5);
      const hr24 = (23 + Math.floor(totalMins / 60)) % 24;
      const min = String(totalMins % 60).padStart(2, '0');
      const ampm = hr24 >= 12 ? 'PM' : 'AM';
      const hr12 = hr24 % 12 === 0 ? 12 : hr24 % 12;
      const dayDate = 23 + gameState.day;
      vhsTime.textContent = `10/${dayDate}/94 ${hr12}:${min} ${ampm}`;
    }

    ui.updateHUD(player, chores);
  }

  const doorActors = [
    { pos: camera.position, kind: 'player' },
    ...entities.entities.filter((e) => e.mesh.visible).map((e) => ({ pos: e.mesh.position, kind: e.kind })),
  ];
  if (mode === 'playing' || mode === 'intro' || mode === 'day_walkin' || mode === 'day_walkout' || mode === 'cleaner_intro' || mode === 'day15_morph') {
    world.updateDoors(dt, doorActors, gameState.day, gameState.freezerUnlocked);
  }
  if (facility.group.visible) {
    const livingTroopers = entities.entities.filter((e) => e.kind === 'trooper' && e.state !== 'dead');
    facility.updateDoors(dt, livingTroopers);
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
