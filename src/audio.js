export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.bgmGain = null;

    this.muted = false;
    this.musicEnabled = true;

    // Sequencer state
    this.bgmPlaying = false;
    this.bgmBpm = 110;
    this.bgmSector = 1;
    this.bgmIntensity = 0; // 0 = menu/calm, 1 = normal, 2 = boss
    this.stepIndex = 0;
    this.nextStepTime = 0;
    this.schedulerId = null;

    // Boost hum state
    this.boostOsc = null;
    this.boostGain = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.95;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1.0;
      this.sfxGain.connect(this.masterGain);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.musicEnabled ? 0.44 : 0;
      this.bgmGain.connect(this.masterGain);

      this.createNoiseBuffer();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  createNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.6);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.95, this.ctx.currentTime, 0.02);
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(enabled ? 0.44 : 0, this.ctx.currentTime, 0.05);
    }
  }

  setPaused(paused) {
    this.bgmPaused = paused;
    if (!paused && this.ctx) {
      this.ensureContext();
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }
  }

  /* ================= DYNAMIC SYNTHWAVE BGM ================= */
  startMusic(sectorId = 1, bpm = 108, intensity = 1) {
    const ac = this.ensureContext();
    if (!ac) return;
    this.bgmSector = sectorId;
    this.bgmBpm = bpm;
    this.bgmIntensity = intensity;
    this.bgmPaused = false;

    if (this.bgmPlaying) {
      if (this.nextStepTime < ac.currentTime) {
        this.nextStepTime = ac.currentTime + 0.05;
      }
      return;
    }
    this.bgmPlaying = true;
    this.stepIndex = 0;
    this.nextStepTime = ac.currentTime + 0.06;

    this.schedulerId = window.setInterval(() => this._scheduleMusic(), 35);
  }

  updateMusicMood(sectorId, bpm, intensity = 1) {
    this.bgmSector = sectorId;
    this.bgmBpm = bpm;
    this.bgmIntensity = intensity;
  }

  stopMusic() {
    this.bgmPlaying = false;
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  _scheduleMusic() {
    if (!this.bgmPlaying || this.bgmPaused || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    // Prevent catch-up freeze or silent stall after tab backgrounding or async AudioContext resume
    if (this.nextStepTime < now - 0.12) {
      this.nextStepTime = now + 0.03;
    }
    const lookahead = 0.14;
    const stepDur = 60 / this.bgmBpm / 4; // 16th notes

    while (this.nextStepTime < now + lookahead) {
      if (!this.muted && this.musicEnabled) {
        this._triggerBgmStep(this.stepIndex, this.nextStepTime, stepDur);
      }
      this.nextStepTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 64;
    }
  }

  _triggerBgmStep(step, t, stepDur) {
    const ac = this.ctx;
    const bar = Math.floor(step / 16);
    const inBar = step % 16;

    // Chord roots (Hz) per sector (A minor / D minor / C# minor / E phrygian boss)
    const progressions = {
      1: [55.0, 55.0, 43.65, 49.0],       // A1 - A1 - F1 - G1 (deep space drift)
      2: [65.41, 58.27, 51.91, 58.27],    // C2 - Bb1 - Ab1 - Bb1
      3: [73.42, 65.41, 58.27, 65.41],    // D2 - C2 - Bb1 - C2
      4: [61.74, 65.41, 73.42, 65.41]     // B1 - C2 - D2 - C2 (intense boss)
    };
    const secKey = this.bgmIntensity >= 2 ? 4 : Math.min(4, Math.max(1, ((this.bgmSector - 1) % 4) + 1));
    const root = progressions[secKey][bar];

    // 1. Driving 16th/8th Synthwave Bass
    const playBass = this.bgmIntensity >= 2 ? (inBar % 2 === 0 || inBar === 15) : inBar % 2 === 0;
    if (playBass) {
      const osc = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      const gain = ac.createGain();

      osc.type = "sawtooth";
      const octaveBoost = (inBar === 6 || inBar === 14) ? 2 : 1;
      osc.frequency.setValueAtTime(root * octaveBoost, t);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(this.bgmIntensity >= 2 ? 680 : 460, t);
      filter.frequency.exponentialRampToValueAtTime(140, t + stepDur * 1.7);

      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.8);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(t);
      osc.stop(t + stepDur * 1.85);
    }

    // 2. Kick on 0, 4, 8, 12
    if (inBar % 4 === 0 && this.bgmIntensity >= 1) {
      const kick = ac.createOscillator();
      const kg = ac.createGain();
      kick.type = "sine";
      kick.frequency.setValueAtTime(125, t);
      kick.frequency.exponentialRampToValueAtTime(36, t + 0.11);
      kg.gain.setValueAtTime(0.32, t);
      kg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      kick.connect(kg);
      kg.connect(this.bgmGain);
      kick.start(t);
      kick.stop(t + 0.14);
    }

    // 3. Soft snare/hat pulse
    if (this.noiseBuffer && this.bgmIntensity >= 1 && (inBar === 4 || inBar === 12)) {
      const src = ac.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ac.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1800;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.bgmGain);
      src.start(t);
      src.stop(t + 0.09);
    }

    // 4. Shimmering retro arpeggio (escalates in higher sectors/boss)
    const arpPattern = this.bgmIntensity >= 2
      ? [4, 6, 7, 8, 12, 8, 7, 6]
      : [4, 6, 8, 6, 4, 7, 8, 7];
    if (inBar % 2 === 0 && (this.bgmSector >= 2 || inBar % 4 === 0 || this.bgmIntensity >= 2)) {
      const mult = arpPattern[(inBar / 2) % arpPattern.length];
      const freq = root * (mult * 0.5) * 2;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = this.bgmIntensity >= 2 ? "square" : "triangle";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(this.bgmIntensity >= 2 ? 0.065 : 0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.6);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(t);
      osc.stop(t + stepDur * 1.7);
    }
  }

  /* ================= CONTINUOUS BOOST HUM ================= */
  setBoostActive(active) {
    if (this.muted || !this.ctx) {
      if (this.boostGain && this.ctx) {
        this.boostGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
      }
      return;
    }
    const ac = this.ctx;
    if (active) {
      if (!this.boostOsc) {
        this.boostOsc = ac.createOscillator();
        const filter = ac.createBiquadFilter();
        this.boostGain = ac.createGain();

        this.boostOsc.type = "sawtooth";
        this.boostOsc.frequency.value = 135;
        filter.type = "bandpass";
        filter.frequency.value = 420;
        filter.Q.value = 2.5;
        this.boostGain.gain.value = 0.0001;

        this.boostOsc.connect(filter);
        filter.connect(this.boostGain);
        this.boostGain.connect(this.sfxGain);
        this.boostOsc.start();
      }
      this.boostOsc.frequency.setTargetAtTime(175, ac.currentTime, 0.06);
      this.boostGain.gain.setTargetAtTime(0.045, ac.currentTime, 0.04);
    } else if (this.boostGain) {
      this.boostOsc.frequency.setTargetAtTime(110, ac.currentTime, 0.05);
      this.boostGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.04);
    }
  }

  /* ================= SFX ================= */
  playLaser(mode = "normal") {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = mode === "pierce" ? "sawtooth" : mode === "triple" ? "sawtooth" : "square";

    const startFreq = mode === "pierce" ? 1380 : mode === "triple" ? 1120 : 940;
    const endFreq = mode === "pierce" ? 280 : 190;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.075);

    gain.gain.setValueAtTime(mode === "pierce" ? 0.11 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.082);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.088);
  }

  playEnemyLaser() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.11);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.125);
  }

  playHit() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.045);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playReflect() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.1);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  // Step 1 of impact choreography: crisp metallic fracture crack right before freeze
  playHullCrack() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    if (this.noiseBuffer) {
      const src = ac.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(3200, now);
      bp.Q.value = 1.8;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.09);
    }

    const osc = ac.createOscillator();
    const g2 = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.075);
    g2.gain.setValueAtTime(0.16, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g2);
    g2.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  // Step 3 of impact choreography: deep burst when freeze ends & ship shatters
  playShipShatter(isFinal = false) {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    this.playExplosion(true);

    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(isFinal ? 220 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(isFinal ? 28 : 48, now + (isFinal ? 0.65 : 0.36));
    g.gain.setValueAtTime(isFinal ? 0.24 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isFinal ? 0.68 : 0.38));

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (isFinal ? 0.7 : 0.4));
  }

  // Step 4 of impact choreography: energy materialize chime
  playShipReform() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playShieldBreak() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.22);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playExplosion(large = false) {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac || !this.noiseBuffer) return;
    const now = ac.currentTime;
    const dur = large ? 0.4 : 0.18;

    const noise = ac.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(large ? 960 : 1550, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + dur);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(large ? 0.22 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    const sub = ac.createOscillator();
    const subGain = ac.createGain();
    sub.type = "triangle";
    sub.frequency.setValueAtTime(large ? 145 : 195, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + dur * 0.9);
    subGain.gain.setValueAtTime(large ? 0.22 : 0.09, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.92);

    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + dur);
  }

  playShard(comboLevel = 1) {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const base = 580 + Math.min(8, comboLevel) * 75;

    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.09);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playPowerup() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.05;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  playLaserWarning() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.18;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(760, t);
      osc.frequency.linearRampToValueAtTime(1020, t + 0.12);
      g.gain.setValueAtTime(0.065, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  playLaserBeam() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.35);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playSectorFanfare() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [330, 440, 554.37, 659.25];
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playBossWarning() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.28;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.linearRampToValueAtTime(340, t + 0.12);
      osc.frequency.linearRampToValueAtTime(160, t + 0.24);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.27);
    }
  }

  playVictoryFanfare() {
    if (this.muted) return;
    const ac = this.ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.1;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }
}
