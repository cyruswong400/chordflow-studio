export type PracticeMode =
  | 'drill'
  | 'voice-leading'
  | 'diatonic-random'
  | 'chromatic-random'
  | 'challenge'
  | 'styles'
  | 'cube-dance'
  | 'reference'
  | 'virtual-piano';

export type ReferenceSubTab = 'chords' | 'circle' | 'scales';

export type RandomChordPool = 'triads' | 'sevenths' | 'both';

export type RandomScaleType = 'major' | 'natural-minor' | 'harmonic-minor';

export type ChordQualityId =
  | 'maj'
  | 'min'
  | 'dim'
  | 'aug'
  | 'maj7'
  | 'm7'
  | '7'
  | 'm7b5'
  | 'sus4';

export type InversionLevel = 0 | 1 | 2 | 3;

export type KeyOrderMode = 'circle' | 'random' | 'selected';

export type VoicingStyle = 'close' | 'shell' | 'guide' | 'rootless' | 'drop2';

export interface SavedProgression {
  id: string;
  name: string;
  key: string;
  chords: string[];
  createdAt: number;
}

export interface DrillConfig {
  keyOrder: KeyOrderMode;
  selectedKeys: string[];
  chordTypes: ChordQualityId[];
  inversions: InversionLevel[];
  blindMode: boolean;
}

export interface VoiceMovement {
  from: number;
  to: number;
  fromLabel: string;
  toLabel: string;
  delta: number;
}

export interface VoiceLeadingStats {
  totalSemitones: number;
  l2Distance: number;
  commonCount: number;
  voicingLabel: string;
  movements: VoiceMovement[];
}

export interface ChordPrompt {
  id: string;
  symbol: string;
  root: string;
  romanNumeral?: string;
  inversionLabel: string;
  targetMidi: number[];
  targetNoteNames: string[];
  commonMidi: number[];
  movingMidi: number[];
  fingering: number[];
  voiceLeadingStats?: VoiceLeadingStats;
}

export interface ProgressionPreset {
  id: string;
  name: string;
  category: 'pop' | 'rock' | 'jazz';
  roman: string;
  defaultKey: string;
  chords: string[];
}

export interface ChordAttemptRecord {
  symbol: string;
  inversionLabel: string;
  hit: boolean;
  reactionMs: number;
  mistakes: number;
}

export interface StruggledChordSummary {
  symbol: string;
  misses: number;
  avgReactionMs: number;
  attempts: number;
  score: number;
}

export interface MidiState {
  supported: boolean;
  connected: boolean;
  deviceNames: string[];
}
