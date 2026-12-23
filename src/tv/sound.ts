// A recorded click and a faint hum. Silent until the visitor turns sound on.

export class Sound {
  on = false;
  private ctx?: AudioContext;
  private hum?: GainNode;
  private sample?: Promise<{ buffer: AudioBuffer; start: number }>;
  private lastClick = 0;

  toggle(running: boolean) {
    this.on = !this.on;
    if (this.on) this.start();
    this.setRunning(running);
    if (this.on) this.click();
    return this.on;
  }

  /** The mains hum while the set is on. */
  setRunning(running: boolean) {
    if (!this.ctx || !this.hum) return;
    this.hum.gain.setTargetAtTime(this.on && running ? 0.012 : 0, this.ctx.currentTime, 0.08);
  }

  click() {
    const { ctx, sample } = this;
    if (!this.on || !ctx || !sample) return;
    // One press can both push a button and change the channel: click once.
    const now = performance.now();
    if (now - this.lastClick < 60) return;
    this.lastClick = now;
    sample.then(
      ({ buffer, start }) => {
        if (ctx.state === "closed") return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = 2.2;
        source.connect(gain).connect(ctx.destination);
        source.start(0, start);
      },
      () => {},
    );
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = undefined;
  }

  private start() {
    if (this.ctx) return void this.ctx.resume();
    const ctx = (this.ctx = new AudioContext());
    this.sample = fetch("/sounds/click.mp3")
      .then((r) => r.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => ({ buffer, start: onset(buffer) }));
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
}

/** The recording opens with silence; starting there would make clicks feel late. */
function onset(buffer: AudioBuffer) {
  const data = buffer.getChannelData(0);
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const first = data.findIndex((v) => Math.abs(v) > peak * 0.05);
  return Math.max(0, first / buffer.sampleRate - 0.004);
}
