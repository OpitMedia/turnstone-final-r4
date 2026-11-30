export class Audio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      this.enabled = false;
    }
  }

  play(freq, duration, type = 'sine', gain = 0.15) {
    if (!this.enabled || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  mine() { this.play(220, 0.08, 'square', 0.08); }
  place() { this.play(330, 0.1, 'sine', 0.1); }
  collect() { this.play(523, 0.15, 'sine', 0.12); this.play(659, 0.2, 'sine', 0.1); }
  gravity() { this.play(110, 0.4, 'sawtooth', 0.12); this.play(220, 0.3, 'sine', 0.08); }
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.play(f, 0.3, 'sine', 0.12), i * 120)); }
  lose() { this.play(220, 0.5, 'sawtooth', 0.15); this.play(110, 0.6, 'sawtooth', 0.12); }
}