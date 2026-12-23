import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chord, Note } from 'tonal';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Music2,
  Rows2,
  Sparkles,
  Square,
  Volume2,
  Waves,
} from 'lucide-react';
import {
  PIANO_VOICES,
  pianoEngine,
  type PianoVoiceId,
} from '../audio/pianoEngine';
import { GrandStaff } from './GrandStaff';
import { AudioVisualizer } from './AudioVisualizer';
import { SEMITONE_OFFSET_TO_KEY } from '../hooks/useComputerKeyboard';
import { hapticKeyTap } from '../utils/haptics';

interface VirtualPianoStudioProps {
  externalActiveMidi?: Set<number>;
}

const BLACK_KEY_CHROMAS = new Set([1, 3, 6, 8, 10]);
const BLACK_KEY_OFFSETS: Record<number, number> = {
  1: -0.05,
  3: 0.05,
  6: -0.06,
  8: 0,
  10: 0.06,
};

const VOICE_CATEGORIES: { id: string; label: string }[] = [
  { id: 'all', label: '全部音色' },
  { id: 'piano', label: '鋼琴' },
  { id: 'ep', label: '電鋼琴' },
  { id: 'keys', label: '風琴 / 古鍵' },
  { id: 'mallet', label: '擊樂' },
  { id: 'ensemble', label: '弦樂 / Pad' },
];

interface InteractiveRowProps {
  minMidi: number;
  octaves: number;
  activeNotes: Set<number>;
  labelMode: 'notes' | 'keys' | 'none';
  showKeyShortcuts: boolean;
  onPress: (midi: number) => void;
  onRelease: (midi: number) => void;
}

const PlayablePianoRow: React.FC<InteractiveRowProps> = ({
  minMidi,
  octaves,
  activeNotes,
  labelMode,
  showKeyShortcuts,
  onPress,
  onRelease,
}) => {
  const pointerDownRef = useRef(false);
  const pointerMidiMapRef = useRef<Map<number, number>>(new Map());

  const { whiteKeys, blackKeys, whiteCount } = useMemo(() => {
    const whites: {
      midi: number;
      chroma: number;
      label: string;
      whiteIndex: number;
      shortcut?: string;
    }[] = [];
    const blacks: {
      midi: number;
      chroma: number;
      label: string;
      whiteIndex: number;
      shortcut?: string;
    }[] = [];

    const span = octaves * 12;
    let wIdx = -1;
    for (let off = 0; off <= span; off++) {
      const midi = minMidi + off;
      const chroma = ((midi % 12) + 12) % 12;
      const isBlack = BLACK_KEY_CHROMAS.has(chroma);
      const label = Note.fromMidi(midi);
      const shortcut = showKeyShortcuts ? SEMITONE_OFFSET_TO_KEY[off] : undefined;
      if (!isBlack) {
        wIdx += 1;
        whites.push({ midi, chroma, label, whiteIndex: wIdx, shortcut });
      } else {
        blacks.push({ midi, chroma, label, whiteIndex: wIdx, shortcut });
      }
    }
    return { whiteKeys: whites, blackKeys: blacks, whiteCount: whites.length };
  }, [minMidi, octaves, showKeyShortcuts]);

  useEffect(() => {
    const handleGlobalUp = () => {
      pointerDownRef.current = false;
      pointerMidiMapRef.current.forEach((m) => onRelease(m));
      pointerMidiMapRef.current.clear();
    };
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('pointercancel', handleGlobalUp);
    return () => {
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('pointercancel', handleGlobalUp);
    };
  }, [onRelease]);

  const handleKeyDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    midi: number
  ) => {
    e.preventDefault();
    hapticKeyTap();
    pointerDownRef.current = true;
    pointerMidiMapRef.current.set(e.pointerId, midi);
    onPress(midi);
  };

  const handleKeyEnter = (
    e: React.PointerEvent<HTMLButtonElement>,
    midi: number
  ) => {
    if (!pointerDownRef.current || e.buttons === 0) return;
    const prev = pointerMidiMapRef.current.get(e.pointerId);
    if (prev !== undefined && prev !== midi) {
      onRelease(prev);
    }
    pointerMidiMapRef.current.set(e.pointerId, midi);
    onPress(midi);
  };

  const handleKeyUp = (
    e: React.PointerEvent<HTMLButtonElement>,
    midi: number
  ) => {
    pointerMidiMapRef.current.delete(e.pointerId);
    onRelease(midi);
  };

  const whiteWidthPct = 100 / whiteCount;
  const blackWidthPct = whiteWidthPct * 0.62;

  return (
    <div
      data-surface="dark-hardware"
      className="te-keybed relative w-full h-full select-none touch-none rounded-2xl overflow-hidden p-1.5 border border-white/[0.1]"
    >
      <div className="te-felt-strip absolute top-1.5 left-1.5 right-1.5 h-[3px] z-20 rounded-t-sm pointer-events-none" />
      <div className="relative w-full h-full pt-[2px]">
        {/* White keys */}
        <div className="flex w-full h-full gap-[2px]">
          {whiteKeys.map((k) => {
            const pressed = activeNotes.has(k.midi);
            const isC = k.chroma === 0;
            return (
              <button
                key={k.midi}
                type="button"
                onPointerDown={(e) => handleKeyDown(e, k.midi)}
                onPointerEnter={(e) => handleKeyEnter(e, k.midi)}
                onPointerUp={(e) => handleKeyUp(e, k.midi)}
                onContextMenu={(e) => e.preventDefault()}
                className={`relative flex-1 h-full rounded-b-lg transition-all duration-75 flex flex-col items-center justify-end pb-1.5 cursor-pointer focus:outline-none ${
                  pressed
                    ? 'bg-sky-300 text-slate-950 shadow-[inset_0_-4px_12px_rgba(14,165,233,0.55)] te-white-key-pressed'
                    : 'te-white-key text-slate-500'
                }`}
                aria-label={k.label}
              >
                {labelMode === 'keys' && k.shortcut && (
                  <span className="mb-0.5 text-[9px] font-mono font-bold text-slate-400">
                    {k.shortcut}
                  </span>
                )}
                {labelMode !== 'none' && (
                  <span
                    className={`text-[9px] sm:text-[11px] font-semibold leading-none ${
                      pressed
                        ? 'text-slate-950 font-bold'
                        : isC
                          ? 'text-slate-700 font-bold'
                          : 'text-slate-400/75'
                    }`}
                  >
                    {labelMode === 'notes' || isC ? k.label : ''}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Black keys */}
        <div className="pointer-events-none absolute inset-0">
          {blackKeys.map((k) => {
            const pressed = activeNotes.has(k.midi);
            const shift = BLACK_KEY_OFFSETS[k.chroma] ?? 0;
            const leftPct =
              (k.whiteIndex + 1 + shift) * whiteWidthPct - blackWidthPct / 2;
            return (
              <button
                key={k.midi}
                type="button"
                onPointerDown={(e) => handleKeyDown(e, k.midi)}
                onPointerEnter={(e) => handleKeyEnter(e, k.midi)}
                onPointerUp={(e) => handleKeyUp(e, k.midi)}
                onContextMenu={(e) => e.preventDefault()}
                style={{ left: `${leftPct}%`, width: `${blackWidthPct}%` }}
                className={`pointer-events-auto absolute top-0 h-[62%] rounded-b-md border transition-all duration-75 flex flex-col items-center justify-end pb-1.5 cursor-pointer focus:outline-none z-10 ${
                  pressed
                    ? 'bg-sky-400 border-sky-200 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.65)] translate-y-[2px]'
                    : 'te-black-key border-white/[0.1] text-slate-400'
                }`}
                aria-label={k.label}
              >
                {labelMode === 'keys' && k.shortcut && (
                  <span className="text-[8px] font-mono font-bold opacity-80">
                    {k.shortcut}
                  </span>
                )}
                {labelMode === 'notes' && (
                  <span className="text-[8px] sm:text-[9px] font-semibold leading-none">
                    {k.label.replace(/\d+$/, '')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Computer keyboard map for live playing in Virtual Piano (2 octaves C..C)
const KEY_TO_OFFSET: Record<string, number> = {
  KeyZ: 0,
  KeyS: 1,
  KeyX: 2,
  KeyD: 3,
  KeyC: 4,
  KeyV: 5,
  KeyG: 6,
  KeyB: 7,
  KeyH: 8,
  KeyN: 9,
  KeyJ: 10,
  KeyM: 11,
  Comma: 12,
  KeyQ: 12,
  Digit2: 13,
  KeyW: 14,
  Digit3: 15,
  KeyE: 16,
  KeyR: 17,
  Digit5: 18,
  KeyT: 19,
  Digit6: 20,
  KeyY: 21,
  Digit7: 22,
  KeyU: 23,
  KeyI: 24,
};

export const VirtualPianoStudio: React.FC<VirtualPianoStudioProps> = ({
  externalActiveMidi,
}) => {
  const [voiceId, setVoiceId] = useState<PianoVoiceId>(() =>
    pianoEngine.getVoiceId()
  );
  const [loadingVoiceId, setLoadingVoiceId] = useState<PianoVoiceId | null>(
    null
  );
  const [voiceCategory, setVoiceCategory] = useState<string>('all');
  const [dualRow, setDualRow] = useState(false);
  const [baseMidi, setBaseMidi] = useState(48); // C3
  const [transpose, setTranspose] = useState(0);
  const [sustainLocked, setSustainLocked] = useState(false);
  const [spaceSustain, setSpaceSustain] = useState(false);
  const [reverbPct, setReverbPct] = useState(() =>
    Math.round(pianoEngine.getReverbMix() * 100)
  );
  const [labelMode, setLabelMode] = useState<'notes' | 'keys' | 'none'>(
    'notes'
  );
  const [localPressed, setLocalPressed] = useState<Set<number>>(
    () => new Set()
  );
  const [recentSounding, setRecentSounding] = useState<number[]>([]);
  const recentTimerRef = useRef<number | null>(null);

  const effectiveSustain = sustainLocked || spaceSustain;

  useEffect(() => {
    pianoEngine.setSustain(effectiveSustain);
  }, [effectiveSustain]);

  useEffect(() => {
    return () => {
      pianoEngine.setSustain(false);
    };
  }, []);

  useEffect(() => {
    return pianoEngine.subscribeVoice((active, loading) => {
      setVoiceId(active);
      setLoadingVoiceId(loading);
    });
  }, []);

  const handlePress = useCallback(
    (midi: number) => {
      const soundingMidi = midi + transpose;
      pianoEngine.noteOn(soundingMidi, 96);
      setLocalPressed((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });
      setRecentSounding((prev) => {
        const merged = Array.from(new Set([...prev, soundingMidi])).sort(
          (a, b) => a - b
        );
        return merged.slice(-8);
      });
      if (recentTimerRef.current) window.clearTimeout(recentTimerRef.current);
      recentTimerRef.current = window.setTimeout(() => {
        setRecentSounding([]);
      }, 2800);
    },
    [transpose]
  );

  const handleRelease = useCallback(
    (midi: number) => {
      pianoEngine.noteOff(midi + transpose);
      setLocalPressed((prev) => {
        if (!prev.has(midi)) return prev;
        const next = new Set(prev);
        next.delete(midi);
        return next;
      });
    },
    [transpose]
  );

  // Computer keyboard live play + Spacebar momentary sustain pedal
  useEffect(() => {
    const heldCodes = new Map<string, number>();

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) setSpaceSustain(true);
        return;
      }

      if (e.repeat) return;
      const offset = KEY_TO_OFFSET[e.code];
      if (offset === undefined) return;
      e.preventDefault();
      const midi = baseMidi + offset;
      heldCodes.set(e.code, midi);
      handlePress(midi);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpaceSustain(false);
        return;
      }
      const midi = heldCodes.get(e.code);
      if (midi !== undefined) {
        heldCodes.delete(e.code);
        handleRelease(midi);
      }
    };

    const onBlur = () => {
      setSpaceSustain(false);
      heldCodes.forEach((m) => handleRelease(m));
      heldCodes.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [baseMidi, handlePress, handleRelease]);

  // Combined active visual keys (local + external MIDI)
  const mergedVisualKeys = useMemo(() => {
    const s = new Set<number>(localPressed);
    externalActiveMidi?.forEach((m) => s.add(m));
    return s;
  }, [localPressed, externalActiveMidi]);

  // Sounding notes for live chord detection & Grand Staff
  const displayMidiList = useMemo(() => {
    const live = new Set<number>();
    localPressed.forEach((m) => live.add(m + transpose));
    externalActiveMidi?.forEach((m) => live.add(m));
    if (live.size > 0) {
      return [...live].sort((a, b) => a - b);
    }
    return recentSounding;
  }, [localPressed, externalActiveMidi, transpose, recentSounding]);

  const detectedChords = useMemo(() => {
    if (displayMidiList.length < 2) return [];
    const names = displayMidiList.map((m) => Note.fromMidi(m));
    return Chord.detect(names).slice(0, 3);
  }, [displayMidiList]);

  const filteredVoices = useMemo(
    () =>
      voiceCategory === 'all'
        ? PIANO_VOICES
        : PIANO_VOICES.filter((v) => v.category === voiceCategory),
    [voiceCategory]
  );

  const activeVoiceSpec =
    PIANO_VOICES.find((v) => v.id === voiceId) ?? PIANO_VOICES[0];

  const handleSelectVoice = (id: PianoVoiceId) => {
    void pianoEngine.setVoice(id);
  };

  const handlePanicStop = () => {
    setSustainLocked(false);
    setSpaceSustain(false);
    setLocalPressed(new Set());
    setRecentSounding([]);
    pianoEngine.sharpCut();
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#030712]">
      {/* Top Sound & Layout Control Strip */}
      <div className="compact-bar shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-white/[0.08] bg-[#030712]/90">
        {/* Category Filter + Active Voice Badge */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl p-0.5 shrink-0">
            {VOICE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setVoiceCategory(cat.id)}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                  voiceCategory === cat.id
                    ? 'bg-slate-100 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          {loadingVoiceId && (
            <span className="inline-flex items-center gap-1 text-[11px] text-sky-300 font-medium shrink-0">
              <Loader2 className="w-3 h-3 animate-spin" />
              載入音色取樣…
            </span>
          )}
        </div>

        {/* Studio Performance Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Single / Dual Row Toggle */}
          <button
            type="button"
            onClick={() => setDualRow((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium transition cursor-pointer ${
              dualRow
                ? 'bg-slate-100 text-slate-950 border-slate-100 font-semibold'
                : 'bg-white/[0.04] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
            }`}
            title="切換單排 2 八度 / 雙排 4 八度雙手鍵盤"
          >
            <Rows2 className="w-3.5 h-3.5" />
            <span>{dualRow ? '雙排 4 八度' : '單排 2 八度'}</span>
          </button>

          {/* Sustain Pedal */}
          <button
            type="button"
            onClick={() => setSustainLocked((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium transition cursor-pointer ${
              effectiveSustain
                ? 'bg-amber-400/20 border-amber-400/50 text-amber-200 font-semibold'
                : 'bg-white/[0.04] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
            }`}
            title="按住空白鍵或點擊鎖定延音踏板"
          >
            <Waves className="w-3.5 h-3.5" />
            <span>延音{effectiveSustain ? ' ON' : ''}</span>
          </button>

          {/* Transpose Control */}
          <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-lg px-1 py-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTranspose((t) => Math.max(-12, t - 1))}
              className="p-0.5 text-slate-400 hover:text-slate-100 cursor-pointer"
              aria-label="降半音"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 font-mono text-[11px] text-slate-300 tabular-nums">
              移調 {transpose > 0 ? `+${transpose}` : transpose}
            </span>
            <button
              type="button"
              onClick={() => setTranspose((t) => Math.min(12, t + 1))}
              className="p-0.5 text-slate-400 hover:text-slate-100 cursor-pointer"
              aria-label="升半音"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Reverb Slider */}
          <div className="hidden md:flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/[0.03] border border-white/[0.07] text-[11px] text-slate-400">
            <Sparkles className="w-3 h-3 text-slate-400" />
            <span>殘響</span>
            <input
              type="range"
              min={0}
              max={60}
              value={reverbPct}
              onChange={(e) => {
                const v = Number(e.target.value);
                setReverbPct(v);
                pianoEngine.setReverbMix(v / 100);
              }}
              className="w-16 accent-slate-200 cursor-pointer"
              aria-label="殘響濕度"
            />
          </div>

          {/* Key Label Cycle */}
          <button
            type="button"
            onClick={() =>
              setLabelMode((m) =>
                m === 'notes' ? 'keys' : m === 'keys' ? 'none' : 'notes'
              )
            }
            className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] text-slate-300 cursor-pointer"
          >
            標示：{labelMode === 'notes' ? '音名' : labelMode === 'keys' ? '按鍵' : '隱藏'}
          </button>

          {/* All Notes Off / Panic */}
          <button
            type="button"
            onClick={handlePanicStop}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-400/40 text-[11px] text-slate-300 hover:text-rose-200 cursor-pointer"
            title="立即停止全部發聲"
          >
            <Square className="w-3 h-3 fill-current" />
            <span className="hidden sm:inline">靜音</span>
          </button>
        </div>
      </div>

      {/* Horizontal Sound Bank Carousel (16 Real Instruments) */}
      <div className="compact-hide-short shrink-0 flex items-center gap-1.5 px-3 sm:px-5 py-2 border-b border-white/[0.06] overflow-x-auto no-scrollbar bg-[#050914]">
        {filteredVoices.map((v) => {
          const active = voiceId === v.id;
          const isLoading = loadingVoiceId === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => handleSelectVoice(v.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-left transition shrink-0 cursor-pointer ${
                active
                  ? 'bg-slate-100 text-slate-950 border-slate-100 shadow-sm'
                  : 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.07]'
              }`}
              title={v.description}
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Volume2
                  className={`w-3.5 h-3.5 shrink-0 ${
                    active ? 'text-slate-900' : 'text-slate-500'
                  }`}
                />
              )}
              <div className="flex flex-col leading-tight">
                <span className="text-xs font-semibold whitespace-nowrap">
                  {v.shortName}
                </span>
                <span
                  className={`text-[9px] whitespace-nowrap ${
                    active ? 'text-slate-600' : 'text-slate-500'
                  }`}
                >
                  {v.name}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Performance Monitor Stage (Active Voice + Live Harmonic Visualizer + Grand Staff) */}
      <div className="studio-stage-bg relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-6 py-2 overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-24 opacity-80">
          <AudioVisualizer accent="sky" />
        </div>
        <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 md:grid-cols-[1fr_290px] items-center gap-3 sm:gap-5">
          {/* Left / Center: Live Chord & Notes Readout */}
          <div className="flex flex-col items-center md:items-start gap-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] text-[11px] font-medium text-slate-300">
                <Music2 className="w-3 h-3 text-sky-400" />
                {activeVoiceSpec.shortName} · {activeVoiceSpec.name}
              </span>
              {!dualRow && (
                <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-lg px-1 py-0.5 text-[11px] font-mono text-slate-300">
                  <button
                    type="button"
                    onClick={() => setBaseMidi((m) => Math.max(24, m - 12))}
                    disabled={baseMidi <= 24}
                    className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                    aria-label="降低八度"
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <span className="px-1.5">
                    {Note.fromMidi(baseMidi)}–{Note.fromMidi(baseMidi + 24)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBaseMidi((m) => Math.min(72, m + 12))}
                    disabled={baseMidi >= 72}
                    className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                    aria-label="升高八度"
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-baseline gap-3 flex-wrap justify-center md:justify-start">
              <div className="compact-chord-title text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-50 leading-none min-h-[44px] flex items-center">
                {detectedChords.length > 0
                  ? detectedChords[0]
                  : displayMidiList.length === 1
                    ? Note.fromMidi(displayMidiList[0])
                    : '自由演奏'}
              </div>
              {detectedChords.length > 1 && (
                <div className="flex items-center gap-1.5">
                  {detectedChords.slice(1).map((alt) => (
                    <span
                      key={alt}
                      className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-xs font-mono text-slate-400"
                    >
                      或 {alt}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-center md:justify-start min-h-[22px]">
              {displayMidiList.length > 0 ? (
                displayMidiList.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/35 text-xs font-mono font-semibold text-sky-200"
                  >
                    {Note.fromMidi(m)}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">
                  點按琴鍵、滑動滑音、使用電腦鍵盤（Z–M / Q–I，空白鍵延音）或連接 MIDI 電鋼琴
                </span>
              )}
            </div>
          </div>

          {/* Right: Live Grand Staff Monitor */}
          <div className="compact-hide-short hidden md:block">
            <GrandStaff midiNotes={displayMidiList} compact />
          </div>
        </div>
      </div>

      {/* Playable Piano Keyboard Area (Single 2-Octave or Dual 4-Octave Two-Hand Studio) */}
      <div
        className={`shrink-0 w-full max-w-6xl mx-auto px-2 sm:px-4 pb-3 flex flex-col gap-2 ${
          dualRow
            ? 'h-[48dvh] min-h-[190px] max-h-[340px]'
            : 'compact-piano-wrap h-[40dvh] min-h-[145px] max-h-[260px]'
        }`}
      >
        {dualRow ? (
          <>
            {/* Upper Row: Treble C4–C6 */}
            <div className="flex-1 min-h-0 flex flex-col">
              <PlayablePianoRow
                minMidi={60}
                octaves={2}
                activeNotes={mergedVisualKeys}
                labelMode={labelMode}
                showKeyShortcuts={false}
                onPress={handlePress}
                onRelease={handleRelease}
              />
            </div>
            {/* Lower Row: Bass C2–C4 */}
            <div className="flex-1 min-h-0 flex flex-col">
              <PlayablePianoRow
                minMidi={36}
                octaves={2}
                activeNotes={mergedVisualKeys}
                labelMode={labelMode}
                showKeyShortcuts={false}
                onPress={handlePress}
                onRelease={handleRelease}
              />
            </div>
          </>
        ) : (
          <PlayablePianoRow
            minMidi={baseMidi}
            octaves={2}
            activeNotes={mergedVisualKeys}
            labelMode={labelMode}
            showKeyShortcuts
            onPress={handlePress}
            onRelease={handleRelease}
          />
        )}
      </div>
    </div>
  );
};
