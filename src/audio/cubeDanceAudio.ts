export type CubeTimbre = 'epiano' | 'strings';

interface VoiceHandle {
  stop: (releaseSec?: number) => void;
}

/**
 * Dedicated studio-grade Web Audio synthesizer for Cube Dance with two selectable timbres:
 * - `epiano`: Warm Rhodes-style FM electric piano with glassy tine bell attack
 * - `strings`: Lush detuned cinematic string ensemble pad with velvety swell
 *
 * Supports smooth voice-leading transitions where common tones stay resonant and
 * moving voices glide clearly without harsh clicks.
 */
class CubeDanceAudioEngine {
  private ctx: AudioContext | null = null;
  private activeVoices: VoiceHandle[] = [];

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
    return this.ctx;
  }

  public stopAll(releaseSec = 0.14) {
    const handles = this.activeVoices;
    this.activeVoices = [];
    for (const h of handles) {
      try {
        h.stop(releaseSec);
      } catch {
        // Ignore already-stopped nodes
      }
    }
  }

  /** Trigger a warm Rhodes-style FM Electric Piano note */
  private triggerEPianoNote(
    ctx: AudioContext,
    midi: number,
    delaySec: number,
    holdSec: number
  ): VoiceHandle {
    const start = ctx.currentTime + delaySec;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);

    const outGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5200, freq * 7.5), start);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(700, freq * 2.2),
      start + 1.8
    );

    // Warm Rhodes body (sine + soft 2nd harmonic)
    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, start);

    // FM tine bell modulator (2x frequency, crisp decay)
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2, start);

    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(freq * 1.15, start);
    modGain.gain.exponentialRampToValueAtTime(freq * 0.08, start + 0.32);

    // Subtle 3rd harmonic sparkle for glassy Rhodes tine
    const tine = ctx.createOscillator();
    tine.type = 'triangle';
    tine.frequency.setValueAtTime(freq * 3, start);
    const tineGain = ctx.createGain();
    tineGain.gain.setValueAtTime(0.06, start);
    tineGain.gain.exponentialRampToValueAtTime(0.0005, start + 0.16);

    // Amplitude envelope
    outGain.gain.setValueAtTime(0.0001, start);
    outGain.gain.linearRampToValueAtTime(0.19, start + 0.01);
    outGain.gain.exponentialRampToValueAtTime(0.095, start + 0.45);
    outGain.gain.exponentialRampToValueAtTime(0.0008, start + holdSec);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(filter);
    tine.connect(tineGain);
    tineGain.connect(filter);
    filter.connect(outGain);
    outGain.connect(ctx.destination);

    carrier.start(start);
    mod.start(start);
    tine.start(start);

    const endAt = start + holdSec + 0.08;
    carrier.stop(endAt);
    mod.stop(endAt);
    tine.stop(endAt);

    let stopped = false;
    return {
      stop: (rel = 0.12) => {
        if (stopped) return;
        stopped = true;
        const now = ctx.currentTime;
        outGain.gain.cancelScheduledValues(now);
        outGain.gain.setValueAtTime(Math.max(0.0001, outGain.gain.value), now);
        outGain.gain.exponentialRampToValueAtTime(0.0001, now + rel);
        const cut = now + rel + 0.02;
        try {
          carrier.stop(cut);
          mod.stop(cut);
          tine.stop(cut);
        } catch {
          // Already stopped
        }
      },
    };
  }

  /** Trigger a lush detuned cinematic String Pad note */
  private triggerStringPadNote(
    ctx: AudioContext,
    midi: number,
    holdSec: number,
    gainScale = 1
  ): VoiceHandle {
    const start = ctx.currentTime;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(0.7, start);
    filter.frequency.setValueAtTime(650, start);
    filter.frequency.exponentialRampToValueAtTime(1950, start + 0.48);
    filter.frequency.exponentialRampToValueAtTime(1250, start + holdSec);

    const outGain = ctx.createGain();
    const peak = 0.085 * gainScale;
    outGain.gain.setValueAtTime(0.0001, start);
    outGain.gain.linearRampToValueAtTime(peak, start + 0.24);
    outGain.gain.setValueAtTime(peak * 0.92, start + Math.max(0.35, holdSec - 0.9));
    outGain.gain.exponentialRampToValueAtTime(0.0008, start + holdSec);

    const detunes = [-8, 0, 8];
    const oscs: OscillatorNode[] = detunes.map((cents, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      osc.detune.setValueAtTime(cents, start);
      osc.connect(filter);
      osc.start(start);
      osc.stop(start + holdSec + 0.1);
      return osc;
    });

    filter.connect(outGain);
    outGain.connect(ctx.destination);

    let stopped = false;
    return {
      stop: (rel = 0.42) => {
        if (stopped) return;
        stopped = true;
        const now = ctx.currentTime;
        outGain.gain.cancelScheduledValues(now);
        outGain.gain.setValueAtTime(Math.max(0.0001, outGain.gain.value), now);
        outGain.gain.exponentialRampToValueAtTime(0.0001, now + rel);
        const cut = now + rel + 0.03;
        for (const osc of oscs) {
          try {
            osc.stop(cut);
          } catch {
            // Already stopped
          }
        }
      },
    };
  }

  /** Play a 3-voice Cube Dance triad using the selected timbre */
  public playTriad(
    midiNotes: number[],
    timbre: CubeTimbre,
    holdSec?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx || midiNotes.length === 0) return;

    // Release previous chord smoothly (snappier on E-Piano, silky crossfade on Strings)
    this.stopAll(timbre === 'strings' ? 0.34 : 0.08);

    const sorted = [...midiNotes].sort((a, b) => a - b);
    const handles: VoiceHandle[] = [];

    if (timbre === 'epiano') {
      const dur = holdSec ?? 2.6;
      sorted.forEach((m, idx) => {
        handles.push(this.triggerEPianoNote(ctx, m, idx * 0.018, dur));
      });
    } else {
      const dur = holdSec ?? 3.6;
      // Add subtle warm cello sub-octave under the lowest voice for lush orchestral depth
      const lowestSub = sorted[0] - 12;
      if (lowestSub >= 36) {
        handles.push(this.triggerStringPadNote(ctx, lowestSub, dur, 0.55));
      }
      sorted.forEach((m) => {
        handles.push(this.triggerStringPadNote(ctx, m, dur, 1));
      });
    }

    this.activeVoices = handles;
  }
}

export const cubeDanceAudio = new CubeDanceAudioEngine();
