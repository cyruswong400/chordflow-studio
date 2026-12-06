import { Chord, Interval, Key, Note, Progression } from 'tonal';
import type {
  ChordQualityId,
  InversionLevel,
  RandomChordPool,
  RandomScaleType,
} from '../types/music';

/** 12 Major keys in Circle of Fifths order */
export const CIRCLE_OF_FIFTHS_KEYS = [
  'C',
  'G',
  'D',
  'A',
  'E',
  'B',
  'F#',
  'Db',
  'Ab',
  'Eb',
  'Bb',
  'F',
] as const;

export const CHROMATIC_KEYS = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
] as const;

export interface ChordQualityMeta {
  id: ChordQualityId;
  label: string;
  suffix: string;
  shortLabel: string;
}

export const CHORD_QUALITIES: ChordQualityMeta[] = [
  { id: 'maj', label: 'Major', suffix: '', shortLabel: 'Maj' },
  { id: 'min', label: 'Minor', suffix: 'm', shortLabel: 'Min' },
  { id: 'dim', label: 'Diminished', suffix: 'dim', shortLabel: 'Dim' },
  { id: 'aug', label: 'Augmented', suffix: 'aug', shortLabel: 'Aug' },
  { id: 'maj7', label: 'Maj7', suffix: 'maj7', shortLabel: 'Maj7' },
  { id: 'm7', label: 'm7', suffix: 'm7', shortLabel: 'm7' },
  { id: '7', label: 'dom7', suffix: '7', shortLabel: '7' },
  { id: 'm7b5', label: 'm7b5', suffix: 'm7b5', shortLabel: 'm7b5' },
  { id: 'sus4', label: 'sus4', suffix: 'sus4', shortLabel: 'sus4' },
];

export const INVERSION_LABELS: Record<InversionLevel, string> = {
  0: '原位 Root',
  1: '第一轉位 1st',
  2: '第二轉位 2nd',
  3: '第三轉位 3rd',
};

const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb']);

const MINOR_FLAT_KEYS = new Set(['C', 'D', 'F', 'G', 'Bb', 'Eb', 'Ab', 'Db']);

/** Returns true if a scale key signature prefers flat accidentals */
export function keyPrefersFlats(
  key: string,
  scaleType: RandomScaleType = 'major'
): boolean {
  const clean = key.replace(/m$/, '');
  if (scaleType !== 'major') {
    return MINOR_FLAT_KEYS.has(clean);
  }
  if (FLAT_KEYS.has(clean)) return true;
  const keyInfo = Key.majorKey(clean);
  return (keyInfo?.alteration ?? 0) < 0;
}

/** Simplify enharmonic spelling cleanly using tonal */
export function cleanNoteName(note: string, preferFlats = false): string {
  const simplified = Note.simplify(note);
  if (!simplified) return note;
  const pc = Note.pitchClass(simplified);
  if (!pc) return simplified;
  // Convert double accidentals or awkward enharmonics like E#, B#, Fb, Cb
  const chroma = Note.chroma(pc);
  if (chroma === undefined) return pc;
  const midiRef = 60 + chroma;
  const formatted = preferFlats ? Note.fromMidi(midiRef) : Note.fromMidiSharps(midiRef);
  return Note.pitchClass(formatted) || pc;
}

/** Format a MIDI number to note name with octave (e.g., C4, Bb4) using tonal */
export function midiToNoteLabel(midi: number, preferFlats = false): string {
  return preferFlats ? Note.fromMidi(midi) : Note.fromMidiSharps(midi);
}

/**
 * Format MIDI pitches using exact Tonal.js chord-tone spelling when available
 * (e.g., C7 -> Bb4 instead of A#4, Dm7b5 -> Ab4 instead of G#4).
 */
export function formatMidiNotesForChord(
  midiNotes: number[],
  chordNotes: string[],
  fallbackPreferFlats = false
): string[] {
  const chromaToName = new Map<number, string>();
  let chordHasFlats = false;
  for (const n of chordNotes) {
    const simplified = Note.simplify(n) || n;
    const pc = Note.pitchClass(simplified);
    const ch = Note.chroma(simplified);
    if (pc && ch !== undefined && !chromaToName.has(ch)) {
      if (pc.includes('b')) chordHasFlats = true;
      chromaToName.set(ch, pc);
    }
  }

  return midiNotes.map((m) => {
    const ch = ((m % 12) + 12) % 12;
    const octave = Math.floor(m / 12) - 1;
    const spelled = chromaToName.get(ch);
    if (spelled) {
      return `${spelled}${octave}`;
    }
    return midiToNoteLabel(m, fallbackPreferFlats || chordHasFlats);
  });
}

/** Parse a chord symbol via Tonal.js, tolerating common unicode symbols */
export function parseChord(rawSymbol: string) {
  const normalized = rawSymbol
    .trim()
    .replace(/Δ|△/g, 'maj')
    .replace(/ø/g, 'm7b5')
    .replace(/°/g, 'dim')
    .replace(/−|–/g, 'm')
    .replace(/♭/g, 'b')
    .replace(/♯/g, '#');
  return Chord.get(normalized);
}

/**
 * Returns true if the chord has a 7th (or 4+ chord tones) and therefore genuinely supports
 * 7th-chord voicing styles (Shell 1-3-7, Guide 3-7, Rootless A/B, Drop 2).
 * Pure triads (Maj, Min, Dim, Aug, Sus4) return false and use Close Voicing.
 */
export function chordSupportsSeventhVoicings(rawSymbol: string): boolean {
  const parsed = parseChord(rawSymbol);
  if (parsed.empty) return false;
  const hasSeventh = parsed.intervals.some(
    (iv) => iv === '7M' || iv === '7m' || iv === '7d'
  );
  return hasSeventh || parsed.notes.length >= 4;
}

/**
 * Returns true if at least one chord in a progression supports 7th-chord voicings.
 * Pure triad progressions (e.g. I-V-vi-IV, Canon) return false.
 */
export function progressionSupportsSeventhVoicings(chords: string[]): boolean {
  return chords.some(chordSupportsSeventhVoicings);
}

/**
 * Transpose a chord symbol from one key center to another using Tonal.js,
 * keeping clean enharmonic spelling appropriate for the destination key.
 */
export function transposeChordSymbol(
  rawSymbol: string,
  fromKey: string,
  toKey: string
): string {
  if (fromKey === toKey) return rawSymbol.trim();
  const interval = Interval.distance(fromKey, toKey);
  if (!interval) return rawSymbol.trim();

  const preferFlats = keyPrefersFlats(toKey);
  const trimmed = rawSymbol.trim();

  // Handle slash chords cleanly (e.g. Cmaj7/E)
  const [mainPart, bassPart] = trimmed.split('/');
  const parsed = parseChord(mainPart);
  if (parsed.empty || !parsed.tonic) {
    return trimmed;
  }

  const transposedRoot = Note.transpose(parsed.tonic, interval);
  const cleanRoot = cleanNoteName(transposedRoot, preferFlats);
  // Extract suffix directly from original symbol after tonic so user formatting is preserved
  const suffix = mainPart.slice(parsed.tonic.length);

  if (bassPart) {
    const transposedBass = Note.transpose(bassPart, interval);
    const cleanBass = cleanNoteName(transposedBass, preferFlats);
    return `${cleanRoot}${suffix}/${cleanBass}`;
  }

  return `${cleanRoot}${suffix}`;
}

/**
 * Parse a user-entered chord progression string like "Cmaj7 | Am7 | Dm7 | G7"
 * into validated chord symbols using Tonal.js.
 */
export function parseProgressionInput(input: string): string[] {
  const tokens = input
    .split(/[|,\n\t]+|\s{2,}|\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  return tokens.filter((token) => {
    const c = parseChord(token);
    return !c.empty && c.notes.length >= 2;
  });
}

/**
 * Build a close-position MIDI voicing for a specific chord and inversion
 * inside [minMidi, maxMidi], centered cleanly near the middle of the keyboard.
 */
export function buildInversionVoicing(
  symbol: string,
  requestedInversion: InversionLevel,
  minMidi: number,
  maxMidi: number
): {
  midi: number[];
  noteNames: string[];
  actualInversion: InversionLevel;
  inversionLabel: string;
} {
  const parsed = parseChord(symbol);
  if (parsed.empty || parsed.notes.length === 0) {
    return {
      midi: [60, 64, 67],
      noteNames: ['C4', 'E4', 'G4'],
      actualInversion: 0,
      inversionLabel: INVERSION_LABELS[0],
    };
  }

  const chromas = parsed.notes
    .map((n) => Note.chroma(n))
    .filter((c): c is number => c !== undefined);

  // Deduplicate pitch classes while preserving chord-tone order
  const uniqueChromas: number[] = [];
  for (const c of chromas) {
    if (!uniqueChromas.includes(c)) uniqueChromas.push(c);
  }

  const noteCount = uniqueChromas.length;
  const actualInv = (requestedInversion % noteCount) as InversionLevel;

  // Rotate chord tones so the inversion bass note is first
  const rotated = [
    ...uniqueChromas.slice(actualInv),
    ...uniqueChromas.slice(0, actualInv),
  ];

  // Build ascending pitch template starting from octave 0
  const buildFromOctave = (baseOctave: number): number[] => {
    const result: number[] = [];
    let prev = baseOctave * 12 + rotated[0];
    result.push(prev);
    for (let i = 1; i < rotated.length; i++) {
      let next = Math.floor(prev / 12) * 12 + rotated[i];
      while (next <= prev) next += 12;
      result.push(next);
      prev = next;
    }
    return result;
  };

  // Evaluate placements across octaves and pick the one that fits [minMidi, maxMidi]
  // closest to the center of the range
  const center = (minMidi + maxMidi) / 2;
  const candidates: number[][] = [];
  for (let oct = 1; oct <= 7; oct++) {
    const voicing = buildFromOctave(oct);
    if (voicing[0] >= minMidi && voicing[voicing.length - 1] <= maxMidi) {
      candidates.push(voicing);
    }
  }

  let chosen: number[];
  if (candidates.length > 0) {
    chosen = candidates.reduce((best, cur) => {
      const bestDist = Math.abs((best[0] + best[best.length - 1]) / 2 - center);
      const curDist = Math.abs((cur[0] + cur[cur.length - 1]) / 2 - center);
      return curDist < bestDist ? cur : best;
    });
  } else {
    // Fallback clamped into range
    const raw = buildFromOctave(Math.floor(minMidi / 12));
    chosen = raw.map((m) => {
      let val = m;
      while (val < minMidi) val += 12;
      while (val > maxMidi) val -= 12;
      return val;
    });
    chosen.sort((a, b) => a - b);
  }

  const preferFlats = (parsed.tonic ?? '').includes('b');
  const noteNames = formatMidiNotesForChord(chosen, parsed.notes, preferFlats);

  return {
    midi: chosen,
    noteNames,
    actualInversion: actualInv,
    inversionLabel: INVERSION_LABELS[actualInv],
  };
}

/**
 * Suggest practical right-hand piano fingering for a 3-note or 4-note voicing.
 */
export function suggestRightHandFingering(midiNotes: number[]): number[] {
  const n = midiNotes.length;
  if (n <= 1) return [1];
  if (n === 2) return [1, 5];

  if (n === 3) {
    const bottomGap = midiNotes[1] - midiNotes[0];
    const topGap = midiNotes[2] - midiNotes[1];
    // 1st inversion triad (e.g., E-G-C: small bottom gap 3-4, larger top gap 5-6) -> 1-2-5
    if (topGap >= 5 && bottomGap <= 4) {
      return [1, 2, 5];
    }
    // 2nd inversion triad (e.g., G-C-E: larger bottom gap 5-6, smaller top gap 3-4) -> 1-3-5
    return [1, 3, 5];
  }

  if (n === 4) {
    const gap1 = midiNotes[1] - midiNotes[0];
    const gap2 = midiNotes[2] - midiNotes[1];
    const gap3 = midiNotes[3] - midiNotes[2];
    // Standard 4-note close voicing: 1-2-3-5 or 1-2-4-5 depending on upper gap
    if (gap3 <= 2 && gap2 >= 4) {
      return [1, 2, 4, 5];
    }
    if (gap1 >= 5 && gap3 <= 3) {
      return [1, 2, 4, 5];
    }
    return [1, 2, 3, 5];
  }

  // 5 notes
  return [1, 2, 3, 4, 5].slice(0, n);
}

/**
 * Check if active pressed MIDI notes match the target voicing.
 * Allows optional left-hand chord root notes below minMidi without penalizing MIDI pianists.
 */
export function evaluatePlayedNotes(
  activeMidi: Set<number>,
  targetMidi: number[],
  minMidi: number,
  chordRoot?: string
): {
  matchedCount: number;
  isComplete: boolean;
  wrongMidi: number[];
  correctMidi: number[];
} {
  const targetSet = new Set(targetMidi);
  const rootChroma = chordRoot ? Note.chroma(chordRoot) : undefined;

  const correctMidi: number[] = [];
  const wrongMidi: number[] = [];

  for (const midi of activeMidi) {
    if (targetSet.has(midi)) {
      correctMidi.push(midi);
    } else if (
      midi < minMidi &&
      rootChroma !== undefined &&
      midi % 12 === rootChroma
    ) {
      // Allow pianist's left-hand bass root below the displayed range
      continue;
    } else {
      wrongMidi.push(midi);
    }
  }

  const isComplete =
    targetMidi.length > 0 &&
    correctMidi.length === targetMidi.length &&
    wrongMidi.length === 0;

  return {
    matchedCount: correctMidi.length,
    isComplete,
    wrongMidi,
    correctMidi,
  };
}

/**
 * Evaluate whether played MIDI notes match the pitch-class set of `targetMidi`
 * (allowing any inversion/octave placement inside the keyboard range).
 * Used on the opening chord of a blind Tempo Challenge so the learner can start
 * from any comfortable hand position, which then anchors subsequent Voice Leading.
 */
export function evaluatePitchClassVoicing(
  activeMidi: Set<number>,
  targetMidi: number[],
  minMidi: number,
  chordRoot?: string
): {
  matchedCount: number;
  isComplete: boolean;
  wrongMidi: number[];
  correctMidi: number[];
  playedVoicing: number[];
} {
  const targetChromas = new Set(targetMidi.map((m) => ((m % 12) + 12) % 12));
  const rootChroma = chordRoot ? Note.chroma(chordRoot) : undefined;

  const matchedChromas = new Set<number>();
  const correctMidi: number[] = [];
  const wrongMidi: number[] = [];

  for (const midi of activeMidi) {
    const ch = ((midi % 12) + 12) % 12;
    if (targetChromas.has(ch)) {
      matchedChromas.add(ch);
      if (midi >= minMidi) {
        correctMidi.push(midi);
      }
    } else if (midi < minMidi && rootChroma !== undefined && ch === rootChroma) {
      continue;
    } else {
      wrongMidi.push(midi);
    }
  }

  const playedVoicing = [...correctMidi].sort((a, b) => a - b);
  const isComplete =
    targetChromas.size > 0 &&
    matchedChromas.size === targetChromas.size &&
    playedVoicing.length >= targetChromas.size &&
    wrongMidi.length === 0;

  return {
    matchedCount: matchedChromas.size,
    isComplete,
    wrongMidi,
    correctMidi,
    playedVoicing,
  };
}

/**
 * Analyze a chord symbol into a clean pop/jazz Roman numeral relative to `keyCenter`
 * using Tonal.js `Progression.toRomanNumerals`.
 * Examples: Dm7 in C -> "ii7", G7 in C -> "V7", Bm7b5 in C -> "viiø7", Fm in Cm -> "iv"
 */
export function getChordRomanNumeral(
  rawSymbol: string,
  keyCenter: string
): string | undefined {
  const trimmed = rawSymbol.trim().split('/')[0];
  const parsed = parseChord(trimmed);
  if (parsed.empty || !parsed.tonic) return undefined;

  const romans = Progression.toRomanNumerals(keyCenter, [trimmed]);
  const raw = romans[0];
  if (!raw) return undefined;

  // Match optional accidental + uppercase Roman numeral + remaining chord suffix
  const match = raw.match(/^([b#]*)([IV]+)(.*)$/);
  if (!match) return raw;

  const [, accidental, numeral, suffix] = match;
  const isMinor =
    suffix.startsWith('m') && !suffix.startsWith('maj') && !suffix.startsWith('Maj');
  const isDim = suffix.startsWith('dim') || suffix.startsWith('o');
  const isHalfDim = suffix.includes('m7b5') || suffix.includes('ø');

  if (isHalfDim) {
    return `${accidental}${numeral.toLowerCase()}ø7`;
  }
  if (isDim) {
    const rest = suffix.replace(/^(dim|o)/, '');
    return `${accidental}${numeral.toLowerCase()}°${rest}`;
  }
  if (isMinor) {
    // e.g. IIm7 -> ii7, Im -> i, ImMaj7 -> iMaj7
    const rest = suffix.slice(1);
    return `${accidental}${numeral.toLowerCase()}${rest}`;
  }

  return `${accidental}${numeral}${suffix}`;
}

/**
 * Return all diatonic chord symbols in a Major, Natural Minor, or Harmonic Minor key
 * using Tonal.js `Key.majorKey()` / `Key.minorKey()`, filtered by triad / seventh / both pool.
 */
export function getDiatonicChordPool(
  key: string,
  pool: RandomChordPool,
  scaleType: RandomScaleType = 'major'
): string[] {
  const preferFlats = keyPrefersFlats(key, scaleType);

  const normalizeChordSymbol = (raw: string): string => {
    const sanitized = raw.replace(/o7$/g, 'dim7').replace(/o$/g, 'dim');
    const parsed = parseChord(sanitized);
    if (parsed.empty || !parsed.tonic) return sanitized;
    const cleanRoot = cleanNoteName(parsed.tonic, preferFlats);
    const suffix = sanitized.slice(parsed.tonic.length);
    return `${cleanRoot}${suffix}`;
  };

  let rawTriads: readonly string[];
  let rawSevenths: readonly string[];

  if (scaleType === 'major') {
    const majorKey = Key.majorKey(key);
    rawTriads = majorKey.triads;
    rawSevenths = majorKey.chords;
  } else if (scaleType === 'natural-minor') {
    const minorKey = Key.minorKey(key);
    rawTriads = minorKey.natural.triads;
    rawSevenths = minorKey.natural.chords;
  } else {
    const minorKey = Key.minorKey(key);
    rawTriads = minorKey.harmonic.triads;
    rawSevenths = minorKey.harmonic.chords;
  }

  const triads = rawTriads.map(normalizeChordSymbol);
  const sevenths = rawSevenths.map(normalizeChordSymbol);

  if (pool === 'triads') return triads;
  if (pool === 'sevenths') return sevenths;
  return [...triads, ...sevenths];
}

const CHROMATIC_TRIAD_SUFFIXES = ['', 'm', 'dim', 'aug'] as const;
const CHROMATIC_SEVENTH_SUFFIXES = ['maj7', 'm7', '7', 'm7b5', 'dim7'] as const;

/**
 * Pick a random chord symbol inside a single key (Major, Natural Minor, or Harmonic Minor),
 * avoiding immediate repetition of the previous chord symbol.
 */
export function pickRandomDiatonicChord(
  key: string,
  pool: RandomChordPool,
  avoidSymbol?: string | null,
  scaleType: RandomScaleType = 'major'
): string {
  const candidates = getDiatonicChordPool(key, pool, scaleType);
  const filtered = avoidSymbol
    ? candidates.filter((c) => c !== avoidSymbol)
    : candidates;
  const list = filtered.length > 0 ? filtered : candidates;
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * Pick an unrestricted (free-key / chromatic) random chord symbol across all 12 roots,
 * supporting triads only, sevenths only, or both combined.
 */
export function pickRandomChromaticChord(
  pool: RandomChordPool,
  avoidSymbol?: string | null
): string {
  const suffixes: readonly string[] =
    pool === 'triads'
      ? CHROMATIC_TRIAD_SUFFIXES
      : pool === 'sevenths'
        ? CHROMATIC_SEVENTH_SUFFIXES
        : [...CHROMATIC_TRIAD_SUFFIXES, ...CHROMATIC_SEVENTH_SUFFIXES];

  for (let attempt = 0; attempt < 16; attempt++) {
    const root =
      CHROMATIC_KEYS[Math.floor(Math.random() * CHROMATIC_KEYS.length)];
    const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
    const sym = `${root}${suffix}`;
    if (sym !== avoidSymbol) {
      return sym;
    }
  }
  return 'Cmaj7';
}
