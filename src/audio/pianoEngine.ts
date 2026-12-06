import { SplendidGrandPiano } from 'smplr';

export type AudioEngineStatus = 'idle' | 'loading' | 'ready' | 'fallback';

type StatusListener = (status: AudioEngineStatus) => void;

class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private piano: SplendidGrandPiano | null = null;
  private status: AudioEngineStatus = 'idle';
  private listeners = new Set<StatusListener>();
  private activeStopHandles = new Map<number, (immediate?: boolean) => void>();
  private demoStopHandles: Array<(immediate?: boolean) => void> = [];
  private demoTimeouts: number[] = [];
  private initPromise: Promise<void> | null = null;

  public getStatus(): AudioEngineStatus {
    return this.status;
  }

  public subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.status);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setStatus(next: AudioEngineStatus) {
    this.status = next;
    this.listeners.forEach((fn) => fn(next));
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.masterGain) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(1, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  /** Lazily initialize real Salamander Grand Piano samples via smplr */
  public async init(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.status === 'ready') return;
    if (this.initPromise) return this.initPromise;

    this.setStatus('loading');
    this.initPromise = (async () => {
      try {
        const piano = new SplendidGrandPiano(ctx, {
          destination: this.masterGain ?? ctx.destination,
          decayTime: 0.25,
          volume: 100,
        });
        await piano.load;
        this.piano = piano;
        this.setStatus('ready');
      } catch {
        // Offline or CDN blocked — cleanly stay on warm Web Audio synth fallback
        this.piano = null;
        this.setStatus('fallback');
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  /** Warm Web Audio fallback synth used instantaneously before samples finish loading */
  private playFallbackNote(
    midi: number,
    velocity = 92,
    durationSec?: number
  ): (immediate?: boolean) => void {
    const ctx = this.ensureContext();
    if (!ctx) return () => {};

    const now = ctx.currentTime;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const gainLevel = Math.max(0.05, Math.min(0.28, (velocity / 127) * 0.24));

    const master = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4800, freq * 6), now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(400, freq * 1.8),
      now + 1.4
    );

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.22, now);
    osc2Gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(gainLevel, now + 0.008);
    master.gain.exponentialRampToValueAtTime(gainLevel * 0.45, now + 0.35);
    master.gain.exponentialRampToValueAtTime(
      0.0008,
      now + (durationSec ?? 2.6)
    );

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(master);
    master.connect(this.masterGain ?? ctx.destination);

    osc1.start(now);
    osc2.start(now);

    const autoStopTime = now + (durationSec ?? 2.8);
    osc1.stop(autoStopTime);
    osc2.stop(autoStopTime);

    let stopped = false;
    return (immediate = false) => {
      if (stopped) return;
      stopped = true;
      try {
        const t = ctx.currentTime;
        const releaseSec = immediate ? 0.008 : 0.12;
        master.gain.cancelScheduledValues(t);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
        master.gain.exponentialRampToValueAtTime(0.0001, t + releaseSec);
        osc1.stop(t + releaseSec + 0.005);
        osc2.stop(t + releaseSec + 0.005);
      } catch {
        // Already stopped
      }
    };
  }

  public noteOn(midi: number, velocity = 96) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.status === 'idle') {
      void this.init();
    }

    // Release any previous overlapping instance of the same note
    const prevStop = this.activeStopHandles.get(midi);
    if (prevStop) {
      prevStop();
      this.activeStopHandles.delete(midi);
    }

    if (this.piano && this.status === 'ready') {
      const stopFn = this.piano.start({
        note: midi,
        velocity: Math.max(20, Math.min(127, velocity)),
      });
      this.activeStopHandles.set(midi, () => stopFn());
    } else {
      const stopFn = this.playFallbackNote(midi, velocity);
      this.activeStopHandles.set(midi, stopFn);
    }
  }

  public noteOff(midi: number) {
    const stopFn = this.activeStopHandles.get(midi);
    if (stopFn) {
      stopFn();
      this.activeStopHandles.delete(midi);
    }
  }

  public stopDemo(sharp = true) {
    this.demoTimeouts.forEach((id) => window.clearTimeout(id));
    this.demoTimeouts = [];
    this.demoStopHandles.forEach((fn) => {
      try {
        fn(sharp);
      } catch {
        // Ignore already-stopped handles
      }
    });
    this.demoStopHandles = [];
  }

  /**
   * Immediately sharp-cut ALL sounding piano notes and acoustic tails (~10ms anti-click gate)
   * so switching to the previous/next chord leaves zero harmonic bleed.
   */
  public sharpCut(): number {
    const ctx = this.ensureContext();
    this.stopDemo(true);
    this.activeStopHandles.forEach((fn) => {
      try {
        fn(true);
      } catch {
        // Ignore already-stopped handles
      }
    });
    this.activeStopHandles.clear();

    if (this.piano) {
      try {
        this.piano.stop();
      } catch {
        // Ignore stop errors
      }
    }

    if (ctx && this.masterGain) {
      const now = ctx.currentTime;
      const g = this.masterGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      // Ultra-fast 8ms anti-click sharp mute, then cleanly re-open at 14ms for the next chord
      g.linearRampToValueAtTime(0.0001, now + 0.008);
      g.setValueAtTime(0.0001, now + 0.012);
      g.linearRampToValueAtTime(1, now + 0.016);
      return 0.016;
    }

    return 0;
  }

  public stopAll() {
    this.sharpCut();
  }

  /** Play a demonstration of the target voicing (rolled block or gentle arpeggio), sharp-cutting any previous sound tail first */
  public playChordDemo(
    midiNotes: number[],
    mode: 'block' | 'arpeggio' = 'block',
    bassMidi?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx || midiNotes.length === 0) return;

    // Sharp-cut any lingering audio tail before starting the new chord
    const startOffsetSec = this.sharpCut();

    if (this.status === 'idle') {
      void this.init();
    }

    const sorted = [...midiNotes].sort((a, b) => a - b);
    const hasBass =
      bassMidi !== undefined && !sorted.includes(bassMidi) && bassMidi >= 24;
    const allNotes = hasBass ? [bassMidi, ...sorted] : sorted;
    const stepMs = mode === 'arpeggio' ? 115 : 24;
    const holdSec = mode === 'arpeggio' ? 1.55 : 1.45;
    const baseTime = ctx.currentTime + startOffsetSec;

    allNotes.forEach((midi, idx) => {
      const isBass = hasBass && idx === 0;
      const delaySec = (idx * stepMs) / 1000;
      const vel = isBass ? 78 : idx === 0 ? 86 : 82;

      if (this.piano && this.status === 'ready') {
        const stopFn = this.piano.start({
          note: midi,
          velocity: vel,
          time: baseTime + delaySec,
          duration: isBass ? holdSec + 0.25 : holdSec,
          decayTime: 0.01,
        });
        this.demoStopHandles.push(() => stopFn());
      } else {
        const timeoutId = window.setTimeout(
          () => {
            const stopFn = this.playFallbackNote(
              midi,
              vel,
              isBass ? holdSec + 0.25 : holdSec
            );
            this.demoStopHandles.push(stopFn);
          },
          Math.round(startOffsetSec * 1000) + idx * stepMs
        );
        this.demoTimeouts.push(timeoutId);
      }
    });
  }

  /**
   * Play a single timed groove note (used by Rock Rhythm Style Engine) and track its stop handle
   * so `sharpCut()` / `stopDemo()` immediately silences any active groove cleanly.
   */
  public playGrooveNotes(
    midiNotes: number[],
    velocity = 86,
    durationSec = 0.45
  ) {
    const ctx = this.ensureContext();
    if (!ctx || midiNotes.length === 0) return;

    if (this.status === 'idle') {
      void this.init();
    }

    const now = ctx.currentTime;
    const vel = Math.max(25, Math.min(127, Math.round(velocity)));

    for (const midi of midiNotes) {
      if (this.piano && this.status === 'ready') {
        const stopFn = this.piano.start({
          note: midi,
          velocity: vel,
          time: now,
          duration: durationSec,
          decayTime: 0.08,
        });
        this.demoStopHandles.push(() => stopFn());
      } else {
        const stopFn = this.playFallbackNote(midi, vel, durationSec);
        this.demoStopHandles.push(stopFn);
      }
    }
  }

  /** Crisp studio metronome click for Tempo Challenge */
  public playMetronomeClick(accent: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 760 : 520, now + 0.035);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(accent ? 0.24 : 0.14, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.055);
  }
}

export const pianoEngine = new PianoAudioEngine();
