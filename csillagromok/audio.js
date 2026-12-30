// Procedural Web Audio API sound engine for Csillagromok
class SpaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.thrusterGain = null;
    this.thrusterOsc = null;
    this.beamGain = null;
    this.beamOsc = null;
    this.shieldGain = null;
    this.shieldOsc = null;
    this.lastBeepTime = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.42;
    this.master.connect(this.ctx.destination);

    // Continuous thruster hum (low filtered sawtooth)
    const thrusterFilter = this.ctx.createBiquadFilter();
    thrusterFilter.type = 'lowpass';
    thrusterFilter.frequency.value = 180;
    this.thrusterGain = this.ctx.createGain();
    this.thrusterGain.gain.value = 0;
    this.thrusterOsc = this.ctx.createOscillator();
    this.thrusterOsc.type = 'sawtooth';
    this.thrusterOsc.frequency.value = 54;
    this.thrusterOsc.connect(thrusterFilter);
    thrusterFilter.connect(this.thrusterGain);
    this.thrusterGain.connect(this.master);
    this.thrusterOsc.start();

    // Continuous salvage beam hum
    const beamFilter = this.ctx.createBiquadFilter();
    beamFilter.type = 'bandpass';
    beamFilter.frequency.value = 520;
    beamFilter.Q.value = 3;
    this.beamGain = this.ctx.createGain();
    this.beamGain.gain.value = 0;
    this.beamOsc = this.ctx.createOscillator();
    this.beamOsc.type = 'triangle';
    this.beamOsc.frequency.value = 260;
    this.beamOsc.connect(beamFilter);
    beamFilter.connect(this.beamGain);
    this.beamGain.connect(this.master);
    this.beamOsc.start();

    // Continuous shield hum
    this.shieldGain = this.ctx.createGain();
    this.shieldGain.gain.value = 0;
    this.shieldOsc = this.ctx.createOscillator();
    this.shieldOsc.type = 'sine';
    this.shieldOsc.frequency.value = 132;
    this.shieldOsc.connect(this.shieldGain);
    this.shieldGain.connect(this.master);
    this.shieldOsc.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  updateLoops(thrustLevel, boosting, beaming, shielding) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;

    const targetThrust = thrustLevel > 0 ? (boosting ? 0.22 : 0.11) : 0;
    this.thrusterGain.gain.setTargetAtTime(targetThrust, t, 0.06);
    this.thrusterOsc.frequency.setTargetAtTime(boosting ? 88 : 54, t, 0.08);

    this.beamGain.gain.setTargetAtTime(beaming ? 0.12 : 0, t, 0.05);
    if (beaming) {
      this.beamOsc.frequency.setTargetAtTime(240 + Math.sin(t * 24) * 35, t, 0.04);
    }

    this.shieldGain.gain.setTargetAtTime(shielding ? 0.07 : 0, t, 0.06);
  }

  silenceLoops() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.thrusterGain.gain.setTargetAtTime(0, t, 0.05);
    this.beamGain.gain.setTargetAtTime(0, t, 0.05);
    this.shieldGain.gain.setTargetAtTime(0, t, 0.05);
  }

  playImpact(intensity = 0.7) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const gain = Math.min(0.45, 0.14 + intensity * 0.28);

    // Low metallic thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.22);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420 + intensity * 300, t);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.27);
  }

  playShieldHit() {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.18);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  playPickup(kind = 'scrap') {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = kind === 'o2' ? 660 : kind === 'fuel' ? 520 : 587;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.11);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playRepair() {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      g.gain.setValueAtTime(0.13, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.22);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.24);
    });
  }

  playUpgrade() {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.05);
      g.gain.setValueAtTime(0.14, t + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.25);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.26);
    });
  }

  playWarning(urgent = false) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - this.lastBeepTime < (urgent ? 650 : 1200)) return;
    this.lastBeepTime = now;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 880 : 620, t);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playDroneDestroy() {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.3);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.34);
  }

  playToggle(on) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(on ? 520 : 320, t);
    osc.frequency.exponentialRampToValueAtTime(on ? 720 : 210, t + 0.06);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.09);
  }
}

window.SpaceAudio = SpaceAudio;
