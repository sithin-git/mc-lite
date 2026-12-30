/**
 * Procedural Web Audio synthesizer for Minecraft-style SFX and ambient music.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxVolume = 0.65;
    this.musicVolume = 0.25;
    this.noiseBuffer = null;
    this.musicTimer = 4;
    this.chordIndex = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.noiseBuffer = this.createNoiseBuffer();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  createNoiseBuffer() {
    const len = this.ctx.sampleRate * 1.0;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  playTone(freq, endFreq, dur, type = "sine", vol = 0.2, delay = 0) {
    if (!this.ctx || this.sfxVolume <= 0) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol * this.sfxVolume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playNoise(filterFreq, q, dur, vol = 0.2, filterType = "bandpass", delay = 0) {
    if (!this.ctx || !this.noiseBuffer || this.sfxVolume <= 0) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.Q.setValueAtTime(q, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol * this.sfxVolume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  playStep(soundGroup = "stone") {
    const pitch = 0.9 + Math.random() * 0.2;
    switch (soundGroup) {
      case "grass":
      case "leaves":
        this.playNoise(1400 * pitch, 1.2, 0.09, 0.16);
        break;
      case "sand":
      case "snow":
        this.playNoise(2200 * pitch, 0.8, 0.08, 0.14);
        break;
      case "wood":
        this.playTone(170 * pitch, 95, 0.07, "triangle", 0.18);
        this.playNoise(650 * pitch, 1.5, 0.06, 0.1);
        break;
      case "water":
        this.playNoise(750 * pitch, 1.4, 0.15, 0.16);
        break;
      default:
        this.playTone(130 * pitch, 70, 0.06, "triangle", 0.16);
        this.playNoise(900 * pitch, 2.0, 0.05, 0.12);
    }
  }

  playBlock(action, soundGroup = "stone") {
    const pitch = 0.88 + Math.random() * 0.24;
    if (action === "hit") {
      this.playTone(soundGroup === "wood" ? 210 * pitch : 150 * pitch, 80, 0.05, "square", 0.08);
      this.playNoise(1100 * pitch, 1.6, 0.04, 0.09);
      return;
    }
    if (soundGroup === "glass" && action === "break") {
      this.playTone(1800 * pitch, 1100, 0.12, "triangle", 0.22);
      this.playNoise(3600, 1.2, 0.16, 0.25, "highpass");
      return;
    }
    if (soundGroup === "wood") {
      this.playTone(230 * pitch, 110, 0.11, "triangle", 0.26);
      this.playNoise(800 * pitch, 1.4, 0.1, 0.16);
    } else if (soundGroup === "grass" || soundGroup === "leaves" || soundGroup === "sand") {
      this.playNoise(1500 * pitch, 1.0, 0.14, 0.24);
      this.playTone(120 * pitch, 65, 0.09, "sine", 0.12);
    } else {
      this.playTone(145 * pitch, 60, 0.11, "triangle", 0.24);
      this.playNoise(950 * pitch, 1.5, 0.12, 0.2);
    }
  }

  play(name) {
    if (!this.ctx || this.sfxVolume <= 0) return;
    switch (name) {
      case "pickup":
        this.playTone(580 + Math.random() * 140, 1150, 0.09, "sine", 0.18);
        break;
      case "click":
        this.playTone(460, 320, 0.05, "square", 0.1);
        break;
      case "eat":
        this.playNoise(1400, 1.2, 0.08, 0.2);
        this.playNoise(1100, 1.2, 0.08, 0.18, "bandpass", 0.11);
        break;
      case "hurt":
        this.playTone(185, 75, 0.18, "sawtooth", 0.26);
        this.playNoise(550, 1.0, 0.12, 0.22);
        break;
      case "hit":
        this.playTone(220, 95, 0.1, "triangle", 0.22);
        this.playNoise(900, 1.4, 0.08, 0.18);
        break;
      case "toolBreak":
        this.playTone(400, 110, 0.16, "sawtooth", 0.24);
        this.playNoise(2200, 1.2, 0.14, 0.25);
        break;
      case "bow":
        this.playTone(420, 140, 0.14, "triangle", 0.2);
        break;
      case "arrowHit":
        this.playTone(320, 190, 0.06, "triangle", 0.15);
        break;
      case "explode":
        this.playTone(110, 28, 0.65, "sawtooth", 0.45);
        this.playNoise(320, 0.7, 0.75, 0.55, "lowpass");
        break;
      case "fuse":
        this.playNoise(2800, 1.4, 0.45, 0.16, "bandpass");
        break;
      case "creeper":
        this.playNoise(3200, 2.2, 0.65, 0.25, "bandpass");
        break;
      case "oink":
        this.playTone(280, 360, 0.12, "sawtooth", 0.12);
        this.playTone(290, 240, 0.12, "sawtooth", 0.12, 0.14);
        break;
      case "moo":
        this.playTone(135, 108, 0.45, "sawtooth", 0.14);
        break;
      case "splash":
        this.playNoise(900, 0.9, 0.28, 0.24);
        break;
      case "xp":
        this.playTone(620 + Math.random() * 260, 1280, 0.08, "sine", 0.16);
        break;
      case "teleport":
        this.playTone(900, 180, 0.25, "sawtooth", 0.2);
        this.playTone(300, 740, 0.22, "sine", 0.16, 0.05);
        break;
      case "cluck":
        this.playTone(480, 340, 0.06, "triangle", 0.12);
        this.playTone(520, 380, 0.06, "triangle", 0.12, 0.08);
        break;
    }
  }

  updateMusic(dt) {
    if (!this.ctx || this.musicVolume <= 0) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 9 + Math.random() * 8;

    // Gentle C418-inspired ambient piano/pad phrases
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
    ];
    const chord = chords[this.chordIndex % chords.length];
    this.chordIndex++;

    chord.forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.45;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.06 * this.musicVolume, t + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 4.8);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 5.0);
    });
  }
}
