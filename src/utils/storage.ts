import type {
  DrillConfig,
  PracticeMode,
  RandomChordPool,
  RandomScaleType,
  SavedProgression,
  VoicingStyle,
} from '../types/music';

const STORAGE_KEY = 'chordflow_studio_state_v1';

export type StudioThemeId = 'oled' | 'morandi' | 'ivory';

export interface PracticeAnalytics {
  todayDate: string; // YYYY-MM-DD
  todayCount: number;
  totalCompleted: number;
  keyCounts: Record<string, number>; // e.g. { C: 12, G: 4, ... }
}

export interface PersistedAppState {
  mode: PracticeMode;
  theme: StudioThemeId;
  hapticsEnabled: boolean;
  minMidi: number;
  demoStyle: 'block' | 'arpeggio';
  autoPlayOnStep: boolean;
  playBassRoot: boolean;
  showRootMarker: boolean;
  showVoiceArcs: boolean;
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
  analytics: PracticeAnalytics;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultAnalytics(): PracticeAnalytics {
  return {
    todayDate: getTodayDateString(),
    todayCount: 0,
    totalCompleted: 0,
    keyCounts: {},
  };
}

export function normalizeAnalytics(
  raw?: Partial<PracticeAnalytics>
): PracticeAnalytics {
  const today = getTodayDateString();
  if (!raw) return createDefaultAnalytics();
  const isSameDay = raw.todayDate === today;
  return {
    todayDate: today,
    todayCount: isSameDay ? raw.todayCount ?? 0 : 0,
    totalCompleted: raw.totalCompleted ?? 0,
    keyCounts: raw.keyCounts && typeof raw.keyCounts === 'object' ? raw.keyCounts : {},
  };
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
