import {
  ElectricPiano,
  Soundfont,
  SplendidGrandPiano,
} from 'smplr';

export type AudioEngineStatus = 'idle' | 'loading' | 'ready' | 'fallback';

export type PianoVoiceId =
  | 'grand'
  | 'bright-piano'
  | 'honkytonk'
  | 'rhodes'
  | 'wurlitzer'
  | 'cp80'
  | 'dx-fm'
  | 'harpsichord'
  | 'clavinet'
  | 'organ'
  | 'rock-organ'
  | 'vibraphone'
  | 'marimba'
  | 'strings'
  | 'warm-pad'
  | 'nylon-guitar';

export interface PianoVoiceSpec {
  id: PianoVoiceId;
  name: string;
  shortName: string;
  category: 'piano' | 'ep' | 'keys' | 'mallet' | 'ensemble';
  categoryLabel: string;
  description: string;
  engine: 'grand' | 'ep' | 'sf';
  instrumentName?: string;
}

export const PIANO_VOICES: PianoVoiceSpec[] = [
  {
    id: 'grand',
    name: 'Concert Grand',
    shortName: '平台鋼琴',
    category: 'piano',
    categoryLabel: '鋼琴',
    description: 'Salamander 真實平台鋼琴取樣',
    engine: 'grand',
  },
  {
    id: 'bright-piano',
    name: 'Bright Acoustic',
    shortName: '明亮鋼琴',
    category: 'piano',
    categoryLabel: '鋼琴',
    description: '清脆明亮，適合流行與搖滾伴奏',
    engine: 'sf',
    instrumentName: 'bright_acoustic_piano',
  },
  {
    id: 'honkytonk',
    name: 'Honky-Tonk',
    shortName: '酒吧鋼琴',
    category: 'piano',
    categoryLabel: '鋼琴',
    description: '經典雙弦微失諧復古酒館音色',
    engine: 'sf',
    instrumentName: 'honkytonk_piano',
  },
  {
    id: 'rhodes',
    name: 'Rhodes EP',
    shortName: 'Rhodes 電鋼',
    category: 'ep',
    categoryLabel: '電鋼琴',
    description: '溫暖圓潤爵士／Neo-Soul 電鋼琴',
    engine: 'sf',
    instrumentName: 'electric_piano_1',
  },
  {
    id: 'wurlitzer',
    name: 'Wurlitzer EP200',
    shortName: 'Wurlitzer',
    category: 'ep',
    categoryLabel: '電鋼琴',
    description: '經典簧片電鋼琴，帶點復古顆粒感',
    engine: 'ep',
    instrumentName: 'WurlitzerEP200',
  },
  {
    id: 'cp80',
    name: 'Yamaha CP-80',
    shortName: 'CP-80',
    category: 'ep',
    categoryLabel: '電鋼琴',
    description: '80 年代流行搖滾必備電原聲鋼琴',
    engine: 'ep',
    instrumentName: 'CP80',
  },
  {
    id: 'dx-fm',
    name: 'DX FM Piano',
    shortName: 'FM 電鋼',
    category: 'ep',
    categoryLabel: '電鋼琴',
    description: '晶瑩剔透 80s FM 抒情電鋼琴',
    engine: 'ep',
    instrumentName: 'TX81Z',
  },
  {
    id: 'organ',
    name: 'Jazz Drawbar Organ',
    shortName: '爵士管風琴',
    category: 'keys',
    categoryLabel: '鍵盤 / 風琴',
    description: 'Hammond 拉桿風琴，適合 Gospel 與爵士',
    engine: 'sf',
    instrumentName: 'drawbar_organ',
  },
  {
    id: 'rock-organ',
    name: 'Rock Organ',
    shortName: '搖滾風琴',
    category: 'keys',
    categoryLabel: '鍵盤 / 風琴',
    description: '厚實過載硬搖滾風琴音色',
    engine: 'sf',
    instrumentName: 'rock_organ',
  },
  {
    id: 'harpsichord',
    name: 'Harpsichord',
    shortName: '大鍵琴',
    category: 'keys',
    categoryLabel: '鍵盤 / 風琴',
    description: '巴洛克撥弦古鍵琴音色',
    engine: 'sf',
    instrumentName: 'harpsichord',
  },
  {
    id: 'clavinet',
    name: 'Funk Clavinet',
    shortName: '放克電鍵琴',
    category: 'keys',
    categoryLabel: '鍵盤 / 風琴',
    description: 'Stevie Wonder 風格彈性放克音色',
    engine: 'sf',
    instrumentName: 'clavinet',
  },
  {
    id: 'vibraphone',
    name: 'Jazz Vibraphone',
    shortName: '爵士鐵琴',
    category: 'mallet',
    categoryLabel: '擊樂',
    description: '細膩金屬延音，適合爵士和弦聲響',
    engine: 'sf',
    instrumentName: 'vibraphone',
  },
  {
    id: 'marimba',
    name: 'Acoustic Marimba',
    shortName: '木琴',
    category: 'mallet',
    categoryLabel: '擊樂',
    description: '溫潤木質敲擊聲響',
    engine: 'sf',
    instrumentName: 'marimba',
  },
  {
    id: 'strings',
    name: 'Concert Strings',
    shortName: '交響弦樂',
    category: 'ensemble',
    categoryLabel: '弦樂 / 鋪底',
    description: '寬廣弦樂合奏，檢查聲部和聲張力',
    engine: 'sf',
    instrumentName: 'string_ensemble_1',
  },
  {
    id: 'warm-pad',
    name: 'Analog Warm Pad',
    shortName: '溫暖合成墊',
    category: 'ensemble',
    categoryLabel: '弦樂 / 鋪底',
    description: '柔順類比氛圍鋪底，適合慢速和弦進行',
    engine: 'sf',
    instrumentName: 'pad_2_warm',
  },
  {
    id: 'nylon-guitar',
    name: 'Nylon Guitar',
    shortName: '尼龍吉他',
    category: 'ensemble',
    categoryLabel: '弦樂 / 鋪底',
    description: '古典尼龍弦吉他撥奏音色',
    engine: 'sf',
    instrumentName: 'acoustic_guitar_nylon',
  },
];

interface PlayableInstrument {
  start: (opts: {
    note: number;
    velocity?: number;
    time?: number;
    duration?: number;
    decayTime?: number;
  }) => () => void;
  stop: () => void;
}

type StatusListener = (status: AudioEngineStatus) => void;
type VoiceListener = (voiceId: PianoVoiceId, loadingVoiceId: PianoVoiceId | null) => void;

class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private analyser: AnalyserNode | null = null;
  private reverbMix = 0.16;

  private loadedVoices = new Map<PianoVoiceId, PlayableInstrument>();
  private loadingPromises = new Map<PianoVoiceId, Promise<void>>();
  private activeVoiceId: PianoVoiceId = 'grand';
  private loadingVoiceId: PianoVoiceId | null = null;

  private status: AudioEngineStatus = 'idle';
  private statusListeners = new Set<StatusListener>();
  private voiceListeners = new Set<VoiceListener>();

  private activeStopHandles = new Map<number, (immediate?: boolean) => void>();
  private sustainedNotes = new Set<number>();
  private sustainPedal = false;

  private demoStopHandles: Array<(immediate?: boolean) => void> = [];
  private demoTimeouts: number[] = [];

  public getStatus(): AudioEngineStatus {
    return this.status;
  }

  public getVoiceId(): PianoVoiceId {
    return this.activeVoiceId;
  }

  public getReverbMix(): number {
    return this.reverbMix;
  }

  public getSustain(): boolean {
    return this.sustainPedal;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public subscribe(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public subscribeVoice(listener: VoiceListener): () => void {
    this.voiceListeners.add(listener);
    listener(this.activeVoiceId, this.loadingVoiceId);
    return () => {
      this.voiceListeners.delete(listener);
    };
  }

  private setStatus(next: AudioEngineStatus) {
    this.status = next;
    this.statusListeners.forEach((fn) => fn(next));
  }

  private notifyVoice() {
    this.voiceListeners.forEach((fn) =>
      fn(this.activeVoiceId, this.loadingVoiceId)
    );
  }

  private buildImpulseResponse(ctx: AudioContext, seconds = 1.9, decay = 2.6): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.6;
      }
    }
    return impulse;
  }

  public ensureContext(): AudioContext | null {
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

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.setValueAtTime(1, this.ctx.currentTime);

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.setValueAtTime(this.reverbMix, this.ctx.currentTime);

      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = this.buildImpulseResponse(this.ctx);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.84;

      this.masterGain.connect(this.dryGain);
      this.dryGain.connect(this.ctx.destination);

      this.masterGain.connect(this.convolver);
      this.convolver.connect(this.wetGain);
      this.wetGain.connect(this.ctx.destination);

      this.masterGain.connect(this.analyser);
    }
    return this.ctx;
  }

  public setReverbMix(mix: number) {
    const clamped = Math.max(0, Math.min(0.65, mix));
    this.reverbMix = clamped;
    if (this.ctx && this.wetGain) {
      this.wetGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.03);
    }
  }

  public setSustain(active: boolean) {
    if (this.sustainPedal === active) return;
    this.sustainPedal = active;
    if (!active) {
      // Release every deferred note held only by the sustain pedal
      this.sustainedNotes.forEach((midi) => {
        const stopFn = this.activeStopHandles.get(midi);
        if (stopFn) {
          stopFn(false);
          this.activeStopHandles.delete(midi);
        }
      });
      this.sustainedNotes.clear();
    }
  }

  private getCurrentInstrument(): PlayableInstrument | null {
    return this.loadedVoices.get(this.activeVoiceId) ?? null;
  }

  /** Load a specific voice (lazy, cached by voiceId) */
  public async loadVoice(voiceId: PianoVoiceId): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.loadedVoices.has(voiceId)) {
      if (this.activeVoiceId === voiceId) {
        this.setStatus('ready');
      }
      return;
    }

    const existing = this.loadingPromises.get(voiceId);
    if (existing) return existing;

    const spec = PIANO_VOICES.find((v) => v.id === voiceId) ?? PIANO_VOICES[0];
    this.loadingVoiceId = voiceId;
    if (this.activeVoiceId === voiceId) {
      this.setStatus('loading');
    }
    this.notifyVoice();

    const dest = this.masterGain ?? ctx.destination;

    const promise = (async () => {
      try {
        let inst: PlayableInstrument;
        if (spec.engine === 'grand') {
          const grand = new SplendidGrandPiano(ctx, {
            destination: dest,
            decayTime: 0.25,
            volume: 100,
          });
          await grand.load;
          inst = grand as unknown as PlayableInstrument;
        } else if (spec.engine === 'ep') {
          const ep = new ElectricPiano(ctx, {
            instrument: spec.instrumentName ?? 'CP80',
            destination: dest,
            volume: 98,
          });
          await ep.load;
          inst = ep as unknown as PlayableInstrument;
        } else {
          const sf = new Soundfont(ctx, {
            instrument: spec.instrumentName ?? 'electric_piano_1',
            destination: dest,
            volume: 98,
          });
          await sf.load;
          inst = sf as unknown as PlayableInstrument;
        }

        this.loadedVoices.set(voiceId, inst);
        if (this.activeVoiceId === voiceId) {
          this.setStatus('ready');
        }
      } catch {
        if (this.activeVoiceId === voiceId) {
          this.setStatus('fallback');
        }
      } finally {
        this.loadingPromises.delete(voiceId);
        if (this.loadingVoiceId === voiceId) {
          this.loadingVoiceId = null;
        }
        this.notifyVoice();
      }
    })();

    this.loadingPromises.set(voiceId, promise);
    return promise;
  }

  public async setVoice(voiceId: PianoVoiceId): Promise<void> {
    if (this.activeVoiceId === voiceId && this.loadedVoices.has(voiceId)) {
      return;
    }
    this.activeVoiceId = voiceId;
    this.notifyVoice();
    if (this.loadedVoices.has(voiceId)) {
      this.setStatus('ready');
      return;
    }
    await this.loadVoice(voiceId);
  }

  /** Lazily initialize default Salamander Grand Piano samples via smplr */
  public async init(): Promise<void> {
    return this.loadVoice(this.activeVoiceId);
  }

  /** Warm Web Audio fallback synth tailored subtly to active voice category */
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
    const spec = PIANO_VOICES.find((v) => v.id === this.activeVoiceId);
    const cat = spec?.category ?? 'piano';

    const master = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      cat === 'ensemble' ? Math.min(2400, freq * 3.5) : Math.min(5200, freq * 6.5),
      now
    );
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(420, freq * 1.9),
      now + 1.4
    );

    const osc1 = ctx.createOscillator();
    osc1.type =
      cat === 'keys' ? 'sawtooth' : cat === 'ensemble' ? 'sawtooth' : 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = cat === 'ep' || cat === 'mallet' ? 'sine' : 'triangle';
    osc2.frequency.setValueAtTime(
      cat === 'ensemble' ? freq * 1.003 : freq * 2,
      now
    );

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(cat === 'ensemble' ? 0.35 : 0.2, now);
    if (cat !== 'ensemble') {
      osc2Gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    }

    const attackSec = cat === 'ensemble' ? 0.14 : 0.008;
    const decaySec = durationSec ?? (cat === 'ensemble' ? 3.2 : 2.5);

    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(gainLevel, now + attackSec);
    master.gain.exponentialRampToValueAtTime(gainLevel * 0.45, now + 0.38);
    master.gain.exponentialRampToValueAtTime(0.0008, now + decaySec);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(master);
    master.connect(this.masterGain ?? ctx.destination);

    osc1.start(now);
    osc2.start(now);

    const autoStopTime = now + decaySec + 0.15;
    osc1.stop(autoStopTime);
    osc2.stop(autoStopTime);

    let stopped = false;
    return (immediate = false) => {
      if (stopped) return;
      stopped = true;
      try {
        const t = ctx.currentTime;
        const releaseSec = immediate ? 0.008 : cat === 'ensemble' ? 0.25 : 0.12;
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

    // Re-pressing a sustained note removes it from deferred release
    this.sustainedNotes.delete(midi);

    // Release any previous overlapping instance of the same note
    const prevStop = this.activeStopHandles.get(midi);
    if (prevStop) {
      prevStop();
      this.activeStopHandles.delete(midi);
    }

    const inst = this.getCurrentInstrument();
    if (inst) {
      const stopFn = inst.start({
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
    if (this.sustainPedal) {
      if (this.activeStopHandles.has(midi)) {
        this.sustainedNotes.add(midi);
      }
      return;
    }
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
    this.sustainedNotes.clear();
    this.activeStopHandles.forEach((fn) => {
      try {
        fn(true);
      } catch {
        // Ignore already-stopped handles
      }
    });
    this.activeStopHandles.clear();

    this.loadedVoices.forEach((inst) => {
      try {
        inst.stop();
      } catch {
        // Ignore stop errors
      }
    });

    if (ctx && this.masterGain) {
      const now = ctx.currentTime;
      const g = this.masterGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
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
    const inst = this.getCurrentInstrument();

    allNotes.forEach((midi, idx) => {
      const isBass = hasBass && idx === 0;
      const delaySec = (idx * stepMs) / 1000;
      const vel = isBass ? 78 : idx === 0 ? 86 : 82;

      if (inst) {
        const stopFn = inst.start({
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

  /** Play a melodic sequence (for Scale Atlas audition) with optional highlight callback */
  public playScaleDemo(
    midiNotes: number[],
    direction: 'up' | 'up-down' = 'up',
    stepMs = 230,
    onNoteStep?: (midi: number | null) => void
  ) {
    const ctx = this.ensureContext();
    if (!ctx || midiNotes.length === 0) return;

    const startOffsetSec = this.sharpCut();
    if (this.status === 'idle') {
      void this.init();
    }

    const seq =
      direction === 'up-down'
        ? [...midiNotes, ...midiNotes.slice(0, -1).reverse()]
        : [...midiNotes];

    const inst = this.getCurrentInstrument();
    const baseTime = ctx.currentTime + startOffsetSec;
    const durSec = Math.max(0.22, (stepMs / 1000) * 1.18);

    seq.forEach((midi, idx) => {
      const delayMs = Math.round(startOffsetSec * 1000) + idx * stepMs;
      const delaySec = (idx * stepMs) / 1000;
      const isEnd = idx === seq.length - 1;

      if (inst) {
        const stopFn = inst.start({
          note: midi,
          velocity: idx === 0 || isEnd ? 92 : 82,
          time: baseTime + delaySec,
          duration: isEnd ? durSec * 1.8 : durSec,
        });
        this.demoStopHandles.push(() => stopFn());
      } else {
        const tid = window.setTimeout(() => {
          const stopFn = this.playFallbackNote(
            midi,
            idx === 0 || isEnd ? 92 : 82,
            isEnd ? durSec * 1.8 : durSec
          );
          this.demoStopHandles.push(stopFn);
        }, delayMs);
        this.demoTimeouts.push(tid);
      }

      if (onNoteStep) {
        const uiTid = window.setTimeout(() => onNoteStep(midi), delayMs);
        this.demoTimeouts.push(uiTid);
      }
    });

    if (onNoteStep) {
      const clearTid = window.setTimeout(
        () => onNoteStep(null),
        Math.round(startOffsetSec * 1000) + seq.length * stepMs + 220
      );
      this.demoTimeouts.push(clearTid);
    }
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
    const inst = this.getCurrentInstrument();

    for (const midi of midiNotes) {
      if (inst) {
        const stopFn = inst.start({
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
