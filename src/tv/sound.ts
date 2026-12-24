// One mono recording, decoded once on opt-in. Offsets and lengths are in seconds.
const cues = {
  on: [0, 0.72],
  tick: [0.8, 0.09],
  press: [1.05, 0.16],
  tune: [1.4, 0.37],
  off: [1.99, 0.46],
} as const;
const roomStart = 2.5; // The last two seconds loop while the set is on.

// Fade interrupted sounds over a few milliseconds to avoid clicks at the cut.
function voice(ctx: AudioContext, buffer: AudioBuffer) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  source.connect(gain).connect(ctx.destination);
  return {
    source,
    stop() {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.003);
      source.stop(ctx.currentTime + 0.02);
    },
  };
}

export class Sound {
  private enabled = false;
  private running = false;
  private ctx?: AudioContext;
  private buffer?: AudioBuffer;
  private room?: ReturnType<typeof voice>;
  private effect?: ReturnType<typeof voice>;

  constructor(private onChange: (enabled: boolean) => void) {
    document.addEventListener("visibilitychange", this.sync);
  }

  toggle() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return;
      }
      void this.load(this.ctx);
    }
    this.enabled = !this.enabled;
    this.onChange(this.enabled);
    this.sync();
    if (this.enabled) {
      void this.ctx.resume().catch(() => {});
      this.play("press");
    }
  }

  private async load(ctx: AudioContext) {
    try {
      const response = await fetch("/sounds/tv.wav");
      if (!response.ok) throw new Error("TV audio unavailable");
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (ctx !== this.ctx) return;
      this.buffer = buffer;
      this.sync();
      this.play("press");
    } catch {
      if (ctx !== this.ctx) return;
      this.enabled = false;
      this.onChange(false);
      void ctx.close();
      this.ctx = undefined;
    }
  }

  setRunning(running: boolean) {
    this.running = running;
    this.sync();
  }

  private sync = () => {
    const { ctx, buffer } = this;
    if (!this.enabled || !this.running || document.hidden) {
      this.effect?.stop();
      this.room?.stop();
      this.room = undefined;
    } else if (ctx && buffer && !this.room) {
      this.room = voice(ctx, buffer);
      const { source } = this.room;
      source.loop = true;
      source.loopStart = roomStart;
      source.loopEnd = buffer.duration;
      source.start(0, roomStart);
    }
  };

  play(cue: keyof typeof cues) {
    const { ctx, buffer } = this;
    if (!this.enabled || document.hidden || !ctx || !buffer) return;
    if (!this.running && cue !== "off") return;
    // A fast pass across a list shouldn't chatter or cut a channel change short.
    if (cue === "tick" && this.effect) return;

    this.effect?.stop();
    this.effect = voice(ctx, buffer);
    const { source } = this.effect;
    if (cue === "tick" || cue === "tune") source.playbackRate.value = 0.96 + Math.random() * 0.08;
    source.onended = () => {
      if (this.effect?.source === source) this.effect = undefined;
    };
    source.start(0, ...cues[cue]);
  }

  dispose() {
    document.removeEventListener("visibilitychange", this.sync);
    void this.ctx?.close();
    this.ctx = undefined;
  }
}
