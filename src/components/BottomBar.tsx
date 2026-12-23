import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  RotateCcw,
  Settings2,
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
  showVoiceArcs: boolean;
  onToggleShowVoiceArcs: () => void;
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
  showVoiceArcs,
  onToggleShowVoiceArcs,
}) => {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const lowLabel = Note.fromMidi(minMidi);
  const highLabel = Note.fromMidi(minMidi + 24);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!optionsOpen) return;
    const handleDown = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setOptionsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOptionsOpen(false);
    };
    window.addEventListener('mousedown', handleDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [optionsOpen]);

  return (
    <footer className="compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 border-t border-white/[0.08] bg-[#030712]/95">
      {/* Group 1: Octave Range & Contextual Clear */}
      <div className="flex items-center gap-1.5">
        <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl p-0.5">
          <button
            type="button"
            onClick={() => onShiftOctave(-12)}
            disabled={minMidi <= 36}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="降低一個八度"
            aria-label="降低一個八度"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-[11px] sm:text-xs font-mono text-slate-300 tabular-nums">
            {lowLabel}–{highLabel}
          </span>
          <button
            type="button"
            onClick={() => onShiftOctave(12)}
            disabled={minMidi >= 60}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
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
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs text-slate-200 cursor-pointer"
            title="清除已選琴鍵"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">清除</span>
          </button>
        )}
      </div>

      {/* Group 2: Primary Play Voicing CTA + Clean Floating Sound/Display Popover */}
      <div className="relative flex items-center gap-1.5" ref={popoverRef}>
        <button
          type="button"
          onClick={() => onPlayDemo(demoStyle)}
          className="flex items-center gap-2 px-4 sm:px-6 py-2 rounded-xl bg-slate-100 hover:bg-white active:scale-[0.98] text-slate-950 font-semibold text-xs sm:text-sm shadow-sm transition cursor-pointer"
        >
          <Volume2 className="w-4 h-4" />
          <span>一鍵聽示範</span>
          <kbd className="hidden md:inline-block ml-0.5 px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-950/15 text-slate-800">
            Space
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => setOptionsOpen((v) => !v)}
          className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${
            optionsOpen
              ? 'bg-slate-100 border-slate-100 text-slate-950'
              : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-slate-300'
          }`}
          aria-label="音色與顯示選項"
          aria-expanded={optionsOpen}
          title="示範音色、根音與聲部連線設定"
        >
          <Settings2 className="w-4 h-4" />
          <span className="hidden sm:inline">顯示與聲音</span>
        </button>

        {/* Floating Upward Studio Popover */}
        {optionsOpen && (
          <div className="animate-popover-in absolute bottom-full right-0 mb-2.5 w-64 p-3 rounded-2xl bg-[#0b1120] border border-white/[0.12] shadow-2xl shadow-black/80 z-40 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
              <span className="font-semibold text-slate-200">聲音與視覺輔助</span>
              <span className="font-mono text-[10px]">
                {demoStyle === 'block' ? '柱式' : '琶音'}
              </span>
            </div>

            {/* Block vs Arpeggio */}
            <div className="grid grid-cols-2 gap-1 bg-white/[0.04] p-0.5 rounded-xl border border-white/[0.07]">
              <button
                type="button"
                onClick={() => demoStyle !== 'block' && onToggleDemoStyle()}
                className={`py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  demoStyle === 'block'
                    ? 'bg-slate-100 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                柱式和弦
              </button>
              <button
                type="button"
                onClick={() => demoStyle !== 'arpeggio' && onToggleDemoStyle()}
                className={`py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  demoStyle === 'arpeggio'
                    ? 'bg-slate-100 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                琶音分解
              </button>
            </div>

            {/* Clean Toggle Rows */}
            <div className="space-y-1">
              {[
                {
                  label: '切弦自動播放',
                  sub: '按上／下個和弦自動示範',
                  active: autoPlayOnStep,
                  onToggle: onToggleAutoPlayOnStep,
                },
                {
                  label: '示範疊加低音根音',
                  sub: '低八度 C2–B2 根音伴奏',
                  active: playBassRoot,
                  onToggle: onTogglePlayBassRoot,
                },
                {
                  label: '鍵盤標示根音 (R)',
                  sub: '以紫色 R 標示和弦根音',
                  active: showRootMarker,
                  onToggle: onToggleShowRootMarker,
                },
                {
                  label: '聲部移動視覺連線',
                  sub: '在琴鍵上方顯示半音移動弧線',
                  active: showVoiceArcs,
                  onToggle: onToggleShowVoiceArcs,
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="switch"
                  aria-checked={item.active}
                  onClick={item.onToggle}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl hover:bg-white/[0.05] transition text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-200">
                      {item.label}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {item.sub}
                    </div>
                  </div>
                  <span
                    className={`w-8 h-4.5 rounded-full transition relative shrink-0 ${
                      item.active ? 'bg-slate-100' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-3.5 h-3.5 rounded-full transition-transform ${
                        item.active
                          ? 'translate-x-4 bg-slate-950'
                          : 'translate-x-0.5 bg-slate-400'
                      }`}
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Group 3: Clean Paired Prev / Next Chord */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onPrevChord}
          disabled={!canGoPrev}
          className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-slate-200 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
          title="返回上一個和弦 (←)"
          aria-label="返回上一個和弦"
        >
          <SkipBack className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">上一個</span>
        </button>

        <button
          type="button"
          onClick={onSkipChord}
          disabled={!canGoNext}
          className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-slate-200 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
          title="跳至下一個和弦 (→)"
          aria-label="跳至下一個和弦"
        >
          <span className="hidden sm:inline">下一個</span>
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>
    </footer>
  );
};
