import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Box,
  ChevronDown,
  Disc,
  Disc3,
  Globe2,
  Keyboard,
  Layers,
  Moon,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
} from 'lucide-react';
import type { AudioEngineStatus } from '../audio/pianoEngine';
import type { MidiState, PracticeMode, ReferenceSubTab } from '../types/music';
import type { StudioThemeId } from '../utils/storage';
import { hapticSwipe } from '../utils/haptics';

interface TopNavProps {
  mode: PracticeMode;
  referenceSubTab: ReferenceSubTab;
  theme: StudioThemeId;
  onCycleTheme: () => void;
  onGoHome: () => void;
  onSelectStudio: (mode: PracticeMode, refSubTab?: ReferenceSubTab) => void;
  midiState: MidiState;
  audioStatus: AudioEngineStatus;
  todayCount: number;
  metronomeRunning: boolean;
  metronomeBpm: number;
  onOpenMetronome: () => void;
  onOpenProgress: () => void;
  onOpenSettings: () => void;
}

interface SwitcherItem {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  mode?: PracticeMode;
  refSubTab?: ReferenceSubTab;
  action?: 'metronome';
}

const SWITCHER_GROUPS: { title: string; items: SwitcherItem[] }[] = [
  {
    title: '核心和弦訓練',
    items: [
      { id: 'drill', label: '和弦與轉位閃卡', icon: Layers, mode: 'drill' },
      {
        id: 'voice-leading',
        label: '智能聲部連接',
        icon: Sparkles,
        mode: 'voice-leading',
      },
      { id: 'challenge', label: '限時即興挑戰', icon: Timer, mode: 'challenge' },
    ],
  },
  {
    title: '風格與幾何教室',
    items: [
      { id: 'styles', label: 'Rock 風格與 24 種節奏', icon: Disc3, mode: 'styles' },
      {
        id: 'cube-dance',
        label: '3D Cube Dance 幾何圖譜',
        icon: Box,
        mode: 'cube-dance',
      },
    ],
  },
  {
    title: '樂理查詢手冊',
    items: [
      {
        id: 'ref-chords',
        label: '和弦手冊 & 五線譜反查',
        icon: BookOpen,
        mode: 'reference',
        refSubTab: 'chords',
      },
      {
        id: 'ref-circle',
        label: '互動五度圈',
        icon: Disc,
        mode: 'reference',
        refSubTab: 'circle',
      },
      {
        id: 'ref-scales',
        label: '全球音階手冊',
        icon: Globe2,
        mode: 'reference',
        refSubTab: 'scales',
      },
    ],
  },
  {
    title: '隨身演奏與工具',
    items: [
      {
        id: 'virtual-piano',
        label: '16 音色虛擬鋼琴',
        icon: Keyboard,
        mode: 'virtual-piano',
      },
      {
        id: 'metronome',
        label: 'Soundbrenner 拍子機',
        icon: Activity,
        action: 'metronome',
      },
    ],
  },
];

function getCurrentWorkspaceMeta(
  mode: PracticeMode,
  referenceSubTab: ReferenceSubTab
): { label: string; shortLabel: string; icon: React.FC<{ className?: string }> } {
  switch (mode) {
    case 'drill':
      return { label: '和弦與轉位閃卡', shortLabel: '和弦閃卡', icon: Layers };
    case 'voice-leading':
      return { label: '智能聲部連接', shortLabel: '聲部連接', icon: Sparkles };
    case 'diatonic-random':
      return { label: '同調隨機進行', shortLabel: '同調隨機', icon: Sparkles };
    case 'chromatic-random':
      return { label: '不限調隨機進行', shortLabel: '不限調', icon: Sparkles };
    case 'challenge':
      return { label: '限時即興挑戰', shortLabel: '限時挑戰', icon: Timer };
    case 'styles':
      return { label: 'Rock 風格教室', shortLabel: '風格教室', icon: Disc3 };
    case 'cube-dance':
      return { label: 'Cube Dance 3D', shortLabel: 'Cube 3D', icon: Box };
    case 'virtual-piano':
      return { label: '16 音色虛擬鋼琴', shortLabel: '虛擬鋼琴', icon: Keyboard };
    case 'reference':
      if (referenceSubTab === 'circle') {
        return { label: '互動五度圈', shortLabel: '五度圈', icon: Disc };
      }
      if (referenceSubTab === 'scales') {
        return { label: '全球音階手冊', shortLabel: '音階手冊', icon: Globe2 };
      }
      return { label: '和弦手冊 & 五線譜', shortLabel: '和弦手冊', icon: BookOpen };
  }
}

export const TopNav: React.FC<TopNavProps> = ({
  mode,
  referenceSubTab,
  theme,
  onCycleTheme,
  onGoHome,
  onSelectStudio,
  midiState,
  audioStatus,
  todayCount,
  metronomeRunning,
  metronomeBpm,
  onOpenMetronome,
  onOpenProgress,
  onOpenSettings,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!switcherOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        switcherRef.current &&
        !switcherRef.current.contains(e.target as Node)
      ) {
        setSwitcherOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSwitcherOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [switcherOpen]);

  const currentMeta = getCurrentWorkspaceMeta(mode, referenceSubTab);
  const CurrentIcon = currentMeta.icon;

  const showSettingsBtn =
    mode !== 'styles' &&
    mode !== 'cube-dance' &&
    mode !== 'reference' &&
    mode !== 'virtual-piano';

  const isItemActive = (item: SwitcherItem): boolean => {
    if (!item.mode) return false;
    if (item.mode === 'reference') {
      return mode === 'reference' && referenceSubTab === item.refSubTab;
    }
    if (item.mode === 'voice-leading') {
      return (
        mode === 'voice-leading' ||
        mode === 'diatonic-random' ||
        mode === 'chromatic-random'
      );
    }
    return mode === item.mode;
  };

  return (
    <header className="theme-bar compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 sm:py-2 border-b border-white/[0.08] bg-black/50 backdrop-blur-md relative z-30">
      {/* Left: Back to Home + Quick Workspace Switcher */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <button
          type="button"
          onClick={() => {
            hapticSwipe();
            onGoHome();
          }}
          className="theme-pill flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-medium text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0"
          title="返回 ChordFlow 首頁大廳"
          aria-label="返回首頁"
        >
          <ArrowLeft className="w-3.5 h-3.5 opacity-80" />
          <span className="hidden sm:inline">首頁</span>
        </button>

        {/* Quick Workspace Switcher Dropdown */}
        <div ref={switcherRef} className="relative min-w-0">
          <button
            type="button"
            onClick={() => setSwitcherOpen((v) => !v)}
            className="theme-pill flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-slate-50 transition cursor-pointer whitespace-nowrap max-w-full"
            aria-expanded={switcherOpen}
            aria-haspopup="menu"
          >
            <CurrentIcon className="w-3.5 h-3.5 text-slate-200 shrink-0" />
            <span className="hidden sm:inline truncate">{currentMeta.label}</span>
            <span className="sm:hidden truncate">{currentMeta.shortLabel}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
                switcherOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {switcherOpen && (
            <div
              role="menu"
              className="animate-popover-in absolute left-0 top-full mt-2 w-[280px] sm:w-[320px] max-h-[75dvh] overflow-y-auto rounded-2xl bg-[#0b1120] border border-white/[0.12] shadow-2xl shadow-black/80 p-2 space-y-2.5 z-50"
            >
              {SWITCHER_GROUPS.map((group) => (
                <div key={group.title} className="space-y-0.5">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                    {group.title}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isItemActive(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSwitcherOpen(false);
                          if (item.action === 'metronome') {
                            onOpenMetronome();
                            return;
                          }
                          if (item.mode) {
                            onSelectStudio(item.mode, item.refSubTab);
                          }
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition cursor-pointer ${
                          active
                            ? 'bg-slate-100 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:bg-white/[0.07] hover:text-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              active
                                ? 'text-slate-900'
                                : item.action === 'metronome' && metronomeRunning
                                  ? 'text-orange-400'
                                  : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </div>
                        {item.action === 'metronome' && metronomeRunning && (
                          <span className="text-[10px] font-mono text-orange-400 font-semibold shrink-0">
                            {metronomeBpm}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
              <div className="pt-1.5 border-t border-white/[0.08] px-2.5 pb-1 flex items-center justify-between text-[10px] text-slate-500">
                <span>
                  音源：
                  {audioStatus === 'ready'
                    ? 'Grand Piano 就緒'
                    : audioStatus === 'loading'
                      ? '載入中…'
                      : '合成備援'}
                </span>
                <span>Esc 關閉</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Studio Status: Theme Cycle + MIDI LED + Soundbrenner Metronome + Daily Progress + Settings */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            hapticSwipe();
            onCycleTheme();
          }}
          className="theme-pill p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-300 transition cursor-pointer"
          title={`情境主題：${theme === 'oled' ? 'OLED 極黑' : theme === 'morandi' ? '莫蘭迪炭灰' : '暖紙象牙白'}（點擊切換）`}
          aria-label="切換情境主題"
        >
          {theme === 'ivory' ? (
            <Sun className="w-3.5 h-3.5" />
          ) : theme === 'morandi' ? (
            <Palette className="w-3.5 h-3.5" />
          ) : (
            <Moon className="w-3.5 h-3.5" />
          )}
        </button>

        <div
          className="theme-pill hidden sm:flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07] text-[11px] text-slate-400 whitespace-nowrap"
          title={
            midiState.connected
              ? `已連接 MIDI：${midiState.deviceNames.join(', ')}`
              : '未偵測到 MIDI 裝置，已自動啟用觸控與鍵盤模式'
          }
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              midiState.connected
                ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]'
                : 'bg-slate-600'
            }`}
          />
          <span className="hidden lg:inline max-w-[100px] truncate text-slate-300">
            {midiState.connected ? midiState.deviceNames[0] : '觸控 / 鍵盤'}
          </span>
          <span className="lg:hidden text-slate-400">
            {midiState.connected ? 'MIDI' : '觸控'}
          </span>
        </div>

        {/* Global Soundbrenner Metronome Button */}
        <button
          type="button"
          onClick={onOpenMetronome}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer tabular-nums whitespace-nowrap ${
            metronomeRunning
              ? 'bg-orange-500/20 border-orange-400/50 text-orange-200 font-semibold'
              : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-slate-300'
          }`}
          title="開啟 Soundbrenner 風格拍子機（支援背景運作）"
          aria-label="開啟拍子機"
        >
          {metronomeRunning ? (
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-ping" />
          ) : (
            <Activity className="w-3.5 h-3.5 text-slate-400" />
          )}
          <span className="hidden sm:inline">
            {metronomeRunning ? `${metronomeBpm} BPM` : '拍子機'}
          </span>
          <span className="sm:hidden">
            {metronomeRunning ? metronomeBpm : '拍'}
          </span>
        </button>

        {/* Daily Progress & 12-Key Mastery Button */}
        <button
          type="button"
          onClick={onOpenProgress}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-slate-300 transition cursor-pointer tabular-nums whitespace-nowrap"
          title="查看今日進度與 12 調熟練度"
          aria-label="練習紀錄"
        >
          <BarChart3 className="w-3.5 h-3.5 text-slate-400" />
          <span className="hidden sm:inline">今日 {todayCount}</span>
          <span className="sm:hidden">{todayCount}</span>
        </button>

        {showSettingsBtn && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-slate-200 transition cursor-pointer whitespace-nowrap"
            title="自訂練習參數與題庫"
            aria-label="開啟設定"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden lg:inline">設定</span>
          </button>
        )}
      </div>
    </header>
  );
};
