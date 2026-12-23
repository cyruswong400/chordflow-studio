import React, { useMemo } from 'react';
import { Note } from 'tonal';
import { SEMITONE_OFFSET_TO_KEY } from '../hooks/useComputerKeyboard';
import { hapticKeyTap } from '../utils/haptics';

const BLACK_KEY_CHROMAS = new Set([1, 3, 6, 8, 10]);

// Realistic slight acoustic piano offsets for black keys (fraction of a white key width)
const BLACK_KEY_OFFSETS: Record<number, number> = {
  1: -0.05, // C#
  3: 0.05,  // D#
  6: -0.06, // F#
  8: 0,     // G#
  10: 0.06, // A#
};

interface KeyDescriptor {
  midi: number;
  chroma: number;
  isBlack: boolean;
  label: string;
  whiteIndex: number; // for white keys: own index; for black keys: preceding white key index
  keyShortcut?: string;
}

export interface PianoKeyboardProps {
  minMidi: number;
  activeMidi: Set<number>;
  targetMidi: number[];
  targetNoteNames: string[];
  commonMidi: number[];
  movingMidi: number[];
  prevMidi?: number[];
  rootChroma?: number;
  showRootMarker?: boolean;
  demoHighlightMidi?: Set<number>;
  wrongFlashMidi: Set<number>;
  fingering: number[];
  showHints: boolean;
  showFingering: boolean;
  flexiblePitchClass?: boolean;
  onToggleKey: (midi: number) => void;
}

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  minMidi,
  activeMidi,
  targetMidi,
  targetNoteNames,
  commonMidi,
  movingMidi,
  prevMidi = [],
  rootChroma,
  showRootMarker = false,
  demoHighlightMidi,
  wrongFlashMidi,
  fingering,
  showHints,
  showFingering,
  flexiblePitchClass = false,
  onToggleKey,
}) => {

  const { whiteKeys, blackKeys, whiteCount } = useMemo(() => {
    const whites: KeyDescriptor[] = [];
    const blacks: KeyDescriptor[] = [];
    let currentWhiteIdx = -1;

    for (let offset = 0; offset <= 24; offset++) {
      const midi = minMidi + offset;
      const chroma = midi % 12;
      const isBlack = BLACK_KEY_CHROMAS.has(chroma);
      const label = Note.fromMidi(midi);
      const keyShortcut = SEMITONE_OFFSET_TO_KEY[offset];

      if (!isBlack) {
        currentWhiteIdx += 1;
        whites.push({
          midi,
          chroma,
          isBlack: false,
          label,
          whiteIndex: currentWhiteIdx,
          keyShortcut,
        });
      } else {
        blacks.push({
          midi,
          chroma,
          isBlack: true,
          label,
          whiteIndex: currentWhiteIdx,
          keyShortcut,
        });
      }
    }

    return {
      whiteKeys: whites,
      blackKeys: blacks,
      whiteCount: whites.length,
    };
  }, [minMidi]);

  const targetSet = useMemo(() => new Set(targetMidi), [targetMidi]);
  const targetChromaSet = useMemo(
    () => new Set(targetMidi.map((m) => ((m % 12) + 12) % 12)),
    [targetMidi]
  );
  const commonSet = useMemo(() => new Set(commonMidi), [commonMidi]);
  const movingSet = useMemo(() => new Set(movingMidi), [movingMidi]);
  const prevSet = useMemo(() => new Set(prevMidi), [prevMidi]);

  const fingeringByMidi = useMemo(() => {
    const map = new Map<number, number>();
    targetMidi.forEach((m, idx) => {
      if (fingering[idx] !== undefined) {
        map.set(m, fingering[idx]);
      }
    });
    return map;
  }, [targetMidi, fingering]);

  const targetNameByMidi = useMemo(() => {
    const map = new Map<number, string>();
    targetMidi.forEach((m, idx) => {
      if (targetNoteNames[idx]) {
        map.set(m, targetNoteNames[idx]);
      }
    });
    return map;
  }, [targetMidi, targetNoteNames]);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    midi: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    hapticKeyTap();
    onToggleKey(midi);
  };

  const whiteWidthPct = 100 / whiteCount;
  const blackWidthPct = whiteWidthPct * 0.62;

  return (
    <div
      data-surface="dark-hardware"
      className="te-keybed relative w-full h-full select-none touch-none rounded-2xl overflow-hidden p-1.5 sm:p-2 border border-white/[0.1]"
      role="application"
      aria-label="互動鋼琴鍵盤"
    >
      {/* Classic Piano Felt Accent Strip (Teenage Engineering × Acoustic Grand hardware detail) */}
      <div className="te-felt-strip absolute top-1.5 sm:top-2 left-1.5 sm:left-2 right-1.5 sm:right-2 h-[3px] z-30 rounded-t-sm pointer-events-none" />
      <div className="relative w-full h-full pt-[2px]">
        {/* White Keys Layer */}
        <div className="flex w-full h-full gap-[2px]">
          {whiteKeys.map((key) => {
            const isPressed = activeMidi.has(key.midi);
            const isTarget = flexiblePitchClass
              ? targetChromaSet.has(key.chroma)
              : targetSet.has(key.midi);
            const isCommon = showHints && commonSet.has(key.midi);
            const isMoving = showHints && movingSet.has(key.midi);
            const isPrevGhost = !showHints && prevSet.has(key.midi);
            const isRootBadge =
              showHints &&
              showRootMarker &&
              rootChroma !== undefined &&
              key.chroma === rootChroma;
            const isWrong =
              wrongFlashMidi.has(key.midi) ||
              (isPressed && !isTarget && targetMidi.length > 0);
            const isHit = (isPressed && isTarget) || Boolean(demoHighlightMidi?.has(key.midi));
            const finger = showHints && showFingering ? fingeringByMidi.get(key.midi) : undefined;
            const isC = key.chroma === 0;

            let bgClass = 'te-white-key text-slate-500';
            if (isHit) {
              bgClass =
                'bg-emerald-400 text-slate-950 shadow-[inset_0_-3px_12px_rgba(16,185,129,0.55)] te-white-key-pressed';
            } else if (isWrong) {
              bgClass =
                'bg-rose-400/90 text-white animate-wrong-flash te-white-key-pressed';
            } else if (isPressed) {
              bgClass = 'bg-slate-300 text-slate-900 te-white-key-pressed';
            } else if (isCommon) {
              bgClass =
                'bg-gradient-to-b from-amber-100 via-amber-200/95 to-amber-300/90 text-amber-950 ring-2 ring-inset ring-amber-400/90';
            } else if (isMoving) {
              bgClass =
                'bg-gradient-to-b from-sky-100 via-sky-200/95 to-sky-300/85 text-sky-950 ring-2 ring-inset ring-sky-400/90';
            }

            return (
              <button
                key={key.midi}
                type="button"
                data-midi={key.midi}
                onPointerDown={(e) => handlePointerDown(e, key.midi)}
                onContextMenu={(e) => e.preventDefault()}
                className={`relative flex-1 h-full rounded-b-lg transition-all duration-75 flex flex-col items-center justify-end pb-1.5 sm:pb-2.5 cursor-pointer focus:outline-none ${bgClass}`}
                aria-label={key.label}
              >
                {/* Root (R) Marker Badge */}
                {isRootBadge && (
                  <span
                    className="mb-1 px-1 py-[1px] rounded bg-violet-600 text-white text-[9px] sm:text-[10px] font-extrabold leading-none shadow-sm"
                    title="和弦根音 (Root)"
                  >
                    R
                  </span>
                )}

                {/* Visual Dot Indicator for Target Notes */}
                {showHints && (isCommon || isMoving) && !isHit && (
                  <span
                    className={`mb-1 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full shadow-sm ${
                      isCommon ? 'bg-amber-500' : 'bg-sky-500'
                    }`}
                  />
                )}

                {/* Subtle Hollow Ring Showing Previous Chord Hand Position in Blind Mode */}
                {isPrevGhost && !isHit && !isWrong && (
                  <span
                    className="mb-1 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border-2 border-slate-500/70"
                    title="上一個和弦手位參考"
                  />
                )}

                {/* Fingering Badge */}
                {finger !== undefined && (
                  <span
                    className={`mb-0.5 text-[10px] sm:text-xs font-bold leading-none px-1 py-0.5 rounded ${
                      isHit
                        ? 'bg-emerald-950/30 text-emerald-950'
                        : isCommon
                          ? 'bg-amber-500/25 text-amber-950'
                          : 'bg-sky-500/25 text-sky-950'
                    }`}
                  >
                    {finger}
                  </span>
                )}

                {/* Note Label on C keys or hinted target keys */}
                <span
                  className={`text-[10px] sm:text-xs font-semibold leading-none tracking-tight ${
                    isHit
                      ? 'text-slate-950 font-bold'
                      : isCommon
                        ? 'text-amber-950 font-bold'
                        : isMoving
                          ? 'text-sky-950 font-bold'
                          : isC
                            ? 'text-slate-600'
                            : 'text-transparent sm:text-slate-400/60'
                  }`}
                >
                  {showHints && isTarget
                    ? targetNameByMidi.get(key.midi) ?? key.label
                    : isC
                      ? key.label
                      : key.label.replace(/\d+/, '')}
                </span>

                {/* Subtle Computer Keyboard Shortcut on Desktop */}
                {key.keyShortcut && (
                  <span className="hidden xl:block mt-0.5 text-[9px] font-mono opacity-40 leading-none">
                    {key.keyShortcut}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Black Keys Layer */}
        {blackKeys.map((key) => {
          const isPressed = activeMidi.has(key.midi);
          const isTarget = flexiblePitchClass
            ? targetChromaSet.has(key.chroma)
            : targetSet.has(key.midi);
          const isCommon = showHints && commonSet.has(key.midi);
          const isMoving = showHints && movingSet.has(key.midi);
          const isPrevGhost = !showHints && prevSet.has(key.midi);
          const isRootBadge =
            showHints &&
            showRootMarker &&
            rootChroma !== undefined &&
            key.chroma === rootChroma;
          const isWrong =
            wrongFlashMidi.has(key.midi) ||
            (isPressed && !isTarget && targetMidi.length > 0);
          const isHit = (isPressed && isTarget) || Boolean(demoHighlightMidi?.has(key.midi));
          const finger = showHints && showFingering ? fingeringByMidi.get(key.midi) : undefined;

          const offset = BLACK_KEY_OFFSETS[key.chroma] ?? 0;
          const leftPct = (key.whiteIndex + 1 + offset) * whiteWidthPct;

          let bgClass = 'te-black-key border-white/[0.1] text-slate-300';
          if (isHit) {
            bgClass =
              'bg-gradient-to-b from-emerald-400 to-emerald-500 border-emerald-200 text-slate-950 te-black-key-pressed';
          } else if (isWrong) {
            bgClass =
              'bg-rose-500 border-rose-300 text-white animate-wrong-flash te-black-key-pressed';
          } else if (isPressed) {
            bgClass =
              'bg-slate-700 border-slate-400 text-white te-black-key-pressed';
          } else if (isCommon) {
            bgClass =
              'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 border-amber-200 text-slate-950 shadow-[0_0_14px_rgba(245,158,11,0.5)]';
          } else if (isMoving) {
            bgClass =
              'bg-gradient-to-b from-sky-300 via-sky-400 to-sky-500 border-sky-200 text-slate-950 shadow-[0_0_14px_rgba(56,189,248,0.5)]';
          }

          return (
            <button
              key={key.midi}
              type="button"
              data-midi={key.midi}
              onPointerDown={(e) => handlePointerDown(e, key.midi)}
              onContextMenu={(e) => e.preventDefault()}
              style={{
                left: `${leftPct}%`,
                width: `${blackWidthPct}%`,
                transform: 'translateX(-50%)',
              }}
              className={`absolute top-0 h-[61%] z-20 rounded-b-md border-x border-b shadow-lg shadow-black/70 transition-all duration-75 flex flex-col items-center justify-end pb-1.5 cursor-pointer focus:outline-none ${bgClass}`}
              aria-label={key.label}
            >
              {isRootBadge && (
                <span
                  className="mb-0.5 px-1 py-[1px] rounded bg-violet-500 text-white text-[8px] sm:text-[9px] font-extrabold leading-none shadow-sm"
                  title="和弦根音 (Root)"
                >
                  R
                </span>
              )}
              {isPrevGhost && !isHit && !isWrong && (
                <span
                  className="mb-1 w-2 h-2 rounded-full border-2 border-slate-400/75"
                  title="上一個和弦手位參考"
                />
              )}
              {finger !== undefined && (
                <span className="text-[10px] font-bold leading-none mb-0.5">
                  {finger}
                </span>
              )}
              {showHints && isTarget && (
                <span className="text-[9px] font-bold leading-none tracking-tighter">
                  {(targetNameByMidi.get(key.midi) ?? key.label).replace(/\d+/, '')}
                </span>
              )}
              {!isTarget && key.keyShortcut && (
                <span className="hidden xl:block text-[9px] font-mono opacity-35 leading-none">
                  {key.keyShortcut}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
