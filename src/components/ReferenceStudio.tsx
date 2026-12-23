import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Disc, Globe2 } from 'lucide-react';
import type { ReferenceSubTab } from '../types/music';
import { ChordDictionaryPanel } from './ChordDictionaryPanel';
import { CircleOfFifthsPanel } from './CircleOfFifthsPanel';
import { WorldScalesPanel } from './WorldScalesPanel';

interface ReferenceStudioProps {
  minMidi: number;
  onShiftOctave: (delta: number) => void;
  externalActiveMidi?: Set<number>;
  subTab?: ReferenceSubTab;
  onSubTabChange?: (tab: ReferenceSubTab) => void;
  initialChordSymbol?: string | null;
  initialKey?: string | null;
  returnLabel?: string | null;
  onReturnToPractice?: () => void;
}

const SUB_TABS: {
  id: ReferenceSubTab;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'chords',
    label: '和弦手冊',
    desc: '115 種和弦查詢 · 鍵盤／五線譜雙向反查',
    icon: BookOpen,
  },
  {
    id: 'circle',
    label: '五度圈',
    desc: '大小調 / 三種小調公式 · 順階三和弦與七和弦',
    icon: Disc,
  },
  {
    id: 'scales',
    label: '全球音階手冊',
    desc: '世界音階圖鑑 · 琴鍵逆向辨識音階',
    icon: Globe2,
  },
];

export const ReferenceStudio: React.FC<ReferenceStudioProps> = ({
  minMidi,
  onShiftOctave,
  externalActiveMidi,
  subTab: controlledSubTab,
  onSubTabChange,
  initialChordSymbol,
  initialKey,
  returnLabel,
  onReturnToPractice,
}) => {
  const [internalSubTab, setInternalSubTab] = useState<ReferenceSubTab>('chords');
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = onSubTabChange ?? setInternalSubTab;
  const currentMeta = SUB_TABS.find((t) => t.id === subTab) ?? SUB_TABS[0];

  return (
    <div className="theme-canvas flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Monochrome Studio Sub-Navigation Strip + Bi-Directional Return Breadcrumb */}
      <div className="theme-bar compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 border-b border-white/[0.08] bg-black/40">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {returnLabel && onReturnToPractice && (
            <button
              type="button"
              onClick={onReturnToPractice}
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-300 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>返回{returnLabel}</span>
            </button>
          )}
          <div className="theme-pill flex items-center bg-white/[0.04] border border-white/[0.08] p-0.5 rounded-xl shrink-0">
            {SUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'theme-pill-active bg-slate-100 text-slate-950 font-semibold shadow-sm'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <span className="hidden md:inline text-[11px] theme-text-muted text-slate-500 truncate">
          {currentMeta.desc}
        </span>
      </div>

      {subTab === 'chords' ? (
        <ChordDictionaryPanel
          minMidi={minMidi}
          onShiftOctave={onShiftOctave}
          externalActiveMidi={externalActiveMidi}
          initialChordSymbol={initialChordSymbol}
        />
      ) : subTab === 'circle' ? (
        <CircleOfFifthsPanel minMidi={minMidi} initialKey={initialKey} />
      ) : (
        <WorldScalesPanel
          minMidi={minMidi}
          externalActiveMidi={externalActiveMidi}
        />
      )}
    </div>
  );
};
