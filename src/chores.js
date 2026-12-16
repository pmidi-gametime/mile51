import { sound } from './audio.js';
import { createTrashBagItem, gameState } from './state.js';

export class ChoreManager {
  constructor(world, onSubtitle, onProgress, onChoreActivity = null) {
    this.world = world;
    this.onSubtitle = onSubtitle;
    this.onProgress = onProgress;
    this.onChoreActivity = onChoreActivity;
    this.chores = []; // { id, label, done, failed }
    this.trashPickedUp = false;
  }

  setChores(list) {
    this.chores = list.map((c) => ({ ...c, done: false, failed: false }));
    this.trashPickedUp = false;
    this.syncMarkers();
  }

  addChore(id, label, restockSpotIdx = null) {
    if (this.chores.some((c) => c.id === id)) return;
    this.chores.push({ id, label, done: false, failed: false });
    if (restockSpotIdx !== null && this.world.setRestockSpot) {
      this.world.setRestockSpot(restockSpotIdx);
    }
    this.syncMarkers();
  }

  syncMarkers() {
    this.world.meshes.restockMarker.visible = this.hasChorePrefix('restock');
    this.world.meshes.bathGrime.visible = this.hasChorePrefix('bathroom');
  }

  hasChore(id) {
    return this.chores.some((c) => c.id === id && !c.done && !c.failed);
  }

  hasChorePrefix(prefix) {
    return this.chores.some((c) => c.id.startsWith(prefix) && !c.done && !c.failed);
  }

  findActiveByPrefix(prefix) {
    return this.chores.find((c) => c.id.startsWith(prefix) && !c.done && !c.failed);
  }

  completeChore(id) {
    const c = this.chores.find((item) => item.id === id && !item.done && !item.failed);
    if (!c) return false;
    c.done = true;
    sound.pickup();
    this.syncMarkers();
    return true;
  }

  failChore(id) {
    const c = this.chores.find((item) => item.id === id && !item.done && !item.failed);
    if (!c) return false;
    c.failed = true;
    this.syncMarkers();
    return true;
  }

  allChoresDone() {
    return this.chores.length > 0 && this.chores.every((c) => c.done || c.failed);
  }

  runTimedAction(label, seconds, onDone) {
    let elapsed = 0;
    const step = 0.05;
    this.onProgress(label, 0);
    const timer = setInterval(() => {
      elapsed += step;
      const pct = Math.min(100, (elapsed / seconds) * 100);
      this.onProgress(label, pct);
      if (elapsed >= seconds) {
        clearInterval(timer);
        this.onProgress(null, 0);
        onDone();
      }
    }, step * 1000);
  }

  interactRestock() {
    if (!gameState.clockedIn) {
      this.onSubtitle(`Clock in on the Wall Phone (${gameState.employeeId}) before starting chores!`);
      return;
    }
    const target = this.findActiveByPrefix('restock');
    if (!target) {
      this.onSubtitle('Shelves are already stocked.');
      return;
    }
    if (this.onChoreActivity) this.onChoreActivity(target.id);
    this.runTimedAction('Restocking Aisle Shelves...', 1.2, () => {
      this.completeChore(target.id);
      this.onSubtitle('Shelves restocked.');
      if (this.onChoreActivity) this.onChoreActivity(`${target.id}_done`);
    });
  }

  interactBathroom() {
    if (!gameState.clockedIn) {
      this.onSubtitle(`Clock in on the Wall Phone (${gameState.employeeId}) before starting chores!`);
      return;
    }
    const target = this.findActiveByPrefix('bathroom');
    if (!target) {
      this.onSubtitle('Bathroom looks clean enough.');
      return;
    }
    if (this.onChoreActivity) this.onChoreActivity(target.id);
    this.runTimedAction('Scrubbing Bathroom Floor...', 1.5, () => {
      this.completeChore(target.id);
      this.onSubtitle('Bathroom cleaned.');
      if (this.onChoreActivity) this.onChoreActivity(`${target.id}_done`);
    });
  }

  interactTrashBin() {
    const sel = gameState.slots[gameState.selectedSlot];
    if (sel && sel.id === 'specimen_bag') {
      gameState.slots[gameState.selectedSlot] = null;
      sound.pickup();
      this.onSubtitle('Tossed unused Specimen Bag in the trash can.');
      return;
    }

    if (!gameState.clockedIn) {
      this.onSubtitle(`Clock in on the Wall Phone (${gameState.employeeId}) before starting chores!`);
      return;
    }
    const target = this.findActiveByPrefix('trash');
    if (!target) {
      const bagIdx = gameState.slots.findIndex((s) => s && s.id === 'specimen_bag');
      if (bagIdx !== -1) {
        gameState.slots[bagIdx] = null;
        sound.pickup();
        this.onSubtitle('Tossed unused Specimen Bag in the trash can.');
        return;
      }
      this.onSubtitle('Trash bin is empty.');
      return;
    }
    if (this.trashPickedUp) {
      this.onSubtitle('Already carrying the trash bag—take it to the Back Dumpster.');
      return;
    }
    const freeIdx = gameState.slots.findIndex((s) => s === null);
    if (freeIdx === -1) {
      this.onSubtitle('Need 1 free inventory slot to carry the Trash Bag.');
      return;
    }
    gameState.slots[freeIdx] = createTrashBagItem();
    gameState.selectedSlot = freeIdx;
    this.trashPickedUp = true;
    sound.pickup();
    if (this.onChoreActivity) this.onChoreActivity(target.id);
    this.onSubtitle('Picked up Trash Bag. Carry it out the back door to the Dumpster.');
  }

  interactDumpster() {
    const trashIdx = gameState.slots.findIndex((s) => s && s.id === 'trash_bag');
    if (trashIdx !== -1) {
      gameState.slots[trashIdx] = null;
      this.trashPickedUp = false;
      const target = this.findActiveByPrefix('trash');
      if (target) this.completeChore(target.id);
      this.onSubtitle('Trash tossed in the dumpster.');
      if (target && this.onChoreActivity) this.onChoreActivity(`${target.id}_done`);
      return;
    }

    const sel = gameState.slots[gameState.selectedSlot];
    const specIdx = sel && sel.id === 'bagged_specimen'
      ? gameState.selectedSlot
      : gameState.slots.findIndex((s) => s && s.id === 'bagged_specimen');
    if (specIdx !== -1) {
      const removed = gameState.slots[specIdx];
      gameState.slots[specIdx] = null;
      sound.pickup();
      this.onSubtitle(`Dumped ${removed.name} in the Back Dumpster.`);
      return;
    }

    const bagIdx = sel && sel.id === 'specimen_bag'
      ? gameState.selectedSlot
      : gameState.slots.findIndex((s) => s && s.id === 'specimen_bag');
    if (bagIdx !== -1) {
      gameState.slots[bagIdx] = null;
      sound.pickup();
      this.onSubtitle('Tossed unused Specimen Bag in the Back Dumpster.');
      return;
    }

    this.onSubtitle('Dumpster smells awful. Bring a Trash Bag or a Bagged Body (if Freezer is full).');
  }

  interactBloodMess() {
    if (!this.world.meshes.bloodMess.visible) return;
    this.runTimedAction('Mopping Up Specimen Mess...', 1.4, () => {
      this.world.meshes.bloodMess.visible = false;
      this.completeChore('clean_mess');
      this.onSubtitle('Floor wiped clean.');
    });
  }
}
