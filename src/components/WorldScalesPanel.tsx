import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Interval, Note, Scale, ScaleType } from 'tonal';
import {
  Globe2,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { pianoEngine } from '../audio/pianoEngine';
import { PianoKeyboard } from './PianoKeyboard';

interface WorldScalesPanelProps {
  minMidi: number;
  externalActiveMidi?: Set<number>;
}

const ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

type ScaleCategoryId =
  | 'featured'
  | 'modes'
  | 'pentatonic-blues'
  | 'jazz-symmetric'
  | 'east-asian'
  | 'world-exotic'
  | 'all';

const SCALE_CATEGORIES: { id: ScaleCategoryId; label: string }[] = [
  { id: 'featured', label: '精選常用' },
  { id: 'modes', label: '教會調式' },
  { id: 'pentatonic-blues', label: '五聲 / 藍調' },
  { id: 'jazz-symmetric', label: '爵士 / 對稱' },
  { id: 'east-asian', label: '日本 / 東亞' },
  { id: 'world-exotic', label: '中東 / 印度 / 異國' },
  { id: 'all', label: '全部音階' },
];

// Friendly Chinese display names & searchable tags for major global scales
const SCALE_ZH_HINTS: Record<string, string> = {
  major: '自然大調',
  minor: '自然小調',
  'harmonic minor': '和聲小調',
  'melodic minor': '旋律小調',
  dorian: '多利安調式',
  phrygian: '弗里吉安調式',
  lydian: '利底安調式',
  mixolydian: '混合利底安調式',
  locrian: '洛克里安調式',
  'major pentatonic': '大調五聲音階',
  'minor pentatonic': '小調五聲音階',
  'major blues': '大調藍調音階',
  'minor blues': '小調藍調音階',
  'whole tone': '全音音階',
  diminished: '減音階（全半）',
  'half-whole diminished': '半全減音階',
  altered: '變化音階 Altered',
  bebop: '咆勃爵士音階',
  'bebop major': '大調咆勃音階',
  'bebop minor': '小調咆勃音階',
  'lydian dominant': '利底安屬音階',
  'phrygian dominant': '弗里吉安屬（西班牙/中東）',
  'double harmonic major': '阿拉伯 / 拜占庭雙和聲音階',
  'hungarian minor': '匈牙利吉普賽小調',
  'hungarian major': '匈牙利大調',
  hirajoshi: '日本平調子',
  in: '日本陰音階 (In)',
  'in-sen': '日本陰旋法 (Insen)',
  iwato: '日本岩戶音階',
  kumoi: '日本雲井音階',
  pelog: '印尼甘美蘭 Pelog',
  persian: '波斯音階',
  flamenco: '西班牙佛朗明哥',
  egyptian: '埃及五聲音階',
  neapolitan: '拿坡里音階',
  'neapolitan minor': '拿坡里小調',
  'neapolitan major': '拿坡里大調',
  prometheus: '普羅米修斯音階',
  enigmatic: '神祕音階 Enigmatic',
  oriental: '東方音階',
  'balinese': '峇里島音階',
  kafi: '印度 Kafi 調式',
  purvi: '印度 Purvi 拉格',
  todi: '印度 Todi 拉格',
};

const FEATURED_NAMES = new Set([
  'major',
  'minor',
  'harmonic minor',
  'melodic minor',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'locrian',
  'major pentatonic',
  'minor pentatonic',
  'minor blues',
  'major blues',
  'whole tone',
  'diminished',
  'altered',
  'lydian dominant',
  'phrygian dominant',
  'double harmonic major',
  'hungarian minor',
  'hirajoshi',
  'in-sen',
  'flamenco',
  'persian',
  'egyptian',
]);

interface CatalogScale {
  name: string;
  zhLabel?: string;
  intervals: string[];
  chroma: string; // 12-bit binary chroma string from Tonal!
  category: ScaleCategoryId;
}

function classifyScale(name: string): ScaleCategoryId {
  const n = name.toLowerCase();
  if (
    n === 'dorian' ||
    n === 'phrygian' ||
    n === 'lydian' ||
    n === 'mixolydian' ||
    n === 'locrian' ||
    n === 'ionian' ||
    n === 'aeolian'
  ) {
    return 'modes';
  }
  if (n.includes('pentatonic') || n.includes('blues') || n.includes('egyptian')) {
    return 'pentatonic-blues';
  }
  if (
    n.includes('bebop') ||
    n.includes('altered') ||
    n.includes('diminished') ||
    n.includes('whole tone') ||
    n.includes('lydian dominant') ||
    n.includes('augmented') ||
    n.includes('prometheus') ||
    n.includes('chromatic')
  ) {
    return 'jazz-symmetric';
  }
  if (
    n.includes('hirajoshi') ||
    n.includes('iwato') ||
    n.includes('kumoi') ||
    n.includes('in-sen') ||
    n.includes('ichikosucho') ||
    n.includes('kumoijoshi') ||
    n.includes('pelog') ||
    n.includes('balinese') ||
    n.includes('yo') ||
    n.includes('chinese') ||
    n.includes('mongolian') ||
    n.includes('vietnamese') ||
    n.includes('ryukyu')
  ) {
    return 'east-asian';
  }
  if (
    n.includes('harmonic') ||
    n.includes('hungarian') ||
    n.includes('persian') ||
    n.includes('flamenco') ||
    n.includes('phrygian dominant') ||
    n.includes('oriental') ||
    n.includes('neapolitan') ||
    n.includes('enigmatic') ||
    n.includes('kafi') ||
    n.includes('purvi') ||
    n.includes('todi') ||
    n.includes('bhairav') ||
    n.includes('marva') ||
    n.includes('kalyan') ||
    n.includes('arabian') ||
    n.includes('spanish')
  ) {
    return 'world-exotic';
  }
  return 'world-exotic';
}

function computeStepFormula(intervals: string[]): string {
  const semis = intervals.map((iv) => Interval.semitones(iv) ?? 0);
  semis.push(12);
  const steps: string[] = [];
  for (let i = 1; i < semis.length; i++) {
    const d = semis[i] - semis[i - 1];
    if (d === 1) steps.push('H');
    else if (d === 2) steps.push('W');
    else if (d === 3) steps.push('1½');
    else steps.push(`${d}H`);
  }
  return steps.join(' – ');
}

function buildScaleCatalog(): CatalogScale[] {
  return ScaleType.all()
    .filter((st) => st.intervals.length >= 4 && st.intervals.length <= 10)
    .map((st) => ({
      name: st.name,
      zhLabel: SCALE_ZH_HINTS[st.name],
      intervals: st.intervals,
      chroma: st.chroma,
      category: classifyScale(st.name),
    }))
    .sort((a, b) => {
      const af = FEATURED_NAMES.has(a.name) ? 0 : 1;
      const bf = FEATURED_NAMES.has(b.name) ? 0 : 1;
      if (af !== bf) return af - bf;
      return a.name.localeCompare(b.name);
    });
}

function rotateChromaBits(chroma12: string, shift: number): number {
  let mask = 0;
  for (let i = 0; i < 12; i++) {
    if (chroma12[i] === '1') {
      const pc = (i + shift) % 12;
      mask |= 1 << pc;
    }
  }
  return mask;
}

export const WorldScalesPanel: React.FC<WorldScalesPanelProps> = ({
  minMidi,
  externalActiveMidi,
}) => {
  const catalog = useMemo(() => buildScaleCatalog(), []);

  const [tabMode, setTabMode] = useState<'browse' | 'reverse'>('browse');
  const [selectedRoot, setSelectedRoot] = useState('C');
  const [selectedScaleName, setSelectedScaleName] = useState('dorian');
  const [category, setCategory] = useState<ScaleCategoryId>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [playingMidi, setPlayingMidi] = useState<number | null>(null);

  // Reverse scale lookup selected MIDI notes
  const [reverseNotes, setReverseNotes] = useState<number[]>([
    60, 62, 63, 67, 68,
  ]); // C Hirajoshi!

  // Sync Web MIDI notes into reverse mode if user plays 3+ notes
  useEffect(() => {
    if (
      tabMode !== 'reverse' ||
      !externalActiveMidi ||
      externalActiveMidi.size < 3
    ) {
      return;
    }
    setReverseNotes([...externalActiveMidi].sort((a, b) => a - b));
  }, [tabMode, externalActiveMidi]);

  const filteredScales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((s) => {
      if (q) {
        return (
          s.name.toLowerCase().includes(q) ||
          (s.zhLabel && s.zhLabel.toLowerCase().includes(q))
        );
      }
      if (category === 'all') return true;
      if (category === 'featured') return FEATURED_NAMES.has(s.name);
      return s.category === category;
    });
  }, [catalog, category, searchQuery]);

  const activeScale = useMemo(() => {
    const sc = Scale.get(`${selectedRoot} ${selectedScaleName}`);
    const maxMidi = minMidi + 24;
    const chromaToNote = new Map<number, string>();
    sc.notes.forEach((n) => {
      const c = Note.chroma(n);
      if (c !== undefined) chromaToNote.set(c, n);
    });

    const targetMidi: number[] = [];
    const targetNames: string[] = [];
    for (let m = minMidi; m <= maxMidi; m++) {
      const nm = chromaToNote.get(((m % 12) + 12) % 12);
      if (nm) {
        targetMidi.push(m);
        targetNames.push(`${nm}${Math.floor(m / 12) - 1}`);
      }
    }

    // Build 1-octave ascending MIDI array for clean audition
    const rootC = Note.chroma(selectedRoot) ?? 0;
    let cursor = minMidi + ((rootC - (minMidi % 12) + 12) % 12);
    if (cursor < minMidi + 4 && cursor + 12 <= maxMidi - 7) cursor += 12;
    const oneOctaveMidi: number[] = [];
    sc.notes.forEach((n, idx) => {
      const c = Note.chroma(n) ?? 0;
      if (idx === 0) {
        oneOctaveMidi.push(cursor);
      } else {
        const diff = (c - (cursor % 12) + 12) % 12 || 12;
        cursor += diff;
        oneOctaveMidi.push(cursor);
      }
    });
    if (oneOctaveMidi.length > 0) oneOctaveMidi.push(oneOctaveMidi[0] + 12);

    return {
      ...sc,
      zhLabel: SCALE_ZH_HINTS[selectedScaleName],
      stepFormula: computeStepFormula(sc.intervals),
      targetMidi,
      targetNames,
      oneOctaveMidi,
    };
  }, [selectedRoot, selectedScaleName, minMidi]);

  // Reverse Scale Finder across ALL 110 global scales × 12 roots (exact matches + tight supersets)
  const reverseMatches = useMemo(() => {
    const pcs = Array.from(
      new Set(reverseNotes.map((m) => ((m % 12) + 12) % 12))
    );
    if (pcs.length < 3) return [];

    let inputMask = 0;
    pcs.forEach((c) => {
      inputMask |= 1 << c;
    });

    // Prefer lowest selected note's pitch class as primary tonic hint
    const bassPc =
      reverseNotes.length > 0
        ? ((Math.min(...reverseNotes) % 12) + 12) % 12
        : -1;

    const results: {
      root: string;
      scaleName: string;
      zhLabel?: string;
      exact: boolean;
      extraNotes: number;
      score: number;
    }[] = [];

    for (const sc of catalog) {
      for (let rIdx = 0; rIdx < ROOTS.length; rIdx++) {
        const root = ROOTS[rIdx];
        const rootC = Note.chroma(root) ?? 0;
        const scaleMask = rotateChromaBits(sc.chroma, rootC);
        // Must contain all user-selected pitch classes
        if ((scaleMask & inputMask) !== inputMask) continue;

        const exact = scaleMask === inputMask;
        const extraNotes = sc.intervals.length - pcs.length;
        if (!exact && extraNotes > 2) continue;

        const isBassTonic = rootC === bassPc ? 1 : 0;
        const isFeatured = FEATURED_NAMES.has(sc.name) ? 1 : 0;
        const score =
          (exact ? 1000 : 0) +
          isBassTonic * 120 +
          isFeatured * 40 -
          extraNotes * 60;

        results.push({
          root,
          scaleName: sc.name,
          zhLabel: sc.zhLabel,
          exact,
          extraNotes,
          score,
        });
      }
    }

    return results.sort((a, b) => b.score - a.score).slice(0, 18);
  }, [reverseNotes, catalog]);

  const handleToggleReverseKey = useCallback((midi: number) => {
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
        handleToggleReverseKey(midi);
      } else {
        pianoEngine.noteOn(midi, 94);
        window.setTimeout(() => pianoEngine.noteOff(midi), 380);
      }
    },
    [tabMode, handleToggleReverseKey]
  );

  const displayedMidi =
    tabMode === 'browse' ? activeScale.targetMidi : reverseNotes;
  const displayedNames =
    tabMode === 'browse'
      ? activeScale.targetNames
      : reverseNotes.map((m) => Note.fromMidi(m));
  const displayedRootChroma =
    tabMode === 'browse'
      ? Note.chroma(selectedRoot)
      : reverseNotes.length > 0
        ? ((Math.min(...reverseNotes) % 12) + 12) % 12
        : undefined;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Top Action Strip */}
      <div className="compact-bar shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-white/[0.08] bg-[#050914]">
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white/[0.04] border border-white/[0.08] rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setTabMode('browse')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                tabMode === 'browse'
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>全球音階瀏覽</span>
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
              <span>按琴鍵逆向查音階</span>
            </button>
          </div>

          {tabMode === 'browse' && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋如 Dorian, 日本, 藍調, Persian…"
                className="pl-8 pr-3 py-1 rounded-lg bg-white/[0.04] border border-white/[0.09] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60 w-48 sm:w-60"
              />
            </div>
          )}
        </div>

        {/* Audition / Clear Controls */}
        <div className="flex items-center gap-1.5">
          {tabMode === 'reverse' ? (
            <button
              type="button"
              onClick={() => {
                setReverseNotes([]);
                pianoEngine.sharpCut();
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>清空已選音</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  pianoEngine.playScaleDemo(
                    activeScale.oneOctaveMidi,
                    'up',
                    210,
                    setPlayingMidi
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 hover:bg-white text-slate-950 text-xs font-semibold transition cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>上行試聽</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  pianoEngine.playScaleDemo(
                    activeScale.oneOctaveMidi,
                    'up-down',
                    190,
                    setPlayingMidi
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-slate-200 cursor-pointer"
              >
                上下行試聽
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Atlas Content */}
      <div className="studio-stage-bg flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-2.5">
        <div className="w-full max-w-6xl mx-auto">
          {tabMode === 'browse' ? (
            <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-3.5 items-start">
              {/* Left: Root + Category + Global Scales List */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1 flex-wrap">
                  {ROOTS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedRoot(r)}
                      className={`min-w-[34px] px-2 py-1 rounded-lg text-xs font-mono font-bold border transition cursor-pointer ${
                        selectedRoot === r
                          ? 'bg-violet-500/25 border-violet-400/60 text-violet-100'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {SCALE_CATEGORIES.map((c) => (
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

                <div className="max-h-[168px] overflow-y-auto p-1.5 rounded-xl bg-white/[0.02] border border-white/[0.07] flex flex-wrap gap-1.5">
                  {filteredScales.map((sc) => {
                    const active = selectedScaleName === sc.name;
                    return (
                      <button
                        key={sc.name}
                        type="button"
                        onClick={() => setSelectedScaleName(sc.name)}
                        className={`px-2.5 py-1 rounded-lg text-xs border transition cursor-pointer flex items-center gap-1.5 ${
                          active
                            ? 'bg-sky-500/20 border-sky-400/60 text-sky-100 font-semibold'
                            : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.08]'
                        }`}
                      >
                        <span className="capitalize">{sc.name}</span>
                        {sc.zhLabel && (
                          <span className="text-[10px] text-slate-400">
                            {sc.zhLabel}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {filteredScales.length === 0 && (
                    <span className="text-xs text-slate-500 p-2">
                      找不到符合的音階，試試清空搜尋關鍵字
                    </span>
                  )}
                </div>
              </div>

              {/* Right: Active Global Scale Inspector Card */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3">
                <div>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-50 capitalize tracking-tight">
                      {selectedRoot} {selectedScaleName}
                    </h2>
                    {activeScale.zhLabel && (
                      <span className="px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-400/35 text-xs text-violet-200 font-medium">
                        {activeScale.zhLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    共 {activeScale.notes.length} 個音 · 音程結構：
                    <span className="font-mono text-sky-300 ml-1">
                      {activeScale.stepFormula}
                    </span>
                  </p>
                </div>

                {/* Scale Degrees & Notes */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {activeScale.notes.map((n, idx) => (
                    <div
                      key={`${n}-${idx}`}
                      className={`flex flex-col items-center min-w-[42px] px-2 py-1.5 rounded-xl border ${
                        idx === 0
                          ? 'bg-violet-500/20 border-violet-400/50 text-violet-100'
                          : 'bg-white/[0.04] border-white/[0.08] text-slate-100'
                      }`}
                    >
                      <span className="text-[9px] font-mono text-slate-400">
                        {activeScale.intervals[idx]}
                      </span>
                      <span className="text-sm font-bold">{n}</span>
                    </div>
                  ))}
                </div>

                <div className="text-[11px] text-slate-500 pt-1 border-t border-white/[0.06]">
                  紫色標記 <span className="text-violet-300 font-bold">R</span> 為音階主音，天藍色為音階構成音，點擊下方琴鍵可自由即興試音。
                </div>
              </div>
            </div>
          ) : (
            /* Reverse Scale Finder View */
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    按琴鍵逆向辨識全球音階（支援全部 {catalog.length} 種音階）
                  </h2>
                  <p className="text-xs text-slate-400">
                    在下方鋼琴鍵盤（或 MIDI 電鋼琴）點選至少 3 個音符，系統自動比對完全吻合與包含該音組的全球音階。
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {reverseNotes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleToggleReverseKey(m)}
                      className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/35 text-xs font-mono font-semibold text-sky-200 hover:bg-rose-500/20 cursor-pointer"
                      title="點擊移除此音"
                    >
                      {Note.fromMidi(m)} ×
                    </button>
                  ))}
                </div>
              </div>

              {/* Matched Global Scales */}
              {reverseNotes.length < 3 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  請在下方鍵盤點選至少 3 個不同的音符開始逆向搜尋…
                </div>
              ) : reverseMatches.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  目前選擇的音組未完全對應標準音階，試試減少 1 個變化音再查看。
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-[180px] overflow-y-auto pr-1">
                  {reverseMatches.map((m) => (
                    <button
                      key={`${m.root}-${m.scaleName}`}
                      type="button"
                      onClick={() => {
                        setSelectedRoot(m.root);
                        setSelectedScaleName(m.scaleName);
                        setTabMode('browse');
                      }}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-left transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 capitalize truncate">
                          {m.root} {m.scaleName}
                        </div>
                        {m.zhLabel && (
                          <div className="text-[10px] text-slate-400 truncate">
                            {m.zhLabel}
                          </div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          m.exact
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-white/[0.05] text-slate-400'
                        }`}
                      >
                        {m.exact ? '完全吻合' : `+${m.extraNotes}音`}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Synced 2-Octave Piano Keyboard */}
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
          demoHighlightMidi={
            playingMidi !== null ? new Set([playingMidi]) : undefined
          }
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
