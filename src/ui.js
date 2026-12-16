import { EMPLOYEE_ID, gameState } from './state.js';

export class UIController {
  constructor() {
    this.el = {
      titleScreen: document.getElementById('title-screen'),
      introOverlay: document.getElementById('intro-overlay'),
      introCaption: document.getElementById('intro-caption'),
      hud: document.getElementById('hud'),
      hudDay: document.getElementById('hud-day'),
      hudClockBadge: document.getElementById('hud-clock-badge'),
      hudCash: document.getElementById('hud-cash'),
      barHealth: document.getElementById('bar-health'),
      valHealth: document.getElementById('val-health'),
      rowArmor: document.getElementById('row-armor'),
      barArmor: document.getElementById('bar-armor'),
      valArmor: document.getElementById('val-armor'),
      barSanity: document.getElementById('bar-sanity'),
      valSanity: document.getElementById('val-sanity'),
      barStamina: document.getElementById('bar-stamina'),
      statusFlashlight: document.getElementById('status-flashlight'),
      hudEmpId: document.getElementById('hud-emp-id'),
      statusCleaner: document.getElementById('status-cleaner'),
      statusVehicle: document.getElementById('status-vehicle'),
      armoryModal: document.getElementById('armory-modal'),
      armoryCash: document.getElementById('armory-cash'),
      armoryOwnedList: document.getElementById('armory-owned-list'),
      armoryCatalog: document.getElementById('armory-catalog'),
      dialogueModal: document.getElementById('dialogue-modal'),
      dialogueSpeaker: document.getElementById('dialogue-speaker'),
      dialogueTitle: document.getElementById('dialogue-title'),
      dialogueContent: document.getElementById('dialogue-content'),
      btnDialogueContinue: document.getElementById('btn-dialogue-continue'),
      choreList: document.getElementById('chore-list'),
      customerWaitingBadge: document.getElementById('customer-waiting-badge'),
      freezerHud: document.getElementById('freezer-hud'),
      interactPrompt: document.getElementById('interact-prompt'),
      progressPrompt: document.getElementById('progress-prompt'),
      progressLabel: document.getElementById('progress-label'),
      barProgress: document.getElementById('bar-progress'),
      subtitleBox: document.getElementById('subtitle-box'),
      hotbarSlots: Array.from(document.querySelectorAll('.hotbar-slot')),
      pointerHint: document.getElementById('pointer-hint'),
      damageFlash: document.getElementById('damage-flash'),
      slashOverlay: document.getElementById('slash-overlay'),
      glitchOverlay: document.getElementById('glitch-overlay'),
      phoneModal: document.getElementById('phone-modal'),
      phoneEmpLabel: document.getElementById('phone-emp-label'),
      inputEmpId: document.getElementById('input-emp-id'),
      phoneCallsLeft: document.getElementById('phone-calls-left'),
      fridgeModal: document.getElementById('fridge-modal'),
      fridgeWaterCount: document.getElementById('fridge-water-count'),
      fridgeCigsCount: document.getElementById('fridge-cigs-count'),
      pauseModal: document.getElementById('pause-modal'),
      deathScreen: document.getElementById('death-screen'),
      deathTitle: document.getElementById('death-title'),
      deathReason: document.getElementById('death-reason'),
      summaryScreen: document.getElementById('summary-screen'),
      summaryTitle: document.getElementById('summary-title'),
      summaryLines: document.getElementById('summary-lines'),
      summaryTotal: document.getElementById('summary-total'),
      btnNextDay: document.getElementById('btn-next-day'),
      btnSummaryTitle: document.getElementById('btn-summary-title'),
    };
    this.subtitleTimeout = null;
  }

  showSubtitle(text, durationMs = 5200) {
    if (!text) return;
    this.el.subtitleBox.textContent = text;
    this.el.subtitleBox.classList.remove('hidden');
    clearTimeout(this.subtitleTimeout);
    this.subtitleTimeout = setTimeout(() => {
      this.el.subtitleBox.classList.add('hidden');
    }, durationMs);
  }

  flashDamage() {
    this.el.damageFlash.classList.add('active');
    setTimeout(() => this.el.damageFlash.classList.remove('active'), 180);
    if (this.el.slashOverlay) {
      const s = this.el.slashOverlay;
      s.classList.remove('active');
      s.classList.toggle('flip', Math.random() < 0.5);
      void s.offsetWidth;
      s.classList.add('active');
      setTimeout(() => s.classList.remove('active'), 300);
    }
  }

  triggerGlitchVisual() {
    this.el.glitchOverlay.classList.add('active');
    setTimeout(() => this.el.glitchOverlay.classList.remove('active'), 420);
  }

  setProgress(label, pct) {
    if (!label) {
      this.el.progressPrompt.classList.add('hidden');
      return;
    }
    this.el.progressPrompt.classList.remove('hidden');
    this.el.progressLabel.textContent = label;
    this.el.barProgress.style.width = `${pct}%`;
  }

  updateHUD(player, chores) {
    this.el.hudDay.textContent = `DAY ${gameState.day}`;
    this.el.hudClockBadge.textContent = gameState.clockedIn ? 'CLOCKED IN' : 'NOT CLOCKED IN';
    this.el.hudClockBadge.className = `badge ${gameState.clockedIn ? 'badge-ok' : 'badge-warn'}`;

    const neg = gameState.cash < 0;
    this.el.hudCash.textContent = neg ? `-$${Math.abs(gameState.cash).toLocaleString()}` : `$${gameState.cash.toLocaleString()}`;
    this.el.hudCash.classList.toggle('debt', neg);

    this.el.barHealth.style.width = `${(gameState.health / gameState.maxHealth) * 100}%`;
    this.el.valHealth.textContent = Math.ceil(gameState.health);

    if (gameState.armor > 0) {
      this.el.rowArmor.classList.remove('hidden');
      this.el.barArmor.style.width = `${(gameState.armor / gameState.maxArmor) * 100}%`;
      this.el.valArmor.textContent = gameState.armor;
    } else {
      this.el.rowArmor.classList.add('hidden');
    }

    this.el.barSanity.style.width = `${(gameState.sanity / gameState.maxSanity) * 100}%`;
    this.el.valSanity.textContent = Math.ceil(gameState.sanity);
    this.el.barStamina.style.width = `${player.stamina}%`;

    this.el.statusFlashlight.textContent = `FLASHLIGHT: ${player.flashlightOn ? 'ON' : 'OFF'} [F]`;
    this.el.statusFlashlight.classList.toggle('on', player.flashlightOn);
    const empId = gameState.employeeId || EMPLOYEE_ID;
    if (this.el.hudEmpId) this.el.hudEmpId.textContent = `ID: ${empId}`;
    if (this.el.phoneEmpLabel) this.el.phoneEmpLabel.innerHTML = `EMPLOYEE ID CODE (ON CARD: <b>${empId}</b>)`;
    const callsLeft = Math.max(0, 1 - gameState.cleanerCallsUsedToday);
    this.el.statusCleaner.textContent = `CLEANER: ${callsLeft} CALL LEFT`;
    this.el.phoneCallsLeft.textContent = `${callsLeft} CALL LEFT TODAY`;

    if (gameState.inVehicle) {
      this.el.statusVehicle.classList.remove('hidden');
      this.el.statusVehicle.textContent = gameState.hasReplacementCar
        ? 'CAR: FULL [E] EXIT'
        : `CIVIC FUEL: ${Math.ceil(gameState.civicFuel)}% [E] EXIT`;
    } else {
      this.el.statusVehicle.classList.add('hidden');
    }

    // Chores
    this.el.choreList.innerHTML = '';
    for (const c of chores.chores) {
      const li = document.createElement('li');
      if (c.done) li.classList.add('done');
      else if (c.failed) li.classList.add('failed');
      const icon = c.done ? '[✓]' : c.failed ? '[✗]' : '[ ]';
      const suffix = c.failed ? ' (FAILED)' : '';
      li.innerHTML = `<span>${icon} ${c.label}${suffix}</span>`;
      this.el.choreList.appendChild(li);
    }

    // Freezer status
    if (gameState.freezerSpecimens.length > 0) {
      this.el.freezerHud.classList.remove('hidden');
      this.el.freezerHud.innerHTML = '<b>WALK-IN FREEZER:</b><br/>' + gameState.freezerSpecimens.map((f) =>
        f.alive ? `• ${f.variant} (Live: ${Math.ceil(f.decayLeft)}s)` : `• ${f.variant} (Expired: $500)`
      ).join('<br/>');
    } else {
      this.el.freezerHud.classList.add('hidden');
    }

    // Interact prompt
    if (player.currentInteractTarget) {
      this.el.interactPrompt.textContent = player.currentInteractTarget.label;
      this.el.interactPrompt.classList.remove('hidden');
    } else {
      this.el.interactPrompt.classList.add('hidden');
    }

    // Hotbar
    for (let i = 0; i < this.el.hotbarSlots.length; i++) {
      const slotEl = this.el.hotbarSlots[i];
      slotEl.classList.toggle('active', gameState.selectedSlot === i);
      const item = gameState.slots[i];
      slotEl.querySelector('.slot-name').textContent = item ? item.name : 'EMPTY';
      let meta = '';
      if (item && item.type === 'weapon') {
        meta = `${item.ammo} / ${item.reserve}`;
      } else if (item && item.type === 'specimen') {
        meta = `$${item.value}`;
      }
      slotEl.querySelector('.slot-meta').textContent = meta;
    }

    this.el.pointerHint.classList.toggle('hidden', player.isLocked);
    this.el.fridgeWaterCount.textContent = gameState.fridgeWater;
    this.el.fridgeCigsCount.textContent = gameState.fridgeCigs;
  }

  showDialogue(speaker, title, htmlBody) {
    this.el.dialogueSpeaker.textContent = speaker;
    this.el.dialogueTitle.textContent = title;
    this.el.dialogueContent.innerHTML = htmlBody;
    this.el.dialogueModal.classList.remove('hidden');
  }

  validateEmployeeId() {
    return this.el.inputEmpId.value.trim() === (gameState.employeeId || EMPLOYEE_ID);
  }
}
