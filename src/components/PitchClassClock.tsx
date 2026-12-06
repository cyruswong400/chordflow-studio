import React, { useMemo } from 'react';
import { Note } from 'tonal';
import type { CubeTransitionResult } from '../engine/cubeDance';

const PC_LABELS = [
  'C',
  'D♭',
  'D',
  'E♭',
  'E',
  'F',
  'F♯',
  'G',
  'A♭',
  'A',
  'B♭',
  'B',
];

const BLACK_CHROMAS = new Set([1, 3, 6, 8, 10]);

interface PitchClassClockProps {
  transition: CubeTransitionResult;
}

/**
 * Synchronized 12-tone Pitch-Class Clock + compact 2-octave Mini Piano Keyboard.
 * Visually highlights which 2 voices stayed stationary (common tones in Amber/Emerald)
 * and which single voice moved by ±1 semitone (animated Cyan arrow & glow).
 */
export const PitchClassClock: React.FC<PitchClassClockProps> = ({
  transition,
}) => {
  const { midi, commonMidi, movedVoices, node } = transition;

  const activePcs = useMemo(
    () => new Set(midi.map((m) => ((m % 12) + 12) % 12)),
    [midi]
  );
  const commonPcs = useMemo(
    () => new Set(commonMidi.map((m) => ((m % 12) + 12) % 12)),
    [commonMidi]
  );
  const movedTargetPcs = useMemo(
    () => new Set(movedVoices.map((v) => ((v.toMidi % 12) + 12) % 12)),
    [movedVoices]
  );

  // Clock geometry
  const cx = 100;
  const cy = 100;
  const rDot = 68;
  const rLabel = 86;

  const pcPoint = (pc: number, radius: number) => {
    const angle = (pc / 12) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    };
  };

  // Ordered polygon points for the triad triangle on the pitch-class clock
  const trianglePoints = useMemo(() => {
    const pcsSorted = Array.from(activePcs).sort((a, b) => a - b);
    return pcsSorted
      .map((pc) => {
        const pt = pcPoint(pc, rDot);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');
  }, [activePcs]);

  // Mini piano C3 (48) .. C5 (72)
  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: { midi: number; label: string; idx: number }[] = [];
    const blacks: { midi: number; afterWhite: number }[] = [];
    let wIdx = -1;
    for (let m = 48; m <= 72; m++) {
      const ch = m % 12;
      if (!BLACK_CHROMAS.has(ch)) {
        wIdx += 1;
        whites.push({ midi: m, label: Note.fromMidi(m), idx: wIdx });
      } else {
        blacks.push({ midi: m, afterWhite: wIdx });
      }
    }
    return { whiteKeys: whites, blackKeys: blacks };
  }, []);

  const commonMidiSet = useMemo(() => new Set(commonMidi), [commonMidi]);
  const movedToMidiSet = useMemo(
    () => new Set(movedVoices.map((v) => v.toMidi)),
    [movedVoices]
  );
  const movedFromMidiSet = useMemo(
    () => new Set(movedVoices.map((v) => v.fromMidi)),
    [movedVoices]
  );
  const allMidiSet = useMemo(() => new Set(midi), [midi]);

  const whiteW = 100 / whiteKeys.length;
  const blackW = whiteW * 0.62;

  return (
    <div className="flex flex-col gap-2.5">
      {/* 12-Tone Pitch-Class Circle */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-2.5 flex flex-col items-center">
        <div className="w-full flex items-center justify-between text-[10px] text-slate-400 mb-1">
          <span className="font-semibold uppercase tracking-wider">
            12 音高圓環 (Pitch-Class Clock)
          </span>
          <span className="font-mono text-indigo-300">
            Σ = {node.pcSum === 0 ? '0 (12)' : node.pcSum} mod 12
          </span>
        </div>

        <svg
          viewBox="0 0 200 200"
          className="w-40 h-40 sm:w-44 sm:h-44 select-none overflow-visible"
          aria-label="12 音高類圓環"
        >
          <defs>
            <marker
              id="pc-arrow-ccw"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>
            <marker
              id="pc-arrow-cw"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
            </marker>
          </defs>

          {/* Outer dial ring */}
          <circle
            cx={cx}
            cy={cy}
            r={rDot}
            fill="none"
            stroke="#1e293b"
            strokeWidth="1.5"
          />

          {/* Active Triad Polygon */}
          {trianglePoints && (
            <polygon
              points={trianglePoints}
              fill={
                node.quality === 'augmented'
                  ? 'rgba(168, 85, 247, 0.16)'
                  : node.quality === 'major'
                    ? 'rgba(56, 189, 248, 0.16)'
                    : 'rgba(251, 191, 36, 0.15)'
              }
              stroke={
                node.quality === 'augmented'
                  ? '#c084fc'
                  : node.quality === 'major'
                    ? '#38bdf8'
                    : '#fbbf24'
              }
              strokeWidth="2"
              strokeLinejoin="round"
              className="transition-all duration-300"
            />
          )}

          {/* Animated Semitone Motion Arc(s) */}
          {movedVoices.map((mv, idx) => {
            const fromPc = ((mv.fromMidi % 12) + 12) % 12;
            const toPc = ((mv.toMidi % 12) + 12) % 12;
            if (fromPc === toPc) return null;
            const pFrom = pcPoint(fromPc, rDot - 11);
            const pTo = pcPoint(toPc, rDot - 11);
            const isUp = mv.delta > 0;
            return (
              <g key={`mv-${idx}`}>
                <line
                  x1={pFrom.x}
                  y1={pFrom.y}
                  x2={pTo.x}
                  y2={pTo.y}
                  stroke={isUp ? '#38bdf8' : '#fbbf24'}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  markerEnd={isUp ? 'url(#pc-arrow-ccw)' : 'url(#pc-arrow-cw)'}
                />
              </g>
            );
          })}

          {/* 12 Pitch-Class Nodes */}
          {PC_LABELS.map((lbl, pc) => {
            const pt = pcPoint(pc, rDot);
            const lblPt = pcPoint(pc, rLabel);
            const isActive = activePcs.has(pc);
            const isCommon = commonPcs.has(pc);
            const isMoved = movedTargetPcs.has(pc);

            let fill = '#1e293b';
            let stroke = '#334155';
            let r = 4.2;

            if (isMoved) {
              fill = '#38bdf8';
              stroke = '#e0f2fe';
              r = 7.2;
            } else if (isCommon) {
              fill = '#fbbf24';
              stroke = '#fef3c7';
              r = 6.8;
            } else if (isActive) {
              fill = '#34d399';
              stroke = '#d1fae5';
              r = 6.5;
            }

            return (
              <g key={pc}>
                {isMoved && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={11.5}
                    fill="none"
                    stroke="#38bdf8"
                    strokeOpacity="0.45"
                    strokeWidth="1.5"
                    className="animate-ping"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={r}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isActive ? 1.8 : 1}
                  className="transition-all duration-200"
                />
                <text
                  x={lblPt.x}
                  y={lblPt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={`text-[9px] font-mono font-bold ${
                    isMoved
                      ? 'fill-sky-300'
                      : isCommon
                        ? 'fill-amber-300'
                        : isActive
                          ? 'fill-emerald-300'
                          : 'fill-slate-500'
                  }`}
                >
                  {lbl}
                </text>
              </g>
            );
          })}

          {/* Center Chord Label */}
          <text
            x={cx}
            y={cy - 4}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-slate-100 text-[18px] font-extrabold"
          >
            {node.label}
          </text>
          <text
            x={cx}
            y={cy + 14}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-slate-400 text-[8.5px] font-mono"
          >
            {transition.isAdjacent
              ? transition.direction === 'ccw'
                ? '↑ +1 半音'
                : '↓ -1 半音'
              : transition.direction === 'jump'
                ? `跨區移動 ${transition.totalSemitones}`
                : '起始和弦'}
          </text>
        </svg>
      </div>

      {/* Synchronized Mini Piano Keyboard (C3–C5) */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-2">
        <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
          <span className="font-semibold">連動鋼琴鍵位 (C3–C5)</span>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              共同音
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              移動音
            </span>
          </div>
        </div>

        <div className="relative w-full h-16 rounded-md overflow-hidden bg-slate-950 p-0.5 select-none">
          <div className="relative w-full h-full">
            <div className="flex w-full h-full gap-[1px]">
              {whiteKeys.map((k) => {
                const isCommon = commonMidiSet.has(k.midi);
                const isMoved = movedToMidiSet.has(k.midi);
                const isActive = allMidiSet.has(k.midi);
                const wasFrom = movedFromMidiSet.has(k.midi) && !isActive;

                let cls = 'bg-slate-200';
                if (isMoved) {
                  cls = 'bg-sky-400 ring-1 ring-inset ring-sky-200';
                } else if (isCommon) {
                  cls = 'bg-amber-300 ring-1 ring-inset ring-amber-500';
                } else if (isActive) {
                  cls = 'bg-emerald-400';
                } else if (wasFrom) {
                  cls = 'bg-slate-300 ring-1 ring-inset ring-sky-400/70';
                }

                return (
                  <div
                    key={k.midi}
                    className={`flex-1 h-full rounded-b-[3px] flex flex-col items-center justify-end pb-0.5 transition-colors duration-200 ${cls}`}
                  >
                    {wasFrom && (
                      <span className="w-1.5 h-1.5 rounded-full border border-sky-600 mb-0.5" />
                    )}
                    {k.midi % 12 === 0 && (
                      <span className="text-[7px] font-mono text-slate-600 leading-none">
                        {k.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {blackKeys.map((k) => {
              const isCommon = commonMidiSet.has(k.midi);
              const isMoved = movedToMidiSet.has(k.midi);
              const isActive = allMidiSet.has(k.midi);
              const wasFrom = movedFromMidiSet.has(k.midi) && !isActive;
              const leftPct = (k.afterWhite + 1) * whiteW;

              let cls = 'bg-slate-900 border-slate-700';
              if (isMoved) {
                cls = 'bg-sky-400 border-sky-200';
              } else if (isCommon) {
                cls = 'bg-amber-400 border-amber-200';
              } else if (isActive) {
                cls = 'bg-emerald-400 border-emerald-200';
              } else if (wasFrom) {
                cls = 'bg-slate-700 border-sky-400';
              }

              return (
                <div
                  key={k.midi}
                  style={{
                    left: `${leftPct}%`,
                    width: `${blackW}%`,
                    transform: 'translateX(-50%)',
                  }}
                  className={`absolute top-0 h-[60%] z-10 rounded-b-[3px] border-x border-b transition-colors duration-200 ${cls}`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
