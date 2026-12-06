import React from 'react';
import { Trophy, Flame, Clock, Target, RotateCcw, X } from 'lucide-react';
import type { StruggledChordSummary } from '../types/music';

interface ChallengeSummaryModalProps {
  open: boolean;
  accuracy: number;
  bestStreak: number;
  avgReactionMs: number;
  totalChords: number;
  struggledChords: StruggledChordSummary[];
  onPracticeMissed: (symbols: string[]) => void;
  onRestart: () => void;
  onClose: () => void;
}

export const ChallengeSummaryModal: React.FC<ChallengeSummaryModalProps> = ({
  open,
  accuracy,
  bestStreak,
  avgReactionMs,
  totalChords,
  struggledChords,
  onPracticeMissed,
  onRestart,
  onClose,
}) => {
  if (!open) return null;

  const top3 = struggledChords.slice(0, 3);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-slate-950 border border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-bold text-slate-50">
              限時挑戰結算（共 {totalChords} 題）
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Metrics Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-center">
              <Target className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <div className="text-2xl font-bold text-emerald-400 tabular-nums">
                {accuracy}%
              </div>
              <div className="text-[11px] text-slate-400">準確率</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-center">
              <Flame className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <div className="text-2xl font-bold text-amber-300 tabular-nums">
                {bestStreak}
              </div>
              <div className="text-[11px] text-slate-400">最高連勝</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-center">
              <Clock className="w-4 h-4 text-sky-400 mx-auto mb-1" />
              <div className="text-2xl font-bold text-sky-300 tabular-nums">
                {avgReactionMs > 0 ? `${avgReactionMs}` : '—'}
              </div>
              <div className="text-[11px] text-slate-400">平均反應 ms</div>
            </div>
          </div>

          {/* Top 3 Struggled Chords */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              最常卡關的 3 個和弦
            </h3>
            {top3.length > 0 ? (
              <div className="space-y-1.5">
                {top3.map((item, idx) => (
                  <div
                    key={item.symbol}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-300 text-xs font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="text-base font-bold text-slate-100">
                        {item.symbol}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs tabular-nums">
                      {item.misses > 0 && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 font-medium">
                          漏彈 {item.misses} 次
                        </span>
                      )}
                      <span className="text-slate-400 font-mono">
                        {item.avgReactionMs} ms
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-300 text-center">
                太棒了！本回合沒有任何卡關和弦。
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            {top3.length > 0 && (
              <button
                type="button"
                onClick={() => onPracticeMissed(top3.map((c) => c.symbol))}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-semibold text-sm transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>一鍵重練錯題（針對這 {top3.length} 個和弦）</span>
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onRestart}
                className="py-2 rounded-xl bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition cursor-pointer"
              >
                再挑戰一回合
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-medium text-xs transition cursor-pointer"
              >
                返回練習
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
