// Gobble Getaway — all sound is synthesized with WebAudio, no audio files.
// One job: sound effects and the little autumn music loop.
export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  /** Created lazily on the first user gesture, so browsers allow it. */
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return true;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
    this.musicGain = this.context.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  /** A short oscillator blip with a pitch slide. */
  blip({ type = 'sine', from = 440, to = 440, seconds = 0.12, volume = 0.3, when = 0 }) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  /** Filtered noise burst (whoosh, sizzle, thud). */
  noise({ seconds = 0.2, volume = 0.25, frequency = 1200, when = 0 }) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t0);
  }

  gobble() {
    // Two quick descending clucks, the turkey's own voice.
    this.blip({ type: 'square', from: 320, to: 180, seconds: 0.09, volume: 0.16 });
    this.blip({ type: 'square', from: 260, to: 140, seconds: 0.11, volume: 0.16, when: 0.1 });
  }

  pickup(golden = false) {
    this.blip({ type: 'sine', from: golden ? 880 : 660, to: golden ? 1320 : 990, seconds: 0.12, volume: 0.22 });
    if (golden) this.blip({ type: 'sine', from: 1320, to: 1760, seconds: 0.14, volume: 0.18, when: 0.09 });
  }

  alert() {
    // The farmer spots the turkey: two-note sting.
    this.blip({ type: 'sawtooth', from: 220, to: 220, seconds: 0.14, volume: 0.2 });
    this.blip({ type: 'sawtooth', from: 330, to: 330, seconds: 0.2, volume: 0.22, when: 0.13 });
  }

  knifeThrow() {
    this.noise({ seconds: 0.22, volume: 0.2, frequency: 2600 });
  }

  knifeClatter() {
    this.noise({ seconds: 0.08, volume: 0.22, frequency: 3400 });
    this.blip({ type: 'triangle', from: 1400, to: 900, seconds: 0.07, volume: 0.14, when: 0.02 });
  }

  hurt() {
    this.blip({ type: 'sawtooth', from: 180, to: 60, seconds: 0.28, volume: 0.3 });
    this.noise({ seconds: 0.16, volume: 0.24, frequency: 300 });
  }

  sizzle() {
    this.noise({ seconds: 0.5, volume: 0.14, frequency: 5200 });
  }

  stageClear() {
    [523, 659, 784].forEach((freq, i) => {
      this.blip({ type: 'triangle', from: freq, to: freq, seconds: 0.16, volume: 0.2, when: i * 0.11 });
    });
  }

  escaped() {
    // Little fanfare: rising arpeggio, then a held chord.
    [523, 659, 784, 1047].forEach((freq, i) => {
      this.blip({ type: 'triangle', from: freq, to: freq, seconds: 0.22, volume: 0.22, when: i * 0.13 });
    });
    this.blip({ type: 'triangle', from: 1319, to: 1319, seconds: 0.6, volume: 0.2, when: 0.55 });
  }

  caught() {
    [392, 330, 262, 196].forEach((freq, i) => {
      this.blip({ type: 'sawtooth', from: freq, to: freq, seconds: 0.3, volume: 0.16, when: i * 0.22 });
    });
  }

  click() {
    this.blip({ type: 'sine', from: 700, to: 500, seconds: 0.06, volume: 0.18 });
  }

  // --- Music: a slow, jaunty 8-step loop, triangle lead over a soft bass. ---
  startMusic() {
    if (!this.context || this.musicTimer) return;
    const lead = [392, 440, 494, 523, 494, 440, 392, 330];
    const bass = [131, 131, 165, 196, 165, 131, 110, 98];
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.context) return;
      const step = this.musicStep % 8;
      const t0 = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'triangle';
      osc.frequency.value = lead[step];
      gain.gain.setValueAtTime(0.5, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t0);
      osc.stop(t0 + 0.45);
      const bassOsc = this.context.createOscillator();
      const bassGain = this.context.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.value = bass[step];
      bassGain.gain.setValueAtTime(0.7, t0);
      bassGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      bassOsc.connect(bassGain);
      bassGain.connect(this.musicGain);
      bassOsc.start(t0);
      bassOsc.stop(t0 + 0.48);
      this.musicStep += 1;
    }, 460);
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
