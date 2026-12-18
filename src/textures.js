import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTex(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function loadTileTexture(url, repeatX, repeatY, fallbackCanvas, postProcess = null) {
  const tex = toTex(fallbackCanvas, repeatX, repeatY);
  const img = new Image();
  img.onload = () => {
    const ctx = fallbackCanvas.getContext('2d');
    fallbackCanvas.width = 256;
    fallbackCanvas.height = 256;
    ctx.drawImage(img, 0, 0, 256, 256);
    if (postProcess) postProcess(ctx, 256, 256);
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

export function createTextures() {
  // 1. Scuffed '90s checker linoleum floor
  const floorC = makeCanvas(128, 128);
  const fCtx = floorC.getContext('2d');
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      fCtx.fillStyle = (x + y) % 2 === 0 ? '#7c7666' : '#4a473f';
      fCtx.fillRect(x * 64, y * 64, 64, 64);
    }
  }
  for (let i = 0; i < 240; i++) {
    fCtx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.06)';
    fCtx.fillRect(Math.random() * 128, Math.random() * 128, 3, 2);
  }

  // 2. Stained stucco / drywall
  const wallC = makeCanvas(128, 128);
  const wCtx = wallC.getContext('2d');
  wCtx.fillStyle = '#9b917c';
  wCtx.fillRect(0, 0, 128, 128);
  wCtx.fillStyle = '#6d6250';
  wCtx.fillRect(0, 108, 128, 20);
  for (let i = 0; i < 320; i++) {
    wCtx.fillStyle = 'rgba(40,32,20,0.12)';
    wCtx.fillRect(Math.random() * 128, Math.random() * 128, 4, 4);
  }

  // 3. Acoustic ceiling tiles with water stains & T-bar grid
  const ceilC = makeCanvas(128, 128);
  const cCtx = ceilC.getContext('2d');
  cCtx.fillStyle = '#7e7b70';
  cCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) {
    cCtx.fillStyle = 'rgba(72, 58, 36, 0.24)';
    cCtx.beginPath();
    cCtx.arc(20 + Math.random() * 88, 20 + Math.random() * 88, 10 + Math.random() * 18, 0, Math.PI * 2);
    cCtx.fill();
  }
  cCtx.strokeStyle = '#383733';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(2, 2, 124, 124);
  cCtx.lineWidth = 2;
  cCtx.beginPath();
  cCtx.moveTo(64, 0); cCtx.lineTo(64, 128);
  cCtx.moveTo(0, 64); cCtx.lineTo(128, 64);
  cCtx.stroke();
  for (let i = 0; i < 280; i++) {
    cCtx.fillStyle = 'rgba(20,20,15,0.22)';
    cCtx.fillRect(Math.random() * 124 + 2, Math.random() * 124 + 2, 2, 2);
  }

  // 4. Ceiling vent grate
  const ventC = makeCanvas(64, 64);
  const vCtx = ventC.getContext('2d');
  vCtx.fillStyle = '#3c4043';
  vCtx.fillRect(0, 0, 64, 64);
  vCtx.fillStyle = '#121416';
  for (let y = 8; y < 58; y += 7) {
    vCtx.fillRect(6, y, 52, 4);
  }

  // 5. Retail shelf front ('90s snacks & cans)
  const shelfC = makeCanvas(128, 128);
  const sCtx = shelfC.getContext('2d');
  sCtx.fillStyle = '#2d2924';
  sCtx.fillRect(0, 0, 128, 128);
  const colors = ['#c43a31', '#2c6eb5', '#d99b26', '#3d8f4f', '#9c3e82', '#d6d0c4'];
  for (let row = 0; row < 4; row++) {
    const ry = row * 32 + 4;
    sCtx.fillStyle = '#6c6860';
    sCtx.fillRect(0, row * 32 + 28, 128, 4);
    for (let x = 4; x < 120; x += 15) {
      sCtx.fillStyle = colors[(row * 7 + x) % colors.length];
      sCtx.fillRect(x, ry + 4, 11, 20);
      sCtx.fillStyle = 'rgba(255,255,255,0.35)';
      sCtx.fillRect(x + 2, ry + 7, 7, 4);
    }
  }

  // 6. Bathroom tile
  const bathC = makeCanvas(128, 128);
  const bCtx = bathC.getContext('2d');
  bCtx.fillStyle = '#7e918c';
  bCtx.fillRect(0, 0, 128, 128);
  bCtx.strokeStyle = '#4f5d59';
  bCtx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    bCtx.beginPath(); bCtx.moveTo(i, 0); bCtx.lineTo(i, 128); bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, i); bCtx.lineTo(128, i); bCtx.stroke();
  }
  for (let i = 0; i < 160; i++) {
    bCtx.fillStyle = 'rgba(55,45,25,0.16)';
    bCtx.fillRect(Math.random() * 128, Math.random() * 128, 5, 4);
  }

  // 7. Frosted Walk-in Freezer metal
  const frzC = makeCanvas(128, 128);
  const zCtx = frzC.getContext('2d');
  zCtx.fillStyle = '#9cb1bd';
  zCtx.fillRect(0, 0, 128, 128);
  zCtx.strokeStyle = '#6c808c';
  zCtx.strokeRect(2, 2, 124, 124);
  for (let i = 0; i < 200; i++) {
    zCtx.fillStyle = 'rgba(235,250,255,0.28)';
    zCtx.fillRect(Math.random() * 128, Math.random() * 128, 4, 3);
  }

  // 8. Desert sand & scrub
  const sandC = makeCanvas(128, 128);
  const dCtx = sandC.getContext('2d');
  dCtx.fillStyle = '#6d543a';
  dCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 400; i++) {
    dCtx.fillStyle = Math.random() > 0.5 ? '#543f2b' : '#85694b';
    dCtx.fillRect(Math.random() * 128, Math.random() * 128, 3, 2);
  }

  // 9. Asphalt lot
  const aspC = makeCanvas(128, 128);
  const aCtx = aspC.getContext('2d');
  aCtx.fillStyle = '#252629';
  aCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 300; i++) {
    aCtx.fillStyle = Math.random() > 0.5 ? '#1c1d1f' : '#35373b';
    aCtx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }

  // 10. Storefront "MILE 51" sign
  const signC = makeCanvas(256, 64);
  const sgCtx = signC.getContext('2d');
  sgCtx.fillStyle = '#1b140d';
  sgCtx.fillRect(0, 0, 256, 64);
  sgCtx.strokeStyle = '#e6a23c';
  sgCtx.lineWidth = 4;
  sgCtx.strokeRect(4, 4, 248, 56);
  sgCtx.fillStyle = '#f2d399';
  sgCtx.font = 'bold 26px monospace';
  sgCtx.textAlign = 'center';
  sgCtx.fillText('MILE 51', 128, 34);
  sgCtx.fillStyle = '#d94444';
  sgCtx.font = 'bold 12px monospace';
  sgCtx.fillText('GAS • GROCERIES • OPEN 24H', 128, 52);

  // 11. Blood / grime decal
  const messC = makeCanvas(64, 64);
  const mCtx = messC.getContext('2d');
  mCtx.clearRect(0, 0, 64, 64);
  mCtx.fillStyle = 'rgba(115, 14, 14, 0.85)';
  mCtx.beginPath();
  mCtx.arc(32, 32, 20, 0, Math.PI * 2);
  mCtx.fill();
  for (let i = 0; i < 12; i++) {
    mCtx.beginPath();
    mCtx.arc(10 + Math.random() * 44, 10 + Math.random() * 44, 3 + Math.random() * 6, 0, Math.PI * 2);
    mCtx.fill();
  }

  // 12. Glowing Red Neon "OPEN" sign
  const neonC = makeCanvas(128, 64);
  const nCtx = neonC.getContext('2d');
  nCtx.fillStyle = '#0e0708';
  nCtx.fillRect(0, 0, 128, 64);
  nCtx.strokeStyle = '#ff3636';
  nCtx.lineWidth = 3;
  nCtx.strokeRect(6, 6, 116, 52);
  nCtx.fillStyle = '#ff4a4a';
  nCtx.font = 'bold 34px monospace';
  nCtx.textAlign = 'center';
  nCtx.textBaseline = 'middle';
  nCtx.fillText('OPEN', 64, 34);

  // 13. Floor grime / oil scuff decal
  const grimeC = makeCanvas(64, 64);
  const gCtx = grimeC.getContext('2d');
  gCtx.clearRect(0, 0, 64, 64);
  for (let i = 0; i < 18; i++) {
    gCtx.fillStyle = `rgba(28, 24, 18, ${(0.12 + Math.random() * 0.22).toFixed(2)})`;
    gCtx.beginPath();
    gCtx.arc(16 + Math.random() * 32, 16 + Math.random() * 32, 4 + Math.random() * 10, 0, Math.PI * 2);
    gCtx.fill();
  }

  // 14. Gross bathroom floor mess decal
  const bathMessC = makeCanvas(128, 128);
  const bmCtx = bathMessC.getContext('2d');
  bmCtx.clearRect(0, 0, 128, 128);
  // Sickly yellow-brown puddle rings
  for (let i = 0; i < 6; i++) {
    bmCtx.fillStyle = `rgba(${105 + Math.floor(Math.random() * 30)}, ${92 + Math.floor(Math.random() * 20)}, 24, 0.52)`;
    bmCtx.beginPath();
    bmCtx.arc(36 + Math.random() * 56, 36 + Math.random() * 56, 16 + Math.random() * 22, 0, Math.PI * 2);
    bmCtx.fill();
  }
  // Dark brown/olive splatters & streaks
  for (let i = 0; i < 28; i++) {
    bmCtx.fillStyle = i % 2 === 0 ? 'rgba(58, 42, 18, 0.86)' : 'rgba(68, 72, 26, 0.78)';
    bmCtx.beginPath();
    bmCtx.arc(22 + Math.random() * 84, 22 + Math.random() * 84, 2 + Math.random() * 8, 0, Math.PI * 2);
    bmCtx.fill();
  }
  // Wet highlights
  for (let i = 0; i < 10; i++) {
    bmCtx.fillStyle = 'rgba(210, 200, 130, 0.35)';
    bmCtx.fillRect(30 + Math.random() * 68, 30 + Math.random() * 68, 4, 2);
  }

  // 15. Facility bunker wall (512x256 4-panel varied concrete slabs, conduit, vents, drips & AO)
  const facWallC = makeCanvas(512, 256);
  const fwCtx = facWallC.getContext('2d');
  const slabColors = ['#374145', '#3e484c', '#333c40', '#414b4f'];
  for (let p = 0; p < 4; p++) {
    fwCtx.fillStyle = slabColors[p];
    fwCtx.fillRect(p * 128, 0, 128, 256);
  }
  // Multi-scale concrete speckle & weathered blotches
  for (let i = 0; i < 1600; i++) {
    fwCtx.fillStyle = i % 3 === 0 ? 'rgba(16, 24, 26, 0.22)' : i % 3 === 1 ? 'rgba(128, 152, 156, 0.08)' : 'rgba(65, 58, 44, 0.09)';
    fwCtx.fillRect(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 7, 2 + Math.random() * 7);
  }
  // Vertical water/drip stains from ceiling
  for (let i = 0; i < 18; i++) {
    const sx = 12 + Math.random() * 488;
    const sh = 40 + Math.random() * 140;
    const drip = fwCtx.createLinearGradient(0, 0, 0, sh);
    drip.addColorStop(0, 'rgba(14, 20, 22, 0.45)');
    drip.addColorStop(1, 'rgba(14, 20, 22, 0)');
    fwCtx.fillStyle = drip;
    fwCtx.fillRect(sx, 0, 3 + Math.random() * 5, sh);
  }
  // Muted industrial dado stripe along lower third
  fwCtx.fillStyle = 'rgba(28, 38, 42, 0.65)';
  fwCtx.fillRect(0, 174, 512, 18);
  fwCtx.fillStyle = 'rgba(168, 130, 58, 0.28)';
  fwCtx.fillRect(0, 172, 512, 3);

  // Horizontal steel conduit pipe along upper wall
  fwCtx.fillStyle = 'rgba(24, 30, 33, 0.85)';
  fwCtx.fillRect(0, 34, 512, 7);
  fwCtx.fillStyle = 'rgba(110, 130, 136, 0.35)';
  fwCtx.fillRect(0, 35, 512, 2);

  // Recessed vent grille on panel 2
  fwCtx.fillStyle = '#181f22';
  fwCtx.fillRect(156, 62, 64, 34);
  fwCtx.fillStyle = '#2e383d';
  for (let vy = 66; vy < 94; vy += 5) {
    fwCtx.fillRect(160, vy, 56, 2);
  }

  // Hairline concrete cracks on panel 1 & 3
  fwCtx.strokeStyle = 'rgba(14, 18, 20, 0.65)';
  fwCtx.lineWidth = 1.5;
  for (const [cx, cy] of [[72, 92], [316, 128]]) {
    fwCtx.beginPath();
    fwCtx.moveTo(cx, cy);
    fwCtx.lineTo(cx + 12, cy + 24);
    fwCtx.lineTo(cx + 5, cy + 48);
    fwCtx.lineTo(cx + 18, cy + 68);
    fwCtx.stroke();
  }

  // Subtle industrial stencil on panel 4
  fwCtx.fillStyle = 'rgba(180, 200, 195, 0.16)';
  fwCtx.font = 'bold 14px monospace';
  fwCtx.fillText('SEC-51', 418, 118);
  fwCtx.font = 'bold 11px monospace';
  fwCtx.fillText('B-04', 426, 134);

  // Panel seams + rivets
  fwCtx.strokeStyle = 'rgba(12, 18, 20, 0.8)';
  fwCtx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 128) {
    fwCtx.beginPath();
    fwCtx.moveTo(x, 0);
    fwCtx.lineTo(x, 256);
    fwCtx.stroke();
    fwCtx.fillStyle = 'rgba(18, 24, 26, 0.75)';
    for (let ry = 20; ry <= 236; ry += 54) {
      fwCtx.fillRect(x + 6, ry, 3, 3);
      if (x > 0) fwCtx.fillRect(x - 9, ry, 3, 3);
    }
  }
  const fwTopAO = fwCtx.createLinearGradient(0, 0, 0, 54);
  fwTopAO.addColorStop(0, 'rgba(6, 12, 14, 0.72)');
  fwTopAO.addColorStop(1, 'rgba(6, 12, 14, 0)');
  fwCtx.fillStyle = fwTopAO;
  fwCtx.fillRect(0, 0, 512, 54);
  const fwBotAO = fwCtx.createLinearGradient(0, 186, 0, 256);
  fwBotAO.addColorStop(0, 'rgba(6, 12, 14, 0)');
  fwBotAO.addColorStop(1, 'rgba(6, 12, 14, 0.82)');
  fwCtx.fillStyle = fwBotAO;
  fwCtx.fillRect(0, 186, 512, 70);

  // 16. Facility worn industrial concrete floor
  const facFloorC = makeCanvas(256, 256);
  const ffCtx = facFloorC.getContext('2d');
  ffCtx.fillStyle = '#2d3337';
  ffCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    ffCtx.fillStyle = i % 3 === 0 ? 'rgba(14, 18, 20, 0.25)' : 'rgba(90, 102, 108, 0.08)';
    ffCtx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 7, 3 + Math.random() * 7);
  }
  ffCtx.strokeStyle = 'rgba(15, 19, 21, 0.65)';
  ffCtx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    ffCtx.beginPath();
    ffCtx.moveTo(x, 0);
    ffCtx.lineTo(x, 256);
    ffCtx.stroke();
    ffCtx.beginPath();
    ffCtx.moveTo(0, x);
    ffCtx.lineTo(256, x);
    ffCtx.stroke();
  }

  return {
    floor: loadTileTexture('assets/textures/floor_linoleum.jpg', 5, 4, floorC),
    wall: loadTileTexture('assets/textures/wall_cinderblock.jpg', 3, 1, wallC, (ctx, w, h) => {
      const topAO = ctx.createLinearGradient(0, 0, 0, 52);
      topAO.addColorStop(0, 'rgba(8, 12, 14, 0.68)');
      topAO.addColorStop(1, 'rgba(8, 12, 14, 0)');
      ctx.fillStyle = topAO;
      ctx.fillRect(0, 0, w, 52);
      const botAO = ctx.createLinearGradient(0, h - 64, 0, h);
      botAO.addColorStop(0, 'rgba(8, 12, 14, 0)');
      botAO.addColorStop(1, 'rgba(8, 12, 14, 0.78)');
      ctx.fillStyle = botAO;
      ctx.fillRect(0, h - 64, w, 64);
    }),
    ceiling: toTex(ceilC, 6, 6),
    vent: toTex(ventC, 1, 1),
    shelf: loadTileTexture('assets/textures/shelf_products.jpg', 3, 1, shelfC),
    bathroom: toTex(bathC, 2, 2),
    freezer: toTex(frzC, 2, 1),
    sand: toTex(sandC, 28, 28),
    asphalt: toTex(aspC, 6, 4),
    sign: toTex(signC, 1, 1),
    mess: toTex(messC, 1, 1),
    bathMess: toTex(bathMessC, 1, 1),
    neonOpen: toTex(neonC, 1, 1),
    floorGrime: toTex(grimeC, 1, 1),
    facilityWall: toTex(facWallC, 2, 1),
    facilityFloor: toTex(facFloorC, 10, 10),
  };
}

export function loadSpriteTexture(url, opts = {}) {
  const SIZE = 256;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = false;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;

  const img = new Image();
  img.onload = () => {
    const ctx = canvas.getContext('2d');
    const pad = 2;
    const avail = SIZE - pad * 2;
    const scale = Math.min(avail / img.width, avail / img.height);
    const dw = Math.max(1, Math.round(img.width * scale));
    const dh = Math.max(1, Math.round(img.height * scale));
    const dx = Math.floor((SIZE - dw) / 2);
    const dy = Math.floor((SIZE - dh) / 2);

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(img, dx, dy, dw, dh);

    const imgData = ctx.getImageData(0, 0, SIZE, SIZE);
    const d = imgData.data;
    const sampleIdx = (Math.min(SIZE - 1, dy + 1) * SIZE + Math.min(SIZE - 1, dx + 1)) * 4;
    const bgR = d[sampleIdx], bgG = d[sampleIdx + 1], bgB = d[sampleIdx + 2];
    const isMagentaBg = bgR > 180 && bgB > 180 && bgG < 90;
    const tol = isMagentaBg ? 92 : 58;
    const visited = new Uint8Array(SIZE * SIZE);
    const queue = [];

    const isBg = (idx) => {
      const i = idx * 4;
      if (d[i + 3] === 0) return true;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const dist = Math.sqrt((r - bgR) ** 2 + (g - bgG) ** 2 + (b - bgB) ** 2);
      if (dist < tol) return true;
      if (!isMagentaBg && r > 215 && g > 215 && b > 215 && Math.max(r, g, b) - Math.min(r, g, b) < 28) {
        return true;
      }
      return false;
    };

    const x0 = dx, x1 = dx + dw - 1;
    const y0 = dy, y1 = dy + dh - 1;
    for (let x = x0; x <= x1; x++) {
      queue.push(y0 * SIZE + x, y1 * SIZE + x);
    }
    for (let y = y0; y <= y1; y++) {
      queue.push(y * SIZE + x0, y * SIZE + x1);
    }

    let head = 0;
    while (head < queue.length) {
      const idx = queue[head++];
      if (visited[idx]) continue;
      visited[idx] = 1;
      if (!isBg(idx)) continue;
      d[idx * 4 + 3] = 0;

      const x = idx % SIZE;
      const y = (idx - x) / SIZE;
      if (x > x0) queue.push(idx - 1);
      if (x < x1) queue.push(idx + 1);
      if (y > y0) queue.push(idx - SIZE);
      if (y < y1) queue.push(idx + SIZE);
    }

    // Despill magenta fringe on remaining edge pixels if source had magenta key
    if (isMagentaBg) {
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 0 && d[i] > d[i + 1] + 14 && d[i + 2] > d[i + 1] + 14) {
          const avg = Math.min(d[i], d[i + 2], d[i + 1] + 8);
          d[i] = avg;
          d[i + 2] = avg;
        }
      }
    } else {
      // 2-pass light-edge erosion + border defringe to eliminate white halo
      const hasTransNeighbor = (idx) => {
        const x = idx % SIZE;
        const y = (idx - x) / SIZE;
        if (x > 0 && d[(idx - 1) * 4 + 3] === 0) return true;
        if (x < SIZE - 1 && d[(idx + 1) * 4 + 3] === 0) return true;
        if (y > 0 && d[(idx - SIZE) * 4 + 3] === 0) return true;
        if (y < SIZE - 1 && d[(idx + SIZE) * 4 + 3] === 0) return true;
        return false;
      };
      for (let pass = 0; pass < 2; pass++) {
        const toClear = [];
        for (let idx = 0; idx < SIZE * SIZE; idx++) {
          const i = idx * 4;
          if (d[i + 3] === 0 || !hasTransNeighbor(idx)) continue;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const luma = (r + g + b) / 3;
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if ((luma > 105 && sat < 50) || (pass === 0 && luma > 155)) {
            toClear.push(idx);
          }
        }
        for (const idx of toClear) d[idx * 4 + 3] = 0;
      }
      for (let idx = 0; idx < SIZE * SIZE; idx++) {
        const i = idx * 4;
        if (d[i + 3] > 0 && hasTransNeighbor(idx)) {
          d[i] = Math.round(d[i] * 0.68);
          d[i + 1] = Math.round(d[i + 1] * 0.68);
          d[i + 2] = Math.round(d[i + 2] * 0.68);
        }
      }
    }

    if (opts.silhouetteBlack) {
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 0) {
          d[i] = 0;
          d[i + 1] = 0;
          d[i + 2] = 0;
        }
      }
    }

    if (opts.tint) {
      const [tr, tg, tb] = opts.tint;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 0) {
          d[i] = Math.min(255, Math.round(d[i] * tr));
          d[i + 1] = Math.min(255, Math.round(d[i + 1] * tg));
          d[i + 2] = Math.min(255, Math.round(d[i + 2] * tb));
        }
      }
    }

    if (opts.backView) {
      // 1. Mirror horizontally
      const copy = new Uint8ClampedArray(d);
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const dst = (y * SIZE + x) * 4;
          const srcIdx = (y * SIZE + (SIZE - 1 - x)) * 4;
          d[dst] = copy[srcIdx];
          d[dst + 1] = copy[srcIdx + 1];
          d[dst + 2] = copy[srcIdx + 2];
          d[dst + 3] = copy[srcIdx + 3];
        }
      }
      const src = new Uint8ClampedArray(d);

      // 2. Measure actual opaque character bounds & per-row spans
      let topY = SIZE, bottomY = 0;
      const rowMinX = new Int16Array(SIZE).fill(SIZE);
      const rowMaxX = new Int16Array(SIZE).fill(-1);
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          if (src[(y * SIZE + x) * 4 + 3] > 0) {
            if (y < topY) topY = y;
            if (y > bottomY) bottomY = y;
            if (x < rowMinX[y]) rowMinX[y] = x;
            if (x > rowMaxX[y]) rowMaxX[y] = x;
          }
        }
      }

      const charH = bottomY - topY;
      if (charH > 20) {
        // 3. Auto-detect exact neck row (narrowest row between 10% and 25% of character height)
        let neckY = Math.round(topY + charH * 0.16);
        let minW = SIZE;
        const nStart = Math.round(topY + charH * 0.10);
        const nEnd = Math.round(topY + charH * 0.25);
        for (let y = nStart; y <= nEnd; y++) {
          const w = rowMaxX[y] - rowMinX[y];
          if (w > 4 && w < minW) {
            minW = w;
            neckY = y;
          }
        }

        // 4. Sample character's own hair/cap color from top rows
        let sumR = 0, sumG = 0, sumB = 0, cnt = 0;
        for (let y = topY + 2; y <= Math.min(neckY - 2, topY + 8); y++) {
          for (let x = rowMinX[y]; x <= rowMaxX[y]; x++) {
            const idx = (y * SIZE + x) * 4;
            if (src[idx + 3] > 0) {
              sumR += src[idx];
              sumG += src[idx + 1];
              sumB += src[idx + 2];
              cnt++;
            }
          }
        }
        let hairR = cnt > 0 ? Math.round(sumR / cnt) : 72;
        let hairG = cnt > 0 ? Math.round(sumG / cnt) : 58;
        let hairB = cnt > 0 ? Math.round(sumB / cnt) : 48;
        // Clamp minimum brightness so hair/cap never turns into a pitch-black silhouette
        const hairLuma = (hairR + hairG + hairB) / 3;
        if (hairLuma < 52) {
          const boost = 52 / Math.max(12, hairLuma);
          hairR = Math.min(140, Math.round(hairR * boost));
          hairG = Math.min(130, Math.round(hairG * boost));
          hairB = Math.min(120, Math.round(hairB * boost));
        }

        // 5. Fill head (topY..neckY) with shaded hair/cap & cover upper-chest collar/tie ONLY (above elbows)
        const chestEndY = Math.round(neckY + charH * 0.20);
        for (let y = topY; y <= bottomY; y++) {
          if (y <= neckY) {
            const headT = (y - topY) / Math.max(1, neckY - topY);
            const crownShade = 1.12 - headT * 0.40;
            for (let x = rowMinX[y]; x <= rowMaxX[y]; x++) {
              const i = (y * SIZE + x) * 4;
              if (d[i + 3] === 0) continue;
              const strand = ((x * 7 + y * 3) % 5) * 3;
              d[i] = Math.min(255, Math.round((hairR + strand) * crownShade));
              d[i + 1] = Math.min(255, Math.round((hairG + strand) * crownShade));
              d[i + 2] = Math.min(255, Math.round((hairB + strand) * crownShade));
            }
          } else if (y <= chestEndY) {
            const rowW = rowMaxX[y] - rowMinX[y];
            const centerX = (rowMinX[y] + rowMaxX[y]) * 0.5;
            const halfCover = Math.max(4, rowW * 0.16);
            const sampleBaseX = Math.round(centerX - rowW * 0.30);
            const patchW = Math.max(3, Math.round(rowW * 0.08));
            for (let x = rowMinX[y]; x <= rowMaxX[y]; x++) {
              const i = (y * SIZE + x) * 4;
              if (d[i + 3] === 0) continue;
              const distFromCenter = Math.abs(x - centerX);
              if (distFromCenter <= halfCover) {
                const sx = Math.max(rowMinX[y], Math.min(rowMaxX[y], sampleBaseX + (x % patchW)));
                const sIdx = (y * SIZE + sx) * 4;
                if (src[sIdx + 3] > 0) {
                  const w = Math.min(1, (halfCover - distFromCenter) / 4);
                  d[i] = Math.round(src[i] * (1 - w) + src[sIdx] * w);
                  d[i + 1] = Math.round(src[i + 1] * (1 - w) + src[sIdx + 1] * w);
                  d[i + 2] = Math.round(src[i + 2] * (1 - w) + src[sIdx + 2] * w);
                }
              }
            }
          }
          // Subtle back-lit depth
          for (let x = rowMinX[y]; x <= rowMaxX[y]; x++) {
            const i = (y * SIZE + x) * 4;
            if (d[i + 3] === 0) continue;
            d[i] = Math.round(d[i] * 0.90);
            d[i + 1] = Math.round(d[i + 1] * 0.90);
            d[i + 2] = Math.round(d[i + 2] * 0.90);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Subtle uncanny pale-yellow eyes for disguised Mimic variant
    if (opts.mimicEyes) {
      const ex1 = Math.round(dx + dw * 0.468);
      const ex2 = Math.round(dx + dw * 0.526);
      const ey = Math.round(dy + dh * 0.128);
      for (const ex of [ex1, ex2]) {
        ctx.fillStyle = 'rgba(18, 14, 12, 0.85)';
        ctx.fillRect(ex - 2, ey - 1, 5, 3);
        ctx.fillStyle = '#d8ff4a';
        ctx.fillRect(ex - 1, ey - 1, 3, 2);
      }
    }

    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

export function createCommandoSpriteTexture(backView = false) {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 72;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 48, 72);

  // Combat boots
  ctx.fillStyle = '#141517';
  ctx.fillRect(15, 64, 7, 7);
  ctx.fillRect(26, 64, 7, 7);
  ctx.fillStyle = '#26292e';
  ctx.fillRect(16, 65, 4, 2);
  ctx.fillRect(27, 65, 4, 2);

  // Camo fatigues (legs)
  ctx.fillStyle = '#2c3829';
  ctx.fillRect(15, 44, 7, 21);
  ctx.fillRect(26, 44, 7, 21);
  ctx.fillStyle = '#1d261b';
  ctx.fillRect(16, 48, 3, 5);
  ctx.fillRect(28, 52, 4, 6);
  ctx.fillStyle = '#3f4a37';
  ctx.fillRect(18, 55, 3, 4);
  ctx.fillRect(27, 46, 3, 4);
  // Knee pads
  ctx.fillStyle = '#191c1e';
  ctx.fillRect(15, 52, 7, 4);
  ctx.fillRect(26, 52, 7, 4);

  // Torso / Tactical vest
  ctx.fillStyle = '#2a3428';
  ctx.fillRect(12, 22, 24, 23);
  ctx.fillStyle = '#1b2022';
  ctx.fillRect(14, 23, 20, 20);
  // Shoulder pads
  ctx.fillStyle = '#242a2c';
  ctx.fillRect(10, 22, 5, 8);
  ctx.fillRect(33, 22, 5, 8);

  // Arms
  ctx.fillStyle = '#2c3829';
  ctx.fillRect(9, 28, 5, 14);
  ctx.fillRect(34, 28, 5, 14);
  // Gloves
  ctx.fillStyle = '#151718';
  ctx.fillRect(9, 40, 5, 4);
  ctx.fillRect(34, 40, 5, 4);

  if (backView) {
    // Radio pack & antenna
    ctx.fillStyle = '#22282a';
    ctx.fillRect(16, 25, 16, 15);
    ctx.fillStyle = '#353d3f';
    ctx.fillRect(18, 27, 12, 10);
    ctx.fillStyle = '#141718';
    ctx.fillRect(30, 12, 2, 15);
    // Helmet back
    ctx.fillStyle = '#1d241f';
    ctx.fillRect(16, 6, 16, 14);
    ctx.fillStyle = '#2c352e';
    ctx.fillRect(18, 8, 12, 8);
    ctx.fillStyle = '#15181a';
    ctx.fillRect(18, 18, 12, 4);
  } else {
    // Vest pouches & belt
    ctx.fillStyle = '#2e3536';
    ctx.fillRect(15, 29, 5, 6);
    ctx.fillRect(21, 29, 6, 6);
    ctx.fillRect(28, 29, 5, 6);
    ctx.fillStyle = '#121516';
    ctx.fillRect(14, 39, 20, 3);
    // Assault rifle held across chest
    ctx.fillStyle = '#121417';
    ctx.fillRect(10, 33, 27, 4);
    ctx.fillRect(20, 36, 4, 6);
    ctx.fillStyle = '#2c3138';
    ctx.fillRect(14, 32, 14, 2);
    // Head / Balaclava + Helmet + Green NVG Visor
    ctx.fillStyle = '#15181a';
    ctx.fillRect(17, 12, 14, 10);
    ctx.fillStyle = '#1d241f';
    ctx.fillRect(15, 5, 18, 10);
    ctx.fillStyle = '#2d3730';
    ctx.fillRect(17, 6, 14, 5);
    // Glowing NVG goggles
    ctx.fillStyle = '#0e1210';
    ctx.fillRect(17, 12, 14, 4);
    ctx.fillStyle = '#58ff7a';
    ctx.fillRect(19, 13, 4, 2);
    ctx.fillRect(25, 13, 4, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFlameSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 32, 32);

  // Outer crimson-orange jagged flame silhouette
  ctx.fillStyle = 'rgba(220, 48, 14, 0.88)';
  ctx.beginPath();
  ctx.moveTo(16, 1);
  ctx.lineTo(22, 8);
  ctx.lineTo(27, 6);
  ctx.lineTo(25, 14);
  ctx.lineTo(30, 18);
  ctx.lineTo(25, 25);
  ctx.lineTo(20, 30);
  ctx.lineTo(12, 30);
  ctx.lineTo(6, 24);
  ctx.lineTo(3, 17);
  ctx.lineTo(8, 13);
  ctx.lineTo(6, 6);
  ctx.lineTo(12, 9);
  ctx.closePath();
  ctx.fill();

  // Mid orange-amber flame
  ctx.fillStyle = 'rgba(255, 138, 28, 0.94)';
  ctx.beginPath();
  ctx.moveTo(16, 5);
  ctx.lineTo(21, 12);
  ctx.lineTo(24, 18);
  ctx.lineTo(20, 26);
  ctx.lineTo(12, 26);
  ctx.lineTo(8, 18);
  ctx.lineTo(11, 11);
  ctx.closePath();
  ctx.fill();

  // Bright yellow-white core
  ctx.fillStyle = 'rgba(255, 244, 165, 0.98)';
  ctx.beginPath();
  ctx.moveTo(16, 11);
  ctx.lineTo(20, 18);
  ctx.lineTo(18, 24);
  ctx.lineTo(14, 24);
  ctx.lineTo(12, 18);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLightShaftTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);

  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, 'rgba(170, 235, 240, 0.34)');
  vGrad.addColorStop(0.55, 'rgba(140, 215, 225, 0.14)');
  vGrad.addColorStop(1, 'rgba(100, 190, 200, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Soft horizontal feathering + subtle slat streaks
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  hGrad.addColorStop(0.72, 'rgba(255,255,255,0.92)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWallSignTexture(title, subtitle = '', accentColor = '#e6a23c') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#111619';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = accentColor;
  ctx.fillRect(10, 10, 236, 8);
  ctx.fillStyle = '#e7ece8';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, subtitle ? 44 : 54);
  if (subtitle) {
    ctx.fillStyle = '#9db0b5';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(subtitle, 128, 72);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
