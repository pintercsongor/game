// Retro-arcade Web Audio synthesizer for Wizard of Wor 3D
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.beatStep = 0;
    this.beatTimer = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, endFreq, dur, type = 'square', gainVal = 0.08, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  noise(dur, gainVal = 0.1, filterFreq = 800, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  laser(isEnemy = false) {
    if (isEnemy) {
      this.tone(540, 140, 0.14, 'sawtooth', 0.055);
    } else {
      this.tone(1120, 210, 0.12, 'square', 0.065);
      this.tone(760, 180, 0.10, 'sawtooth', 0.04, 0.015);
    }
  }

  enemyDie(isBoss = false) {
    if (isBoss) {
      this.noise(0.55, 0.16, 1600);
      this.tone(420, 55, 0.5, 'sawtooth', 0.1);
      this.tone(680, 110, 0.35, 'square', 0.08, 0.08);
    } else {
      this.noise(0.22, 0.11, 1400);
      this.tone(360, 80, 0.19, 'sawtooth', 0.07);
    }
  }

  playerDie() {
    this.noise(0.45, 0.15, 1100);
    this.tone(480, 90, 0.42, 'sawtooth', 0.09);
    this.tone(300, 50, 0.55, 'square', 0.07, 0.12);
  }

  warp() {
    this.tone(240, 980, 0.16, 'sine', 0.07);
    this.tone(980, 320, 0.14, 'triangle', 0.05, 0.1);
  }

  teleport() {
    this.tone(180, 1400, 0.12, 'sawtooth', 0.05);
    this.tone(1400, 260, 0.16, 'sine', 0.05, 0.08);
  }

  dungeonStart() {
    const notes = [261.6, 329.6, 392.0, 523.2];
    notes.forEach((n, i) => this.tone(n, n, 0.14, 'square', 0.06, i * 0.09));
  }

  dungeonClear() {
    const notes = [392.0, 493.9, 587.3, 784.0, 659.3, 784.0];
    notes.forEach((n, i) => this.tone(n, n, 0.13, 'triangle', 0.075, i * 0.095));
  }

  worlukAlert() {
    for (let i = 0; i < 3; i++) {
      this.tone(620, 940, 0.11, 'square', 0.06, i * 0.16);
    }
  }

  wizardAlert() {
    this.tone(190, 130, 0.25, 'sawtooth', 0.07, 0);
    this.tone(285, 195, 0.25, 'sawtooth', 0.06, 0.14);
    this.tone(420, 180, 0.35, 'triangle', 0.07, 0.28);
  }

  // Iconic pulsing dungeon heartbeat that speeds up as tension rises
  updateBeat(dt, playing, enemiesLeft, isBoss) {
    if (!playing || this.muted || !this.ctx) return;
    const tempo = isBoss
      ? 0.22
      : Math.max(0.24, Math.min(0.62, 0.22 + enemiesLeft * 0.055));
    this.beatTimer -= dt;
    if (this.beatTimer <= 0) {
      this.beatTimer = tempo;
      const base = isBoss ? [98, 123, 92, 138] : [73, 82, 73, 92];
      const f = base[this.beatStep % base.length];
      this.tone(f, f * 0.92, 0.09, 'triangle', 0.055);
      this.beatStep++;
    }
  }
}

export const sound = new SoundEngine();
