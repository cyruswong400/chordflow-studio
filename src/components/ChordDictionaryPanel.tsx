import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Chord, ChordType, Interval, Note } from 'tonal';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { pianoEngine } from '../audio/pianoEngine';
import { GrandStaff } from './GrandStaff';
import { PianoKeyboard } from './PianoKeyboard';

interface ChordDictionaryPanelProps {
  minMidi: number;
  onShiftOctave: (delta: number) => void;
  externalActiveMidi?: Set<number>;
  initialChordSymbol?: string | null;
}

const ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

type ChordCategoryId = 'common' | 'triad' | 'seventh' | 'extended' | 'altered' | 'all';

const CHORD_CATEGORIES: { id: ChordCategoryId; label: string }[] = [
  { id: 'common', label: '精選常用' },
  { id: 'triad', label: '三和弦 / Sus' },
  { id: 'seventh', label: '七和弦' },
  { id: 'extended', label: '9 / 11 / 13 延伸' },
  { id: 'altered', label: '變化 / 爵士' },
  { id: 'all', label: '全部 115 種' },
];

const COMMON_ALIASES = new Set([
  'M',
  'm',
  'dim',
  'aug',
  'sus4',
  'sus2',
  '5',
  '6',
  'm6',
  'maj7',
  'm7',
  '7',
  'm7b5',
  'dim7',
  'mMaj7',
  '7sus4',
  'add9',
  'madd9',
  'maj9',
  'm9',
  '9',
  '11',
  '13',
  '7b9',
  '7#9',
  '7#11',
  '7alt',
]);

interface CatalogChordType {
  alias: string;
  displaySuffix: string;
  name: string;
  intervals: string[];
  category: ChordCategoryId;
}

function classifyChordType(
  alias: string,
  intervals: string[],
  name: string
): ChordCategoryId {
  const lower = `${alias} ${name}`.toLowerCase();
  if (
    lower.includes('alt') ||
    lower.includes('b5') ||
    lower.includes('#5') ||
    lower.includes('b9') ||
    lower.includes('#9') ||
    lower.includes('#11') ||
    lower.includes('b13')
  ) {
    return 'altered';
  }
  if (
    intervals.some((iv) => iv.includes('9') || iv.includes('11') || iv.includes('13')) ||
    lower.includes('9') ||
    lower.includes('11') ||
    lower.includes('13')
  ) {
    return 'extended';
  }
  if (intervals.length <= 3 || lower.includes('sus') || alias === '5') {
    return 'triad';
  }
  return 'seventh';
}

function buildAllChordCatalog(): CatalogChordType[] {
  const seen = new Set<string>();
  const list: CatalogChordType[] = [];

  for (const ct of ChordType.all()) {
    const alias = ct.aliases[0];
    if (alias === undefined || seen.has(alias)) continue;
    seen.add(alias);
    const displaySuffix = alias === 'M' ? '' : alias;
    list.push({
      alias,
      displaySuffix,
      name: ct.name || alias || 'Major',
      intervals: ct.intervals,
      category: classifyChordType(alias, ct.intervals, ct.name),
    });
  }

  // Sort common chords first for effortless browsing
  return list.sort((a, b) => {
    const ac = COMMON_ALIASES.has(a.alias) ? 0 : 1;
    const bc = COMMON_ALIASES.has(b.alias) ? 0 : 1;
    if (ac !== bc) return ac - bc;
    if (a.intervals.length !== b.intervals.length) {
      return a.intervals.length - b.intervals.length;
    }
    return a.alias.localeCompare(b.alias);
  });
}

function buildVoicingInRange(
  root: string,
  intervals: string[],
  inversion: number,
  minMidi: number
): { midi: number[]; names: string[] } {
  const maxMidi = minMidi + 24;
  // Build close voicing starting around minMidi + 12 (or minMidi + 7)
  const rootMidiBase = Note.midi(`${root}4`) ?? 60;
  let anchor = rootMidiBase;
  while (anchor > minMidi + 14) anchor -= 12;
  while (anchor < minMidi) anchor += 12;

  const rawMidis: number[] = [];
  const rawNames: string[] = [];

  intervals.forEach((iv) => {
    const semi = Interval.semitones(iv) ?? 0;
    const targetName = Note.transpose(`${root}4`, iv);
    const pitchClass = Note.pitchClass(targetName) || root;
    const midiVal = anchor + semi;
    rawMidis.push(midiVal);
    rawNames.push(`${pitchClass}${Math.floor(midiVal / 12) - 1}`);
  });

  // Apply inversion by raising lowest N notes by an octave
  const invCount = Math.min(inversion, Math.max(0, rawMidis.length - 1));
  const pairs = rawMidis.map((m, i) => ({
    midi: m,
    pc: Note.pitchClass(rawNames[i]) || Note.pitchClass(Note.fromMidi(m)),
  }));

  for (let i = 0; i < invCount; i++) {
    pairs[i].midi += 12;
  }
  pairs.sort((a, b) => a.midi - b.midi);

  // Pull down an octave if top note exceeds keyboard range and shifting keeps bottom >= minMidi
  while (
    pairs.length > 0 &&
    pairs[pairs.length - 1].midi > maxMidi &&
    pairs[0].midi - 12 >= minMidi
  ) {
    pairs.forEach((p) => {
      p.midi -= 12;
    });
  }

  return {
    midi: pairs.map((p) => p.midi),
    names: pairs.map((p) => `${p.pc}${Math.floor(p.midi / 12) - 1}`),
  };
}

export const ChordDictionaryPanel: React.FC<ChordDictionaryPanelProps> = ({
  minMidi,
  onShiftOctave,
  externalActiveMidi,
  initialChordSymbol,
}) => {
  const catalog = useMemo(() => buildAllChordCatalog(), []);

  const [tabMode, setTabMode] = useState<'lookup' | 'reverse'>('lookup');
  const [selectedRoot, setSelectedRoot] = useState('C');
  const [selectedAlias, setSelectedAlias] = useState('maj7');
  const [inversion, setInversion] = useState(0);
  const [category, setCategory] = useState<ChordCategoryId>('common');
  const [searchQuery, setSearchQuery] = useState(initialChordSymbol ?? '');

  useEffect(() => {
    if (initialChordSymbol) {
      setTabMode('lookup');
      setSearchQuery(initialChordSymbol);
      setInversion(0);
    }
  }, [initialChordSymbol]);

  // Reverse lookup selected MIDI notes (controlled by BOTH piano keyboard AND SVG Grand Staff!)
  const [reverseNotes, setReverseNotes] = useState<number[]>([60, 64, 67, 71]);
  const [selectedDetectedIdx, setSelectedDetectedIdx] = useState(0);

  // Sync external Web MIDI keyboard presses into reverse lookup when in reverse mode
  useEffect(() => {
    if (tabMode !== 'reverse' || !externalActiveMidi || externalActiveMidi.size < 2) {
      return;
    }
    const sorted = [...externalActiveMidi].sort((a, b) => a - b);
    setReverseNotes(sorted);
    setSelectedDetectedIdx(0);
  }, [tabMode, externalActiveMidi]);

  // Direct symbol search parsing (e.g. typing "F#m7b5" or "Cmaj9" jumps right to that chord!)
  const directParsedSymbol = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return null;
    const ch = Chord.get(q);
    if (!ch.empty && ch.tonic && ch.intervals.length >= 2) {
      return ch;
    }
    return null;
  }, [searchQuery]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      if (q) {
        return (
          item.alias.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          `${selectedRoot}${item.displaySuffix}`.toLowerCase().includes(q)
        );
      }
      if (category === 'all') return true;
      if (category === 'common') return COMMON_ALIASES.has(item.alias);
      return item.category === category;
    });
  }, [catalog, category, searchQuery, selectedRoot]);

  // Active forward-lookup chord data
  const activeChordInfo = useMemo(() => {
    if (directParsedSymbol && tabMode === 'lookup') {
      const root = directParsedSymbol.tonic || 'C';
      const voicing = buildVoicingInRange(
        root,
        directParsedSymbol.intervals,
        inversion,
        minMidi
      );
      return {
        symbol: directParsedSymbol.symbol,
        name: directParsedSymbol.name || directParsedSymbol.symbol,
        root,
        intervals: directParsedSymbol.intervals,
        voicing,
      };
    }

    const typeSpec =
      catalog.find((c) => c.alias === selectedAlias) ?? catalog[0];
    const symbol = `${selectedRoot}${typeSpec.displaySuffix}`;
    const voicing = buildVoicingInRange(
      selectedRoot,
      typeSpec.intervals,
      inversion,
      minMidi
    );
    return {
      symbol,
      name: `${selectedRoot} ${typeSpec.name}`,
      root: selectedRoot,
      intervals: typeSpec.intervals,
      voicing,
    };
  }, [
    directParsedSymbol,
    tabMode,
    catalog,
    selectedRoot,
    selectedAlias,
    inversion,
    minMidi,
  ]);

  // Reverse lookup detection (from piano keys OR Grand Staff clicks)
  const reverseDetection = useMemo(() => {
    const sorted = [...reverseNotes].sort((a, b) => a - b);
    const noteNames = sorted.map((m) => Note.fromMidi(m));
    const matches = sorted.length >= 2 ? Chord.detect(noteNames) : [];
    const primarySymbol = matches[selectedDetectedIdx] ?? matches[0] ?? null;
    const primaryInfo = primarySymbol ? Chord.get(primarySymbol) : null;
    const root = primaryInfo?.tonic ?? (sorted.length > 0 ? Note.pitchClass(noteNames[0]) : 'C');
    return {
      sorted,
      noteNames,
      matches,
      primarySymbol,
      primaryInfo,
      root,
    };
  }, [reverseNotes, selectedDetectedIdx]);

  const handleToggleReverseMidi = useCallback((midi: number) => {
    setTabMode('reverse');
    setSelectedDetectedIdx(0);
    setReverseNotes((prev) => {
      if (prev.includes(midi)) {
        pianoEngine.noteOff(midi);
        return prev.filter((m) => m !== midi);
      }
      pianoEngine.noteOn(midi, 94);
      return [...prev, midi].sort((a, b) => a - b);
    });
  }, []);

  const handlePianoToggle = useCallback(
    (midi: number) => {
      if (tabMode === 'reverse') {
        handleToggleReverseMidi(midi);
      } else {
        // In lookup mode, clicking a piano key previews that note OR switches to reverse if user wants
        pianoEngine.noteOn(midi, 94);
        window.setTimeout(() => pianoEngine.noteOff(midi), 420);
      }
    },
    [tabMode, handleToggleReverseMidi]
  );

  const displayedMidi =
    tabMode === 'lookup' ? activeChordInfo.voicing.midi : reverseDetection.sorted;
  const displayedNames =
    tabMode === 'lookup'
      ? activeChordInfo.voicing.names
      : reverseDetection.noteNames;
  const displayedRoot =
    tabMode === 'lookup' ? activeChordInfo.root : reverseDetection.root;
  const displayedRootChroma = Note.chroma(displayedRoot);

  const handleAudition = (style: 'block' | 'arpeggio') => {
    if (displayedMidi.length === 0) return;
    pianoEngine.playChordDemo(displayedMidi, style);
  };

  const maxInversion = Math.max(0, Math.min(3, activeChordInfo.intervals.length - 1));
  const INVERSION_LABELS = ['原位', '第一轉位', '第二轉位', '第三轉位'];

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Top Action Strip: Lookup vs Reverse Mode + Search */}
      <div className="compact-bar shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-white/[0.08] bg-[#050914]">
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setTabMode('lookup')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                tabMode === 'lookup'
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>名稱查找和弦</span>
            </button>
            <button
              type="button"
              onClick={() => setTabMode('reverse')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                tabMode === 'reverse'
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>琴鍵 / 五線譜反查</span>
            </button>
          </div>

          {tabMode === 'lookup' && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="輸入和弦名如 Cmaj9, F#m7b5…"
                className="pl-8 pr-3 py-1 rounded-lg bg-white/[0.04] border border-white/[0.09] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60 w-44 sm:w-56"
              />
            </div>
          )}
        </div>

        {/* Audition & Octave Controls */}
        <div className="flex items-center gap-1.5">
          {tabMode === 'reverse' && (
            <button
              type="button"
              onClick={() => {
                setReverseNotes([]);
                pianoEngine.sharpCut();
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>清空音符</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleAudition('block')}
            disabled={displayedMidi.length === 0}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 hover:bg-white disabled:opacity-40 text-slate-950 text-xs font-semibold transition cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>柱式試聽</span>
          </button>

          <button
            type="button"
            onClick={() => handleAudition('arpeggio')}
            disabled={displayedMidi.length === 0}
            className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] disabled:opacity-40 border border-white/[0.08] text-xs text-slate-200 cursor-pointer"
          >
            琶音試聽
          </button>

          <div className="hidden sm:flex items-center bg-white/[0.04] border border-white/[0.08] rounded-lg px-0.5 py-0.5 text-[11px] font-mono text-slate-300">
            <button
              type="button"
              onClick={() => onShiftOctave(-12)}
              disabled={minMidi <= 36}
              className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
              aria-label="降低八度"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1">
              {Note.fromMidi(minMidi)}–{Note.fromMidi(minMidi + 24)}
            </span>
            <button
              type="button"
              onClick={() => onShiftOctave(12)}
              disabled={minMidi >= 60}
              className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
              aria-label="升高八度"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Stage: Lookup Selector OR Reverse Readout + Interactive Grand Staff */}
      <div className="studio-stage-bg flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-2.5">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-3 sm:gap-4 items-start">
          {/* Left Panel: Lookup Controls or Reverse Detection Details */}
          {tabMode === 'lookup' ? (
            <div className="flex flex-col gap-2.5">
              {/* Root Note Selector */}
              <div className="flex items-center gap-1 flex-wrap">
                {ROOTS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedRoot(r);
                    }}
                    className={`min-w-[34px] px-2 py-1 rounded-lg text-xs font-mono font-bold border transition cursor-pointer ${
                      selectedRoot === r && !directParsedSymbol
                        ? 'bg-violet-500/25 border-violet-400/60 text-violet-100'
                        : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              {/* Category Tabs */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {CHORD_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap border transition cursor-pointer ${
                      category === c.id
                        ? 'bg-slate-100 text-slate-950 border-slate-100 font-semibold'
                        : 'bg-white/[0.03] text-slate-400 border-white/[0.07] hover:text-slate-200'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {/* Chord Quality Pills Grid */}
              <div className="max-h-[120px] sm:max-h-[145px] overflow-y-auto p-1.5 rounded-xl bg-white/[0.02] border border-white/[0.07] flex flex-wrap gap-1.5">
                {filteredCatalog.map((ct) => {
                  const active =
                    !directParsedSymbol && selectedAlias === ct.alias;
                  return (
                    <button
                      key={ct.alias}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedAlias(ct.alias);
                        setInversion(0);
                        const preview = buildVoicingInRange(
                          selectedRoot,
                          ct.intervals,
                          0,
                          minMidi
                        );
                        pianoEngine.playChordDemo(preview.midi, 'block');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 border-sky-400/60 text-sky-200 font-semibold'
                          : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.08]'
                      }`}
                      title={ct.name}
                    >
                      {selectedRoot}
                      {ct.displaySuffix}
                    </button>
                  );
                })}
                {filteredCatalog.length === 0 && (
                  <span className="text-xs text-slate-500 p-2">
                    找不到符合的和弦，試試輸入如 Cmaj7、Dm9、G7alt
                  </span>
                )}
              </div>

              {/* Inversion Switcher + Chord Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-extrabold text-slate-50 tracking-tight">
                      {activeChordInfo.symbol}
                    </span>
                    <span className="text-xs text-slate-400">
                      {activeChordInfo.name}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                      音程公式
                    </span>
                    {activeChordInfo.intervals.map((iv, idx) => (
                      <span
                        key={`${iv}-${idx}`}
                        className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono text-slate-300"
                      >
                        {iv}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Inversion pills */}
                <div className="flex items-center gap-1">
                  {Array.from({ length: maxInversion + 1 }).map((_, invIdx) => (
                    <button
                      key={invIdx}
                      type="button"
                      onClick={() => {
                        setInversion(invIdx);
                        const preview = buildVoicingInRange(
                          activeChordInfo.root,
                          activeChordInfo.intervals,
                          invIdx,
                          minMidi
                        );
                        pianoEngine.playChordDemo(preview.midi, 'block');
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                        inversion === invIdx
                          ? 'bg-slate-100 text-slate-950 border-slate-100 font-semibold'
                          : 'bg-white/[0.03] text-slate-400 border-white/[0.08] hover:text-slate-100'
                      }`}
                    >
                      {INVERSION_LABELS[invIdx]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Reverse Lookup Summary Card */
            <div className="flex flex-col gap-2.5 p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-widest text-sky-300 font-semibold">
                  即時雙向反查（點琴鍵或右側五線譜）
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  已選 {reverseDetection.sorted.length} 音
                </span>
              </div>

              <div className="flex items-baseline gap-3 flex-wrap min-h-[48px]">
                {reverseDetection.primarySymbol ? (
                  <>
                    <span className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-50">
                      {reverseDetection.primarySymbol}
                    </span>
                    <span className="text-xs text-slate-400">
                      {reverseDetection.primaryInfo?.name}
                    </span>
                  </>
                ) : (
                  <span className="text-lg font-semibold text-slate-400">
                    {reverseDetection.sorted.length < 2
                      ? '請至少選擇 2 個音符…'
                      : '非標準命名和弦（可增減音符）'}
                  </span>
                )}
              </div>

              {/* Alternative / Inversion / Enharmonic Matches */}
              {reverseDetection.matches.length > 1 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] text-slate-500">候選名稱：</span>
                  {reverseDetection.matches.slice(0, 6).map((sym, idx) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setSelectedDetectedIdx(idx)}
                      className={`px-2 py-0.5 rounded-md text-xs font-mono border transition cursor-pointer ${
                        idx === selectedDetectedIdx
                          ? 'bg-sky-500/20 border-sky-400/50 text-sky-200 font-semibold'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              )}

              {/* Selected Notes & Intervals */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-white/[0.06]">
                {reverseDetection.noteNames.map((name, idx) => (
                  <button
                    key={`${name}-${idx}`}
                    type="button"
                    onClick={() =>
                      handleToggleReverseMidi(reverseDetection.sorted[idx])
                    }
                    className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/35 text-xs font-mono font-semibold text-sky-200 hover:bg-rose-500/20 hover:border-rose-400/40 transition cursor-pointer"
                    title="點擊移除此音"
                  >
                    {name} ×
                  </button>
                ))}
                {reverseDetection.primaryInfo &&
                  reverseDetection.primaryInfo.intervals.length > 0 && (
                    <span className="ml-auto text-[11px] font-mono text-slate-400">
                      結構：{reverseDetection.primaryInfo.intervals.join(' - ')}
                    </span>
                  )}
              </div>
            </div>
          )}

          {/* Right Panel: Interactive SVG Grand Staff (Always synced & clickable!) */}
          <div className="flex flex-col items-center">
            <GrandStaff
              midiNotes={displayedMidi}
              noteNames={displayedNames}
              rootChroma={displayedRootChroma}
              interactive
              onToggleMidi={handleToggleReverseMidi}
            />
            <div className="mt-1.5 flex items-center justify-between w-full px-1 text-[10px] text-slate-500">
              <span>
                組成音：{displayedNames.length > 0 ? displayedNames.join(' · ') : '—'}
              </span>
              <span>紫色音符 = 根音 ({displayedRoot})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Synced 2-Octave Piano Keyboard (Supports both display & reverse-lookup toggling!) */}
      <div className="compact-piano-wrap shrink-0 w-full max-w-6xl mx-auto px-2 sm:px-4 pb-2.5 h-[32dvh] min-h-[120px] max-h-[215px]">
        <PianoKeyboard
          minMidi={minMidi}
          activeMidi={
            tabMode === 'reverse' ? new Set(reverseNotes) : new Set<number>()
          }
          targetMidi={displayedMidi}
          targetNoteNames={displayedNames}
          commonMidi={[]}
          movingMidi={displayedMidi}
          rootChroma={displayedRootChroma}
          showRootMarker
          wrongFlashMidi={new Set<number>()}
          fingering={[]}
          showHints
          showFingering={false}
          onToggleKey={handlePianoToggle}
        />
      </div>
    </div>
  );
};
