import React, { useRef } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import type { ChordPrompt, PracticeMode } from '../types/music';
import { AudioVisualizer } from './AudioVisualizer';
import { hapticSwipe } from '../utils/haptics';

interface ChordStageProps {
  mode: PracticeMode;
  currentPrompt: ChordPrompt;
  nextSymbol: string | null;
  showHints: boolean;
  blindRevealed: boolean;
  justCompleted: boolean;
  // Progression preview strip (Mode B)
  progressionChords?: string[];
  progressionRomans?: (string | undefined)[];
  progressionIndex?: number;
  onSelectProgressionIndex?: (idx: number) => void;
  loopPlaying?: boolean;
  // Tempo Challenge beat pulse & blind voicing progress
  challengeActive?: boolean;
  challengeBeat?: number;
  beatsPerChord?: number;
  challengeHitCurrent?: boolean;
  matchedCount?: number;
  isOpeningFreeVoicing?: boolean;
  // Tactile Gestures + Bi-Directional Theory Links
  onSwipePrev?: () => void;
  onSwipeNext?: () => void;
  onLongPressArpeggio?: () => void;
  onInspectChord?: (symbol: string) => void;
  onInspectKey?: () => void;
}

/** Color-coded functional harmony dot based on Roman numeral (Tonic / Subdominant / Dominant) */
function getHarmonicFunctionDot(roman?: string): {
  dotClass: string;
  label: string;
} {
  if (!roman) return { dotClass: 'bg-slate-400', label: '' };
  const clean = roman.replace(/[^ivIV]/g, '').toLowerCase();
  if (clean === 'v' || clean === 'vii') {
    return { dotClass: 'bg-amber-400', label: '屬功能 Dominant' };
  }
  if (clean === 'iv' || clean === 'ii') {
    return { dotClass: 'bg-emerald-400', label: '下屬功能 Subdominant' };
  }
  return { dotClass: 'bg-violet-400', label: '主功能 Tonic' };
}

export const ChordStage: React.FC<ChordStageProps> = ({
  mode,
  currentPrompt,
  nextSymbol,
  showHints,
  blindRevealed,
  justCompleted,
  progressionChords,
  progressionRomans,
  progressionIndex = 0,
  onSelectProgressionIndex,
  loopPlaying = false,
  challengeActive = false,
  challengeBeat = 0,
  beatsPerChord = 4,
  challengeHitCurrent = false,
  matchedCount = 0,
  isOpeningFreeVoicing = false,
  onSwipePrev,
  onSwipeNext,
  onLongPressArpeggio,
  onInspectChord,
  onInspectKey,
}) => {
  const commonSet = new Set(currentPrompt.commonMidi);

  // Direct tactile gesture refs (horizontal swipe to step chord, long press to audition arpeggio)
  const pointerStartRef = useRef<{ x: number; y: number; time: number } | null>(
    null
  );
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
    };
    longPressTriggeredRef.current = false;
    clearLongPress();
    if (onLongPressArpeggio) {
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTriggeredRef.current = true;
        hapticSwipe();
        onLongPressArpeggio();
      }, 420);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    if (dx > 14 || dy > 14) {
      clearLongPress();
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    clearLongPress();
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || longPressTriggeredRef.current) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const dt = performance.now() - start.time;
    if (dt < 550 && Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      hapticSwipe();
      if (dx < 0) {
        onSwipeNext?.();
      } else {
        onSwipePrev?.();
      }
    }
  };

  const funcDot = getHarmonicFunctionDot(currentPrompt.romanNumeral);
  const visualAccent =
    justCompleted || challengeHitCurrent
      ? 'emerald'
      : currentPrompt.romanNumeral &&
          /^(V|vii)/i.test(currentPrompt.romanNumeral)
        ? 'amber'
        : 'sky';

  return (
    <section
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={clearLongPress}
      className="studio-stage-bg flex-1 min-h-0 flex flex-col items-center justify-center px-3 sm:px-8 py-1.5 sm:py-3 relative overflow-hidden touch-pan-y select-none"
    >
      {/* Live Web Audio Acoustic Harmonic Ribbon Visualizer */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-28 sm:h-36 opacity-80">
        <AudioVisualizer accent={visualAccent} />
      </div>

      {/* Dynamic Focus Progression Bar with Color-Coded Functional Harmony */}
      {progressionChords && progressionChords.length > 0 && (
        <div className="compact-hide-short relative z-10 w-full max-w-3xl mb-3 flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {progressionChords.map((chord, idx) => {
            const isCurrent = idx === progressionIndex;
            const isNext =
              idx === (progressionIndex + 1) % progressionChords.length;
            const isPast = idx < progressionIndex;
            const roman = progressionRomans?.[idx];
            const fnInfo = getHarmonicFunctionDot(roman);

            // Dynamic Focus opacity hierarchy (Tomplay / Flowkey visual flow)
            const focusOpacity = isCurrent
              ? 'opacity-100 scale-[1.03]'
              : isNext
                ? 'opacity-75 hover:opacity-100'
                : isPast
                  ? 'opacity-35 hover:opacity-80'
                  : 'opacity-45 hover:opacity-85';

            return (
              <button
                key={`${chord}-${idx}`}
                type="button"
                onClick={() => {
                  hapticSwipe();
                  onSelectProgressionIndex?.(idx);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-medium shrink-0 transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${focusOpacity} ${
                  isCurrent
                    ? loopPlaying
                      ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/50 shadow-sm'
                      : 'theme-pill-active bg-slate-100 text-slate-950 font-semibold shadow-sm'
                    : 'theme-pill bg-white/[0.03] text-slate-300 border border-white/[0.06]'
                }`}
                title={fnInfo.label || chord}
              >
                {roman && (
                  <span className="inline-flex items-center gap-1">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${fnInfo.dotClass}`}
                    />
                    <span
                      className={`text-[10px] font-mono-studio ${
                        isCurrent ? 'opacity-75' : 'opacity-60'
                      }`}
                    >
                      {roman}
                    </span>
                  </span>
                )}
                <span>{chord}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Stage: Generous Whitespace + Left Telemetry | Floating Hero Chord | Right Dimmed NEXT */}
      <div className="relative z-10 w-full max-w-4xl grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-10">
        {/* Left Context Column */}
        <div className="flex flex-col items-end justify-center text-right pr-1 sm:pr-2">
          {(mode === 'voice-leading' ||
            mode === 'diatonic-random' ||
            mode === 'chromatic-random') &&
            currentPrompt.voiceLeadingStats && (
              <div className="flex flex-col items-end gap-1">
                <span className="text-[10px] font-mono-studio uppercase tracking-[0.18em] theme-text-muted text-slate-500">
                  {mode === 'chromatic-random'
                    ? 'Tymoczko 最優解'
                    : 'Voice Leading'}
                </span>
                {currentPrompt.voiceLeadingStats.movements.length > 0 ? (
                  <div className="flex flex-wrap justify-end gap-1.5 text-[11px] tabular-nums">
                    <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      共同 {currentPrompt.voiceLeadingStats.commonCount}
                    </span>
                    <span className="opacity-30">·</span>
                    <span className="inline-flex items-center gap-1 text-sky-400 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                      移動 {currentPrompt.voiceLeadingStats.totalSemitones} 半音
                    </span>
                    {mode === 'chromatic-random' && (
                      <>
                        <span className="hidden sm:inline opacity-30">·</span>
                        <span className="hidden sm:inline font-mono-studio text-slate-400 text-[10px]">
                          L₂ {currentPrompt.voiceLeadingStats.l2Distance}
                        </span>
                      </>
                    )}
                  </div>
                ) : (
                  <span className="text-[11px] theme-text-muted text-slate-500">
                    起始聲部
                  </span>
                )}

                {showHints &&
                  currentPrompt.voiceLeadingStats.movements.length > 0 && (
                    <div className="compact-hide-short hidden md:flex flex-wrap justify-end gap-1 mt-0.5 max-w-[240px]">
                      {currentPrompt.voiceLeadingStats.movements.map(
                        (mv, i) => {
                          const isStay = mv.delta === 0;
                          const sign =
                            mv.delta > 0 ? `+${mv.delta}` : `${mv.delta}`;
                          return (
                            <span
                              key={`${mv.from}-${mv.to}-${i}`}
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-studio tabular-nums ${
                                isStay
                                  ? 'bg-amber-400/12 text-amber-400'
                                  : 'bg-sky-400/10 text-sky-400'
                              }`}
                            >
                              {isStay
                                ? `${mv.toLabel}=`
                                : `${mv.fromLabel}→${mv.toLabel} (${sign})`}
                            </span>
                          );
                        }
                      )}
                    </div>
                  )}
              </div>
            )}

          {mode === 'drill' && (
            <span className="theme-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.07] text-[11px] text-slate-400">
              {showHints ? (
                <>
                  <Eye className="w-3 h-3" />
                  {blindRevealed ? '已提示' : '教學模式'}
                </>
              ) : (
                <>
                  <EyeOff className="w-3 h-3" />
                  盲測中
                </>
              )}
            </span>
          )}

          {mode === 'challenge' && (
            <div className="flex flex-col items-end gap-1.5">
              <span className="text-[10px] font-mono-studio uppercase tracking-widest text-slate-500">
                {challengeActive ? '拍點' : '就緒'}
              </span>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: beatsPerChord }).map((_, i) => {
                  const isActiveBeat = challengeActive && i === challengeBeat;
                  const isPastBeat = challengeActive && i < challengeBeat;
                  return (
                    <span
                      key={i}
                      className={`rounded-full transition-all duration-100 ${
                        i === 0
                          ? 'w-3 h-3 sm:w-3.5 sm:h-3.5'
                          : 'w-2.5 h-2.5 sm:w-3 sm:h-3'
                      } ${
                        challengeHitCurrent
                          ? 'bg-emerald-400'
                          : isActiveBeat
                            ? i === 0
                              ? 'bg-amber-400 scale-125'
                              : 'bg-sky-400 scale-115'
                            : isPastBeat
                              ? 'bg-slate-600'
                              : 'bg-white/10'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Center Floating Hero Chord (Bold Whitespace, Editorial Restraint, Zero Heavy Box) */}
        <div
          key={currentPrompt.id}
          className={`compact-chord-card animate-chord-pop relative flex flex-col items-center justify-center px-7 sm:px-14 py-3 sm:py-5 rounded-[28px] transition-all duration-200 ${
            justCompleted || challengeHitCurrent
              ? 'bg-emerald-400/[0.08] ring-1 ring-emerald-400/40'
              : 'bg-transparent'
          }`}
        >
          {(justCompleted || challengeHitCurrent) && (
            <CheckCircle2 className="absolute -top-2 -right-2 w-5 h-5 text-emerald-400 bg-black rounded-full" />
          )}

          {/* Oversized High-Contrast Chord Symbol + Interactive Functional Roman Numeral */}
          <div className="flex items-baseline gap-2.5 sm:gap-3.5">
            {currentPrompt.romanNumeral && (
              <button
                type="button"
                onClick={() => {
                  hapticSwipe();
                  onInspectKey?.();
                }}
                className="group/rom inline-flex items-center gap-1.5 text-sm sm:text-base font-mono-studio font-semibold text-violet-400 hover:text-violet-300 transition cursor-pointer"
                title={`${funcDot.label} · 點擊前往五度圈查閱此調性`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${funcDot.dotClass}`} />
                <span>{currentPrompt.romanNumeral}</span>
              </button>
            )}
            <h1 className="compact-chord-title text-5xl sm:text-7xl lg:text-[5.25rem] font-extrabold tracking-tight theme-text-strong text-slate-50 leading-none">
              {currentPrompt.symbol}
            </h1>
          </div>

          {/* Inversion / Voicing Subtitle + Subtle Bi-Directional Chord Dictionary Link */}
          <div className="mt-2 flex items-center gap-2 text-xs sm:text-sm font-medium theme-text-muted text-slate-400">
            <span>
              {mode === 'challenge' && !showHints && !challengeHitCurrent
                ? isOpeningFreeVoicing
                  ? `起手盲彈（任意轉位 · ${currentPrompt.targetMidi.length} 音）`
                  : `盲彈最佳聲部連接（${currentPrompt.targetMidi.length} 音）`
                : currentPrompt.inversionLabel}
            </span>

            {onInspectChord && mode !== 'challenge' && (
              <button
                type="button"
                onClick={() => {
                  hapticSwipe();
                  onInspectChord(currentPrompt.symbol);
                }}
                className="compact-hide-short inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[10px] font-medium theme-text-muted text-slate-400 hover:text-sky-400 transition cursor-pointer"
                title={`在和弦手冊與大譜表中深度查閱 ${currentPrompt.symbol}`}
              >
                <BookOpen className="w-2.5 h-2.5" />
                <span>查閱詳情</span>
              </button>
            )}
          </div>

          {/* Target Note Pills (Musical Semantic Colors ONLY) */}
          <div className="mt-2 sm:mt-2.5 flex items-center gap-1.5 min-h-[22px]">
            {showHints || challengeHitCurrent ? (
              currentPrompt.targetMidi.map((midi, idx) => {
                const isCommon = commonSet.has(midi);
                const noteName = currentPrompt.targetNoteNames[idx];
                return (
                  <span
                    key={midi}
                    className={`px-2 py-0.5 rounded-lg text-[11px] sm:text-xs font-mono-studio font-semibold ${
                      challengeHitCurrent
                        ? 'bg-emerald-400/20 text-emerald-400'
                        : isCommon
                          ? 'bg-amber-400/15 text-amber-400'
                          : 'bg-sky-400/15 text-sky-400'
                    }`}
                  >
                    {noteName}
                  </span>
                );
              })
            ) : mode === 'challenge' ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  {currentPrompt.targetMidi.map((midi, idx) => (
                    <span
                      key={midi}
                      className={`w-2.5 h-2.5 rounded-full transition-all ${
                        idx < matchedCount
                          ? 'bg-emerald-400'
                          : 'bg-white/10 border border-white/20'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {challengeActive
                    ? `${matchedCount}/${currentPrompt.targetMidi.length} 音`
                    : '點擊「開始挑戰」後盲彈作答'}
                </span>
              </div>
            ) : (
              <span className="text-[11px] theme-text-muted text-slate-500">
                直接彈奏作答（長按可聽分解琶音）
              </span>
            )}
          </div>
        </div>

        {/* Right Dimmed NEXT Chord Preview (Dynamic Focus) */}
        <div className="flex flex-col items-start justify-center pl-1 sm:pl-2">
          {nextSymbol && (
            <button
              type="button"
              onClick={() => {
                hapticSwipe();
                onSwipeNext?.();
              }}
              className="flex items-center gap-2 sm:gap-3 opacity-35 hover:opacity-75 transition-opacity cursor-pointer text-left"
              title="點擊或向左滑動切換下一個和弦"
            >
              <ArrowRight className="w-4 h-4 theme-text-muted text-slate-500 shrink-0" />
              <div className="flex flex-col">
                <span className="text-[10px] font-mono-studio uppercase tracking-widest theme-text-muted text-slate-500">
                  Next
                </span>
                <span className="compact-next-title text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight theme-text-strong text-slate-300 leading-none">
                  {nextSymbol}
                </span>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Whisper Legend & Gesture Hint */}
      <div className="compact-hide-short relative z-10 flex items-center gap-4 mt-2.5 text-[10px] theme-text-muted text-slate-500">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          共同音
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-sky-400" />
          移動音
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          正確
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-violet-400" />
          根音 R
        </span>
        {mode !== 'challenge' && (
          <span className="hidden md:inline opacity-60">
            · 左右滑動切題 · 長按聽琶音
          </span>
        )}
      </div>
    </section>
  );
};
