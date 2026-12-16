import * as THREE from 'three';

function makeCanvasTex(w, h, drawFn) {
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

function addPart(group, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

export function createCashRegister() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x383b3e, roughness: 0.65, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x202225, roughness: 0.5, metalness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xbac2c7, roughness: 0.25, metalness: 0.8 });

  const lcdTex = makeCanvasTex(64, 32, (ctx) => {
    ctx.fillStyle = '#0c1c12';
    ctx.fillRect(0, 0, 64, 32);
    ctx.fillStyle = '#48ff7a';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('$0.00', 58, 22);
  });

  // Cash drawer base
  addPart(g, new THREE.BoxGeometry(0.48, 0.12, 0.44), bodyMat, 0, 0.06, 0);
  // Drawer handle + keyhole
  addPart(g, new THREE.BoxGeometry(0.18, 0.025, 0.03), chromeMat, 0, 0.06, 0.225);
  addPart(g, new THREE.BoxGeometry(0.025, 0.025, 0.02), chromeMat, 0.16, 0.06, 0.225);

  // Sloped keypad housing
  addPart(g, new THREE.BoxGeometry(0.42, 0.14, 0.28), bodyMat, 0, 0.18, 0.02, 0.22, 0, 0);
  // Keypad buttons (amber, green, cream)
  const keyColors = [0xd8d3c8, 0xd8d3c8, 0xe6a23c, 0x58b970];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const kMat = new THREE.MeshStandardMaterial({ color: keyColors[(row + col) % keyColors.length], roughness: 0.6 });
      addPart(g, new THREE.BoxGeometry(0.045, 0.022, 0.04), kMat, -0.09 + col * 0.06, 0.245 - row * 0.012, -0.02 + row * 0.055, 0.22, 0, 0);
    }
  }

  // Rear display tower + LCD screen
  addPart(g, new THREE.BoxGeometry(0.28, 0.18, 0.12), trimMat, 0.04, 0.26, -0.14);
  addPart(g, new THREE.PlaneGeometry(0.22, 0.1), new THREE.MeshBasicMaterial({ map: lcdTex }), 0.04, 0.28, -0.078, 0, 0, 0, false);

  // Paper receipt roll sticking out top-left
  addPart(g, new THREE.CylinderGeometry(0.035, 0.035, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0xeae6dc }), -0.14, 0.28, -0.1, 0, 0, Math.PI / 2);
  addPart(g, new THREE.BoxGeometry(0.05, 0.09, 0.01), new THREE.MeshStandardMaterial({ color: 0xf4f1ea }), -0.14, 0.34, -0.09, -0.25, 0, 0);

  return g;
}

export function createWallPhone() {
  const g = new THREE.Group();
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x151719, roughness: 0.7 });

  const keypadTex = makeCanvasTex(64, 96, (ctx) => {
    ctx.fillStyle = '#26292c';
    ctx.fillRect(0, 0, 64, 96);
    ctx.fillStyle = '#c8c4b8';
    const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = '#b8b4a8';
        ctx.fillRect(8 + c * 17, 12 + r * 19, 13, 14);
        ctx.fillStyle = '#181a1c';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(labels[r * 3 + c], 11 + c * 17, 23 + r * 19);
      }
    }
  });

  // Main wall box
  addPart(g, new THREE.BoxGeometry(0.30, 0.38, 0.10), housingMat, 0, 0, 0);
  // Keypad plate
  addPart(g, new THREE.PlaneGeometry(0.14, 0.22), new THREE.MeshStandardMaterial({ map: keypadTex }), 0.05, -0.02, 0.052, 0, 0, 0, false);
  // Red status LED
  addPart(g, new THREE.BoxGeometry(0.022, 0.022, 0.015), new THREE.MeshBasicMaterial({ color: 0xff3b3b }), 0.05, 0.13, 0.052, 0, 0, 0, false);
  // Handset resting on left cradle
  addPart(g, new THREE.BoxGeometry(0.06, 0.30, 0.055), darkMat, -0.09, 0.01, 0.065);
  addPart(g, new THREE.BoxGeometry(0.07, 0.07, 0.05), darkMat, -0.09, 0.12, 0.05);
  addPart(g, new THREE.BoxGeometry(0.07, 0.07, 0.05), darkMat, -0.09, -0.10, 0.05);
  // Coiled cord hint
  addPart(g, new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6), darkMat, -0.09, -0.22, 0.04);

  return g;
}

export function createBagDispenser() {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c686e, metalness: 0.6, roughness: 0.4 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x244f4f, roughness: 0.85 });

  const labelTex = makeCanvasTex(128, 64, (ctx) => {
    ctx.fillStyle = '#1b1f22';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#e6a23c';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 120, 56);
    ctx.fillStyle = '#e6a23c';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SPECIMEN', 64, 28);
    ctx.fillText('BAGS', 64, 48);
  });

  addPart(g, new THREE.BoxGeometry(0.46, 0.24, 0.28), steelMat, 0, 0, 0);
  addPart(g, new THREE.PlaneGeometry(0.36, 0.14), new THREE.MeshStandardMaterial({ map: labelTex }), 0, 0.03, 0.142, 0, 0, 0, false);
  // Dispenser slot & peeking dark-teal bag
  addPart(g, new THREE.BoxGeometry(0.32, 0.03, 0.02), new THREE.MeshStandardMaterial({ color: 0x101314 }), 0, -0.07, 0.14);
  addPart(g, new THREE.BoxGeometry(0.22, 0.09, 0.03), bagMat, 0, -0.10, 0.155, -0.25, 0, 0);

  return g;
}

export function createMiniFridge() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc2cbc9, roughness: 0.45, metalness: 0.15 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x24282a, roughness: 0.8 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d8dc, metalness: 0.85, roughness: 0.2 });

  const stickerTex = makeCanvasTex(128, 64, (ctx) => {
    ctx.fillStyle = '#183446';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#57b5c9';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 122, 58);
    ctx.fillStyle = '#e6f2f5';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('COLD DRINKS', 64, 28);
    ctx.fillStyle = '#e6a23c';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('STAFF ONLY', 64, 48);
  });

  // Main fridge cabinet
  addPart(g, new THREE.BoxGeometry(0.54, 0.78, 0.50), bodyMat, 0, 0.39, 0);
  // Door gasket seam + front door panel
  addPart(g, new THREE.BoxGeometry(0.52, 0.64, 0.02), seamMat, 0, 0.43, 0.252);
  addPart(g, new THREE.BoxGeometry(0.50, 0.62, 0.03), bodyMat, 0, 0.43, 0.268);
  // Chrome handle
  addPart(g, new THREE.BoxGeometry(0.03, 0.28, 0.04), chromeMat, -0.19, 0.48, 0.295);
  // Cold drinks sticker
  addPart(g, new THREE.PlaneGeometry(0.32, 0.16), new THREE.MeshStandardMaterial({ map: stickerTex }), 0.03, 0.54, 0.286, 0, 0, 0, false);
  // Bottom vent louvers
  for (let i = 0; i < 3; i++) {
    addPart(g, new THREE.BoxGeometry(0.42, 0.015, 0.02), seamMat, 0, 0.04 + i * 0.025, 0.255);
  }

  return g;
}

export function createRestockProp() {
  const g = new THREE.Group();
  const cardMat = new THREE.MeshStandardMaterial({ color: 0x8f6b43, roughness: 0.9 });
  const darkInMat = new THREE.MeshStandardMaterial({ color: 0x3d2c1a, roughness: 0.95 });

  const crateTex = makeCanvasTex(128, 64, (ctx) => {
    ctx.fillStyle = '#8f6b43';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#5c4226';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 60);
    ctx.fillStyle = '#241a10';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RESTOCK', 64, 38);
  });
  const sideMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.9 });

  // Cardboard crate body
  addPart(g, new THREE.BoxGeometry(0.58, 0.36, 0.46), sideMat, 0, 0.18, 0);
  // Dark interior + open flaps
  addPart(g, new THREE.BoxGeometry(0.52, 0.02, 0.40), darkInMat, 0, 0.365, 0);
  addPart(g, new THREE.BoxGeometry(0.58, 0.02, 0.18), cardMat, 0, 0.41, -0.26, -0.55, 0, 0);
  addPart(g, new THREE.BoxGeometry(0.58, 0.02, 0.18), cardMat, 0, 0.41, 0.26, 0.55, 0, 0);
  // Colorful vintage product boxes/cans peeking out
  const prodColors = [0xb83b32, 0xd99b26, 0x2c6eb5, 0x3d8f4f];
  for (let i = 0; i < 4; i++) {
    addPart(
      g,
      new THREE.BoxGeometry(0.14, 0.18, 0.14),
      new THREE.MeshStandardMaterial({ color: prodColors[i], roughness: 0.8 }),
      -0.16 + i * 0.11,
      0.40,
      (i % 2 === 0 ? -0.06 : 0.06),
      0,
      i * 0.3,
      0
    );
  }

  // Glowing amber PS1 chevron/diamond beacon hovering above crate
  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshBasicMaterial({ color: 0xe6a23c, wireframe: true })
  );
  beacon.position.set(0, 0.95, 0);
  g.add(beacon);
  g.userData.beacon = beacon;

  return g;
}

export function createToilet() {
  const g = new THREE.Group();
  const porcMat = new THREE.MeshStandardMaterial({ color: 0xd9dcd6, roughness: 0.35 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xc2c6be, roughness: 0.45 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3b4d47, roughness: 0.15 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc8d0d4, metalness: 0.85, roughness: 0.2 });

  // Pedestal base
  addPart(g, new THREE.CylinderGeometry(0.16, 0.20, 0.26, 8), porcMat, 0, 0.13, 0.05);
  // Bowl body + dark basin
  addPart(g, new THREE.CylinderGeometry(0.24, 0.18, 0.18, 10), porcMat, 0, 0.34, 0.08);
  addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 0.02, 10), waterMat, 0, 0.435, 0.08);
  // Seat rim
  addPart(g, new THREE.TorusGeometry(0.18, 0.035, 6, 12), seatMat, 0, 0.45, 0.08, Math.PI / 2, 0, 0);
  // Rear cistern tank + lid + flush lever
  addPart(g, new THREE.BoxGeometry(0.46, 0.42, 0.20), porcMat, 0, 0.58, -0.18);
  addPart(g, new THREE.BoxGeometry(0.49, 0.04, 0.23), porcMat, 0, 0.80, -0.18);
  addPart(g, new THREE.BoxGeometry(0.06, 0.02, 0.03), chromeMat, -0.19, 0.72, -0.075);

  return g;
}

export function createTrashCan() {
  const g = new THREE.Group();
  const binMat = new THREE.MeshStandardMaterial({ color: 0x2c3438, roughness: 0.75 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.55 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xb8b2a2, roughness: 0.9 });

  // Tapered bin body & rim lip
  addPart(g, new THREE.CylinderGeometry(0.29, 0.23, 0.76, 10), binMat, 0, 0.38, 0);
  addPart(g, new THREE.CylinderGeometry(0.32, 0.31, 0.06, 10), binMat, 0, 0.75, 0);
  // Overhanging black plastic liner + crumpled trash
  addPart(g, new THREE.CylinderGeometry(0.325, 0.325, 0.11, 10), bagMat, 0, 0.72, 0);
  addPart(g, new THREE.DodecahedronGeometry(0.14, 0), bagMat, -0.04, 0.80, 0.03);
  addPart(g, new THREE.DodecahedronGeometry(0.09, 0), paperMat, 0.08, 0.82, -0.05);

  return g;
}

export function createDumpster() {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x1f4722, roughness: 0.8, metalness: 0.2 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.7 });

  const stripeTex = makeCanvasTex(128, 32, (ctx) => {
    ctx.fillStyle = '#1f4722';
    ctx.fillRect(0, 0, 128, 32);
    ctx.fillStyle = '#d9a426';
    for (let x = -16; x < 144; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 32);
      ctx.lineTo(x + 12, 32);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 12, 0);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Main steel body
  addPart(g, new THREE.BoxGeometry(2.15, 1.15, 1.25), greenMat, 0, 0.58, 0);
  // Upper rim & side forklift pockets
  addPart(g, new THREE.BoxGeometry(2.24, 0.08, 1.32), greenMat, 0, 1.15, 0);
  addPart(g, new THREE.BoxGeometry(0.12, 0.18, 0.42), lidMat, -1.10, 0.52, 0);
  addPart(g, new THREE.BoxGeometry(0.12, 0.18, 0.42), lidMat, 1.10, 0.52, 0);
  // Hazard stripe across front
  addPart(g, new THREE.PlaneGeometry(1.9, 0.16), new THREE.MeshStandardMaterial({ map: stripeTex }), 0, 0.88, 0.632, 0, 0, 0, false);
  // Twin hinged black lids (right one slightly propped open)
  addPart(g, new THREE.BoxGeometry(1.02, 0.07, 1.28), lidMat, -0.53, 1.22, 0);
  addPart(g, new THREE.BoxGeometry(1.02, 0.07, 1.28), lidMat, 0.53, 1.26, -0.05, -0.14, 0, 0);

  return g;
}

export function createAutopsyTable() {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x7b868c, metalness: 0.7, roughness: 0.3 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x454d52, metalness: 0.65, roughness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d8dc, metalness: 0.9, roughness: 0.18 });
  const stainMat = new THREE.MeshStandardMaterial({ color: 0x4d1515, transparent: true, opacity: 0.65, roughness: 0.8 });

  // Pedestal legs
  addPart(g, new THREE.CylinderGeometry(0.12, 0.15, 0.78, 8), darkSteel, -0.65, 0.39, 0);
  addPart(g, new THREE.CylinderGeometry(0.12, 0.15, 0.78, 8), darkSteel, 0.65, 0.39, 0);
  addPart(g, new THREE.BoxGeometry(1.4, 0.08, 0.32), darkSteel, 0, 0.18, 0);

  // Tabletop + raised drainage rim
  addPart(g, new THREE.BoxGeometry(2.15, 0.08, 0.96), steelMat, 0, 0.82, 0);
  addPart(g, new THREE.BoxGeometry(2.18, 0.04, 0.04), steelMat, 0, 0.87, -0.47);
  addPart(g, new THREE.BoxGeometry(2.18, 0.04, 0.04), steelMat, 0, 0.87, 0.47);

  // Recessed sink basin & gooseneck faucet at left end
  addPart(g, new THREE.BoxGeometry(0.36, 0.02, 0.52), new THREE.MeshStandardMaterial({ color: 0x262b2e }), -0.78, 0.865, 0);
  addPart(g, new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), chromeMat, -0.96, 0.98, 0);
  addPart(g, new THREE.BoxGeometry(0.12, 0.025, 0.025), chromeMat, -0.90, 1.09, 0);

  // Side instrument tray + scalpel silhouettes
  addPart(g, new THREE.BoxGeometry(0.38, 0.02, 0.26), chromeMat, 0.3, 0.88, 0.32);
  addPart(g, new THREE.BoxGeometry(0.16, 0.01, 0.02), darkSteel, 0.26, 0.895, 0.30, 0, 0.3, 0);
  addPart(g, new THREE.BoxGeometry(0.14, 0.01, 0.02), darkSteel, 0.34, 0.895, 0.35, 0, -0.2, 0);

  // Subtle dried blood stain decal
  addPart(g, new THREE.PlaneGeometry(0.45, 0.35), stainMat, 0.05, 0.863, -0.05, -Math.PI / 2, 0, 0.4, false);

  return g;
}

export function createCashStack() {
  const g = new THREE.Group();
  const billTex = makeCanvasTex(64, 32, (ctx) => {
    ctx.fillStyle = '#3f7848';
    ctx.fillRect(0, 0, 64, 32);
    ctx.strokeStyle = '#224728';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, 58, 26);
    ctx.fillStyle = '#c8e0c4';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('$100', 32, 21);
  });
  const billMat = new THREE.MeshStandardMaterial({ map: billTex, roughness: 0.75 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.85 });

  // Three overlapping banded stacks
  const offsets = [
    [0, 0.025, 0, 0.12],
    [0.05, 0.065, -0.02, -0.22],
    [-0.04, 0.10, 0.03, 0.35],
  ];
  for (const [bx, by, bz, rot] of offsets) {
    const stack = new THREE.Group();
    stack.position.set(bx, by, bz);
    stack.rotation.y = rot;
    addPart(stack, new THREE.BoxGeometry(0.24, 0.04, 0.11), billMat, 0, 0, 0);
    addPart(stack, new THREE.BoxGeometry(0.05, 0.044, 0.115), bandMat, 0, 0, 0);
    g.add(stack);
  }

  return g;
}

function makeRackWeaponMesh(kind) {
  const wg = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x525a60, metalness: 0.7, roughness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x22262a, metalness: 0.65, roughness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4b28, roughness: 0.75 });

  if (kind === 'tranq') {
    addPart(wg, new THREE.BoxGeometry(0.32, 0.06, 0.05), steelMat, 0, 0.03, 0);
    addPart(wg, new THREE.BoxGeometry(0.06, 0.12, 0.045), darkMat, -0.11, -0.04, 0, 0, 0, 0.25);
    addPart(wg, new THREE.BoxGeometry(0.02, 0.02, 0.052), new THREE.MeshBasicMaterial({ color: 0x4dff6a }), 0.12, 0.065, 0, 0, 0, 0, false);
  } else if (kind === 'flamethrower') {
    addPart(wg, new THREE.BoxGeometry(0.74, 0.11, 0.08), new THREE.MeshStandardMaterial({ color: 0xc9521e, metalness: 0.45, roughness: 0.4 }), -0.05, 0, 0);
    addPart(wg, new THREE.BoxGeometry(0.30, 0.045, 0.045), darkMat, 0.42, 0.01, 0);
  } else if (kind === 'ar') {
    addPart(wg, new THREE.BoxGeometry(0.62, 0.09, 0.055), darkMat, -0.04, 0.02, 0);
    addPart(wg, new THREE.BoxGeometry(0.32, 0.03, 0.03), steelMat, 0.38, 0.03, 0);
    addPart(wg, new THREE.BoxGeometry(0.07, 0.15, 0.04), steelMat, 0.05, -0.08, 0, 0, 0, -0.2);
  } else if (kind === 'aa12') {
    addPart(wg, new THREE.BoxGeometry(0.72, 0.11, 0.065), steelMat, 0, 0.02, 0);
    addPart(wg, new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10), darkMat, 0.04, -0.08, 0, Math.PI / 2, 0, 0);
  } else {
    // Double-barrel shotgun
    addPart(wg, new THREE.BoxGeometry(0.70, 0.05, 0.065), steelMat, 0.15, 0.025, 0);
    addPart(wg, new THREE.BoxGeometry(0.34, 0.085, 0.055), woodMat, -0.28, -0.01, 0, 0, 0, 0.1);
    addPart(wg, new THREE.BoxGeometry(0.24, 0.045, 0.058), woodMat, 0.08, -0.015, 0);
  }
  return wg;
}

export function createGunRack() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x543a26, roughness: 0.8 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a24b, metalness: 0.75, roughness: 0.3 });

  const headerTex = makeCanvasTex(128, 32, (ctx) => {
    ctx.fillStyle = '#1d1610';
    ctx.fillRect(0, 0, 128, 32);
    ctx.strokeStyle = '#e6a23c';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 124, 28);
    ctx.fillStyle = '#e6a23c';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GUN RACK', 64, 22);
  });

  // Wall plaque + header + brass mounting brackets
  addPart(g, new THREE.BoxGeometry(1.55, 1.05, 0.06), woodMat, 0, 0, 0);
  addPart(g, new THREE.PlaneGeometry(0.75, 0.18), new THREE.MeshStandardMaterial({ map: headerTex }), 0, 0.41, 0.035, 0, 0, 0, false);

  const slotYs = [0.20, 0.01, -0.18, -0.37];
  const rackSlots = [];
  for (const ry of slotYs) {
    addPart(g, new THREE.BoxGeometry(0.05, 0.04, 0.10), brassMat, -0.34, ry - 0.04, 0.06);
    addPart(g, new THREE.BoxGeometry(0.05, 0.04, 0.10), brassMat, 0.34, ry - 0.04, 0.06);
    const slotGroup = new THREE.Group();
    slotGroup.position.set(0, ry, 0.075);
    g.add(slotGroup);
    rackSlots.push(slotGroup);
  }

  g.userData.updateRackWeapons = (weapons = []) => {
    for (let i = 0; i < rackSlots.length; i++) {
      const slot = rackSlots[i];
      while (slot.children.length > 0) slot.remove(slot.children[0]);
      if (i < weapons.length && weapons[i]) {
        slot.add(makeRackWeaponMesh(weapons[i].id));
      }
    }
  };

  return g;
}

export const COUNTER_ITEM_TYPES = ['cereal', 'soda', 'chips', 'cigs', 'beer', 'milk'];

export function createCounterItem(kind = 'soda') {
  const g = new THREE.Group();
  let itemName = 'Soda Bottle';

  if (kind === 'cereal') {
    itemName = 'Cereal Box';
    const tex = makeCanvasTex(64, 64, (ctx) => {
      ctx.fillStyle = '#c98a2c';
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#8f241e';
      ctx.fillRect(6, 8, 52, 20);
      ctx.fillStyle = '#f5ecd8';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FLAKES', 32, 22);
    });
    addPart(g, new THREE.BoxGeometry(0.18, 0.25, 0.08), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), 0, 0.125, 0);
  } else if (kind === 'chips') {
    itemName = 'Chips Bag';
    const tex = makeCanvasTex(64, 64, (ctx) => {
      ctx.fillStyle = '#b83227';
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#e8c448';
      ctx.fillRect(8, 18, 48, 24);
      ctx.fillStyle = '#1f1612';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CHIPS', 32, 34);
    });
    addPart(g, new THREE.BoxGeometry(0.15, 0.20, 0.07), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }), 0, 0.10, 0);
  } else if (kind === 'cigs') {
    itemName = 'Cigarette Pack';
    const tex = makeCanvasTex(64, 64, (ctx) => {
      ctx.fillStyle = '#e6e2d8';
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#b82424';
      ctx.fillRect(0, 0, 64, 24);
      ctx.fillStyle = '#1f1d1b';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SMOKES', 32, 46);
    });
    addPart(g, new THREE.BoxGeometry(0.08, 0.12, 0.04), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), 0, 0.06, 0);
  } else if (kind === 'beer') {
    itemName = 'Beer 6-Pack';
    addPart(g, new THREE.BoxGeometry(0.20, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.85 }), 0, 0.07, 0);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd9a426, metalness: 0.7, roughness: 0.3 });
    for (const bx of [-0.05, 0, 0.05]) {
      for (const bz of [-0.03, 0.03]) {
        addPart(g, new THREE.CylinderGeometry(0.018, 0.022, 0.06, 6), new THREE.MeshStandardMaterial({ color: 0x4a2c12 }), bx, 0.16, bz);
        addPart(g, new THREE.CylinderGeometry(0.016, 0.016, 0.012, 6), capMat, bx, 0.195, bz);
      }
    }
  } else if (kind === 'milk') {
    itemName = 'Milk Jug';
    addPart(g, new THREE.BoxGeometry(0.14, 0.21, 0.14), new THREE.MeshStandardMaterial({ color: 0xe6e8e4, roughness: 0.45 }), 0, 0.105, 0);
    addPart(g, new THREE.CylinderGeometry(0.025, 0.025, 0.04, 6), new THREE.MeshStandardMaterial({ color: 0xc9322c }), 0.03, 0.225, 0.03);
  } else {
    itemName = 'Cola Bottle';
    addPart(g, new THREE.CylinderGeometry(0.045, 0.048, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0x2a1410, roughness: 0.3 }), 0, 0.09, 0);
    addPart(g, new THREE.CylinderGeometry(0.046, 0.046, 0.06, 8), new THREE.MeshStandardMaterial({ color: 0xb82424 }), 0, 0.09, 0);
    addPart(g, new THREE.CylinderGeometry(0.018, 0.02, 0.04, 6), new THREE.MeshStandardMaterial({ color: 0xd8322c }), 0, 0.20, 0);
  }

  g.userData.itemName = itemName;
  return g;
}

export function createGenerator() {
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x5c5c56, roughness: 0.95 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4d4a2c, metalness: 0.4, roughness: 0.65 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x222628, metalness: 0.65, roughness: 0.4 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x5c3622, roughness: 0.85 });

  const gaugeTex = makeCanvasTex(128, 64, (ctx) => {
    ctx.fillStyle = '#181c1e';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#e6a23c';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, 122, 58);
    ctx.fillStyle = '#d8e0d8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('VOLTS', 14, 22);
    ctx.fillStyle = '#58b970';
    ctx.fillRect(14, 30, 36, 18);
    ctx.fillStyle = '#ff3b3b';
    ctx.fillRect(80, 16, 28, 32);
  });

  // Concrete pad
  addPart(g, new THREE.BoxGeometry(2.2, 0.14, 1.7), concreteMat, 0, 0.07, 0);
  // Main ribbed diesel housing
  addPart(g, new THREE.BoxGeometry(1.75, 1.05, 1.18), bodyMat, 0, 0.66, 0);
  // Front radiator grille
  addPart(g, new THREE.BoxGeometry(0.95, 0.72, 0.06), darkSteel, 0, 0.66, -0.60);
  // Top cylindrical fuel tank + red cap
  addPart(g, new THREE.CylinderGeometry(0.24, 0.24, 1.35, 10), rustMat, -0.1, 1.32, 0.12, 0, 0, Math.PI / 2);
  addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 8), new THREE.MeshStandardMaterial({ color: 0xc9322c }), -0.45, 1.56, 0.12);
  // Twin vertical exhaust stacks
  for (const ex of [0.55, 0.72]) {
    addPart(g, new THREE.CylinderGeometry(0.055, 0.065, 0.72, 8), darkSteel, ex, 1.50, -0.25);
  }
  // Control panel on south-facing side (+Z)
  addPart(g, new THREE.BoxGeometry(0.68, 0.44, 0.06), darkSteel, 0.25, 0.78, 0.61);
  addPart(g, new THREE.PlaneGeometry(0.58, 0.32), new THREE.MeshStandardMaterial({ map: gaugeTex }), 0.25, 0.78, 0.645, 0, 0, 0, false);

  // Glowing power status beacon on top
  const indicatorMat = new THREE.MeshBasicMaterial({ color: 0x58b970 });
  const beacon = addPart(g, new THREE.SphereGeometry(0.20, 8, 8), indicatorMat, 0.55, 1.38, 0.35, 0, 0, 0, false);
  g.userData.indicatorMat = indicatorMat;
  g.userData.beacon = beacon;

  return g;
}
