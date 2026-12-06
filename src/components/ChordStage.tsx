import React from 'react';
import { CheckCircle2, Eye, EyeOff, ArrowRight } from 'lucide-react';
import type { ChordPrompt, PracticeMode } from '../types/music';

interface ChordStageProps {
  mode: PracticeMode;
  currentPrompt: ChordPrompt;
  nextSymbol: string | null;
  showHints: boolean;
  blindRevealed: boolean;
  justCompleted: boolean;
  // Progression preview strip (Mode B or progression-based Mode C)
  progressionChords?: string[];
  progressionRomans?: (string | undefined)[];
  progressionIndex?: number;
  onSelectProgressionIndex?: (idx: number) => void;
  loopPlaying?: boolean;
  // Tempo Challenge beat pulse & blind voicing progress
  challengeActive?: boolean;
  challengeBeat?: number; // 0-based beat index within current chord
  beatsPerChord?: number;
  challengeHitCurrent?: boolean;
  matchedCount?: number;
  isOpeningFreeVoicing?: boolean;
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
}) => {
  const commonSet = new Set(currentPrompt.commonMidi);

  return (
    <section className="flex-1 min-h-0 flex flex-col items-center justify-center px-3 sm:px-6 py-1 sm:py-2 relative overflow-hidden">
      {/* Progression Bar with Roman Numerals (Voice Leading) */}
      {progressionChords && progressionChords.length > 0 && (
        <div className="compact-prog-strip w-full max-w-3xl mb-1.5 sm:mb-2 flex items-center justify-center gap-1 overflow-x-auto no-scrollbar py-0.5">
          {progressionChords.map((chord, idx) => {
            const isCurrent = idx === progressionIndex;
            const roman = progressionRomans?.[idx];
            return (
              <button
                key={`${chord}-${idx}`}
                type="button"
                onClick={() => onSelectProgressionIndex?.(idx)}
                className={`px-2 py-0.5 rounded-md text-[11px] sm:text-xs font-medium shrink-0 transition cursor-pointer flex items-center gap-1 ${
                  isCurrent
                    ? loopPlaying
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/60'
                      : 'bg-sky-500/20 text-sky-300 border border-sky-400/50'
                    : 'bg-slate-900/70 text-slate-500 hover:text-slate-300 border border-slate-800/80'
                }`}
              >
                {roman && (
                  <span className="text-[10px] font-mono opacity-65">
                    {roman}
                  </span>
                )}
                <span>{chord}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Chord Display Grid: Left Info | Center HUGE Chord | Right NEXT Preview */}
      <div className="w-full max-w-4xl grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-6">
        {/* Left Context Column */}
        <div className="flex flex-col items-end justify-center text-right pr-1 sm:pr-2">
          {(mode === 'voice-leading' ||
            mode === 'diatonic-random' ||
            mode === 'chromatic-random') &&
            currentPrompt.voiceLeadingStats && (
              <div className="flex flex-col items-end gap-1">
                <span className="text-[10px] sm:text-xs font-medium uppercase tracking-wider text-slate-500">
                  {mode === 'chromatic-random'
                    ? 'Tymoczko 最優解'
                    : 'Voice Leading'}
                </span>
                {currentPrompt.voiceLeadingStats.movements.length > 0 ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/30 text-[11px] font-medium text-amber-300 tabular-nums">
                      共同音 {currentPrompt.voiceLeadingStats.commonCount}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/30 text-[11px] font-medium text-sky-300 tabular-nums">
                      移動 {currentPrompt.voiceLeadingStats.totalSemitones} 半音
                    </span>
                    {mode === 'chromatic-random' && (
                      <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300 tabular-nums">
                        L₂ {currentPrompt.voiceLeadingStats.l2Distance}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    起始聲部定位
                  </span>
                )}

                {/* Per-voice movement details e.g. C4→B3 (-1), F3= */}
                {showHints &&
                  currentPrompt.voiceLeadingStats.movements.length > 0 && (
                    <div className="compact-hide-short hidden sm:flex flex-wrap justify-end gap-1 mt-0.5 max-w-[230px]">
                      {currentPrompt.voiceLeadingStats.movements.map(
                        (mv, i) => {
                          const isStay = mv.delta === 0;
                          const sign = mv.delta > 0 ? `+${mv.delta}` : `${mv.delta}`;
                          return (
                            <span
                              key={`${mv.from}-${mv.to}-${i}`}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border ${
                                isStay
                                  ? 'bg-amber-500/10 border-amber-400/25 text-amber-300/90'
                                  : 'bg-slate-900/90 border-slate-700/80 text-sky-300'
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
            <div className="flex flex-col items-end gap-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[11px] text-slate-300">
                {showHints ? (
                  <>
                    <Eye className="w-3 h-3 text-sky-400" />
                    {blindRevealed ? '盲測提示已開啟' : '教學模式'}
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3 h-3 text-amber-400" />
                    盲測中
                  </>
                )}
              </span>
            </div>
          )}

          {mode === 'challenge' && (
            <div className="flex flex-col items-end gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-slate-500">
                {challengeActive ? '拍點倒數' : '準備就緒'}
              </span>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: beatsPerChord }).map((_, i) => {
                  const isActiveBeat = challengeActive && i === challengeBeat;
                  const isPastBeat = challengeActive && i < challengeBeat;
                  return (
                    <span
                      key={i}
                      className={`rounded-full transition-all duration-100 ${
                        i === 0 ? 'w-3 h-3 sm:w-3.5 sm:h-3.5' : 'w-2.5 h-2.5 sm:w-3 sm:h-3'
                      } ${
                        challengeHitCurrent
                          ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]'
                          : isActiveBeat
                            ? i === 0
                              ? 'bg-amber-400 scale-125 shadow-[0_0_10px_rgba(251,191,36,0.8)]'
                              : 'bg-sky-400 scale-115 shadow-[0_0_8px_rgba(56,189,248,0.7)]'
                            : isPastBeat
                              ? 'bg-slate-600'
                              : 'bg-slate-800 border border-slate-700'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Center HUGE Current Chord */}
        <div
          key={currentPrompt.id}
          className={`compact-chord-card animate-chord-pop relative flex flex-col items-center justify-center px-5 sm:px-10 py-2 sm:py-3.5 rounded-2xl border transition-all duration-150 ${
            justCompleted || challengeHitCurrent
              ? 'bg-emerald-500/12 border-emerald-400/50 shadow-[0_0_30px_rgba(16,185,129,0.18)]'
              : 'bg-slate-900/60 border-slate-800/90'
          }`}
        >
          {/* Status Icon on Hit */}
          {(justCompleted || challengeHitCurrent) && (
            <CheckCircle2 className="absolute -top-2.5 -right-2.5 w-6 h-6 text-emerald-400 bg-slate-950 rounded-full" />
          )}

          {/* Oversized High-Contrast Chord Symbol + Roman Numeral Badge */}
          <div className="flex items-baseline gap-2 sm:gap-3">
            {currentPrompt.romanNumeral && (
              <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-400/35 text-xs sm:text-sm font-mono font-semibold text-indigo-300 select-none">
                {currentPrompt.romanNumeral}
              </span>
            )}
            <h1 className="compact-chord-title text-5xl sm:text-7xl lg:text-8xl font-extrabold tracking-tight text-slate-50 leading-none select-none">
              {currentPrompt.symbol}
            </h1>
          </div>

          {/* Inversion / Voicing Subtitle */}
          <div className="compact-stage-gap mt-1 sm:mt-2 flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-400">
            <span>
              {mode === 'challenge' && !showHints && !challengeHitCurrent
                ? isOpeningFreeVoicing
                  ? `起手盲彈（任意轉位 · ${currentPrompt.targetMidi.length} 音）`
                  : `盲彈最佳 Voice Leading（${currentPrompt.targetMidi.length} 音）`
                : currentPrompt.inversionLabel}
            </span>
          </div>

          {/* Target Note Pills (hidden during blind mode until hit/error) */}
          <div className="compact-stage-gap mt-1 sm:mt-2 flex items-center gap-1.5 min-h-[18px]">
            {showHints || challengeHitCurrent ? (
              currentPrompt.targetMidi.map((midi, idx) => {
                const isCommon = commonSet.has(midi);
                const noteName = currentPrompt.targetNoteNames[idx];
                return (
                  <span
                    key={midi}
                    className={`px-1.5 py-0.5 rounded text-[11px] sm:text-xs font-mono font-semibold border ${
                      challengeHitCurrent
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                        : isCommon
                          ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                          : 'bg-sky-500/15 border-sky-400/40 text-sky-300'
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
                          ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]'
                          : 'bg-slate-800 border border-slate-600'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {challengeActive
                    ? `請選出 ${currentPrompt.targetMidi.length} 個琴鍵 (${matchedCount}/${currentPrompt.targetMidi.length})`
                    : '點擊「開始挑戰」後盲彈作答'}
                </span>
              </div>
            ) : (
              <span className="text-[11px] text-slate-500 italic">
                請憑樂理直接彈奏（彈錯時自動亮燈提示）
              </span>
            )}
          </div>
        </div>

        {/* Right Semi-Transparent NEXT Chord Preview */}
        <div className="flex flex-col items-start justify-center pl-1 sm:pl-2 select-none">
          {nextSymbol && (
            <div className="flex items-center gap-2 sm:gap-3 opacity-50 transition-opacity hover:opacity-75">
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-slate-500 shrink-0" />
              <div className="flex flex-col">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                  Next
                </span>
                <span className="compact-next-title text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-300 leading-none">
                  {nextSymbol}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Mobile Legend (visible below lg, hidden on ultra-short landscape phones) */}
      <div className="compact-hide-short flex lg:hidden items-center gap-3 mt-1.5 text-[10px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          共同音
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-sky-400" />
          新音
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          正確
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-rose-400" />
          彈錯
        </span>
      </div>
    </section>
  );
};
