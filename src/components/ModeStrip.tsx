import React from 'react';
import {
  Play,
  Square,
  Flame,
  Eye,
  EyeOff,
  Minus,
  Plus,
  Edit3,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  DrillConfig,
  PracticeMode,
  ProgressionPreset,
  RandomChordPool,
  RandomScaleType,
  SavedProgression,
  VoicingStyle,
} from '../types/music';
import { CHROMATIC_KEYS } from '../engine/theory';
import { PROGRESSION_PRESETS } from '../data/presets';

interface ModeStripProps {
  mode: PracticeMode;
  onModeChange: (mode: PracticeMode) => void;
  // Mode A
  drillConfig: DrillConfig;
  drillCompletedCount: number;
  onToggleBlindMode: () => void;
  onOpenSettings: () => void;
  // Mode B
  selectedPresetId: string;
  isCustomProgression: boolean;
  savedProgressions: SavedProgression[];
  onSelectPreset: (preset: ProgressionPreset) => void;
  onSelectSavedProgression: (saved: SavedProgression) => void;
  transposeKey: string;
  onTransposeKeyChange: (key: string) => void;
  voicingStyle: VoicingStyle;
  onVoicingStyleChange: (style: VoicingStyle) => void;
  supportsSeventhVoicings: boolean;
  vlBlindMode: boolean;
  onToggleVlBlindMode: () => void;
  vlLoopPlaying: boolean;
  onToggleVlLoop: () => void;
  // Random Modes (inside Voice Leading hub)
  randomKey: string;
  onRandomKeyChange: (key: string) => void;
  randomScaleType: RandomScaleType;
  onRandomScaleTypeChange: (scale: RandomScaleType) => void;
  diatonicPool: RandomChordPool;
  onDiatonicPoolChange: (pool: RandomChordPool) => void;
  chromaticPool: RandomChordPool;
  onChromaticPoolChange: (pool: RandomChordPool) => void;
  randomBlindMode: boolean;
  onToggleRandomBlindMode: () => void;
  // Mode C
  challengeActive: boolean;
  onToggleChallenge: () => void;
  bpm: number;
  onBpmChange: (bpm: number) => void;
  beatsPerChord: 2 | 4;
  onBeatsPerChordChange: (beats: 2 | 4) => void;
  metronomeSound: boolean;
  onToggleMetronomeSound: () => void;
  challengeShowHints: boolean;
  onToggleChallengeShowHints: () => void;
  challengeSource: 'progression' | 'drill' | 'missed';
  onChallengeSourceChange: (src: 'progression' | 'drill') => void;
  challengeStreak: number;
  challengeAvgMs: number | null;
  challengeAccuracy: number | null;
  challengeProgress: { current: number; total: number };
}

const VOICING_OPTIONS: { id: VoicingStyle; label: string }[] = [
  { id: 'close', label: '密集' },
  { id: 'shell', label: 'Shell' },
  { id: 'guide', label: '3-7' },
  { id: 'rootless', label: '無根音' },
  { id: 'drop2', label: 'Drop 2' },
];

const VL_SUBMODES: { id: PracticeMode; label: string }[] = [
  { id: 'voice-leading', label: '經典進行' },
  { id: 'diatonic-random', label: '同調隨機' },
  { id: 'chromatic-random', label: '不限調' },
  { id: 'cube-dance', label: 'Cube Dance' },
];

export const ModeStrip: React.FC<ModeStripProps> = ({
  mode,
  onModeChange,
  drillConfig,
  drillCompletedCount,
  onToggleBlindMode,
  onOpenSettings,
  selectedPresetId,
  isCustomProgression,
  savedProgressions,
  onSelectPreset,
  onSelectSavedProgression,
  transposeKey,
  onTransposeKeyChange,
  voicingStyle,
  onVoicingStyleChange,
  supportsSeventhVoicings,
  vlBlindMode,
  onToggleVlBlindMode,
  vlLoopPlaying,
  onToggleVlLoop,
  randomKey,
  onRandomKeyChange,
  randomScaleType,
  onRandomScaleTypeChange,
  diatonicPool,
  onDiatonicPoolChange,
  chromaticPool,
  onChromaticPoolChange,
  randomBlindMode,
  onToggleRandomBlindMode,
  challengeActive,
  onToggleChallenge,
  bpm,
  onBpmChange,
  beatsPerChord,
  onBeatsPerChordChange,
  metronomeSound,
  onToggleMetronomeSound,
  challengeShowHints,
  onToggleChallengeShowHints,
  challengeSource,
  onChallengeSourceChange,
  challengeStreak,
  challengeAvgMs,
  challengeAccuracy,
  challengeProgress,
}) => {
  // Mode A: Chord & Inversion Drill
  if (mode === 'drill') {
    const orderText =
      drillConfig.keyOrder === 'circle'
        ? '五度圈'
        : drillConfig.keyOrder === 'random'
          ? '隨機 12 調'
          : `自選 ${drillConfig.selectedKeys.length} 調`;

    return (
      <div className="compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 border-b border-white/[0.06] bg-[#030712]/80 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleBlindMode}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition cursor-pointer ${
              drillConfig.blindMode
                ? 'bg-slate-100 border-slate-100 text-slate-950 font-semibold'
                : 'bg-white/[0.04] border-white/[0.08] text-slate-300 hover:text-slate-100'
            }`}
          >
            {drillConfig.blindMode ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>盲測中</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>教學（含指法）</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] text-xs text-slate-300 transition cursor-pointer"
          >
            <span>{orderText}</span>
            <span className="text-slate-600">·</span>
            <span>{drillConfig.chordTypes.length} 種和弦</span>
            <span className="text-slate-600">·</span>
            <span>{drillConfig.inversions.length} 種轉位</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs text-slate-400 tabular-nums">
          <span>
            本輪完成 <strong className="text-slate-100">{drillCompletedCount}</strong>
          </span>
        </div>
      </div>
    );
  }

  // Unified Voice Leading Hub: Classic Progression | Same-Key Random | Free-Key Chromatic
  if (
    mode === 'voice-leading' ||
    mode === 'diatonic-random' ||
    mode === 'chromatic-random'
  ) {
    const popPresets = PROGRESSION_PRESETS.filter((p) => p.category === 'pop');
    const rockPresets = PROGRESSION_PRESETS.filter((p) => p.category === 'rock');
    const jazzPresets = PROGRESSION_PRESETS.filter((p) => p.category === 'jazz');

    const isClassic = mode === 'voice-leading';
    const isDiatonic = mode === 'diatonic-random';
    const isChromatic = mode === 'chromatic-random';
    const activePool = isChromatic ? chromaticPool : diatonicPool;
    const onPoolChange = isChromatic
      ? onChromaticPoolChange
      : onDiatonicPoolChange;
    const isBlind = isClassic ? vlBlindMode : randomBlindMode;
    const onToggleBlind = isClassic
      ? onToggleVlBlindMode
      : onToggleRandomBlindMode;

    return (
      <div className="compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 border-b border-white/[0.06] bg-[#030712]/80 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Sub-mode Segmented Switcher (Monochrome Studio Pill) */}
          <div className="flex items-center bg-white/[0.04] p-0.5 rounded-lg border border-white/[0.08]">
            {VL_SUBMODES.map((sm) => {
              const active = mode === sm.id;
              return (
                <button
                  key={sm.id}
                  type="button"
                  onClick={() => onModeChange(sm.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {sm.label}
                </button>
              );
            })}
          </div>

          {/* Classic Progression Controls */}
          {isClassic && (
            <>
              <select
                value={isCustomProgression ? '__custom__' : selectedPresetId}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__custom__') {
                    onOpenSettings();
                    return;
                  }
                  if (val.startsWith('saved:')) {
                    const savedId = val.slice(6);
                    const foundSaved = savedProgressions.find(
                      (s) => s.id === savedId
                    );
                    if (foundSaved) onSelectSavedProgression(foundSaved);
                    return;
                  }
                  const found = PROGRESSION_PRESETS.find((p) => p.id === val);
                  if (found) onSelectPreset(found);
                }}
                aria-label="選擇和弦進行預設包"
                className="px-2 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs font-medium text-slate-100 focus:outline-none focus:border-white/30 cursor-pointer max-w-[145px] lg:max-w-[205px] h-7 truncate"
              >
                {savedProgressions.length > 0 && (
                  <optgroup label="我的收藏" className="bg-slate-950">
                    {savedProgressions.map((s) => (
                      <option
                        key={s.id}
                        value={`saved:${s.id}`}
                        className="bg-slate-950 text-slate-100"
                      >
                        ★ {s.name} ({s.chords.join(' ')})
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="流行必練" className="bg-slate-950">
                  {popPresets.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                      className="bg-slate-950 text-slate-100"
                    >
                      {p.name} ({p.roman})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="搖滾必練" className="bg-slate-950">
                  {rockPresets.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                      className="bg-slate-950 text-slate-100"
                    >
                      {p.name} ({p.roman})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="爵士／進階" className="bg-slate-950">
                  {jazzPresets.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                      className="bg-slate-950 text-slate-100"
                    >
                      {p.name} ({p.roman})
                    </option>
                  ))}
                </optgroup>
                {isCustomProgression && (
                  <option
                    value="__custom__"
                    className="bg-slate-950 text-slate-100"
                  >
                    自訂和弦進行
                  </option>
                )}
              </select>

              <button
                type="button"
                onClick={onOpenSettings}
                className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-300 transition cursor-pointer"
                title="自訂／收藏和弦進行"
                aria-label="自訂和弦進行"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>

              {/* 1-Click Transpose */}
              <div className="flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-2 py-0.5 h-7">
                <span className="text-[10px] text-slate-500 hidden sm:inline">
                  調
                </span>
                <select
                  value={transposeKey}
                  onChange={(e) => onTransposeKeyChange(e.target.value)}
                  aria-label="一鍵移調"
                  className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer"
                >
                  {CHROMATIC_KEYS.map((k) => (
                    <option
                      key={k}
                      value={k}
                      className="bg-slate-950 text-slate-100"
                    >
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              {/* Loop Audition + Compact BPM */}
              <button
                type="button"
                onClick={onToggleVlLoop}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer h-7 ${
                  vlLoopPlaying
                    ? 'bg-slate-100 border-slate-100 text-slate-950 font-semibold'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-slate-200'
                }`}
                title="依 BPM 循環試聽整段聲部連接"
              >
                {vlLoopPlaying ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>停止</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span className="hidden sm:inline">試聽</span>
                  </>
                )}
              </button>

              <div className="hidden xl:flex items-center bg-white/[0.03] border border-white/[0.08] rounded-lg p-0.5 h-7">
                <button
                  type="button"
                  onClick={() => onBpmChange(Math.max(40, bpm - 5))}
                  className="p-0.5 text-slate-400 hover:text-slate-100 cursor-pointer"
                  aria-label="降低試聽 BPM"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="px-1 text-[11px] font-mono text-slate-300 tabular-nums">
                  {bpm}
                </span>
                <button
                  type="button"
                  onClick={() => onBpmChange(Math.min(160, bpm + 5))}
                  className="p-0.5 text-slate-400 hover:text-slate-100 cursor-pointer"
                  aria-label="提高試聽 BPM"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </>
          )}

          {/* Diatonic Random Controls */}
          {isDiatonic && (
            <div className="flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-2 py-0.5 h-7">
              <select
                value={randomKey}
                onChange={(e) => onRandomKeyChange(e.target.value)}
                aria-label="選擇同調隨機調性"
                className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer"
              >
                {CHROMATIC_KEYS.map((k) => (
                  <option
                    key={k}
                    value={k}
                    className="bg-slate-950 text-slate-100"
                  >
                    {k}
                  </option>
                ))}
              </select>
              <span className="text-slate-700">/</span>
              <select
                value={randomScaleType}
                onChange={(e) =>
                  onRandomScaleTypeChange(e.target.value as RandomScaleType)
                }
                aria-label="選擇大調或小調音階"
                className="bg-transparent text-xs text-slate-300 focus:outline-none cursor-pointer"
              >
                <option value="major" className="bg-slate-950 text-slate-100">
                  大調
                </option>
                <option
                  value="natural-minor"
                  className="bg-slate-950 text-slate-100"
                >
                  自然小調
                </option>
                <option
                  value="harmonic-minor"
                  className="bg-slate-950 text-slate-100"
                >
                  和聲小調
                </option>
              </select>
            </div>
          )}

          {/* Pool Selector for Diatonic & Chromatic Random */}
          {(isDiatonic || isChromatic) && (
            <div className="flex items-center bg-white/[0.04] p-0.5 rounded-lg border border-white/[0.08] h-7">
              {(
                [
                  { id: 'triads', label: '三和弦' },
                  { id: 'sevenths', label: '七和弦' },
                  { id: 'both', label: '混合' },
                ] as { id: RandomChordPool; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onPoolChange(opt.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition cursor-pointer ${
                    activePool === opt.id
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Blind / Hint Toggle (monochrome) */}
          <button
            type="button"
            onClick={onToggleBlind}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer h-7 ${
              isBlind
                ? 'bg-slate-100 border-slate-100 text-slate-950 font-semibold'
                : 'bg-white/[0.04] border-white/[0.08] text-slate-400 hover:text-slate-100'
            }`}
            title="切換顯示鍵盤提示或盲測模式（彈錯時自動亮燈）"
          >
            {isBlind ? (
              <>
                <EyeOff className="w-3 h-3" />
                <span>盲測</span>
              </>
            ) : (
              <>
                <Eye className="w-3 h-3" />
                <span className="hidden sm:inline">提示</span>
              </>
            )}
          </button>
        </div>

        {/* Voicing Style Switcher (Monochrome Active Pill) */}
        <div className="flex items-center shrink-0 bg-white/[0.04] p-0.5 rounded-lg border border-white/[0.08] h-7">
          {VOICING_OPTIONS.map((opt) => {
            const disabled = opt.id !== 'close' && !supportsSeventhVoicings;
            const active = voicingStyle === opt.id && !disabled;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled}
                onClick={() => onVoicingStyleChange(opt.id)}
                title={
                  disabled
                    ? '目前進行為純三和弦，此排列方式僅適用於七和弦'
                    : undefined
                }
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-slate-100 text-slate-950 font-semibold cursor-pointer'
                    : disabled
                      ? 'text-slate-600 opacity-40 cursor-not-allowed'
                      : 'text-slate-400 hover:text-slate-100 cursor-pointer'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Mode C: Tempo Challenge Strip (Clean Studio Monochrome + live metric HUD)
  return (
    <div className="compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 border-b border-white/[0.06] bg-[#030712]/80 overflow-x-auto no-scrollbar">
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleChallenge}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
            challengeActive
              ? 'bg-rose-500/20 border border-rose-400/50 text-rose-200 hover:bg-rose-500/30'
              : 'bg-slate-100 hover:bg-white text-slate-950'
          }`}
        >
          {challengeActive ? (
            <>
              <Square className="w-3 h-3 fill-current" />
              <span>停止</span>
            </>
          ) : (
            <>
              <Play className="w-3 h-3 fill-current" />
              <span>開始挑戰</span>
            </>
          )}
        </button>

        {/* BPM Control 40-160 */}
        <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => onBpmChange(Math.max(40, bpm - 5))}
            disabled={bpm <= 40}
            className="p-1 text-slate-400 hover:text-slate-100 disabled:opacity-30 cursor-pointer"
            aria-label="降低 BPM"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="px-1.5 text-xs font-mono font-semibold text-slate-100 tabular-nums">
            {bpm} <span className="text-[10px] text-slate-500">BPM</span>
          </span>
          <button
            type="button"
            onClick={() => onBpmChange(Math.min(160, bpm + 5))}
            disabled={bpm >= 160}
            className="p-1 text-slate-400 hover:text-slate-100 disabled:opacity-30 cursor-pointer"
            aria-label="提高 BPM"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        {/* 2 or 4 Beats per chord */}
        <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-lg p-0.5 text-[11px]">
          {([2, 4] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => onBeatsPerChordChange(b)}
              disabled={challengeActive}
              className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer disabled:opacity-50 ${
                beatsPerChord === b
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {b} 拍
            </button>
          ))}
        </div>

        {/* Source toggle */}
        <div className="hidden md:flex items-center bg-white/[0.04] border border-white/[0.08] rounded-lg p-0.5 text-[11px]">
          <button
            type="button"
            disabled={challengeActive}
            onClick={() => onChallengeSourceChange('progression')}
            className={`px-2 py-0.5 rounded-md transition cursor-pointer disabled:opacity-50 ${
              challengeSource === 'progression'
                ? 'bg-slate-100 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            進行曲庫
          </button>
          <button
            type="button"
            disabled={challengeActive}
            onClick={() => onChallengeSourceChange('drill')}
            className={`px-2 py-0.5 rounded-md transition cursor-pointer disabled:opacity-50 ${
              challengeSource === 'drill'
                ? 'bg-slate-100 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            隨機題庫
          </button>
        </div>

        {challengeSource === 'missed' && (
          <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/40 text-[11px] text-rose-300 font-medium">
            錯題重練
          </span>
        )}

        <button
          type="button"
          onClick={onToggleChallengeShowHints}
          className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
            !challengeShowHints
              ? 'bg-slate-100 border-slate-100 text-slate-950 font-semibold'
              : 'bg-white/[0.04] border-white/[0.08] text-slate-400 hover:text-slate-100'
          }`}
          title="切換限時挑戰為盲測（不亮答案）或顯示鍵盤提示"
        >
          {challengeShowHints ? (
            <>
              <Eye className="w-3 h-3" />
              <span>提示</span>
            </>
          ) : (
            <>
              <EyeOff className="w-3 h-3" />
              <span>盲測</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleMetronomeSound}
          className="p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300 hover:bg-white/[0.08] cursor-pointer"
          title={metronomeSound ? '關閉節拍器音效' : '開啟節拍器音效'}
        >
          {metronomeSound ? (
            <Volume2 className="w-3.5 h-3.5 text-slate-200" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-slate-500" />
          )}
        </button>
      </div>

      {/* Live Challenge Metrics HUD */}
      <div className="flex items-center gap-3 text-xs tabular-nums shrink-0">
        <span className="flex items-center gap-1 text-slate-200 font-semibold">
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          {challengeStreak}
        </span>
        <span className="text-slate-500">
          反應{' '}
          <strong className="text-slate-200 font-mono">
            {challengeAvgMs !== null ? `${challengeAvgMs}ms` : '—'}
          </strong>
        </span>
        <span className="text-slate-500">
          準確率{' '}
          <strong className="text-emerald-400 font-mono">
            {challengeAccuracy !== null ? `${challengeAccuracy}%` : '—'}
          </strong>
        </span>
        <span className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-slate-300 font-mono">
          {challengeProgress.current}/{challengeProgress.total}
        </span>
      </div>
    </div>
  );
};
