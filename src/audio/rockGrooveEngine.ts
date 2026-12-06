import { Note } from 'tonal';
import type { RockPatternSpec, RockVoicingMode } from '../data/rockStyles';
import type { ChordPrompt } from '../types/music';
import {
  formatMidiNotesForChord,
  getChordRomanNumeral,
  parseChord,
} from '../engine/theory';
import { solveSmartVoiceLeading } from '../engine/voiceLeading';

export interface RockVoicingSolution {
  prompt: ChordPrompt;
  /** Optional secondary triad for Pattern 15 (Alternating Triads, e.g., F/C over C or Em/B over Bm) */
  altTriadMidi?: number[];
  altTriadNoteNames?: string[];
  /** Optional slash-chord display label for Pattern 14 (e.g., C/A) */
  slashLabel?: string;
}

export interface GrooveStepEvent {
  /** Step index inside the bar (0..7 for 8th-note patterns, 0..15 for 16th-note patterns) */
  step: number;
  lhMidi: number[];
  lhVelocity: number;
  lhDurationBeats: number;
  rhMidi: number[];
  rhVelocity: number;
  rhDurationBeats: number;
  /** Optional quick chromatic blues grace-note slide played ~30ms before `rhMidi` */
  rhGraceMidi?: number[];
  accent?: boolean;
  anticipatesNext?: boolean;
}

/**
 * Compute resonant bass MIDI in C2–B2 (36..47) cleanly below right-hand range.
 * Automatically honors slash-chord bass inversions (e.g. F/A -> A, G/B -> B).
 */
export function getRockBassRoot(symbol: string, minRhMidi = 48): number {
  const slashParts = symbol.trim().split('/');
  const bassNote =
    slashParts.length > 1 && slashParts[1]
      ? slashParts[1]
      : parseChord(slashParts[0]).tonic || 'C';
  const ch = Note.chroma(bassNote) ?? 0;
  let bass = 36 + ch;
  // Keep bass comfortably below the right-hand range so A-B-C stepwise basslines stay smooth (A1-B1-C2)
  while (bass >= minRhMidi - 4 && bass - 12 >= 28) {
    bass -= 12;
  }
  return bass;
}

/**
 * Solve a Rock-style right-hand voicing with Dmitri Tymoczko minimal voice leading
 * tailored to the specific Rock Rhythm Pattern (`power`, `four-part`, `triad-over-root`,
 * `alternating-triad`, or `standard`).
 */
export function solveRockVoicing(
  symbol: string,
  prevMidi: number[] | null,
  voicingMode: RockVoicingMode,
  minMidi: number,
  maxMidi: number,
  promptId: string,
  keyCenter?: string
): RockVoicingSolution {
  const parsed = parseChord(symbol);
  const tonic = parsed.tonic || 'C';
  const romanNumeral = keyCenter
    ? getChordRomanNumeral(symbol, keyCenter)
    : undefined;

  // 1. Power Chord (Pattern 9): 1-5-8 and 5-1-5 voicings with Tymoczko voice leading!
  if (voicingMode === 'power') {
    const rootCh = Note.chroma(tonic) ?? 0;
    const fifthCh = Note.chroma(Note.transpose(tonic, '5P')) ?? (rootCh + 7) % 12;
    const candidates: { midi: number[]; label: string }[] = [];

    for (let oct = 2; oct <= 6; oct++) {
      // Root - 5th - Octave (1-5-8)
      const r1 = oct * 12 + rootCh;
      let f1 = Math.floor(r1 / 12) * 12 + fifthCh;
      while (f1 <= r1) f1 += 12;
      const r2 = r1 + 12;
      if (r1 >= minMidi && r2 <= maxMidi) {
        candidates.push({ midi: [r1, f1, r2], label: 'Power (1-5-8)' });
      }
      // 5th - Root - 5th (5-1-5) — enables super smooth voice leading (e.g. C5 G3-C4-G4 -> G5 G3-D4-G4!)
      const fLow = oct * 12 + fifthCh;
      let rMid = Math.floor(fLow / 12) * 12 + rootCh;
      while (rMid <= fLow) rMid += 12;
      const fHigh = fLow + 12;
      if (fLow >= minMidi && fHigh <= maxMidi) {
        candidates.push({ midi: [fLow, rMid, fHigh], label: 'Power (5-1-5)' });
      }
    }

    const center = (minMidi + maxMidi) / 2;
    let best = candidates[0] ?? { midi: [55, 60, 67], label: 'Power (5-1-5)' };
    let bestScore = Infinity;
    let totalSemitones = 0;
    let l2Distance = 0;

    for (const cand of candidates) {
      const mean = cand.midi.reduce((s, m) => s + m, 0) / cand.midi.length;
      if (!prevMidi || prevMidi.length === 0) {
        const score = Math.abs(mean - center);
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      } else {
        const a = [...prevMidi].sort((x, y) => x - y);
        const b = [...cand.midi].sort((x, y) => x - y);
        const len = Math.min(a.length, b.length);
        let l1 = 0;
        let sq = 0;
        for (let i = 0; i < len; i++) {
          const d = b[i] - a[i];
          l1 += Math.abs(d);
          sq += d * d;
        }
        const prevSet = new Set(prevMidi);
        const common = b.filter((m) => prevSet.has(m)).length;
        const l2 = Math.sqrt(sq);
        const score = l1 - common * 0.45 + l2 * 0.25 + Math.abs(mean - center) * 0.05;
        if (score < bestScore) {
          bestScore = score;
          best = cand;
          totalSemitones = l1;
          l2Distance = Number(l2.toFixed(2));
        }
      }
    }

    const prevSet = new Set(prevMidi ?? []);
    const commonMidi = best.midi.filter((m) => prevSet.has(m));
    const movingMidi = best.midi.filter((m) => !prevSet.has(m));
    const noteNames = formatMidiNotesForChord(
      best.midi,
      [tonic, Note.transpose(tonic, '5P')],
      tonic.includes('b')
    );

    const powerSymbol = `${tonic}5`;
    return {
      prompt: {
        id: promptId,
        symbol: powerSymbol,
        root: tonic,
        romanNumeral,
        inversionLabel: best.label,
        targetMidi: best.midi,
        targetNoteNames: noteNames,
        commonMidi,
        movingMidi,
        fingering: [1, 2, 5],
        voiceLeadingStats: {
          totalSemitones,
          l2Distance,
          commonCount: commonMidi.length,
          voicingLabel: best.label,
          movements: [],
        },
      },
    };
  }

  // 2. Triad-Over-Root (Pattern 14): split 7th chord into LH Root + RH Upper Triad (3-5-7)
  if (voicingMode === 'triad-over-root') {
    const intervals = parsed.intervals;
    const isMinor = intervals.includes('3m');
    const isDim = intervals.includes('5d');
    const hasMaj7 = intervals.includes('7M');
    const hasMin7 = intervals.includes('7m');

    // Derive upper triad symbol from 3rd of chord (e.g., Am7 -> C/A, Cmaj7 -> Em/C, Dm7 -> F/D, Fmaj7 -> Am/F, G7 -> F/G or Bdim/G -> classic pop rock V = IV/V or Em/G!)
    let upperTriadSymbol = symbol;
    if (isMinor && !isDim) {
      // Minor 7th (e.g. Am7 -> C major triad over A)
      const thirdNote = Note.simplify(Note.transpose(tonic, '3m')) || tonic;
      upperTriadSymbol = `${thirdNote}`;
    } else if (!isMinor && hasMaj7) {
      // Maj7 (e.g. Cmaj7 -> Em triad over C)
      const thirdNote = Note.simplify(Note.transpose(tonic, '3M')) || tonic;
      upperTriadSymbol = `${thirdNote}m`;
    } else if (!isMinor && hasMin7) {
      // Dom7 (e.g. G7 -> classic pop/rock F/G = G9sus4 or Bm7b5 -> use F/G!)
      const b7Note = Note.simplify(Note.transpose(tonic, '7m')) || tonic;
      upperTriadSymbol = `${b7Note}`;
    } else if (!isMinor && !isDim) {
      // Major triad -> treat as Imaj7 upper triad (e.g. C -> Em/C) or keep C/C
      const thirdNote = Note.simplify(Note.transpose(tonic, '3M')) || tonic;
      upperTriadSymbol = `${thirdNote}m`;
    }

    const upperSolved = solveSmartVoiceLeading(
      upperTriadSymbol,
      prevMidi,
      'close',
      minMidi,
      maxMidi,
      promptId,
      keyCenter
    );
    const slashLabel = `${upperTriadSymbol}/${tonic}`;
    return {
      slashLabel,
      prompt: {
        ...upperSolved,
        symbol: slashLabel,
        root: tonic,
        romanNumeral,
        inversionLabel: `右手 ${upperTriadSymbol} 三和弦 / 左手 ${tonic}`,
      },
    };
  }

  // 3. Four-Part 7th Chords (Patterns 12 & 13): ensure 4-note voicing even if triad passed
  if (voicingMode === 'four-part') {
    const hasSeventh = parsed.intervals.some(
      (iv) => iv === '7M' || iv === '7m' || iv === '7d'
    );
    const upgradedSymbol = hasSeventh
      ? symbol
      : parsed.intervals.includes('3m')
        ? `${tonic}m7`
        : `${tonic}maj7`;
    const solved = solveSmartVoiceLeading(
      upgradedSymbol,
      prevMidi,
      'close',
      minMidi,
      maxMidi,
      promptId,
      keyCenter
    );
    return { prompt: solved };
  }

  // 4. Alternating Triads (Patterns 15 & 16): Triad A (I/i) alternating with upper IV/iv over the same root!
  if (voicingMode === 'alternating-triad') {
    const baseSolved = solveSmartVoiceLeading(
      symbol,
      prevMidi,
      'close',
      minMidi,
      maxMidi,
      promptId,
      keyCenter
    );
    const isMinor = parsed.intervals.includes('3m');
    const fourthNote = Note.simplify(Note.transpose(tonic, '4P')) || tonic;
    const neighborSymbol = isMinor ? `${fourthNote}m` : fourthNote;
    const neighborSolved = solveSmartVoiceLeading(
      neighborSymbol,
      baseSolved.targetMidi,
      'close',
      minMidi,
      maxMidi,
      `${promptId}-alt`
    );

    return {
      altTriadMidi: neighborSolved.targetMidi,
      altTriadNoteNames: neighborSolved.targetNoteNames,
      prompt: {
        ...baseSolved,
        inversionLabel: `交替三和弦 ${symbol} ↔ ${neighborSymbol}/${tonic}`,
      },
    };
  }

  // 5. Modern Pop/Rock Alternating Triads (Pattern 17): bIII <-> bVII on m7, I <-> V on Major!
  if (voicingMode === 'alt-triad-pop') {
    const isMinor = parsed.intervals.includes('3m');
    let triadASym: string;
    let triadBSym: string;
    let roleLabel: string;

    if (isMinor) {
      // e.g. Dm7 -> F (bIII) alternating with C (bVII); Gm7 -> Bb (bIII) alternating with F (bVII)
      triadASym = Note.simplify(Note.transpose(tonic, '3m')) || tonic;
      triadBSym = Note.simplify(Note.transpose(tonic, '7m')) || tonic;
      roleLabel = `bIII ↔ bVII (${triadASym} ↔ ${triadBSym})`;
    } else {
      // e.g. F -> F (I) alternating with C (V)
      triadASym = tonic;
      triadBSym = Note.simplify(Note.transpose(tonic, '5P')) || tonic;
      roleLabel = `I ↔ V (${triadASym} ↔ ${triadBSym})`;
    }

    const solvedA = solveSmartVoiceLeading(
      triadASym,
      prevMidi,
      'close',
      minMidi,
      maxMidi,
      promptId,
      keyCenter
    );
    const solvedB = solveSmartVoiceLeading(
      triadBSym,
      solvedA.targetMidi,
      'close',
      minMidi,
      maxMidi,
      `${promptId}-alt`
    );

    return {
      altTriadMidi: solvedB.targetMidi,
      altTriadNoteNames: solvedB.targetNoteNames,
      prompt: {
        ...solvedA,
        symbol,
        root: tonic,
        romanNumeral,
        inversionLabel: roleLabel,
      },
    };
  }

  // 6. Suspended Chord Comping (Pattern 20): triad <-> sus2/sus4 switching on beat 2&
  if (voicingMode === 'sus-comping') {
    const isSus = /sus[24]?/i.test(symbol);
    const isMinor = parsed.intervals.includes('3m');
    const partnerSymbol = isSus
      ? tonic
      : isMinor
        ? `${tonic}sus4`
        : `${tonic}sus2`;

    const solvedA = solveSmartVoiceLeading(
      symbol,
      prevMidi,
      'close',
      minMidi,
      maxMidi,
      promptId,
      keyCenter
    );
    const solvedB = solveSmartVoiceLeading(
      partnerSymbol,
      solvedA.targetMidi,
      'close',
      minMidi,
      maxMidi,
      `${promptId}-sus`
    );

    return {
      altTriadMidi: solvedB.targetMidi,
      altTriadNoteNames: solvedB.targetNoteNames,
      prompt: {
        ...solvedA,
        symbol,
        root: tonic,
        romanNumeral,
        inversionLabel: `掛留切換 ${symbol} → ${partnerSymbol}`,
      },
    };
  }

  // 7. Mixolydian 3rds Mode (Patterns 21 & 22): anchor root in comfortable middle register for 3-5 / 4-6 / 5-b7 intervals
  if (voicingMode === 'mixolydian') {
    const ch = Note.chroma(tonic) ?? 0;
    // Choose root MIDI so root..root+10 fits neatly inside [minMidi, maxMidi]
    let rootMidi = Math.floor(minMidi / 12) * 12 + ch;
    while (rootMidi < minMidi) rootMidi += 12;
    if (rootMidi + 10 > maxMidi && rootMidi - 12 >= minMidi) {
      rootMidi -= 12;
    }
    const targetMidi = [rootMidi, rootMidi + 4, rootMidi + 7, rootMidi + 10].filter(
      (m) => m <= maxMidi
    );
    const dom7Symbol = `${tonic}7`;
    const parsedDom = parseChord(dom7Symbol);
    const noteNames = formatMidiNotesForChord(
      targetMidi,
      parsedDom.notes,
      tonic.includes('b') || parsedDom.notes.some((n) => n.includes('b'))
    );
    const prevSet = new Set(prevMidi ?? []);
    return {
      prompt: {
        id: promptId,
        symbol: dom7Symbol,
        root: tonic,
        romanNumeral,
        inversionLabel: `${tonic} Mixolydian 3度 (3-5 · 4-6 · 5-b7)`,
        targetMidi,
        targetNoteNames: noteNames,
        commonMidi: targetMidi.filter((m) => prevSet.has(m)),
        movingMidi: targetMidi.filter((m) => !prevSet.has(m)),
        fingering: [1, 2, 3, 5],
      },
    };
  }

  // 8. Unison Riffs — Minor Pentatonic (Pattern 23) & Blues Scale (Pattern 24)
  if (voicingMode === 'pentatonic-riff' || voicingMode === 'blues-riff') {
    const ch = Note.chroma(tonic) ?? 0;
    let rootMidi = Math.floor((minMidi + 6) / 12) * 12 + ch;
    while (rootMidi < minMidi + 2) rootMidi += 12;
    while (rootMidi + 10 > maxMidi && rootMidi - 12 >= minMidi + 2) {
      rootMidi -= 12;
    }
    const intervals =
      voicingMode === 'blues-riff' ? [0, 3, 5, 6, 7, 10] : [0, 3, 5, 7, 10];
    const targetMidi = intervals
      .map((iv) => rootMidi + iv)
      .filter((m) => m >= minMidi && m <= maxMidi);
    const noteNames = targetMidi.map((m) => Note.fromMidi(m));
    const scaleLabel =
      voicingMode === 'blues-riff'
        ? `${tonic} Blues 音階 (1–b3–4–b5–5–b7)`
        : `${tonic} 小調五聲音階 (1–b3–4–5–b7)`;

    return {
      prompt: {
        id: promptId,
        symbol: `${tonic}m`,
        root: tonic,
        romanNumeral,
        inversionLabel: scaleLabel,
        targetMidi,
        targetNoteNames: noteNames,
        commonMidi: [],
        movingMidi: targetMidi,
        fingering: [1, 2, 3, 4, 5].slice(0, targetMidi.length),
      },
    };
  }

  // 9. Standard Voice-Led Close Voicing (Patterns 1–8, 10–11, 18–19)
  const mainChordPart = symbol.split('/')[0];
  const bassPart = symbol.includes('/') ? symbol.split('/')[1] : undefined;
  const solved = solveSmartVoiceLeading(
    mainChordPart,
    prevMidi,
    'close',
    minMidi,
    maxMidi,
    promptId,
    keyCenter
  );
  return {
    prompt: {
      ...solved,
      symbol,
      inversionLabel: bassPart
        ? `${solved.inversionLabel} · 低音 ${bassPart}`
        : solved.inversionLabel,
    },
  };
}

/**
 * Build the exact step-by-step 2-hand rhythmic event sequence for ONE 4/4 bar
 * of any of the 15 Rock Rhythm Patterns!
 */
export function buildRockBarEvents(
  pattern: RockPatternSpec,
  currentSolution: RockVoicingSolution,
  nextSolution: RockVoicingSolution | null,
  barIndex: number,
  minRhMidi = 48
): GrooveStepEvent[] {
  const rh = currentSolution.prompt.targetMidi;
  const nextRh = nextSolution?.prompt.targetMidi ?? rh;
  const bassRoot = getRockBassRoot(currentSolution.prompt.symbol, minRhMidi);
  const bass5th = bassRoot + 7;
  const bass6th = bassRoot + 9;
  const bassFlat7 = bassRoot + 10;
  const bassOct = bassRoot + 12;
  const isBarA = barIndex % 2 === 0;
  const steps = pattern.subdivision; // 8 or 16

  const events: GrooveStepEvent[] = Array.from({ length: steps }, (_, step) => ({
    step,
    lhMidi: [],
    lhVelocity: 80,
    lhDurationBeats: 0.45,
    rhMidi: [],
    rhVelocity: 82,
    rhDurationBeats: 0.45,
  }));

  switch (pattern.id) {
    // 1. Left Hand Quarter-Note Pattern
    case 1: {
      events[0].rhMidi = rh;
      events[0].rhDurationBeats = 3.8;
      events[0].rhVelocity = 86;
      for (const s of [0, 2, 4, 6]) {
        events[s].lhMidi = [bassRoot];
        events[s].lhDurationBeats = 0.85;
        events[s].lhVelocity = s === 0 ? 88 : 78;
      }
      break;
    }

    // 2. Left-Hand Eighth-Note Pattern (Straight)
    // 3. Swing-Eighths (Shuffle) Feel (same grid, engine applies 2:1 swing timing!)
    case 2:
    case 3: {
      events[0].rhMidi = rh;
      events[0].rhDurationBeats = 3.8;
      events[0].rhVelocity = 86;
      for (let s = 0; s < 8; s++) {
        events[s].lhMidi = [bassRoot];
        events[s].lhDurationBeats = 0.44;
        events[s].lhVelocity = s % 2 === 0 ? 84 : 72;
      }
      break;
    }

    // 4. More Right-Hand Rhythm Patterns (Upbeats + Driving 1+5 LH)
    case 4: {
      for (let s = 0; s < 8; s++) {
        events[s].lhMidi = [bassRoot, bass5th];
        events[s].lhDurationBeats = 0.42;
        events[s].lhVelocity = s % 2 === 0 ? 80 : 68;
      }
      if (isBarA) {
        events[0].rhMidi = rh;
        events[0].rhDurationBeats = 1.9;
        events[0].rhVelocity = 88;
        events[5].rhMidi = rh; // 3& upbeat
        events[5].rhDurationBeats = 0.45;
        events[5].rhVelocity = 92;
        events[5].accent = true;
      } else {
        events[1].rhMidi = rh; // 1& upbeat
        events[1].rhDurationBeats = 0.45;
        events[1].rhVelocity = 92;
        events[1].accent = true;
        events[4].rhMidi = rh; // beat 3 half note
        events[4].rhDurationBeats = 1.9;
        events[4].rhVelocity = 86;
      }
      break;
    }

    // 5. Classic Blues/Rock Left-Hand Pattern (Swing 1+5 <-> 1+6 + RH Upbeats)
    case 5: {
      for (let s = 0; s < 8; s++) {
        const useSixth = s === 2 || s === 3 || s === 6 || s === 7;
        events[s].lhMidi = [bassRoot, useSixth ? bass6th : bass5th];
        events[s].lhDurationBeats = 0.42;
        events[s].lhVelocity = s % 2 === 0 ? 82 : 70;
      }
      if (isBarA) {
        events[0].rhMidi = rh;
        events[0].rhDurationBeats = 1.9;
        events[0].rhVelocity = 88;
        events[5].rhMidi = rh;
        events[5].rhDurationBeats = 0.45;
        events[5].rhVelocity = 92;
        events[5].accent = true;
      } else {
        events[1].rhMidi = rh;
        events[1].rhDurationBeats = 0.45;
        events[1].rhVelocity = 92;
        events[1].accent = true;
        events[4].rhMidi = rh;
        events[4].rhDurationBeats = 1.9;
        events[4].rhVelocity = 86;
      }
      break;
    }

    // 6. Anticipation in Piano Rock Styles (4& anticipates next chord tied across barline!)
    case 6: {
      // LH: 1 (dotted quarter), 2& (eighth), 3 (half)
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 1.4;
      events[0].lhVelocity = 88;
      events[3].lhMidi = [bassRoot];
      events[3].lhDurationBeats = 0.45;
      events[3].lhVelocity = 78;
      events[4].lhMidi = [bassRoot];
      events[4].lhDurationBeats = 1.9;
      events[4].lhVelocity = 84;

      if (isBarA) {
        events[0].rhMidi = rh;
        events[0].rhDurationBeats = 2.85;
        events[0].rhVelocity = 86;
        events[6].rhMidi = rh; // beat 4
        events[6].rhDurationBeats = 0.45;
        events[6].rhVelocity = 84;
        events[7].rhMidi = nextRh; // 4& anticipates NEXT chord!
        events[7].rhDurationBeats = 2.2;
        events[7].rhVelocity = 94;
        events[7].accent = true;
        events[7].anticipatesNext = true;
      } else {
        // Bar B: chord was anticipated on previous bar's 4&, gently re-anchor if played standalone on bar 1
        // Leave beat 1 tied when continuously looping; add a subtle refresh only on beat 3 if desired?
        // In the exact score (Image 6), Bar B RH is completely tied across beats 1-4!
      }
      break;
    }

    // 7. Octave Backbeat Left-Hand Pattern (Thumb +8va on beats 2 & 4)
    case 7: {
      // LH: 1 (low), 2 (high +8va), 2& (low), 3 (low), 4 (high +8va)
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 0.9;
      events[0].lhVelocity = 90;
      events[2].lhMidi = [bassOct];
      events[2].lhDurationBeats = 0.45;
      events[2].lhVelocity = 86;
      events[3].lhMidi = [bassRoot];
      events[3].lhDurationBeats = 0.45;
      events[3].lhVelocity = 78;
      events[4].lhMidi = [bassRoot];
      events[4].lhDurationBeats = 0.9;
      events[4].lhVelocity = 86;
      events[6].lhMidi = [bassOct];
      events[6].lhDurationBeats = 0.9;
      events[6].lhVelocity = 88;

      // RH: 1 (dotted quarter), 2& (tied to beat 3), and beat 4 on odd bars
      events[0].rhMidi = rh;
      events[0].rhDurationBeats = 1.4;
      events[0].rhVelocity = 86;
      events[3].rhMidi = rh;
      events[3].rhDurationBeats = isBarA ? 1.4 : 2.35;
      events[3].rhVelocity = 90;
      events[3].accent = true;
      if (isBarA) {
        events[6].rhMidi = rh;
        events[6].rhDurationBeats = 0.85;
        events[6].rhVelocity = 84;
      }
      break;
    }

    // 8. 50s-Style Rock Shuffle Comping (Swing 8ths, LH low/high octave bounce, RH 1, 1&, 2&, 3&, 4&)
    case 8: {
      for (let s = 0; s < 8; s++) {
        events[s].lhMidi = [s % 2 === 0 ? bassRoot : bassOct];
        events[s].lhDurationBeats = 0.42;
        events[s].lhVelocity = s % 2 === 0 ? 86 : 76;
      }
      for (const s of [0, 1, 3, 5, 7]) {
        events[s].rhMidi = rh;
        events[s].rhDurationBeats = 0.36;
        events[s].rhVelocity = s === 0 || s === 3 || s === 7 ? 92 : 82;
        if (s === 3 || s === 5 || s === 7) events[s].accent = true;
      }
      break;
    }

    // 9. Power Chord Voicings & Comping (3+3+2 accents on 1, 2&, 4)
    case 9: {
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 1.4;
      events[0].lhVelocity = 92;
      events[3].lhMidi = [bassRoot];
      events[3].lhDurationBeats = 1.4;
      events[3].lhVelocity = 88;
      events[6].lhMidi = [bassRoot];
      events[6].lhDurationBeats = 0.9;
      events[6].lhVelocity = 88;

      for (let s = 0; s < 8; s++) {
        const isAcc = s === 0 || s === 3 || s === 6;
        events[s].rhMidi = rh;
        events[s].rhDurationBeats = 0.4;
        events[s].rhVelocity = isAcc ? 98 : 74;
        events[s].accent = isAcc;
      }
      break;
    }

    // 10. Right-Hand 8th-Note Arpeggios (3+3+2 descending: high-mid-low-high-mid-low-high-mid)
    case 10: {
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 1.4;
      events[0].lhVelocity = 86;
      events[3].lhMidi = [bassRoot];
      events[3].lhDurationBeats = 1.4;
      events[3].lhVelocity = 82;
      events[6].lhMidi = [bassRoot];
      events[6].lhDurationBeats = 0.9;
      events[6].lhVelocity = 82;

      const sorted = [...rh].sort((a, b) => a - b);
      const hi = sorted[sorted.length - 1];
      const mid = sorted[Math.floor(sorted.length / 2)] ?? hi;
      const lo = sorted[0];
      const arpSeq = [hi, mid, lo, hi, mid, lo, hi, mid];
      arpSeq.forEach((note, s) => {
        const isAcc = s === 0 || s === 3 || s === 6;
        events[s].rhMidi = [note];
        events[s].rhDurationBeats = 0.48;
        events[s].rhVelocity = isAcc ? 92 : 76;
        events[s].accent = isAcc;
      });
      break;
    }

    // 11. Right-Hand 16th-Note Arpeggios with Rhythmic Anticipations (16 steps)
    case 11: {
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 1.9;
      events[0].lhVelocity = 86;
      events[8].lhMidi = [bassRoot];
      events[8].lhDurationBeats = 1.9;
      events[8].lhVelocity = 84;

      const sorted = [...rh].sort((a, b) => a - b);
      const hi = sorted[sorted.length - 1];
      const mid = sorted[Math.floor(sorted.length / 2)] ?? hi;
      const lo = sorted[0];

      const map16: Array<[number, number, number, boolean?]> = [
        [0, hi, 0.3, true],
        [1, mid, 0.3],
        [2, lo, 0.3],
        [3, mid, 0.3],
        [4, hi, 0.3, true],
        [5, mid, 0.3],
        [6, lo, 0.3],
        [7, hi, 0.72, true], // 2a anticipated & tied across beat 3!
        [10, mid, 0.3],
        [11, lo, 1.2, true], // 3a anticipated & tied across beat 4!
      ];

      for (const [s, note, dur, acc] of map16) {
        events[s].rhMidi = [note];
        events[s].rhDurationBeats = dur;
        events[s].rhVelocity = acc ? 90 : 75;
        events[s].accent = Boolean(acc);
      }
      break;
    }

    // 12. 1960s Motown Style (Swing 8ths, iconic R - 5 - R↑⌒ - 5 - R - 5 bassline)
    case 12: {
      events[0].rhMidi = rh;
      events[0].rhDurationBeats = 3.8;
      events[0].rhVelocity = 84;

      // 1 (quarter root), 2 (8th 5th), 2& (8th oct tied to 3), 3& (8th 5th), 4 (8th root), 4& (8th 5th)
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 0.9;
      events[0].lhVelocity = 90;
      events[2].lhMidi = [bass5th];
      events[2].lhDurationBeats = 0.44;
      events[2].lhVelocity = 82;
      events[3].lhMidi = [bassOct];
      events[3].lhDurationBeats = 0.92;
      events[3].lhVelocity = 92;
      events[3].accent = true;
      events[5].lhMidi = [bass5th];
      events[5].lhDurationBeats = 0.44;
      events[5].lhVelocity = 80;
      events[6].lhMidi = [bassRoot];
      events[6].lhDurationBeats = 0.44;
      events[6].lhVelocity = 86;
      events[7].lhMidi = [bass5th];
      events[7].lhDurationBeats = 0.44;
      events[7].lhVelocity = 80;
      break;
    }

    // 13. Four-Part Chord Inversions & Voice Leading (3+3+2 pulsing + dotted-half/quarter LH)
    case 13: {
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 2.9;
      events[0].lhVelocity = 88;
      events[6].lhMidi = [bassRoot];
      events[6].lhDurationBeats = 0.9;
      events[6].lhVelocity = 84;

      for (let s = 0; s < 8; s++) {
        const isAcc = s === 0 || s === 3 || s === 6;
        events[s].rhMidi = rh;
        events[s].rhDurationBeats = 0.42;
        events[s].rhVelocity = isAcc ? 94 : 72;
        events[s].accent = isAcc;
      }
      break;
    }

    // 14. Triad-Over-Root Voicings (Split Slash Chords + 4& Anticipation)
    case 14: {
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 1.4;
      events[0].lhVelocity = 88;
      events[3].lhMidi = [bassRoot];
      events[3].lhDurationBeats = 0.45;
      events[3].lhVelocity = 78;
      events[4].lhMidi = [bassRoot];
      events[4].lhDurationBeats = 1.9;
      events[4].lhVelocity = 84;

      if (isBarA) {
        events[0].rhMidi = rh;
        events[0].rhDurationBeats = 2.85;
        events[0].rhVelocity = 86;
        events[6].rhMidi = rh;
        events[6].rhDurationBeats = 0.45;
        events[6].rhVelocity = 84;
        events[7].rhMidi = nextRh; // Anticipate next upper triad on 4&!
        events[7].rhDurationBeats = 2.2;
        events[7].rhVelocity = 94;
        events[7].accent = true;
        events[7].anticipatesNext = true;
      } else {
        // Bar B: beats 1-2 tied from anticipation, rest on 3, dotted quarter hit on 3&
        events[5].rhMidi = rh;
        events[5].rhDurationBeats = 1.4;
        events[5].rhVelocity = 88;
        events[5].accent = true;
      }
      break;
    }

    // 15. Alternating Triad Chord Voicings — Quarter-Note Block Alternation (I <-> IV / i <-> iv)
    case 15: {
      const altRh = currentSolution.altTriadMidi ?? rh;
      const isMinorChord = parseChord(currentSolution.prompt.symbol).intervals.includes('3m');
      const altBassInterval = isMinorChord ? bassRoot + 8 : bass6th;

      for (let s = 0; s < 8; s++) {
        const useSixth = s === 2 || s === 3 || s === 6 || s === 7;
        events[s].lhMidi = [bassRoot, useSixth ? altBassInterval : bass5th];
        events[s].lhDurationBeats = 0.42;
        events[s].lhVelocity = s % 2 === 0 ? 82 : 70;
      }

      events[0].rhMidi = rh;
      events[0].rhDurationBeats = 0.85;
      events[0].rhVelocity = 88;
      events[2].rhMidi = altRh;
      events[2].rhDurationBeats = 0.85;
      events[2].rhVelocity = 90;
      events[2].accent = true;
      events[4].rhMidi = rh;
      events[4].rhDurationBeats = 0.85;
      events[4].rhVelocity = 86;
      events[6].rhMidi = altRh;
      events[6].rhDurationBeats = 0.85;
      events[6].rhVelocity = 90;
      events[6].accent = true;
      break;
    }

    // 16. Alternating Triads — Rocking 8ths RH Variation (Swing Eighths)
    case 16: {
      const altRh = currentSolution.altTriadMidi ?? rh;
      const isMinorChord = parseChord(currentSolution.prompt.symbol).intervals.includes('3m');
      const altBassInterval = isMinorChord ? bassRoot + 8 : bass6th;

      for (let s = 0; s < 8; s++) {
        const useSixth = s === 2 || s === 3 || s === 6 || s === 7;
        events[s].lhMidi = [bassRoot, useSixth ? altBassInterval : bass5th];
        events[s].lhDurationBeats = 0.42;
        events[s].lhVelocity = s % 2 === 0 ? 82 : 70;
      }

      const sortedA = [...rh].sort((a, b) => a - b);
      const sortedB = [...altRh].sort((a, b) => a - b);
      const setB = new Set(sortedB);
      const sharedPivot = sortedA.find((m) => setB.has(m));

      let seq: number[][];
      if (sharedPivot !== undefined) {
        const pivot = [sharedPivot];
        const movingA = sortedA.filter((m) => m !== sharedPivot);
        const movingB = sortedB.filter((m) => m !== sharedPivot);
        seq = [movingA, pivot, movingB, pivot, movingA, pivot, movingB, pivot];
      } else {
        seq = [
          sortedA.slice(1),
          [sortedA[0]],
          sortedB.slice(1),
          [sortedB[0]],
          sortedA.slice(1),
          [sortedA[0]],
          sortedB.slice(1),
          [sortedB[0]],
        ];
      }

      seq.forEach((notes, s) => {
        events[s].rhMidi = notes;
        events[s].rhDurationBeats = 0.42;
        events[s].rhVelocity = s % 2 === 0 ? 90 : 76;
        if (s === 2 || s === 6) events[s].accent = true;
      });
      break;
    }

    // 17. Modern 80s Pop/Rock Alternating Triads (bIII <-> bVII on m7, I <-> V on Major)
    case 17: {
      const triadA = rh;
      const triadB = currentSolution.altTriadMidi ?? rh;
      const anticipTriad = nextRh;
      const isLastBarOf4 = barIndex % 4 === 3;

      // LH: Octave backbeat pattern (1 low, 2 high, 2& low, 3 low, 4 high, + 4& low turnaround on bar 4)
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 0.9;
      events[0].lhVelocity = 90;
      events[2].lhMidi = [bassOct];
      events[2].lhDurationBeats = 0.45;
      events[2].lhVelocity = 84;
      events[3].lhMidi = [bassRoot];
      events[3].lhDurationBeats = 0.45;
      events[3].lhVelocity = 78;
      events[4].lhMidi = [bassRoot];
      events[4].lhDurationBeats = 0.9;
      events[4].lhVelocity = 86;
      events[6].lhMidi = [bassOct];
      events[6].lhDurationBeats = isLastBarOf4 ? 0.45 : 0.9;
      events[6].lhVelocity = 86;
      if (isLastBarOf4) {
        events[7].lhMidi = [bassRoot];
        events[7].lhDurationBeats = 0.45;
        events[7].lhVelocity = 80;
      }

      // RH: rest 1, 1&(A), 2(B), 3(A), 4(B), 4&(anticipate next chord's triad A!)
      events[1].rhMidi = triadA;
      events[1].rhDurationBeats = 0.48;
      events[1].rhVelocity = 88;
      events[1].accent = true;
      events[2].rhMidi = triadB;
      events[2].rhDurationBeats = 0.9;
      events[2].rhVelocity = 84;
      events[4].rhMidi = triadA;
      events[4].rhDurationBeats = 0.9;
      events[4].rhVelocity = 88;
      events[6].rhMidi = triadB;
      events[6].rhDurationBeats = 0.45;
      events[6].rhVelocity = 84;
      events[7].rhMidi = anticipTriad;
      events[7].rhDurationBeats = 0.9;
      events[7].rhVelocity = 94;
      events[7].accent = true;
      events[7].anticipatesNext = true;
      break;
    }

    // 18. Rock Ballad Comping Using 16th Notes with Sustain Pedal (16 steps)
    case 18: {
      // LH: steady quarter-note octaves with rich sustain pedal ring
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 1.8;
      events[0].lhVelocity = 84;
      events[4].lhMidi = [bassOct];
      events[4].lhDurationBeats = 1.8;
      events[4].lhVelocity = 76;
      events[8].lhMidi = [bassRoot];
      events[8].lhDurationBeats = 1.8;
      events[8].lhVelocity = 82;
      events[12].lhMidi = [bassOct];
      events[12].lhDurationBeats = 1.1;
      events[12].lhVelocity = 76;

      const sorted = [...rh].sort((a, b) => a - b);
      const lo = sorted[0];
      const mid = sorted[Math.floor(sorted.length / 2)] ?? lo;
      const upper = sorted.length >= 2 ? sorted.slice(1) : [lo];

      events[0].rhMidi = sorted; // beat 1 full triad
      events[0].rhDurationBeats = 1.8;
      events[0].rhVelocity = 86;
      events[6].rhMidi = [lo]; // 2& bottom note
      events[6].rhDurationBeats = 0.6;
      events[6].rhVelocity = 76;
      events[7].rhMidi = upper; // 2a upper notes anticipating beat 3!
      events[7].rhDurationBeats = 1.35;
      events[7].rhVelocity = 88;
      events[7].accent = true;
      events[12].rhMidi = [mid]; // beat 4 descending arpeggio
      events[12].rhDurationBeats = 0.7;
      events[12].rhVelocity = 80;
      events[14].rhMidi = [lo]; // 4& bottom note
      events[14].rhDurationBeats = 0.55;
      events[14].rhVelocity = 74;
      break;
    }

    // 19. 16th-Note Rock Ballad with Bass Inversions & 4a Pickup (16 steps)
    case 19: {
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 1.6;
      events[0].lhVelocity = 86;
      events[4].lhMidi = [bassOct];
      events[4].lhDurationBeats = 1.5;
      events[4].lhVelocity = 78;
      events[8].lhMidi = [bassRoot];
      events[8].lhDurationBeats = 1.5;
      events[8].lhVelocity = 84;
      events[12].lhMidi = [bassOct];
      events[12].lhDurationBeats = 0.72;
      events[12].lhVelocity = 78;
      events[15].lhMidi = [bassRoot]; // 4a driving 16th-note pickup!
      events[15].lhDurationBeats = 0.3;
      events[15].lhVelocity = 88;
      events[15].accent = true;

      const sorted = [...rh].sort((a, b) => a - b);
      const lo = sorted[0];
      const mid = sorted[Math.floor(sorted.length / 2)] ?? lo;
      const upper = sorted.length >= 2 ? sorted.slice(1) : [lo];

      events[0].rhMidi = sorted;
      events[0].rhDurationBeats = 1.35;
      events[0].rhVelocity = 86;
      events[5].rhMidi = [lo]; // 2e
      events[5].rhDurationBeats = 0.45;
      events[5].rhVelocity = 74;
      events[6].rhMidi = [mid]; // 2&
      events[6].rhDurationBeats = 0.45;
      events[6].rhVelocity = 78;
      events[7].rhMidi = sorted; // 2a full triad anticipating beat 3!
      events[7].rhDurationBeats = 1.35;
      events[7].rhVelocity = 90;
      events[7].accent = true;
      events[12].rhMidi = upper; // beat 4 upper pair
      events[12].rhDurationBeats = 0.6;
      events[12].rhVelocity = 82;
      events[14].rhMidi = [lo]; // 4& bottom note
      events[14].rhDurationBeats = 0.5;
      events[14].rhVelocity = 74;
      break;
    }

    // 20. Pop/Rock Comping Using Suspended Chords (3+3+2 pulsing switching on 2&)
    case 20: {
      const chordA = rh;
      const chordB = currentSolution.altTriadMidi ?? rh;

      // LH: 1 (low root dotted quarter), 2& (octave root tied to 3), 4 (5th!)
      events[0].lhMidi = [bassRoot];
      events[0].lhDurationBeats = 1.4;
      events[0].lhVelocity = 90;
      events[3].lhMidi = [bassOct];
      events[3].lhDurationBeats = 1.4;
      events[3].lhVelocity = 86;
      events[6].lhMidi = [bass5th];
      events[6].lhDurationBeats = 0.9;
      events[6].lhVelocity = 84;

      for (let s = 0; s < 8; s++) {
        const isAcc = s === 0 || s === 3 || s === 6;
        events[s].rhMidi = s < 3 ? chordA : chordB;
        events[s].rhDurationBeats = 0.4;
        events[s].rhVelocity = isAcc ? 95 : 74;
        events[s].accent = isAcc;
      }
      break;
    }

    // 21. Mixolydian 3rd Intervals & Grace Notes (Quarter-Note LH 5–6–b7–6, Swing 8ths RH)
    case 21: {
      const rootRh = rh[0] ?? 60;
      const dyad35 = [rootRh + 4, rootRh + 7];
      const dyad46 = [rootRh + 5, rootRh + 9];
      const dyad57 = [rootRh + 7, rootRh + 10];
      const useGrace = !isBarA; // Bars 2 & 4 add blues chromatic grace-note slides!

      // LH: quarter-note root + 5, 6, b7, 6
      events[0].lhMidi = [bassRoot, bass5th];
      events[0].lhDurationBeats = 0.85;
      events[0].lhVelocity = 88;
      events[2].lhMidi = [bassRoot, bass6th];
      events[2].lhDurationBeats = 0.85;
      events[2].lhVelocity = 84;
      events[4].lhMidi = [bassRoot, bassFlat7];
      events[4].lhDurationBeats = 0.85;
      events[4].lhVelocity = 88;
      events[6].lhMidi = [bassRoot, bass6th];
      events[6].lhDurationBeats = 0.85;
      events[6].lhVelocity = 84;

      // RH: downbeats = Mixolydian 3rds, upbeats = thumb root
      events[0].rhMidi = dyad35;
      events[0].rhGraceMidi = useGrace ? [rootRh + 3, rootRh + 7] : undefined;
      events[0].rhDurationBeats = 0.45;
      events[0].rhVelocity = 92;
      events[0].accent = true;

      events[1].rhMidi = [rootRh];
      events[1].rhDurationBeats = 0.35;
      events[1].rhVelocity = 74;

      events[2].rhMidi = dyad46;
      events[2].rhDurationBeats = 0.45;
      events[2].rhVelocity = 84;

      events[3].rhMidi = [rootRh];
      events[3].rhDurationBeats = 0.35;
      events[3].rhVelocity = 74;

      events[4].rhMidi = dyad57;
      events[4].rhGraceMidi = useGrace ? [rootRh + 6, rootRh + 10] : undefined;
      events[4].rhDurationBeats = 0.45;
      events[4].rhVelocity = 92;
      events[4].accent = true;

      events[5].rhMidi = [rootRh];
      events[5].rhDurationBeats = 0.35;
      events[5].rhVelocity = 74;

      events[6].rhMidi = dyad46;
      events[6].rhDurationBeats = 0.45;
      events[6].rhVelocity = 84;

      events[7].rhMidi = [rootRh];
      events[7].rhDurationBeats = 0.35;
      events[7].rhVelocity = 74;
      break;
    }

    // 22. 12-Bar Blues Using Mixolydian Modes (Driving Swing 8th-Note LH 5-5-6-6-b7-b7-6-6)
    case 22: {
      const rootRh = rh[0] ?? 60;
      const dyad35 = [rootRh + 4, rootRh + 7];
      const dyad46 = [rootRh + 5, rootRh + 9];
      const dyad57 = [rootRh + 7, rootRh + 10];

      const lhTops = [
        bass5th,
        bass5th,
        bass6th,
        bass6th,
        bassFlat7,
        bassFlat7,
        bass6th,
        bass6th,
      ];
      lhTops.forEach((top, s) => {
        events[s].lhMidi = [bassRoot, top];
        events[s].lhDurationBeats = 0.42;
        events[s].lhVelocity = s % 2 === 0 ? 84 : 72;
      });

      const rhSteps: Array<[number[], number, boolean?]> = [
        [dyad35, 92, true],
        [[rootRh], 74],
        [dyad46, 84],
        [[rootRh], 74],
        [dyad57, 92, true],
        [[rootRh], 74],
        [dyad46, 84],
        [[rootRh], 74],
      ];
      rhSteps.forEach(([notes, vel, acc], s) => {
        events[s].rhMidi = notes;
        events[s].rhDurationBeats = s % 2 === 0 ? 0.45 : 0.35;
        events[s].rhVelocity = vel;
        if (acc) events[s].accent = true;
      });
      break;
    }

    // 23. Unison Riffs Using the Minor Pentatonic Scale (4-bar 8th-note phrase, LH = RH - 12)
    case 23: {
      const rootRh = rh[0] ?? 57; // A3
      const phraseBar = barIndex % 4;

      // Exact 4-bar minor pentatonic rock riff transcribed from Image 23 (semitone offsets from root)
      const riffBars: Array<Array<[number, number, number, boolean?]>> = [
        // Bar 1: 1(q) · b3(8) · 1(8) · 4(8) · 5(8) · 1(8) · b7(8 tied)
        [
          [0, 0, 0.9, true],
          [2, 3, 0.45],
          [3, 0, 0.45],
          [4, 5, 0.45, true],
          [5, 7, 0.45],
          [6, 0, 0.45],
          [7, 10, 0.95, true],
        ],
        // Bar 2: (tied 1) · 5(1&) · 4(2) · 5(2&) · 4(3) · b3(3&) · 1(4 q)
        [
          [1, 7, 0.45],
          [2, 5, 0.45],
          [3, 7, 0.45, true],
          [4, 5, 0.45],
          [5, 3, 0.45],
          [6, 0, 0.95, true],
        ],
        // Bar 3: 1(q) · b3(8) · 1(8) · 4(8) · 5(8) · low b7(-2) · 1(tied)
        [
          [0, 0, 0.9, true],
          [2, 3, 0.45],
          [3, 0, 0.45],
          [4, 5, 0.45, true],
          [5, 7, 0.45],
          [6, -2, 0.45],
          [7, 0, 1.4, true],
        ],
        // Bar 4: (tied 1..) · b3(2&) · 1(3) · 1(3&) · 1(4 q)
        [
          [3, 3, 0.45, true],
          [4, 0, 0.45],
          [5, 0, 0.45],
          [6, 0, 0.95, true],
        ],
      ];

      for (const [s, semi, dur, acc] of riffBars[phraseBar]) {
        const rhNote = rootRh + semi;
        const lhNote = rhNote - 12;
        events[s].rhMidi = [rhNote];
        events[s].lhMidi = [lhNote];
        events[s].rhDurationBeats = dur;
        events[s].lhDurationBeats = dur;
        events[s].rhVelocity = acc ? 94 : 82;
        events[s].lhVelocity = acc ? 90 : 78;
        if (acc) events[s].accent = true;
      }
      break;
    }

    // 24. Unison Riffs Using the Blues Scale — 16th-Note Led Zeppelin Style (4-bar phrase)
    case 24: {
      const rootRh = rh[0] ?? 57; // A3
      const phraseBar = barIndex % 4;

      // Exact 4-bar 16th-note blues riff transcribed from Image 24 (semitone offsets from root)
      const bar13: Array<[number, number, number, boolean?]> = [
        [0, 6, 0.24, true], // b5 (Eb)
        [1, 7, 0.24],       // 5 (E)
        [2, 6, 0.24],       // b5
        [3, 5, 0.24],       // 4 (D)
        [4, 3, 0.24, true], // b3 (C)
        [5, 0, 0.24],       // 1 (A)
        [6, -2, 0.24],      // low b7 (G)
        [7, 0, 0.3],        // 1 (A)
        [9, 0, 0.45, true], // 3e (A 8th)
        [11, 0, 0.24],      // 3a (A 16th)
        [12, 3, 0.24, true],// 4 (C)
        [13, 0, 0.24],      // 4e (A)
        [14, 3, 0.24],      // 4& (C)
        [15, 5, 0.24],      // 4a (D)
      ];

      const bar2: Array<[number, number, number, boolean?]> = [
        [0, 6, 0.24, true],
        [1, 7, 0.24],
        [2, 6, 0.24],
        [3, 5, 0.24],
        [4, 3, 0.24, true],
        [5, 0, 0.24],
        [6, 3, 0.24],
        [7, 5, 0.9, true],  // D tied into beat 3!
        [13, 10, 0.45, true], // high b7 (G)
        [15, 7, 0.28],      // 5 (E)
      ];

      const bar4: Array<[number, number, number, boolean?]> = [
        [0, 6, 0.24, true],
        [1, 7, 0.24],
        [2, 10, 0.24, true], // high b7 (G)
        [3, 6, 0.24],
        [4, 5, 0.24, true],
        [5, 3, 0.24],
        [6, -2, 0.24],
        [7, 0, 2.2, true],  // Root A held half note across beats 3-4!
      ];

      const chosen =
        phraseBar === 1 ? bar2 : phraseBar === 3 ? bar4 : bar13;

      for (const [s, semi, dur, acc] of chosen) {
        const rhNote = rootRh + semi;
        const lhNote = rhNote - 12;
        events[s].rhMidi = [rhNote];
        events[s].lhMidi = [lhNote];
        events[s].rhDurationBeats = dur;
        events[s].lhDurationBeats = dur;
        events[s].rhVelocity = acc ? 96 : 82;
        events[s].lhVelocity = acc ? 92 : 78;
        if (acc) events[s].accent = true;
      }
      break;
    }
  }

  return events;
}

/**
 * Compute exact step duration in milliseconds accounting for 2:1 Swing Eighths vs Straight 8ths/16ths.
 */
export function getStepDurationMs(
  pattern: RockPatternSpec,
  stepIndex: number,
  bpm: number
): number {
  const beatMs = (60 / bpm) * 1000;
  if (pattern.subdivision === 16) {
    return beatMs / 4;
  }
  if (pattern.feel === 'swing') {
    // True jazz/rock triplet swing: downbeat 8th = 2/3 beat, upbeat 8th = 1/3 beat
    return stepIndex % 2 === 0 ? beatMs * (2 / 3) : beatMs * (1 / 3);
  }
  return beatMs / 2;
}
