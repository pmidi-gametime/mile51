import { sound } from './audio.js';
import { addCash, gameState } from './state.js';

const WHEEL_REWARDS = [
  {
    label: '+35 HEALTH',
    apply: () => {
      gameState.health = Math.min(gameState.maxHealth, gameState.health + 35);
      return 'Reward Wheel: +35 Health restored!';
    },
  },
  {
    label: '+40 SANITY',
    apply: () => {
      gameState.sanity = Math.min(gameState.maxSanity, gameState.sanity + 40);
      return 'Reward Wheel: +40 Sanity restored!';
    },
  },
  {
    label: '+$1,000 BONUS',
    apply: () => {
      addCash(1000, 'Autopsy Research Bonus');
      return 'Reward Wheel: +$1,000 Research Bonus!';
    },
  },
  {
    label: 'AMMO REFILL',
    apply: () => {
      for (const s of gameState.slots) {
        if (s && s.type === 'weapon') {
          s.reserve += s.magSize * 2;
        }
      }
      return 'Reward Wheel: Free Ammo Refill for equipped weapons!';
    },
  },
  {
    label: 'BODY ARMOR (30)',
    apply: () => {
      gameState.armor = 30;
      return 'Reward Wheel: Cleaner gifted Body Armor (30 hits)!';
    },
  },
  {
    label: 'OVERCHARGE (+12 DARTS & $750)',
    apply: () => {
      addCash(750, 'Experimental Research Grant');
      for (const s of gameState.slots) {
        if (s && s.id === 'tranq') s.reserve += 12;
      }
      return 'Reward Wheel: Special Not-For-Sale Overcharge (+12 Darts & +$750)!';
    },
  },
];

export class HarvestMinigame {
  constructor(onComplete, onClose) {
    this.onComplete = onComplete;
    this.onClose = onClose;
    this.modal = document.getElementById('harvest-modal');
    this.canvas = document.getElementById('harvest-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.stageGame = document.getElementById('harvest-stage-game');
    this.stageWheel = document.getElementById('harvest-stage-wheel');
    this.wheelResult = document.getElementById('wheel-result');
    this.btnSpin = document.getElementById('btn-spin-wheel');

    this.active = false;
    this.mouseX = 160;
    this.mouseY = 110;
    this.targetX = 160;
    this.targetY = 110;
    this.progress = 0;
    this.rafId = null;

    this.canvas.addEventListener('mousemove', (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * this.canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * this.canvas.height;
    });

    this.btnSpin.addEventListener('click', () => this.spinWheel());
    document.getElementById('btn-close-harvest').addEventListener('click', () => this.close());
  }

  open() {
    this.active = true;
    this.progress = 0;
    this.stageGame.classList.remove('hidden');
    this.stageWheel.classList.add('hidden');
    this.wheelResult.textContent = '';
    this.btnSpin.disabled = false;
    this.modal.classList.remove('hidden');
    this.loop(performance.now());
  }

  close() {
    this.active = false;
    cancelAnimationFrame(this.rafId);
    this.modal.classList.add('hidden');
    this.onClose();
  }

  loop(now) {
    if (!this.active) return;
    this.rafId = requestAnimationFrame((t) => this.loop(t));

    const t = now * 0.001;
    const speed = gameState.surgicalTools ? 1.15 : 1.65;
    const radius = gameState.surgicalTools ? 32 : 22;

    this.targetX = 160 + Math.sin(t * speed) * 85 + Math.cos(t * 2.1) * 20;
    this.targetY = 110 + Math.cos(t * speed * 1.3) * 58;

    const dist = Math.hypot(this.mouseX - this.targetX, this.mouseY - this.targetY);
    const inside = dist <= radius;

    if (inside) {
      this.progress = Math.min(100, this.progress + 0.45);
    } else {
      this.progress = Math.max(0, this.progress - 0.18);
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#090d0e';
    ctx.fillRect(0, 0, 320, 220);

    // Surgical grid
    ctx.strokeStyle = '#182428';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 320; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 220); ctx.stroke();
    }
    for (let y = 0; y <= 220; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(320, y); ctx.stroke();
    }

    // Target ring
    ctx.strokeStyle = inside ? '#58b970' : '#e6a23c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(this.targetX, this.targetY, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Cursor dot
    ctx.fillStyle = inside ? '#58b970' : '#d94444';
    ctx.beginPath();
    ctx.arc(this.mouseX, this.mouseY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Progress bar
    ctx.fillStyle = '#1c2426';
    ctx.fillRect(20, 196, 280, 12);
    ctx.fillStyle = '#58b970';
    ctx.fillRect(20, 196, (this.progress / 100) * 280, 12);

    if (this.progress >= 100) {
      this.active = false;
      cancelAnimationFrame(this.rafId);
      sound.pickup();
      gameState.researchFavor += 1;
      this.stageGame.classList.add('hidden');
      this.stageWheel.classList.remove('hidden');
    }
  }

  spinWheel() {
    this.btnSpin.disabled = true;
    sound.registerBeep();
    const pick = WHEEL_REWARDS[Math.floor(Math.random() * WHEEL_REWARDS.length)];
    const msg = pick.apply();
    this.wheelResult.textContent = `${pick.label} — ${msg}`;
    this.onComplete(msg);
  }
}
