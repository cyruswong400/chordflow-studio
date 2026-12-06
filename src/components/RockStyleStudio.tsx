import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Music,
  Play,
  Square,
  Minus,
  Plus,
  SkipBack,
  SkipForward,
  Volume2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Disc3,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { Note } from 'tonal';
import { pianoEngine } from '../audio/pianoEngine';
import {
  buildRockBarEvents,
  getRockBassRoot,
  getStepDurationMs,
  solveRockVoicing,
  type RockVoicingSolution,
} from '../audio/rockGrooveEngine';
import { PROGRESSION_PRESETS } from '../data/presets';
import {
  ROCK_INTRO,
  ROCK_PATTERNS,
  ROCK_SUB_STYLES,
  type RockPatternSpec,
} from '../data/rockStyles';
import {
  CHROMATIC_KEYS,
  CIRCLE_OF_FIFTHS_KEYS,
  evaluatePlayedNotes,
  getChordRomanNumeral,
  pickRandomChromaticChord,
  pickRandomDiatonicChord,
  transposeChordSymbol,
} from '../engine/theory';
import type {
  ProgressionPreset,
  RandomChordPool,
  RandomScaleType,
} from '../types/music';
import { PianoKeyboard } from './PianoKeyboard';

type StyleSubTab = 'overview' | 'lab';
type RockProgressionSource =
  | 'pattern-default'
  | 'presets'
  | 'diatonic-random'
  | 'chromatic-random'
  | 'flashcard';

interface RockStyleStudioProps {
  minMidi: number;
  onShiftOctave: (delta: number) => void;
  showRootMarker: boolean;
  onToggleShowRootMarker: () => void;
  playBassRoot: boolean;
  externalActiveMidi: Set<number>;
}

const STEP_LABELS_8 = ['1', '&', '2', '&', '3', '&', '4', '&'];
const STEP_LABELS_16 = [
  '1',
  'e',
  '&',
  'a',
  '2',
  'e',
  '&',
  'a',
  '3',
  'e',
  '&',
  'a',
  '4',
  'e',
  '&',
  'a',
];

export const RockStyleStudio: React.FC<RockStyleStudioProps> = ({
  minMidi,
  onShiftOctave,
  showRootMarker,
  onToggleShowRootMarker,
  playBassRoot,
  externalActiveMidi,
}) => {
  const maxMidi = minMidi + 24;

  // Sub-navigation: Overview (What is Rock Music?) vs Interactive 15-Pattern Rhythm Lab
  const [subTab, setSubTab] = useState<StyleSubTab>('lab');
  const [expandedSubStyleId, setExpandedSubStyleId] = useState<string | null>(
    null
  );

  // Selected Rock Rhythm Pattern (1..15)
  const [patternId, setPatternId] = useState<number>(1);
  const pattern: RockPatternSpec = useMemo(
    () => ROCK_PATTERNS.find((p) => p.id === patternId) ?? ROCK_PATTERNS[0],
    [patternId]
  );

  // Chord progression source inside Rock Lab
  const [source, setSource] = useState<RockProgressionSource>('pattern-default');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('rock-1451');
  const [transposeKey, setTransposeKey] = useState<string>(pattern.defaultKey);
  const [randomScaleType, setRandomScaleType] =
    useState<RandomScaleType>('major');
  const [randomPool, setRandomPool] = useState<RandomChordPool>('triads');

  // Playback & demo controls
  const [bpm, setBpm] = useState<number>(pattern.defaultBpm);
  const [useRhythmDemo, setUseRhythmDemo] = useState<boolean>(true);
  const [isLooping, setIsLooping] = useState<boolean>(false);
  const [activeStep, setActiveStep] = useState<number>(-1);
  const [demoHighlightMidi, setDemoHighlightMidi] = useState<Set<number>>(
    () => new Set()
  );
  const [blindMode, setBlindMode] = useState<boolean>(false);
  const [blindRevealed, setBlindRevealed] = useState<boolean>(false);

  // Interactive keyboard selection (local latched keys + external MIDI/keyboard)
  const [latchedNotes, setLatchedNotes] = useState<Set<number>>(() => new Set());
  const [wrongFlashMidi, setWrongFlashMidi] = useState<Set<number>>(
    () => new Set()
  );
  const [justCompleted, setJustCompleted] = useState<boolean>(false);
  const wrongTimersRef = useRef<Map<number, number>>(new Map());

  // Progression index + history/future stacks for Prev/Next
  const [progIdx, setProgIdx] = useState<number>(0);
  const [barCounter, setBarCounter] = useState<number>(0);
  const [history, setHistory] = useState<
    Array<{ sol: RockVoicingSolution; idx: number; bar: number }>
  >([]);
  const [future, setFuture] = useState<
    Array<{ sol: RockVoicingSolution; idx: number; bar: number }>
  >([]);
  const [nextRandomSymbol, setNextRandomSymbol] = useState<string>('F');
  const flashcardCircleRef = useRef<number>(0);
  const idCounterRef = useRef<number>(0);
  const nextId = () => `rock-${++idCounterRef.current}`;

  // Loop scheduler refs
  const loopTimerRef = useRef<number | null>(null);
  const oneBarTimersRef = useRef<number[]>([]);
  const isLoopingRef = useRef<boolean>(false);
  isLoopingRef.current = isLooping;

  // Compute active preset chords (transposed to transposeKey)
  const selectedPreset: ProgressionPreset = useMemo(
    () =>
      PROGRESSION_PRESETS.find((p) => p.id === selectedPresetId) ??
      PROGRESSION_PRESETS[5],
    [selectedPresetId]
  );

  const activeChords = useMemo(() => {
    if (source === 'pattern-default') {
      return pattern.defaultChords.map((c) =>
        transposeChordSymbol(c, pattern.defaultKey, transposeKey)
      );
    }
    if (source === 'presets') {
      return selectedPreset.chords.map((c) =>
        transposeChordSymbol(c, selectedPreset.defaultKey, transposeKey)
      );
    }
    return [];
  }, [source, pattern, selectedPreset, transposeKey]);

  const activeRomans = useMemo(() => {
    if (source === 'pattern-default' || source === 'presets') {
      return activeChords.map((c) => getChordRomanNumeral(c, transposeKey));
    }
    return [];
  }, [source, activeChords, transposeKey]);

  // Helper: pick next symbol for random / flashcard sources
  const drawDynamicSymbol = useCallback(
    (avoid?: string | null): string => {
      if (source === 'diatonic-random') {
        return pickRandomDiatonicChord(
          transposeKey,
          randomPool,
          avoid,
          randomScaleType
        );
      }
      if (source === 'chromatic-random') {
        return pickRandomChromaticChord(randomPool, avoid);
      }
      // Flashcard single chord (Circle of 5ths)
      const root =
        CIRCLE_OF_FIFTHS_KEYS[
          flashcardCircleRef.current % CIRCLE_OF_FIFTHS_KEYS.length
        ];
      flashcardCircleRef.current += 1;
      if (pattern.voicingMode === 'four-part' || pattern.voicingMode === 'triad-over-root') {
        return `${root}maj7`;
      }
      return root;
    },
    [source, transposeKey, randomPool, randomScaleType, pattern.voicingMode]
  );

  const keyCenterForRoman =
    source === 'chromatic-random' || source === 'flashcard'
      ? undefined
      : transposeKey;

  const [currentSolution, setCurrentSolution] = useState<RockVoicingSolution>(
    () =>
      solveRockVoicing(
        ROCK_PATTERNS[0].defaultChords[0],
        null,
        ROCK_PATTERNS[0].voicingMode,
        48,
        72,
        'rock-init',
        ROCK_PATTERNS[0].defaultKey
      )
  );
  const currentSolutionRef = useRef(currentSolution);
  currentSolutionRef.current = currentSolution;

  const stopAllPlayback = useCallback(() => {
    setIsLooping(false);
    isLoopingRef.current = false;
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    oneBarTimersRef.current.forEach((id) => window.clearTimeout(id));
    oneBarTimersRef.current = [];
    setActiveStep(-1);
    setDemoHighlightMidi(new Set());
    pianoEngine.sharpCut();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (loopTimerRef.current !== null) {
        window.clearTimeout(loopTimerRef.current);
      }
      oneBarTimersRef.current.forEach((id) => window.clearTimeout(id));
      pianoEngine.sharpCut();
    };
  }, []);

  // Sync pattern defaults when switching Rock Rhythm Pattern
  const handleSelectPattern = (nextPatId: number) => {
    stopAllPlayback();
    const nextPat =
      ROCK_PATTERNS.find((p) => p.id === nextPatId) ?? ROCK_PATTERNS[0];
    setPatternId(nextPat.id);
    setBpm(nextPat.defaultBpm);
    if (source === 'pattern-default') {
      setTransposeKey(nextPat.defaultKey);
    }
    if (
      nextPat.voicingMode === 'four-part' ||
      nextPat.voicingMode === 'triad-over-root'
    ) {
      setRandomPool('sevenths');
    }
  };

  // Re-initialize chord progression whenever pattern, source, key, pool, or range changes
  useEffect(() => {
    stopAllPlayback();
    setLatchedNotes(new Set());
    setHistory([]);
    setFuture([]);
    setProgIdx(0);
    setBarCounter(0);
    setBlindRevealed(false);

    let firstSym = 'C';
    if (source === 'pattern-default' || source === 'presets') {
      firstSym = activeChords[0] ?? 'C';
    } else {
      firstSym = drawDynamicSymbol(null);
      setNextRandomSymbol(drawDynamicSymbol(firstSym));
    }

    setCurrentSolution(
      solveRockVoicing(
        firstSym,
        null,
        pattern.voicingMode,
        minMidi,
        maxMidi,
        nextId(),
        keyCenterForRoman
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pattern.id,
    source,
    selectedPresetId,
    transposeKey,
    randomScaleType,
    randomPool,
    minMidi,
    maxMidi,
  ]);

  // Compute upcoming chord symbol for NEXT preview & anticipation
  const nextChordSymbol = useMemo(() => {
    if (future.length > 0) {
      return future[future.length - 1].sol.prompt.symbol;
    }
    if (source === 'pattern-default' || source === 'presets') {
      if (activeChords.length === 0) return null;
      return activeChords[(progIdx + 1) % activeChords.length];
    }
    return nextRandomSymbol;
  }, [future, source, activeChords, progIdx, nextRandomSymbol]);

  // Play 1 bar of the current Rock Rhythm Pattern OR simple block chord (depending on `useRhythmDemo`)
  const playOneBarDemo = useCallback(
    (sol: RockVoicingSolution, barIdx: number, upcomingSym: string | null) => {
      // Clear any previous one-bar demo timers
      oneBarTimersRef.current.forEach((id) => window.clearTimeout(id));
      oneBarTimersRef.current = [];
      pianoEngine.sharpCut();

      if (!useRhythmDemo) {
        // Simple voice-led chord playback (optional bass root)
        const bassMidi = playBassRoot
          ? getRockBassRoot(sol.prompt.root, minMidi)
          : undefined;
        pianoEngine.playChordDemo(sol.prompt.targetMidi, 'block', bassMidi);
        setDemoHighlightMidi(new Set(sol.prompt.targetMidi));
        const clearId = window.setTimeout(() => {
          setDemoHighlightMidi(new Set());
        }, 700);
        oneBarTimersRef.current.push(clearId);
        return;
      }

      // Full 2-hand Rock Rhythm Groove Demo for 1 bar!
      const nextSol = upcomingSym
        ? solveRockVoicing(
            upcomingSym,
            sol.prompt.targetMidi,
            pattern.voicingMode,
            minMidi,
            maxMidi,
            'rock-preview-next',
            keyCenterForRoman
          )
        : null;
      const barEvents = buildRockBarEvents(
        pattern,
        sol,
        nextSol,
        barIdx,
        minMidi
      );
      const beatSec = 60 / bpm;

      let elapsedMs = 0;
      barEvents.forEach((ev, stepIdx) => {
        const stepMs = getStepDurationMs(pattern, stepIdx, bpm);
        const timerId = window.setTimeout(() => {
          setActiveStep(stepIdx);
          const sounding = new Set<number>();
          if (ev.lhMidi.length > 0) {
            pianoEngine.playGrooveNotes(
              ev.lhMidi,
              ev.lhVelocity,
              Math.max(0.18, ev.lhDurationBeats * beatSec)
            );
            ev.lhMidi.forEach((m) => sounding.add(m));
          }
          if (ev.rhGraceMidi && ev.rhGraceMidi.length > 0) {
            pianoEngine.playGrooveNotes(ev.rhGraceMidi, Math.max(55, ev.rhVelocity - 14), 0.08);
            const mainId = window.setTimeout(() => {
              pianoEngine.playGrooveNotes(
                ev.rhMidi,
                ev.rhVelocity,
                Math.max(0.18, ev.rhDurationBeats * beatSec)
              );
            }, 34);
            oneBarTimersRef.current.push(mainId);
            ev.rhMidi.forEach((m) => sounding.add(m));
          } else if (ev.rhMidi.length > 0) {
            pianoEngine.playGrooveNotes(
              ev.rhMidi,
              ev.rhVelocity,
              Math.max(0.18, ev.rhDurationBeats * beatSec)
            );
            ev.rhMidi.forEach((m) => sounding.add(m));
          }
          if (sounding.size > 0) {
            setDemoHighlightMidi(sounding);
          }
        }, Math.round(elapsedMs));
        oneBarTimersRef.current.push(timerId);
        elapsedMs += stepMs;
      });

      const endId = window.setTimeout(() => {
        setActiveStep(-1);
        setDemoHighlightMidi(new Set());
      }, Math.round(elapsedMs) + 60);
      oneBarTimersRef.current.push(endId);
    },
    [
      useRhythmDemo,
      playBassRoot,
      minMidi,
      maxMidi,
      pattern,
      bpm,
      keyCenterForRoman,
    ]
  );

  // Step forward to next chord with Tymoczko Voice Leading
  const stepForward = useCallback(
    (targetIdx?: number, triggerAudio = true): {
      sol: RockVoicingSolution;
      nextSym: string | null;
      nextBar: number;
    } => {
      setLatchedNotes(new Set());
      setBlindRevealed(false);
      setJustCompleted(false);

      const cur = currentSolutionRef.current;
      const nextBar = targetIdx !== undefined ? targetIdx : barCounter + 1;
      setHistory((h) => [
        ...h.slice(-59),
        { sol: cur, idx: progIdx, bar: barCounter },
      ]);

      if (targetIdx === undefined && future.length > 0) {
        const popped = future[future.length - 1];
        setFuture((f) => f.slice(0, -1));
        setCurrentSolution(popped.sol);
        setProgIdx(popped.idx);
        setBarCounter(popped.bar);
        const upcoming =
          future.length > 1
            ? future[future.length - 2].sol.prompt.symbol
            : source === 'pattern-default' || source === 'presets'
              ? activeChords[(popped.idx + 1) % Math.max(1, activeChords.length)]
              : nextRandomSymbol;
        if (triggerAudio) playOneBarDemo(popped.sol, popped.bar, upcoming);
        return { sol: popped.sol, nextSym: upcoming, nextBar: popped.bar };
      }

      setFuture([]);

      if (source === 'pattern-default' || source === 'presets') {
        const len = Math.max(1, activeChords.length);
        const nextIndex =
          targetIdx !== undefined ? targetIdx % len : (progIdx + 1) % len;
        const sym = activeChords[nextIndex] ?? 'C';
        const nextSol = solveRockVoicing(
          sym,
          cur.prompt.targetMidi,
          pattern.voicingMode,
          minMidi,
          maxMidi,
          nextId(),
          keyCenterForRoman
        );
        const upcoming = activeChords[(nextIndex + 1) % len] ?? null;
        setProgIdx(nextIndex);
        setBarCounter(nextBar);
        setCurrentSolution(nextSol);
        if (triggerAudio) playOneBarDemo(nextSol, nextBar, upcoming);
        return { sol: nextSol, nextSym: upcoming, nextBar };
      }

      // Dynamic sources (Diatonic Random, Chromatic Random, Flashcard)
      const sym = nextRandomSymbol;
      const following = drawDynamicSymbol(sym);
      const nextSol = solveRockVoicing(
        sym,
        cur.prompt.targetMidi,
        pattern.voicingMode,
        minMidi,
        maxMidi,
        nextId(),
        keyCenterForRoman
      );
      setNextRandomSymbol(following);
      setBarCounter(nextBar);
      setCurrentSolution(nextSol);
      if (triggerAudio) playOneBarDemo(nextSol, nextBar, following);
      return { sol: nextSol, nextSym: following, nextBar };
    },
    [
      barCounter,
      progIdx,
      future,
      source,
      activeChords,
      pattern.voicingMode,
      minMidi,
      maxMidi,
      keyCenterForRoman,
      nextRandomSymbol,
      drawDynamicSymbol,
      playOneBarDemo,
    ]
  );

  // Step backward to previous chord
  const stepBackward = useCallback(() => {
    stopAllPlayback();
    setLatchedNotes(new Set());
    setBlindRevealed(false);
    setJustCompleted(false);

    const cur = currentSolutionRef.current;

    if (history.length > 0) {
      const prev = history[history.length - 1];
      setHistory((h) => h.slice(0, -1));
      setFuture((f) => [...f, { sol: cur, idx: progIdx, bar: barCounter }]);
      setCurrentSolution(prev.sol);
      setProgIdx(prev.idx);
      setBarCounter(prev.bar);
      playOneBarDemo(prev.sol, prev.bar, cur.prompt.symbol);
      return;
    }

    if (
      (source === 'pattern-default' || source === 'presets') &&
      activeChords.length > 1
    ) {
      const len = activeChords.length;
      const prevIdx = (progIdx - 1 + len) % len;
      const sym = activeChords[prevIdx];
      const prevSol = solveRockVoicing(
        sym,
        cur.prompt.targetMidi,
        pattern.voicingMode,
        minMidi,
        maxMidi,
        nextId(),
        keyCenterForRoman
      );
      setProgIdx(prevIdx);
      setCurrentSolution(prevSol);
      playOneBarDemo(prevSol, Math.max(0, barCounter - 1), cur.prompt.symbol);
    }
  }, [
    stopAllPlayback,
    history,
    progIdx,
    barCounter,
    source,
    activeChords,
    pattern.voicingMode,
    minMidi,
    maxMidi,
    keyCenterForRoman,
    playOneBarDemo,
  ]);

  // Continuous BPM Loop Player across bars!
  const stepForwardRef = useRef(stepForward);
  stepForwardRef.current = stepForward;

  const startLoop = useCallback(() => {
    stopAllPlayback();
    setIsLooping(true);
    isLoopingRef.current = true;

    let loopSol = currentSolutionRef.current;
    let loopBar = barCounter;
    let loopNextSym = nextChordSymbol;
    let stepIdx = 0;

    let barEvents = buildRockBarEvents(
      pattern,
      loopSol,
      loopNextSym
        ? solveRockVoicing(
            loopNextSym,
            loopSol.prompt.targetMidi,
            pattern.voicingMode,
            minMidi,
            maxMidi,
            'loop-next',
            keyCenterForRoman
          )
        : null,
      loopBar,
      minMidi
    );

    const tick = () => {
      if (!isLoopingRef.current) return;
      const beatSec = 60 / bpm;

      if (!useRhythmDemo) {
        // Simple block chord loop (1 chord per bar)
        const bassMidi = playBassRoot
          ? getRockBassRoot(loopSol.prompt.root, minMidi)
          : undefined;
        pianoEngine.playChordDemo(loopSol.prompt.targetMidi, 'block', bassMidi);
        setActiveStep(0);
        setDemoHighlightMidi(new Set(loopSol.prompt.targetMidi));
        const barMs = Math.round(beatSec * 4 * 1000);
        loopTimerRef.current = window.setTimeout(() => {
          if (!isLoopingRef.current) return;
          const res = stepForwardRef.current(undefined, false);
          loopSol = res.sol;
          loopBar = res.nextBar;
          loopNextSym = res.nextSym;
          tick();
        }, barMs);
        return;
      }

      const ev = barEvents[stepIdx];
      setActiveStep(stepIdx);
      const sounding = new Set<number>();

      if (ev.lhMidi.length > 0) {
        pianoEngine.playGrooveNotes(
          ev.lhMidi,
          ev.lhVelocity,
          Math.max(0.18, ev.lhDurationBeats * beatSec)
        );
        ev.lhMidi.forEach((m) => sounding.add(m));
      }
      if (ev.rhGraceMidi && ev.rhGraceMidi.length > 0) {
        pianoEngine.playGrooveNotes(ev.rhGraceMidi, Math.max(55, ev.rhVelocity - 14), 0.08);
        const mainId = window.setTimeout(() => {
          if (!isLoopingRef.current) return;
          pianoEngine.playGrooveNotes(
            ev.rhMidi,
            ev.rhVelocity,
            Math.max(0.18, ev.rhDurationBeats * beatSec)
          );
        }, 34);
        oneBarTimersRef.current.push(mainId);
        ev.rhMidi.forEach((m) => sounding.add(m));
      } else if (ev.rhMidi.length > 0) {
        pianoEngine.playGrooveNotes(
          ev.rhMidi,
          ev.rhVelocity,
          Math.max(0.18, ev.rhDurationBeats * beatSec)
        );
        ev.rhMidi.forEach((m) => sounding.add(m));
      }
      if (sounding.size > 0) {
        setDemoHighlightMidi(sounding);
      }

      const waitMs = getStepDurationMs(pattern, stepIdx, bpm);
      stepIdx += 1;

      if (stepIdx >= pattern.subdivision) {
        stepIdx = 0;
        loopTimerRef.current = window.setTimeout(() => {
          if (!isLoopingRef.current) return;
          const res = stepForwardRef.current(undefined, false);
          loopSol = res.sol;
          loopBar = res.nextBar;
          loopNextSym = res.nextSym;
          const upcomingSol = loopNextSym
            ? solveRockVoicing(
                loopNextSym,
                loopSol.prompt.targetMidi,
                pattern.voicingMode,
                minMidi,
                maxMidi,
                'loop-next',
                keyCenterForRoman
              )
            : null;
          barEvents = buildRockBarEvents(
            pattern,
            loopSol,
            upcomingSol,
            loopBar,
            minMidi
          );
          tick();
        }, Math.round(waitMs));
      } else {
        loopTimerRef.current = window.setTimeout(tick, Math.round(waitMs));
      }
    };

    tick();
  }, [
    stopAllPlayback,
    barCounter,
    nextChordSymbol,
    pattern,
    minMidi,
    maxMidi,
    keyCenterForRoman,
    bpm,
    useRhythmDemo,
    playBassRoot,
  ]);

  // Interactive user key toggle on the piano keyboard
  const triggerWrongFlash = useCallback((midi: number) => {
    setWrongFlashMidi((prev) => {
      const next = new Set(prev);
      next.add(midi);
      return next;
    });
    const prevTimer = wrongTimersRef.current.get(midi);
    if (prevTimer) window.clearTimeout(prevTimer);
    const timer = window.setTimeout(() => {
      setWrongFlashMidi((prev) => {
        const next = new Set(prev);
        next.delete(midi);
        return next;
      });
      wrongTimersRef.current.delete(midi);
    }, 420);
    wrongTimersRef.current.set(midi, timer);
  }, []);

  const handleToggleKey = useCallback(
    (midi: number) => {
      if (isLoopingRef.current) stopAllPlayback();
      const prompt = currentSolutionRef.current.prompt;

      setLatchedNotes((prev) => {
        const next = new Set(prev);
        if (next.has(midi)) {
          next.delete(midi);
          pianoEngine.noteOff(midi);
          return next;
        }

        pianoEngine.noteOn(midi, 94);
        const evalSingle = evaluatePlayedNotes(
          new Set([midi]),
          prompt.targetMidi,
          minMidi,
          prompt.root
        );
        if (evalSingle.wrongMidi.length > 0) {
          triggerWrongFlash(midi);
          if (blindMode) setBlindRevealed(true);
          window.setTimeout(() => pianoEngine.noteOff(midi), 320);
          return prev;
        }
        next.add(midi);
        return next;
      });
    },
    [stopAllPlayback, minMidi, blindMode, triggerWrongFlash]
  );

  // Merge local latched notes + external MIDI/keyboard notes
  const mergedActiveMidi = useMemo(() => {
    const set = new Set<number>(latchedNotes);
    externalActiveMidi.forEach((m) => set.add(m));
    return set;
  }, [latchedNotes, externalActiveMidi]);

  // Auto-advance when user completes the chord voicing on piano (when not looping)
  useEffect(() => {
    if (isLooping || mergedActiveMidi.size === 0) return;
    const prompt = currentSolution.prompt;
    const ev = evaluatePlayedNotes(
      mergedActiveMidi,
      prompt.targetMidi,
      minMidi,
      prompt.root
    );
    if (!ev.isComplete) return;

    setJustCompleted(true);
    const t = window.setTimeout(() => {
      stepForward(undefined, false);
    }, 360);
    return () => window.clearTimeout(t);
  }, [isLooping, mergedActiveMidi, currentSolution, minMidi, stepForward]);

  const showHints = !blindMode || blindRevealed;
  const prompt = currentSolution.prompt;
  const commonSet = new Set(prompt.commonMidi);
  const canGoPrev =
    history.length > 0 ||
    ((source === 'pattern-default' || source === 'presets') &&
      activeChords.length > 1);
  const stepLabels = pattern.subdivision === 16 ? STEP_LABELS_16 : STEP_LABELS_8;
  const totalVisualBars = Math.max(
    pattern.rhVisualBars?.length ?? 1,
    pattern.lhVisualBars?.length ?? 1
  );
  const currentBarInPhrase = barCounter % totalVisualBars;
  const activeRhVisual = pattern.rhVisualBars
    ? pattern.rhVisualBars[barCounter % pattern.rhVisualBars.length]
    : pattern.rhVisual;
  const activeLhVisual = pattern.lhVisualBars
    ? pattern.lhVisualBars[barCounter % pattern.lhVisualBars.length]
    : pattern.lhVisual;
  const lowLabel = Note.fromMidi(minMidi);
  const highLabel = Note.fromMidi(minMidi + 24);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-950">
      {/* Top Style Header Bar: Keyboard Style Selector + Sub-Tab (Overview / 24 Patterns Lab) */}
      <div className="compact-rock-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 border-b border-slate-900 bg-slate-950/90 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/40 text-xs font-semibold text-rose-200">
            <Disc3 className="w-3.5 h-3.5 text-rose-400" />
            <span>Rock Music 風格教室</span>
          </span>

          <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => {
                stopAllPlayback();
                setSubTab('overview');
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                subTab === 'overview'
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>風格簡介</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('lab')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                subTab === 'lab'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">24 種 Rock 節奏</span>
              <span className="sm:hidden">節奏實戰</span>
            </button>
          </div>
        </div>

        {/* Lab Quick Controls when in Rhythm Lab */}
        {subTab === 'lab' && (
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Pattern 01-24 Selector */}
            <div className="flex items-center bg-slate-900 border border-slate-700/80 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() =>
                  handleSelectPattern(
                    patternId > 1 ? patternId - 1 : ROCK_PATTERNS.length
                  )
                }
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
                aria-label="上一個節奏型"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <select
                value={patternId}
                onChange={(e) => handleSelectPattern(Number(e.target.value))}
                aria-label="選擇 Rock 節奏型"
                className="compact-select bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer max-w-[165px] sm:max-w-[230px] h-6 truncate whitespace-nowrap"
              >
                {ROCK_PATTERNS.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    className="bg-slate-900 text-slate-100"
                  >
                    {p.zhTitle}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  handleSelectPattern(
                    patternId < ROCK_PATTERNS.length ? patternId + 1 : 1
                  )
                }
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
                aria-label="下一個節奏型"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Loop Play / Stop + BPM */}
            <button
              type="button"
              onClick={() => (isLooping ? stopAllPlayback() : startLoop())}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                isLooping
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                  : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-400 text-slate-950'
              }`}
            >
              {isLooping ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>停止</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>循環播放</span>
                </>
              )}
            </button>

            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setBpm((b) => Math.max(50, b - 4))}
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
                aria-label="降低速度"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="px-1 text-[11px] font-mono text-slate-200 tabular-nums">
                {bpm}
              </span>
              <button
                type="button"
                onClick={() => setBpm((b) => Math.min(160, b + 4))}
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
                aria-label="提高速度"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: ROCK MUSIC OVERVIEW */}
      {subTab === 'overview' && (
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5">
          <div className="max-w-5xl mx-auto space-y-5 pb-8">
            {/* Hero Introduction */}
            <div className="p-5 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-rose-400">
                    Keyboard Styles · Chapter 1
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-50 mt-0.5">
                    {ROCK_INTRO.title}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('lab')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>立即進入 24 種 Rock 節奏實戰</span>
                </button>
              </div>

              <p className="text-sm text-sky-200/95 bg-sky-500/10 border border-sky-400/25 rounded-xl px-3.5 py-2.5 leading-relaxed">
                {ROCK_INTRO.zhHighlight}
              </p>

              <div className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {ROCK_INTRO.paragraphs.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </div>

            {/* 5 Sub-Styles Grid */}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                五大搖滾子風格與代表鍵盤手（Rock Sub-Styles）
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {ROCK_SUB_STYLES.map((style) => {
                  const isExpanded = expandedSubStyleId === style.id;
                  return (
                    <div
                      key={style.id}
                      className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-300 text-xs font-bold flex items-center justify-center">
                              {style.number}
                            </span>
                            <h3 className="text-base font-bold text-slate-50">
                              {style.name}
                              <span className="ml-2 text-xs font-medium text-slate-400">
                                {style.zhName}
                              </span>
                            </h3>
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-400">
                            {style.era}
                          </span>
                        </div>

                        <p className="text-xs text-slate-200 leading-relaxed">
                          {style.summary}
                        </p>

                        <p
                          className={`text-xs text-slate-400 leading-relaxed ${
                            isExpanded ? '' : 'line-clamp-3'
                          }`}
                        >
                          {style.fullText}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSubStyleId(isExpanded ? null : style.id)
                          }
                          className="text-[11px] font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                        >
                          {isExpanded ? '收合原文' : '閱讀完整英文介紹'}
                        </button>

                        {/* Notable Keyboardists */}
                        <div className="pt-1">
                          <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">
                            Notable Keyboardists
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {style.notableKeyboardists.map((kb) => (
                              <span
                                key={kb}
                                className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[11px] text-amber-200/90"
                              >
                                {kb}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Jump to Recommended Patterns */}
                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] text-slate-400">
                          推薦練習節奏：
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {style.recommendedPatternIds.map((pid) => (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => {
                                handleSelectPattern(pid);
                                setSubTab('lab');
                              }}
                              className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-[11px] font-semibold text-sky-300 transition cursor-pointer"
                            >
                              #{String(pid).padStart(2, '0')} 試聽實戰
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 15 ROCK RHYTHM PATTERNS INTERACTIVE LAB */}
      {subTab === 'lab' && (
        <>
          {/* Progression Source & Filter Strip (Pattern Default / Presets / Diatonic / Chromatic / Flashcard) */}
          <div className="compact-rock-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1 border-b border-slate-900/90 bg-slate-950/60 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[11px]">
                {(
                  [
                    { id: 'pattern-default', label: '範例進行' },
                    { id: 'presets', label: '進行庫' },
                    { id: 'diatonic-random', label: '同調隨機' },
                    { id: 'chromatic-random', label: '不限調' },
                    { id: 'flashcard', label: '閃卡' },
                  ] as { id: RockProgressionSource; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSource(item.id)}
                    className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                      source === item.id
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Preset Dropdown when source = presets */}
              {source === 'presets' && (
                <select
                  value={selectedPresetId}
                  onChange={(e) => {
                    const found = PROGRESSION_PRESETS.find(
                      (p) => p.id === e.target.value
                    );
                    if (found) {
                      setSelectedPresetId(found.id);
                      setTransposeKey(found.defaultKey);
                    }
                  }}
                  aria-label="選擇搖滾或流行和弦進行"
                  className="compact-select px-2 py-0.5 h-6 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-100 focus:outline-none cursor-pointer max-w-[170px] truncate whitespace-nowrap"
                >
                  <optgroup label="搖滾必練">
                    {PROGRESSION_PRESETS.filter((p) => p.category === 'rock').map(
                      (p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.roman})
                        </option>
                      )
                    )}
                  </optgroup>
                  <optgroup label="流行必練">
                    {PROGRESSION_PRESETS.filter((p) => p.category === 'pop').map(
                      (p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.roman})
                        </option>
                      )
                    )}
                  </optgroup>
                  <optgroup label="爵士／進階">
                    {PROGRESSION_PRESETS.filter((p) => p.category === 'jazz').map(
                      (p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.roman})
                        </option>
                      )
                    )}
                  </optgroup>
                </select>
              )}

              {/* 12-Key Transpose (for pattern-default, presets, diatonic-random) */}
              {(source === 'pattern-default' ||
                source === 'presets' ||
                source === 'diatonic-random') && (
                <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg px-2 py-0.5">
                  <span className="text-[10px] text-slate-400">調性</span>
                  <select
                    value={transposeKey}
                    onChange={(e) => setTransposeKey(e.target.value)}
                    aria-label="切換調性"
                    className="bg-transparent text-xs font-bold text-amber-300 focus:outline-none cursor-pointer"
                  >
                    {CHROMATIC_KEYS.map((k) => (
                      <option
                        key={k}
                        value={k}
                        className="bg-slate-900 text-slate-100"
                      >
                        {k}
                      </option>
                    ))}
                  </select>
                  {source === 'diatonic-random' && (
                    <select
                      value={randomScaleType}
                      onChange={(e) =>
                        setRandomScaleType(e.target.value as RandomScaleType)
                      }
                      aria-label="大調或小調"
                      className="bg-transparent text-[11px] text-slate-200 focus:outline-none cursor-pointer border-l border-slate-700 pl-1"
                    >
                      <option value="major" className="bg-slate-900">
                        大調
                      </option>
                      <option value="natural-minor" className="bg-slate-900">
                        自然小調
                      </option>
                      <option value="harmonic-minor" className="bg-slate-900">
                        和聲小調
                      </option>
                    </select>
                  )}
                </div>
              )}

              {/* Triad / 7th / Both pool selector for Random Sources */}
              {(source === 'diatonic-random' ||
                source === 'chromatic-random') && (
                <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[11px]">
                  {(
                    [
                      { id: 'triads', label: '三和弦' },
                      { id: 'sevenths', label: '七和弦' },
                      { id: 'both', label: '混合' },
                    ] as { id: RandomChordPool; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRandomPool(opt.id)}
                      className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                        randomPool === opt.id
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Demo Mode Toggle ("聽時選擇要不要作為示範") + Blind Toggle */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setUseRhythmDemo((v) => !v)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                  useRhythmDemo
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
                title="開啟時播放完整雙手 Rock 節奏示範；關閉時僅播放單純和弦 Voicing 供自行練習節奏"
              >
                <Volume2 className="w-3 h-3" />
                <span>{useRhythmDemo ? '節奏示範：開' : '僅播和弦'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBlindRevealed(false);
                  setBlindMode((v) => !v);
                }}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                  blindMode
                    ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                    : 'bg-sky-500/15 border-sky-400/50 text-sky-300'
                }`}
              >
                {blindMode ? (
                  <>
                    <EyeOff className="w-3 h-3" />
                    <span>盲測</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3" />
                    <span>提示</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Main Interactive Stage */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-3 sm:px-5 py-0.5 sm:py-1.5 gap-1 overflow-hidden">
            {/* Progression Pills (when using pattern-default or presets) */}
            {activeChords.length > 0 && (
              <div className="compact-hide-short w-full max-w-4xl flex items-center justify-center gap-1 overflow-x-auto no-scrollbar">
                {activeChords.map((c, idx) => {
                  const isCurrent = idx === progIdx;
                  const roman = activeRomans[idx];
                  return (
                    <button
                      key={`${c}-${idx}`}
                      type="button"
                      onClick={() => stepForward(idx, true)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 transition cursor-pointer flex items-center gap-1 ${
                        isCurrent
                          ? isLooping
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/60'
                            : 'bg-sky-500/20 text-sky-300 border border-sky-400/50'
                          : 'bg-slate-900/70 text-slate-500 hover:text-slate-300 border border-slate-800/80'
                      }`}
                    >
                      {roman && (
                        <span className="text-[10px] font-mono opacity-65">
                          {roman}
                        </span>
                      )}
                      <span>{c}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 3-Column Stage: Left Pattern Info | Center Chord Card | Right Next Preview */}
            <div className="w-full max-w-5xl grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-5">
              {/* Left: Pattern Feel & Hands Guide */}
              <div className="flex flex-col items-end text-right gap-1 pr-1">
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                      pattern.feel === 'swing'
                        ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                        : 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                    }`}
                  >
                    {pattern.feel === 'swing'
                      ? 'Swing 搖擺八分'
                      : pattern.subdivision === 16
                        ? '16th 十六分'
                        : 'Straight 平直'}
                  </span>
                  {prompt.voiceLeadingStats &&
                    prompt.voiceLeadingStats.totalSemitones > 0 && (
                      <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300 tabular-nums">
                        共同音 {prompt.commonMidi.length} · 移動{' '}
                        {prompt.voiceLeadingStats.totalSemitones}
                      </span>
                    )}
                </div>
                <p className="compact-hide-short hidden md:block text-[11px] text-slate-400 max-w-[270px] leading-snug">
                  {pattern.description}
                </p>
                <div className="compact-hide-short hidden lg:flex flex-col items-end text-[10px] text-slate-500 font-mono">
                  <span>RH: {pattern.rhSummary}</span>
                  <span>LH: {pattern.lhSummary}</span>
                </div>
              </div>

              {/* Center: HUGE Current Chord Card */}
              <div
                key={prompt.id}
                className={`compact-rock-card animate-chord-pop relative flex flex-col items-center justify-center px-5 sm:px-9 py-2 sm:py-3 rounded-2xl border transition-all ${
                  justCompleted
                    ? 'bg-emerald-500/12 border-emerald-400/50'
                    : 'bg-slate-900/70 border-slate-800/90'
                }`}
              >
                {justCompleted && (
                  <CheckCircle2 className="absolute -top-2.5 -right-2.5 w-5 h-5 text-emerald-400 bg-slate-950 rounded-full" />
                )}
                <div className="flex items-baseline gap-2">
                  {prompt.romanNumeral && (
                    <span className="px-1.5 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-400/35 text-xs font-mono font-semibold text-indigo-300">
                      {prompt.romanNumeral}
                    </span>
                  )}
                  <h2 className="compact-rock-title text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-50 leading-none">
                    {prompt.symbol}
                  </h2>
                </div>
                <div className="compact-stage-gap mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-slate-400 font-medium leading-tight">
                  {prompt.inversionLabel}
                </div>
                <div className="compact-stage-gap mt-0.5 sm:mt-1 flex items-center flex-wrap justify-center gap-1 min-h-[16px]">
                  {showHints ? (
                    <>
                      {prompt.targetMidi.map((m, idx) => (
                        <span
                          key={m}
                          className={`px-1.5 py-0 rounded text-[10px] sm:text-[11px] font-mono font-semibold border ${
                            commonSet.has(m)
                              ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                              : 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                          }`}
                        >
                          {prompt.targetNoteNames[idx]}
                        </span>
                      ))}
                      {currentSolution.altTriadNoteNames && (
                        <>
                          <span className="text-[10px] text-slate-500 mx-0.5">
                            ↔
                          </span>
                          {currentSolution.altTriadNoteNames.map((n, idx) => (
                            <span
                              key={`alt-${n}-${idx}`}
                              className="px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold border bg-violet-500/15 border-violet-400/40 text-violet-200"
                            >
                              {n}
                            </span>
                          ))}
                        </>
                      )}
                    </>
                  ) : (
                    <span className="text-[11px] text-slate-500 italic">
                      盲測中（彈錯自動亮燈）
                    </span>
                  )}
                </div>
              </div>

              {/* Right: Semi-transparent NEXT Chord Preview */}
              <div className="flex items-center pl-1 select-none">
                {nextChordSymbol && (
                  <div className="flex items-center gap-2 opacity-50">
                    <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">
                        Next
                      </span>
                      <span className="compact-next-title text-2xl sm:text-4xl font-bold text-slate-300 leading-none">
                        {nextChordSymbol}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Interactive 2-Hand Live Beat Timeline (RH + LH Step Grid) */}
            <div className="compact-rhythm-grid w-full max-w-4xl rounded-xl bg-slate-900/75 border border-slate-800/90 px-2.5 py-1.5">
              <div
                className="grid gap-0.5 sm:gap-1 items-center text-center"
                style={{
                  gridTemplateColumns: `30px repeat(${pattern.subdivision}, minmax(0, 1fr))`,
                }}
              >
                {/* Header Beat Row (shows current Bar X/Y for multi-bar grooves & riffs) */}
                <span className="text-[9px] font-mono text-slate-400">
                  {totalVisualBars > 1
                    ? `B${currentBarInPhrase + 1}/${totalVisualBars}`
                    : '4/4'}
                </span>
                {stepLabels.map((lbl, idx) => (
                  <span
                    key={`lbl-${idx}`}
                    className={`compact-rhythm-cell text-[10px] font-mono font-semibold rounded transition ${
                      activeStep === idx
                        ? 'bg-emerald-400 text-slate-950'
                        : idx % (pattern.subdivision / 4) === 0
                          ? 'text-slate-300'
                          : 'text-slate-600'
                    }`}
                  >
                    {lbl}
                  </span>
                ))}

                {/* RH Row */}
                <span className="text-[10px] font-mono font-bold text-sky-400">
                  RH
                </span>
                {activeRhVisual.map((sym, idx) => {
                  const isRest = sym === '·' || sym === '—' || sym === '⌒';
                  const isActive = activeStep === idx;
                  return (
                    <span
                      key={`rh-${currentBarInPhrase}-${idx}`}
                      className={`compact-rhythm-cell py-0.5 rounded text-[10px] font-mono font-bold transition ${
                        isActive
                          ? 'bg-sky-400 text-slate-950 scale-105'
                          : isRest
                            ? 'text-slate-600'
                            : sym === '>' || sym === '⚡' || sym === '▲' || sym.startsWith('♯')
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                              : 'bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {sym}
                    </span>
                  );
                })}

                {/* LH Row */}
                <span className="text-[10px] font-mono font-bold text-violet-400">
                  LH
                </span>
                {activeLhVisual.map((sym, idx) => {
                  const isRest = sym === '·' || sym === '—' || sym === '⌒';
                  const isActive = activeStep === idx;
                  return (
                    <span
                      key={`lh-${currentBarInPhrase}-${idx}`}
                      className={`compact-rhythm-cell py-0.5 rounded text-[10px] font-mono font-bold transition ${
                        isActive
                          ? 'bg-violet-400 text-slate-950 scale-105'
                          : isRest
                            ? 'text-slate-600'
                            : 'bg-violet-500/15 text-violet-300'
                      }`}
                    >
                      {sym}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2-Octave Interactive Piano Keyboard */}
          <div className="compact-rock-piano-wrap shrink-0 w-full max-w-6xl mx-auto px-2 sm:px-4 pb-2 h-[34dvh] min-h-[126px] max-h-[220px]">
            <PianoKeyboard
              minMidi={minMidi}
              activeMidi={mergedActiveMidi}
              targetMidi={prompt.targetMidi}
              targetNoteNames={prompt.targetNoteNames}
              commonMidi={prompt.commonMidi}
              movingMidi={prompt.movingMidi}
              prevMidi={
                history.length > 0
                  ? history[history.length - 1].sol.prompt.targetMidi
                  : undefined
              }
              rootChroma={Note.chroma(prompt.root)}
              showRootMarker={showRootMarker}
              demoHighlightMidi={demoHighlightMidi}
              wrongFlashMidi={wrongFlashMidi}
              fingering={prompt.fingering}
              showHints={showHints}
              showFingering={false}
              onToggleKey={handleToggleKey}
            />
          </div>

          {/* Bottom Bar for Style Lab */}
          <footer className="compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 border-t border-slate-800/80 bg-slate-950/95 overflow-x-auto no-scrollbar">
            {/* Octave Range */}
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 shrink-0 whitespace-nowrap">
              <button
                type="button"
                onClick={() => onShiftOctave(-12)}
                disabled={minMidi <= 36}
                className="compact-btn p-1.5 rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                aria-label="降低八度"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-xs font-mono text-slate-300 tabular-nums whitespace-nowrap">
                {lowLabel}–{highLabel}
              </span>
              <button
                type="button"
                onClick={() => onShiftOctave(12)}
                disabled={minMidi >= 60}
                className="compact-btn p-1.5 rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                aria-label="升高八度"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Center: Single-Bar Demo + Root Marker */}
            <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
              <button
                type="button"
                onClick={() => {
                  if (isLooping) stopAllPlayback();
                  playOneBarDemo(currentSolution, barCounter, nextChordSymbol);
                }}
                className="compact-btn flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs sm:text-sm shadow-lg shadow-sky-500/20 whitespace-nowrap transition cursor-pointer"
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>{useRhythmDemo ? '聽本小節節奏示範' : '聽本和弦示範'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleShowRootMarker}
                className={`compact-btn flex items-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                  showRootMarker
                    ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">顯根音</span>
              </button>
            </div>

            {/* Right: Prev / Next Chord */}
            <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
              <button
                type="button"
                onClick={stepBackward}
                disabled={!canGoPrev}
                className="compact-btn flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 whitespace-nowrap transition cursor-pointer disabled:opacity-35"
              >
                <SkipBack className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">上一個</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isLooping) stopAllPlayback();
                  stepForward(undefined, true);
                }}
                className="compact-btn flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 whitespace-nowrap transition cursor-pointer"
              >
                <span className="hidden sm:inline">下一個</span>
                <SkipForward className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </footer>
        </>
      )}
    </div>
  );
};
