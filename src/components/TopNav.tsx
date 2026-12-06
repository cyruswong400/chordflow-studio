import React from 'react';
import {
  Layers,
  Sparkles,
  Shuffle,
  Flame,
  Timer,
  Disc3,
  Box,
  SlidersHorizontal,
  Piano,
} from 'lucide-react';
import type { MidiState, PracticeMode } from '../types/music';
import type { AudioEngineStatus } from '../audio/pianoEngine';

interface TopNavProps {
  mode: PracticeMode;
  onModeChange: (mode: PracticeMode) => void;
  midiState: MidiState;
  audioStatus: AudioEngineStatus;
  onOpenSettings: () => void;
}

const MODE_TABS: {
  id: PracticeMode;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'drill', label: '和弦閃卡', shortLabel: '閃卡', icon: Layers },
  {
    id: 'voice-leading',
    label: 'Voice Leading',
    shortLabel: '進行',
    icon: Sparkles,
  },
  {
    id: 'diatonic-random',
    label: '同調隨機',
    shortLabel: '同調',
    icon: Shuffle,
  },
  {
    id: 'chromatic-random',
    label: '不限調隨機',
    shortLabel: '不限調',
    icon: Flame,
  },
  { id: 'challenge', label: '限時挑戰', shortLabel: '挑戰', icon: Timer },
  { id: 'styles', label: '風格教室', shortLabel: '風格', icon: Disc3 },
  { id: 'cube-dance', label: 'Cube Dance', shortLabel: 'Cube', icon: Box },
];

export const TopNav: React.FC<TopNavProps> = ({
  mode,
  onModeChange,
  midiState,
  audioStatus,
  onOpenSettings,
}) => {
  return (
    <header className="compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-slate-800/80 bg-slate-950/95 backdrop-blur">
      {/* Brand */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-900 border border-slate-700/80 flex items-center justify-center shrink-0">
          <Piano className="w-4 h-4 text-sky-400" />
        </div>
        <div className="compact-hide-short hidden md:flex flex-col leading-tight whitespace-nowrap">
          <span className="text-sm font-semibold tracking-tight text-slate-50">
            ChordFlow Studio
          </span>
          <span className="text-[10px] text-slate-400">
            {audioStatus === 'ready'
              ? 'Grand Piano 取樣就緒'
              : audioStatus === 'loading'
                ? '載入鋼琴音源中…'
                : '鋼琴和弦與即興訓練'}
          </span>
        </div>
      </div>

      {/* Practice Mode Switcher */}
      <nav
        className="flex items-center bg-slate-900/90 p-0.5 sm:p-1 rounded-xl border border-slate-800 overflow-x-auto no-scrollbar max-w-full min-w-0"
        aria-label="練習模式"
      >
        {MODE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onModeChange(tab.id)}
              className={`compact-btn flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                active
                  ? 'bg-slate-100 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">{tab.label}</span>
              <span className="lg:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Status: MIDI LED + Settings */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div
          className="compact-btn flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] text-slate-300 whitespace-nowrap"
          title={
            midiState.connected
              ? `已連接 MIDI：${midiState.deviceNames.join(', ')}`
              : '未偵測到 MIDI 裝置，已自動啟用觸控與鍵盤模式'
          }
        >
          <span
            className={`w-2 h-2 rounded-full ${
              midiState.connected
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse'
                : 'bg-slate-500'
            }`}
          />
          <span className="hidden lg:inline max-w-[130px] truncate">
            {midiState.connected ? midiState.deviceNames[0] : '觸控 / 鍵盤'}
          </span>
          <span className="lg:hidden">
            {midiState.connected ? 'MIDI' : '觸控'}
          </span>
        </div>

        {mode !== 'styles' && mode !== 'cube-dance' && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="compact-btn flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-200 whitespace-nowrap transition cursor-pointer"
            aria-label="開啟設定"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="hidden sm:inline">題庫 / 設定</span>
          </button>
        )}
      </div>
    </header>
  );
};
