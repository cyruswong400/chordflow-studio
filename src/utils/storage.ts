import type {
  DrillConfig,
  PracticeMode,
  RandomChordPool,
  RandomScaleType,
  SavedProgression,
  VoicingStyle,
} from '../types/music';

const STORAGE_KEY = 'chordflow_studio_state_v1';

export interface PersistedAppState {
  mode: PracticeMode;
  minMidi: number;
  demoStyle: 'block' | 'arpeggio';
  autoPlayOnStep: boolean;
  playBassRoot: boolean;
  showRootMarker: boolean;
  drillConfig: DrillConfig;
  drillCompletedCount: number;
  selectedPresetId: string;
  isCustomProgression: boolean;
  customProgressionText: string;
  customChords: string[];
  transposeKey: string;
  voicingStyle: VoicingStyle;
  vlBlindMode: boolean;
  savedProgressions: SavedProgression[];
  randomKey: string;
  randomScaleType: RandomScaleType;
  diatonicPool: RandomChordPool;
  chromaticPool: RandomChordPool;
  randomBlindMode: boolean;
  bpm: number;
  beatsPerChord: 2 | 4;
  challengeLength: number;
  metronomeSound: boolean;
  challengeShowHints: boolean;
  bestStreakAllTime: number;
}

export function loadPersistedState(): Partial<PersistedAppState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Partial<PersistedAppState>;
  } catch {
    return {};
  }
}

export function savePersistedState(state: PersistedAppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / privacy-mode storage errors silently
  }
}
