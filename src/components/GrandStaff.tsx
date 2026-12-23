import React, { useMemo, useState } from 'react';
import { Note } from 'tonal';

export type AccidentalChoice = '' | '#' | 'b';

interface GrandStaffProps {
  /** MIDI pitches currently displayed on the staff */
  midiNotes: number[];
  /** Optional explicit note spellings aligned with midiNotes (e.g. ['C4','Eb4','G4']) */
  noteNames?: string[];
  /** Root chroma (0..11) to subtly highlight the root notehead */
  rootChroma?: number;
  /** Enable click-to-place/remove notes directly on the staff */
  interactive?: boolean;
  /** Callback when user clicks a note slot on the staff (interactive mode) */
  onToggleMidi?: (midi: number) => void;
  /** Compact height variant for smaller spaces */
  compact?: boolean;
}

/**
 * Diatonic staff step number: C0 = 0, D0 = 1, ..., B0 = 6, C1 = 7, ...
 * Middle C (C4) = 28.
 * Treble bottom line (E4) = 30; top line (F5) = 38.
 * Bass bottom line (G2) = 18; top line (A3) = 26.
 */
const LETTER_TO_STEP: Record<string, number> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};
const STEP_TO_LETTER = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const STEP_TO_NATURAL_SEMITONE = [0, 2, 4, 5, 7, 9, 11];

// Visual geometry in SVG coordinates (viewBox 0 0 360 156)
const LINE_GAP = 10; // px between two adjacent staff lines
const HALF_STEP = LINE_GAP / 2; // 5px per diatonic step
// Treble lines: F5(38) at y=22, D5(36)=32, B4(34)=42, G4(32)=52, E4(30)=62
const TREBLE_BOTTOM_Y = 62; // E4 (step 30)
// Middle C4 (step 28) sits cleanly between treble (y=72) and bass (y=86)
// Bass lines: A3(26) at y=96, F3(24)=106, D3(22)=116, B2(20)=126, G2(18)=136
const BASS_TOP_Y = 96; // A3 (step 26)

function diatonicStepToY(step: number, clef: 'treble' | 'bass'): number {
  if (clef === 'treble') {
    return TREBLE_BOTTOM_Y - (step - 30) * HALF_STEP;
  }
  return BASS_TOP_Y - (step - 26) * HALF_STEP;
}

function parseSpellToStaff(midi: number, preferredName?: string) {
  const raw = preferredName || Note.fromMidi(midi) || 'C4';
  const parsed = Note.get(raw);
  const letter = (parsed.letter || 'C').toUpperCase();
  const oct = parsed.oct ?? Math.floor(midi / 12) - 1;
  const acc = parsed.acc || '';
  const step = oct * 7 + (LETTER_TO_STEP[letter] ?? 0);
  const clef: 'treble' | 'bass' = midi >= 60 ? 'treble' : 'bass';
  const y = diatonicStepToY(step, clef);
  return { midi, label: raw, letter, oct, acc, step, clef, y };
}

function stepToMidi(step: number, acc: AccidentalChoice): number {
  const oct = Math.floor(step / 7);
  const letterIdx = ((step % 7) + 7) % 7;
  const baseMidi = (oct + 1) * 12 + STEP_TO_NATURAL_SEMITONE[letterIdx];
  const offset = acc === '#' ? 1 : acc === 'b' ? -1 : 0;
  return baseMidi + offset;
}

function stepToLabel(step: number, acc: AccidentalChoice): string {
  const oct = Math.floor(step / 7);
  const letterIdx = ((step % 7) + 7) % 7;
  const sym = acc === '#' ? '♯' : acc === 'b' ? '♭' : '';
  return `${STEP_TO_LETTER[letterIdx]}${sym}${oct}`;
}

function getLedgerLineYs(step: number, clef: 'treble' | 'bass'): number[] {
  const ys: number[] = [];
  if (clef === 'treble') {
    // Below treble bottom line E4 (30): C4 (28), A3 (26)...
    for (let s = 28; s >= step; s -= 2) {
      ys.push(diatonicStepToY(s, 'treble'));
    }
    // Above treble top line F5 (38): A5 (40), C6 (42)...
    for (let s = 40; s <= step; s += 2) {
      ys.push(diatonicStepToY(s, 'treble'));
    }
  } else {
    // Above bass top line A3 (26): C4 (28)...
    for (let s = 28; s <= step; s += 2) {
      ys.push(diatonicStepToY(s, 'bass'));
    }
    // Below bass bottom line G2 (18): E2 (16), C2 (14)...
    for (let s = 16; s >= step; s -= 2) {
      ys.push(diatonicStepToY(s, 'bass'));
    }
  }
  return ys;
}

export const GrandStaff: React.FC<GrandStaffProps> = ({
  midiNotes,
  noteNames,
  rootChroma,
  interactive = false,
  onToggleMidi,
  compact = false,
}) => {
  const [accidental, setAccidental] = useState<AccidentalChoice>('');
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [hoverSlot, setHoverSlot] = useState<{
    step: number;
    clef: 'treble' | 'bass';
    y: number;
    midi: number;
    label: string;
  } | null>(null);

  const renderedNotes = useMemo(() => {
    const items = midiNotes
      .map((midi, idx) => parseSpellToStaff(midi, noteNames?.[idx]))
      .sort((a, b) => a.midi - b.midi);

    // Offset seconds (adjacent diatonic steps in same clef) horizontally so noteheads never collide
    const withOffsets = items.map((n) => ({ ...n, xOffset: 0, accColumn: 0 }));
    for (let i = 1; i < withOffsets.length; i++) {
      const prev = withOffsets[i - 1];
      const cur = withOffsets[i];
      if (
        prev.clef === cur.clef &&
        Math.abs(cur.step - prev.step) <= 1 &&
        prev.xOffset === 0
      ) {
        cur.xOffset = 14;
      }
    }

    // Stagger accidentals horizontally if two notes with accidentals are close vertically
    const accNotes = withOffsets.filter((n) => n.acc);
    for (let i = 1; i < accNotes.length; i++) {
      const prev = accNotes[i - 1];
      const cur = accNotes[i];
      if (Math.abs(cur.y - prev.y) < 16) {
        cur.accColumn = (prev.accColumn + 1) % 2;
      }
    }

    return withOffsets;
  }, [midiNotes, noteNames]);

  // Interactive pointer mapping: find nearest treble or bass diatonic step
  const resolveSlotFromSvgY = (svgY: number) => {
    // Midpoint between treble C4 (y=72) and bass A3 (y=96) is ~83
    if (svgY <= 82) {
      const rawStep = Math.round(30 + (TREBLE_BOTTOM_Y - svgY) / HALF_STEP);
      const clampedStep = Math.max(28, Math.min(41, rawStep)); // C4 .. B5
      const midi = stepToMidi(clampedStep, accidental);
      return {
        step: clampedStep,
        clef: 'treble' as const,
        y: diatonicStepToY(clampedStep, 'treble'),
        midi,
        label: stepToLabel(clampedStep, accidental),
      };
    } else {
      const rawStep = Math.round(26 + (BASS_TOP_Y - svgY) / HALF_STEP);
      const clampedStep = Math.max(15, Math.min(27, rawStep)); // D2 .. B3
      const midi = stepToMidi(clampedStep, accidental);
      return {
        step: clampedStep,
        clef: 'bass' as const,
        y: diatonicStepToY(clampedStep, 'bass'),
        midi,
        label: stepToLabel(clampedStep, accidental),
      };
    }
  };

  const getSvgCoords = (
    svg: SVGSVGElement,
    clientX: number,
    clientY: number
  ): { x: number; y: number } => {
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const local = pt.matrixTransform(ctm.inverse());
      return { x: local.x, y: local.y };
    }
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 340,
      y: ((clientY - rect.top) / rect.height) * 158,
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    const { x: relX, y: relY } = getSvgCoords(
      e.currentTarget,
      e.clientX,
      e.clientY
    );
    if (relX < 58 || relX > 325 || relY < 4 || relY > 154) {
      setHoverSlot(null);
      return;
    }
    setHoverSlot(resolveSlotFromSvgY(relY));
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!interactive || !onToggleMidi) return;
    const { x: relX, y: relY } = getSvgCoords(
      e.currentTarget,
      e.clientX,
      e.clientY
    );
    if (relX < 58 || relX > 325 || relY < 4 || relY > 154) return;
    const slot = resolveSlotFromSvgY(relY);
    onToggleMidi(slot.midi);
  };

  const noteX = 185;
  const trebleLines = [22, 32, 42, 52, 62];
  const bassLines = [96, 106, 116, 126, 136];

  return (
    <div className="flex flex-col items-center w-full">
      {interactive && (
        <div className="w-full flex items-center justify-between gap-2 mb-2 px-1">
          <span className="text-[10px] text-slate-400">
            點擊五線譜放置 / 移除音符
          </span>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-lg p-0.5">
              {(
                [
                  { id: 'b', label: '♭ 降' },
                  { id: '', label: '♮ 原音' },
                  { id: '#', label: '♯ 升' },
                ] as { id: AccidentalChoice; label: string }[]
              ).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setAccidental(item.id)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                    accidental === item.id
                      ? 'bg-slate-100 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div
              className="hidden sm:flex items-center bg-white/[0.04] border border-white/[0.08] rounded-lg p-0.5 text-[10px] font-mono-studio text-slate-400"
              title="調整五線譜縮放比例"
            >
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                className="px-1.5 py-0.5 hover:text-slate-100 cursor-pointer"
                aria-label="縮小五線譜"
              >
                −
              </button>
              <span className="px-1 tabular-nums">{Math.round(zoomScale * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.min(1.3, Number((z + 0.15).toFixed(2))))}
                className="px-1.5 py-0.5 hover:text-slate-100 cursor-pointer"
                aria-label="放大五線譜"
              >
                +
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        style={{ backgroundColor: 'var(--staff-bg)' }}
        className={`relative w-full rounded-2xl border border-white/[0.08] overflow-hidden flex items-center justify-center px-3 py-2 ${
          compact ? 'h-[136px]' : 'h-[204px] sm:h-[220px]'
        }`}
      >
        <svg
          viewBox="0 0 340 158"
          preserveAspectRatio="xMidYMid meet"
          style={{
            transform: `scale(${zoomScale})`,
            transformOrigin: 'center center',
          }}
          className={`w-full h-full block select-none transition-transform duration-150 ${
            interactive ? 'cursor-crosshair' : ''
          }`}
          onPointerMove={handleSvgPointerMove}
          onPointerLeave={() => setHoverSlot(null)}
          onClick={handleSvgClick}
          role="img"
          aria-label="互動大譜表五線譜"
        >
          {/* Left Grand Staff Barline & Brace */}
          <line
            x1="24"
            y1="22"
            x2="24"
            y2="136"
            stroke="var(--staff-bar)"
            strokeWidth="2"
          />
          <path
            d="M 20 22 C 12 42, 16 68, 10 79 C 16 90, 12 116, 20 136"
            fill="none"
            stroke="var(--staff-bar)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Right End Barline */}
          <line
            x1="316"
            y1="22"
            x2="316"
            y2="136"
            stroke="var(--staff-line)"
            strokeWidth="1.5"
          />

          {/* Treble Staff 5 Lines */}
          {trebleLines.map((y) => (
            <line
              key={`t-${y}`}
              x1="24"
              y1={y}
              x2="316"
              y2={y}
              stroke="var(--staff-line)"
              strokeWidth="1"
            />
          ))}

          {/* Bass Staff 5 Lines */}
          {bassLines.map((y) => (
            <line
              key={`b-${y}`}
              x1="24"
              y1={y}
              x2="316"
              y2={y}
              stroke="var(--staff-line)"
              strokeWidth="1"
            />
          ))}

          {/* Treble Clef Glyph */}
          <text
            x="33"
            y="58"
            fontSize="44"
            fill="var(--staff-clef)"
            fontFamily="Georgia, 'Times New Roman', serif"
          >
            𝄞
          </text>

          {/* Bass Clef Glyph */}
          <text
            x="34"
            y="126"
            fontSize="34"
            fill="var(--staff-clef)"
            fontFamily="Georgia, 'Times New Roman', serif"
          >
            𝄢
          </text>

          {/* Hover Preview Ghost Note (interactive mode) */}
          {interactive && hoverSlot && (
            <g className="pointer-events-none">
              {getLedgerLineYs(hoverSlot.step, hoverSlot.clef).map((ly) => (
                <line
                  key={`hl-${ly}`}
                  x1={noteX - 13}
                  y1={ly}
                  x2={noteX + 13}
                  y2={ly}
                  stroke="rgba(56,189,248,0.55)"
                  strokeWidth="1.2"
                />
              ))}
              <ellipse
                cx={noteX}
                cy={hoverSlot.y}
                rx="7"
                ry="4.8"
                transform={`rotate(-18 ${noteX} ${hoverSlot.y})`}
                fill="rgba(56,189,248,0.28)"
                stroke="#38bdf8"
                strokeWidth="1.3"
              />
              <rect
                x={noteX + 26}
                y={hoverSlot.y - 9}
                width="36"
                height="16"
                rx="4"
                fill="rgba(15,23,42,0.92)"
                stroke="rgba(56,189,248,0.45)"
                strokeWidth="0.8"
              />
              <text
                x={noteX + 44}
                y={hoverSlot.y + 3}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
                fill="#7dd3fc"
              >
                {hoverSlot.label}
              </text>
            </g>
          )}

          {/* Rendered Active Chord / Scale Notes */}
          {renderedNotes.map((n) => {
            const cx = noteX + n.xOffset;
            const isRoot =
              rootChroma !== undefined && ((n.midi % 12) + 12) % 12 === rootChroma;
            const ledgerYs = getLedgerLineYs(n.step, n.clef);
            const accSymbol =
              n.acc === '#'
                ? '♯'
                : n.acc === '##'
                  ? '𝄪'
                  : n.acc === 'b'
                    ? '♭'
                    : n.acc === 'bb'
                      ? '𝄫'
                      : '';

            return (
              <g
                key={`${n.midi}-${n.label}`}
                onClick={(e) => {
                  if (interactive && onToggleMidi) {
                    e.stopPropagation();
                    onToggleMidi(n.midi);
                  }
                }}
                className={interactive ? 'cursor-pointer' : undefined}
              >
                {/* Ledger lines */}
                {ledgerYs.map((ly) => (
                  <line
                    key={`l-${n.midi}-${ly}`}
                    x1={cx - 12}
                    y1={ly}
                    x2={cx + 12}
                    y2={ly}
                    stroke="var(--staff-bar)"
                    strokeWidth="1.2"
                  />
                ))}

                {/* Accidental symbol to the left of notehead */}
                {accSymbol && (
                  <text
                    x={noteX - 18 - n.accColumn * 12}
                    y={n.y + 4.5}
                    fontSize="14"
                    fontWeight="700"
                    fill={isRoot ? 'var(--staff-acc-root)' : 'var(--staff-acc)'}
                  >
                    {accSymbol}
                  </text>
                )}

                {/* Notehead ellipse */}
                <ellipse
                  cx={cx}
                  cy={n.y}
                  rx="6.8"
                  ry="4.7"
                  transform={`rotate(-18 ${cx} ${n.y})`}
                  fill={isRoot ? 'var(--staff-root)' : 'var(--staff-note)'}
                  stroke={isRoot ? 'var(--staff-root-stroke)' : 'var(--staff-note-stroke)'}
                  strokeWidth="1"
                />
              </g>
            );
          })}

          {/* Empty state subtle hint */}
          {renderedNotes.length === 0 && !hoverSlot && (
            <text
              x="185"
              y="82"
              textAnchor="middle"
              fontSize="10.5"
              fill="var(--staff-empty)"
            >
              {interactive ? '點按譜線或下方琴鍵開始辨識和弦' : '按下琴鍵即時顯示五線譜'}
            </text>
          )}
        </svg>
      </div>
    </div>
  );
};
