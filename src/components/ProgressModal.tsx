import React from 'react';
import { X, Flame, CheckCircle2, Award, Keyboard } from 'lucide-react';
import { CIRCLE_OF_FIFTHS_KEYS } from '../engine/theory';
import type { PracticeAnalytics } from '../utils/storage';

interface ProgressModalProps {
  open: boolean;
  onClose: () => void;
  analytics: PracticeAnalytics;
  bestStreakAllTime: number;
}

export const ProgressModal: React.FC<ProgressModalProps> = ({
  open,
  onClose,
  analytics,
  bestStreakAllTime,
}) => {
  if (!open) return null;

  const counts = CIRCLE_OF_FIFTHS_KEYS.map(
    (k) => analytics.keyCounts[k] ?? 0
  );
  const maxKeyCount = Math.max(1, ...counts);
  const practicedKeysCount = counts.filter((c) => c > 0).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-popover-in w-full max-w-md rounded-2xl bg-[#0b1120] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08]">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              練習紀錄與 12 調熟練度
            </h2>
            <p className="text-[11px] text-slate-400">
              本機自動累計 · 已覆蓋 {practicedKeysCount} / 12 個調性
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] cursor-pointer"
            aria-label="關閉練習紀錄"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* 3 Clean Monochrome Studio KPIs */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] text-center">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <div className="text-2xl font-bold text-slate-50 tabular-nums">
                {analytics.todayCount}
              </div>
              <div className="text-[11px] text-slate-400">今日完成</div>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] text-center">
              <Award className="w-4 h-4 text-sky-400 mx-auto mb-1" />
              <div className="text-2xl font-bold text-slate-50 tabular-nums">
                {analytics.totalCompleted}
              </div>
              <div className="text-[11px] text-slate-400">累計和弦</div>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] text-center">
              <Flame className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <div className="text-2xl font-bold text-slate-50 tabular-nums">
                {bestStreakAllTime}
              </div>
              <div className="text-[11px] text-slate-400">最高連勝</div>
            </div>
          </div>

          {/* 12-Key Mastery Grid (Circle of Fifths) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-300">
                12 調練習熱度（五度圈順序）
              </span>
              <span className="text-[10px] text-slate-500">
                數字為完成次數
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {CIRCLE_OF_FIFTHS_KEYS.map((key) => {
                const count = analytics.keyCounts[key] ?? 0;
                const ratio = count / maxKeyCount;
                let cellClass =
                  'bg-white/[0.03] border-white/[0.06] text-slate-500';
                if (count > 0 && ratio < 0.35) {
                  cellClass =
                    'bg-sky-500/15 border-sky-400/25 text-sky-200';
                } else if (count > 0 && ratio < 0.7) {
                  cellClass =
                    'bg-sky-500/30 border-sky-400/45 text-sky-100';
                } else if (count > 0) {
                  cellClass =
                    'bg-emerald-500/25 border-emerald-400/50 text-emerald-100';
                }

                return (
                  <div
                    key={key}
                    className={`py-2 rounded-lg border text-center transition ${cellClass}`}
                  >
                    <div className="text-xs font-bold leading-none">{key}</div>
                    <div className="text-[10px] font-mono opacity-80 mt-1 tabular-nums">
                      {count}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Studio Shortcuts Reference */}
          <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.07] space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
              <Keyboard className="w-3.5 h-3.5 text-slate-400" />
              <span>操作與快捷鍵指南</span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-400">
              <span>
                <kbd className="font-mono text-slate-200">Z–M / Q–I</kbd> 雙八度彈奏
              </span>
              <span>
                <kbd className="font-mono text-slate-200">Space</kbd> 聽示範音色
              </span>
              <span>
                <kbd className="font-mono text-slate-200">← / →</kbd> 上下切換和弦
              </span>
              <span>螢幕點鍵自動累加組和弦</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
