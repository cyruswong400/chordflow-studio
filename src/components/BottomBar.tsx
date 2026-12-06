import React from 'react';
import {
  Volume2,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  RotateCcw,
  Radio,
  Music2,
  Eye,
} from 'lucide-react';
import { Note } from 'tonal';

interface BottomBarProps {
  minMidi: number;
  onShiftOctave: (delta: number) => void;
  onPlayDemo: (style?: 'block' | 'arpeggio') => void;
  onPrevChord: () => void;
  canGoPrev: boolean;
  onSkipChord: () => void;
  canGoNext?: boolean;
  hasSelectedNotes: boolean;
  onClearSelected: () => void;
  demoStyle: 'block' | 'arpeggio';
  onToggleDemoStyle: () => void;
  autoPlayOnStep: boolean;
  onToggleAutoPlayOnStep: () => void;
  playBassRoot: boolean;
  onTogglePlayBassRoot: () => void;
  showRootMarker: boolean;
  onToggleShowRootMarker: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  minMidi,
  onShiftOctave,
  onPlayDemo,
  onPrevChord,
  canGoPrev,
  onSkipChord,
  canGoNext = true,
  hasSelectedNotes,
  onClearSelected,
  demoStyle,
  onToggleDemoStyle,
  autoPlayOnStep,
  onToggleAutoPlayOnStep,
  playBassRoot,
  onTogglePlayBassRoot,
  showRootMarker,
  onToggleShowRootMarker,
}) => {
  const lowLabel = Note.fromMidi(minMidi);
  const highLabel = Note.fromMidi(minMidi + 24);

  return (
    <footer className="compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 border-t border-slate-800/80 bg-slate-950/95 overflow-x-auto no-scrollbar">
      {/* Left: Range & Input Latch Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 whitespace-nowrap">
        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => onShiftOctave(-12)}
            disabled={minMidi <= 36}
            className="compact-btn p-1.5 rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="降低一個八度"
            aria-label="降低一個八度"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-1.5 sm:px-2 text-[11px] sm:text-xs font-mono text-slate-300 tabular-nums whitespace-nowrap">
            {lowLabel}–{highLabel}
          </span>
          <button
            type="button"
            onClick={() => onShiftOctave(12)}
            disabled={minMidi >= 60}
            className="compact-btn p-1.5 rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="升高一個八度"
            aria-label="升高一個八度"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {hasSelectedNotes && (
          <button
            type="button"
            onClick={onClearSelected}
            className="compact-btn flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-300 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            title="清除已選琴鍵"
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span className="hidden sm:inline">清除</span>
          </button>
        )}
      </div>

      {/* Center: Primary Fixed "Play Voicing" Demo Button */}
      <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
        <button
          type="button"
          onClick={() => onPlayDemo(demoStyle)}
          className="compact-btn flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-[0.98] text-slate-950 font-semibold text-xs sm:text-sm shadow-lg shadow-sky-500/20 whitespace-nowrap shrink-0 transition cursor-pointer"
        >
          <Volume2 className="w-4 h-4 shrink-0" />
          <span>一鍵聽示範</span>
          <kbd className="compact-hide-short hidden md:inline-block ml-1 px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-950/20 text-slate-950">
            Space
          </kbd>
        </button>

        <button
          type="button"
          onClick={onToggleDemoStyle}
          className="compact-btn hidden sm:flex items-center px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 whitespace-nowrap shrink-0 transition cursor-pointer"
          title="切換示範播放方式：柱式和弦 / 琶音分解"
        >
          {demoStyle === 'block' ? '柱式' : '琶音'}
        </button>

        <button
          type="button"
          onClick={onToggleAutoPlayOnStep}
          className={`compact-btn flex items-center gap-1 px-2 sm:px-2.5 py-2 rounded-xl border text-[11px] font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
            autoPlayOnStep
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
          title="開啟後，按「上一個」或「下一個」切換和弦時會自動播放示範音色"
          aria-pressed={autoPlayOnStep}
        >
          <Radio className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">
            {autoPlayOnStep ? '切弦自動播' : '切弦靜音'}
          </span>
          <span className="xl:hidden">自動播</span>
        </button>

        {/* Visible Root Controls: Play Bass Root & Show Root Marker */}
        <button
          type="button"
          onClick={onTogglePlayBassRoot}
          className={`compact-btn flex items-center gap-1 px-2 sm:px-2.5 py-2 rounded-xl border text-[11px] font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
            playBassRoot
              ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
          title="示範與試聽時是否自動疊加低八度根音 (Root)"
          aria-pressed={playBassRoot}
        >
          <Music2 className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">播根音</span>
          <span className="sm:hidden">R音</span>
        </button>

        <button
          type="button"
          onClick={onToggleShowRootMarker}
          className={`compact-btn flex items-center gap-1 px-2 sm:px-2.5 py-2 rounded-xl border text-[11px] font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
            showRootMarker
              ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
          title="在鋼琴鍵盤上以 R 徽章標示當前和弦的根音 (Root) 位置"
          aria-pressed={showRootMarker}
        >
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">顯根音</span>
          <span className="sm:hidden">R標</span>
        </button>
      </div>

      {/* Right: Color Legend + Skip */}
      <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
        <div className="hidden lg:flex items-center gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            共同音
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
            新音
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            正確
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevChord}
            disabled={!canGoPrev}
            className="compact-btn flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 whitespace-nowrap transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            title="返回上一個和弦 (←)"
            aria-label="返回上一個和弦"
          >
            <SkipBack className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">上一個</span>
          </button>

          <button
            type="button"
            onClick={onSkipChord}
            disabled={!canGoNext}
            className="compact-btn flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 whitespace-nowrap transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            title="跳至下一個和弦 (→)"
            aria-label="跳至下一個和弦"
          >
            <span className="hidden sm:inline">下一個</span>
            <SkipForward className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </footer>
  );
};
