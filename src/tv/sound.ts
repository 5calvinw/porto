// Synthesised television noises. Silent until the visitor turns sound on.

export class Sound {
  on = false;
  private ctx?: AudioContext;
  private hum?: GainNode;
  private noise?: AudioBuffer;

  toggle(running: boolean) {
    this.on = !this.on;
    if (this.on) this.start();
    this.setRunning(running);
    if (this.on) this.burst(0.12);
    return this.on;
  }

  /** The faint mains hum while the set is on. */
  setRunning(running: boolean) {
    if (!this.ctx || !this.hum) return;
    this.hum.gain.setTargetAtTime(this.on && running ? 0.012 : 0, this.ctx.currentTime, 0.08);
  }

  burst(seconds: number) {
    this.play(seconds, 0.05, 2600);
  }

  click() {
    this.play(0.025, 0.22, 900);
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = undefined;
  }

  private start() {
    if (this.ctx) return void this.ctx.resume();
    const ctx = (this.ctx = new AudioContext());
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.hum = ctx.createGain();
    this.hum.gain.value = 0;
    this.hum.connect(ctx.destination);
    for (const f of [60, 120, 180]) {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = f;
      o.connect(this.hum);
      o.start();
    }
  }

  private play(seconds: number, volume: number, frequency: number) {
    const { ctx, noise } = this;
    if (!this.on || !ctx || !noise) return;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 0.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(0, Math.random() * 0.5, seconds);
  }
}
