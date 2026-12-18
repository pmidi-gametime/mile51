const SAVE_KEY = 'mile51_save_v1';
const SETTINGS_KEY = 'mile51_settings_v1';

export const DEFAULT_KEYBINDS = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  interact: 'KeyE',
  reload: 'KeyR',
  flashlight: 'KeyF',
  slot1: 'Digit1',
  slot2: 'Digit2',
  slot3: 'Digit3',
  slot4: 'Digit4',
  slot5: 'Digit5',
  visor: 'KeyV',
  cameras: 'KeyC',
  tacmap: 'KeyM',
  squadFollow: 'KeyZ',
  squadSuppress: 'KeyX',
  squadHold: 'KeyB',
};

export const KEYBIND_LABELS = {
  forward: 'Move Forward',
  backward: 'Move Backward',
  left: 'Strafe Left',
  right: 'Strafe Right',
  sprint: 'Sprint',
  interact: 'Interact / Use (or RMB)',
  reload: 'Reload Weapon',
  flashlight: 'Toggle Flashlight',
  slot1: 'Inventory Slot 1',
  slot2: 'Inventory Slot 2',
  slot3: 'Inventory Slot 3',
  slot4: 'Inventory Slot 4',
  slot5: 'Inventory Slot 5',
  visor: 'Heat-Sensory Visor',
  cameras: 'Security Cameras',
  tacmap: 'Tactical Command Map',
  squadFollow: 'Squad: Follow',
  squadSuppress: 'Squad: Suppress',
  squadHold: 'Squad: Hold',
};

export function formatKeyCode(code) {
  if (!code) return '---';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft') return 'L-SHIFT';
  if (code === 'ShiftRight') return 'R-SHIFT';
  if (code === 'ControlLeft') return 'L-CTRL';
  if (code === 'ControlRight') return 'R-CTRL';
  if (code === 'AltLeft') return 'L-ALT';
  if (code === 'AltRight') return 'R-ALT';
  if (code === 'Space') return 'SPACE';
  return code.toUpperCase();
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { invertY: true, brightness: 1.25, mouseSensitivity: 1.0, keybinds: { ...DEFAULT_KEYBINDS } };
    const parsed = JSON.parse(raw);
    return {
      invertY: true,
      brightness: 1.25,
      mouseSensitivity: 1.0,
      ...parsed,
      keybinds: { ...DEFAULT_KEYBINDS, ...(parsed.keybinds || {}) },
    };
  } catch {
    return { invertY: true, brightness: 1.25, mouseSensitivity: 1.0, keybinds: { ...DEFAULT_KEYBINDS } };
  }
}

export const settings = loadSettings();

export function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function toggleInvertY() {
  settings.invertY = !settings.invertY;
  saveSettings();
  return settings.invertY;
}

export function setBrightness(val) {
  settings.brightness = Math.max(0.6, Math.min(2.4, Number(val) || 1.25));
  saveSettings();
  return settings.brightness;
}

export function setMouseSensitivity(val) {
  settings.mouseSensitivity = Math.max(0.25, Math.min(2.5, Number(val) || 1.0));
  saveSettings();
  return settings.mouseSensitivity;
}

export function setKeybind(action, code) {
  if (!settings.keybinds) settings.keybinds = { ...DEFAULT_KEYBINDS };
  settings.keybinds[action] = code;
  saveSettings();
  return code;
}

export function resetKeybinds() {
  settings.keybinds = { ...DEFAULT_KEYBINDS };
  saveSettings();
  return settings.keybinds;
}

export const EMPLOYEE_ID = '5446';
export const CLEANER_NUMBER = '555-0151';
export const FREEZER_DECAY_SECONDS = 130;

export const ARMORY_CATALOG = [
  { id: 'ammo_tranq', name: 'Tranquilizer Darts (+12)', category: 'Ammo', price: 150, desc: 'Refills Tranq Pistol darts.' },
  { id: 'ammo_shotgun', name: 'Shotgun Shells (+8)', category: 'Ammo', price: 250, desc: 'Refills Double-Barrel or AA-12.' },
  { id: 'ammo_flame', name: 'Flamethrower Fuel (+30)', category: 'Ammo', price: 300, desc: 'Refills Flamethrower canisters.' },
  { id: 'ammo_ar', name: 'Rifle Bullets (+45)', category: 'Ammo', price: 350, desc: 'Refills AR Rifle magazines.' },
  { id: 'gas_can', name: 'Gas Can (+50% Fuel)', category: 'Utility', price: 100, desc: 'Refuels the Honda Civic.' },
  { id: 'water', name: 'Bottled Water (+1)', category: 'Consumable', price: 50, desc: 'Adds to Mini Fridge (+25 Sanity).' },
  { id: 'cigs', name: 'Cigarette Pack (+1)', category: 'Consumable', price: 75, desc: 'Adds to Mini Fridge (+30 Sanity).' },
  { id: 'health_pills', name: 'Health Buff Pills', category: 'Consumable', price: 400, desc: 'Restores +50 HP immediately.' },
  { id: 'body_armor', name: 'Body Armor (30 Hits)', category: 'Gear', price: 1200, desc: 'Halves damage until 30 hits.' },
  { id: 'flamethrower', name: 'Flamethrower', category: 'Weapon', price: 2500, desc: 'Short-range fire weapon.' },
  { id: 'ar', name: 'AR Rifle', category: 'Weapon', price: 3000, desc: 'High-capacity automatic rifle.' },
  { id: 'aa12', name: 'AA-12 Shotgun Upgrade', category: 'Weapon', price: 4000, desc: '8-round rapid-fire shotgun.' },
  { id: 'security_cameras', name: 'Security Camera System', category: 'Surveillance', price: 2200, desc: 'Live store/vent CCTV feeds [C].' },
  { id: 'heat_visor', name: 'Heat-Sensory Visor', category: 'Surveillance', price: 2200, desc: 'See thermal signatures through walls [V].' },
  { id: 'replacement_car', name: 'Replacement Car', category: 'Vehicle', price: 5000, desc: 'Replaces the gas-guzzling Civic.' },
];

export function createWeaponItem(kind) {
  if (kind === 'tranq') {
    return { id: 'tranq', type: 'weapon', name: 'Tranq Pistol', ammo: 6, magSize: 6, reserve: 18 };
  }
  if (kind === 'shotgun') {
    return { id: 'shotgun', type: 'weapon', name: 'Double-Barrel', ammo: 2, magSize: 2, reserve: 6 };
  }
  if (kind === 'flamethrower') {
    return { id: 'flamethrower', type: 'weapon', name: 'Flamethrower', ammo: 25, magSize: 25, reserve: 50 };
  }
  if (kind === 'ar') {
    return { id: 'ar', type: 'weapon', name: 'AR Rifle', ammo: 30, magSize: 30, reserve: 90 };
  }
  if (kind === 'aa12') {
    return { id: 'aa12', type: 'weapon', name: 'AA-12 Shotgun', ammo: 8, magSize: 8, reserve: 24 };
  }
  return null;
}

export function createSpecimenBagItem() {
  return { id: 'specimen_bag', type: 'bag', name: 'Specimen Bag', ammo: 0, magSize: 0, reserve: 0 };
}

export function createBaggedSpecimenItem(variant, alive, isWitness = false) {
  if (isWitness) {
    return {
      id: 'bagged_specimen',
      type: 'specimen',
      name: alive ? 'Bagged (Witness, Live)' : 'Bagged (Civilian, Dead)',
      variant,
      alive,
      isWitness: true,
      value: 0,
    };
  }
  return {
    id: 'bagged_specimen',
    type: 'specimen',
    name: alive ? `Bagged (${variant}, Live)` : `Bagged (${variant}, Dead)`,
    variant,
    alive,
    isWitness: false,
    value: alive ? 1500 : 500,
  };
}

export function createTrashBagItem() {
  return { id: 'trash_bag', type: 'chore_item', name: 'Trash Bag' };
}

export function createInitialState() {
  return {
    day: 1,
    employeeId: '5446',
    cash: 0,
    health: 100,
    maxHealth: 100,
    armor: 0,
    maxArmor: 30,
    sanity: 100,
    maxSanity: 100,
    fridgeWater: 15,
    fridgeCigs: 15,
    surgicalTools: false,
    hasReplacementCar: false,
    freezerUnlocked: false,
    hasCameras: false,
    hasHeatVisor: false,
    heatVisorOn: false,
    squadCommand: 'follow',
    civicFuel: 100,
    researchFavor: 0,
    powerOut: false,
    inVehicle: false,
    clockedIn: false,
    cleanerCallsUsedToday: 0,
    selectedSlot: 0,
    slots: [null, null, null, null, null],
    gunRack: [],
    ownedWeapons: [],
    freezerSpecimens: [],
    dayLedger: [],
    glitchTimer: 0,
  };
}

export const gameState = createInitialState();

export function resetStateForNewGame(startDay = 1) {
  const fresh = createInitialState();
  fresh.day = startDay;
  if (startDay >= 2) {
    fresh.cash = 1600;
    fresh.freezerUnlocked = true;
    fresh.ownedWeapons = ['tranq'];
    fresh.slots[0] = createWeaponItem('tranq');
  }
  if (startDay >= 3) fresh.cash = 3200;
  if (startDay >= 4) fresh.cash = 4800;
  if (startDay >= 5) {
    fresh.cash = 5400;
    fresh.ownedWeapons = ['tranq', 'shotgun'];
    fresh.slots[1] = createWeaponItem('shotgun');
  }
  if (startDay >= 6) fresh.cash = 5600;
  if (startDay >= 7) fresh.cash = 6600;
  if (startDay >= 8) {
    fresh.cash = 7200;
    fresh.surgicalTools = true;
  }
  if (startDay >= 9) fresh.cash = 8000;
  if (startDay >= 10) fresh.cash = 8500;
  if (startDay >= 11) {
    fresh.cash = 9200;
    fresh.ownedWeapons.push('flamethrower');
    fresh.slots[2] = createWeaponItem('flamethrower');
  }
  if (startDay >= 13) {
    fresh.hasHeatVisor = true;
    fresh.hasCameras = true;
  }
  if (startDay >= 16) {
    fresh.cash = 12000;
    fresh.armor = 30;
    fresh.ownedWeapons.push('ar');
    fresh.slots[1] = createWeaponItem('ar');
  }
  if (startDay >= 18) {
    fresh.ownedWeapons.push('aa12');
  }
  if (startDay === 25) {
    fresh.slots = [createWeaponItem('tranq'), null, null, null, null];
  }
  Object.assign(gameState, fresh);
}

export function snapshotForDayStart() {
  return JSON.parse(JSON.stringify({
    day: gameState.day,
    employeeId: gameState.employeeId,
    cash: gameState.cash,
    armor: gameState.armor,
    sanity: gameState.sanity,
    fridgeWater: gameState.fridgeWater,
    fridgeCigs: gameState.fridgeCigs,
    surgicalTools: gameState.surgicalTools,
    hasReplacementCar: gameState.hasReplacementCar,
    freezerUnlocked: gameState.freezerUnlocked,
    hasCameras: gameState.hasCameras,
    hasHeatVisor: gameState.hasHeatVisor,
    civicFuel: gameState.civicFuel,
    researchFavor: gameState.researchFavor,
    ownedWeapons: gameState.ownedWeapons,
    gunRack: gameState.gunRack,
    slots: gameState.slots.map((s) => (s && (s.type === 'weapon' || s.type === 'bag') ? s : null)),
  }));
}

export function restoreFromDayStart(snap) {
  Object.assign(gameState, createInitialState(), {
    day: snap.day,
    employeeId: snap.employeeId || '5446',
    cash: snap.cash,
    armor: snap.armor,
    sanity: snap.sanity,
    fridgeWater: snap.fridgeWater,
    fridgeCigs: snap.fridgeCigs,
    surgicalTools: Boolean(snap.surgicalTools),
    hasReplacementCar: Boolean(snap.hasReplacementCar),
    freezerUnlocked: Boolean(snap.freezerUnlocked),
    hasCameras: Boolean(snap.hasCameras),
    hasHeatVisor: Boolean(snap.hasHeatVisor),
    civicFuel: snap.civicFuel ?? 100,
    researchFavor: snap.researchFavor ?? 0,
    ownedWeapons: [...snap.ownedWeapons],
    gunRack: JSON.parse(JSON.stringify(snap.gunRack || [])),
    slots: Array.from({ length: 5 }, (_, i) => (snap.slots && snap.slots[i] ? JSON.parse(JSON.stringify(snap.slots[i])) : null)),
  });
}

export function saveGame() {
  try {
    const payload = {
      day: gameState.day,
      employeeId: gameState.employeeId,
      cash: gameState.cash,
      armor: gameState.armor,
      sanity: gameState.sanity,
      fridgeWater: gameState.fridgeWater,
      fridgeCigs: gameState.fridgeCigs,
      surgicalTools: gameState.surgicalTools,
      hasReplacementCar: gameState.hasReplacementCar,
      freezerUnlocked: gameState.freezerUnlocked,
      hasCameras: gameState.hasCameras,
      hasHeatVisor: gameState.hasHeatVisor,
      civicFuel: gameState.civicFuel,
      researchFavor: gameState.researchFavor,
      ownedWeapons: gameState.ownedWeapons,
      gunRack: gameState.gunRack,
      slots: gameState.slots,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    Object.assign(gameState, createInitialState(), data);
    gameState.clockedIn = false;
    gameState.cleanerCallsUsedToday = 0;
    gameState.freezerSpecimens = [];
    gameState.dayLedger = [];
    gameState.powerOut = false;
    gameState.inVehicle = false;
    gameState.employeeId = data.employeeId || '5446';
    gameState.gunRack = Array.isArray(data.gunRack) ? data.gunRack : [];
    gameState.slots = Array.from({ length: 5 }, (_, i) => (data.slots && data.slots[i] ? data.slots[i] : null));
    return true;
  } catch {
    return false;
  }
}

export function hasSavedGame() {
  try {
    return Boolean(localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export function addCash(amount, reason) {
  gameState.cash += amount;
  gameState.dayLedger.push({ reason, amount });
}

export function giveItemToFreeSlot(item) {
  const idx = gameState.slots.findIndex((s) => s === null);
  if (idx === -1) return -1;
  gameState.slots[idx] = item;
  return idx;
}

export function applyDamageToPlayer(rawDamage) {
  let dmg = rawDamage;
  if (gameState.armor > 0) {
    dmg = rawDamage * 0.5;
    gameState.armor = Math.max(0, gameState.armor - 1);
  }
  gameState.health = Math.max(0, gameState.health - dmg);
  return gameState.health <= 0;
}
