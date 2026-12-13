// Synthesized WebAudio sound: no audio files, every tone is generated in code.
export class SoundEngine {
  constructor() {
    this.context = null;
    this.muted = false;
    this.musicTimer = null;
    this.noteIndex = 0;
  }

  ensureStarted() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      this.context = new AudioCtor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === "suspended") this.context.resume();
  }

  tone(frequency, seconds, type = "sine", volume = 0.16, slideTo = null, delay = 0) {
    if (this.muted) return;
    this.ensureStarted();
    if (!this.context) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  step() { this.tone(190 + Math.random() * 40, 0.07, "triangle", 0.045); }
  bump() { this.tone(95, 0.12, "square", 0.07, 70); }
  pickupStar() { this.tone(880, 0.16, "sine", 0.14); this.tone(1318, 0.22, "sine", 0.12, null, 0.07); }
  pickupKey() { [659, 880, 1174].forEach((f, i) => this.tone(f, 0.18, "triangle", 0.13, null, i * 0.07)); }
  unlockDoor() { this.tone(220, 0.3, "sawtooth", 0.06, 440); this.tone(523, 0.35, "triangle", 0.12, null, 0.12); }
  lockedDoor() { this.tone(160, 0.16, "square", 0.08, 120); }
  portal() { this.tone(420, 0.42, "sine", 0.14, 1240); }
  hurt() { this.tone(320, 0.28, "sawtooth", 0.13, 110); }
  dash() { this.tone(520, 0.16, "triangle", 0.08, 920); }
  flare() { [1046, 1568, 2093].forEach((f, i) => this.tone(f, 0.32, "sine", 0.13, f * 1.4, i * 0.05)); }
  relic() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.13, null, i * 0.08)); }
  heal() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.34, "sine", 0.11, null, i * 0.1)); }
  lever() { this.tone(180, 0.24, "square", 0.08, 90); this.tone(392, 0.3, "triangle", 0.12, null, 0.16); }
  banish() { this.tone(1244, 0.4, "sawtooth", 0.07, 220); this.tone(1865, 0.3, "sine", 0.1, 466, 0.06); }
  achievement() { [880, 1109, 1319].forEach((f, i) => this.tone(f, 0.24, "triangle", 0.1, null, i * 0.07)); }
  keeperHit() { this.tone(98, 0.42, "sawtooth", 0.14, 55); this.tone(740, 0.26, "sine", 0.1, 370, 0.05); }
  checkpoint() { this.tone(587, 0.2, "sine", 0.11); this.tone(880, 0.28, "sine", 0.1, null, 0.09); }
  winLevel() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.42, "triangle", 0.14, null, i * 0.11)); }
  loseRun() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.12, null, i * 0.14)); }

  startMusic() {
    if (this.musicTimer) return;
    const melody = [262, 330, 392, 330, 294, 349, 440, 349, 262, 330, 392, 523, 494, 440, 392, 330];
    this.musicTimer = window.setInterval(() => {
      if (!this.muted && this.context) {
        const note = melody[this.noteIndex % melody.length];
        this.tone(note, 0.55, "sine", 0.028);
        if (this.noteIndex % 4 === 0) this.tone(note / 2, 1.1, "triangle", 0.022);
      }
      this.noteIndex++;
    }, 460);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
