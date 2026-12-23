import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Note } from 'tonal';
import { pianoEngine, type AudioEngineStatus } from './audio/pianoEngine';
import { metronomeEngine } from './audio/metronomeEngine';
import { BottomBar } from './components/BottomBar';
import { ChallengeSummaryModal } from './components/ChallengeSummaryModal';
import { ChordStage } from './components/ChordStage';
import { CubeDanceStudio } from './components/CubeDanceStudio';
import { ModeStrip } from './components/ModeStrip';
import { PianoKeyboard } from './components/PianoKeyboard';
import { ProgressModal } from './components/ProgressModal';
import { ReferenceStudio } from './components/ReferenceStudio';
import { RockStyleStudio } from './components/RockStyleStudio';
import { SettingsDrawer } from './components/SettingsDrawer';
import { SoundbrennerMetronome } from './components/SoundbrennerMetronome';
import { StudioHome } from './components/StudioHome';
import { TopNav } from './components/TopNav';
import { VirtualPianoStudio } from './components/VirtualPianoStudio';
import { VoiceLeadingArcs } from './components/VoiceLeadingArcs';
import { PROGRESSION_PRESETS } from './data/presets';
import {
  buildInversionVoicing,
  CHORD_QUALITIES,
  CIRCLE_OF_FIFTHS_KEYS,
  evaluatePitchClassVoicing,
  evaluatePlayedNotes,
  getChordRomanNumeral,
  parseChord,
  pickRandomChromaticChord,
  pickRandomDiatonicChord,
  progressionSupportsSeventhVoicings,
  suggestRightHandFingering,
  transposeChordSymbol,
} from './engine/theory';
import { solveSmartVoiceLeading } from './engine/voiceLeading';
import { useComputerKeyboard } from './hooks/useComputerKeyboard';
import { useMidi } from './hooks/useMidi';
import {
  getTodayDateString,
  loadPersistedState,
  normalizeAnalytics,
  savePersistedState,
  type PracticeAnalytics,
  type StudioThemeId,
} from './utils/storage';
import {
  hapticChordSuccess,
  hapticWrongNote,
  setHapticsEnabled as syncEngineHaptics,
} from './utils/haptics';
import type {
  ChordAttemptRecord,
  ChordPrompt,
  DrillConfig,
  InversionLevel,
  PracticeMode,
  ProgressionPreset,
  RandomChordPool,
  RandomScaleType,
  ReferenceSubTab,
  SavedProgression,
  StruggledChordSummary,
  VoicingStyle,
} from './types/music';

interface DrillQueueItem {
  symbol: string;
  inversion: InversionLevel;
}

interface PromptHistoryEntry {
  prompt: ChordPrompt;
  progIdx?: number;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const App: React.FC = () => {
  // Hydrate saved user preferences from localStorage once on initial load
  const initialSaved = useMemo(() => loadPersistedState(), []);

  // Core navigation, mood theme, haptics & viewport settings
  const [activeView, setActiveView] = useState<'home' | 'studio'>('home');
  const [referenceSubTab, setReferenceSubTab] =
    useState<ReferenceSubTab>('chords');
  const [inspectedChordSymbol, setInspectedChordSymbol] = useState<string | null>(
    null
  );
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  const [returnPracticeMode, setReturnPracticeMode] =
    useState<PracticeMode | null>(null);
  const [theme, setTheme] = useState<StudioThemeId>(
    initialSaved.theme ?? 'oled'
  );
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(
    initialSaved.hapticsEnabled ?? true
  );
  const [mode, setMode] = useState<PracticeMode>(
    initialSaved.mode ?? 'voice-leading'
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [metronomeOpen, setMetronomeOpen] = useState(false);
  const [metronomeRunning, setMetronomeRunning] = useState(false);
  const [metronomeBpm, setMetronomeBpm] = useState(100);
  const [minMidi, setMinMidi] = useState(initialSaved.minMidi ?? 48); // Default C3–C5 (48..72)
  const maxMidi = minMidi + 24;

  // Audio status & playback preference
  const [audioStatus, setAudioStatus] = useState<AudioEngineStatus>('idle');
  const [demoStyle, setDemoStyle] = useState<'block' | 'arpeggio'>(
    initialSaved.demoStyle ?? 'block'
  );
  const [autoPlayOnStep, setAutoPlayOnStep] = useState(
    initialSaved.autoPlayOnStep ?? true
  );
  const [playBassRoot, setPlayBassRoot] = useState(
    initialSaved.playBassRoot ?? true
  );
  const [showRootMarker, setShowRootMarker] = useState(
    initialSaved.showRootMarker ?? true
  );
  const [showVoiceArcs, setShowVoiceArcs] = useState(
    initialSaved.showVoiceArcs ?? true
  );
  const [analytics, setAnalytics] = useState<PracticeAnalytics>(() =>
    normalizeAnalytics(initialSaved.analytics)
  );

  // Input state: on-screen piano always accumulates selected keys cleanly; MIDI & keyboard use real-time hold
  const [heldNotes, setHeldNotes] = useState<Set<number>>(() => new Set());
  const [latchedNotes, setLatchedNotes] = useState<Set<number>>(() => new Set());
  const [wrongFlashMidi, setWrongFlashMidi] = useState<Set<number>>(
    () => new Set()
  );
  const wrongTimersRef = useRef<Map<number, number>>(new Map());

  // Mode A: Chord & Inversion Drill state
  const [drillConfig, setDrillConfig] = useState<DrillConfig>(
    initialSaved.drillConfig ?? {
      keyOrder: 'circle',
      selectedKeys: [...CIRCLE_OF_FIFTHS_KEYS],
      chordTypes: ['maj', 'min', 'maj7', 'm7', '7'],
      inversions: [0, 1, 2],
      blindMode: false,
    }
  );
  const drillCircleIdxRef = useRef(0);
  const [drillCompletedCount, setDrillCompletedCount] = useState(
    initialSaved.drillCompletedCount ?? 0
  );
  const [blindRevealed, setBlindRevealed] = useState(false);

  // Mode B: Smart Voice Leading state + Saved Custom Progressions
  const [selectedPreset, setSelectedPreset] = useState<ProgressionPreset>(() => {
    const found = PROGRESSION_PRESETS.find(
      (p) => p.id === initialSaved.selectedPresetId
    );
    return found ?? PROGRESSION_PRESETS[0];
  });
  const [isCustomProgression, setIsCustomProgression] = useState(
    initialSaved.isCustomProgression ?? false
  );
  const [customProgressionText, setCustomProgressionText] = useState(
    initialSaved.customProgressionText ?? 'Cmaj7 | Am7 | Dm7 | G7'
  );
  const [customChords, setCustomChords] = useState<string[]>(
    initialSaved.customChords ?? ['Cmaj7', 'Am7', 'Dm7', 'G7']
  );
  const [savedProgressions, setSavedProgressions] = useState<
    SavedProgression[]
  >(initialSaved.savedProgressions ?? []);
  const [transposeKey, setTransposeKey] = useState<string>(
    initialSaved.transposeKey ?? 'C'
  );
  const [voicingStyle, setVoicingStyle] = useState<VoicingStyle>(
    initialSaved.voicingStyle ?? 'close'
  );
  const [vlBlindMode, setVlBlindMode] = useState(
    initialSaved.vlBlindMode ?? false
  );
  const [vlLoopPlaying, setVlLoopPlaying] = useState(false);
  const [progressionIndex, setProgressionIndex] = useState(0);

  // Random Progression Modes (Same-Key Major/Minor Diatonic & Free-Key Chromatic)
  const [randomKey, setRandomKey] = useState<string>(
    initialSaved.randomKey ?? 'C'
  );
  const [randomScaleType, setRandomScaleType] = useState<RandomScaleType>(
    initialSaved.randomScaleType ?? 'major'
  );
  const [diatonicPool, setDiatonicPool] = useState<RandomChordPool>(
    initialSaved.diatonicPool ?? 'both'
  );
  const [chromaticPool, setChromaticPool] = useState<RandomChordPool>(
    initialSaved.chromaticPool ?? 'both'
  );
  const [randomBlindMode, setRandomBlindMode] = useState(
    initialSaved.randomBlindMode ?? false
  );
  const [randomNextSymbol, setRandomNextSymbol] = useState<string>('G7');

  // Back/Forward history stacks for Drill, Voice Leading, Diatonic Random, & Chromatic Random
  const [promptHistory, setPromptHistory] = useState<PromptHistoryEntry[]>([]);
  const [promptFuture, setPromptFuture] = useState<PromptHistoryEntry[]>([]);

  // Mode C: Tempo Challenge state (blind voicing selection by default!)
  const [bpm, setBpm] = useState(initialSaved.bpm ?? 80);
  const [beatsPerChord, setBeatsPerChord] = useState<2 | 4>(
    initialSaved.beatsPerChord ?? 4
  );
  const [challengeLength, setChallengeLength] = useState(
    initialSaved.challengeLength ?? 12
  );
  const [metronomeSound, setMetronomeSound] = useState(
    initialSaved.metronomeSound ?? true
  );
  const [challengeShowHints, setChallengeShowHints] = useState(
    initialSaved.challengeShowHints ?? false
  );
  const [bestStreakAllTime, setBestStreakAllTime] = useState(
    initialSaved.bestStreakAllTime ?? 0
  );
  const [challengePrevMidi, setChallengePrevMidi] = useState<number[]>([]);
  const challengeLastPlayedMidiRef = useRef<number[] | null>(null);
  const [challengeSource, setChallengeSource] = useState<
    'progression' | 'drill' | 'missed'
  >('progression');
  const [challengeActive, setChallengeActive] = useState(false);
  const [challengeBeat, setChallengeBeat] = useState(0);
  const [challengeIndex, setChallengeIndex] = useState(0);
  const [challengeSequence, setChallengeSequence] = useState<string[]>([]);
  const [challengeHitCurrent, setChallengeHitCurrent] = useState(false);
  const [challengeRecords, setChallengeRecords] = useState<ChordAttemptRecord[]>(
    []
  );
  const [challengeStreak, setChallengeStreak] = useState(0);
  const [challengeBestStreak, setChallengeBestStreak] = useState(0);
  const [summaryOpen, setSummaryOpen] = useState(false);

  // Active Prompt & Next Preview
  const [justCompleted, setJustCompleted] = useState(false);
  const advancingRef = useRef(false);
  const promptCounterRef = useRef(0);
  const nextPromptId = () => `prompt-${++promptCounterRef.current}`;

  // Refs for challenge interval accuracy
  const challengeStartMsRef = useRef<number>(performance.now());
  const challengeHitRef = useRef<boolean>(false);
  const challengeMistakesRef = useRef<number>(0);
  const challengeIndexRef = useRef<number>(0);
  const challengeBeatRef = useRef<number>(0);
  const challengeSeqRef = useRef<string[]>([]);
  const currentPromptRef = useRef<ChordPrompt | null>(null);

  // Subscribe to piano engine & Soundbrenner metronome status
  useEffect(() => {
    const unsubAudio = pianoEngine.subscribe(setAudioStatus);
    const unsubMetro = metronomeEngine.subscribeState((ms) => {
      setMetronomeRunning(ms.running);
      setMetronomeBpm(ms.bpm);
    });
    return () => {
      unsubAudio();
      unsubMetro();
    };
  }, []);

  // Sync theme attribute on <html> & browser meta theme-color + haptics engine
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'ivory' ? '#f3efe6' : theme === 'morandi' ? '#111419' : '#000000'
      );
    }
  }, [theme]);

  useEffect(() => {
    syncEngineHaptics(hapticsEnabled);
  }, [hapticsEnabled]);

  // Persist all user preferences & saved progressions automatically to localStorage
  useEffect(() => {
    savePersistedState({
      mode,
      theme,
      hapticsEnabled,
      minMidi,
      demoStyle,
      autoPlayOnStep,
      playBassRoot,
      showRootMarker,
      showVoiceArcs,
      drillConfig,
      drillCompletedCount,
      selectedPresetId: selectedPreset.id,
      isCustomProgression,
      customProgressionText,
      customChords,
      transposeKey,
      voicingStyle,
      vlBlindMode,
      savedProgressions,
      randomKey,
      randomScaleType,
      diatonicPool,
      chromaticPool,
      randomBlindMode,
      bpm,
      beatsPerChord,
      challengeLength,
      metronomeSound,
      challengeShowHints,
      bestStreakAllTime,
      analytics,
    });
  }, [
    mode,
    theme,
    hapticsEnabled,
    minMidi,
    demoStyle,
    autoPlayOnStep,
    playBassRoot,
    showRootMarker,
    showVoiceArcs,
    drillConfig,
    drillCompletedCount,
    selectedPreset.id,
    isCustomProgression,
    customProgressionText,
    customChords,
    transposeKey,
    voicingStyle,
    vlBlindMode,
    savedProgressions,
    randomKey,
    randomScaleType,
    diatonicPool,
    chromaticPool,
    randomBlindMode,
    bpm,
    beatsPerChord,
    challengeLength,
    metronomeSound,
    challengeShowHints,
    bestStreakAllTime,
    analytics,
  ]);

  // Track daily practice count & 12-key Circle-of-Fifths mastery
  const recordCompletedChord = useCallback((rootNote: string) => {
    const chroma = Note.chroma(rootNote);
    const canonicalKey =
      chroma !== undefined
        ? CIRCLE_OF_FIFTHS_KEYS.find((k) => Note.chroma(k) === chroma)
        : undefined;
    const today = getTodayDateString();
    setAnalytics((prev) => {
      const sameDay = prev.todayDate === today;
      const nextKeyCounts = { ...prev.keyCounts };
      if (canonicalKey) {
        nextKeyCounts[canonicalKey] = (nextKeyCounts[canonicalKey] ?? 0) + 1;
      }
      return {
        todayDate: today,
        todayCount: sameDay ? prev.todayCount + 1 : 1,
        totalCompleted: prev.totalCompleted + 1,
        keyCounts: nextKeyCounts,
      };
    });
  }, []);

  // Transposed active progression chords for Mode B (and Mode C when source='progression')
  const activeProgressionChords = useMemo(() => {
    const baseChords = isCustomProgression ? customChords : selectedPreset.chords;
    const baseKey = isCustomProgression ? 'C' : selectedPreset.defaultKey;
    return baseChords.map((sym) =>
      transposeChordSymbol(sym, baseKey, transposeKey)
    );
  }, [isCustomProgression, customChords, selectedPreset, transposeKey]);

  // Roman numerals for the active progression relative to transposeKey
  const activeProgressionRomans = useMemo(
    () =>
      activeProgressionChords.map((sym) =>
        getChordRomanNumeral(sym, transposeKey)
      ),
    [activeProgressionChords, transposeKey]
  );

  // Whether the current mode & chord pool supports 7th-chord voicings (Shell, 3-7, Rootless, Drop 2)
  const supportsSeventhVoicings = useMemo(() => {
    if (mode === 'voice-leading') {
      return progressionSupportsSeventhVoicings(activeProgressionChords);
    }
    if (mode === 'diatonic-random') {
      return diatonicPool !== 'triads';
    }
    if (mode === 'chromatic-random') {
      return chromaticPool !== 'triads';
    }
    if (mode === 'challenge') {
      if (challengeSource === 'progression') {
        return progressionSupportsSeventhVoicings(activeProgressionChords);
      }
      return true;
    }
    return false;
  }, [
    mode,
    activeProgressionChords,
    diatonicPool,
    chromaticPool,
    challengeSource,
  ]);

  // Automatically fall back to Close Voicing when switching to a pure triad progression/pool
  useEffect(() => {
    if (
      (mode === 'voice-leading' ||
        mode === 'diatonic-random' ||
        mode === 'chromatic-random') &&
      !supportsSeventhVoicings &&
      voicingStyle !== 'close'
    ) {
      setVoicingStyle('close');
    }
  }, [mode, supportsSeventhVoicings, voicingStyle]);

  // Helper: create a Mode A drill queue item
  const generateDrillItem = useCallback(
    (config: DrillConfig): DrillQueueItem => {
      let rootKey: string;
      if (config.keyOrder === 'circle') {
        rootKey =
          CIRCLE_OF_FIFTHS_KEYS[
            drillCircleIdxRef.current % CIRCLE_OF_FIFTHS_KEYS.length
          ];
        drillCircleIdxRef.current += 1;
      } else if (config.keyOrder === 'selected' && config.selectedKeys.length > 0) {
        rootKey = pickRandom(config.selectedKeys);
      } else {
        rootKey = pickRandom(CIRCLE_OF_FIFTHS_KEYS);
      }

      const qualityId = pickRandom(config.chordTypes);
      const qualityMeta =
        CHORD_QUALITIES.find((q) => q.id === qualityId) ?? CHORD_QUALITIES[0];
      const symbol = `${rootKey}${qualityMeta.suffix}`;
      const inversion = pickRandom(config.inversions);

      return { symbol, inversion };
    },
    []
  );

  // Build ChordPrompt for Mode A
  const buildDrillPrompt = useCallback(
    (item: DrillQueueItem, prevMidi: number[] | null): ChordPrompt => {
      const built = buildInversionVoicing(
        item.symbol,
        item.inversion,
        minMidi,
        maxMidi
      );
      const parsed = parseChord(item.symbol);
      const prevSet = new Set(prevMidi ?? []);
      const commonMidi = built.midi.filter((m) => prevSet.has(m));
      const movingMidi = built.midi.filter((m) => !prevSet.has(m));

      return {
        id: nextPromptId(),
        symbol: item.symbol,
        root: parsed.tonic || 'C',
        inversionLabel: built.inversionLabel,
        targetMidi: built.midi,
        targetNoteNames: built.noteNames,
        commonMidi,
        movingMidi,
        fingering: suggestRightHandFingering(built.midi),
      };
    },
    [minMidi, maxMidi]
  );

  // Drill queue (current + next preview)
  const [drillNextItem, setDrillNextItem] = useState<DrillQueueItem>(() =>
    generateDrillItem(drillConfig)
  );

  const [currentPrompt, setCurrentPrompt] = useState<ChordPrompt>(() =>
    solveSmartVoiceLeading(
      PROGRESSION_PRESETS[0].chords[0],
      null,
      'close',
      48,
      72,
      'prompt-init'
    )
  );
  currentPromptRef.current = currentPrompt;

  // Compute Next Chord Symbol for right-hand preview
  const nextSymbol = useMemo(() => {
    if (promptFuture.length > 0 && mode !== 'challenge') {
      return promptFuture[promptFuture.length - 1].prompt.symbol;
    }
    if (mode === 'drill') {
      return drillNextItem.symbol;
    }
    if (mode === 'voice-leading') {
      if (activeProgressionChords.length === 0) return null;
      return activeProgressionChords[
        (progressionIndex + 1) % activeProgressionChords.length
      ];
    }
    if (mode === 'diatonic-random' || mode === 'chromatic-random') {
      return randomNextSymbol;
    }
    // Mode C
    if (challengeSequence.length > 0 && challengeActive) {
      const nextIdx = challengeIndex + 1;
      return nextIdx < challengeSequence.length
        ? challengeSequence[nextIdx]
        : null;
    }
    if (activeProgressionChords.length > 1) {
      return activeProgressionChords[1];
    }
    return null;
  }, [
    promptFuture,
    mode,
    drillNextItem,
    activeProgressionChords,
    progressionIndex,
    randomNextSymbol,
    challengeSequence,
    challengeActive,
    challengeIndex,
  ]);

  // Reset / Recompute prompt when mode, settings, voicing style, or range changes
  useEffect(() => {
    setLatchedNotes(new Set());
    setBlindRevealed(false);
    setJustCompleted(false);
    setPromptHistory([]);
    setPromptFuture([]);
    advancingRef.current = false;

    if (mode === 'drill') {
      drillCircleIdxRef.current = 0;
      const first = generateDrillItem(drillConfig);
      const second = generateDrillItem(drillConfig);
      setDrillNextItem(second);
      setCurrentPrompt(buildDrillPrompt(first, null));
    } else if (mode === 'voice-leading') {
      setProgressionIndex(0);
      setVlLoopPlaying(false);
      const firstSymbol = activeProgressionChords[0] ?? 'C';
      setCurrentPrompt(
        solveSmartVoiceLeading(
          firstSymbol,
          null,
          voicingStyle,
          minMidi,
          maxMidi,
          nextPromptId(),
          transposeKey
        )
      );
    } else if (mode === 'diatonic-random') {
      const firstSym = pickRandomDiatonicChord(
        randomKey,
        diatonicPool,
        null,
        randomScaleType
      );
      const secondSym = pickRandomDiatonicChord(
        randomKey,
        diatonicPool,
        firstSym,
        randomScaleType
      );
      setRandomNextSymbol(secondSym);
      setCurrentPrompt(
        solveSmartVoiceLeading(
          firstSym,
          null,
          voicingStyle,
          minMidi,
          maxMidi,
          nextPromptId(),
          randomKey
        )
      );
    } else if (mode === 'chromatic-random') {
      const firstSym = pickRandomChromaticChord(chromaticPool, null);
      const secondSym = pickRandomChromaticChord(chromaticPool, firstSym);
      setRandomNextSymbol(secondSym);
      setCurrentPrompt(
        solveSmartVoiceLeading(
          firstSym,
          null,
          voicingStyle,
          minMidi,
          maxMidi,
          nextPromptId()
        )
      );
    } else if (mode === 'challenge') {
      if (!challengeActive) {
        const previewSym = activeProgressionChords[0] ?? 'Cmaj7';
        setCurrentPrompt(
          solveSmartVoiceLeading(
            previewSym,
            null,
            voicingStyle,
            minMidi,
            maxMidi,
            nextPromptId(),
            transposeKey
          )
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    mode,
    drillConfig,
    activeProgressionChords,
    voicingStyle,
    randomKey,
    randomScaleType,
    diatonicPool,
    chromaticPool,
    minMidi,
    maxMidi,
  ]);

  // Combined active pressed MIDI set
  const activeMidi = useMemo(() => {
    const merged = new Set<number>(heldNotes);
    latchedNotes.forEach((m) => merged.add(m));
    return merged;
  }, [heldNotes, latchedNotes]);

  // Flash wrong note gently for 420ms + subtle physical haptic feedback
  const triggerWrongFlash = useCallback((midi: number) => {
    hapticWrongNote();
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

  // Whether current prompt allows any valid inversion (opening chord of blind Tempo Challenge)
  const isOpeningFreeVoicing =
    mode === 'challenge' &&
    challengeActive &&
    !challengeShowHints &&
    challengeIndex === 0;

  // Unified Note On / Off handlers
  const handleNoteOn = useCallback(
    (midi: number, velocity = 96) => {
      pianoEngine.noteOn(midi, velocity);
      setHeldNotes((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });

      const prompt = currentPromptRef.current;
      if (prompt) {
        const evalSingle = isOpeningFreeVoicing
          ? evaluatePitchClassVoicing(
              new Set([midi]),
              prompt.targetMidi,
              minMidi,
              prompt.root
            )
          : evaluatePlayedNotes(
              new Set([midi]),
              prompt.targetMidi,
              minMidi,
              prompt.root
            );
        if (evalSingle.wrongMidi.length > 0) {
          triggerWrongFlash(midi);
          challengeMistakesRef.current += 1;
          if (
            (mode === 'drill' && drillConfig.blindMode) ||
            (mode === 'voice-leading' && vlBlindMode) ||
            ((mode === 'diatonic-random' || mode === 'chromatic-random') &&
              randomBlindMode)
          ) {
            setBlindRevealed(true);
          }
        }
      }
    },
    [
      minMidi,
      mode,
      drillConfig.blindMode,
      vlBlindMode,
      randomBlindMode,
      isOpeningFreeVoicing,
      triggerWrongFlash,
    ]
  );

  const handleNoteOff = useCallback((midi: number) => {
    pianoEngine.noteOff(midi);
    setHeldNotes((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  const handleToggleLatchNote = useCallback(
    (midi: number) => {
      const prompt = currentPromptRef.current;

      setLatchedNotes((prev) => {
        const next = new Set(prev);
        if (next.has(midi)) {
          next.delete(midi);
          pianoEngine.noteOff(midi);
          return next;
        }

        pianoEngine.noteOn(midi, 94);

        // If this note is wrong for the current chord, flash red without sticking it latched
        if (prompt) {
          const evalSingle = isOpeningFreeVoicing
            ? evaluatePitchClassVoicing(
                new Set([midi]),
                prompt.targetMidi,
                minMidi,
                prompt.root
              )
            : evaluatePlayedNotes(
                new Set([midi]),
                prompt.targetMidi,
                minMidi,
                prompt.root
              );
          if (evalSingle.wrongMidi.length > 0) {
            triggerWrongFlash(midi);
            challengeMistakesRef.current += 1;
            if (
              (mode === 'drill' && drillConfig.blindMode) ||
              (mode === 'voice-leading' && vlBlindMode) ||
              ((mode === 'diatonic-random' || mode === 'chromatic-random') &&
                randomBlindMode)
            ) {
              setBlindRevealed(true);
            }
            window.setTimeout(() => pianoEngine.noteOff(midi), 320);
            return prev;
          }
        }

        next.add(midi);
        return next;
      });
    },
    [
      minMidi,
      mode,
      drillConfig.blindMode,
      vlBlindMode,
      randomBlindMode,
      isOpeningFreeVoicing,
      triggerWrongFlash,
    ]
  );

  // Helper: compute a warm bass root MIDI pitch below the target voicing when `playBassRoot` is enabled
  const getBassMidiForPrompt = useCallback(
    (prompt: ChordPrompt): number | undefined => {
      if (!playBassRoot) return undefined;
      const ch = Note.chroma(prompt.root);
      if (ch === undefined) return undefined;
      const lowestTarget = prompt.targetMidi[0] ?? minMidi;
      let bass = 36 + ch; // C2–B2 resonant bass register
      while (bass >= lowestTarget && bass - 12 >= 28) {
        bass -= 12;
      }
      return bass < lowestTarget ? bass : undefined;
    },
    [playBassRoot, minMidi]
  );

  // Return to previous chord (for Drill, Voice Leading, Diatonic Random, & Chromatic Random)
  const handlePrevChord = useCallback(() => {
    if (mode === 'challenge') return;
    pianoEngine.sharpCut();
    setLatchedNotes(new Set());
    setBlindRevealed(false);
    setJustCompleted(false);
    advancingRef.current = false;

    const currentSnapshot = currentPromptRef.current;

    if (promptHistory.length > 0) {
      const prevEntry = promptHistory[promptHistory.length - 1];
      setPromptHistory((hist) => hist.slice(0, -1));
      if (currentSnapshot) {
        setPromptFuture((fut) => [
          ...fut,
          { prompt: currentSnapshot, progIdx: progressionIndex },
        ]);
      }
      setCurrentPrompt(prevEntry.prompt);
      if (mode === 'voice-leading' && prevEntry.progIdx !== undefined) {
        setProgressionIndex(prevEntry.progIdx);
      }
      if (autoPlayOnStep) {
        pianoEngine.playChordDemo(
          prevEntry.prompt.targetMidi,
          demoStyle,
          getBassMidiForPrompt(prevEntry.prompt)
        );
      }
      return;
    }

    // In preset Voice Leading mode, allow cycling backward to the last chord even at index 0
    if (mode === 'voice-leading' && activeProgressionChords.length > 1) {
      const len = activeProgressionChords.length;
      const prevIdx = (progressionIndex - 1 + len) % len;
      setProgressionIndex(prevIdx);
      const prevSym = activeProgressionChords[prevIdx];
      const nextPrompt = solveSmartVoiceLeading(
        prevSym,
        currentSnapshot?.targetMidi ?? null,
        voicingStyle,
        minMidi,
        maxMidi,
        nextPromptId(),
        transposeKey
      );
      setCurrentPrompt(nextPrompt);
      if (autoPlayOnStep) {
        pianoEngine.playChordDemo(
          nextPrompt.targetMidi,
          demoStyle,
          getBassMidiForPrompt(nextPrompt)
        );
      }
    }
  }, [
    mode,
    promptHistory,
    progressionIndex,
    activeProgressionChords,
    voicingStyle,
    minMidi,
    maxMidi,
    transposeKey,
    autoPlayOnStep,
    demoStyle,
    getBassMidiForPrompt,
  ]);

  // Advance to next chord for Drill, Voice Leading, Diatonic Random, & Chromatic Random
  const advancePracticeChord = useCallback(
    (targetProgIdx?: number, playMode: 'none' | 'if-auto' | 'force' = 'none') => {
      const shouldPlay =
        playMode === 'force' || (playMode === 'if-auto' && autoPlayOnStep);
      if (playMode !== 'none') {
        pianoEngine.sharpCut();
      }
      setLatchedNotes(new Set());
      setBlindRevealed(false);
      setJustCompleted(false);
      advancingRef.current = false;

      const currentSnapshot = currentPromptRef.current;
      const prevMidi = currentSnapshot?.targetMidi ?? null;

      if (currentSnapshot && mode !== 'challenge') {
        setPromptHistory((hist) => [
          ...hist.slice(-59),
          { prompt: currentSnapshot, progIdx: progressionIndex },
        ]);
      }

      // If stepping forward after going back, restore exact future chord seamlessly
      if (targetProgIdx === undefined && promptFuture.length > 0) {
        const nextEntry = promptFuture[promptFuture.length - 1];
        setPromptFuture((fut) => fut.slice(0, -1));
        setCurrentPrompt(nextEntry.prompt);
        if (mode === 'voice-leading' && nextEntry.progIdx !== undefined) {
          setProgressionIndex(nextEntry.progIdx);
        }
        if (shouldPlay) {
          pianoEngine.playChordDemo(
            nextEntry.prompt.targetMidi,
            demoStyle,
            getBassMidiForPrompt(nextEntry.prompt)
          );
        }
        return;
      }

      setPromptFuture([]);

      if (mode === 'drill') {
        const upcoming = drillNextItem;
        const afterNext = generateDrillItem(drillConfig);
        setDrillNextItem(afterNext);
        const nextPrompt = buildDrillPrompt(upcoming, prevMidi);
        setCurrentPrompt(nextPrompt);
        if (shouldPlay) {
          pianoEngine.playChordDemo(
            nextPrompt.targetMidi,
            demoStyle,
            getBassMidiForPrompt(nextPrompt)
          );
        }
        return;
      }

      if (mode === 'voice-leading') {
        const len = activeProgressionChords.length;
        if (len === 0) return;
        const nextIdx =
          targetProgIdx !== undefined
            ? targetProgIdx % len
            : (progressionIndex + 1) % len;
        setProgressionIndex(nextIdx);
        const nextSym = activeProgressionChords[nextIdx];
        const nextPrompt = solveSmartVoiceLeading(
          nextSym,
          prevMidi,
          voicingStyle,
          minMidi,
          maxMidi,
          nextPromptId(),
          transposeKey
        );
        setCurrentPrompt(nextPrompt);
        if (shouldPlay) {
          pianoEngine.playChordDemo(
            nextPrompt.targetMidi,
            demoStyle,
            getBassMidiForPrompt(nextPrompt)
          );
        }
        return;
      }

      if (mode === 'diatonic-random') {
        const currentNext = randomNextSymbol;
        const following = pickRandomDiatonicChord(
          randomKey,
          diatonicPool,
          currentNext,
          randomScaleType
        );
        setRandomNextSymbol(following);
        const nextPrompt = solveSmartVoiceLeading(
          currentNext,
          prevMidi,
          voicingStyle,
          minMidi,
          maxMidi,
          nextPromptId(),
          randomKey
        );
        setCurrentPrompt(nextPrompt);
        if (shouldPlay) {
          pianoEngine.playChordDemo(
            nextPrompt.targetMidi,
            demoStyle,
            getBassMidiForPrompt(nextPrompt)
          );
        }
        return;
      }

      if (mode === 'chromatic-random') {
        const currentNext = randomNextSymbol;
        const following = pickRandomChromaticChord(chromaticPool, currentNext);
        setRandomNextSymbol(following);
        const nextPrompt = solveSmartVoiceLeading(
          currentNext,
          prevMidi,
          voicingStyle,
          minMidi,
          maxMidi,
          nextPromptId()
        );
        setCurrentPrompt(nextPrompt);
        if (shouldPlay) {
          pianoEngine.playChordDemo(
            nextPrompt.targetMidi,
            demoStyle,
            getBassMidiForPrompt(nextPrompt)
          );
        }
      }
    },
    [
      mode,
      promptFuture,
      drillNextItem,
      drillConfig,
      generateDrillItem,
      buildDrillPrompt,
      activeProgressionChords,
      progressionIndex,
      transposeKey,
      randomNextSymbol,
      randomKey,
      randomScaleType,
      diatonicPool,
      chromaticPool,
      voicingStyle,
      minMidi,
      maxMidi,
      autoPlayOnStep,
      demoStyle,
      getBassMidiForPrompt,
    ]
  );

  // Current live evaluation for progress dots & completion detection
  const currentEvaluation = useMemo(() => {
    if (isOpeningFreeVoicing) {
      return evaluatePitchClassVoicing(
        activeMidi,
        currentPrompt.targetMidi,
        minMidi,
        currentPrompt.root
      );
    }
    return evaluatePlayedNotes(
      activeMidi,
      currentPrompt.targetMidi,
      minMidi,
      currentPrompt.root
    );
  }, [activeMidi, currentPrompt, minMidi, isOpeningFreeVoicing]);

  // Evaluate chord completion whenever activeMidi changes
  useEffect(() => {
    if (advancingRef.current) return;
    if (activeMidi.size === 0) return;

    if (!currentEvaluation.isComplete) return;

    // Mode C: Tempo Challenge hit handling
    if (mode === 'challenge') {
      if (challengeActive && !challengeHitRef.current) {
        const reactionMs = Math.max(
          50,
          Math.round(performance.now() - challengeStartMsRef.current)
        );
        challengeHitRef.current = true;
        setChallengeHitCurrent(true);
        // Save the learner's actual played hand position so the next chord's Voice Leading connects from it!
        const playedSorted = [...currentEvaluation.correctMidi].sort(
          (a, b) => a - b
        );
        challengeLastPlayedMidiRef.current =
          playedSorted.length > 0 ? playedSorted : currentPrompt.targetMidi;
        setLatchedNotes(new Set());

        setChallengeRecords((prev) => [
          ...prev,
          {
            symbol: currentPrompt.symbol,
            inversionLabel: currentPrompt.inversionLabel,
            hit: true,
            reactionMs,
            mistakes: challengeMistakesRef.current,
          },
        ]);
        setChallengeStreak((prev) => {
          const next = prev + 1;
          setChallengeBestStreak((best) => Math.max(best, next));
          setBestStreakAllTime((best) => Math.max(best, next));
          return next;
        });
        recordCompletedChord(currentPrompt.root);
        hapticChordSuccess();
      }
      return;
    }

    // Mode A & Mode B completion -> crisp feedback pulse & smooth advance
    advancingRef.current = true;
    setJustCompleted(true);
    hapticChordSuccess();
    recordCompletedChord(currentPrompt.root);
    if (mode === 'drill') {
      setDrillCompletedCount((c) => c + 1);
    }

    const timer = window.setTimeout(() => {
      advancePracticeChord();
    }, 360);

    return () => window.clearTimeout(timer);
  }, [
    activeMidi,
    currentEvaluation,
    currentPrompt,
    mode,
    challengeActive,
    advancePracticeChord,
    recordCompletedChord,
  ]);

  // Start a Tempo Challenge round (with optional custom missed-chord list)
  const startChallenge = useCallback(
    (
      overrideSource?: 'progression' | 'drill' | 'missed',
      missedSymbols?: string[]
    ) => {
      const src = overrideSource ?? challengeSource;
      const total =
        src === 'missed' && missedSymbols && missedSymbols.length > 0
          ? Math.max(6, missedSymbols.length * 3)
          : challengeLength;

      const seq: string[] = [];
      if (src === 'missed' && missedSymbols && missedSymbols.length > 0) {
        for (let i = 0; i < total; i++) {
          seq.push(missedSymbols[i % missedSymbols.length]);
        }
      } else if (src === 'progression' && activeProgressionChords.length > 0) {
        for (let i = 0; i < total; i++) {
          seq.push(activeProgressionChords[i % activeProgressionChords.length]);
        }
      } else {
        for (let i = 0; i < total; i++) {
          const item = generateDrillItem(drillConfig);
          seq.push(item.symbol);
        }
      }

      challengeSeqRef.current = seq;
      challengeIndexRef.current = 0;
      challengeBeatRef.current = 0;
      challengeHitRef.current = false;
      challengeMistakesRef.current = 0;
      challengeLastPlayedMidiRef.current = null;
      challengeStartMsRef.current = performance.now();

      setChallengeSource(src);
      setChallengeSequence(seq);
      setChallengeIndex(0);
      setChallengeBeat(0);
      setChallengeHitCurrent(false);
      setChallengePrevMidi([]);
      setChallengeRecords([]);
      setChallengeStreak(0);
      setChallengeBestStreak(0);
      setSummaryOpen(false);
      setLatchedNotes(new Set());

      const firstPrompt = solveSmartVoiceLeading(
        seq[0],
        null,
        voicingStyle,
        minMidi,
        maxMidi,
        nextPromptId()
      );
      setCurrentPrompt(firstPrompt);
      setChallengeActive(true);

      if (metronomeSound) {
        pianoEngine.playMetronomeClick(true);
      }
    },
    [
      challengeSource,
      challengeLength,
      activeProgressionChords,
      generateDrillItem,
      drillConfig,
      voicingStyle,
      minMidi,
      maxMidi,
      metronomeSound,
    ]
  );

  const stopChallenge = useCallback(() => {
    setChallengeActive(false);
    setChallengeBeat(0);
    setChallengeHitCurrent(false);
    setChallengePrevMidi([]);
  }, []);

  // Metronome scheduler for Mode C
  useEffect(() => {
    if (!challengeActive || mode !== 'challenge') return;

    const beatDurationMs = Math.round((60 / bpm) * 1000);
    const barDurationMs = beatDurationMs * beatsPerChord;

    const interval = window.setInterval(() => {
      const nextBeat = (challengeBeatRef.current + 1) % beatsPerChord;

      if (nextBeat === 0) {
        // End of bar: check if learner missed the chord
        const finishedPrompt = currentPromptRef.current;
        if (!challengeHitRef.current && finishedPrompt) {
          setChallengeRecords((prev) => [
            ...prev,
            {
              symbol: finishedPrompt.symbol,
              inversionLabel: finishedPrompt.inversionLabel,
              hit: false,
              reactionMs: barDurationMs,
              mistakes: challengeMistakesRef.current,
            },
          ]);
          setChallengeStreak(0);
        }

        const nextIdx = challengeIndexRef.current + 1;
        if (nextIdx >= challengeSeqRef.current.length) {
          // Challenge complete!
          setChallengeActive(false);
          setSummaryOpen(true);
          return;
        }

        // Advance to next chord in sequence with Smart Voice Leading
        challengeIndexRef.current = nextIdx;
        challengeBeatRef.current = 0;
        challengeHitRef.current = false;
        challengeMistakesRef.current = 0;
        challengeStartMsRef.current = performance.now();

        setChallengeIndex(nextIdx);
        setChallengeBeat(0);
        setChallengeHitCurrent(false);
        setLatchedNotes(new Set());

        const nextSym = challengeSeqRef.current[nextIdx];
        const prevMidi =
          challengeLastPlayedMidiRef.current ??
          finishedPrompt?.targetMidi ??
          null;
        challengeLastPlayedMidiRef.current = null;
        setChallengePrevMidi(prevMidi ?? []);
        setCurrentPrompt(
          solveSmartVoiceLeading(
            nextSym,
            prevMidi,
            voicingStyle,
            minMidi,
            maxMidi,
            nextPromptId()
          )
        );

        if (metronomeSound) {
          pianoEngine.playMetronomeClick(true);
        }
      } else {
        challengeBeatRef.current = nextBeat;
        setChallengeBeat(nextBeat);
        if (metronomeSound) {
          pianoEngine.playMetronomeClick(false);
        }
      }
    }, beatDurationMs);

    return () => window.clearInterval(interval);
  }, [
    challengeActive,
    mode,
    bpm,
    beatsPerChord,
    metronomeSound,
    voicingStyle,
    minMidi,
    maxMidi,
  ]);

  const advancePracticeChordRef = useRef(advancePracticeChord);
  advancePracticeChordRef.current = advancePracticeChord;

  // Loop playback scheduler for Voice Leading mode (audition entire progression smoothly by BPM)
  useEffect(() => {
    if (!vlLoopPlaying || mode !== 'voice-leading') return;
    if (activeProgressionChords.length === 0) return;

    // Play current chord immediately on loop start
    if (currentPromptRef.current) {
      pianoEngine.playChordDemo(
        currentPromptRef.current.targetMidi,
        demoStyle,
        getBassMidiForPrompt(currentPromptRef.current)
      );
    }

    const stepMs = Math.round((60 / bpm) * 1000 * 2);
    const intervalId = window.setInterval(() => {
      advancePracticeChordRef.current(undefined, 'force');
    }, stepMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [
    vlLoopPlaying,
    mode,
    bpm,
    demoStyle,
    activeProgressionChords.length,
    getBassMidiForPrompt,
  ]);

  // Stop challenge & loop cleanly if user switches mode
  const handleModeChange = (nextMode: PracticeMode) => {
    if (challengeActive) stopChallenge();
    if (vlLoopPlaying) {
      setVlLoopPlaying(false);
      pianoEngine.stopDemo();
    }
    setMode(nextMode);
  };

  const handleOpenStudio = (
    targetMode: PracticeMode,
    refSubTab?: ReferenceSubTab
  ) => {
    handleModeChange(targetMode);
    if (refSubTab) {
      setReferenceSubTab(refSubTab);
    }
    if (targetMode !== 'reference') {
      setReturnPracticeMode(null);
    }
    setActiveView('studio');
  };

  const handleInspectChordFromPractice = (symbol: string) => {
    setReturnPracticeMode(mode);
    setInspectedChordSymbol(symbol);
    setReferenceSubTab('chords');
    handleModeChange('reference');
    setActiveView('studio');
  };

  const handleInspectKeyFromPractice = () => {
    const activeKey =
      mode === 'diatonic-random'
        ? randomKey
        : mode === 'voice-leading'
          ? transposeKey
          : currentPrompt.root;
    setReturnPracticeMode(mode);
    setInspectedKey(activeKey);
    setReferenceSubTab('circle');
    handleModeChange('reference');
    setActiveView('studio');
  };

  const handleCycleTheme = () => {
    const order: StudioThemeId[] = ['oled', 'morandi', 'ivory'];
    setTheme((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  };

  const handleGoHome = () => {
    if (challengeActive) stopChallenge();
    if (vlLoopPlaying) {
      setVlLoopPlaying(false);
      pianoEngine.stopDemo();
    }
    pianoEngine.sharpCut();
    setReturnPracticeMode(null);
    setActiveView('home');
  };

  // Play Voicing Demo handler
  const handlePlayDemo = useCallback(
    (styleOverride?: 'block' | 'arpeggio') => {
      const prompt = currentPromptRef.current;
      if (!prompt) return;
      pianoEngine.playChordDemo(
        prompt.targetMidi,
        styleOverride ?? demoStyle,
        getBassMidiForPrompt(prompt)
      );
    },
    [demoStyle, getBassMidiForPrompt]
  );

  // Connect Web MIDI & Computer Keyboard inputs
  const midiState = useMidi({
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
  });

  const handleSkipChord = useCallback(() => {
    if (mode === 'challenge') return;
    advancePracticeChord(undefined, 'if-auto');
  }, [mode, advancePracticeChord]);

  useComputerKeyboard({
    minMidi,
    onNoteOn: (m) => handleNoteOn(m, 92),
    onNoteOff: handleNoteOff,
    onPlayDemo: () => handlePlayDemo(),
    onPrevChord: handlePrevChord,
    onNextChord: handleSkipChord,
    enabled:
      activeView === 'studio' &&
      !settingsOpen &&
      !summaryOpen &&
      !progressOpen &&
      !metronomeOpen &&
      mode !== 'styles' &&
      mode !== 'cube-dance' &&
      mode !== 'reference' &&
      mode !== 'virtual-piano',
  });

  // Challenge analytics summary
  const challengeStats = useMemo(() => {
    const total = challengeRecords.length;
    if (total === 0) {
      return {
        accuracy: null as number | null,
        avgMs: null as number | null,
        struggled: [] as StruggledChordSummary[],
      };
    }

    const hits = challengeRecords.filter((r) => r.hit);
    const accuracy = Math.round((hits.length / total) * 100);
    const avgMs =
      hits.length > 0
        ? Math.round(
            hits.reduce((s, r) => s + r.reactionMs, 0) / hits.length
          )
        : 0;

    // Aggregate per chord symbol to find Top 3 most struggled chords
    const bySymbol = new Map<
      string,
      { misses: number; totalMs: number; attempts: number; mistakes: number }
    >();
    for (const rec of challengeRecords) {
      const entry = bySymbol.get(rec.symbol) ?? {
        misses: 0,
        totalMs: 0,
        attempts: 0,
        mistakes: 0,
      };
      entry.attempts += 1;
      if (!rec.hit) entry.misses += 1;
      entry.totalMs += rec.reactionMs;
      entry.mistakes += rec.mistakes;
      bySymbol.set(rec.symbol, entry);
    }

    const struggled: StruggledChordSummary[] = Array.from(bySymbol.entries())
      .map(([symbol, data]) => {
        const avgReactionMs = Math.round(data.totalMs / data.attempts);
        // Prioritize missed chords, then mistakes, then slowest reaction time
        const score =
          data.misses * 10000 + data.mistakes * 600 + avgReactionMs;
        return {
          symbol,
          misses: data.misses,
          avgReactionMs,
          attempts: data.attempts,
          score,
        };
      })
      .filter((item) => item.misses > 0 || item.avgReactionMs > 0)
      .sort((a, b) => b.score - a.score);

    return { accuracy, avgMs, struggled };
  }, [challengeRecords]);

  // Determine whether keyboard hints should be shown
  const showKeyboardHints = useMemo(() => {
    if (mode === 'drill') {
      return !drillConfig.blindMode || blindRevealed;
    }
    if (mode === 'voice-leading') {
      return !vlBlindMode || blindRevealed;
    }
    if (mode === 'diatonic-random' || mode === 'chromatic-random') {
      return !randomBlindMode || blindRevealed;
    }
    if (mode === 'challenge') {
      return challengeShowHints;
    }
    return true;
  }, [
    mode,
    drillConfig.blindMode,
    vlBlindMode,
    randomBlindMode,
    blindRevealed,
    challengeShowHints,
  ]);

  // Previous chord MIDI hand-position reference for blind Voice Leading / Random / Challenge modes
  const ghostPrevMidi = useMemo(() => {
    if (mode === 'challenge') return challengePrevMidi;
    if (
      mode === 'voice-leading' ||
      mode === 'diatonic-random' ||
      mode === 'chromatic-random'
    ) {
      return promptHistory.length > 0
        ? promptHistory[promptHistory.length - 1].prompt.targetMidi
        : undefined;
    }
    return undefined;
  }, [mode, challengePrevMidi, promptHistory]);

  const canGoPrev =
    mode !== 'challenge' &&
    (promptHistory.length > 0 ||
      (mode === 'voice-leading' && activeProgressionChords.length > 1));

  const canGoNext = mode !== 'challenge';

  const handleShiftOctave = (delta: number) => {
    setMinMidi((prev) => Math.max(36, Math.min(60, prev + delta)));
  };

  const handleSelectPreset = (preset: ProgressionPreset) => {
    setVlLoopPlaying(false);
    setIsCustomProgression(false);
    setSelectedPreset(preset);
    setTransposeKey(preset.defaultKey);
  };

  const handleApplyCustomProgression = (rawText: string, chords: string[]) => {
    setVlLoopPlaying(false);
    setCustomProgressionText(rawText);
    setCustomChords(chords);
    setIsCustomProgression(true);
    setTransposeKey('C');
  };

  const handleSaveCustomProgression = (name: string, chords: string[]) => {
    const newItem: SavedProgression = {
      id: `saved-${Date.now()}`,
      name,
      key: 'C',
      chords,
      createdAt: Date.now(),
    };
    setSavedProgressions((prev) => [newItem, ...prev]);
  };

  const handleSelectSavedProgression = (saved: SavedProgression) => {
    setVlLoopPlaying(false);
    setCustomProgressionText(saved.chords.join(' | '));
    setCustomChords(saved.chords);
    setIsCustomProgression(true);
    setTransposeKey(saved.key || 'C');
  };

  const handleDeleteSavedProgression = (id: string) => {
    setSavedProgressions((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="theme-canvas h-[100dvh] w-full flex flex-col overflow-hidden">
      {activeView === 'home' ? (
        <StudioHome
          lastMode={mode}
          midiState={midiState}
          audioStatus={audioStatus}
          analytics={analytics}
          bestStreakAllTime={bestStreakAllTime}
          metronomeRunning={metronomeRunning}
          metronomeBpm={metronomeBpm}
          theme={theme}
          hapticsEnabled={hapticsEnabled}
          onChangeTheme={setTheme}
          onToggleHaptics={() => setHapticsEnabled((v) => !v)}
          onOpenStudio={handleOpenStudio}
          onOpenMetronome={() => setMetronomeOpen(true)}
          onOpenProgress={() => setProgressOpen(true)}
        />
      ) : (
        <>
          {/* Focused Studio Header with Home + Quick Workspace Switcher */}
          <TopNav
            mode={mode}
            referenceSubTab={referenceSubTab}
            theme={theme}
            onCycleTheme={handleCycleTheme}
            onGoHome={handleGoHome}
            onSelectStudio={handleOpenStudio}
            midiState={midiState}
            audioStatus={audioStatus}
            todayCount={analytics.todayCount}
            metronomeRunning={metronomeRunning}
            metronomeBpm={metronomeBpm}
            onOpenMetronome={() => setMetronomeOpen(true)}
            onOpenProgress={() => setProgressOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />

          {mode === 'styles' ? (
        <RockStyleStudio
          minMidi={minMidi}
          onShiftOctave={handleShiftOctave}
          showRootMarker={showRootMarker}
          onToggleShowRootMarker={() => setShowRootMarker((v) => !v)}
          playBassRoot={playBassRoot}
          externalActiveMidi={heldNotes}
        />
      ) : mode === 'reference' ? (
        <ReferenceStudio
          minMidi={minMidi}
          onShiftOctave={handleShiftOctave}
          externalActiveMidi={heldNotes}
          subTab={referenceSubTab}
          onSubTabChange={setReferenceSubTab}
          initialChordSymbol={inspectedChordSymbol}
          initialKey={inspectedKey}
          returnLabel={
            returnPracticeMode === 'drill'
              ? '和弦閃卡'
              : returnPracticeMode === 'voice-leading' ||
                  returnPracticeMode === 'diatonic-random' ||
                  returnPracticeMode === 'chromatic-random'
                ? '聲部連接'
                : null
          }
          onReturnToPractice={
            returnPracticeMode
              ? () => {
                  const target = returnPracticeMode;
                  setReturnPracticeMode(null);
                  handleOpenStudio(target);
                }
              : undefined
          }
        />
      ) : mode === 'virtual-piano' ? (
        <VirtualPianoStudio externalActiveMidi={heldNotes} />
      ) : mode === 'cube-dance' ? (
        <>
          <div className="compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 border-b border-white/[0.06] bg-[#030712]/80">
            <div className="flex items-center bg-white/[0.04] p-0.5 rounded-lg border border-white/[0.08]">
              {(
                [
                  { id: 'voice-leading', label: '經典進行' },
                  { id: 'diatonic-random', label: '同調隨機' },
                  { id: 'chromatic-random', label: '不限調' },
                  { id: 'cube-dance', label: 'Cube Dance' },
                ] as { id: PracticeMode; label: string }[]
              ).map((sm) => (
                <button
                  key={sm.id}
                  type="button"
                  onClick={() => handleModeChange(sm.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                    mode === sm.id
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {sm.label}
                </button>
              ))}
            </div>
            <span className="hidden sm:inline text-[11px] text-slate-500">
              Dmitri Tymoczko 3D 三和弦聲部連接幾何圖譜
            </span>
          </div>
          <div data-surface="dark-hardware" className="flex-1 min-h-0 flex flex-col bg-[#030712] text-slate-50 overflow-hidden">
            <CubeDanceStudio />
          </div>
        </>
      ) : (
        <>
          {/* Compact Mode-Specific Quick Controls */}
          <ModeStrip
        mode={mode}
        onModeChange={handleModeChange}
        drillConfig={drillConfig}
        drillCompletedCount={drillCompletedCount}
        onToggleBlindMode={() =>
          setDrillConfig((prev) => ({ ...prev, blindMode: !prev.blindMode }))
        }
        onOpenSettings={() => setSettingsOpen(true)}
        selectedPresetId={selectedPreset.id}
        isCustomProgression={isCustomProgression}
        savedProgressions={savedProgressions}
        onSelectPreset={handleSelectPreset}
        onSelectSavedProgression={handleSelectSavedProgression}
        transposeKey={transposeKey}
        onTransposeKeyChange={setTransposeKey}
        voicingStyle={voicingStyle}
        onVoicingStyleChange={setVoicingStyle}
        supportsSeventhVoicings={supportsSeventhVoicings}
        vlBlindMode={vlBlindMode}
        onToggleVlBlindMode={() => {
          setBlindRevealed(false);
          setVlBlindMode((v) => !v);
        }}
        vlLoopPlaying={vlLoopPlaying}
        onToggleVlLoop={() => {
          setVlLoopPlaying((prev) => {
            if (prev) pianoEngine.stopDemo();
            return !prev;
          });
        }}
        randomKey={randomKey}
        onRandomKeyChange={setRandomKey}
        randomScaleType={randomScaleType}
        onRandomScaleTypeChange={setRandomScaleType}
        diatonicPool={diatonicPool}
        onDiatonicPoolChange={setDiatonicPool}
        chromaticPool={chromaticPool}
        onChromaticPoolChange={setChromaticPool}
        randomBlindMode={randomBlindMode}
        onToggleRandomBlindMode={() => setRandomBlindMode((v) => !v)}
        challengeActive={challengeActive}
        onToggleChallenge={() =>
          challengeActive ? stopChallenge() : startChallenge()
        }
        bpm={bpm}
        onBpmChange={setBpm}
        beatsPerChord={beatsPerChord}
        onBeatsPerChordChange={setBeatsPerChord}
        metronomeSound={metronomeSound}
        onToggleMetronomeSound={() => setMetronomeSound((v) => !v)}
        challengeShowHints={challengeShowHints}
        onToggleChallengeShowHints={() => setChallengeShowHints((v) => !v)}
        challengeSource={challengeSource}
        onChallengeSourceChange={(src) => setChallengeSource(src)}
        challengeStreak={challengeStreak}
        challengeAvgMs={challengeStats.avgMs}
        challengeAccuracy={challengeStats.accuracy}
        challengeProgress={{
          current: challengeActive
            ? challengeIndex + 1
            : challengeRecords.length,
          total:
            challengeSequence.length > 0 && challengeActive
              ? challengeSequence.length
              : challengeLength,
        }}
      />

      {/* Main Stage: Huge Current Chord + Next Preview */}
      <ChordStage
        mode={mode}
        currentPrompt={currentPrompt}
        nextSymbol={nextSymbol}
        showHints={showKeyboardHints}
        blindRevealed={blindRevealed}
        justCompleted={justCompleted}
        progressionChords={
          mode === 'voice-leading' ? activeProgressionChords : undefined
        }
        progressionRomans={
          mode === 'voice-leading' ? activeProgressionRomans : undefined
        }
        progressionIndex={progressionIndex}
        onSelectProgressionIndex={(idx) => advancePracticeChord(idx, 'if-auto')}
        loopPlaying={vlLoopPlaying}
        challengeActive={challengeActive}
        challengeBeat={challengeBeat}
        beatsPerChord={beatsPerChord}
        challengeHitCurrent={challengeHitCurrent}
        matchedCount={currentEvaluation.matchedCount}
        isOpeningFreeVoicing={isOpeningFreeVoicing}
        onSwipePrev={canGoPrev ? handlePrevChord : undefined}
        onSwipeNext={canGoNext ? handleSkipChord : undefined}
        onLongPressArpeggio={() => handlePlayDemo('arpeggio')}
        onInspectChord={handleInspectChordFromPractice}
        onInspectKey={handleInspectKeyFromPractice}
      />

      {/* Responsive 2-Octave Multi-Touch Interactive Piano Keyboard + SVG Voice Leading Arcs */}
      <div className="shrink-0 w-full max-w-6xl mx-auto px-2 sm:px-4">
        <VoiceLeadingArcs
          minMidi={minMidi}
          movements={currentPrompt.voiceLeadingStats?.movements ?? []}
          visible={
            showVoiceArcs &&
            showKeyboardHints &&
            (mode === 'voice-leading' ||
              mode === 'diatonic-random' ||
              mode === 'chromatic-random')
          }
        />
      </div>
      <div className="compact-piano-wrap shrink-0 w-full max-w-6xl mx-auto px-2 sm:px-4 pb-2 h-[35dvh] min-h-[126px] max-h-[232px]">
        <PianoKeyboard
          minMidi={minMidi}
          activeMidi={activeMidi}
          targetMidi={currentPrompt.targetMidi}
          targetNoteNames={currentPrompt.targetNoteNames}
          commonMidi={currentPrompt.commonMidi}
          movingMidi={currentPrompt.movingMidi}
          prevMidi={ghostPrevMidi}
          rootChroma={Note.chroma(currentPrompt.root)}
          showRootMarker={showRootMarker}
          wrongFlashMidi={wrongFlashMidi}
          fingering={currentPrompt.fingering}
          showHints={showKeyboardHints}
          showFingering={mode === 'drill' && !drillConfig.blindMode}
          flexiblePitchClass={isOpeningFreeVoicing}
          onToggleKey={handleToggleLatchNote}
        />
      </div>

      {/* Fixed Bottom Action Bar with Play Voicing Demo + Display/Audio Popover */}
      <BottomBar
        minMidi={minMidi}
        onShiftOctave={handleShiftOctave}
        onPlayDemo={handlePlayDemo}
        onPrevChord={handlePrevChord}
        canGoPrev={canGoPrev}
        onSkipChord={handleSkipChord}
        canGoNext={canGoNext}
        hasSelectedNotes={latchedNotes.size > 0}
        onClearSelected={() => {
          latchedNotes.forEach((m) => pianoEngine.noteOff(m));
          setLatchedNotes(new Set());
        }}
        demoStyle={demoStyle}
        onToggleDemoStyle={() =>
          setDemoStyle((prev) => (prev === 'block' ? 'arpeggio' : 'block'))
        }
        autoPlayOnStep={autoPlayOnStep}
        onToggleAutoPlayOnStep={() => setAutoPlayOnStep((v) => !v)}
        playBassRoot={playBassRoot}
        onTogglePlayBassRoot={() => setPlayBassRoot((v) => !v)}
        showRootMarker={showRootMarker}
        onToggleShowRootMarker={() => setShowRootMarker((v) => !v)}
        showVoiceArcs={showVoiceArcs}
        onToggleShowVoiceArcs={() => setShowVoiceArcs((v) => !v)}
      />
        </>
      )}
        </>
      )}

      {/* Mode Settings Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        mode={mode}
        drillConfig={drillConfig}
        onDrillConfigChange={setDrillConfig}
        selectedPresetId={selectedPreset.id}
        isCustomProgression={isCustomProgression}
        customProgressionText={customProgressionText}
        savedProgressions={savedProgressions}
        onApplyCustomProgression={handleApplyCustomProgression}
        onSaveCustomProgression={handleSaveCustomProgression}
        onSelectSavedProgression={handleSelectSavedProgression}
        onDeleteSavedProgression={handleDeleteSavedProgression}
        onSelectPreset={handleSelectPreset}
        transposeKey={transposeKey}
        onTransposeKeyChange={setTransposeKey}
        voicingStyle={voicingStyle}
        onVoicingStyleChange={setVoicingStyle}
        supportsSeventhVoicings={supportsSeventhVoicings}
        vlBlindMode={vlBlindMode}
        onToggleVlBlindMode={() => {
          setBlindRevealed(false);
          setVlBlindMode((v) => !v);
        }}
        randomKey={randomKey}
        onRandomKeyChange={setRandomKey}
        randomScaleType={randomScaleType}
        onRandomScaleTypeChange={setRandomScaleType}
        diatonicPool={diatonicPool}
        onDiatonicPoolChange={setDiatonicPool}
        chromaticPool={chromaticPool}
        onChromaticPoolChange={setChromaticPool}
        randomBlindMode={randomBlindMode}
        onToggleRandomBlindMode={() => setRandomBlindMode((v) => !v)}
        bpm={bpm}
        onBpmChange={setBpm}
        beatsPerChord={beatsPerChord}
        onBeatsPerChordChange={setBeatsPerChord}
        challengeLength={challengeLength}
        onChallengeLengthChange={setChallengeLength}
        challengeShowHints={challengeShowHints}
        onToggleChallengeShowHints={() => setChallengeShowHints((v) => !v)}
      />

      {/* Global Soundbrenner-Style Studio Metronome */}
      <SoundbrennerMetronome
        open={metronomeOpen}
        onClose={() => setMetronomeOpen(false)}
      />

      {/* Daily Progress & 12-Key Mastery Modal */}
      <ProgressModal
        open={progressOpen}
        onClose={() => setProgressOpen(false)}
        analytics={analytics}
        bestStreakAllTime={bestStreakAllTime}
      />

      {/* Tempo Challenge Post-Session Summary Modal */}
      <ChallengeSummaryModal
        open={summaryOpen}
        accuracy={challengeStats.accuracy ?? 0}
        bestStreak={challengeBestStreak}
        avgReactionMs={challengeStats.avgMs ?? 0}
        totalChords={challengeRecords.length}
        struggledChords={challengeStats.struggled}
        onPracticeMissed={(symbols) => {
          startChallenge('missed', symbols);
        }}
        onRestart={() => startChallenge()}
        onClose={() => setSummaryOpen(false)}
      />
    </div>
  );
};

export default App;
