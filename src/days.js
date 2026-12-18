import * as THREE from 'three';
import { sound } from './audio.js';
import { createCounterItem } from './props.js';
import { addCash, createWeaponItem, gameState, giveItemToFreeSlot } from './state.js';
import { FACILITY_OFFSET_X, FACILITY_OFFSET_Z, FACILITY_ZONES } from './facility.js?v=3';

export class DayDirector {
  constructor(world, entities, chores, onSubtitle, onDialogue = null, onCleanerCutscene = null) {
    this.world = world;
    this.entities = entities;
    this.chores = chores;
    this.onSubtitle = onSubtitle;
    this.onDialogue = onDialogue;
    this.onCleanerCutscene = onCleanerCutscene;
    this.elapsed = 0;
    this.flags = new Set();
    this.waitingCleanerPickup = false;
    this.pickupTimer = 0;
    this.counterCash = 0;
    this.counterCashLabel = '';
    this.customerTimer = 14;
    this.day1CustomersSpawned = 0;
    this.shiftDoneNotified = false;
    this.shiftDoneDelay = 0;
    this.choreHistory = [];
    this.usedChoreTypesToday = new Set(['restock']);
    this.choreSeq = 1;
    this.counterItems = [];
    this.activeCheckoutCustomer = null;
    this.day1PeekTimer = 22;
    this.day1PeekDone = false;
    this.onDay1Peek = null;
    this.onDay15Morph = null;
    this.extraChoresRemaining = 0;
    this.pendingChoreTimers = 0;
    this.pendingMonsterSpawns = 0;
    this.deferredChoreCount = 0;
    this.resumeChoreDelay = 0;
    this.bathroomUses = 0;
    this.trashUses = 0;
  }

  onCustomerUsedBathroom() {
    this.bathroomUses += 1;
  }

  onCustomerUsedTrash() {
    this.trashUses += 1;
  }

  showBriefing(speaker, title, htmlBody, onContinue = null, altBtn = null) {
    if (this.onDialogue) {
      this.onDialogue(speaker, title, htmlBody, onContinue, altBtn);
    } else {
      this.onSubtitle(title);
      if (onContinue) onContinue();
    }
  }

  dropCashOnCounter(amount, reason = 'Cleaner Payment', playPickupVoice = false) {
    if (amount <= 0) return;
    this.counterCash += amount;
    this.counterCashLabel = reason;
    if (this.world.meshes.cashStack) this.world.meshes.cashStack.visible = true;
    if (this.world.meshes.cashBeacon) this.world.meshes.cashBeacon.visible = true;
    const cashInt = this.world.interactables.find((i) => i.id === 'cash_stack');
    if (cashInt) {
      cashInt.enabled = true;
      cashInt.label = `[Click / E] Collect $${this.counterCash.toLocaleString()} Cash`;
    }
    sound.pickup();
    if (playPickupVoice) sound.playVoice('cleaner_pickup', 1.0);
    this.onSubtitle(`Cleaner left $${this.counterCash.toLocaleString()} on the counter! Grab it [E].`);
  }

  collectCounterCash() {
    if (this.counterCash <= 0) return;
    const amt = this.counterCash;
    addCash(amt, this.counterCashLabel || 'Cleaner Payment');
    this.counterCash = 0;
    this.counterCashLabel = '';
    if (this.world.meshes.cashStack) this.world.meshes.cashStack.visible = false;
    if (this.world.meshes.cashBeacon) this.world.meshes.cashBeacon.visible = false;
    sound.registerBeep();
    this.onSubtitle(`Collected $${amt.toLocaleString()} from the counter.`);
  }

  clearCounterItems() {
    for (const item of this.counterItems) {
      if (item.mesh && item.mesh.parent) {
        item.mesh.parent.remove(item.mesh);
      }
    }
    this.counterItems = [];
    this.activeCheckoutCustomer = null;
  }

  getCounterItemInteractables() {
    return this.counterItems.map((c) => c.interactable).filter(Boolean);
  }

  spawnCustomerCounterItems(cust) {
    if (
      this.activeCheckoutCustomer &&
      this.activeCheckoutCustomer !== cust &&
      this.activeCheckoutCustomer.state === 'waiting' &&
      this.counterItems.length > 0
    ) {
      return;
    }
    this.clearCounterItems();
    this.activeCheckoutCustomer = cust || null;
    const kinds = (cust && cust.basketItems && cust.basketItems.length > 0)
      ? cust.basketItems
      : ['soda', 'chips'];
    const zPositions = [4.15, 3.85, 3.55, 3.25];
    kinds.slice(0, 4).forEach((kind, idx) => {
      const mesh = createCounterItem(kind);
      mesh.position.set(-0.8, 1.0, zPositions[idx]);
      this.entities.scene.add(mesh);
      const itemObj = {
        mesh,
        name: mesh.userData.itemName || kind,
        scanned: false,
        interactable: null,
      };
      itemObj.interactable = {
        id: `scan_item_${idx}_${Date.now()}`,
        mesh,
        label: `[Click / E] Scan ${itemObj.name}`,
        range: 3.2,
        enabled: true,
        onInteract: () => this.scanCounterItem(itemObj),
      };
      this.counterItems.push(itemObj);
    });
  }

  scanCounterItem(itemObj) {
    if (!itemObj || itemObj.scanned) return;
    itemObj.scanned = true;
    itemObj.interactable.enabled = false;
    itemObj.mesh.position.x = -0.52; // slide scanned item to bagging edge
    sound.registerBeep();
    const remaining = this.counterItems.filter((c) => !c.scanned).length;
    if (remaining > 0) {
      this.onSubtitle(`Scanned ${itemObj.name}. (${remaining} item${remaining === 1 ? '' : 's'} left to scan)`);
    } else {
      this.onSubtitle('All items scanned! Ring up the Cash Register [E].');
    }
  }

  startDay(day) {
    this.elapsed = 0;
    this.flags.clear();
    this.clearCounterItems();
    this.waitingCleanerPickup = false;
    this.pickupTimer = 0;
    this.counterCash = 0;
    this.counterCashLabel = '';
    this.customerTimer = 14;
    this.day1CustomersSpawned = 0;
    this.day1PeekTimer = 18 + Math.random() * 18;
    this.day1PeekDone = false;
    this.shiftDoneNotified = false;
    this.shiftDoneDelay = 0;
    this.choreHistory = ['restock'];
    this.usedChoreTypesToday = new Set(day === 10 ? ['restock', 'trash'] : ['restock']);
    this.choreSeq = 1;
    this.extraChoresRemaining = day === 1 ? 2 : day === 5 || day === 9 || day >= 15 ? 0 : day === 10 ? 1 : 2;
    this.pendingChoreTimers = 0;
    this.pendingMonsterSpawns = 0;
    this.deferredChoreCount = 0;
    this.resumeChoreDelay = 0;
    this.bathroomUses = 0;
    this.trashUses = 0;
    if (this.world.meshes.cashStack) this.world.meshes.cashStack.visible = false;
    if (this.world.meshes.cashBeacon) this.world.meshes.cashBeacon.visible = false;
    gameState.clockedIn = false;
    gameState.cleanerCallsUsedToday = 0;
    gameState.dayLedger = [];
    gameState.powerOut = false;
    gameState.inVehicle = false;
    gameState.squadCommand = 'follow';
    this.entities.clear();
    this.world.meshes.bloodMess.visible = false;
    this.world.setStorePower(true);
    this.world.setRain(day === 6);
    if (this.world.setRestockSpot) this.world.setRestockSpot(0);

    this.world.meshes.wardrobe.visible = day >= 8;
    this.world.meshes.civic.visible = day >= 9;
    this.world.meshes.civic.position.set(6.2, 0, 12.5);
    this.world.meshes.civic.rotation.set(0, 0, 0);
    this.world.meshes.civicBodyMat.color.setHex(gameState.hasReplacementCar ? 0x2b6e44 : 0x4b5c6b);
    this.world.meshes.warehouseDrop.visible = day === 9;

    // Never show customer or monster tasks in SHIFT CHECKLIST!
    if (day === 1) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      if (!this.deferDay1Briefing) {
        this.showDay1Briefing();
      }
    } else if (day === 2) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 2',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) and restock Aisle 1. Scan customer items <b>[E]</b> before ringing up the Register.</p>`
      );
    } else if (day === 3) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 3',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) to start your shift.</p>`
      );
    } else if (day === 4) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 4',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) to start your shift.</p>`
      );
    } else if (day === 5) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 5',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) to start your shift.</p>`
      );
    } else if (day === 6) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 6',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) to start your shift.</p>`
      );
    } else if (day === 7) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 7',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) to start your shift.</p>`
      );
    } else if (day === 8) {
      gameState.surgicalTools = true;
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 8',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>). The <b>Armory Wardrobe</b> against the NW wall is now accessible, and you can hang spare weapons on the <b>Wall Gun Rack</b> behind the counter.</p>`
      );
    } else if (day === 9) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'warehouse_delivery', label: 'Complete tonight\'s off-site delivery' },
        { id: 'escape_warehouse', label: 'Return to Mile 51' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 9',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) for tonight's off-site order. The vehicle outside drives with <b>WASD</b> (<b>[E]</b> to enter/exit).</p>`
      );
    } else if (day === 10) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
        { id: 'trash_1', label: 'Take Trash Bag out to Back Dumpster' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 10',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) to start your shift.</p>`
      );
    } else if (day === 11) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 11',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>). Check the Armory Wardrobe if you need extra gear or surveillance tools (<b>[C]</b> Cameras / <b>[V]</b> Heat Visor).</p>`
      );
    } else if (day === 12) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 12',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) to start your shift.</p>`
      );
    } else if (day === 13) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 13',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>). Remember you can toggle your <b>Heat Visor [V]</b> or <b>Security Cameras [C]</b> anytime.</p>`
      );
    } else if (day === 14) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'restock_1', label: 'Restock Aisle 1 shelves' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 14',
        `<p>Overnight shift. Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) to begin.</p>`
      );
    } else if (day === 15) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'd15_boss', label: 'Secure the store' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 15',
        `<p>Dawn is breaking. Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) to finish the overnight shift.</p>`
      );
    } else if (day === 16) {
      gameState.hasHeatVisor = true;
      if (!gameState.ownedWeapons.includes('ar')) {
        gameState.ownedWeapons.push('ar');
        giveItemToFreeSlot(createWeaponItem('ar'));
      }
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in at Command Terminal (ID: ${gameState.employeeId})` },
        { id: 'd16_hunt', label: 'Clear active Facility alerts' },
      ]);
      this.showBriefing(
        'FACILITY COMMAND',
        'DAY 16',
        `<p>Welcome to the Facility. Clock in at the Command Terminal (ID: <b>${gameState.employeeId}</b>).</p>
        <p>Use <b>[M]</b> for the Tactical Command Map, <b>[Z]/[X]/[B]</b> for Strike Squad stances, <b>[V]</b> for Heat Visor, and <b>Cold Storage</b> in the NE corner for bagged specimens.</p>`
      );
    } else if (day === 17) {
      gameState.hasHeatVisor = true;
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in at Command Terminal (ID: ${gameState.employeeId})` },
        { id: 'd17_mimics', label: 'Clear active Facility alerts' },
      ]);
      this.showBriefing(
        'FACILITY COMMAND',
        'DAY 17',
        `<p>Clock in at the Command Terminal (ID: <b>${gameState.employeeId}</b>). Keep your <b>Heat Visor [V]</b> and <b>Tactical Map [M]</b> handy.</p>`
      );
    } else if (day === 18) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in at Command Terminal (ID: ${gameState.employeeId})` },
        { id: 'd18_boss', label: 'Clear perimeter alert' },
      ]);
      this.showBriefing(
        'FACILITY COMMAND',
        'DAY 18',
        `<p>Clock in at the Command Terminal (ID: <b>${gameState.employeeId}</b>). Monitor the <b>Tactical Map [M]</b> and coordinate your squad.</p>`
      );
    } else if (day === 19) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in at Command Terminal (ID: ${gameState.employeeId})` },
        { id: 'd19_unmask', label: 'Investigate Containment Wing' },
      ]);
      this.showBriefing(
        'FACILITY COMMAND',
        'DAY 19',
        `<p>Clock in at the Command Terminal (ID: <b>${gameState.employeeId}</b>). Check the West Wing when cleared.</p>`
      );
    } else if (day === 20) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in at Command Terminal (ID: ${gameState.employeeId})` },
        { id: 'd20_files', label: 'Access East Wing Terminal [E]' },
        { id: 'generator', label: 'Trigger Override Panel [E]' },
      ]);
      this.showBriefing(
        'FACILITY COMMAND',
        'DAY 20',
        `<p>Clock in at the Command Terminal (ID: <b>${gameState.employeeId}</b>). Access the <b>East Wing Lab Terminal [E]</b> and the <b>Override Panel [E]</b>.</p>`
      );
    } else if (day === 21) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in at Command Terminal (ID: ${gameState.employeeId})` },
        { id: 'd21_ambush', label: 'Complete perimeter sweep' },
      ]);
      this.showBriefing(
        'FACILITY COMMAND',
        'DAY 21',
        `<p>Clock in at the Command Terminal (ID: <b>${gameState.employeeId}</b>) for tonight's deployment. Keep your squad close and watch the <b>Tactical Map [M]</b>.</p>`
      );
    } else if (day === 22) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'd22_rogue', label: 'Reach the Armory Wardrobe' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 22',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>) and reach the <b>Armory Wardrobe</b>.</p>`
      );
    } else if (day === 23) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'd23_holdout', label: 'Hold the store' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 23',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>). Use your <b>Cameras [C]</b>, <b>Heat Visor [V]</b>, and Armory gear to hold the store.</p>`
      );
    } else if (day === 24) {
      this.chores.setChores([
        { id: 'clock_in', label: `Clock in on Wall Phone (ID: ${gameState.employeeId})` },
        { id: 'd24_sedated', label: 'Head toward the Front Door' },
      ]);
      this.showBriefing(
        'MILE 51',
        'DAY 24',
        `<p>Clock in on the Wall Phone (ID: <b>${gameState.employeeId}</b>).</p>`
      );
    } else if (day === 25) {
      gameState.clockedIn = true;
      this.chores.setChores([
        { id: 'd25_escape', label: 'Find the exit (Flashlight [F])' },
      ]);
      this.showBriefing(
        'UNKNOWN',
        'DAY 25',
        `<p>Pitch dark. Press <b>[F]</b> for your Flashlight and find a way out.</p>`
      );
    }
  }

  showDay1Briefing() {
    const eid = gameState.employeeId || '5446';
    const c = this.chores.chores.find((item) => item.id === 'clock_in');
    if (c) c.label = `Clock in on Wall Phone (ID: ${eid})`;
    this.showBriefing(
      'MILE 51',
      'DAY 1',
      `<p>Another late-night shift in the New Mexico desert. Keep the store running.</p>
      <ul>
        <li><b>Step 1:</b> Walk behind the counter to the <b>Wall Phone [E]</b> and enter your Employee ID (<b>${eid}</b>) to clock in.</li>
        <li><b>Step 2:</b> Restock <b>Aisle 1</b>, scan customer items <b>[E]</b>, and ring them up at the Register.</li>
      </ul>`
    );
  }

  spawnBloodAt(pos) {
    if (pos) {
      this.world.meshes.bloodMess.position.set(pos.x, 0.02, pos.z);
    }
    this.world.meshes.bloodMess.visible = true;
    this.chores.addChore('clean_mess', 'Wipe up blood mess');
  }

  onAnyMutantDowned(ent = null) {
    if (ent && !ent.alive) {
      this.spawnBloodAt(ent.mesh.position);
    }
    this.chores.addChore('bag_specimen', 'Bag specimen (bag under counter)');
    this.chores.addChore('call_cleaner', 'Call Cleaner (555-0151)');
    this.onSubtitle('Specimen downed! Bag it [E] and store in Walk-In Freezer or call Cleaner (555-0151).');
  }

  onSpecimenBagged() {
    this.chores.completeChore('bag_specimen');
  }

  onClockIn() {
    this.chores.completeChore('clock_in');
    this.elapsed = 0;
    this.customerTimer = 10;
    const d = gameState.day;

    if (d === 1) {
      this.day1CustomersSpawned = 1;
      this.onSubtitle('Clocked in. Restock Aisle 1 while customers come through...');
      setTimeout(() => {
        if (gameState.day !== 1 || !gameState.clockedIn) return;
        this.entities.spawnCustomer({
          name: 'Traveler',
          shirtColor: 0x4b6e58,
          onAtCounter: (cust) => {
            this.spawnCustomerCounterItems(cust);
            this.onSubtitle('Customer placed items on the counter! Click/[E] each item to scan, then Register [E].');
          },
        });
      }, 2000);
    } else if (d === 2) {
      this.onSubtitle('Clocked in. Quiet night... too quiet.');
      setTimeout(() => {
        if (gameState.day !== 2 || !gameState.clockedIn) return;
        this.entities.spawnCustomer({
          name: 'Balding Man',
          balding: true,
          shirtColor: 0x7c6a4b,
          onAtCounter: (cust) => {
            this.onSubtitle('Customer: "Hey there! Just buying thi—"');
            this.world.triggerVentDust(0.8, 4.2);
            sound.ventRattle();
            this.pendingMonsterSpawns += 1;
            setTimeout(() => {
              this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
              if (gameState.day !== 2) return;
              cust.alive = false;
              cust.state = 'downed';
              this.entities.snapToOpenFloor(cust.mesh.position);
              cust.mesh.rotation.x = -Math.PI / 2;
              cust.mesh.position.y = 0.25;
              if (cust.interactable) {
                cust.interactable.enabled = true;
                cust.interactable.label = '[E] Bag Dead Customer -> Freezer/Dumpster';
              }
              this.spawnBloodAt(cust.mesh.position);
              this.onSubtitle('Something drops from the ceiling vent! Put it down with the Tranq Pistol [1]!');
              this.entities.spawnMutant({
                variant: 'Standard',
                entryType: 'vent',
                x: 0.8,
                z: 4.2,
                onDowned: (ent) => this.onAnyMutantDowned(ent),
              });
            }, 1500);
          },
        });
      }, 3000);
    } else if (d === 4) {
      this.onSubtitle('Clocked in.');
      setTimeout(() => {
        if (gameState.day !== 4 || !gameState.clockedIn) return;
        this.entities.spawnCleaner(null, (cleaner) => {
          if (!gameState.ownedWeapons.includes('shotgun')) {
            gameState.ownedWeapons.push('shotgun');
          }
          giveItemToFreeSlot(createWeaponItem('shotgun'));
          this.showBriefing(
            'THE OFFICIAL / CLEANER',
            'ARMORED SPECIMENS & THE WALK-IN FREEZER',
            `<p>"Tough-skinned experiments broke containment tonight. Your tranquilizer darts will only stagger them for a second."</p>
            <ul>
              <li><b>Double-Barrel Shotgun (8 Slugs):</b> Added to your inventory. Use it to put down Armored Mutants (<b>$500</b> dead bounty).</li>
              <li><b>1 Pickup Call Per Day:</b> I only answer the hotline <b>once per shift</b> (555-0151).</li>
              <li><b>Walk-In Freezer (NW Room):</b> Bag multiple specimens and store them in the freezer for bulk pickup—just don't let live specimens expire!</li>
            </ul>`,
            () => {
              gameState.freezerUnlocked = true;
              if (this.world.openFreezerDoor) this.world.openFreezerDoor();
              this.entities.sendCleanerOut(cleaner, null, true);
            }
          );
        });
      }, 1500);
    } else if (d === 6) {
      this.onSubtitle('Clocked in. Rain is pouring outside...');
      this.pendingMonsterSpawns += 1;
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 6 || !gameState.clockedIn) return;
        this.entities.spawnMimicCustomer((mimic) => {
          this.showBriefing(
            'ANOMALY ALERT',
            'MIMIC CUSTOMERS',
            `<p>A towering customer just walked up to the counter in pouring rain and said: <i>"Great weather we are having today!"</i></p>
            <ul>
              <li>Look closely: they look almost identical to a regular customer, except for their <b>eerie, unnatural pale-yellow eyes</b>.</li>
              <li><b>Tranquilizers won't stop a Mimic</b>—blast it with the <b>Shotgun</b>!</li>
              <li><b>Warning:</b> Shooting a real human customer with a lethal weapon still costs <b>-$1,000</b>.</li>
            </ul>`,
            () => {
              setTimeout(() => {
                if (mimic.state === 'waiting') {
                  mimic.state = 'active';
                  sound.monsterArrival();
                }
              }, 1600);
            }
          );
        });
      }, 4000);
    } else if (d === 7) {
      this.showBriefing(
        'THE OFFICIAL / CLEANER',
        'AUTOPSY LAB & SPECIMEN RESEARCH',
        `<p>"Dead specimens can always go in the Walk-In Freezer for <b>$500</b>—or you can bring them to the <b>Autopsy Lab (South-West room)</b>."</p>
        <ul>
          <li>Place a bagged dead specimen on the metal surgical table to start the <b>Steady-Hand Harvesting Minigame</b>.</li>
          <li>Extracting research data earns favor and a spin on the <b>Reward Wheel</b> (health/sanity buffs, ammo, armor, bonus cash, or special not-for-sale items).</li>
        </ul>`
      );
    } else if (d === 8) {
      this.showBriefing(
        'THE OFFICIAL / CLEANER',
        'ARMORY WARDROBE & SURGICAL TOOLS',
        `<p>"I had a heavy metal <b>Armory Wardrobe</b> delivered against your NW wall, along with a set of <b>Surgical Tools</b>."</p>
        <ul>
          <li><b>Armory Wardrobe [E]:</b> Spend your cash on ammo, Body Armor (30 hits), Health Pills, Flamethrower, AR Rifle, AA-12 upgrade, or a Replacement Car—and swap owned weapons into your 3 slots.</li>
          <li><b>Surgical Tools (Slot-Free):</b> Widens your target ring in the Autopsy Lab harvesting minigame.</li>
        </ul>`
      );
    } else if (d === 9) {
      this.showBriefing(
        'DELIVERY DISPATCH',
        'THE OLD WAREHOUSE & HONDA CIVIC',
        `<p>A late-night delivery order just came in for the <b>Old Warehouse</b> north of the highway.</p>
        <ul>
          <li>Walk outside to the beaten-up <b>Honda Civic [E]</b> and drive north using <b>WASD</b> (watch your fuel—it burns gas fast!).</li>
          <li>Drop off the delivery at the glowing crate, survive whatever comes out of the dark, and floor it back to Mile 51.</li>
        </ul>`
      );
    } else if (d === 10) {
      if (!gameState.ownedWeapons.includes('flamethrower')) {
        gameState.ownedWeapons.push('flamethrower');
        giveItemToFreeSlot(createWeaponItem('flamethrower'));
        this.showBriefing(
          'THE OFFICIAL / CLEANER',
          'SPECIAL DELIVERY: FLAMETHROWER',
          `<p>"You'll need fire for what's coming next shift. I left a <b>Flamethrower</b> in your gear—don't burn the store down."</p>
          <p>Stay sharp tonight—the store lights are already flickering...</p>`
        );
      } else {
        this.onSubtitle('Clocked in.');
      }
    } else if (d === 11) {
      this.onSubtitle('Clocked in. Restock Aisle 1.');
    } else if (d === 12) {
      this.onSubtitle('Clocked in.');
      this.pendingMonsterSpawns += 1;
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 12 || !gameState.clockedIn) return;
        this.entities.spawnMutant({
          variant: 'Standard',
          entryType: 'front_door',
          onDowned: () => {
            this.onAnyMutantDowned();
            if (!this.flags.has('d12_gift')) {
              this.flags.add('d12_gift');
              setTimeout(() => {
                if (gameState.day !== 12) return;
                this.showBriefing(
                  'THE OFFICIAL / CLEANER',
                  'CHOOSE YOUR SURVEILLANCE UPGRADE',
                  `<p>"Tomorrow gets ugly. Pick one free surveillance upgrade from my stash—you can buy the other in the Armory later:"</p>
                  <ul>
                    <li><b>Security Camera System [C]:</b> Check live feeds of every room &amp; ceiling vent.</li>
                    <li><b>Heat-Sensory Visor [V]:</b> See thermal signatures straight through walls &amp; vents.</li>
                  </ul>`,
                  () => {
                    gameState.hasHeatVisor = true;
                    this.onSubtitle('Equipped Heat-Sensory Visor! Press [V] to toggle.');
                  },
                  {
                    label: 'CHOOSE CAMERAS [C]',
                    onClick: () => {
                      gameState.hasCameras = true;
                      this.onSubtitle('Installed Security Camera System! Press [C] to open feeds.');
                    },
                  }
                );
              }, 5000);
            }
          },
        });
      }, 6000);
    } else if (d === 13) {
      this.onSubtitle('Clocked in. Keep your tools handy ([V] / [C]).');
      this.entities.spawnMutant({
        variant: 'VentLurker',
        entryType: 'direct',
        x: 1.0,
        z: 0.0,
        onDowned: (ent) => this.onAnyMutantDowned(ent),
      });
      this.pendingMonsterSpawns += 1;
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 13 || !gameState.clockedIn) return;
        this.entities.spawnMimicCustomer(() => this.onSubtitle('Customer waiting at the Register.'));
      }, 5000);
    } else if (d === 14) {
      this.onSubtitle('Clocked in for the overnight lockdown. Stay sharp.');
    } else if (d === 15) {
      this.onSubtitle('The Cleaner stumbles through the front door...');
      const cleaner = this.entities.spawnCleaner([new THREE.Vector3(1.2, 0, 2.2)], null);
      const spawnTransformedBoss = () => {
        if (gameState.day !== 15) return;
        if (cleaner) {
          cleaner.mesh.visible = false;
          cleaner.state = 'gone';
        }
        const boss = this.entities.spawnMutant({
          variant: 'Boss',
          entryType: 'direct',
          x: 1.2,
          z: 2.2,
          stalkPortals: 3,
          onDowned: () => {
            this.onSubtitle('The 10-foot anomaly crashes to the floor...');
            setTimeout(() => {
              if (gameState.day !== 15) return;
              this.chores.completeChore('d15_boss');
              this.showBriefing(
                'THE CLEANER\'S DYING WORDS',
                'TAKE MY JOB AT THE FACILITY',
                `<p>The 10-foot anomaly collapses. From the bloodied floor, the dying Cleaner gasps: <i>"Take my job... at the facility. Pack your gear inside..."</i></p>
                <p>Two black-suit agents pull up in a luxury limo and escort you through a dozen electric fences into <b>Act III</b>.</p>`
              );
            }, 5000);
          },
        });
        if (boss) {
          boss.aiPhase = 'vanished';
          boss.mesh.visible = false;
          boss.aiTimer = 3.0;
          if (this.entities.onMonsterTeleport) this.entities.onMonsterTeleport();
          this.onSubtitle('It vanished into the dark... watch the corners and listen to the lights!');
        }
      };
      if (this.onDay15Morph && cleaner) {
        this.onDay15Morph(cleaner, spawnTransformedBoss);
      } else {
        setTimeout(spawnTransformedBoss, 3200);
      }
    } else if (d === 16) {
      this.entities.spawnSquad(4, -140, 1.0);
      const wavePlan = [
        { variant: 'Standard', zoneId: 'warehouse_a', label: 'MOTION SENSOR: Movement detected in WAREHOUSE A. Check Tactical Map [M].' },
        { variant: 'Standard', zoneId: 'containment', label: 'MOTION SENSOR: Movement detected in CONTAINMENT WING.' },
        { variant: 'Armored', zoneId: 'warehouse_b', label: 'MOTION SENSOR: Movement detected in WAREHOUSE B.' },
      ];
      let waveIdx = 0;
      const spawnWave = () => {
        if (gameState.day !== 16 || waveIdx >= wavePlan.length) return;
        const w = wavePlan[waveIdx];
        const z = FACILITY_ZONES.find((fz) => fz.id === w.zoneId) || FACILITY_ZONES[5];
        this.onSubtitle(w.label);
        this.entities.spawnMutant({
          variant: w.variant,
          entryType: 'direct',
          x: FACILITY_OFFSET_X + z.lx,
          z: FACILITY_OFFSET_Z + z.lz,
          onDowned: () => {
            waveIdx += 1;
            if (waveIdx >= wavePlan.length) {
              this.chores.completeChore('d16_hunt');
              this.onSubtitle('All Facility sectors cleared! Return to Command Terminal and clock out.');
            } else {
              this.onSubtitle('Threat neutralized. Scanning Facility motion sensors...');
              setTimeout(spawnWave, 4500);
            }
          },
        });
      };
      spawnWave();
    } else if (d === 17) {
      this.entities.spawnSquad(4, -140, 1.0);
      const wavePlan = [
        { zoneId: 'parking', label: 'MOTION SENSOR: Signal near PARKING LOT. Use Heat Visor [V] & Map [M].' },
        { zoneId: 'warehouse_a', label: 'MOTION SENSOR: Signal inside WAREHOUSE A.' },
        { zoneId: 'east_lab', label: 'MOTION SENSOR: Signal inside EAST WING LAB.' },
      ];
      let waveIdx = 0;
      const spawnWave = () => {
        if (gameState.day !== 17 || waveIdx >= wavePlan.length) return;
        const w = wavePlan[waveIdx];
        const z = FACILITY_ZONES.find((fz) => fz.id === w.zoneId) || FACILITY_ZONES[7];
        this.onSubtitle(w.label);
        const m = this.entities.spawnMutant({
          variant: 'Mimic',
          entryType: 'direct',
          x: FACILITY_OFFSET_X + z.lx,
          z: FACILITY_OFFSET_Z + z.lz,
          onDowned: () => {
            waveIdx += 1;
            if (waveIdx >= wavePlan.length) {
              this.chores.completeChore('d17_mimics');
              this.onSubtitle('All Facility sectors cleared! Return to Command Terminal and clock out.');
            } else {
              this.onSubtitle('Target down. Scanning Facility sensors...');
              setTimeout(spawnWave, 4500);
            }
          },
        });
        m.waypoints = [];
        m.state = 'active';
      };
      spawnWave();
    } else if (d === 18) {
      this.entities.spawnSquad(4, -140, 1.0);
      this.onSubtitle('PERIMETER ALERT: Breach in the PARKING LOT! Check Tactical Map [M].');
      this.entities.spawnMutant({
        variant: 'Boss',
        entryType: 'direct',
        x: -140,
        z: 22,
        onDowned: () => {
          this.chores.completeChore('d18_boss');
          this.onSubtitle('Perimeter clear. Return to Command Terminal and clock out.');
        },
      });
    } else if (d === 19) {
      this.entities.spawnSquad(4, -140, 1.0);
      this.onSubtitle('ALERT: Containment Wing cell door open. Investigate West Wing.');
      this.entities.spawnMutant({
        variant: 'Boss',
        entryType: 'direct',
        x: -155,
        z: -3,
        onDowned: () => {
          this.onSubtitle('The containment anomaly collapses...');
          setTimeout(() => {
            if (gameState.day !== 19) return;
            this.chores.completeChore('d19_unmask');
            this.showBriefing(
              'PROJECT MINOTAUR',
              'THE TRUTH',
              `<p>Looking at its torn face, you recognize a former facility Cleaner—forcibly mutated to test how much a human body can withstand.</p>`
            );
          }, 5000);
        },
      });
    } else if (d === 20) {
      this.entities.spawnSquad(4, -140, 1.0);
      this.onSubtitle('Access the Project Minotaur Terminal [E] in East Wing Lab and trip the Containment Override Panel [E]!');
    } else if (d === 21) {
      sound.playVoice('day21_officials', 1.0);
      this.entities.spawnSquad(4, -140, 1.0);
      const wavePlan = [
        { variant: 'Standard', zoneId: 'parking', label: 'ALERT: Movement in PARKING LOT!' },
        { variant: 'Armored', zoneId: 'containment', label: 'ALERT: Movement in CONTAINMENT WING!' },
        { variant: 'FireWeak', zoneId: 'warehouse_a', label: 'ALERT: Movement in WAREHOUSE A!' },
        { variant: 'Standard', zoneId: 'warehouse_b', label: 'ALERT: Movement in WAREHOUSE B!' },
      ];
      let waveIdx = 0;
      const spawnWave = () => {
        if (gameState.day !== 21 || waveIdx >= wavePlan.length) return;
        const w = wavePlan[waveIdx];
        const z = FACILITY_ZONES.find((fz) => fz.id === w.zoneId) || FACILITY_ZONES[7];
        this.onSubtitle(w.label);
        this.entities.spawnMutant({
          variant: w.variant,
          entryType: 'direct',
          x: FACILITY_OFFSET_X + z.lx,
          z: FACILITY_OFFSET_Z + z.lz,
          onDowned: () => {
            waveIdx += 1;
            if (waveIdx >= wavePlan.length) {
              this.chores.completeChore('d21_ambush');
              this.onSubtitle('Facility clear. Return to Command Terminal to clock out.');
            } else {
              this.onSubtitle('Sector clear—another signal incoming on Tactical Map [M]!');
              setTimeout(spawnWave, 4000);
            }
          },
        });
      };
      spawnWave();
    } else if (d === 22) {
      this.onSubtitle('Evade the roaming anomalies and reach the Armory Wardrobe inside Mile 51!');
      this.entities.spawnMutant({ variant: 'Armored', entryType: 'direct', x: 2.5, z: 16, onDowned: () => {} });
      this.entities.spawnMutant({ variant: 'FireWeak', entryType: 'direct', x: -3.5, z: 22, onDowned: () => {} });
    } else if (d === 23) {
      this.onSubtitle('Clocked in. Movement outside the store...');
      let kills = 0;
      const onKill = () => {
        kills += 1;
        if (kills === 2) {
          this.onSubtitle('More movement outside!');
          this.entities.spawnMutant({ variant: 'FireWeak', entryType: 'back_door', onDowned: onKill });
          this.entities.spawnMutant({ variant: 'VentLurker', entryType: 'direct', x: 1.0, z: 0.0, onDowned: onKill });
        } else if (kills >= 4) {
          this.chores.completeChore('d23_holdout');
          this.onSubtitle('Last Stand survived! Clock out before tactical forces regroup.');
        }
      };
      this.entities.spawnMutant({ variant: 'Standard', entryType: 'front_door', onDowned: onKill });
      this.entities.spawnMutant({ variant: 'Armored', entryType: 'aisle_corner', onDowned: onKill });
    } else if (d === 24) {
      this.onSubtitle('Sedative gas is flooding the room... stumble toward the front door...');
    } else {
      this.onSubtitle('Clocked in. Tackle your chores and watch the store.');
    }
  }

  spawnNextRandomChore() {
    if (this.isIncidentOrCleanupActive()) {
      this.deferredChoreCount += 1;
      this.resumeChoreDelay = 2.5;
      return;
    }
    const eligible = ['restock'];
    if (this.bathroomUses >= 1) eligible.push('bathroom');
    if (this.trashUses >= 1) eligible.push('trash');

    // Limit each store task type to once per day max
    const unusedToday = eligible.filter((t) => !this.usedChoreTypesToday.has(t));
    if (unusedToday.length === 0) {
      if (this.usedChoreTypesToday.size >= 3) {
        this.extraChoresRemaining = 0;
        return;
      }
      // Wait for customers to use bathroom/trash before spawning another unique chore
      const dayAtDefer = gameState.day;
      setTimeout(() => {
        if (gameState.day === dayAtDefer && gameState.clockedIn) this.spawnNextRandomChore();
      }, 4500);
      return;
    }

    const nonActive = unusedToday.filter((t) => !this.chores.hasChorePrefix(t));
    if (nonActive.length === 0) {
      this.extraChoresRemaining = 0;
      return;
    }
    const pick = nonActive[Math.floor(Math.random() * nonActive.length)];
    this.usedChoreTypesToday.add(pick);
    this.choreHistory.push(pick);
    this.choreSeq += 1;

    if (pick === 'restock') {
      const aisleIdx = Math.floor(Math.random() * 3);
      const aisleNum = aisleIdx + 1;
      this.chores.addChore(`restock_${this.choreSeq}`, `Restock Aisle ${aisleNum} shelves`, aisleIdx);
      sound.tone(660, 0.12, 'triangle', 0.08);
      this.onSubtitle(`New task: Restock Aisle ${aisleNum} shelves`);
    } else if (pick === 'bathroom') {
      this.bathroomUses = 0;
      this.chores.addChore(`bathroom_${this.choreSeq}`, 'Clean the Bathroom floor');
      sound.tone(660, 0.12, 'triangle', 0.08);
      this.onSubtitle('New task: Clean the Bathroom floor');
    } else {
      this.trashUses = 0;
      this.chores.addChore(`trash_${this.choreSeq}`, 'Take Trash Bag out to Back Dumpster');
      sound.tone(660, 0.12, 'triangle', 0.08);
      this.onSubtitle('New task: Empty Back Room Trash to Dumpster');
    }
  }

  onChoreActivity(choreId) {
    if (!gameState.clockedIn) return;
    const d = gameState.day;

    // Randomized multi-wave store chores (never more than 2 consecutive, 5-15s delay)
    if (choreId.endsWith('_done') && this.extraChoresRemaining > 0) {
      this.extraChoresRemaining -= 1;
      this.pendingChoreTimers += 1;
      const dayAtComplete = gameState.day;
      const delay = 5000 + Math.random() * 10000;
      setTimeout(() => {
        this.pendingChoreTimers = Math.max(0, this.pendingChoreTimers - 1);
        if (gameState.day === dayAtComplete && gameState.clockedIn) {
          this.spawnNextRandomChore();
        }
      }, delay);
    }

    // Distraction-triggered monster & blackout beats (hidden from task list until downed!)
    if (d === 3 && !this.flags.has('d3_mutant') && (choreId === 'restock_1' || choreId === 'trash_1')) {
      this.flags.add('d3_mutant');
      const entry = choreId === 'trash_1' ? 'back_door' : 'aisle_corner';
      this.pendingMonsterSpawns += 1;
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 3 || !gameState.clockedIn) return;
        this.entities.spawnMutant({
          variant: 'Standard',
          entryType: entry,
          onDowned: (ent) => this.onAnyMutantDowned(ent),
        });
      }, 2400);
    }

    if (d === 4 && !this.flags.has('d4_wave') && choreId === 'restock_1') {
      this.flags.add('d4_wave');
      this.pendingMonsterSpawns += 2;
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 4 || !gameState.clockedIn) return;
        this.entities.spawnMutant({
          variant: 'Standard',
          entryType: 'aisle_corner',
          onDowned: (ent) => this.onAnyMutantDowned(ent),
        });
      }, 2200);
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 4 || !gameState.clockedIn) return;
        this.entities.spawnMutant({
          variant: 'Armored',
          entryType: 'front_door',
          onDowned: (ent) => this.onAnyMutantDowned(ent),
        });
      }, 9000);
    }

    if (d === 5 && !this.flags.has('d5_blackout') && choreId.endsWith('_done')) {
      this.flags.add('d5_blackout');
      setTimeout(() => {
        if (gameState.day !== 5 || !gameState.clockedIn) return;
        gameState.powerOut = true;
        this.world.setStorePower(false);
        sound.glitchBurst();
        this.chores.addChore('generator', 'Follow desert poles & restart Generator');
        this.entities.spawnSilhouette('flee', 2.5, 54);
        this.showBriefing(
          'POWER OUTAGE',
          'THE BLACKOUT',
          `<p>The lights just died across the entire store—leaving you in pitch darkness.</p>
          <ul>
            <li>Press <b>[F]</b> to turn on your built-in Flashlight.</li>
            <li>Head out the Front Door and follow the <b>lit desert utility poles</b> south to the <b>Desert Generator</b> to restore power.</li>
          </ul>`
        );
      }, 1800);
    }

    if (d === 7 && !this.flags.has('d7_armored') && choreId === 'restock_1') {
      this.flags.add('d7_armored');
      this.pendingMonsterSpawns += 1;
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 7 || !gameState.clockedIn) return;
        this.entities.spawnMutant({
          variant: 'Armored',
          entryType: 'front_door',
          onDowned: (ent) => this.onAnyMutantDowned(ent),
        });
      }, 2500);
    }

    if (d === 8 && !this.flags.has('d8_wave') && choreId === 'restock_1') {
      this.flags.add('d8_wave');
      this.pendingMonsterSpawns += 2;
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 8 || !gameState.clockedIn) {
          this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
          return;
        }
        this.entities.spawnMutant({
          variant: 'Standard',
          entryType: 'aisle_corner',
          onDowned: (ent) => this.onAnyMutantDowned(ent),
        });
        setTimeout(() => {
          this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
          if (gameState.day === 8) {
            this.entities.spawnMutant({
              variant: 'Armored',
              entryType: 'front_door',
              onDowned: (ent) => this.onAnyMutantDowned(ent),
            });
          }
        }, 6000);
      }, 2200);
    }

    if (d === 11 && !this.flags.has('d11_surge') && choreId === 'restock_1') {
      this.flags.add('d11_surge');
      this.pendingMonsterSpawns += 2;
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 11 || !gameState.clockedIn) return;
        this.entities.spawnMutant({ variant: 'Standard', entryType: 'aisle_corner', onDowned: (ent) => this.onAnyMutantDowned(ent) });
        this.entities.spawnMutant({ variant: 'FireWeak', entryType: 'front_door', onDowned: (ent) => this.onAnyMutantDowned(ent) });
      }, 2200);
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 11 || !gameState.clockedIn) return;
        this.entities.spawnMutant({ variant: 'FireWeak', entryType: 'back_door', onDowned: (ent) => this.onAnyMutantDowned(ent) });
      }, 8500);
    }

    if (d === 14 && !this.flags.has('d14_ambush') && choreId === 'restock_1') {
      this.flags.add('d14_ambush');
      this.pendingMonsterSpawns += 1;
      setTimeout(() => {
        this.pendingMonsterSpawns = Math.max(0, this.pendingMonsterSpawns - 1);
        if (gameState.day !== 14 || !gameState.clockedIn) return;
        this.entities.spawnMutant({ variant: 'Armored', entryType: 'back_door', onDowned: (ent) => this.onAnyMutantDowned(ent) });
      }, 4500);
    }

    if (d === 10 && !this.flags.has('d10_blackout') && choreId === 'restock_1') {
      this.flags.add('d10_blackout');
      setTimeout(() => {
        if (gameState.day !== 10 || !gameState.clockedIn) return;
        gameState.powerOut = true;
        this.world.setStorePower(false);
        sound.glitchBurst();
        this.chores.addChore('generator', 'Restart Desert Generator & survive return');
        this.onSubtitle('Power outage again! Turn on your Flashlight [F] and head to the Desert Generator.');
      }, 2000);
    }
  }

  onGeneratorInteract() {
    if (!gameState.powerOut) {
      this.onSubtitle('Desert Generator is humming normally.');
      return;
    }
    gameState.powerOut = false;
    this.world.setStorePower(true);
    sound.pickup();
    this.chores.completeChore('generator');
    if (gameState.day === 5) this.flags.add('d5_generator_restarted');

    if (gameState.day === 10 && !this.flags.has('d10_ambush')) {
      this.flags.add('d10_ambush');
      this.onSubtitle('Power restored! Head back to the store—something is out here!');
      sound.monsterArrival();
      this.entities.spawnSilhouette('charge', 2.5, 34);
    } else {
      this.onSubtitle('Generator restarted! Head back inside Mile 51 and clock out.');
    }
  }

  onWarehouseDropInteract() {
    if (gameState.day !== 9 || this.flags.has('d9_delivered')) return;
    this.flags.add('d9_delivered');
    sound.pickup();
    this.chores.completeChore('warehouse_delivery');
    this.onSubtitle('Delivery dropped. Get back to the car!');
    const m = this.entities.spawnMutant({
      variant: 'Armored',
      entryType: 'aisle_corner',
      onDowned: (ent) => this.onAnyMutantDowned(ent),
    });
    if (m) {
      m.mesh.position.set(1.5, 0, -56);
      m.waypoints = [];
    }
  }

  onWitnessPanic() {
    this.clearCounterItems();
  }

  onMonsterKilledCustomer(cust = null) {
    this.clearCounterItems();
    this.spawnBloodAt(cust ? cust.mesh.position : null);
    this.onSubtitle('The mutant killed the customer and is coming for YOU! Bag the body into the Freezer and clean up.');
  }

  onCustomerKilled(cust = null) {
    if (!cust || cust === this.activeCheckoutCustomer) {
      this.clearCounterItems();
      const nextCust = this.entities.entities.find(
        (e) => e.kind === 'customer' && e.state === 'waiting' && e !== cust
      );
      if (nextCust) {
        this.spawnCustomerCounterItems(nextCust);
      }
    }
    this.spawnBloodAt(cust ? cust.mesh.position : null);
  }

  onRegisterInteract() {
    const waitingCust = (this.activeCheckoutCustomer && this.activeCheckoutCustomer.state === 'waiting')
      ? this.activeCheckoutCustomer
      : this.entities.entities.find((e) => e.kind === 'customer' && e.state === 'waiting');
    if (!waitingCust) {
      this.onSubtitle('No customer waiting at the register.');
      return;
    }
    const unscanned = this.counterItems.filter((c) => !c.scanned).length;
    if (unscanned > 0) {
      sound.tone(180, 0.1, 'square', 0.06);
      this.onSubtitle(`Scan all items on the counter first! (${unscanned} left)`);
      return;
    }
    this.clearCounterItems();
    sound.registerBeep();
    this.entities.sendCustomerOut(waitingCust);
    const nextCust = this.entities.entities.find((e) => e.kind === 'customer' && e.state === 'waiting' && e !== waitingCust);
    if (nextCust) {
      this.spawnCustomerCounterItems(nextCust);
      this.onSubtitle('Checked out customer. Next customer stepped up to the counter.');
    } else {
      this.onSubtitle('Checked out customer.');
    }

    if (gameState.day === 1 && !this.flags.has('d1_cleaner')) {
      this.flags.add('d1_cleaner');
      setTimeout(() => {
        const cleaner = this.entities.spawnCleaner(null, null);
        const presentOffer = () => {
          this.dropCashOnCounter(1500, 'Cleaner Signing Bonus');
          if (!gameState.ownedWeapons.includes('tranq')) gameState.ownedWeapons.push('tranq');
          giveItemToFreeSlot(createWeaponItem('tranq'));
          this.showBriefing(
            'THE OFFICIAL / CLEANER',
            'AN UNUSUAL OFFER',
            `<p>"I need your help... no, <b>your country</b> needs your help. We have reason to believe there are some strange things wandering out of the desert at night—escaped experiments from a few miles up the road."</p>
            <p>"If you see any strange specimens in here, I want you to use this <b>tranquilizer gun</b> to put them down, stuff them into a bag from under your counter, put them in your <b>walk-in freezer</b>, and give me a call at <b>555-0151</b>."</p>
            <p>"I'll pay you <b>$1,500</b> for every live specimen and <b>$500</b> if you have to put one down for good—on top of your $100 store shift. I only answer one call a night, so use that freezer. Here's <b>$1,500</b> on the counter to get you started."</p>
            <p><i>(Tip: If a customer spots a monster, hit them with 1 Tranq Dart before they escape so they don't expose the secret! Never shoot a real human with lethal weapons, or it's -$1,000.)</i></p>`,
            () => {
              gameState.freezerUnlocked = true;
              if (this.world.openFreezerDoor) this.world.openFreezerDoor();
              this.entities.sendCleanerOut(cleaner, null, true);
            }
          );
        };
        if (this.onCleanerCutscene) {
          this.onCleanerCutscene(cleaner, presentOffer);
        } else {
          presentOffer();
        }
      }, 1500);
    }
  }

  onCallCleaner() {
    if (gameState.cleanerCallsUsedToday >= 1) {
      this.onSubtitle('No answer—the Cleaner only answers 1 pickup call per day!');
      return false;
    }
    gameState.cleanerCallsUsedToday += 1;
    sound.phoneRing();
    setTimeout(() => sound.playVoice('cleaner_phone_yes', 1.0), 450);
    this.onSubtitle('Phone: *One ring* — "Yes?" *Click.* (Official arriving in ~15 seconds)');
    this.waitingCleanerPickup = true;
    this.pickupTimer = 15;
    return true;
  }

  processCleanerPickup() {
    const freezerPath = [
      new THREE.Vector3(2.5, 0, 5.0),
      new THREE.Vector3(0.8, 0, -3.5),
      new THREE.Vector3(-4.0, 0, -3.5),
      new THREE.Vector3(-6.4, 0, -3.5),
    ];

    this.entities.spawnCleaner(freezerPath, (cleaner) => {
      let total = 0;
      let count = 0;

      for (let i = 0; i < gameState.slots.length; i++) {
        const s = gameState.slots[i];
        if (s && s.id === 'bagged_specimen') {
          total += s.value;
          gameState.slots[i] = null;
          count++;
        }
      }

      for (const f of gameState.freezerSpecimens) {
        if (f.isWitness) count++;
        else {
          total += f.alive ? 1500 : 500;
          count++;
        }
      }
      gameState.freezerSpecimens = [];

      for (const e of this.entities.entities) {
        if (e.kind === 'mutant' && e.state === 'downed') {
          total += e.alive ? 1500 : 500;
          e.state = 'bagged';
          e.mesh.visible = false;
          if (e.interactable) e.interactable.enabled = false;
          count++;
        } else if (e.kind === 'customer' && e.state === 'downed') {
          e.state = 'bagged';
          e.mesh.visible = false;
          if (e.interactable) e.interactable.enabled = false;
          count++;
        }
      }

      this.chores.completeChore('bag_specimen');
      this.chores.completeChore('call_cleaner');
      if (count > 0) {
        if (cleaner.carriedBag) cleaner.carriedBag.visible = true;
        this.onSubtitle(`Official: "Got ${count} specimen(s). I'll drop $${total.toLocaleString()} on your counter on my way out."`);
        setTimeout(() => this.entities.sendCleanerOut(cleaner, () => this.dropCashOnCounter(total, `Cleaner Specimen Pickup (${count})`, true)), 1800);
      } else {
        sound.playVoice('cleaner_empty', 1.0);
        this.onSubtitle('Official: "Freezer is empty? Don\'t waste my call."');
        setTimeout(() => this.entities.sendCleanerOut(cleaner), 1800);
      }
    });
  }

  hasActiveThreat() {
    return this.entities.entities.some(
      (e) => e.kind === 'mutant' && (e.state === 'active' || e.state === 'staggered' || e.state === 'browsing' || e.state === 'waiting')
    );
  }

  isIncidentOrCleanupActive() {
    if (this.pendingMonsterSpawns > 0 || this.hasActiveThreat() || gameState.powerOut) return true;
    const hasUnbaggedBody = this.entities.entities.some(
      (e) => (e.kind === 'mutant' || e.kind === 'customer') && e.state === 'downed'
    );
    if (hasUnbaggedBody) return true;
    return gameState.slots.some((s) => s && s.id === 'bagged_specimen');
  }

  isDayReadyToClockOut() {
    if (!gameState.clockedIn || gameState.day === 25) return false;
    const day1Ready = gameState.day !== 1 || (this.flags.has('d1_cleaner') && this.day1CustomersSpawned >= 4);
    const day5Ready = gameState.day !== 5 || this.flags.has('d5_generator_restarted');
    const day10Ready = gameState.day !== 10 || (this.flags.has('d10_blackout') && this.flags.has('d10_ambush'));
    return (
      day1Ready &&
      day5Ready &&
      day10Ready &&
      this.extraChoresRemaining === 0 &&
      this.pendingChoreTimers === 0 &&
      this.deferredChoreCount === 0 &&
      this.pendingMonsterSpawns === 0 &&
      this.chores.allChoresDone() &&
      !this.hasActiveThreat() &&
      !this.waitingCleanerPickup &&
      !gameState.powerOut &&
      this.counterCash <= 0
    );
  }

  update(dt, playerPos) {
    if (this.waitingCleanerPickup) {
      this.pickupTimer -= dt;
      if (this.pickupTimer <= 0) {
        this.waitingCleanerPickup = false;
        this.processCleanerPickup();
      }
    }

    if (gameState.clockedIn && this.deferredChoreCount > 0) {
      if (this.isIncidentOrCleanupActive()) {
        this.resumeChoreDelay = 2.5;
      } else {
        this.resumeChoreDelay -= dt;
        if (this.resumeChoreDelay <= 0) {
          this.deferredChoreCount -= 1;
          this.resumeChoreDelay = 4.0;
          this.spawnNextRandomChore();
        }
      }
    }

    const readyToEndDay = this.isDayReadyToClockOut();

    if (gameState.day === 1 && gameState.clockedIn && !this.day1PeekDone) {
      this.day1PeekTimer -= dt;
      if (this.day1PeekTimer <= 0) {
        this.day1PeekDone = true;
        if (this.onDay1Peek) this.onDay1Peek();
      }
    }

    // Multiple organic customers throughout the shift (Act I & II store days only)
    if (gameState.clockedIn && !readyToEndDay && !gameState.powerOut && gameState.day !== 9 && gameState.day < 15) {
      const canSpawnMoreDay1 = gameState.day === 1 ? this.day1CustomersSpawned < 5 : true;
      if (canSpawnMoreDay1 && gameState.day >= 1) {
        this.customerTimer -= dt;
        if (this.customerTimer <= 0) {
          this.customerTimer = gameState.day === 1 ? (14 + Math.random() * 6) : (20 + Math.random() * 12);
          const activeCusts = this.entities.entities.filter((e) => e.kind === 'customer' && e.alive && e.state !== 'gone').length;
          if (activeCusts < 1) {
            if (gameState.day === 1) this.day1CustomersSpawned += 1;
            const colors = [0x4b6e58, 0x803e38, 0x3b4d7a, 0x7c6a4b];
            this.entities.spawnCustomer({
              shirtColor: colors[Math.floor(Math.random() * colors.length)],
              onAtCounter: (cust) => {
                this.spawnCustomerCounterItems(cust);
                this.onSubtitle('Customer waiting! Click/[E] each item on counter to scan, then Register [E].');
              },
            });
          }
        }
      }
    }

    const hasCustomersInStore = this.entities.entities.some(
      (e) => e.kind === 'customer' && e.alive && e.state !== 'gone' && e.state !== 'downed' && e.state !== 'bagged'
    );
    const cleanerInBuilding = this.entities.entities.some(
      (e) => e.kind === 'cleaner' && e.state !== 'gone' && e.mesh.visible
    );

    // Big popup when all shift chores, threats, customers, AND Cleaner are clear (delayed 5s after combat)
    if (readyToEndDay && !hasCustomersInStore && !cleanerInBuilding && !this.shiftDoneNotified) {
      this.shiftDoneDelay += dt;
      if (this.shiftDoneDelay >= 5.0) {
        this.shiftDoneNotified = true;
        this.showBriefing(
          'SHIFT COMPLETE',
          'WORK SHIFT DONE — YOU CAN CLOCK OUT',
          `<p>All tasks for <b>Day ${gameState.day}</b> are complete and the store is clear!</p>
          <p>Walk behind the counter to the <b>Wall Phone [E]</b> and enter your Employee ID (<b>${gameState.employeeId}</b>) to <b>Clock Out</b> and wrap up the night.</p>`
        );
      }
    } else {
      this.shiftDoneDelay = 0;
    }

    // Day 9 escape check
    if (gameState.day === 9 && this.flags.has('d9_delivered') && !this.flags.has('d9_escaped')) {
      if (playerPos && playerPos.z > 5) {
        this.flags.add('d9_escaped');
        this.chores.completeChore('escape_warehouse');
        this.onSubtitle('Made it back to Mile 51! Park/exit the Civic [E] and clock out.');
      }
    }

    for (const f of gameState.freezerSpecimens) {
      if (f.alive) {
        f.decayLeft -= dt;
        if (f.decayLeft <= 0) {
          f.decayLeft = 0;
          f.alive = false;
          if (f.isWitness) {
            addCash(-1000, 'Witness Froze to Death in Freezer');
            this.onSubtitle('The witness froze to death in the freezer! -$1,000 Cleaner disposal fee!');
          } else {
            this.onSubtitle(`Warning: ${f.variant} specimen expired in the freezer! Value dropped to $500.`);
          }
        }
      }
    }

    for (let i = 0; i < this.world.meshes.freezerVisuals.length; i++) {
      this.world.meshes.freezerVisuals[i].visible = i < gameState.freezerSpecimens.length;
    }
  }
}
