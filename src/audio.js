const VOICE_CLIPS = {
  cust_enter: [
    'audio_recordings/mp3/cust_enter_01.mp3',
    'audio_recordings/mp3/cust_enter_02.mp3',
    'audio_recordings/mp3/cust_enter_03.mp3',
    'audio_recordings/mp3/cust_enter_04.mp3',
    'audio_recordings/mp3/cust_enter_05.mp3',
    'audio_recordings/mp3/cust_enter_06.mp3',
  ],
  cust_counter: [
    'audio_recordings/mp3/cust_counter_02.mp3',
  ],
  cust_leave: [
    'audio_recordings/mp3/cust_leave_01.mp3',
    'audio_recordings/mp3/cust_leave_03.mp3',
    'audio_recordings/mp3/cust_leave_04.mp3',
    'audio_recordings/mp3/cust_leave_05.mp3',
    'audio_recordings/mp3/cust_leave_06.mp3',
  ],
  cust_fight: [
    'audio_recordings/mp3/cust_fight_01.mp3',
    'audio_recordings/mp3/cust_fight_02.mp3',
    'audio_recordings/mp3/cust_fight_03.mp3',
  ],
  cust_panic: [
    'audio_recordings/mp3/cust_panic_01.mp3',
    'audio_recordings/mp3/cust_panic_02.mp3',
    'audio_recordings/mp3/cust_panic_03.mp3',
    'audio_recordings/mp3/cust_panic_04.mp3',
    'audio_recordings/mp3/cust_panic_05.mp3',
  ],
  cleaner_phone_yes: ['audio_recordings/mp3/cleaner_phone_yes.mp3'],
  cleaner_pickup: ['audio_recordings/mp3/cleaner_pickup.mp3'],
  cleaner_empty: ['audio_recordings/mp3/cleaner_empty.mp3'],
  mc_day1_peek: ['audio_recordings/mp3/mc_day1_peek.mp3'],
  day21_officials: ['audio_recordings/mp3/day21_officials.mp3'],
  cleaner_day25_death: ['audio_recordings/mp3/cleaner_day25_death.mp3'],
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.humNode = null;
    this.humGain = null;
    this.currentVoice = null;
  }

  ensure() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startAmbience() {
    // Buzzy 60Hz background drone disabled
    this.ensure();
  }

  tone(freq, duration = 0.12, type = 'sine', vol = 0.12, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  noise(duration = 0.2, vol = 0.18, filterFreq = 900) {
    const ctx = this.ensure();
    if (!ctx) return;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  doorChime() {
    this.tone(784, 0.25, 'triangle', 0.12, 0);
    this.tone(659, 0.35, 'triangle', 0.11, 0.16);
  }

  doorSlide() {
    this.noise(0.22, 0.08, 700);
  }

  doorCreak() {
    this.tone(175, 0.18, 'sawtooth', 0.05, 0);
    this.tone(145, 0.22, 'sawtooth', 0.04, 0.09);
  }

  doorLocked() {
    this.tone(160, 0.06, 'square', 0.08, 0);
    this.tone(120, 0.07, 'square', 0.07, 0.08);
  }

  phoneRing() {
    this.tone(440, 0.35, 'square', 0.06, 0);
    this.tone(480, 0.35, 'square', 0.06, 0.02);
  }

  tranqShot() {
    this.noise(0.14, 0.16, 2200);
    this.tone(520, 0.08, 'triangle', 0.08, 0);
  }

  shotgunBlast() {
    this.noise(0.45, 0.38, 650);
    this.tone(95, 0.25, 'sawtooth', 0.2, 0);
  }

  arShot() {
    this.noise(0.085, 0.24, 2400);
    this.tone(165, 0.06, 'sawtooth', 0.14, 0);
  }

  flamethrowerBurst() {
    const ctx = this.ensure();
    if (!ctx) return;
    const dur = 0.22;
    const sampleCount = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.sin((i / sampleCount) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * (0.55 + 0.45 * env);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    const now = ctx.currentTime;
    filter.frequency.setValueAtTime(380, now);
    filter.frequency.exponentialRampToValueAtTime(780, now + 0.09);
    filter.frequency.exponentialRampToValueAtTime(280, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.01, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    // Low-frequency flame rumble
    const osc = ctx.createOscillator();
    const oscFilter = ctx.createBiquadFilter();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(72, now);
    oscFilter.type = 'lowpass';
    oscFilter.frequency.value = 190;
    oscGain.gain.setValueAtTime(0.09, now);
    oscGain.gain.exponentialRampToValueAtTime(0.002, now + 0.2);
    osc.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  reload() {
    this.tone(240, 0.06, 'square', 0.06, 0);
    this.tone(360, 0.07, 'square', 0.07, 0.14);
  }

  registerBeep() {
    this.tone(1180, 0.09, 'square', 0.08, 0);
    this.tone(1480, 0.12, 'square', 0.07, 0.1);
  }

  serviceBell() {
    this.tone(1760, 0.18, 'sine', 0.12, 0);
    this.tone(2637, 0.25, 'sine', 0.08, 0.02);
  }

  monsterScreech() {
    this.tone(210, 0.4, 'sawtooth', 0.14, 0);
    this.tone(155, 0.45, 'sawtooth', 0.12, 0.08);
  }

  ventRattle() {
    this.noise(0.1, 0.14, 1800);
    this.tone(130, 0.08, 'square', 0.08, 0.05);
    this.noise(0.12, 0.16, 1600);
    this.tone(115, 0.1, 'square', 0.08, 0.35);
  }

  monsterArrival() {
    // Deep sub-bass drop + dissonant tritone screech + distorted burst
    this.tone(58, 0.75, 'sawtooth', 0.28, 0);
    this.tone(311, 0.5, 'sawtooth', 0.18, 0.02);
    this.tone(440, 0.45, 'square', 0.12, 0.04);
    this.noise(0.5, 0.3, 1400);
  }

  monsterDeath() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Guttural descending groan/shriek
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.65);
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.002, now + 0.68);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.68);

    // Wet collapse burst + heavy body thud
    this.noise(0.32, 0.26, 520);
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(65, now + 0.26);
    thud.frequency.exponentialRampToValueAtTime(28, now + 0.61);
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.setValueAtTime(0.26, now + 0.26);
    thudGain.gain.exponentialRampToValueAtTime(0.002, now + 0.61);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now + 0.26);
    thud.stop(now + 0.61);
  }

  playerHit() {
    this.noise(0.22, 0.26, 420);
    this.tone(110, 0.18, 'sawtooth', 0.14, 0);
  }

  glitchBurst() {
    this.noise(0.12, 0.15, 3400);
    this.tone(190, 0.09, 'square', 0.08, 0);
  }

  pickup() {
    this.tone(580, 0.08, 'sine', 0.08, 0);
    this.tone(760, 0.1, 'sine', 0.08, 0.07);
  }

  playVoice(category, chance = 1.0, vol = 0.28) {
    if (chance < 1.0 && Math.random() >= chance) return false;
    const list = VOICE_CLIPS[category];
    if (!list || list.length === 0) return false;
    if (this.currentVoice && !this.currentVoice.paused && !this.currentVoice.ended) {
      if (chance < 1.0) return false; // Don't talk over an active line for random chatter
      try { this.currentVoice.pause(); } catch {}
    }
    const src = list[Math.floor(Math.random() * list.length)];
    try {
      const a = new Audio(src);
      a.volume = vol;
      this.currentVoice = a;
      a.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }
}

export const sound = new SoundEngine();
