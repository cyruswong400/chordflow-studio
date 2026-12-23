import React, { useEffect, useMemo, useState } from 'react';
import { Chord, Key, Note } from 'tonal';
import { Volume2 } from 'lucide-react';
import { pianoEngine } from '../audio/pianoEngine';
import { PianoKeyboard } from './PianoKeyboard';

interface CircleOfFifthsPanelProps {
  minMidi: number;
  initialKey?: string | null;
}

interface CircleEntry {
  major: string;
  minor: string; // tonic without 'm'
  sig: string;
}

const CIRCLE_DATA: CircleEntry[] = [
  { major: 'C', minor: 'A', sig: '0' },
  { major: 'G', minor: 'E', sig: '1♯' },
  { major: 'D', minor: 'B', sig: '2♯' },
  { major: 'A', minor: 'F#', sig: '3♯' },
  { major: 'E', minor: 'C#', sig: '4♯' },
  { major: 'B', minor: 'G#', sig: '5♯' },
  { major: 'F#', minor: 'D#', sig: '6♯' },
  { major: 'Db', minor: 'Bb', sig: '5♭' },
  { major: 'Ab', minor: 'F', sig: '4♭' },
  { major: 'Eb', minor: 'C', sig: '3♭' },
  { major: 'Bb', minor: 'G', sig: '2♭' },
  { major: 'F', minor: 'D', sig: '1♭' },
];

type CircleScaleMode = 'major' | 'natural-minor' | 'harmonic-minor' | 'melodic-minor';

const SCALE_FORMULAS: Record<
  CircleScaleMode,
  { label: string; wh: string; zh: string; intervals: string }
> = {
  major: {
    label: '大調 Major',
    wh: 'W – W – H – W – W – W – H',
    zh: '全 – 全 – 半 – 全 – 全 – 全 – 半',
    intervals: '1 · 2 · 3 · 4 · 5 · 6 · 7',
  },
  'natural-minor': {
    label: '自然小調 Natural Minor',
    wh: 'W – H – W – W – H – W – W',
    zh: '全 – 半 – 全 – 全 – 半 – 全 – 全',
    intervals: '1 · 2 · b3 · 4 · 5 · b6 · b7',
  },
  'harmonic-minor': {
    label: '和聲小調 Harmonic Minor',
    wh: 'W – H – W – W – H – 1½ – H',
    zh: '全 – 半 – 全 – 全 – 半 – 增二度(3半音) – 半',
    intervals: '1 · 2 · b3 · 4 · 5 · b6 · 7',
  },
  'melodic-minor': {
    label: '旋律小調 Melodic Minor',
    wh: 'W – H – W – W – W – W – H',
    zh: '全 – 半 – 全 – 全 – 全 – 全 – 半',
    intervals: '1 · 2 · b3 · 4 · 5 · 6 · 7',
  },
};

function buildScaleMidiInRange(scaleNotes: readonly string[], minMidi: number): {
  midi: number[];
  names: string[];
  oneOctaveMidi: number[];
} {
  const maxMidi = minMidi + 24;
  if (scaleNotes.length === 0) return { midi: [], names: [], oneOctaveMidi: [] };

  const chromaToName = new Map<number, string>();
  scaleNotes.forEach((n) => {
    const c = Note.chroma(n);
    if (c !== undefined) chromaToName.set(c, n);
  });

  const midi: number[] = [];
  const names: string[] = [];
  for (let m = minMidi; m <= maxMidi; m++) {
    const name = chromaToName.get(((m % 12) + 12) % 12);
    if (name) {
      midi.push(m);
      names.push(`${name}${Math.floor(m / 12) - 1}`);
    }
  }

  // Build exact 1-octave ascending scale starting from tonic near C4 (60)
  const rootChroma = Note.chroma(scaleNotes[0]) ?? 0;
  let startMidi = minMidi + ((rootChroma - (minMidi % 12) + 12) % 12);
  if (startMidi < minMidi + 5 && startMidi + 12 <= maxMidi - 7) {
    startMidi += 12;
  }
  const oneOctaveMidi: number[] = [];
  let cursor = startMidi;
  scaleNotes.forEach((n, idx) => {
    const targetC = Note.chroma(n) ?? 0;
    if (idx === 0) {
      oneOctaveMidi.push(cursor);
    } else {
      const diff = (targetC - (cursor % 12) + 12) % 12 || 12;
      cursor += diff;
      oneOctaveMidi.push(cursor);
    }
  });
  oneOctaveMidi.push(startMidi + 12);

  return { midi, names, oneOctaveMidi };
}

function buildChordMidiForPreview(symbol: string, minMidi: number): {
  midi: number[];
  names: string[];
} {
  const ch = Chord.get(symbol);
  if (ch.empty || ch.notes.length === 0) return { midi: [], names: [] };

  const maxMidi = minMidi + 24;
  const rootC = Note.chroma(ch.notes[0]) ?? 0;
  let cursor = minMidi + ((rootC - (minMidi % 12) + 12) % 12);
  if (cursor < minMidi + 4 && cursor + 12 <= maxMidi - 10) {
    cursor += 12;
  }

  const midi: number[] = [];
  const names: string[] = [];
  ch.notes.forEach((n, idx) => {
    const c = Note.chroma(n) ?? 0;
    if (idx === 0) {
      midi.push(cursor);
    } else {
      const diff = (c - (cursor % 12) + 12) % 12 || 12;
      cursor += diff;
      midi.push(cursor);
    }
    names.push(`${n}${Math.floor(cursor / 12) - 1}`);
  });

  while (
    midi.length > 0 &&
    midi[midi.length - 1] > maxMidi &&
    midi[0] - 12 >= minMidi
  ) {
    for (let i = 0; i < midi.length; i++) {
      midi[i] -= 12;
      names[i] = `${ch.notes[i]}${Math.floor(midi[i] / 12) - 1}`;
    }
  }

  return { midi, names };
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeAnnularWedge(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarToCartesian(cx, cy, outerR, startDeg);
  const p2 = polarToCartesian(cx, cy, outerR, endDeg);
  const p3 = polarToCartesian(cx, cy, innerR, endDeg);
  const p4 = polarToCartesian(cx, cy, innerR, startDeg);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const CircleOfFifthsPanel: React.FC<CircleOfFifthsPanelProps> = ({
  minMidi,
  initialKey,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0); // C major / A minor
  const [scaleMode, setScaleMode] = useState<CircleScaleMode>('major');
  const [previewChordSymbol, setPreviewChordSymbol] = useState<string | null>(
    null
  );
  const [playingMidi, setPlayingMidi] = useState<number | null>(null);

  useEffect(() => {
    if (!initialKey) return;
    const chroma = Note.chroma(initialKey);
    if (chroma === undefined) return;
    const idx = CIRCLE_DATA.findIndex((c) => Note.chroma(c.major) === chroma);
    if (idx >= 0) {
      setSelectedIdx(idx);
      setScaleMode('major');
      setPreviewChordSymbol(null);
    }
  }, [initialKey]);

  const entry = CIRCLE_DATA[selectedIdx];
  const activeTonic = scaleMode === 'major' ? entry.major : entry.minor;

  const keyInfo = useMemo(() => {
    if (scaleMode === 'major') {
      const k = Key.majorKey(entry.major);
      return {
        title: `${entry.major} 大調（Major）`,
        relativeLabel: `關係小調：${entry.minor}m`,
        scale: [...k.scale],
        grades: [...k.grades],
        triads: [...k.triads],
        sevenths: [...k.chords],
      };
    }

    const mk = Key.minorKey(entry.minor);
    const branch =
      scaleMode === 'natural-minor'
        ? mk.natural
        : scaleMode === 'harmonic-minor'
          ? mk.harmonic
          : mk.melodic;
    const labelMap: Record<Exclude<CircleScaleMode, 'major'>, string> = {
      'natural-minor': `${entry.minor} 自然小調（Natural Minor）`,
      'harmonic-minor': `${entry.minor} 和聲小調（Harmonic Minor）`,
      'melodic-minor': `${entry.minor} 旋律小調（Melodic Minor）`,
    };
    return {
      title: labelMap[scaleMode],
      relativeLabel: `關係大調：${entry.major} Major`,
      scale: [...branch.scale],
      grades: [...branch.grades],
      triads: [...branch.triads],
      sevenths: [...branch.chords],
    };
  }, [entry, scaleMode]);

  const scaleLayout = useMemo(
    () => buildScaleMidiInRange(keyInfo.scale, minMidi),
    [keyInfo.scale, minMidi]
  );

  const chordPreviewLayout = useMemo(
    () =>
      previewChordSymbol
        ? buildChordMidiForPreview(previewChordSymbol, minMidi)
        : null,
    [previewChordSymbol, minMidi]
  );

  const keyboardTargetMidi = chordPreviewLayout
    ? chordPreviewLayout.midi
    : scaleLayout.midi;
  const keyboardTargetNames = chordPreviewLayout
    ? chordPreviewLayout.names
    : scaleLayout.names;

  const previewChordRoot = previewChordSymbol
    ? Chord.get(previewChordSymbol).tonic ?? activeTonic
    : activeTonic;

  const handleSelectSector = (idx: number, ring: 'major' | 'minor') => {
    setSelectedIdx(idx);
    setPreviewChordSymbol(null);
    if (ring === 'major') {
      setScaleMode('major');
    } else if (scaleMode === 'major') {
      setScaleMode('natural-minor');
    }
  };

  const handleAuditionScale = () => {
    setPreviewChordSymbol(null);
    pianoEngine.playScaleDemo(
      scaleLayout.oneOctaveMidi,
      'up',
      210,
      setPlayingMidi
    );
  };

  const handleClickChord = (sym: string) => {
    setPreviewChordSymbol(sym);
    const layout = buildChordMidiForPreview(sym, minMidi);
    pianoEngine.playChordDemo(layout.midi, 'block');
  };

  const formula = SCALE_FORMULAS[scaleMode];
  const ivIdx = (selectedIdx + 11) % 12;
  const vIdx = (selectedIdx + 1) % 12;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Main Area: Left SVG Circle of Fifths | Right Scale Formula + Diatonic Triads & 7th Chords */}
      <div className="studio-stage-bg flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-2.5">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-4 items-center">
          {/* Interactive Dual-Ring SVG Circle of Fifths */}
          <div className="flex flex-col items-center">
            <svg
              viewBox="0 0 300 300"
              className="w-[240px] h-[240px] sm:w-[290px] sm:h-[290px] select-none"
              role="img"
              aria-label="互動五度圈轉盤"
            >
              {CIRCLE_DATA.map((item, i) => {
                const startDeg = i * 30 - 15;
                const endDeg = i * 30 + 15;
                const midDeg = i * 30;
                const isSelected = i === selectedIdx;
                const isNeighbor = i === ivIdx || i === vIdx;
                const majorSelected = isSelected && scaleMode === 'major';
                const minorSelected = isSelected && scaleMode !== 'major';

                const outerPos = polarToCartesian(150, 150, 114, midDeg);
                const sigPos = polarToCartesian(150, 150, 137, midDeg);
                const innerPos = polarToCartesian(150, 150, 74, midDeg);

                return (
                  <g key={item.major}>
                    {/* Outer Major Sector */}
                    <path
                      d={describeAnnularWedge(150, 150, 92, 130, startDeg, endDeg)}
                      fill={
                        majorSelected
                          ? 'var(--cof-active-bg)'
                          : isSelected
                            ? 'rgba(56,189,248,0.22)'
                            : isNeighbor
                              ? 'var(--cof-wedge-neighbor)'
                              : 'var(--cof-wedge)'
                      }
                      stroke="var(--cof-stroke)"
                      strokeWidth="1.8"
                      className="cursor-pointer transition-colors"
                      onClick={() => handleSelectSector(i, 'major')}
                    />
                    <text
                      x={outerPos.x}
                      y={outerPos.y + 4.5}
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight="700"
                      fill={
                        majorSelected
                          ? 'var(--cof-active-fg)'
                          : isSelected || isNeighbor
                            ? 'var(--cof-text)'
                            : 'var(--cof-text-dim)'
                      }
                      className="pointer-events-none"
                    >
                      {item.major}
                    </text>

                    {/* Key Signature Outer Tick */}
                    <text
                      x={sigPos.x}
                      y={sigPos.y + 3}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                      fill={isSelected ? 'var(--cof-sig-active)' : 'var(--cof-sig)'}
                      className="pointer-events-none"
                    >
                      {item.sig}
                    </text>

                    {/* Inner Relative Minor Sector */}
                    <path
                      d={describeAnnularWedge(150, 150, 56, 91, startDeg, endDeg)}
                      fill={
                        minorSelected
                          ? 'var(--cof-minor-active-bg)'
                          : isSelected
                            ? 'rgba(139,92,246,0.22)'
                            : isNeighbor
                              ? 'var(--cof-wedge-neighbor-inner)'
                              : 'var(--cof-wedge-inner)'
                      }
                      stroke="var(--cof-stroke)"
                      strokeWidth="1.8"
                      className="cursor-pointer transition-colors"
                      onClick={() => handleSelectSector(i, 'minor')}
                    />
                    <text
                      x={innerPos.x}
                      y={innerPos.y + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill={
                        minorSelected
                          ? 'var(--cof-minor-active-fg)'
                          : isSelected || isNeighbor
                            ? 'var(--cof-text)'
                            : 'var(--cof-text-muted)'
                      }
                      className="pointer-events-none"
                    >
                      {item.minor}m
                    </text>
                  </g>
                );
              })}

              {/* Center Hub Info */}
              <circle
                cx="150"
                cy="150"
                r="52"
                fill="var(--cof-hub-bg)"
                stroke="var(--border-hairline)"
                strokeWidth="1.2"
              />
              <text
                x="150"
                y="142"
                textAnchor="middle"
                fontSize="20"
                fontWeight="800"
                fill="var(--cof-text)"
              >
                {scaleMode === 'major' ? entry.major : `${entry.minor}m`}
              </text>
              <text
                x="150"
                y="158"
                textAnchor="middle"
                fontSize="9.5"
                fill="var(--cof-text-dim)"
              >
                調號 {entry.sig}
              </text>
              <text
                x="150"
                y="172"
                textAnchor="middle"
                fontSize="8.5"
                fill="var(--cof-text-muted)"
              >
                IV {CIRCLE_DATA[ivIdx].major} · V {CIRCLE_DATA[vIdx].major}
              </text>
            </svg>
          </div>

          {/* Right Panel: Scale Mode Switcher + Formula + Diatonic Chords (Triads & 7th Chords) */}
          <div className="flex flex-col gap-3">
            {/* Scale Type Selector + Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-50 tracking-tight">
                  {keyInfo.title}
                </h2>
                <p className="text-xs text-slate-400">
                  {keyInfo.relativeLabel} · 調號 {entry.sig}
                </p>
              </div>

              <button
                type="button"
                onClick={handleAuditionScale}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-white text-slate-950 text-xs font-semibold transition cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>試聽音階</span>
              </button>
            </div>

            {/* 4 Scale Modes (Major + Natural/Harmonic/Melodic Minor) */}
            <div className="flex items-center gap-1 flex-wrap bg-white/[0.03] border border-white/[0.08] p-1 rounded-xl w-fit">
              {(
                [
                  'major',
                  'natural-minor',
                  'harmonic-minor',
                  'melodic-minor',
                ] as CircleScaleMode[]
              ).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setScaleMode(m);
                    setPreviewChordSymbol(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                    scaleMode === m
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {SCALE_FORMULAS[m].label}
                </button>
              ))}
            </div>

            {/* Formula Box (W/H + Chinese + Interval Degrees + Scale Notes) */}
            <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                    推算公式 Scale Formula
                  </div>
                  <div className="text-xs sm:text-sm font-mono font-semibold text-sky-300">
                    {formula.wh}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {formula.zh}（音級：{formula.intervals}）
                  </div>
                </div>
              </div>

              {/* Scale Notes Row */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-white/[0.06]">
                {keyInfo.scale.map((note, idx) => (
                  <button
                    key={`${note}-${idx}`}
                    type="button"
                    onClick={() => {
                      setPreviewChordSymbol(null);
                      const m = scaleLayout.oneOctaveMidi[idx];
                      if (m !== undefined) {
                        pianoEngine.noteOn(m, 92);
                        window.setTimeout(() => pianoEngine.noteOff(m), 380);
                      }
                    }}
                    className={`flex flex-col items-center min-w-[38px] px-2 py-1 rounded-lg border transition cursor-pointer ${
                      idx === 0
                        ? 'bg-violet-500/20 border-violet-400/50 text-violet-100'
                        : 'bg-white/[0.04] border-white/[0.08] text-slate-200 hover:bg-white/[0.09]'
                    }`}
                  >
                    <span className="text-[9px] font-mono text-slate-400">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-bold">{note}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Diatonic Scale Chords: Triads + 7th Chords */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-300">
                  順階和弦表（點擊任一和弦立即試聽並在鍵盤顯示）
                </span>
                {previewChordSymbol && (
                  <button
                    type="button"
                    onClick={() => setPreviewChordSymbol(null)}
                    className="text-[11px] text-sky-300 hover:text-sky-200 cursor-pointer"
                  >
                    切回顯示整條音階
                  </button>
                )}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {keyInfo.grades.map((grade, idx) => {
                  const triad = keyInfo.triads[idx];
                  const seventh = keyInfo.sevenths[idx];
                  const triadActive = previewChordSymbol === triad;
                  const seventhActive = previewChordSymbol === seventh;

                  return (
                    <div
                      key={`${grade}-${idx}`}
                      className="flex flex-col gap-1 p-1.5 rounded-xl bg-white/[0.025] border border-white/[0.07]"
                    >
                      <span className="text-center text-[10px] font-mono text-slate-500 font-semibold">
                        {grade}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleClickChord(triad)}
                        className={`py-1 px-1 rounded-lg text-[11px] font-mono font-bold truncate border transition cursor-pointer ${
                          triadActive
                            ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                            : 'bg-white/[0.04] border-white/[0.07] text-slate-200 hover:bg-white/[0.1]'
                        }`}
                        title={`三和弦：${triad}`}
                      >
                        {triad}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClickChord(seventh)}
                        className={`py-1 px-1 rounded-lg text-[10px] font-mono truncate border transition cursor-pointer ${
                          seventhActive
                            ? 'bg-violet-500/25 border-violet-400 text-violet-100 font-bold'
                            : 'bg-white/[0.02] border-white/[0.06] text-slate-400 hover:text-slate-100 hover:bg-white/[0.08]'
                        }`}
                        title={`七和弦：${seventh}`}
                      >
                        {seventh}
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-4 text-[10px] text-slate-500 px-1">
                <span>上排：三和弦（Triads）</span>
                <span>下排：七和弦（7th Chords）</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Synced 2-Octave Piano Keyboard showing Scale or Clicked Diatonic Chord */}
      <div className="compact-piano-wrap shrink-0 w-full max-w-6xl mx-auto px-2 sm:px-4 pb-2.5 h-[30dvh] min-h-[115px] max-h-[200px]">
        <PianoKeyboard
          minMidi={minMidi}
          activeMidi={new Set<number>()}
          targetMidi={keyboardTargetMidi}
          targetNoteNames={keyboardTargetNames}
          commonMidi={[]}
          movingMidi={keyboardTargetMidi}
          rootChroma={Note.chroma(previewChordRoot)}
          showRootMarker
          demoHighlightMidi={
            playingMidi !== null ? new Set([playingMidi]) : undefined
          }
          wrongFlashMidi={new Set<number>()}
          fingering={[]}
          showHints
          showFingering={false}
          onToggleKey={(midi) => {
            pianoEngine.noteOn(midi, 92);
            window.setTimeout(() => pianoEngine.noteOff(midi), 380);
          }}
        />
      </div>
    </div>
  );
};
