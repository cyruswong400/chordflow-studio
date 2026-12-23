import React from 'react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Box,
  Disc,
  Disc3,
  Globe2,
  Keyboard,
  Layers,
  Moon,
  Palette,
  Piano,
  Sparkles,
  Sun,
  Timer,
  Vibrate,
} from 'lucide-react';
import type { AudioEngineStatus } from '../audio/pianoEngine';
import { CIRCLE_OF_FIFTHS_KEYS } from '../engine/theory';
import type { MidiState, PracticeMode, ReferenceSubTab } from '../types/music';
import type { PracticeAnalytics, StudioThemeId } from '../utils/storage';
import { hapticSwipe } from '../utils/haptics';

interface StudioHomeProps {
  lastMode: PracticeMode;
  midiState: MidiState;
  audioStatus: AudioEngineStatus;
  analytics: PracticeAnalytics;
  bestStreakAllTime: number;
  metronomeRunning: boolean;
  metronomeBpm: number;
  theme: StudioThemeId;
  hapticsEnabled: boolean;
  onChangeTheme: (theme: StudioThemeId) => void;
  onToggleHaptics: () => void;
  onOpenStudio: (mode: PracticeMode, refSubTab?: ReferenceSubTab) => void;
  onOpenMetronome: () => void;
  onOpenProgress: () => void;
}

const MODE_META: Record<
  PracticeMode,
  {
    editorialTag: string;
    title: string;
    englishTitle: string;
    subtitle: string;
  }
> = {
  drill: {
    editorialTag: 'Daily Practice · 01',
    title: '和弦與轉位閃卡',
    englishTitle: 'Chord & Inversion Drill',
    subtitle: '以五度圈建立 12 調直覺，精練三和弦、七和弦與轉位指法。',
  },
  'voice-leading': {
    editorialTag: 'Signature Studio · 02',
    title: '智能聲部連接',
    englishTitle: 'Smart Voice Leading',
    subtitle: '結合 Tymoczko 幾何最優解，用最少手指移動演奏流暢和聲進行。',
  },
  'diatonic-random': {
    editorialTag: 'Harmonic Flow · 02',
    title: '同調隨機進行',
    englishTitle: 'Diatonic Progression',
    subtitle: '在單一調性內隨機生成和弦進行，即時體驗順滑聲部線條。',
  },
  'chromatic-random': {
    editorialTag: 'Advanced Mastery · 02',
    title: '不限調隨機進行',
    englishTitle: 'Chromatic Orbifold',
    subtitle: '跨越 12 調自由轉調，鍛鍊任意和弦間的最短距離聲部連接。',
  },
  challenge: {
    editorialTag: 'Tempo Reflex · 03',
    title: '限時即興挑戰',
    englishTitle: 'Tempo Challenge',
    subtitle: '跟隨節拍倒數即興抓出最佳轉位，追蹤毫秒級反應速度與錯題。',
  },
  styles: {
    editorialTag: 'Style Atelier · 04',
    title: 'Rock 風格與 24 種節奏',
    englishTitle: 'Rock Keyboard Atelier',
    subtitle: '從藍調搖滾到 16 分抒情，搭配雙軌鋼琴捲簾與左手貝斯實時監看。',
  },
  'cube-dance': {
    editorialTag: 'Spatial Theory · 05',
    title: '3D Cube Dance 幾何圖譜',
    englishTitle: 'Tymoczko Cube Dance',
    subtitle: '在可旋轉的三維拓撲空間中，看見三和弦聲部連接的幾何秩序。',
  },
  reference: {
    editorialTag: 'Theory Atlas · 06',
    title: '樂理百科與互動反查',
    englishTitle: 'Harmony Reference',
    subtitle: '115 種和弦、互動大譜表反查、五度圈與全球 100+ 音階圖鑑。',
  },
  'virtual-piano': {
    editorialTag: 'Concert Instrument · 07',
    title: '16 音色虛擬鋼琴',
    englishTitle: 'Virtual Piano Studio',
    subtitle: '平台鋼琴、Rhodes、管風琴與弦樂取樣，支援雙排 4 八度與殘響。',
  },
};

const THEMES: {
  id: StudioThemeId;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'oled', label: 'OLED 極黑', icon: Moon },
  { id: 'morandi', label: '莫蘭迪', icon: Palette },
  { id: 'ivory', label: '暖紙白', icon: Sun },
];

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcSegmentPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
) {
  const s = polar(cx, cy, r, startDeg);
  const e = polar(cx, cy, r, endDeg);
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 0 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

export const StudioHome: React.FC<StudioHomeProps> = ({
  lastMode,
  midiState,
  audioStatus,
  analytics,
  bestStreakAllTime,
  metronomeRunning,
  metronomeBpm,
  theme,
  hapticsEnabled,
  onChangeTheme,
  onToggleHaptics,
  onOpenStudio,
  onOpenMetronome,
  onOpenProgress,
}) => {
  const lastMeta = MODE_META[lastMode] ?? MODE_META['voice-leading'];
  const practicedKeysCount = CIRCLE_OF_FIFTHS_KEYS.filter(
    (k) => (analytics.keyCounts[k] ?? 0) > 0
  ).length;
  const maxKeyCount = Math.max(
    1,
    ...CIRCLE_OF_FIFTHS_KEYS.map((k) => analytics.keyCounts[k] ?? 0)
  );
  const isIvory = theme === 'ivory';

  const navigate = (mode: PracticeMode, refTab?: ReferenceSubTab) => {
    hapticSwipe();
    onOpenStudio(mode, refTab);
  };

  return (
    <div className="theme-canvas flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Ultra-Clean Editorial Top Header */}
      <header className="theme-bar shrink-0 flex items-center justify-between gap-2 px-4 sm:px-7 py-3 border-b border-white/[0.07] bg-black/40 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
              isIvory
                ? 'bg-zinc-900 border-zinc-900 text-stone-50'
                : 'bg-white/[0.06] border-white/[0.12] text-slate-100'
            }`}
          >
            <Piano className="w-4 h-4" />
          </div>
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-editorial text-xl sm:text-2xl tracking-tight theme-text-strong text-slate-50 leading-none">
              ChordFlow
            </span>
            <span className="hidden sm:inline text-[11px] font-mono-studio tracking-wider uppercase theme-text-muted text-slate-500">
              {audioStatus === 'ready' ? 'Grand Ready' : 'Studio Edition'}
            </span>
          </div>
        </div>

        {/* Right Controls: 3 Mood Themes + Haptics + MIDI + Soundbrenner */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* 3-Mood Theme Switcher */}
          <div
            className="theme-pill hidden md:flex items-center p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]"
            role="group"
            aria-label="情境主題"
          >
            {THEMES.map((t) => {
              const Icon = t.icon;
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    hapticSwipe();
                    onChangeTheme(t.id);
                  }}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                    active
                      ? 'theme-pill-active bg-slate-100 text-slate-950 font-semibold'
                      : 'theme-text-muted text-slate-400 hover:text-slate-100'
                  }`}
                  title={`切換至 ${t.label}`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Mobile Compact Theme Cycle */}
          <button
            type="button"
            onClick={() => {
              hapticSwipe();
              const order: StudioThemeId[] = ['oled', 'morandi', 'ivory'];
              const next = order[(order.indexOf(theme) + 1) % order.length];
              onChangeTheme(next);
            }}
            className="theme-pill md:hidden p-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-300 cursor-pointer"
            title="切換情境主題（OLED / 莫蘭迪 / 暖紙白）"
            aria-label="切換主題"
          >
            {theme === 'ivory' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : theme === 'morandi' ? (
              <Palette className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Linear Motor Haptics Toggle */}
          <button
            type="button"
            onClick={() => {
              onToggleHaptics();
              if (!hapticsEnabled) hapticSwipe();
            }}
            className={`p-2 rounded-xl border transition cursor-pointer ${
              hapticsEnabled
                ? isIvory
                  ? 'bg-zinc-900/10 border-zinc-900/20 text-zinc-800'
                  : 'bg-white/[0.06] border-white/[0.12] text-slate-200'
                : 'theme-pill bg-white/[0.02] border-white/[0.06] text-slate-500'
            }`}
            title={hapticsEnabled ? '觸覺震動回饋：開' : '觸覺震動回饋：關'}
            aria-label="觸覺回饋開關"
          >
            <Vibrate className="w-3.5 h-3.5" />
          </button>

          {/* MIDI Status */}
          <div
            className="theme-pill hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.07] text-[11px] text-slate-400"
            title={
              midiState.connected
                ? `已連接 MIDI：${midiState.deviceNames.join(', ')}`
                : '觸控 / 電腦鍵盤模式就緒'
            }
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                midiState.connected
                  ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]'
                  : 'bg-slate-500'
              }`}
            />
            <span className="max-w-[100px] truncate">
              {midiState.connected ? midiState.deviceNames[0] : '觸控 / MIDI'}
            </span>
          </div>

          {/* Soundbrenner Metronome Button */}
          <button
            type="button"
            onClick={() => {
              hapticSwipe();
              onOpenMetronome();
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer tabular-nums whitespace-nowrap ${
              metronomeRunning
                ? 'bg-orange-500/20 border-orange-400/50 text-orange-300 font-semibold'
                : 'theme-pill bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-slate-200'
            }`}
          >
            {metronomeRunning ? (
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-ping" />
            ) : (
              <Activity className="w-3.5 h-3.5 opacity-75" />
            )}
            <span>{metronomeRunning ? `${metronomeBpm} BPM` : '拍子機'}</span>
          </button>
        </div>
      </header>

      {/* Scrollable Craft-Style Editorial Magazine Canvas */}
      <main className="studio-stage-bg flex-1 min-h-0 overflow-y-auto scroll-smooth">
        <div className="max-w-[1080px] mx-auto px-4 sm:px-7 py-6 sm:py-9 space-y-10 pb-14">
          {/* ==============================================================
              COVER SPREAD: Asymmetric Magazine Hero + 12-Key Geometric Ring
              ============================================================== */}
          <section className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-5 items-stretch">
            {/* Editorial Feature Cover Card */}
            <div
              className={`craft-card rounded-[28px] p-6 sm:p-8 flex flex-col justify-between gap-7 border ${
                isIvory
                  ? 'bg-gradient-to-br from-white via-[#faf6ee] to-[#efe7d8] border-zinc-900/10'
                  : theme === 'morandi'
                    ? 'bg-gradient-to-br from-[#1d2430] via-[#171c25] to-[#12151b] border-slate-300/[0.12]'
                    : 'bg-gradient-to-br from-[#111521] via-[#0a0c12] to-[#050608] border-white/[0.1]'
              }`}
            >
              {/* Subtle Architectural Staff-Line Watermark */}
              <svg
                viewBox="0 0 360 120"
                className="pointer-events-none absolute -right-6 -top-2 w-72 h-28 opacity-[0.07]"
                aria-hidden="true"
              >
                {[24, 38, 52, 66, 80].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    y1={y}
                    x2="360"
                    y2={y}
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                ))}
                <circle cx="150" cy="66" r="7" fill="currentColor" />
                <circle cx="205" cy="52" r="7" fill="currentColor" />
                <circle cx="260" cy="38" r="7" fill="currentColor" />
                <path
                  d="M 150 56 Q 178 24 205 42"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M 205 42 Q 232 14 260 28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>

              <div className="relative z-10 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono-studio uppercase tracking-[0.22em] text-sky-400/90 font-semibold">
                    {lastMeta.editorialTag}
                  </span>
                  <span className="h-[1px] w-8 bg-current opacity-15" />
                  <span className="text-[10px] uppercase tracking-widest theme-text-muted text-slate-500">
                    繼續練習
                  </span>
                </div>

                <div>
                  <p className="font-editorial italic text-2xl sm:text-3xl theme-text-muted text-slate-400 leading-none mb-1.5">
                    {lastMeta.englishTitle}
                  </p>
                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight theme-text-strong text-slate-50 leading-tight">
                    {lastMeta.title}
                  </h1>
                </div>

                <p className="text-xs sm:text-sm theme-text-muted text-slate-400 leading-relaxed max-w-md">
                  {lastMeta.subtitle}
                </p>
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(lastMode)}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition cursor-pointer shadow-sm ${
                    isIvory
                      ? 'bg-zinc-900 hover:bg-zinc-800 text-stone-50'
                      : 'bg-slate-100 hover:bg-white text-slate-950'
                  }`}
                >
                  <span>開始練習</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('virtual-piano')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium transition cursor-pointer ${
                    isIvory
                      ? 'bg-white/70 hover:bg-white border-zinc-900/12 text-zinc-800'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.1] text-slate-200'
                  }`}
                >
                  <Keyboard className="w-4 h-4 opacity-70" />
                  <span>虛擬鋼琴</span>
                </button>
              </div>
            </div>

            {/* Sophisticated 12-Key Geometric Progress Dial Card (Zero Childish Badges) */}
            <button
              type="button"
              onClick={() => {
                hapticSwipe();
                onOpenProgress();
              }}
              className={`craft-card theme-card text-left rounded-[28px] p-6 border flex flex-col justify-between gap-4 cursor-pointer group ${
                isIvory
                  ? 'bg-white/85 border-zinc-900/10'
                  : 'bg-white/[0.025] hover:bg-white/[0.045] border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <div>
                  <span className="text-[10px] font-mono-studio uppercase tracking-[0.2em] theme-text-muted text-slate-500">
                    Circle of Fifths Mastery
                  </span>
                  <h2 className="text-sm font-semibold theme-text-strong text-slate-200 mt-0.5">
                    12 調熟練幾何環
                  </h2>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 transition" />
              </div>

              {/* Minimalist 12-Segment Geometric Ring SVG */}
              <div className="flex items-center justify-center py-1">
                <div className="relative w-40 h-40">
                  <svg viewBox="0 0 180 180" className="w-full h-full">
                    {CIRCLE_OF_FIFTHS_KEYS.map((key, idx) => {
                      const count = analytics.keyCounts[key] ?? 0;
                      const ratio = count / maxKeyCount;
                      const start = idx * 30 + 3.5;
                      const end = (idx + 1) * 30 - 3.5;
                      const strokeColor =
                        count === 0
                          ? isIvory
                            ? 'rgba(24,24,27,0.08)'
                            : 'rgba(255,255,255,0.08)'
                          : ratio > 0.66
                            ? '#34d399'
                            : ratio > 0.33
                              ? '#38bdf8'
                              : '#a78bfa';
                      const labelPos = polar(90, 90, 77, idx * 30 + 15);
                      return (
                        <g key={key}>
                          <path
                            d={arcSegmentPath(90, 90, 62, start, end)}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth={count > 0 ? 7.5 : 5}
                            strokeLinecap="round"
                          />
                          <text
                            x={labelPos.x}
                            y={labelPos.y + 3}
                            textAnchor="middle"
                            fontSize="8.5"
                            fontFamily="JetBrains Mono, monospace"
                            fontWeight={count > 0 ? '700' : '500'}
                            fill={
                              count > 0
                                ? isIvory
                                  ? '#18181b'
                                  : '#e2e8f0'
                                : isIvory
                                  ? '#a1a1aa'
                                  : '#64748b'
                            }
                          >
                            {key}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Center Clean Metric */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-extrabold tabular-nums theme-text-strong text-slate-50 leading-none">
                      {analytics.todayCount}
                    </span>
                    <span className="text-[10px] theme-text-muted text-slate-500 mt-1">
                      今日完成
                    </span>
                  </div>
                </div>
              </div>

              {/* Whisper Footer Telemetry */}
              <div className="flex items-center justify-between pt-3 border-t border-white/[0.07] text-[11px] font-mono-studio theme-text-muted text-slate-400 tabular-nums">
                <span>累計 {analytics.totalCompleted} 和弦</span>
                <span>連勝 {bestStreakAllTime}</span>
                <span>{practicedKeysCount}/12 調</span>
              </div>
            </button>
          </section>

          {/* ==============================================================
              SECTION 01: 每日核心訓練 (Asymmetric Editorial Spread)
              ============================================================== */}
          <section className="space-y-4">
            <div className="flex items-end justify-between px-1">
              <div>
                <span className="text-[10px] font-mono-studio uppercase tracking-[0.22em] theme-text-muted text-slate-500">
                  01 · Practice Studio
                </span>
                <h2 className="font-editorial text-2xl sm:text-3xl theme-text-strong text-slate-100 leading-tight mt-0.5">
                  核心和弦與聲部訓練
                </h2>
              </div>
              <span className="hidden sm:inline text-xs theme-text-muted text-slate-500">
                支援左／右滑動切題與長按試聽
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-4">
              {/* Featured Tall Editorial Card: Smart Voice Leading */}
              <button
                type="button"
                onClick={() => navigate('voice-leading')}
                className={`craft-card text-left rounded-[24px] p-6 border flex flex-col justify-between gap-6 cursor-pointer group ${
                  isIvory
                    ? 'bg-gradient-to-br from-[#eef4fb] via-white to-[#f6f1e7] border-zinc-900/10'
                    : 'bg-gradient-to-br from-[#0e1b2d] via-[#0b111d] to-[#080a0f] border-sky-400/[0.15]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono-studio font-semibold bg-sky-500/15 text-sky-400 border border-sky-400/25">
                      <Sparkles className="w-3 h-3" />
                      Tymoczko Voice Leading
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 transition" />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold tracking-tight theme-text-strong text-slate-50">
                    智能聲部連接實戰
                  </h3>
                  <p className="text-xs sm:text-sm theme-text-muted text-slate-400 leading-relaxed">
                    經典流行爵士進行、同調隨機與不限調挑戰，搭配琴鍵上方 SVG 聲部弧線，一眼看穿最小半音移動與共同音。
                  </p>
                </div>

                {/* Decorative Mini Voice-Leading Arc Preview */}
                <div
                  className={`rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 ${
                    isIvory
                      ? 'bg-zinc-900/[0.045] border-zinc-900/10'
                      : 'bg-black/25 border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-mono-studio text-xs font-semibold">
                    <span
                      className={`px-2 py-0.5 rounded-md ${
                        isIvory
                          ? 'bg-violet-600/12 text-violet-800'
                          : 'bg-violet-500/20 text-violet-300'
                      }`}
                    >
                      ii7
                    </span>
                    <span className={isIvory ? 'text-zinc-400' : 'text-slate-500'}>
                      →
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md ${
                        isIvory
                          ? 'bg-amber-600/15 text-amber-800'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      V7
                    </span>
                    <span className={isIvory ? 'text-zinc-400' : 'text-slate-500'}>
                      →
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md ${
                        isIvory
                          ? 'bg-sky-600/12 text-sky-800'
                          : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      Imaj7
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-mono-studio ${
                      isIvory ? 'text-zinc-500' : 'text-slate-400'
                    }`}
                  >
                    Close · Shell · Rootless · Drop 2
                  </span>
                </div>
              </button>

              {/* Stacked Pair on Right */}
              <div className="grid grid-cols-1 gap-4">
                <button
                  type="button"
                  onClick={() => navigate('drill')}
                  className={`craft-card text-left rounded-[24px] p-5 border flex flex-col justify-between gap-3 cursor-pointer group ${
                    isIvory
                      ? 'bg-gradient-to-br from-[#fdf7ec] to-white border-zinc-900/10'
                      : 'bg-gradient-to-br from-[#1b160e] via-[#110f0c] to-[#08080a] border-amber-400/[0.14]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/25 flex items-center justify-center">
                        <Layers className="w-4 h-4 text-amber-400" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold theme-text-strong text-slate-50">
                          和弦與轉位閃卡
                        </h3>
                        <p className="text-[11px] theme-text-muted text-slate-400">
                          12 調五度圈 · 9 種和弦 · 教學指法與盲測
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition shrink-0" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('challenge')}
                  className={`craft-card text-left rounded-[24px] p-5 border flex flex-col justify-between gap-3 cursor-pointer group ${
                    isIvory
                      ? 'bg-gradient-to-br from-[#edf7f2] to-white border-zinc-900/10'
                      : 'bg-gradient-to-br from-[#0d1c17] via-[#0a1210] to-[#080a0a] border-emerald-400/[0.14]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-emerald-400/15 border border-emerald-400/25 flex items-center justify-center">
                        <Timer className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold theme-text-strong text-slate-50">
                          限時即興挑戰
                        </h3>
                        <p className="text-[11px] theme-text-muted text-slate-400">
                          跟拍倒數 · 毫秒反應統計 · 一鍵重練錯題
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition shrink-0" />
                  </div>
                </button>
              </div>
            </div>
          </section>

          {/* ==============================================================
              SECTION 02: 風格與空間幾何教室 (Craft Editorial Duo)
              ============================================================== */}
          <section className="space-y-4">
            <div>
              <span className="text-[10px] font-mono-studio uppercase tracking-[0.22em] theme-text-muted text-slate-500">
                02 · Atelier & Spatial Theory
              </span>
              <h2 className="font-editorial text-2xl sm:text-3xl theme-text-strong text-slate-100 leading-tight mt-0.5">
                鍵盤風格與立體幾何教室
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => navigate('styles')}
                className={`craft-card text-left rounded-[24px] p-6 border flex flex-col justify-between gap-5 cursor-pointer group ${
                  isIvory
                    ? 'bg-gradient-to-br from-[#fbf0ea] via-white to-[#f6efe6] border-zinc-900/10'
                    : 'bg-gradient-to-br from-[#211311] via-[#120d0e] to-[#08090c] border-orange-400/[0.15]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono-studio uppercase tracking-widest text-orange-400 font-semibold">
                      <Disc3 className="w-3.5 h-3.5" />
                      24 Groove Patterns
                    </span>
                    <h3 className="text-xl font-bold theme-text-strong text-slate-50">
                      Rock 風格與 24 種實戰節奏
                    </h3>
                    <p className="text-xs theme-text-muted text-slate-400 leading-relaxed">
                      搖滾流派深度導覽、雙軌 Mini Piano Roll 音高曲線，與即時左手低音貝斯監看膠囊。
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-orange-400 transition shrink-0" />
                </div>

                {/* Mini Piano Roll Decorative Bars */}
                <div className="flex items-end gap-1.5 h-7 opacity-60">
                  {[45, 70, 55, 90, 60, 80, 40, 95, 65, 50, 85, 60].map(
                    (h, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${h}%` }}
                        className={`flex-1 rounded-full ${
                          idx % 3 === 0 ? 'bg-amber-400/70' : 'bg-sky-400/60'
                        }`}
                      />
                    )
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('cube-dance')}
                className={`craft-card text-left rounded-[24px] p-6 border flex flex-col justify-between gap-5 cursor-pointer group ${
                  isIvory
                    ? 'bg-gradient-to-br from-[#f2eefb] via-white to-[#eef3fa] border-zinc-900/10'
                    : 'bg-gradient-to-br from-[#191229] via-[#100d19] to-[#08090d] border-violet-400/[0.16]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono-studio uppercase tracking-widest text-violet-400 font-semibold">
                      <Box className="w-3.5 h-3.5" />
                      3D Voice-Leading Orbifold
                    </span>
                    <h3 className="text-xl font-bold theme-text-strong text-slate-50">
                      Cube Dance 立體和聲圖譜
                    </h3>
                    <p className="text-xs theme-text-muted text-slate-400 leading-relaxed">
                      拖曳旋轉四座立體和弦方塊，直覺探索三和弦單半音平滑轉化的幾何關係與自動巡禮。
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-violet-400 transition shrink-0" />
                </div>

                <div className="flex items-center gap-2 text-[10px] font-mono-studio text-violet-300/75">
                  <span className="px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-400/20">
                    C → Am → F → Dm
                  </span>
                  <span className="opacity-60">±1 Semitone Topology</span>
                </div>
              </button>
            </div>
          </section>

          {/* ==============================================================
              SECTION 03: 樂理百科與隨身樂器 (Swipeable Magazine Deck on Mobile)
              ============================================================== */}
          <section className="space-y-4">
            <div className="flex items-end justify-between px-1">
              <div>
                <span className="text-[10px] font-mono-studio uppercase tracking-[0.22em] theme-text-muted text-slate-500">
                  03 · Theory Atlas & Instruments
                </span>
                <h2 className="font-editorial text-2xl sm:text-3xl theme-text-strong text-slate-100 leading-tight mt-0.5">
                  樂理百科與隨身樂器工具
                </h2>
              </div>
              <span className="sm:hidden text-[11px] theme-text-muted text-slate-500">
                左右滑動瀏覽 →
              </span>
            </div>

            <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5 overflow-x-auto sm:overflow-visible no-scrollbar snap-x snap-mandatory pb-1">
              <CompactEditorialCard
                icon={BookOpen}
                tint="text-sky-400"
                tag="115 Chords"
                title="和弦手冊 & 五線譜"
                desc="名稱查找、琴鍵與互動大譜表雙向即時反查。"
                isIvory={isIvory}
                onClick={() => navigate('reference', 'chords')}
              />
              <CompactEditorialCard
                icon={Disc}
                tint="text-violet-400"
                tag="Circle of 5ths"
                title="互動五度圈"
                desc="大小調與三種小調公式、順階三和弦與七和弦。"
                isIvory={isIvory}
                onClick={() => navigate('reference', 'circle')}
              />
              <CompactEditorialCard
                icon={Globe2}
                tint="text-emerald-400"
                tag="100+ Scales"
                title="全球音階手冊"
                desc="世界音階圖鑑與按琴鍵逆向辨識音階。"
                isIvory={isIvory}
                onClick={() => navigate('reference', 'scales')}
              />
              <CompactEditorialCard
                icon={Keyboard}
                tint={isIvory ? 'text-zinc-800' : 'text-slate-100'}
                tag="16 Voices"
                title="16 音色虛擬鋼琴"
                desc="平台鋼琴、Rhodes、管風琴、雙排 4 八度。"
                isIvory={isIvory}
                onClick={() => navigate('virtual-piano')}
              />
              <CompactEditorialCard
                icon={Activity}
                tint="text-orange-400"
                tag={metronomeRunning ? `${metronomeBpm} BPM` : 'Soundbrenner'}
                title="精準拍子機"
                desc="旋轉大圓盤 BPM、強弱拍柱與背景運作。"
                isIvory={isIvory}
                activeBadge={metronomeRunning}
                onClick={() => {
                  hapticSwipe();
                  onOpenMetronome();
                }}
              />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

interface CompactEditorialCardProps {
  icon: React.FC<{ className?: string }>;
  tint: string;
  tag: string;
  title: string;
  desc: string;
  isIvory: boolean;
  activeBadge?: boolean;
  onClick: () => void;
}

const CompactEditorialCard: React.FC<CompactEditorialCardProps> = ({
  icon: Icon,
  tint,
  tag,
  title,
  desc,
  isIvory,
  activeBadge = false,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`craft-card theme-card snap-start min-w-[215px] sm:min-w-0 text-left rounded-[22px] p-4 border flex flex-col justify-between gap-4 cursor-pointer group ${
      isIvory
        ? 'bg-white/85 border-zinc-900/10'
        : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/[0.08]'
    }`}
  >
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div
          className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
            isIvory
              ? 'bg-zinc-900/[0.04] border-zinc-900/10'
              : 'bg-white/[0.05] border-white/[0.08]'
          }`}
        >
          <Icon className={`w-4 h-4 ${tint}`} />
        </div>
        <span
          className={`px-2 py-0.5 rounded-md text-[10px] font-mono-studio border whitespace-nowrap ${
            activeBadge
              ? 'bg-orange-500/20 border-orange-400/50 text-orange-300 font-semibold'
              : isIvory
                ? 'bg-zinc-900/[0.04] border-zinc-900/10 text-zinc-600'
                : 'bg-white/[0.03] border-white/[0.07] text-slate-400'
          }`}
        >
          {tag}
        </span>
      </div>
      <div>
        <h3 className="text-sm font-bold theme-text-strong text-slate-100 group-hover:text-sky-400 transition">
          {title}
        </h3>
        <p className="mt-1 text-[11px] theme-text-muted text-slate-400 leading-relaxed">
          {desc}
        </p>
      </div>
    </div>

    <div className="flex items-center justify-end text-[11px] theme-text-muted text-slate-500 group-hover:text-slate-200 transition">
      <ArrowUpRight className="w-3.5 h-3.5" />
    </div>
  </button>
);
