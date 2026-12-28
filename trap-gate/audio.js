// Retro 8-bit Web Audio SFX synthesizer (no external assets needed)
const RetroAudio = (() => {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone({ type = 'square', freq = 440, endFreq = null, duration = 0.1, gain = 0.08, delay = 0 }) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function noise(duration = 0.18, gain = 0.1) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;
    const bufferSize = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
    src.connect(g);
    g.connect(ac.destination);
    src.start();
  }

  return {
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      if (!muted) tone({ freq: 660, duration: 0.06, gain: 0.06 });
      return muted;
    },
    jump: () => {
      tone({ type: 'square', freq: 210, endFreq: 540, duration: 0.11, gain: 0.065 });
    },
    land: () => {
      tone({ type: 'triangle', freq: 140, endFreq: 70, duration: 0.05, gain: 0.06 });
    },
    death: () => {
      noise(0.16, 0.09);
      tone({ type: 'sawtooth', freq: 260, endFreq: 58, duration: 0.22, gain: 0.09 });
      tone({ type: 'square', freq: 160, endFreq: 42, duration: 0.26, gain: 0.07, delay: 0.05 });
    },
    trap: () => {
      tone({ type: 'square', freq: 520, endFreq: 210, duration: 0.07, gain: 0.06 });
    },
    crumble: () => {
      tone({ type: 'sawtooth', freq: 120, endFreq: 55, duration: 0.14, gain: 0.06 });
    },
    doorDodge: () => {
      tone({ type: 'square', freq: 440, endFreq: 720, duration: 0.06, gain: 0.055 });
      tone({ type: 'square', freq: 580, endFreq: 320, duration: 0.08, gain: 0.05, delay: 0.06 });
    },
    flip: () => {
      tone({ type: 'triangle', freq: 280, endFreq: 680, duration: 0.14, gain: 0.07 });
    },
    invert: () => {
      tone({ type: 'sawtooth', freq: 600, endFreq: 300, duration: 0.09, gain: 0.055 });
      tone({ type: 'sawtooth', freq: 300, endFreq: 600, duration: 0.09, gain: 0.055, delay: 0.08 });
    },
    reveal: () => {
      tone({ type: 'square', freq: 780, endFreq: 980, duration: 0.05, gain: 0.045 });
    },
    winLevel: () => {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        tone({ type: 'square', freq: n, duration: 0.11, gain: 0.065, delay: i * 0.08 });
      });
    },
    victory: () => {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        tone({
          type: 'square',
          freq: n,
          duration: i === notes.length - 1 ? 0.35 : 0.11,
          gain: 0.07,
          delay: i * 0.095,
        });
      });
    },
    select: () => {
      tone({ type: 'square', freq: 520, endFreq: 660, duration: 0.05, gain: 0.05 });
    },
  };
})();
