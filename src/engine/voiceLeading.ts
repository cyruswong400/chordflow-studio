import { Note } from 'tonal';
import type {
  ChordPrompt,
  VoiceLeadingStats,
  VoiceMovement,
  VoicingStyle,
} from '../types/music';
import {
  chordSupportsSeventhVoicings,
  formatMidiNotesForChord,
  getChordRomanNumeral,
  midiToNoteLabel,
  parseChord,
  suggestRightHandFingering,
} from './theory';

interface CandidateVoicing {
  midi: number[];
  label: string;
}

/**
 * Generates Shell Voicing (1-3-7 / 1-7-3) and Guide-Tone Shell (3-7 / 7-3) templates
 * using Tonal.js intervals — ideal for jazz accompaniment and smooth guide-tone lines.
 */
function buildShellTemplates(
  symbol: string,
  includeRoot: boolean
): { chromas: number[]; label: string }[] {
  const parsed = parseChord(symbol);
  if (parsed.empty || !parsed.tonic) return [];

  const tonic = parsed.tonic;
  const intervals = parsed.intervals;
  const hasInterval = (iv: string) => intervals.includes(iv);

  const root = Note.chroma(tonic);
  const thirdInterval = hasInterval('3m')
    ? '3m'
    : hasInterval('3M')
      ? '3M'
      : hasInterval('4P')
        ? '4P'
        : '3M';
  const seventhInterval = hasInterval('7M')
    ? '7M'
    : hasInterval('7m')
      ? '7m'
      : hasInterval('7d')
        ? '7d'
        : hasInterval('6M')
          ? '6M'
          : null;
  const fifthInterval = hasInterval('5d')
    ? '5d'
    : hasInterval('5A')
      ? '5A'
      : '5P';

  const third = Note.chroma(Note.transpose(tonic, thirdInterval));
  const upperGuide = Note.chroma(
    Note.transpose(tonic, seventhInterval ?? fifthInterval)
  );

  if (root === undefined || third === undefined || upperGuide === undefined) {
    return [];
  }

  const hasSeventh = seventhInterval !== null;

  if (includeRoot) {
    // Full Tymoczko orbifold T^3/S_3 Shell Voicings: all close & open inversions of {1, 3, 7}
    // (or {1, 3, 5} for triads) so the solver always finds the true minimal voice leading!
    const topNum = hasSeventh ? '7' : '5';
    return [
      { chromas: [root, third, upperGuide], label: `Shell (1-3-${topNum})` },
      { chromas: [third, upperGuide, root], label: `Shell (3-${topNum}-1)` },
      { chromas: [upperGuide, root, third], label: `Shell (${topNum}-1-3)` },
      { chromas: [root, upperGuide, third], label: `Shell (1-${topNum}-3)` },
      { chromas: [third, root, upperGuide], label: `Shell (3-1-${topNum})` },
      { chromas: [upperGuide, third, root], label: `Shell (${topNum}-3-1)` },
    ];
  }

  // 2-note Guide-Tone Shell: 3-7 and 7-3 (for triads: 3-5 and 5-3 / 3-1)
  return [
    {
      chromas: [third, upperGuide],
      label: hasSeventh ? '骨架 (3-7)' : '骨架 (3-5)',
    },
    {
      chromas: [upperGuide, third],
      label: hasSeventh ? '骨架 (7-3)' : '骨架 (5-3)',
    },
  ];
}

/**
 * Generates candidate pitch-class orderings for Rootless Type A & Type B voicings
 * using Tonal.js intervals (Bill Evans jazz piano standard).
 */
function buildRootlessTemplates(symbol: string): { chromas: number[]; label: string }[] {
  const parsed = parseChord(symbol);
  if (parsed.empty || !parsed.tonic) return [];

  const tonic = parsed.tonic;
  const intervals = parsed.intervals;

  const hasInterval = (iv: string) => intervals.includes(iv);

  // Resolve chord tones cleanly via Tonal Note.transpose
  const thirdInterval = hasInterval('3m')
    ? '3m'
    : hasInterval('3M')
      ? '3M'
      : hasInterval('4P')
        ? '4P'
        : '3M';

  const fifthInterval = hasInterval('5d')
    ? '5d'
    : hasInterval('5A')
      ? '5A'
      : '5P';

  const seventhInterval = hasInterval('7M')
    ? '7M'
    : hasInterval('7m')
      ? '7m'
      : hasInterval('6M')
        ? '6M'
        : thirdInterval === '3m'
          ? '7m'
          : '6M'; // Major triads get lush 6/9 rootless color

  // Half-diminished (m7b5) uses 11th; diminished 7th (dim7) keeps all 4 symmetrical tones
  const isHalfDim = fifthInterval === '5d' && seventhInterval === '7m';
  const isDim7 = hasInterval('7d') && fifthInterval === '5d';
  if (isDim7) {
    const r = Note.chroma(tonic);
    const b3 = Note.chroma(Note.transpose(tonic, '3m'));
    const b5 = Note.chroma(Note.transpose(tonic, '5d'));
    const bb7 = Note.chroma(Note.transpose(tonic, '7d'));
    if (
      r !== undefined &&
      b3 !== undefined &&
      b5 !== undefined &&
      bb7 !== undefined
    ) {
      return [
        { chromas: [r, b3, b5, bb7], label: 'Dim7 對稱 A' },
        { chromas: [b3, b5, bb7, r], label: 'Dim7 對稱 B' },
        { chromas: [b5, bb7, r, b3], label: 'Dim7 對稱 C' },
        { chromas: [bb7, r, b3, b5], label: 'Dim7 對稱 D' },
      ];
    }
  }

  const topExtensionInterval = isHalfDim ? '11P' : '9M';

  // For dominant 7th, 5th can be 13th (6M) for classic Bill Evans rootless sound,
  // or 5P for clear textbook rootless. Using 5P/13: let's include classic 3-5-7-9 AND 3-13-7-9?
  // Using 3-5-7-9 (and 3-13-b7-9 for dom7 -> actually 3-5-7-9 keeps all chord tones intuitive for students!)
  const isDom7 = thirdInterval === '3M' && seventhInterval === '7m' && fifthInterval === '5P';

  const third = Note.chroma(Note.transpose(tonic, thirdInterval));
  const fifth = Note.chroma(Note.transpose(tonic, isDom7 ? '6M' : fifthInterval));
  const seventh = Note.chroma(Note.transpose(tonic, seventhInterval));
  const ninth = Note.chroma(Note.transpose(tonic, topExtensionInterval));

  if (
    third === undefined ||
    fifth === undefined ||
    seventh === undefined ||
    ninth === undefined
  ) {
    return [];
  }

  const labelSuffixA = isDom7
    ? 'Rootless A (3-13-7-9)'
    : isHalfDim
      ? 'Rootless A (3-5-7-11)'
      : 'Rootless A (3-5-7-9)';
  const labelSuffixB = isDom7
    ? 'Rootless B (7-9-3-13)'
    : isHalfDim
      ? 'Rootless B (7-11-3-5)'
      : 'Rootless B (7-9-3-5)';

  return [
    {
      chromas: [third, fifth, seventh, ninth],
      label: labelSuffixA,
    },
    {
      chromas: [seventh, ninth, third, fifth],
      label: labelSuffixB,
    },
  ];
}

/**
 * Stack an ordered pitch-class array into ascending MIDI pitches across all octaves
 * that fit completely inside [minMidi, maxMidi].
 */
function instantiateStackedVoicings(
  orderedChromas: number[],
  label: string,
  minMidi: number,
  maxMidi: number
): CandidateVoicing[] {
  const results: CandidateVoicing[] = [];
  if (orderedChromas.length === 0) return results;

  for (let oct = 1; oct <= 7; oct++) {
    const midi: number[] = [];
    let prev = oct * 12 + orderedChromas[0];
    midi.push(prev);
    for (let i = 1; i < orderedChromas.length; i++) {
      let next = Math.floor(prev / 12) * 12 + orderedChromas[i];
      while (next <= prev) next += 12;
      midi.push(next);
      prev = next;
    }
    if (midi[0] >= minMidi && midi[midi.length - 1] <= maxMidi) {
      results.push({ midi, label });
    }
  }
  return results;
}

/**
 * Generate all valid candidate voicings for a chord within [minMidi, maxMidi]
 * according to the requested VoicingStyle (Close, Rootless A/B, Drop 2).
 */
export function generateCandidateVoicings(
  symbol: string,
  style: VoicingStyle,
  minMidi: number,
  maxMidi: number
): CandidateVoicing[] {
  const parsed = parseChord(symbol);
  if (parsed.empty || parsed.notes.length === 0) return [];

  const uniqueChromas: number[] = [];
  for (const n of parsed.notes) {
    const c = Note.chroma(n);
    if (c !== undefined && !uniqueChromas.includes(c)) {
      uniqueChromas.push(c);
    }
  }

  const candidates: CandidateVoicing[] = [];

  // Shell 1-3-7, Guide 3-7, Rootless A/B, and Drop 2 require a 7th / 4-note chord.
  // For pure triads (e.g. inside a mixed progression), fall back honestly to Close Voicing.
  const effectiveStyle: VoicingStyle =
    style !== 'close' && !chordSupportsSeventhVoicings(symbol) ? 'close' : style;
  const triadFallbackNote =
    effectiveStyle === 'close' && style !== 'close' ? '（三和弦）' : '';

  if (effectiveStyle === 'close') {
    const invNames = ['原位 Close', '第一轉位 Close', '第二轉位 Close', '第三轉位 Close'];
    for (let inv = 0; inv < uniqueChromas.length; inv++) {
      const rotated = [
        ...uniqueChromas.slice(inv),
        ...uniqueChromas.slice(0, inv),
      ];
      candidates.push(
        ...instantiateStackedVoicings(
          rotated,
          `${invNames[inv] ?? `轉位 ${inv}`}${triadFallbackNote}`,
          minMidi,
          maxMidi
        )
      );
    }
  } else if (effectiveStyle === 'shell') {
    const templates = buildShellTemplates(symbol, true);
    for (const tpl of templates) {
      candidates.push(
        ...instantiateStackedVoicings(tpl.chromas, tpl.label, minMidi, maxMidi)
      );
    }
  } else if (effectiveStyle === 'guide') {
    const templates = buildShellTemplates(symbol, false);
    for (const tpl of templates) {
      candidates.push(
        ...instantiateStackedVoicings(tpl.chromas, tpl.label, minMidi, maxMidi)
      );
    }
  } else if (effectiveStyle === 'rootless') {
    const templates = buildRootlessTemplates(symbol);
    for (const tpl of templates) {
      candidates.push(
        ...instantiateStackedVoicings(tpl.chromas, tpl.label, minMidi, maxMidi)
      );
    }
  } else if (effectiveStyle === 'drop2') {
    // Drop 2: take every close-position 4-note voicing [a, b, c, d] and drop the 2nd highest (c) down an octave -> [c-12, a, b, d]
    const n = uniqueChromas.length;
    for (let inv = 0; inv < n; inv++) {
      const rotated = [
        ...uniqueChromas.slice(inv),
        ...uniqueChromas.slice(0, inv),
      ];
      for (let oct = 2; oct <= 7; oct++) {
        const closeMidi: number[] = [];
        let prev = oct * 12 + rotated[0];
        closeMidi.push(prev);
        for (let i = 1; i < rotated.length; i++) {
          let next = Math.floor(prev / 12) * 12 + rotated[i];
          while (next <= prev) next += 12;
          closeMidi.push(next);
          prev = next;
        }
        const dropIndex = closeMidi.length - 2;
        const dropped = closeMidi[dropIndex] - 12;
        const drop2Midi = [
          dropped,
          ...closeMidi.filter((_, idx) => idx !== dropIndex),
        ].sort((a, b) => a - b);

        if (drop2Midi[0] >= minMidi && drop2Midi[drop2Midi.length - 1] <= maxMidi) {
          const bassPc = Note.pitchClass(Note.fromMidi(drop2Midi[0]));
          candidates.push({
            midi: drop2Midi,
            label: `Drop 2 (${bassPc} 低音)`,
          });
        }
      }
    }
  }

  // Deduplicate identical MIDI arrays
  const seen = new Set<string>();
  const deduped: CandidateVoicing[] = [];
  for (const cand of candidates) {
    const key = cand.midi.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(cand);
    }
  }

  // Graceful fallback to close voicings if a narrow range couldn't fit Drop 2
  if (deduped.length === 0 && style !== 'close') {
    return generateCandidateVoicings(symbol, 'close', minMidi, maxMidi);
  }

  return deduped;
}

/**
 * Optimal non-crossing voice-leading correspondence inspired by
 * Dmitri Tymoczko's *A Geometry of Music* (orbifold pitch-space voice leading).
 *
 * - For equal cardinalities (|prev| === |next|), Tymoczko's theorem proves that
 *   matching sorted pitches index-by-index is globally optimal for every L_p norm (L1, L2, ...).
 * - For unequal cardinalities (e.g., triad <-> 7th chord), computes the minimum-cost
 *   order-preserving surjective voice mapping (allowing a voice to split or merge cleanly).
 */
function computeOptimalVoiceLeading(
  prevMidi: number[],
  nextMidi: number[],
  preferFlats = false
): {
  totalSemitones: number;
  l2Distance: number;
  movements: VoiceMovement[];
} {
  const a = [...prevMidi].sort((x, y) => x - y);
  const b = [...nextMidi].sort((x, y) => x - y);

  if (a.length === b.length) {
    const movements: VoiceMovement[] = a.map((from, i) => ({
      from,
      to: b[i],
      fromLabel: midiToNoteLabel(from, preferFlats),
      toLabel: midiToNoteLabel(b[i], preferFlats),
      delta: b[i] - from,
    }));
    const totalSemitones = movements.reduce((s, m) => s + Math.abs(m.delta), 0);
    const l2Distance = Math.sqrt(
      movements.reduce((s, m) => s + m.delta * m.delta, 0)
    );
    return { totalSemitones, l2Distance, movements };
  }

  // Dynamic programming for minimum-cost monotonic many-to-one / one-to-many voice mapping
  // Ensure every note in `a` and every note in `b` is covered without voice crossings.
  const n = a.length;
  const m = b.length;
  const INF = 1e9;
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    Array(m + 1).fill(INF)
  );
  const parent: Array<Array<[number, number] | null>> = Array.from(
    { length: n + 1 },
    () => Array(m + 1).fill(null)
  );

  dp[0][0] = 0;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = Math.abs(b[j - 1] - a[i - 1]);
      // Transition from (i-1, j-1) [1-to-1], (i-1, j) [merge], or (i, j-1) [split]
      const options: Array<[number, number, number]> = [
        [dp[i - 1][j - 1], i - 1, j - 1],
        [dp[i - 1][j], i - 1, j],
        [dp[i][j - 1], i, j - 1],
      ];
      for (const [prevCost, pi, pj] of options) {
        if (prevCost + cost < dp[i][j]) {
          dp[i][j] = prevCost + cost;
          parent[i][j] = [pi, pj];
        }
      }
    }
  }

  // Reconstruct optimal voice movements
  const movements: VoiceMovement[] = [];
  let ci = n;
  let cj = m;
  while (ci > 0 && cj > 0) {
    const from = a[ci - 1];
    const to = b[cj - 1];
    movements.push({
      from,
      to,
      fromLabel: midiToNoteLabel(from, preferFlats),
      toLabel: midiToNoteLabel(to, preferFlats),
      delta: to - from,
    });
    const prev = parent[ci][cj];
    if (!prev) break;
    ci = prev[0];
    cj = prev[1];
  }
  movements.reverse();

  const totalSemitones = movements.reduce((s, mv) => s + Math.abs(mv.delta), 0);
  const l2Distance = Math.sqrt(
    movements.reduce((s, mv) => s + mv.delta * mv.delta, 0)
  );
  return { totalSemitones, l2Distance, movements };
}

/**
 * Given the previous chord's actual MIDI voicing (or null for the starting chord),
 * selects the optimal voicing for `symbol` within [minMidi, maxMidi] using
 * Tymoczko voice-leading geometry:
 *   1. Minimize total semitone motion (L1)
 *   2. Prioritize retaining common tones (exact shared MIDI pitches)
 *   3. Break ties with minimal L2 Euclidean norm (smoothness across voices)
 *   4. Apply gentle register centering to prevent octave drift over long loops
 */
export function solveSmartVoiceLeading(
  symbol: string,
  prevMidi: number[] | null,
  style: VoicingStyle,
  minMidi: number,
  maxMidi: number,
  promptId: string,
  keyCenter?: string
): ChordPrompt {
  const parsed = parseChord(symbol);
  const candidates = generateCandidateVoicings(symbol, style, minMidi, maxMidi);
  const centerMidi = (minMidi + maxMidi) / 2;
  const preferFlats =
    (parsed.tonic ?? '').includes('b') ||
    parsed.notes.some((n) => n.includes('b'));
  const romanNumeral = keyCenter
    ? getChordRomanNumeral(symbol, keyCenter)
    : undefined;

  if (candidates.length === 0) {
    return {
      id: promptId,
      symbol,
      root: parsed.tonic || 'C',
      inversionLabel: style,
      targetMidi: [60, 64, 67],
      targetNoteNames: ['C4', 'E4', 'G4'],
      commonMidi: [],
      movingMidi: [60, 64, 67],
      fingering: [1, 3, 5],
    };
  }

  let bestCandidate = candidates[0];
  let bestStats: VoiceLeadingStats = {
    totalSemitones: 0,
    l2Distance: 0,
    commonCount: 0,
    voicingLabel: candidates[0].label,
    movements: [],
  };

  if (!prevMidi || prevMidi.length === 0) {
    // First chord: strongly prefer Root position (or Rootless A) comfortably centered
    let bestScore = Infinity;
    for (const cand of candidates) {
      const mean = cand.midi.reduce((s, m) => s + m, 0) / cand.midi.length;
      const isCanonicalStart =
        cand.label.includes('原位') ||
        cand.label.includes('Rootless A') ||
        cand.label.includes('Shell (1-3-') ||
        cand.label.includes('骨架 (3-');
      const rootBonus = isCanonicalStart ? -8 : 0;
      const score = Math.abs(mean - centerMidi) + rootBonus;
      if (score < bestScore) {
        bestScore = score;
        bestCandidate = cand;
      }
    }
    bestStats = {
      totalSemitones: 0,
      l2Distance: 0,
      commonCount: 0,
      voicingLabel: bestCandidate.label,
      movements: [],
    };
  } else {
    const prevSet = new Set(prevMidi);
    let bestScore = Infinity;

    for (const cand of candidates) {
      const { totalSemitones, l2Distance, movements } =
        computeOptimalVoiceLeading(prevMidi, cand.midi, preferFlats);
      const commonCount = cand.midi.filter((m) => prevSet.has(m)).length;
      const maxSingleStep = movements.reduce(
        (mx, mv) => Math.max(mx, Math.abs(mv.delta)),
        0
      );
      const mean = cand.midi.reduce((s, m) => s + m, 0) / cand.midi.length;
      const centerDrift = Math.abs(mean - centerMidi);

      // Dmitri Tymoczko ("A Geometry of Music") orbifold voice-leading objective:
      // 1. Strictly minimize L1 total semitone displacement (parsimonious voice leading)
      // 2. Break ties by maximizing stationary common tones (anchored fingers)
      // 3. Break remaining ties via Euclidean L2 smoothness & minimal max leap
      // 4. Very gentle register gravity toward keyboard center to prevent long-run drift
      const score =
        totalSemitones * 1.0 -
        commonCount * 0.45 +
        l2Distance * 0.25 +
        maxSingleStep * 0.12 +
        centerDrift * 0.04;

      if (score < bestScore) {
        bestScore = score;
        bestCandidate = cand;
        bestStats = {
          totalSemitones,
          l2Distance: Number(l2Distance.toFixed(2)),
          commonCount,
          voicingLabel: cand.label,
          movements,
        };
      }
    }
  }

  const prevSet = new Set(prevMidi ?? []);
  const commonMidi = bestCandidate.midi.filter((m) => prevSet.has(m));
  const movingMidi = bestCandidate.midi.filter((m) => !prevSet.has(m));

  const targetNoteNames = formatMidiNotesForChord(
    bestCandidate.midi,
    parsed.notes,
    preferFlats
  );

  // Align `toLabel` in voice movements with exact Tonal chord-tone spelling
  const labelByTargetMidi = new Map<number, string>();
  bestCandidate.midi.forEach((m, idx) => {
    labelByTargetMidi.set(m, targetNoteNames[idx]);
  });
  const alignedStats: VoiceLeadingStats = {
    ...bestStats,
    movements: bestStats.movements.map((mv) => ({
      ...mv,
      toLabel: labelByTargetMidi.get(mv.to) ?? mv.toLabel,
    })),
  };

  return {
    id: promptId,
    symbol,
    root: parsed.tonic || 'C',
    romanNumeral,
    inversionLabel: bestCandidate.label,
    targetMidi: bestCandidate.midi,
    targetNoteNames,
    commonMidi,
    movingMidi,
    fingering: suggestRightHandFingering(bestCandidate.midi),
    voiceLeadingStats: alignedStats,
  };
}
