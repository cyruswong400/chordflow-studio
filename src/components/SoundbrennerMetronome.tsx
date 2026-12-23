import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Play,
  Square,
  Minus,
  Plus,
  Volume2,
  Sparkles,
  Hand,
} from 'lucide-react';
import {
  getTempoMarking,
  metronomeEngine,
  TIME_SIGNATURES,
  type AccentLevel,
  type MetronomeSound,
  type MetronomeState,
  type MetronomeSubdivision,
  type MetronomeTickEvent,
} from '../audio/metronomeEngine';

interface SoundbrennerMetronomeProps {
  open: boolean;
  onClose: () => void;
}

const SUBDIVISIONS: {
  id: MetronomeSubdivision;
  label: string;
  symbol: string;
}[] = [
  { id: 'quarter', label: '四分', symbol: '♩' },
  { id: 'eighth', label: '八分', symbol: '♫' },
  { id: 'triplet', label: '三連音', symbol: '³♫' },
  { id: 'sixteenth', label: '十六分', symbol: '♬' },
  { id: 'swing', label: '搖擺', symbol: '♩♪' },
];

const SOUNDS: { id: MetronomeSound; label: string }[] = [
  { id: 'soundbrenner', label: 'Soundbrenner' },
  { id: 'woodblock', label: '木魚' },
  { id: 'beep', label: '電子' },
  { id: 'rimshot', label: '鼓邊' },
  { id: 'hihat', label: 'Hi-Hat' },
];

function accentStyle(level: AccentLevel, isActive: boolean): string {
  if (level === 0) {
    return isActive
      ? 'h-4 bg-white/25 border-white/40'
      : 'h-3 bg-white/[0.03] border-white/[0.12]';
  }
  if (level === 3) {
    return isActive
      ? 'h-10 bg-orange-400 border-orange-300 shadow-[0_0_16px_rgba(251,146,60,0.9)] scale-105'
      : 'h-9 bg-orange-500/80 border-orange-400/70';
  }
  if (level === 2) {
    return isActive
      ? 'h-8 bg-amber-300 border-amber-200 shadow-[0_0_12px_rgba(252,211,77,0.85)] scale-105'
      : 'h-7 bg-amber-400/65 border-amber-300/60';
  }
  return isActive
    ? 'h-6 bg-slate-100 border-white shadow-[0_0_10px_rgba(255,255,255,0.7)] scale-105'
    : 'h-5 bg-slate-500/70 border-slate-400/50';
}

export const SoundbrennerMetronome: React.FC<SoundbrennerMetronomeProps> = ({
  open,
  onClose,
}) => {
  const [state, setState] = useState<MetronomeState>(() =>
    metronomeEngine.getState()
  );
  const [activeBeat, setActiveBeat] = useState<number>(-1);
  const [pulseAccent, setPulseAccent] = useState<AccentLevel>(0);
  const [pulseSeq, setPulseSeq] = useState(0);

  const dialRef = useRef<HTMLDivElement>(null);
  const dragAngleRef = useRef<number | null>(null);
  const tapTimesRef = useRef<number[]>([]);

  useEffect(() => {
    const unsubState = metronomeEngine.subscribeState((next) => {
      setState(next);
      if (!next.running) {
        setActiveBeat(-1);
        setPulseAccent(0);
      }
    });
    const unsubTick = metronomeEngine.subscribeTick((tick: MetronomeTickEvent) => {
      if (tick.isMainBeat) {
        setActiveBeat(tick.beatIndex);
        setPulseAccent(tick.accent);
        setPulseSeq((s) => s + 1);
      }
    });
    return () => {
      unsubState();
      unsubTick();
    };
  }, []);

  // Rotary wheel drag handler (authentic Soundbrenner tactile BPM dial)
  const handleDialPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = dialRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    dragAngleRef.current = Math.atan2(e.clientY - cy, e.clientX - cx);
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragAngleRef.current === null || !dialRef.current) return;
    const rect = dialRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
    let delta = angle - dragAngleRef.current;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;

    // ~1 BPM per 4 degrees of rotation
    const stepDeg = (delta * 180) / Math.PI;
    if (Math.abs(stepDeg) >= 3.5) {
      const bpmDelta = Math.trunc(stepDeg / 3.5);
      metronomeEngine.setBpm(metronomeEngine.getState().bpm + bpmDelta);
      dragAngleRef.current = angle;
    }
  };

  const handleDialPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragAngleRef.current = null;
    try {
      dialRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleTapTempo = () => {
    const now = performance.now();
    const prev = tapTimesRef.current;
    if (prev.length > 0 && now - prev[prev.length - 1] > 2200) {
      tapTimesRef.current = [now];
      return;
    }
    const next = [...prev.slice(-5), now];
    tapTimesRef.current = next;
    if (next.length >= 2) {
      let sum = 0;
      for (let i = 1; i < next.length; i++) {
        sum += next[i] - next[i - 1];
      }
      const avgMs = sum / (next.length - 1);
      if (avgMs > 180) {
        metronomeEngine.setBpm(Math.round(60000 / avgMs));
      }
    }
  };

  if (!open) return null;

  // Dial arc angle (20..300 BPM -> 0..360 deg)
  const dialProgress = (state.bpm - 20) / (300 - 20);
  const knobAngleDeg = -90 + dialProgress * 360;
  const knobRad = (knobAngleDeg * Math.PI) / 180;
  const ringRadius = 92;
  const knobX = 110 + Math.cos(knobRad) * ringRadius;
  const knobY = 110 + Math.sin(knobRad) * ringRadius;

  const isFlashingStrong =
    state.running && state.screenFlash && pulseAccent === 3;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      {/* Subtle full-screen pulse ring when Screen Flash is enabled */}
      {isFlashingStrong && (
        <div
          key={`flash-${pulseSeq}`}
          className="pointer-events-none fixed inset-0 border-4 border-orange-400/35 animate-pulse"
        />
      )}

      <div
        data-surface="dark-hardware"
        className="animate-popover-in w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#090d16] border border-white/[0.1] shadow-[0_24px_80px_rgba(0,0,0,0.85)] text-slate-50"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full transition-all ${
                state.running
                  ? 'bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.95)]'
                  : 'bg-slate-600'
              }`}
            />
            <span className="text-sm font-semibold tracking-tight text-slate-100">
              Studio Metronome
            </span>
            <span className="text-[10px] uppercase tracking-widest text-slate-500 font-mono">
              Soundbrenner Mode
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] cursor-pointer"
            aria-label="關閉拍子機"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Interactive Beat Accent Columns (Soundbrenner signature accent bar) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                拍點重音（點擊切換 強 / 次強 / 弱 / 靜音）
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {state.timeSignatureId}
              </span>
            </div>
            <div className="flex items-end justify-center gap-2 h-12 px-2 py-1 rounded-2xl bg-white/[0.025] border border-white/[0.07]">
              {state.accents.map((acc, idx) => {
                const isCurrent = state.running && activeBeat === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => metronomeEngine.cycleBeatAccent(idx)}
                    className="flex-1 max-w-[44px] h-full flex flex-col items-center justify-end gap-1 cursor-pointer group"
                    title={`第 ${idx + 1} 拍：點擊切換重音強度`}
                  >
                    <div
                      className={`w-full rounded-md border transition-all duration-75 ${accentStyle(
                        acc,
                        isCurrent
                      )}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Iconic Soundbrenner Circular Rotary BPM Dial */}
          <div className="flex flex-col items-center">
            <div
              ref={dialRef}
              onPointerDown={handleDialPointerDown}
              onPointerMove={handleDialPointerMove}
              onPointerUp={handleDialPointerUp}
              onWheel={(e) => {
                e.preventDefault();
                metronomeEngine.setBpm(state.bpm + (e.deltaY < 0 ? 1 : -1));
              }}
              className="relative w-[220px] h-[220px] select-none touch-none cursor-grab active:cursor-grabbing flex items-center justify-center"
              title="拖曳旋轉圓環或使用滾輪調整 BPM"
            >
              {/* Outer Glowing Pulse Ring */}
              <svg
                viewBox="0 0 220 220"
                className="absolute inset-0 w-full h-full"
              >
                {/* Tick Marks around dial */}
                {Array.from({ length: 48 }).map((_, i) => {
                  const a = (i / 48) * Math.PI * 2 - Math.PI / 2;
                  const r1 = i % 4 === 0 ? 100 : 102;
                  const r2 = 107;
                  return (
                    <line
                      key={i}
                      x1={110 + Math.cos(a) * r1}
                      y1={110 + Math.sin(a) * r1}
                      x2={110 + Math.cos(a) * r2}
                      y2={110 + Math.sin(a) * r2}
                      stroke={
                        i % 4 === 0
                          ? 'rgba(255,255,255,0.22)'
                          : 'rgba(255,255,255,0.08)'
                      }
                      strokeWidth={i % 4 === 0 ? 1.6 : 1}
                    />
                  );
                })}

                {/* Track circle */}
                <circle
                  cx="110"
                  cy="110"
                  r={ringRadius}
                  fill="rgba(255,255,255,0.02)"
                  stroke={
                    state.running && pulseAccent >= 2
                      ? 'rgba(251, 146, 60, 0.72)'
                      : state.running
                        ? 'rgba(255, 255, 255, 0.25)'
                        : 'rgba(255, 255, 255, 0.1)'
                  }
                  strokeWidth={state.running && pulseAccent === 3 ? 5 : 3}
                  className="transition-all duration-100"
                />

                {/* Rotary Indicator Dot */}
                <circle
                  cx={knobX}
                  cy={knobY}
                  r="7"
                  fill="#fb923c"
                  stroke="#090d16"
                  strokeWidth="2.5"
                />
              </svg>

              {/* Center BPM Readout & Play/Stop Trigger */}
              <div className="relative z-10 flex flex-col items-center">
                <span className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-semibold">
                  {getTempoMarking(state.bpm)}
                </span>
                <div className="text-6xl font-extrabold tracking-tight text-slate-50 tabular-nums leading-none my-1">
                  {state.bpm}
                </div>
                <span className="text-[11px] font-mono text-slate-400">BPM</span>
              </div>
            </div>

            {/* Play / Tap Tempo / Fine BPM Controls */}
            <div className="mt-2 flex items-center justify-center gap-2.5 w-full">
              <button
                type="button"
                onClick={() => metronomeEngine.setBpm(state.bpm - 1)}
                className="p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-200 cursor-pointer"
                aria-label="減少 1 BPM"
              >
                <Minus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => metronomeEngine.toggle()}
                className={`flex-1 max-w-[160px] flex items-center justify-center gap-2 py-2.5 rounded-2xl text-sm font-bold transition cursor-pointer ${
                  state.running
                    ? 'bg-orange-500 hover:bg-orange-400 text-slate-950 shadow-[0_0_24px_rgba(249,115,22,0.45)]'
                    : 'bg-slate-100 hover:bg-white text-slate-950 shadow-sm'
                }`}
              >
                {state.running ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>停止</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>開始節拍</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => metronomeEngine.setBpm(state.bpm + 1)}
                className="p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-200 cursor-pointer"
                aria-label="增加 1 BPM"
              >
                <Plus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleTapTempo}
                className="flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] active:scale-95 border border-white/[0.08] text-xs font-semibold text-slate-200 transition cursor-pointer"
                title="連續點擊偵測速度"
              >
                <Hand className="w-3.5 h-3.5 text-orange-400" />
                <span>TAP</span>
              </button>
            </div>
          </div>

          {/* Time Signature & Subdivision Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1.5">
                拍號 Time Signature
              </div>
              <div className="flex flex-wrap gap-1">
                {TIME_SIGNATURES.map((ts) => (
                  <button
                    key={ts.id}
                    type="button"
                    onClick={() => metronomeEngine.setTimeSignature(ts.id)}
                    className={`px-2 py-1 rounded-lg text-xs font-mono font-semibold border transition cursor-pointer ${
                      state.timeSignatureId === ts.id
                        ? 'bg-slate-100 text-slate-950 border-slate-100'
                        : 'bg-white/[0.03] text-slate-400 border-white/[0.08] hover:text-slate-100'
                    }`}
                  >
                    {ts.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1.5">
                細分 Subdivision
              </div>
              <div className="flex flex-wrap gap-1">
                {SUBDIVISIONS.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => metronomeEngine.setSubdivision(sub.id)}
                    className={`px-2 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      state.subdivision === sub.id
                        ? 'bg-slate-100 text-slate-950 border-slate-100 font-semibold'
                        : 'bg-white/[0.03] text-slate-400 border-white/[0.08] hover:text-slate-100'
                    }`}
                    title={sub.label}
                  >
                    <span className="mr-1 font-mono">{sub.symbol}</span>
                    <span className="text-[10px]">{sub.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sound Timbre + Volume + Screen Flash */}
          <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                音色
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {SOUNDS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => metronomeEngine.setSound(s.id)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                      state.sound === s.id
                        ? 'bg-slate-100 text-slate-950 border-slate-100 font-semibold'
                        : 'bg-white/[0.03] text-slate-400 border-white/[0.08] hover:text-slate-100'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1">
                <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(state.volume * 100)}
                  onChange={(e) =>
                    metronomeEngine.setVolume(Number(e.target.value) / 100)
                  }
                  className="w-full accent-orange-400 cursor-pointer"
                  aria-label="拍子機音量"
                />
              </div>

              <button
                type="button"
                onClick={() => metronomeEngine.setScreenFlash(!state.screenFlash)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer shrink-0 ${
                  state.screenFlash
                    ? 'bg-orange-500/15 border-orange-400/40 text-orange-300'
                    : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>重拍閃光</span>
              </button>
            </div>
          </div>

          <p className="text-[10px] text-slate-500 text-center">
            提示：關閉此視窗後拍子機仍可於背景持續運作，隨時在任何練習模式跟著節拍彈奏。
          </p>
        </div>
      </div>
    </div>
  );
};
