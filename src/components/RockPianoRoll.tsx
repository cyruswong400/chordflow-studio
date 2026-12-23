import React, { useMemo } from 'react';
import { Note } from 'tonal';
import type { GrooveStepEvent } from '../audio/rockGrooveEngine';

interface RockPianoRollProps {
  barEvents: GrooveStepEvent[];
  subdivision: 8 | 16;
  activeStep: number;
  barLabel: string;
  rhLabels: string[];
  lhLabels: string[];
}

const STEP_LABELS_8 = ['1', '&', '2', '&', '3', '&', '4', '&'];
const STEP_LABELS_16 = [
  '1',
  'e',
  '&',
  'a',
  '2',
  'e',
  '&',
  'a',
  '3',
  'e',
  '&',
  'a',
  '4',
  'e',
  '&',
  'a',
];

/**
 * 2-Lane Interactive Mini Piano Roll visualizing actual pitch contour & note durations
 * for both RH (top lane, Sky) and LH (bottom lane, Violet) across 8th or 16th steps.
 */
export const RockPianoRoll: React.FC<RockPianoRollProps> = ({
  barEvents,
  subdivision,
  activeStep,
  barLabel,
  rhLabels,
  lhLabels,
}) => {
  const stepLabels = subdivision === 16 ? STEP_LABELS_16 : STEP_LABELS_8;
  const beatsPerStep = 4 / subdivision;

  // Compute vertical pitch bounds separately for RH and LH so melodic contours shine cleanly
  const { rhRange, lhRange } = useMemo(() => {
    const rhPitches: number[] = [];
    const lhPitches: number[] = [];
    for (const ev of barEvents) {
      if (ev.rhMidi.length > 0) {
        const avg =
          ev.rhMidi.reduce((s, m) => s + m, 0) / ev.rhMidi.length;
        rhPitches.push(avg);
      }
      if (ev.lhMidi.length > 0) {
        const top = Math.max(...ev.lhMidi);
        lhPitches.push(top);
      }
    }
    const calcBounds = (arr: number[]) => {
      if (arr.length === 0) return { min: 0, max: 1 };
      const min = Math.min(...arr);
      const max = Math.max(...arr);
      return max - min < 1 ? { min: min - 1, max: max + 1 } : { min, max };
    };
    return {
      rhRange: calcBounds(rhPitches),
      lhRange: calcBounds(lhPitches),
    };
  }, [barEvents]);

  const toTopPct = (val: number, range: { min: number; max: number }) => {
    const norm = (val - range.min) / Math.max(0.001, range.max - range.min);
    // High pitch near top (10%), low pitch near bottom (64%) so the bar fits cleanly inside the lane
    return 64 - norm * 54;
  };

  return (
    <div
      data-surface="dark-hardware"
      className="compact-hide-short w-full max-w-4xl rounded-xl bg-[#0b101b] border border-white/[0.1] px-2.5 py-1.5 select-none text-slate-100"
    >
      {/* Beat Ruler */}
      <div
        className="grid items-center text-center mb-1"
        style={{
          gridTemplateColumns: `36px repeat(${subdivision}, minmax(0, 1fr))`,
        }}
      >
        <span className="text-[9px] font-mono text-slate-500 text-left">
          {barLabel}
        </span>
        {stepLabels.map((lbl, idx) => {
          const isDownbeat = idx % (subdivision / 4) === 0;
          const isActive = activeStep === idx;
          return (
            <span
              key={`r-${idx}`}
              className={`text-[9px] font-mono rounded transition ${
                isActive
                  ? 'bg-emerald-400 text-slate-950 font-bold'
                  : isDownbeat
                    ? 'text-slate-300 font-semibold'
                    : 'text-slate-600'
              }`}
            >
              {lbl}
            </span>
          );
        })}
      </div>

      {/* RH Pitch-Contour Lane */}
      <div className="grid items-center gap-0" style={{ gridTemplateColumns: '36px 1fr' }}>
        <span className="text-[10px] font-mono font-bold text-sky-400">RH</span>
        <div className="relative h-9 rounded-lg bg-slate-950/70 border border-white/[0.05] overflow-hidden">
          {/* Beat Gridlines */}
          <div
            className="absolute inset-0 grid pointer-events-none"
            style={{ gridTemplateColumns: `repeat(${subdivision}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: subdivision }).map((_, i) => (
              <div
                key={`grid-rh-${i}`}
                className={`h-full border-l ${
                  i === 0
                    ? 'border-transparent'
                    : i % (subdivision / 4) === 0
                      ? 'border-white/[0.08]'
                      : 'border-white/[0.03]'
                } ${activeStep === i ? 'bg-emerald-400/[0.08]' : ''}`}
              />
            ))}
          </div>

          {/* RH Note Bars (positioned by actual pitch height & duration!) */}
          {barEvents.map((ev) => {
            if (ev.rhMidi.length === 0) return null;
            const avgPitch =
              ev.rhMidi.reduce((s, m) => s + m, 0) / ev.rhMidi.length;
            const leftPct = (ev.step / subdivision) * 100;
            const rawSteps = Math.max(0.85, ev.rhDurationBeats / beatsPerStep);
            const clampedSteps = Math.min(subdivision - ev.step, rawSteps);
            const widthPct = (clampedSteps / subdivision) * 100;
            const topPct = toTopPct(avgPitch, rhRange);
            const isActive = activeStep === ev.step;
            const label =
              rhLabels[ev.step] && rhLabels[ev.step] !== '·' && rhLabels[ev.step] !== '—'
                ? rhLabels[ev.step]
                : ev.rhMidi.length === 1
                  ? Note.pitchClass(Note.fromMidi(ev.rhMidi[0]))
                  : '●';

            return (
              <div
                key={`rh-bar-${ev.step}`}
                style={{
                  left: `calc(${leftPct}% + 1px)`,
                  width: `calc(${widthPct}% - 2px)`,
                  top: `${topPct}%`,
                }}
                className={`absolute h-[11px] rounded-[4px] flex items-center justify-center text-[8.5px] font-mono font-bold leading-none transition-colors overflow-hidden ${
                  isActive
                    ? 'bg-emerald-400 text-slate-950 shadow-[0_0_8px_rgba(52,211,153,0.7)] z-10'
                    : ev.anticipatesNext || ev.accent
                      ? 'bg-amber-400/80 text-slate-950'
                      : 'bg-sky-400/75 text-slate-950'
                }`}
                title={ev.rhMidi.map((m) => Note.fromMidi(m)).join(' ')}
              >
                <span className="truncate px-0.5">{label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* LH Bass Contour Lane */}
      <div
        className="grid items-center gap-0 mt-1"
        style={{ gridTemplateColumns: '36px 1fr' }}
      >
        <span className="text-[10px] font-mono font-bold text-violet-400">LH</span>
        <div className="relative h-7 rounded-lg bg-slate-950/70 border border-white/[0.05] overflow-hidden">
          <div
            className="absolute inset-0 grid pointer-events-none"
            style={{ gridTemplateColumns: `repeat(${subdivision}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: subdivision }).map((_, i) => (
              <div
                key={`grid-lh-${i}`}
                className={`h-full border-l ${
                  i === 0
                    ? 'border-transparent'
                    : i % (subdivision / 4) === 0
                      ? 'border-white/[0.08]'
                      : 'border-white/[0.03]'
                } ${activeStep === i ? 'bg-emerald-400/[0.08]' : ''}`}
              />
            ))}
          </div>

          {barEvents.map((ev) => {
            if (ev.lhMidi.length === 0) return null;
            const topPitch = Math.max(...ev.lhMidi);
            const leftPct = (ev.step / subdivision) * 100;
            const rawSteps = Math.max(0.85, ev.lhDurationBeats / beatsPerStep);
            const clampedSteps = Math.min(subdivision - ev.step, rawSteps);
            const widthPct = (clampedSteps / subdivision) * 100;
            const topPct = Math.max(12, Math.min(54, toTopPct(topPitch, lhRange) * 0.85));
            const isActive = activeStep === ev.step;
            const label =
              lhLabels[ev.step] && lhLabels[ev.step] !== '·' && lhLabels[ev.step] !== '—'
                ? lhLabels[ev.step]
                : Note.pitchClass(Note.fromMidi(ev.lhMidi[0]));

            return (
              <div
                key={`lh-bar-${ev.step}`}
                style={{
                  left: `calc(${leftPct}% + 1px)`,
                  width: `calc(${widthPct}% - 2px)`,
                  top: `${topPct}%`,
                }}
                className={`absolute h-[10px] rounded-[4px] flex items-center justify-center text-[8px] font-mono font-bold leading-none transition-colors overflow-hidden ${
                  isActive
                    ? 'bg-emerald-400 text-slate-950 shadow-[0_0_8px_rgba(52,211,153,0.7)] z-10'
                    : 'bg-violet-400/75 text-slate-950'
                }`}
                title={ev.lhMidi.map((m) => Note.fromMidi(m)).join(' + ')}
              >
                <span className="truncate px-0.5">{label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
