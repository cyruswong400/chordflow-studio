import React, { useState } from 'react';
import { X, Check, AlertCircle, BookmarkPlus, Trash2 } from 'lucide-react';
import type {
  ChordQualityId,
  DrillConfig,
  InversionLevel,
  KeyOrderMode,
  PracticeMode,
  ProgressionPreset,
  RandomChordPool,
  RandomScaleType,
  SavedProgression,
  VoicingStyle,
} from '../types/music';
import {
  CHORD_QUALITIES,
  CHROMATIC_KEYS,
  CIRCLE_OF_FIFTHS_KEYS,
  INVERSION_LABELS,
  parseProgressionInput,
} from '../engine/theory';
import { PROGRESSION_PRESETS } from '../data/presets';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  mode: PracticeMode;
  // Mode A
  drillConfig: DrillConfig;
  onDrillConfigChange: (next: DrillConfig) => void;
  // Mode B
  selectedPresetId: string;
  isCustomProgression: boolean;
  customProgressionText: string;
  savedProgressions: SavedProgression[];
  onApplyCustomProgression: (rawText: string, chords: string[]) => void;
  onSaveCustomProgression: (name: string, chords: string[]) => void;
  onSelectSavedProgression: (saved: SavedProgression) => void;
  onDeleteSavedProgression: (id: string) => void;
  onSelectPreset: (preset: ProgressionPreset) => void;
  transposeKey: string;
  onTransposeKeyChange: (key: string) => void;
  voicingStyle: VoicingStyle;
  onVoicingStyleChange: (style: VoicingStyle) => void;
  supportsSeventhVoicings: boolean;
  vlBlindMode: boolean;
  onToggleVlBlindMode: () => void;
  // Random modes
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
  bpm: number;
  onBpmChange: (bpm: number) => void;
  beatsPerChord: 2 | 4;
  onBeatsPerChordChange: (beats: 2 | 4) => void;
  challengeLength: number;
  onChallengeLengthChange: (len: number) => void;
  challengeShowHints: boolean;
  onToggleChallengeShowHints: () => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  onClose,
  mode,
  drillConfig,
  onDrillConfigChange,
  selectedPresetId,
  isCustomProgression,
  customProgressionText,
  savedProgressions,
  onApplyCustomProgression,
  onSaveCustomProgression,
  onSelectSavedProgression,
  onDeleteSavedProgression,
  onSelectPreset,
  transposeKey,
  onTransposeKeyChange,
  voicingStyle,
  onVoicingStyleChange,
  supportsSeventhVoicings,
  vlBlindMode,
  onToggleVlBlindMode,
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
  bpm,
  onBpmChange,
  beatsPerChord,
  onBeatsPerChordChange,
  challengeLength,
  onChallengeLengthChange,
  challengeShowHints,
  onToggleChallengeShowHints,
}) => {
  const [customDraft, setCustomDraft] = useState(
    customProgressionText || 'Cmaj7 | Am7 | Dm7 | G7'
  );
  const [customName, setCustomName] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  if (!open) return null;

  const toggleChordType = (id: ChordQualityId) => {
    const exists = drillConfig.chordTypes.includes(id);
    if (exists && drillConfig.chordTypes.length === 1) return; // keep at least one
    const next = exists
      ? drillConfig.chordTypes.filter((c) => c !== id)
      : [...drillConfig.chordTypes, id];
    onDrillConfigChange({ ...drillConfig, chordTypes: next });
  };

  const toggleInversion = (inv: InversionLevel) => {
    const exists = drillConfig.inversions.includes(inv);
    if (exists && drillConfig.inversions.length === 1) return;
    const next = exists
      ? drillConfig.inversions.filter((i) => i !== inv)
      : [...drillConfig.inversions, inv].sort((a, b) => a - b);
    onDrillConfigChange({ ...drillConfig, inversions: next });
  };

  const toggleKey = (key: string) => {
    const exists = drillConfig.selectedKeys.includes(key);
    if (exists && drillConfig.selectedKeys.length === 1) return;
    const next = exists
      ? drillConfig.selectedKeys.filter((k) => k !== key)
      : [...drillConfig.selectedKeys, key];
    onDrillConfigChange({
      ...drillConfig,
      keyOrder: 'selected',
      selectedKeys: next,
    });
  };

  const handleApplyCustom = (alsoSave = false) => {
    const parsed = parseProgressionInput(customDraft);
    if (parsed.length < 2) {
      setCustomError('請輸入至少 2 個有效和弦（例如：Cmaj7 | Am7 | Dm7 | G7）');
      return;
    }
    setCustomError(null);
    if (alsoSave) {
      const label =
        customName.trim() || `自訂進行 (${parsed.slice(0, 3).join('-')})`;
      onSaveCustomProgression(label, parsed);
      setCustomName('');
    }
    onApplyCustomProgression(customDraft, parsed);
    onClose();
  };

  const parsedPreview = parseProgressionInput(customDraft);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-slate-950 border-l border-slate-800 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-50">
            {mode === 'drill' && '和弦閃卡題庫設定'}
            {mode === 'voice-leading' && 'Voice Leading 進行與排列設定'}
            {mode === 'diatonic-random' && '同調隨機和弦進行設定'}
            {mode === 'chromatic-random' && '不限調隨機進行設定（最高難度）'}
            {mode === 'challenge' && '限時即興挑戰設定'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            aria-label="關閉設定"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* MODE A SETTINGS */}
          {mode === 'drill' && (
            <>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  出題順序與調性
                </label>
                <div className="grid grid-cols-3 gap-1.5 mb-3">
                  {(
                    [
                      { id: 'circle', label: '五度圈' },
                      { id: 'random', label: '隨機 12 調' },
                      { id: 'selected', label: '自選調性' },
                    ] as { id: KeyOrderMode; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        onDrillConfigChange({
                          ...drillConfig,
                          keyOrder: item.id,
                        })
                      }
                      className={`py-2 rounded-lg text-xs font-medium border transition cursor-pointer ${
                        drillConfig.keyOrder === item.id
                          ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  {CIRCLE_OF_FIFTHS_KEYS.map((k) => {
                    const active =
                      drillConfig.keyOrder !== 'selected' ||
                      drillConfig.selectedKeys.includes(k);
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => toggleKey(k)}
                        className={`py-1.5 rounded-md text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? 'bg-slate-100 text-slate-950 border-slate-100'
                            : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                        }`}
                      >
                        {k}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  和弦類型（可複選）
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {CHORD_QUALITIES.map((q) => {
                    const active = drillConfig.chordTypes.includes(q.id);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => toggleChordType(q.id)}
                        className={`py-2 px-2 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  轉位範圍（可複選）
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {([0, 1, 2, 3] as InversionLevel[]).map((inv) => {
                    const active = drillConfig.inversions.includes(inv);
                    return (
                      <button
                        key={inv}
                        type="button"
                        onClick={() => toggleInversion(inv)}
                        className={`py-2 px-3 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {INVERSION_LABELS[inv]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-slate-100">
                    盲測模式
                  </div>
                  <div className="text-xs text-slate-400">
                    隱藏鍵盤提示，彈錯時才自動亮燈引導
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onDrillConfigChange({
                      ...drillConfig,
                      blindMode: !drillConfig.blindMode,
                    })
                  }
                  className={`w-11 h-6 rounded-full transition relative cursor-pointer ${
                    drillConfig.blindMode ? 'bg-amber-400' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                      drillConfig.blindMode ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </>
          )}

          {/* MODE B SETTINGS */}
          {mode === 'voice-leading' && (
            <>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  聲部排列方式（Tymoczko 最小移動演算）
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'close', label: '密集排列', sub: 'Close Voicing' },
                      { id: 'shell', label: 'Shell 1-3-7', sub: '僅七和弦適用' },
                      { id: 'guide', label: '骨架 3-7', sub: '僅七和弦適用' },
                      { id: 'rootless', label: '無根音 A/B', sub: '僅七和弦適用' },
                      { id: 'drop2', label: 'Drop 2', sub: '僅七和弦適用' },
                    ] as { id: VoicingStyle; label: string; sub: string }[]
                  ).map((item) => {
                    const disabled =
                      item.id !== 'close' && !supportsSeventhVoicings;
                    const active = voicingStyle === item.id && !disabled;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => onVoicingStyleChange(item.id)}
                        className={`p-2 rounded-lg border text-left transition ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200 cursor-pointer'
                            : disabled
                              ? 'bg-slate-900/40 border-slate-800/60 text-slate-600 opacity-50 cursor-not-allowed'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 cursor-pointer'
                        }`}
                      >
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {item.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {!supportsSeventhVoicings && (
                  <p className="mt-1.5 text-[11px] text-amber-400/90">
                    目前選擇的進行為純三和弦，Shell / 3-7 / 無根音 / Drop 2 需包含七和弦才會啟用。
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  一鍵移調（12 個大調）
                </label>
                <div className="grid grid-cols-6 gap-1.5">
                  {CHROMATIC_KEYS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => onTransposeKeyChange(k)}
                      className={`py-1.5 rounded-md text-xs font-semibold border transition cursor-pointer ${
                        transposeKey === k
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-slate-100">
                    盲測練習（隱藏鍵盤答案燈）
                  </div>
                  <div className="text-xs text-slate-400">
                    隱藏目標音提示，彈錯時自動亮燈引導最佳聲部連接
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleVlBlindMode}
                  className={`w-11 h-6 rounded-full transition relative cursor-pointer ${
                    vlBlindMode ? 'bg-amber-400' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                      vlBlindMode ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Custom Progression Input & LocalStorage Save */}
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-sky-400">
                  自訂和弦進行（以 | 或空白分隔）
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="收藏名稱（選填，例如：我的爵士轉折）"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                />
                <input
                  type="text"
                  value={customDraft}
                  onChange={(e) => {
                    setCustomDraft(e.target.value);
                    setCustomError(null);
                  }}
                  placeholder="Cmaj7 | Am7 | Dm7 | G7"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                />
                {parsedPreview.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {parsedPreview.map((c, idx) => (
                      <span
                        key={`${c}-${idx}`}
                        className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-mono text-slate-200"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}
                {customError && (
                  <div className="flex items-center gap-1.5 text-xs text-rose-400">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{customError}</span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyCustom(false)}
                    className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition cursor-pointer"
                  >
                    直接套用
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyCustom(true)}
                    className="flex items-center justify-center gap-1 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>收藏並套用</span>
                  </button>
                </div>
              </div>

              {/* Saved Custom Progressions (Persisted in localStorage) */}
              {savedProgressions.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-amber-400 mb-2">
                    我的收藏進行（本機永久保存）
                  </label>
                  <div className="space-y-1.5">
                    {savedProgressions.map((saved) => (
                      <div
                        key={saved.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSavedProgression(saved);
                            onClose();
                          }}
                          className="flex-1 text-left cursor-pointer min-w-0"
                        >
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {saved.name}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono truncate">
                            {saved.chords.join(' | ')}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedProgression(saved.id)}
                          className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                          title="刪除收藏"
                          aria-label={`刪除 ${saved.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Built-in Presets */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  流行必練預設包
                </label>
                <div className="space-y-1.5 mb-4">
                  {PROGRESSION_PRESETS.filter((p) => p.category === 'pop').map(
                    (preset) => {
                      const active =
                        !isCustomProgression && selectedPresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onSelectPreset(preset);
                            onClose();
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                            active
                              ? 'bg-sky-500/15 border-sky-400/60 text-sky-200'
                              : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold">
                              {preset.name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {preset.roman}
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 text-sky-400" />}
                        </button>
                      );
                    }
                  )}
                </div>

                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  搖滾必練預設包
                </label>
                <div className="space-y-1.5 mb-4">
                  {PROGRESSION_PRESETS.filter((p) => p.category === 'rock').map(
                    (preset) => {
                      const active =
                        !isCustomProgression && selectedPresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onSelectPreset(preset);
                            onClose();
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                            active
                              ? 'bg-sky-500/15 border-sky-400/60 text-sky-200'
                              : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold">
                              {preset.name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {preset.roman}
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 text-sky-400" />}
                        </button>
                      );
                    }
                  )}
                </div>

                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  爵士／進階預設包
                </label>
                <div className="space-y-1.5">
                  {PROGRESSION_PRESETS.filter((p) => p.category === 'jazz').map(
                    (preset) => {
                      const active =
                        !isCustomProgression && selectedPresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onSelectPreset(preset);
                            onClose();
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                            active
                              ? 'bg-sky-500/15 border-sky-400/60 text-sky-200'
                              : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold">
                              {preset.name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {preset.roman}
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 text-sky-400" />}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            </>
          )}

          {/* DIATONIC RANDOM & CHROMATIC RANDOM SETTINGS */}
          {(mode === 'diatonic-random' || mode === 'chromatic-random') && (
            <>
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                <div className="font-semibold text-sky-400 mb-1">
                  Dmitri Tymoczko — A Geometry of Music 最優聲部連接
                </div>
                系統在音域內搜尋所有合法轉位與聲部排列，依循非交叉聲部定理，優先最小化總半音移動距離（L₁）、保留最多共同音，並以歐幾里得距離（L₂）消除大跳，找出最流暢的即時過渡。
              </div>

              {mode === 'diatonic-random' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      音階調式（大調／自然小調／和聲小調）
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'major', label: '大調', sub: 'Major' },
                          {
                            id: 'natural-minor',
                            label: '自然小調',
                            sub: 'Natural Minor',
                          },
                          {
                            id: 'harmonic-minor',
                            label: '和聲小調',
                            sub: 'i - iv - V7 - i',
                          },
                        ] as { id: RandomScaleType; label: string; sub: string }[]
                      ).map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => onRandomScaleTypeChange(sc.id)}
                          className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                            randomScaleType === sc.id
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="text-xs font-semibold">{sc.label}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {sc.sub}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      選擇主音調性（12 調）
                    </label>
                    <div className="grid grid-cols-6 gap-1.5">
                      {CHROMATIC_KEYS.map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => onRandomKeyChange(k)}
                          className={`py-1.5 rounded-md text-xs font-semibold border transition cursor-pointer ${
                            randomKey === k
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {randomScaleType === 'major' ? k : `${k}m`}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  隨機和弦類型範圍
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'triads', label: '僅三和弦', sub: 'Triads' },
                      { id: 'sevenths', label: '僅七和弦', sub: '7th Chords' },
                      { id: 'both', label: '三＋七混合', sub: 'Mixed' },
                    ] as { id: RandomChordPool; label: string; sub: string }[]
                  ).map((opt) => {
                    const active =
                      (mode === 'chromatic-random'
                        ? chromaticPool
                        : diatonicPool) === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          mode === 'chromatic-random'
                            ? onChromaticPoolChange(opt.id)
                            : onDiatonicPoolChange(opt.id)
                        }
                        className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {opt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  聲部排列方式
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'close', label: '密集排列', sub: 'Close Voicing' },
                      { id: 'shell', label: 'Shell 1-3-7', sub: '僅七和弦適用' },
                      { id: 'guide', label: '骨架 3-7', sub: '僅七和弦適用' },
                      { id: 'rootless', label: '無根音 A/B', sub: '僅七和弦適用' },
                      { id: 'drop2', label: 'Drop 2', sub: '僅七和弦適用' },
                    ] as { id: VoicingStyle; label: string; sub: string }[]
                  ).map((item) => {
                    const disabled =
                      item.id !== 'close' && !supportsSeventhVoicings;
                    const active = voicingStyle === item.id && !disabled;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => onVoicingStyleChange(item.id)}
                        className={`p-2 rounded-lg border text-left transition ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200 cursor-pointer'
                            : disabled
                              ? 'bg-slate-900/40 border-slate-800/60 text-slate-600 opacity-50 cursor-not-allowed'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 cursor-pointer'
                        }`}
                      >
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {item.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {!supportsSeventhVoicings && (
                  <p className="mt-1.5 text-[11px] text-amber-400/90">
                    目前選擇的進行為純三和弦，Shell / 3-7 / 無根音 / Drop 2 需包含七和弦才會啟用。
                  </p>
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-slate-100">
                    盲測練習（隱藏鍵盤答案燈）
                  </div>
                  <div className="text-xs text-slate-400">
                    彈錯時自動亮燈提示最佳聲部連接
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleRandomBlindMode}
                  className={`w-11 h-6 rounded-full transition relative cursor-pointer ${
                    randomBlindMode ? 'bg-amber-400' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                      randomBlindMode ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </>
          )}

          {/* MODE C SETTINGS */}
          {mode === 'challenge' && (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    速度 BPM
                  </label>
                  <span className="text-sm font-mono font-bold text-sky-400">
                    {bpm} BPM
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={160}
                  step={2}
                  value={bpm}
                  onChange={(e) => onBpmChange(Number(e.target.value))}
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
                  <span>40 (慢練)</span>
                  <span>100 (中速)</span>
                  <span>160 (極速)</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  切換頻率
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {([2, 4] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => onBeatsPerChordChange(b)}
                      className={`py-2.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                        beatsPerChord === b
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      每 {b} 拍切換一個和弦
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  每回合總題數
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[8, 12, 16, 24].map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => onChallengeLengthChange(len)}
                      className={`py-2 rounded-lg border text-xs font-mono font-semibold transition cursor-pointer ${
                        challengeLength === len
                          ? 'bg-slate-100 text-slate-950 border-slate-100'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}
                    >
                      {len} 題
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-slate-100">
                    挑戰時顯示鍵盤提示
                  </div>
                  <div className="text-xs text-slate-400">
                    關閉後以全盲測進行速度挑戰
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleChallengeShowHints}
                  className={`w-11 h-6 rounded-full transition relative cursor-pointer ${
                    challengeShowHints ? 'bg-sky-400' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                      challengeShowHints ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-white text-slate-950 text-sm font-semibold transition cursor-pointer"
          >
            完成並開始練習
          </button>
        </div>
      </div>
    </div>
  );
};
