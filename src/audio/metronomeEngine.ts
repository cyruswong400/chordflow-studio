import { pianoEngine } from './pianoEngine';
import { hapticBeat } from '../utils/haptics';

export type AccentLevel = 0 | 1 | 2 | 3; // 0: mute, 1: normal, 2: medium, 3: strong
export type MetronomeSubdivision =
  | 'quarter'
  | 'eighth'
  | 'triplet'
  | 'sixteenth'
  | 'swing';
export type MetronomeSound =
  | 'soundbrenner'
  | 'woodblock'
  | 'beep'
  | 'rimshot'
  | 'hihat';

export interface TimeSignatureSpec {
  id: string;
  label: string;
  beats: number;
  noteValue: 4 | 8;
  defaultAccents: AccentLevel[];
}

export const TIME_SIGNATURES: TimeSignatureSpec[] = [
  { id: '2/4', label: '2/4', beats: 2, noteValue: 4, defaultAccents: [3, 1] },
  { id: '3/4', label: '3/4', beats: 3, noteValue: 4, defaultAccents: [3, 1, 1] },
  {
    id: '4/4',
    label: '4/4',
    beats: 4,
    noteValue: 4,
    defaultAccents: [3, 1, 2, 1],
  },
  {
    id: '5/4',
    label: '5/4',
    beats: 5,
    noteValue: 4,
    defaultAccents: [3, 1, 1, 2, 1],
  },
  {
    id: '6/8',
    label: '6/8',
    beats: 6,
    noteValue: 8,
    defaultAccents: [3, 1, 1, 2, 1, 1],
  },
  {
    id: '7/8',
    label: '7/8',
    beats: 7,
    noteValue: 8,
    defaultAccents: [3, 1, 2, 1, 2, 1, 1],
  },
  {
    id: '12/8',
    label: '12/8',
    beats: 12,
    noteValue: 8,
    defaultAccents: [3, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1],
  },
];

export interface MetronomeTickEvent {
  beatIndex: number;
  subIndex: number;
  accent: AccentLevel;
  isMainBeat: boolean;
  timestamp: number;
}

export interface MetronomeState {
  running: boolean;
  bpm: number;
  timeSignatureId: string;
  subdivision: MetronomeSubdivision;
  accents: AccentLevel[];
  sound: MetronomeSound;
  volume: number; // 0..1
  screenFlash: boolean;
}

type StateListener = (state: MetronomeState) => void;
type TickListener = (tick: MetronomeTickEvent) => void;

export function getTempoMarking(bpm: number): string {
  if (bpm < 45) return 'Grave';
  if (bpm < 60) return 'Largo';
  if (bpm < 66) return 'Larghetto';
  if (bpm < 76) return 'Adagio';
  if (bpm < 108) return 'Andante';
  if (bpm < 120) return 'Moderato';
  if (bpm < 156) return 'Allegro';
  if (bpm < 176) return 'Vivace';
  if (bpm < 200) return 'Presto';
  return 'Prestissimo';
}

function getSubSteps(sub: MetronomeSubdivision): number {
  switch (sub) {
    case 'quarter':
      return 1;
    case 'eighth':
    case 'swing':
      return 2;
    case 'triplet':
      return 3;
    case 'sixteenth':
      return 4;
  }
}

class SoundbrennerMetronomeEngine {
  private state: MetronomeState = {
    running: false,
    bpm: 100,
    timeSignatureId: '4/4',
    subdivision: 'quarter',
    accents: [3, 1, 2, 1],
    sound: 'soundbrenner',
    volume: 0.85,
    screenFlash: true,
  };

  private stateListeners = new Set<StateListener>();
  private tickListeners = new Set<TickListener>();
  private schedulerId: number | null = null;
  private uiTimeouts: number[] = [];

  private nextNoteTime = 0;
  private currentBeat = 0;
  private currentSub = 0;
  private noiseBuffer: AudioBuffer | null = null;

  public getState(): MetronomeState {
    return { ...this.state, accents: [...this.state.accents] };
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public subscribeTick(listener: TickListener): () => void {
    this.tickListeners.add(listener);
    return () => {
      this.tickListeners.delete(listener);
    };
  }

  private emitState() {
    const snap = this.getState();
    this.stateListeners.forEach((fn) => fn(snap));
  }

  public setBpm(bpm: number) {
    const clamped = Math.max(20, Math.min(300, Math.round(bpm)));
    if (clamped === this.state.bpm) return;
    this.state.bpm = clamped;
    this.emitState();
  }

  public setTimeSignature(id: string) {
    const spec = TIME_SIGNATURES.find((t) => t.id === id) ?? TIME_SIGNATURES[2];
    this.state.timeSignatureId = spec.id;
    this.state.accents = [...spec.defaultAccents];
    this.currentBeat = 0;
    this.currentSub = 0;
    this.emitState();
  }

  public setSubdivision(sub: MetronomeSubdivision) {
    this.state.subdivision = sub;
    this.currentSub = 0;
    this.emitState();
  }

  public cycleBeatAccent(beatIdx: number) {
    if (beatIdx < 0 || beatIdx >= this.state.accents.length) return;
    // Cycle: Strong (3) -> Medium (2) -> Normal (1) -> Mute (0) -> Strong (3)
    const cur = this.state.accents[beatIdx];
    const next: AccentLevel = cur === 3 ? 2 : cur === 2 ? 1 : cur === 1 ? 0 : 3;
    this.state.accents = this.state.accents.map((a, i) =>
      i === beatIdx ? next : a
    );
    this.emitState();
  }

  public setSound(sound: MetronomeSound) {
    this.state.sound = sound;
    this.emitState();
  }

  public setVolume(vol: number) {
    this.state.volume = Math.max(0, Math.min(1, vol));
    this.emitState();
  }

  public setScreenFlash(enabled: boolean) {
    this.state.screenFlash = enabled;
    this.emitState();
  }

  public toggle() {
    if (this.state.running) {
      this.stop();
    } else {
      this.start();
    }
  }

  public start() {
    const ctx = pianoEngine.ensureContext();
    if (!ctx) return;

    this.stop(false);
    this.state.running = true;
    this.currentBeat = 0;
    this.currentSub = 0;
    this.nextNoteTime = ctx.currentTime + 0.04;
    this.emitState();

    this.schedulerId = window.setInterval(() => {
      this.scheduleAhead(ctx);
    }, 25);
  }

  public stop(emit = true) {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.uiTimeouts.forEach((id) => window.clearTimeout(id));
    this.uiTimeouts = [];
    this.state.running = false;
    if (emit) this.emitState();
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private scheduleAhead(ctx: AudioContext) {
    const lookaheadSec = 0.12;
    while (this.nextNoteTime < ctx.currentTime + lookaheadSec) {
      this.scheduleSingleTick(
        ctx,
        this.nextNoteTime,
        this.currentBeat,
        this.currentSub
      );
      this.advanceStep();
    }
  }

  private advanceStep() {
    const spec =
      TIME_SIGNATURES.find((t) => t.id === this.state.timeSignatureId) ??
      TIME_SIGNATURES[2];
    const beatDurSec =
      spec.noteValue === 8
        ? (60 / this.state.bpm) * 0.5
        : 60 / this.state.bpm;
    const subSteps = getSubSteps(this.state.subdivision);

    let stepDur = beatDurSec / subSteps;
    if (this.state.subdivision === 'swing') {
      // Classic 2:1 triplet swing ratio (66.7% / 33.3%)
      stepDur = this.currentSub === 0 ? beatDurSec * (2 / 3) : beatDurSec * (1 / 3);
    }

    this.nextNoteTime += stepDur;
    this.currentSub += 1;
    if (this.currentSub >= subSteps) {
      this.currentSub = 0;
      this.currentBeat = (this.currentBeat + 1) % spec.beats;
    }
  }

  private scheduleSingleTick(
    ctx: AudioContext,
    time: number,
    beatIndex: number,
    subIndex: number
  ) {
    const isMainBeat = subIndex === 0;
    const beatAccent = this.state.accents[beatIndex] ?? 1;

    // Play audio click if unmuted (subdivisions play softly unless main beat is muted)
    const shouldSound = isMainBeat ? beatAccent > 0 : beatAccent > 0;
    if (shouldSound && this.state.volume > 0.01) {
      this.triggerClickSound(
        ctx,
        time,
        isMainBeat ? beatAccent : 1,
        !isMainBeat
      );
    }

    // Schedule synchronized visual tick callback
    const delayMs = Math.max(0, Math.round((time - ctx.currentTime) * 1000));
    const tid = window.setTimeout(() => {
      if (isMainBeat && beatAccent > 0) {
        hapticBeat(beatAccent);
      }
      const evt: MetronomeTickEvent = {
        beatIndex,
        subIndex,
        accent: beatAccent,
        isMainBeat,
        timestamp: performance.now(),
      };
      this.tickListeners.forEach((fn) => fn(evt));
    }, delayMs);
    this.uiTimeouts.push(tid);
    if (this.uiTimeouts.length > 64) {
      this.uiTimeouts.splice(0, 32);
    }
  }

  private triggerClickSound(
    ctx: AudioContext,
    time: number,
    accent: AccentLevel,
    isSub: boolean
  ) {
    const vol =
      this.state.volume *
      (isSub ? 0.22 : accent === 3 ? 0.45 : accent === 2 ? 0.32 : 0.22);
    const sound = this.state.sound;

    if (sound === 'hihat') {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(accent === 3 ? 6500 : 8500, time);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0008, time + (accent === 3 ? 0.065 : 0.032));
      src.connect(hp);
      hp.connect(g);
      g.connect(ctx.destination);
      src.start(time);
      src.stop(time + 0.08);
      return;
    }

    if (sound === 'rimshot') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const base = isSub ? 460 : accent === 3 ? 680 : accent === 2 ? 560 : 480;
      osc.frequency.setValueAtTime(base, time);
      osc.frequency.exponentialRampToValueAtTime(base * 0.42, time + 0.025);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol * 1.1, time + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.04);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.05);

      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, time);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.55, time);
      ng.gain.exponentialRampToValueAtTime(0.0008, time + 0.02);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      noise.start(time);
      noise.stop(time + 0.03);
      return;
    }

    // Soundbrenner / Woodblock / Digital Beep
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = sound === 'beep' ? 'square' : 'sine';

    let freq = 960;
    if (sound === 'soundbrenner') {
      freq = isSub ? 740 : accent === 3 ? 1480 : accent === 2 ? 1140 : 880;
    } else if (sound === 'woodblock') {
      freq = isSub ? 640 : accent === 3 ? 1120 : accent === 2 ? 890 : 720;
    } else {
      freq = isSub ? 880 : accent === 3 ? 1760 : accent === 2 ? 1320 : 1046;
    }

    osc.frequency.setValueAtTime(freq, time);
    if (sound !== 'beep') {
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, time + 0.028);
    }

    const dur = sound === 'woodblock' ? 0.042 : 0.036;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(sound === 'beep' ? vol * 0.5 : vol, time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + dur + 0.01);
  }
}

export const metronomeEngine = new SoundbrennerMetronomeEngine();
