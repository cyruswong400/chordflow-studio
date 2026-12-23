import React, { useMemo } from 'react';
import type { VoiceMovement } from '../types/music';

const BLACK_KEY_CHROMAS = new Set([1, 3, 6, 8, 10]);
const BLACK_KEY_OFFSETS: Record<number, number> = {
  1: -0.05,
  3: 0.05,
  6: -0.06,
  8: 0,
  10: 0.06,
};

interface VoiceLeadingArcsProps {
  minMidi: number;
  movements: VoiceMovement[];
  visible: boolean;
}

/**
 * Computes the exact horizontal center (0..1000 SVG viewBox units) of every MIDI pitch
 * inside the 2-octave keyboard [minMidi, minMidi + 24], aligned 1:1 with PianoKeyboard.tsx.
 */
function buildKeyCenterMap(minMidi: number): Map<number, number> {
  const map = new Map<number, number>();
  let whiteCount = 0;
  for (let off = 0; off <= 24; off++) {
    if (!BLACK_KEY_CHROMAS.has((minMidi + off) % 12)) whiteCount += 1;
  }

  const whiteWidth = 1000 / whiteCount;
  let currentWhiteIdx = -1;

  for (let off = 0; off <= 24; off++) {
    const midi = minMidi + off;
    const chroma = midi % 12;
    const isBlack = BLACK_KEY_CHROMAS.has(chroma);
    if (!isBlack) {
      currentWhiteIdx += 1;
      map.set(midi, (currentWhiteIdx + 0.5) * whiteWidth);
    } else {
      const shift = BLACK_KEY_OFFSETS[chroma] ?? 0;
      map.set(midi, (currentWhiteIdx + 1 + shift) * whiteWidth);
    }
  }
  return map;
}

export const VoiceLeadingArcs: React.FC<VoiceLeadingArcsProps> = ({
  minMidi,
  movements,
  visible,
}) => {
  const centerByMidi = useMemo(() => buildKeyCenterMap(minMidi), [minMidi]);

  if (!visible || movements.length === 0) return null;

  const drawable = movements.filter(
    (mv) => centerByMidi.has(mv.from) && centerByMidi.has(mv.to)
  );
  if (drawable.length === 0) return null;

  return (
    <div
      className="compact-hide-short w-full px-1 sm:px-1.5 h-7 shrink-0 pointer-events-none select-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1000 36"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
      >
        {drawable.map((mv, idx) => {
          const x1 = centerByMidi.get(mv.from)!;
          const x2 = centerByMidi.get(mv.to)!;

          // Stationary common tone -> Amber anchor pin
          if (mv.delta === 0) {
            return (
              <g key={`stay-${mv.from}-${idx}`}>
                <line
                  x1={x2}
                  y1={14}
                  x2={x2}
                  y2={33}
                  stroke="var(--arc-common)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeOpacity="0.85"
                />
                <circle cx={x2} cy={12} r="3.5" fill="var(--arc-common-dot)" />
              </g>
            );
          }

          // Moving voice -> Sky-Blue curved Bézier arc with arrowhead & semitone delta
          const midX = (x1 + x2) / 2;
          const span = Math.abs(x2 - x1);
          const apexY = Math.max(4, 24 - Math.min(20, span * 0.16));
          const pathD = `M ${x1} 32 Q ${midX} ${apexY} ${x2} 31`;
          const sign = mv.delta > 0 ? `+${mv.delta}` : `${mv.delta}`;

          return (
            <g key={`move-${mv.from}-${mv.to}-${idx}`}>
              {/* Origin dot */}
              <circle cx={x1} cy={32} r="2.2" fill="var(--arc-stroke)" fillOpacity="0.55" />
              {/* Curved voice-leading path */}
              <path
                d={pathD}
                fill="none"
                stroke="var(--arc-stroke)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeOpacity="0.92"
              />
              {/* Downward destination chevron */}
              <polygon
                points={`${x2},35 ${x2 - 4},28 ${x2 + 4},28`}
                fill="var(--arc-stroke)"
              />
              {/* Micro semitone label at apex */}
              <text
                x={midX}
                y={Math.max(10, apexY + 1)}
                textAnchor="middle"
                fill="var(--arc-label)"
                fontSize="9.5"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="700"
              >
                {sign}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
